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
  rateLimitHeaders,
  readJson,
} from "@/lib/http";
import { logger } from "@/lib/log";
import { answerPour, streamPour } from "@/lib/pour-response";

export const dynamic = "force-dynamic";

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
 * `Accept: text/event-stream` gets POST-SSE with live stage telemetry, the
 * recipe piece by piece as it is written (`partial`, provisional) and keepalive
 * heartbeats; anything else waits for the outcome as JSON.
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

  const delivery = {
    requestId,
    editToken,
    headers,
    signal: request.signal,
    cancelUnclaimed: () => cancelUnclaimedPour(id),
    defer: (settled: Promise<void>) => after(() => settled),
  };
  return wantsStream ? streamPour(job, delivery) : answerPour(job, delivery);
}
