import { authorizeDrink } from "@/lib/authorize";
import { deleteDrink, toView } from "@/lib/db/drinks";
import { consumeRateLimit } from "@/lib/db/rate-limit";
import { createRequestId, fail, getClientIp, isSameOrigin, ok, rateLimitHeaders } from "@/lib/http";
import { logger } from "@/lib/log";
import { deleteImages } from "@/lib/storage";

type Context = { params: Promise<{ id: string }> };

/** Reads a private drink. POST, so the edit token travels in the body and never in a URL. */
export async function POST(request: Request, { params }: Context) {
  const requestId = createRequestId();
  try {
    if (!isSameOrigin(request)) return fail("FORBIDDEN_ORIGIN", 403, requestId);

    const limit = await consumeRateLimit(`read:${getClientIp(request)}`, 60, 60_000);
    const headers = rateLimitHeaders(limit);
    if (!limit.allowed) return fail("RATE_LIMITED", 429, requestId, headers);

    const auth = await authorizeDrink(request, params);
    if (!auth.ok) return auth.response;
    return ok(toView(auth.row), { headers });
  } catch (error) {
    logger("drink", { requestId }).error("Read failed", { error });
    return fail("INTERNAL", 500, requestId);
  }
}

/** Permanently deletes an owned private drink (and its stored images). Token travels in body only. */
export async function DELETE(request: Request, { params }: Context) {
  let requestId = createRequestId();
  try {
    if (!isSameOrigin(request)) return fail("FORBIDDEN_ORIGIN", 403, requestId);

    const limit = await consumeRateLimit(`delete:${getClientIp(request)}`, 20, 60_000);
    const headers = rateLimitHeaders(limit);
    if (!limit.allowed) return fail("RATE_LIMITED", 429, requestId, headers);

    const auth = await authorizeDrink(request, params);
    if (!auth.ok) return auth.response;
    requestId = auth.requestId;

    await deleteDrink(auth.row);
    const images = [auth.row.imageUrl, auth.row.thumbnailUrl].filter(Boolean);
    if (images.length > 0) void deleteImages(images);

    logger("drink", { requestId }).info("Drink deleted", { drinkId: auth.row.id });
    return ok({ id: auth.row.id, deleted: true }, { headers });
  } catch (error) {
    logger("drink", { requestId }).error("Delete failed", { error });
    return fail("INTERNAL", 500, requestId);
  }
}
