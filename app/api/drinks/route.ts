import { generateRecipe, RecipeValidationError } from "@/lib/ai/generate";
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
  ok,
  rateLimitHeaders,
  readJson,
} from "@/lib/http";
import { logger } from "@/lib/log";

/** Pours a new private drink. The edit token is returned once, here, and never again. */
export async function POST(request: Request) {
  const requestId = createRequestId();
  const log = logger("pour", { requestId });
  const startedAt = Date.now();

  if (!isSameOrigin(request)) return fail("FORBIDDEN_ORIGIN", 403, requestId);

  const parsed = orderSchema.safeParse(await readJson(request));
  if (!parsed.success) return fail("INVALID_PAYLOAD", 400, requestId);

  try {
    const limit = await consumeRateLimit(`pour:${getClientIp(request)}`, 4, 5 * 60_000);
    const headers = rateLimitHeaders(limit);
    if (!limit.allowed) return fail("RATE_LIMITED", 429, requestId, headers);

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

    const recipe = await generateRecipe(effectiveOrder, chat, remixContext);
    const { drink, editToken } = await createDrink(effectiveOrder, recipe);

    log.info("Drink poured", { drinkId: drink.id, durationMs: Date.now() - startedAt });
    return ok({ drink, editToken }, { headers, requestId });
  } catch (error) {
    log.error("Pour failed", { error, durationMs: Date.now() - startedAt });
    if (error instanceof ProviderError) return fail("PROVIDER_FAILED", 502, requestId);
    if (error instanceof RecipeValidationError) return fail("RECIPE_INVALID", 502, requestId);
    return fail("INTERNAL", 500, requestId);
  }
}
