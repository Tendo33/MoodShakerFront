import { generateRecipe, RecipeValidationError, type PourStage } from "@/lib/ai/generate";
import type { RemixContext } from "@/lib/ai/prompts";
import { chat, ProviderError } from "@/lib/ai/provider";
import { createDrink, getPublishedDrink } from "@/lib/db/drinks";
import { consumeRateLimit } from "@/lib/db/rate-limit";
import { orderSchema } from "@/lib/domain/order";
import {
  createRequestId,
  fail,
  getClientIp,
  isSameOrigin,
  rateLimitHeaders,
  readJson,
} from "@/lib/http";
import { logger } from "@/lib/log";

export const dynamic = "force-dynamic";

const HEARTBEAT_MS = 10_000;

function formatSseEvent(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/**
 * Streaming pour endpoint (POST-SSE): keeps the exact same security contract as
 * `POST /api/drinks` (same-origin, Zod schema, rate limit, editToken only in body)
 * while streaming real server-side stage transitions and keepalive heartbeats.
 */
export async function POST(request: Request) {
  const requestId = createRequestId();
  const log = logger("pour-stream", { requestId });
  const startedAt = Date.now();

  if (!isSameOrigin(request)) return fail("FORBIDDEN_ORIGIN", 403, requestId);

  const parsed = orderSchema.safeParse(await readJson(request));
  if (!parsed.success) return fail("INVALID_PAYLOAD", 400, requestId);

  const limit = await consumeRateLimit(`pour:${getClientIp(request)}`, 4, 5 * 60_000);
  const limitHeaders = rateLimitHeaders(limit);
  if (!limit.allowed) return fail("RATE_LIMITED", 429, requestId, limitHeaders);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const push = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(formatSseEvent(event, data));
        } catch {
          closed = true;
        }
      };

      const heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(new TextEncoder().encode(": ping\n\n"));
        } catch {
          closed = true;
        }
      }, HEARTBEAT_MS);

      const emitStage = (stage: PourStage, extra?: Record<string, unknown>) => {
        push("stage", { stage, elapsedMs: Date.now() - startedAt, ...extra });
      };

      try {
        emitStage("validating");

        let remixContext: RemixContext | null = null;
        let effectiveOrder = parsed.data;
        if (parsed.data.remixFromSlug) {
          const sourceRow = await getPublishedDrink(parsed.data.remixFromSlug);
          if (sourceRow) {
            remixContext = {
              slug: sourceRow.slug ?? parsed.data.remixFromSlug,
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
            };
          } else {
            log.warn("Remix source not found; continuing without remix attribution", {
              remixFromSlug: parsed.data.remixFromSlug,
            });
            const { remixFromSlug: _dropped, ...plainOrder } = parsed.data;
            void _dropped;
            effectiveOrder = plainOrder;
          }
        }

        const recipe = await generateRecipe(effectiveOrder, chat, remixContext, {
          onStage(stage, attempt) {
            emitStage(stage, { attempt });
          },
        });

        emitStage("saving");
        const { drink, editToken } = await createDrink(effectiveOrder, recipe);
        const durationMs = Date.now() - startedAt;
        log.info("Drink poured (stream)", { drinkId: drink.id, durationMs });
        push("complete", { drink, editToken, durationMs });
      } catch (error) {
        log.error("Stream pour failed", { error, durationMs: Date.now() - startedAt });
        const code =
          error instanceof ProviderError
            ? "PROVIDER_FAILED"
            : error instanceof RecipeValidationError
              ? "RECIPE_INVALID"
              : "INTERNAL";
        push("error", { code });
      } finally {
        clearInterval(heartbeat);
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
  });

  return new Response(stream, {
    status: 200,
    headers: {
      ...limitHeaders,
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "X-Request-Id": requestId,
    },
  });
}
