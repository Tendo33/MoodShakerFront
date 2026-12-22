import type { ChatFn, ChatMessage } from "@/lib/ai/provider";
import { buildRepairPrompt, buildSystemPrompt, buildUserPrompt, type RemixContext } from "@/lib/ai/prompts";
import { classifyIngredientName } from "@/lib/domain/ingredients";
import type { Order } from "@/lib/domain/order";
import { orderCodeIssue } from "@/lib/ai/order-check";
import { methodIssues } from "@/lib/ai/method-check";
import { createPartialReader } from "@/lib/ai/partial";
import { draftJsonSchema, parseDraft, toRecipe } from "@/lib/ai/draft";
import type { RecipePartial } from "@/lib/domain/partial";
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

export interface GenerateHooks {
  onStage?: (stage: "drafting" | "validating" | "repairing", attempt: number) => void;
  /** Given, the model is asked to stream and each finished part of the guest's version is passed on. */
  onPartial?: (partial: RecipePartial) => void;
  signal?: AbortSignal;
}

export async function generateRecipe(
  order: Order,
  chat: ChatFn,
  remix?: RemixContext | null,
  hooks?: GenerateHooks,
): Promise<Recipe> {
  const messages: ChatMessage[] = [
    { role: "system", content: buildSystemPrompt(order.style, order.locale) },
    { role: "user", content: buildUserPrompt(order, remix) },
  ];
  const jsonSchema = { name: "cocktail_recipe", schema: draftJsonSchema(order.locale) };
  const { onPartial } = hooks ?? {};
  let shown = false;
  let issues = "";

  for (let call = 1; call <= MAX_CALLS; call += 1) {
    if (hooks?.signal?.aborted) {
      throw hooks.signal.reason instanceof Error
        ? hooks.signal.reason
        : new DOMException("Recipe generation aborted", "AbortError");
    }
    hooks?.onStage?.(call === 1 ? "drafting" : "repairing", call);
    if (call > 1 && shown) onPartial?.({ field: "reset" });
    const onDelta =
      onPartial &&
      createPartialReader(order, (partial) => {
        shown = true;
        onPartial(partial);
      });
    const content = await chat({ messages, jsonSchema, signal: hooks?.signal, onDelta });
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
        const { draft } = result;
        const codeIssue = orderCodeIssue(order, draft.baseSpirit, draft.alcoholLevel);
        const alcoholLeaks = order.strength === "none" ? findAlcoholicIngredients(draft) : [];
        if (codeIssue) {
          issues = codeIssue;
        } else if (alcoholLeaks.length > 0) {
          issues = `- ingredients: the guest asked for zero alcohol, but the recipe still lists alcoholic ingredient(s): ${alcoholLeaks.join(", ")}. Replace them with 100% alcohol-free ingredients.`;
        } else {
          const method = methodIssues(draft);
          // After its one repair, a drink that is only untidy is worth more to the guest than an error page.
          if (!method || (call === MAX_CALLS && !method.serious)) return toRecipe(draft);
          issues = method.text;
        }
      } else {
        issues = result.issues;
      }
    }

    messages.push({ role: "assistant", content }, { role: "user", content: buildRepairPrompt(issues) });
  }

  throw new RecipeValidationError(issues);
}
