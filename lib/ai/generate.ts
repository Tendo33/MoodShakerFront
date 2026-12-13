import type { ChatFn, ChatMessage } from "@/lib/ai/provider";
import { buildRepairPrompt, buildSystemPrompt, buildUserPrompt, type RemixContext } from "@/lib/ai/prompts";
import { classifyIngredientName } from "@/lib/domain/ingredients";
import { closestStrongGlass, type Order } from "@/lib/domain/order";
import { draftJsonSchema, parseDraft, toRecipe } from "@/lib/ai/draft";
import type { Recipe } from "@/lib/domain/recipe";

/**
 * Returns offending ingredient or substitute names when a zero-proof order contains
 * alcoholic ingredients. Evaluates EN and CN names independently (and checks substitutes)
 * so one language's wording can never mask an alcoholic spirit or beer in the other.
 */
export function findAlcoholicIngredients(draft: {
  cn: { ingredients: readonly { name: string; substitute?: string | null }[] };
  en: { ingredients: readonly { name: string; substitute?: string | null }[] };
}): string[] {
  const offenders: string[] = [];
  const len = Math.max(draft.en.ingredients.length, draft.cn.ingredients.length);
  for (let i = 0; i < len; i += 1) {
    const enItem = draft.en.ingredients[i];
    const cnItem = draft.cn.ingredients[i];
    const enStatus = enItem?.name ? classifyIngredientName(enItem.name).alcoholStatus : "free";
    const cnStatus = cnItem?.name ? classifyIngredientName(cnItem.name).alcoholStatus : "free";
    if (enStatus === "contains" || cnStatus === "contains") {
      offenders.push(enItem?.name || cnItem?.name || "alcoholic ingredient");
      continue;
    }
    const enSub = enItem?.substitute ? classifyIngredientName(enItem.substitute).alcoholStatus : "free";
    const cnSub = cnItem?.substitute ? classifyIngredientName(cnItem.substitute).alcoholStatus : "free";
    if (enSub === "contains" || cnSub === "contains") {
      offenders.push(enItem?.substitute || cnItem?.substitute || "alcoholic substitute");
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

export type PourStage = "preparing" | "drafting" | "validating" | "repairing" | "saving";

export async function generateRecipe(
  order: Order,
  chat: ChatFn,
  remix?: RemixContext | null,
  hooks?: {
    onStage?: (stage: "drafting" | "validating" | "repairing", attempt: number) => void;
    signal?: AbortSignal;
  },
): Promise<Recipe> {
  const messages: ChatMessage[] = [
    { role: "system", content: buildSystemPrompt(order.style) },
    { role: "user", content: buildUserPrompt(order, remix) },
  ];
  const jsonSchema = { name: "cocktail_recipe", schema: draftJsonSchema() };
  let issues = "";

  for (let call = 1; call <= MAX_CALLS; call += 1) {
    if (hooks?.signal?.aborted) {
      throw hooks.signal.reason instanceof Error
        ? hooks.signal.reason
        : new DOMException("Recipe generation aborted", "AbortError");
    }
    hooks?.onStage?.(call === 1 ? "drafting" : "repairing", call);
    const content = await chat({ messages, jsonSchema, signal: hooks?.signal });
    if (hooks?.signal?.aborted) {
      throw hooks.signal.reason instanceof Error
        ? hooks.signal.reason
        : new DOMException("Recipe generation aborted", "AbortError");
    }
    hooks?.onStage?.("validating", call);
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
