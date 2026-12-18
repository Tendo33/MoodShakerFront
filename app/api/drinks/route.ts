import { after } from "next/server";
import type { RemixContext } from "@/lib/ai/prompts";
import { cancelUnclaimedPour, createPour, getPublishedDrink } from "@/lib/db/drinks";
import { consumeRateLimit } from "@/lib/db/rate-limit";
import { orderSchema, type Order } from "@/lib/domain/order";
import {
  createRequestId,
  fail,
  getClientIp,
  isSameOrigin,
  ok,
  rateLimitHeaders,
  readJson,
} from "@/lib/http";
import { logger } from "@/lib/log";
import { startPour, type PourErrorCode, type PourEvent } from "@/lib/pour-job";

export const dynamic = "force-dynamic";

const HEARTBEAT_MS = 10_000;
/**
 * After a streaming client disconnects, how long its first read-back has to
 * arrive. The browser claims the pour as soon as `accepted` lands; a pour still
 * unclaimed after this never reached anyone and is cancelled.
 */
const CLAIM_GRACE_MS = 5_000;
const encoder = new TextEncoder();

function formatSseEvent(event: string, data: unknown): Uint8Array {
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

const FAILURE_STATUS: Record<PourErrorCode, number> = {
  PROVIDER_FAILED: 502,
  RECIPE_INVALID: 502,
  INTERNAL: 500,
};

async function resolveRemix(
  order: Order,
  log: ReturnType<typeof logger>,
): Promise<{ effectiveOrder: Order; remixContext: RemixContext | null }> {
  if (!order.remixFromSlug) return { effectiveOrder: order, remixContext: null };
  const sourceRow = await getPublishedDrink(order.remixFromSlug);
  if (sourceRow) {
    return {
      effectiveOrder: order,
      remixContext: {
        slug: sourceRow.slug ?? order.remixFromSlug,
        name: sourceRow.recipe.name,
        baseSpirit: sourceRow.recipe.baseSpirit,
        alcoholLevel: sourceRow.recipe.alcoholLevel,
        flavorProfiles: sourceRow.recipe.flavorProfiles,
        servingGlass: sourceRow.recipe.servingGlass,
        description: sourceRow.recipe.description,
        ingredients: sourceRow.recipe.ingredients.map((item) => ({
          name: item.name.en,
          measure: [item.amount.en, item.unit?.en].filter(Boolean).join(" "),
        })),
      },
    };
  }
  log.warn("Remix source not found; continuing without remix attribution", {
    remixFromSlug: order.remixFromSlug,
  });
  const { remixFromSlug: _dropped, ...plainOrder } = order;
  void _dropped;
  return { effectiveOrder: plainOrder, remixContext: null };
}

/**
 * Single creation entry point for pouring a new private drink.
 *
 * The pour is accepted (a `pours` row, id and edit token) before the model is
 * called, and then runs on its own: a client that disconnects, locks its
 * phone or times out loses nothing and picks the drink up later through
 * `POST /api/drinks/[id]`. The edit token is returned once, here, and never
 * again: in the `accepted` frame when streaming, in the JSON body otherwise.
 *
 * `Accept: text/event-stream` gets POST-SSE with live stage telemetry and
 * keepalive heartbeats; anything else waits for the outcome as JSON.
 *
 * A pour whose key never reached a browser is cancelled instead of being made
 * for nobody: on a JSON request that disconnects (the key would only have come
 * in the response), and on a stream that disconnects before the browser read
 * the pour back (`getOwnedPour` marks it claimed).
 */
export async function POST(request: Request) {
  const requestId = createRequestId();
  const log = logger("pour", { requestId });

  if (!isSameOrigin(request)) return fail("FORBIDDEN_ORIGIN", 403, requestId);

  const parsed = orderSchema.safeParse(await readJson(request));
  if (!parsed.success) return fail("INVALID_PAYLOAD", 400, requestId);

  const limit = await consumeRateLimit(`pour:${getClientIp(request)}`, 4, 5 * 60_000);
  const headers = rateLimitHeaders(limit);
  if (!limit.allowed) return fail("RATE_LIMITED", 429, requestId, headers);

  let accepted: { id: string; editToken: string; order: Order; remix: RemixContext | null };
  try {
    const { effectiveOrder, remixContext } = await resolveRemix(parsed.data, log);
    const { id, editToken } = await createPour(effectiveOrder);
    accepted = { id, editToken, order: effectiveOrder, remix: remixContext };
  } catch (error) {
    log.error("Pour could not be accepted", { error });
    return fail("INTERNAL", 500, requestId, headers);
  }
  const { id, editToken } = accepted;
  const job = { id, order: accepted.order, remix: accepted.remix, requestId, clientIp: getClientIp(request) };

  const wantsStream = (request.headers.get("accept") ?? "").includes("text/event-stream");

  if (!wantsStream) {
    const run = startPour(job);
    after(() => run.settled);
    const onAbort = () => {
      void cancelUnclaimedPour(id).then((cancelledRow) => cancelledRow && run.cancel(), () => undefined);
    };
    if (request.signal.aborted) onAbort();
    else request.signal.addEventListener("abort", onAbort, { once: true });
    const outcome = await run.done;
    request.signal.removeEventListener("abort", onAbort);
    if (!outcome.ok) {
      if (outcome.code === "CANCELLED") return new Response(null, { status: 499 });
      return fail(outcome.code, FAILURE_STATUS[outcome.code], requestId, headers);
    }
    return ok({ drink: outcome.drink, editToken }, { headers, requestId });
  }

  let controller!: ReadableStreamDefaultController<Uint8Array>;
  let closed = false;
  let finished = false;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let run: ReturnType<typeof startPour> | null = null;

  /** The client went away mid-pour. Keep the pour only if the browser has claimed it. */
  let disconnectHandled = false;
  const onDisconnect = () => {
    if (finished || disconnectHandled) return;
    disconnectHandled = true;
    setTimeout(() => {
      if (finished) return;
      void cancelUnclaimedPour(id).then(
        (cancelledRow) => {
          if (cancelledRow) run?.cancel();
        },
        (error: unknown) => log.warn("Could not check the pour's claim", { error }),
      );
    }, CLAIM_GRACE_MS);
  };

  const close = () => {
    if (heartbeat) clearInterval(heartbeat);
    heartbeat = null;
    if (closed) return;
    closed = true;
    try {
      controller.close();
    } catch {
      // Already closed by the client.
    }
  };
  const write = (chunk: Uint8Array) => {
    if (closed) return;
    try {
      controller.enqueue(chunk);
    } catch {
      // The client left. A claimed pour carries on; only the telemetry stops.
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      heartbeat = null;
      onDisconnect();
    }
  };
  const push = (event: string, data: unknown) => write(formatSseEvent(event, data));

  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
    cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      heartbeat = null;
      onDisconnect();
    },
  });
  // The client may already be gone by now (aborted while the pour was being created); the listener would never fire.
  if (request.signal.aborted) onDisconnect();
  else request.signal.addEventListener("abort", onDisconnect, { once: true });

  push("accepted", { id, editToken });
  push("stage", { stage: "preparing", elapsedMs: 0 });
  heartbeat = setInterval(() => write(encoder.encode(": ping\n\n")), HEARTBEAT_MS);

  run = startPour(job, (event: PourEvent) => {
    if (event.type === "stage") push("stage", { stage: event.stage, attempt: event.attempt, elapsedMs: event.elapsedMs });
    // The token rides along again so clients from before `accepted` existed can still finish;
    // it is the same single response that already carried it.
    else if (event.type === "complete") push("complete", { drink: event.drink, editToken, durationMs: event.durationMs });
    else push("error", { code: event.code });
  });
  const started = run;
  after(() => started.settled);
  void started.done.finally(() => {
    finished = true;
    request.signal.removeEventListener("abort", onDisconnect);
    close();
  });

  return new Response(stream, {
    status: 200,
    headers: {
      ...headers,
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "X-Request-Id": requestId,
    },
  });
}
