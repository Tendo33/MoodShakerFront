import type { ChatFn, ChatMessage } from "@/lib/ai/provider";
import { buildRepairPrompt, buildSystemPrompt, buildUserPrompt, type RemixContext } from "@/lib/ai/prompts";
import { closestStrongGlass, type Order } from "@/lib/domain/order";
import { draftJsonSchema, parseDraft, toRecipe } from "@/lib/ai/draft";
import type { Recipe } from "@/lib/domain/recipe";

/** Non-alcoholic drinks that legitimately include "beer" or "non-alcoholic" in their name. */
const NON_ALCOHOLIC_EXCEPTIONS_RE =
  /\b(ginger beer|root beer|birch beer|non-alcoholic|alcohol-free|zero[- ]proof|virgin)\b|姜汁啤酒|根啤|无酒精|零酒精/i;

/** Alcoholic spirits, liqueurs, wines, and bitters that must never appear in a `none` mocktail. */
const ALCOHOLIC_INGREDIENT_RE =
  /\b(gin|vodka|rum|whiskey|whisky|bourbon|rye|scotch|tequila|mezcal|brandy|cognac|armagnac|pisco|absinthe|vermouth|campari|aperol|cointreau|triple sec|curacao|curaçao|amaro|chartreuse|liqueur|kahlua|baileys|amaretto|maraschino|st-germain|fernet|drambuie|benedictine|schnapps|champagne|prosecco|cava|sparkling wine|red wine|white wine|ros[eé] wine|sake|sherry|port|soju|baijiu|bitters|angostura|peychaud)\b|金酒|琴酒|伏特加|朗姆酒?|威士忌|波本|黑麦威士忌|龙舌兰|梅斯卡尔|白兰地|干邑|苦艾酒|味美思|金巴利|阿佩罗|君度|橙皮酒|利口酒|力娇酒|咖啡酒|杏仁酒|香槟|起泡酒|普罗塞克|红酒|白葡萄酒|清酒|雪莉酒|波特酒|烧酒|白酒|苦精/i;

/** Returns offending ingredient names when a zero-proof order contains alcoholic ingredients. */
export function findAlcoholicIngredients(draft: {
  cn: { ingredients: readonly { name: string }[] };
  en: { ingredients: readonly { name: string }[] };
}): string[] {
  const offenders: string[] = [];
  const len = Math.max(draft.en.ingredients.length, draft.cn.ingredients.length);
  for (let i = 0; i < len; i += 1) {
    const enName = draft.en.ingredients[i]?.name ?? "";
    const cnName = draft.cn.ingredients[i]?.name ?? "";
    const combined = `${enName} ${cnName}`;
    if (NON_ALCOHOLIC_EXCEPTIONS_RE.test(combined)) continue;
    if (ALCOHOLIC_INGREDIENT_RE.test(enName) || ALCOHOLIC_INGREDIENT_RE.test(cnName)) {
      offenders.push(enName || cnName);
    }
  }
  return offenders;
}

/** One generation plus at most one repair turn. Bounds the cost of a single request. */
export const MAX_CALLS = 2;

/** The model never produced a valid recipe. Nothing is stored. */
export class RecipeValidationError extends Error {
  constructor(readonly issues: string) {
    super("Generated recipe did not satisfy the output contract.");
    this.name = "RecipeValidationError";
  }
}

/** Accepts a bare JSON object or one inside a code fence; anything else is invalid. */
export function parseCompletion(content: string): unknown {
  const body = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

export async function generateRecipe(
  order: Order,
  chat: ChatFn,
  remix?: RemixContext | null,
): Promise<Recipe> {
  const messages: ChatMessage[] = [
    { role: "system", content: buildSystemPrompt(order.style) },
    { role: "user", content: buildUserPrompt(order, remix) },
  ];
  const jsonSchema = { name: "cocktail_recipe", schema: draftJsonSchema() };
  let issues = "";

  for (let call = 1; call <= MAX_CALLS; call += 1) {
    const content = await chat({ messages, jsonSchema });
    const payload = parseCompletion(content);

    if (payload === null) {
      issues = "- (root): response was not valid JSON";
    } else {
      const result = parseDraft(payload);
      if (result.ok) {
        // A mocktail order must never come back with alcohol in it, whatever the model says.
        const { baseSpirit } = result.draft;
        const alcoholLeaks = order.strength === "none" ? findAlcoholicIngredients(result.draft) : [];
        if (order.strength === "none" && (result.draft.alcoholLevel !== "none" || baseSpirit !== "none")) {
          issues = "- alcoholLevel/baseSpirit: the guest asked for no alcohol; return a mocktail with alcoholLevel `none` and baseSpirit `none`";
        } else if (alcoholLeaks.length > 0) {
          issues = `- ingredients: the guest asked for zero alcohol, but the recipe still lists alcoholic ingredient(s): ${alcoholLeaks.join(", ")}. Replace them with 100% alcohol-free ingredients.`;
        } else if (
          order.strength !== "none" &&
          order.spirits.length > 0 &&
          !(order.spirits as readonly string[]).includes(baseSpirit)
        ) {
          // The guest only has these bottles; a drink built on another one is useless to them.
          issues = `- baseSpirit: the guest only has ${order.spirits.join(", ")}; build the drink on one of them (classic: choose a different classic that uses one)`;
        } else if (closestStrongGlass(order) && result.draft.alcoholLevel !== "medium") {
          // Sparkling wine has no spirit-forward classic. Marking that glass high would put 高度 on a wine drink.
          issues = "- alcoholLevel: sparkling wine has no stronger classic; this glass is the closest one, so alcoholLevel is `medium`";
        } else {
          return toRecipe(result.draft);
        }
      } else {
        issues = result.issues;
      }
    }

    messages.push({ role: "assistant", content }, { role: "user", content: buildRepairPrompt(issues) });
  }

  throw new RecipeValidationError(issues);
}
