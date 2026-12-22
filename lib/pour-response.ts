import "server-only";

import { fail, ok } from "@/lib/http";
import { logger } from "@/lib/log";
import { startPour, type PourDeps, type PourErrorCode, type PourEvent } from "@/lib/pour-job";

/** How an accepted pour reaches the browser that asked for it: as a stream, or as one JSON answer. */

const HEARTBEAT_MS = 10_000;
/**
 * After a streaming client disconnects, how long its first read-back has to
 * arrive. The browser claims the pour as soon as `accepted` lands; a pour still
 * unclaimed after this never reached anyone and is cancelled.
 */
const CLAIM_GRACE_MS = 5_000;
const encoder = new TextEncoder();

const FAILURE_STATUS: Record<PourErrorCode, number> = {
  PROVIDER_FAILED: 502,
  RECIPE_INVALID: 502,
  INTERNAL: 500,
};

type PourJob = Parameters<typeof startPour>[0];

interface Delivery {
  requestId: string;
  editToken: string;
  headers: Record<string, string>;
  /** Aborts when the client goes away. */
  signal: AbortSignal;
  /** Deletes the pour unless a browser has claimed it; true when it did. */
  cancelUnclaimed: () => Promise<boolean>;
  /** Keeps the server alive until the job, photograph included, is done. */
  defer: (settled: Promise<void>) => void;
  claimGraceMs?: number;
  deps?: PourDeps;
}

function formatSseEvent(event: string, data: unknown): Uint8Array {
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/** Waits for the outcome. The key only comes in this answer, so a client that leaves early cancels the pour. */
export async function answerPour(job: PourJob, delivery: Delivery): Promise<Response> {
  const { requestId, editToken, headers, signal } = delivery;
  const run = startPour(job, undefined, delivery.deps);
  delivery.defer(run.settled);
  const onAbort = () => {
    void delivery.cancelUnclaimed().then((cancelled) => cancelled && run.cancel(), () => undefined);
  };
  if (signal.aborted) onAbort();
  else signal.addEventListener("abort", onAbort, { once: true });
  const outcome = await run.done;
  signal.removeEventListener("abort", onAbort);
  if (!outcome.ok) {
    if (outcome.code === "CANCELLED") return new Response(null, { status: 499 });
    return fail(outcome.code, FAILURE_STATUS[outcome.code], requestId, headers);
  }
  return ok({ drink: outcome.drink, editToken }, { headers, requestId });
}

/** Answers at once and streams the pour as it happens. */
export function streamPour(job: PourJob, delivery: Delivery): Response {
  const { requestId, editToken, headers, signal } = delivery;
  const { id } = job;
  const log = logger("pour", { requestId, drinkId: id });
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
      void delivery.cancelUnclaimed().then(
        (cancelledRow) => {
          if (cancelledRow) run?.cancel();
        },
        (error: unknown) => log.warn("Could not check the pour's claim", { error }),
      );
    }, delivery.claimGraceMs ?? CLAIM_GRACE_MS);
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
  if (signal.aborted) onDisconnect();
  else signal.addEventListener("abort", onDisconnect, { once: true });

  push("accepted", { id, editToken });
  push("stage", { stage: "preparing", elapsedMs: 0 });
  heartbeat = setInterval(() => write(encoder.encode(": ping\n\n")), HEARTBEAT_MS);

  run = startPour(job, (event: PourEvent) => {
    if (event.type === "stage") push("stage", { stage: event.stage, attempt: event.attempt, elapsedMs: event.elapsedMs });
    else if (event.type === "partial") push("partial", event.partial);
    // The token rides along again so clients from before `accepted` existed can still finish;
    // it is the same single response that already carried it.
    else if (event.type === "complete") push("complete", { drink: event.drink, editToken, durationMs: event.durationMs });
    else push("error", { code: event.code });
  }, delivery.deps);
  delivery.defer(run.settled);
  void run.done.finally(() => {
    finished = true;
    signal.removeEventListener("abort", onDisconnect);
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
