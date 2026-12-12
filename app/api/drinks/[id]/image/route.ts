import { buildImagePrompt } from "@/lib/ai/prompts";
import { generateImage, ProviderError } from "@/lib/ai/provider";
import { authorizeDrink } from "@/lib/authorize";
import { setDrinkImage, toView, type DrinkView } from "@/lib/db/drinks";
import { consumeRateLimit } from "@/lib/db/rate-limit";
import { createRequestId, fail, getClientIp, isSameOrigin, ok, rateLimitHeaders } from "@/lib/http";
import { logger } from "@/lib/log";
import { assertStorageConfigured, deleteImages, storeImage, StorageError } from "@/lib/storage";

/**
 * Process-local singleflight coalescing per drink id: prevents concurrent requests
 * (e.g. two open tabs or rapid retries) from double-billing image generation and
 * racing to overwrite each other's stored image URL.
 */
const g = globalThis as unknown as {
  __moodshakerInflightImages?: Map<string, Promise<DrinkView | null>>;
};
const inflightImages = (g.__moodshakerInflightImages ??= new Map());

/**
 * Photographs a private drink. The prompt is built here from the stored recipe;
 * the caller only proves ownership. Any failure leaves the row untouched.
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
    const { row } = auth;
    requestId = auth.requestId;

    // Coalesce concurrent requests for the same drink before consuming an image generation slot.
    const existing = inflightImages.get(row.id);
    if (existing) {
      const coalesced = await existing;
      if (!coalesced) return fail("NOT_FOUND", 404, requestId);
      return ok(coalesced, { requestId });
    }

    // Per drink stops hammering one recipe; per IP bounds total spend across drinks.
    const [perDrink, perIp] = await Promise.all([
      consumeRateLimit(`image:${row.id}`, 3, 60_000),
      consumeRateLimit(`image-ip:${getClientIp(request)}`, 12, 60 * 60_000),
    ]);
    const limit = perDrink.allowed ? perIp : perDrink;
    const headers = rateLimitHeaders(limit);
    if (!limit.allowed) return fail("RATE_LIMITED", 429, requestId, headers);

    assertStorageConfigured();

    const task = (async (): Promise<DrinkView | null> => {
      const sourceUrl = await generateImage(buildImagePrompt(row.recipe));
      const stored = await storeImage(row.id, sourceUrl);
      const updated = await setDrinkImage(row.id, stored.imageUrl, stored.thumbnailUrl);
      if (!updated) return null;

      // Only after the new URLs are committed, and never delete if content hash matched the active URL.
      const replaced = [row.imageUrl, row.thumbnailUrl].filter(
        (url) => url && url !== stored.imageUrl && url !== stored.thumbnailUrl,
      );
      if (replaced.length > 0) void deleteImages(replaced);

      log.info("Image stored", { requestId, drinkId: row.id });
      return toView(updated);
    })().finally(() => {
      if (inflightImages.get(row.id) === task) {
        inflightImages.delete(row.id);
      }
    });

    inflightImages.set(row.id, task);
    const view = await task;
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
