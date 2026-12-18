import { randomUUID } from "node:crypto";

/**
 * Small helpers shared by the route handlers. Every error response carries a
 * stable `code` and a `requestId` that matches the server log line; internal
 * messages never reach the client.
 */

type ApiErrorCode =
  | "FORBIDDEN_ORIGIN"
  | "INVALID_PAYLOAD"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "PROVIDER_FAILED"
  | "RECIPE_INVALID"
  | "IMAGE_FAILED"
  | "IMAGE_REQUIRED"
  | "POUR_PENDING"
  | "POUR_FAILED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL";

export function createRequestId(): string {
  return randomUUID().replaceAll("-", "").slice(0, 16);
}

export function ok<T>(data: T, init?: { headers?: HeadersInit; requestId?: string }) {
  const headers = noStore(init?.headers);
  if (init?.requestId) headers.set("X-Request-Id", init.requestId);
  return Response.json({ ok: true, data }, { status: 200, headers });
}

export function fail(
  code: ApiErrorCode,
  status: number,
  requestId: string,
  headers?: HeadersInit,
) {
  const merged = noStore(headers);
  merged.set("X-Request-Id", requestId);
  return Response.json(
    { ok: false, error: { code, requestId } },
    { status, headers: merged },
  );
}

function noStore(headers?: HeadersInit): Headers {
  const result = new Headers(headers);
  result.set("Cache-Control", "no-store");
  return result;
}

export function rateLimitHeaders(result: { remaining: number; retryAfterSeconds: number; allowed: boolean }) {
  const headers: Record<string, string> = { "X-RateLimit-Remaining": String(result.remaining) };
  if (!result.allowed) headers["Retry-After"] = String(result.retryAfterSeconds);
  return headers;
}

interface HeaderCarrier {
  headers: { get(name: string): string | null };
}

/**
 * Client IP for rate limiting. Every header here can be written by the client,
 * so each is believed only when the deployment says a proxy of ours set it:
 *
 * - `cf-connecting-ip` only with TRUST_CLOUDFLARE=true (the origin must then
 *   accept traffic from Cloudflare alone, or the header can still be forged).
 * - `x-forwarded-for` only with TRUSTED_PROXY_HOPS > 0, read from the right and
 *   skipping just the hops we put there; the left-most entry is whatever the
 *   client chose to send.
 *
 * With neither, there is no trustworthy address and every caller shares one
 * bucket: a strict limit rather than one anybody can step around.
 */
export function getClientIp(
  request: HeaderCarrier,
  hops = Number(process.env.TRUSTED_PROXY_HOPS ?? 0),
  trustCloudflare = process.env.TRUST_CLOUDFLARE === "true",
): string {
  if (trustCloudflare) {
    const cloudflare = request.headers.get("cf-connecting-ip")?.trim();
    if (cloudflare) return cloudflare;
  }

  if (!Number.isFinite(hops) || hops <= 0) return "direct";

  const chain = (request.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (chain.length > 0) return chain[Math.max(0, chain.length - hops)];
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Browsers always send Origin on cross-site POSTs, so a mismatch means another site is calling. */
export function isSameOrigin(request: HeaderCarrier): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const rawHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const host = rawHost?.split(",")[0]?.trim();
  try {
    return Boolean(host) && new URL(origin).host === host;
  } catch {
    return false;
  }
}

const MAX_JSON_BYTES = 32 * 1024;

export async function readJson(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_JSON_BYTES) return null;

  try {
    if (!request.body) {
      const text = await request.text();
      if (Buffer.byteLength(text, "utf8") > MAX_JSON_BYTES) return null;
      return JSON.parse(text);
    }

    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_JSON_BYTES) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }

    const merged = Buffer.concat(chunks, total);
    return JSON.parse(merged.toString("utf8"));
  } catch {
    return null;
  }
}
