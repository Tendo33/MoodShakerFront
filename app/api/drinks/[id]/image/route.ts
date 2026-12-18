import { ProviderError } from "@/lib/ai/provider";
import { authorizeDrink } from "@/lib/authorize";
import { toView } from "@/lib/db/drinks";
import { consumeRateLimit } from "@/lib/db/rate-limit";
import { inflightDrinkImage, photographDrink } from "@/lib/drink-image";
import { createRequestId, fail, getClientIp, isSameOrigin, ok, rateLimitHeaders } from "@/lib/http";
import { logger } from "@/lib/log";
import { assertStorageConfigured, StorageError } from "@/lib/storage";

/**
 * Photographs a private drink. The prompt is built from the stored recipe;
 * the caller only proves ownership. Any failure leaves the row untouched.
 *
 * The pour job already starts the first photograph. `ifMissing: true` (the
 * drink page's automatic request) joins that task, or returns the drink as it
 * is when it already has a picture; without it, this is a retake.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let requestId = createRequestId();
  const log = logger("image");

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
      const joined = await existing;
      if (!joined) return fail("NOT_FOUND", 404, requestId);
      return ok(joined, { requestId });
    }
    if (access.ifMissing && row.imageUrl) return ok(toView(row), { requestId });

    // Per drink stops hammering one recipe; per IP bounds total spend across drinks.
    const [perDrink, perIp] = await Promise.all([
      consumeRateLimit(`image:${row.id}`, 3, 60_000),
      consumeRateLimit(`image-ip:${getClientIp(request)}`, 12, 60 * 60_000),
    ]);
    const limit = perDrink.allowed ? perIp : perDrink;
    const headers = rateLimitHeaders(limit);
    if (!limit.allowed) return fail("RATE_LIMITED", 429, requestId, headers);

    assertStorageConfigured();

    const view = await photographDrink(row, requestId);
    if (!view) return fail("NOT_FOUND", 404, requestId, headers);
    return ok(view, { headers, requestId });
  } catch (error) {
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
