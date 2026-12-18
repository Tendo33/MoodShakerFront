import { authorizeDrink } from "@/lib/authorize";
import { deleteDrink, deleteOwnedPour, getOwnedDrink, getOwnedPour, toView } from "@/lib/db/drinks";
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

    // A drink still being made answers POUR_PENDING (poll again); one that failed answers POUR_FAILED.
    const auth = await authorizeDrink(request, params, {
      async onMissing(id, editToken, rid) {
        const pour = await getOwnedPour(id, editToken);
        if (!pour) {
          // The pour may have turned into the drink between the two lookups; look once more.
          const landed = await getOwnedDrink(id, editToken);
          return landed ? ok(toView(landed), { headers }) : null;
        }
        return pour.status === "pending"
          ? fail("POUR_PENDING", 409, rid, headers)
          : fail("POUR_FAILED", 410, rid, headers);
      },
    });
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

    // Deleting a pour that has no drink yet cancels it, or clears a failed one.
    const auth = await authorizeDrink(request, params, {
      async onMissing(id, editToken) {
        if (await deleteOwnedPour(id, editToken)) {
          logger("drink", { requestId }).info("Pour deleted", { drinkId: id });
          return ok({ id, deleted: true }, { headers });
        }
        // The pour may have turned into the drink between the two lookups: delete that instead of answering 404,
        // which the client would take as "already gone" and drop its key while the drink lives on.
        const landed = await getOwnedDrink(id, editToken);
        if (!landed) return null;
        await deleteDrink(landed);
        const images = [landed.imageUrl, landed.thumbnailUrl].filter(Boolean);
        if (images.length > 0) void deleteImages(images);
        logger("drink", { requestId }).info("Drink deleted", { drinkId: id });
        return ok({ id, deleted: true }, { headers });
      },
    });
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
