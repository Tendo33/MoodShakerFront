import { foreignWords, isIceOnly, readSideIngredient, readSideStep } from "@/lib/ai/draft";
import { createJsonReader } from "@/lib/ai/json-stream";
import { orderCodeIssue } from "@/lib/ai/order-check";
import { classifyIngredientName, mentionsAlcohol } from "@/lib/domain/ingredients";
import type { Order } from "@/lib/domain/order";
import type { RecipePartial } from "@/lib/domain/partial";

/**
 * Turns the model's text into partials the guest may see, as it is written.
 *
 * Anything that is certain to fail the full validation holds back the rest of
 * the draft: showing it would only mean taking it away again. For a no-alcohol
 * order that includes any ingredient or substitute with alcohol in it, so none
 * of them is ever sent. A draft that passes here is still not a recipe; only
 * `generateRecipe` decides that.
 */
export function createPartialReader(
  order: Order,
  onPartial: (partial: RecipePartial) => void,
): (chunk: string) => void {
  const { locale } = order;
  const codes: { baseSpirit?: string; alcoholLevel?: string } = {};
  let held = false;
  let ingredients = 0;
  let steps = 0;

  /** Text in the wrong language costs a repair, so it ends the preview too. */
  const speaks = (...texts: (string | null)[]) => {
    if (foreignWords(texts.filter(Boolean).join(" "), locale).size > 0) held = true;
    return !held;
  };

  return createJsonReader((path, value) => {
    if (held) return;
    const [root, field] = path;

    if (path.length === 1 && (root === "baseSpirit" || root === "alcoholLevel")) {
      codes[root] = String(value);
      return;
    }
    if (root !== locale) return;
    // The codes come first in the contract. Without them the order cannot be checked, so nothing is shown.
    if (!codes.baseSpirit || !codes.alcoholLevel || orderCodeIssue(order, codes.baseSpirit, codes.alcoholLevel)) {
      held = true;
      return;
    }

    if (path.length === 1) {
      onPartial({ field: "written" });
      return;
    }
    if (path.length === 2 && (field === "name" || field === "description" || field === "servingGlass")) {
      const text = typeof value === "string" ? value.trim() : "";
      if (text && speaks(text)) onPartial({ field, value: text });
      return;
    }
    if (path.length !== 3) return;

    if (field === "ingredients") {
      const item = readSideIngredient(value, locale);
      if (!item) {
        held = true;
        return;
      }
      if (order.strength === "none" && [item.name, item.substitute ?? ""].some(containsAlcohol)) {
        held = true;
        return;
      }
      if (isIceOnly(item.name, locale)) return;
      if (speaks(item.name, item.amount, item.unit, item.substitute)) {
        onPartial({ field: "ingredient", index: ingredients, value: item });
        ingredients += 1;
      }
    } else if (field === "steps") {
      const item = readSideStep(value);
      if (item && order.strength === "none" && mentionsAlcohol(`${item.description} ${item.tips ?? ""}`)) {
        held = true;
        return;
      }
      if (item && speaks(item.description, item.tips)) {
        onPartial({ field: "step", index: steps, value: item });
        steps += 1;
      }
    }
  });
}

function containsAlcohol(name: string): boolean {
  return classifyIngredientName(name).alcoholStatus === "contains";
}
