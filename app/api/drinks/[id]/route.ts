import { authorizeDrink } from "@/lib/authorize";
import { toView } from "@/lib/db/drinks";
import { consumeRateLimit } from "@/lib/db/rate-limit";
import { createRequestId, fail, getClientIp, isSameOrigin, ok, rateLimitHeaders } from "@/lib/http";
import { logger } from "@/lib/log";

/** Reads a private drink. POST, so the edit token travels in the body and never in a URL. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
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
