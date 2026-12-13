import { generateRecipe, RecipeValidationError, type PourStage } from "@/lib/ai/generate";
import type { RemixContext } from "@/lib/ai/prompts";
import { chat, ProviderError } from "@/lib/ai/provider";
import { createDrink, getPublishedDrink } from "@/lib/db/drinks";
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

export const dynamic = "force-dynamic";

const HEARTBEAT_MS = 10_000;

function formatSseEvent(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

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
 * The edit token is returned once, here, and never again.
 * Negotiates POST-SSE when `Accept: text/event-stream` is requested so clients
 * receive live stage telemetry + keepalive heartbeats while sharing one pipeline.
 */
export async function POST(request: Request) {
  const requestId = createRequestId();
  const log = logger("pour", { requestId });
  const startedAt = Date.now();

  if (!isSameOrigin(request)) return fail("FORBIDDEN_ORIGIN", 403, requestId);

  const parsed = orderSchema.safeParse(await readJson(request));
  if (!parsed.success) return fail("INVALID_PAYLOAD", 400, requestId);

  const limit = await consumeRateLimit(`pour:${getClientIp(request)}`, 4, 5 * 60_000);
  const headers = rateLimitHeaders(limit);
  if (!limit.allowed) return fail("RATE_LIMITED", 429, requestId, headers);

  const wantsStream = (request.headers.get("accept") ?? "").includes("text/event-stream");

  if (!wantsStream) {
    try {
      const { effectiveOrder, remixContext } = await resolveRemix(parsed.data, log);
      const recipe = await generateRecipe(effectiveOrder, chat, remixContext, {
        signal: request.signal,
      });
      if (request.signal.aborted) {
        return new Response(null, { status: 499 });
      }
      const { drink, editToken } = await createDrink(effectiveOrder, recipe);
      log.info("Drink poured", { drinkId: drink.id, durationMs: Date.now() - startedAt });
      return ok({ drink, editToken }, { headers, requestId });
    } catch (error) {
      if (isAbortError(error) || request.signal.aborted) {
        log.info("Pour aborted by client", { durationMs: Date.now() - startedAt });
        return new Response(null, { status: 499 });
      }
      log.error("Pour failed", { error, durationMs: Date.now() - startedAt });
      if (error instanceof ProviderError) return fail("PROVIDER_FAILED", 502, requestId);
      if (error instanceof RecipeValidationError) return fail("RECIPE_INVALID", 502, requestId);
      return fail("INTERNAL", 500, requestId);
    }
  }

  const abortController = new AbortController();
  const forwardAbort = () => abortController.abort(request.signal.reason);
  if (request.signal.aborted) {
    abortController.abort(request.signal.reason);
  } else {
    request.signal.addEventListener("abort", forwardAbort, { once: true });
  }

  let closed = false;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const push = (event: string, data: unknown) => {
        if (closed || abortController.signal.aborted) return;
        try {
          controller.enqueue(formatSseEvent(event, data));
        } catch {
          closed = true;
          abortController.abort();
        }
      };

      heartbeat = setInterval(() => {
        if (closed || abortController.signal.aborted) return;
        try {
          controller.enqueue(new TextEncoder().encode(": ping\n\n"));
        } catch {
          closed = true;
          abortController.abort();
        }
      }, HEARTBEAT_MS);

      const emitStage = (stage: PourStage, extra?: Record<string, unknown>) => {
        push("stage", { stage, elapsedMs: Date.now() - startedAt, ...extra });
      };

      try {
        emitStage("preparing");
        const { effectiveOrder, remixContext } = await resolveRemix(parsed.data, log);
        if (abortController.signal.aborted) return;

        const recipe = await generateRecipe(effectiveOrder, chat, remixContext, {
          signal: abortController.signal,
          onStage(stage, attempt) {
            emitStage(stage, { attempt });
          },
        });
        if (abortController.signal.aborted) return;

        emitStage("saving");
        const { drink, editToken } = await createDrink(effectiveOrder, recipe);
        const durationMs = Date.now() - startedAt;
        log.info("Drink poured (stream)", { drinkId: drink.id, durationMs });
        push("complete", { drink, editToken, durationMs });
      } catch (error) {
        if (isAbortError(error) || abortController.signal.aborted) {
          log.info("Stream pour aborted by client", { durationMs: Date.now() - startedAt });
          return;
        }
        log.error("Stream pour failed", { error, durationMs: Date.now() - startedAt });
        const code =
          error instanceof ProviderError
            ? "PROVIDER_FAILED"
            : error instanceof RecipeValidationError
              ? "RECIPE_INVALID"
              : "INTERNAL";
        push("error", { code });
      } finally {
        request.signal.removeEventListener("abort", forwardAbort);
        if (heartbeat) {
          clearInterval(heartbeat);
          heartbeat = null;
        }
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Stream already closed by client disconnect
          }
        }
      }
    },
    cancel() {
      closed = true;
      if (heartbeat) {
        clearInterval(heartbeat);
        heartbeat = null;
      }
      request.signal.removeEventListener("abort", forwardAbort);
      abortController.abort();
    },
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
