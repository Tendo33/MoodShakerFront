import { after } from "next/server";
import { ProviderError } from "@/lib/ai/provider";
import { authorizeDrink } from "@/lib/authorize";
import { getOwnedDrink, toView, type DrinkView } from "@/lib/db/drinks";
import { getPhotoState } from "@/lib/db/photos";
import { consumeRateLimit } from "@/lib/db/rate-limit";
import type { DrinkRow } from "@/lib/db/schema";
import {
  consumeImageIpBudget,
  ImageBudgetError,
  inflightDrinkImage,
  pendingView,
  photographDrink,
  resumePhotographs,
} from "@/lib/drink-image";
import { createRequestId, fail, getClientIp, isSameOrigin, ok, rateLimitHeaders } from "@/lib/http";
import { logger } from "@/lib/log";
import { StorageError } from "@/lib/storage";

/** A photograph can take minutes and a proxy hangs up long before that, so past this the page is told to ask again. */
const ANSWER_WITHIN_MS = 25_000;

async function waitFor(photograph: Promise<DrinkView | null>, row: DrinkRow): Promise<DrinkView | null> {
  // A shutdown waits for it even when this request does not.
  after(() => photograph.catch(() => undefined));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<DrinkView>((resolve) => {
    timer = setTimeout(() => resolve(pendingView(row)), ANSWER_WITHIN_MS);
  });
  return Promise.race([photograph, late]).finally(() => clearTimeout(timer));
}

/**
 * Photographs a private drink. The prompt is built from the stored recipe;
 * the caller only proves ownership. Any failure leaves the row untouched.
 *
 * The pour job already starts the first photograph. `ifMissing: true` (the
 * drink page's automatic request) joins that task, or returns the drink as it
 * is when it already has a picture; without it, this is a retake. An answer
 * with `photoPending` is asked after with `watch: true`, which costs nothing.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let requestId = createRequestId();
  const log = logger("image");
  let headers: Record<string, string> | undefined;

  try {
    if (!isSameOrigin(request)) return fail("FORBIDDEN_ORIGIN", 403, requestId);

    // Pre-auth guard stops unauthenticated token probing from hammering Postgres.
    const authGate = await consumeRateLimit(`image-auth:${getClientIp(request)}`, 60, 60_000);
    if (!authGate.allowed) return fail("RATE_LIMITED", 429, requestId, rateLimitHeaders(authGate));

    const auth = await authorizeDrink(request, params);
    if (!auth.ok) return auth.response;
    const { row, access } = auth;
    requestId = auth.requestId;

    // Join a photograph already in progress before spending a generation slot.
    const existing = inflightDrinkImage(row.id);
    if (existing) {
      const joined = await waitFor(existing, row);
      if (!joined) return fail("NOT_FOUND", 404, requestId);
      return ok(joined, { requestId });
    }
    if (access.watch) {
      const state = await getPhotoState(row.id);
      if (state === "failed") return fail("IMAGE_FAILED", 502, requestId);
      if (state === "stale") await resumePhotographs(row.id);
      if (state) return ok(pendingView(row), { requestId });
      // Finished, perhaps since the row was read.
      const current = await getOwnedDrink(row.id, access.editToken);
      return current ? ok(toView(current), { requestId }) : fail("NOT_FOUND", 404, requestId);
    }
    if (access.ifMissing && row.imageUrl) return ok(toView(row), { requestId });

    // Per drink stops hammering one recipe; per IP bounds total spend across drinks. Charged inside the
    // shared task, so a request that ends up joining a photograph already under way pays nothing.
    const charge = async () => {
      const [perDrink, perIp] = await Promise.all([
        consumeRateLimit(`image:${row.id}`, 3, 60_000),
        consumeImageIpBudget(getClientIp(request)),
      ]);
      const limit = perDrink.allowed ? perIp : perDrink;
      headers = rateLimitHeaders(limit);
      return limit.allowed;
    };

    const view = await waitFor(photographDrink(row, { requestId, charge }), row);
    if (!view) return fail("NOT_FOUND", 404, requestId, headers);
    return ok(view, { headers, requestId });
  } catch (error) {
    // Also reached by a request that joined a photograph whose own charge was denied.
    if (error instanceof ImageBudgetError) return fail("RATE_LIMITED", 429, requestId, headers);
    log.error("Image failed", { requestId, error });
    if (error instanceof StorageError && error.stage === "config") {
      return fail("SERVICE_UNAVAILABLE", 503, requestId);
    }
    if (error instanceof ProviderError || error instanceof StorageError) {
      return fail("IMAGE_FAILED", 502, requestId);
    }
    return fail("INTERNAL", 500, requestId);
  }
}
