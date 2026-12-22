import { isIceOnly } from "@/lib/ai/draft";
import { classifyIngredientName, mentionsAlcohol } from "@/lib/domain/ingredients";
import { ingredientsByStep } from "@/lib/domain/steps";
import type { AlcoholLevel, BaseSpirit } from "@/lib/domain/vocabulary";
import { parseNumericAmount } from "@/lib/measures";

/**
 * Whether the method makes the drink the ingredients describe. A finding costs
 * the guest a second call to the model, about forty seconds, so every rule here
 * only speaks when a bartender reading the recipe would stop: what it cannot
 * read, it lets pass. The rules were run over every recipe in eval-output and
 * the thirteen seeds (tests/lib/method-check.test.ts).
 */

interface Side {
  ingredients: readonly { name: string; amount: string; unit: string | null }[];
  steps: readonly { description: string; tips: string | null }[];
}

export interface CheckedDrink {
  baseSpirit: BaseSpirit;
  alcoholLevel: AlcoholLevel;
  cn: Side;
  en: Side;
}

const FIZZY =
  /苏打|汤力|气泡|起泡|可乐|雪碧|汽水|姜汁啤酒|姜啤|干姜水|根啤|香槟|普罗塞克|啤酒|\b(?:soda|tonic|cola|ginger (?:ale|beer)|root beer|sparkling|champagne|prosecco|cava|seltzer|beer|lager)\b/i;
/** Flat in spite of the word: 小苏打, soda syrup. */
const FLAT = /小苏打|糖浆|\b(?:syrup|baking)\b/i;
const OPTIONAL = /可选|optional/i;

const SHAKE = /摇(?!酒|壶|杯)|\bshak(?:e|ing)\b/i;
const STIR = /搅(?!拌(?:杯|勺|棒))|提拉|\b(?:stir(?!rer|ring glass)|swirl|lift(?:-stir)?\b)/i;
/** Cooling an empty glass is not mixing. */
const CHILLING_GLASS = /冰杯|预冷|(?:chill|cool)(?:ing)? (?:the|your|a) (?:\w+ )?(?:glass|coupe|flute|mug)/i;

/** "Do not shake it" is not shaking it. */
const TOLD_NOT_TO = /(?:不要|切勿|别|避免|不用|无需|不必)[^，。；]*|\b(?:do not|don't|never|avoid|no need to|without)\b[^,.;]*/gi;
const does = (action: RegExp, text: string) => action.test(text.replace(TOLD_NOT_TO, " "));

/** What each step handles, taking a name found in either language. */
function handled(drink: CheckedDrink): number[][] {
  const [cn, en] = [drink.cn, drink.en].map((side) =>
    ingredientsByStep(
      side.steps.map((step) => step.description),
      side.ingredients.map((item) => item.name),
    ),
  );
  return cn.map((items, step) => [...new Set([...items, ...(en[step] ?? [])])]);
}

const both = (drink: CheckedDrink, step: number) => `${drink.cn.steps[step].description} ${drink.en.steps[step]?.description ?? ""}`;
const names = (drink: CheckedDrink, items: readonly number[]) => items.map((index) => drink.en.ingredients[index].name).join(", ");

function unusedIngredients(drink: CheckedDrink, steps: number[][]): string | null {
  const used = new Set(steps.flat());
  // A garnish is sometimes placed in the tip.
  for (const side of [drink.cn, drink.en]) {
    const itemNames = side.ingredients.map((item) => item.name);
    ingredientsByStep(side.steps.map((step) => step.tips ?? ""), itemNames).flat().forEach((index) => used.add(index));
  }
  const missing = drink.en.ingredients
    .map((_, index) => index)
    .filter((index) => !used.has(index) && !isIceOnly(drink.en.ingredients[index].name, "en"))
    .filter((index) => !OPTIONAL.test(`${drink.en.ingredients[index].name} ${drink.cn.ingredients[index].name}`));
  return missing.length > 0
    ? `- steps: no step uses ${names(drink, missing)}; add each one to the step where it goes in, or drop it from the ingredients`
    : null;
}

/** The fizzy ingredients, and the first step that pours one. Null when there are none. */
function fizz(drink: CheckedDrink, steps: number[][]): { first: number; called: string } | null {
  const fizzy = drink.en.ingredients
    .map((item, index) => ({ index, text: `${item.name} ${drink.cn.ingredients[index].name}` }))
    .filter(({ text }) => FIZZY.test(text) && !FLAT.test(text))
    .map(({ index }) => index);
  const first = steps.findIndex((items) => items.some((index) => fizzy.includes(index)));
  return first < 0 ? null : { first, called: names(drink, fizzy) };
}

/** Pressure in a sealed shaker opens it. */
function shakenFizz(drink: CheckedDrink, steps: number[][]): string | null {
  const poured = fizz(drink, steps);
  if (!poured) return null;
  const shaken = steps.findIndex(
    (_, step) =>
      step >= poured.first && does(SHAKE, drink.cn.steps[step].description) && does(SHAKE, drink.en.steps[step].description),
  );
  if (shaken < 0 || (shaken === poured.first && topsAfterShaking(drink, shaken))) return null;
  return `- steps: step ${shaken + 1} shakes ${poured.called}; never shake anything fizzy. Shake the rest first, then top up with it in the glass`;
}

/** One liquid over ice has nothing to be stirred with yet: the gin stirred, then the tonic, then nothing. */
function stirredTooSoon(drink: CheckedDrink, steps: number[][]): string | null {
  const bubbles = fizz(drink, steps);
  if (!bubbles) return null;
  const mixedAfter = steps.some((_, step) => step >= bubbles.first && does(STIR, both(drink, step)));
  if (mixedAfter) return null;
  const poured = new Set<number>();
  for (let step = 0; step < bubbles.first; step += 1) {
    steps[step].forEach((index) => poured.add(index));
    const text = both(drink, step);
    if (poured.size === 1 && does(STIR, text) && !CHILLING_GLASS.test(text)) {
      return `- steps: step ${step + 1} stirs before ${bubbles.called} is in the glass and nothing mixes them afterwards; pour it first, then give one gentle stir`;
    }
  }
  return null;
}

/** "Shake the gin and lemon, strain, then top with soda" said in one step. */
function topsAfterShaking(drink: CheckedDrink, step: number): boolean {
  const { description } = drink.en.steps[step];
  const shake = description.search(/\bshak(?:e|ing)\b/i);
  const bubbles = description.search(FIZZY);
  return bubbles > shake || /\b(?:except|apart from|but|other than|before)\b/i.test(description);
}

/** Millilitres of spirit, and of everything else that brings strength. Null when an amount cannot be read. */
function strongVolumes(drink: CheckedDrink): { spirit: number; other: number } | null {
  const total = { spirit: 0, other: 0 };
  for (const [index, item] of drink.en.ingredients.entries()) {
    const info = [item.name, drink.cn.ingredients[index].name].map(classifyIngredientName).find((found) => found.alcoholStatus === "contains");
    if (!info || info.stockableSpirit === "sparkling" || info.category === "wine_or_beer") continue;
    const amount = parseNumericAmount(item.amount);
    const unit = item.unit?.trim().toLowerCase();
    const millilitres = amount === null ? null : unit === "ml" ? amount : unit === "cl" ? amount * 10 : unit === "oz" ? amount * 30 : null;
    if (info.category === "base_spirit") {
      if (millilitres === null) return null;
      total.spirit += millilitres;
    } else total.other += millilitres ?? 0; // dashes and rinses
  }
  return total;
}

/** Wide of the brief's numbers on purpose: this catches a wrong drink, not a generous hand. */
function strength(drink: CheckedDrink): string | null {
  if (drink.baseSpirit === "sparkling" || drink.baseSpirit === "other" || drink.baseSpirit === "none") return null;
  const volumes = strongVolumes(drink);
  if (!volumes) return null;
  const { spirit, other } = volumes;
  const written = `the recipe pours ${spirit} ml of spirit`;
  if (drink.alcoholLevel === "low" && spirit > 40) return `- ingredients: alcoholLevel is \`low\` but ${written}; use 15-30 ml`;
  if (drink.alcoholLevel === "medium" && (spirit > 70 || spirit + other < 30)) {
    return `- ingredients: alcoholLevel is \`medium\` but ${written}; use 40-50 ml`;
  }
  if (drink.alcoholLevel === "high" && spirit + other < 50) {
    return `- ingredients: alcoholLevel is \`high\` but ${written}; use 60 ml or more of spirit and fortified wine together`;
  }
  return null;
}

function alcoholInSteps(drink: CheckedDrink): string | null {
  if (drink.alcoholLevel !== "none") return null;
  const step = drink.cn.steps.findIndex((_, index) =>
    [drink.cn.steps[index], drink.en.steps[index]].some((item) => mentionsAlcohol(`${item.description} ${item.tips ?? ""}`)),
  );
  return step < 0 ? null : `- steps: step ${step + 1} names alcohol in a drink that has none; remove it from the step and its tip`;
}

export interface MethodIssues {
  /** Every finding, as lines for the repair turn. */
  text: string;
  /** Alcohol in a no-alcohol drink, a sealed fizzy shaker, or the wrong strength. Never stored, even after a repair. */
  serious: boolean;
}

/** Everything wrong with the method, or null. */
export function methodIssues(drink: CheckedDrink): MethodIssues | null {
  const steps = handled(drink);
  const serious = [alcoholInSteps(drink), shakenFizz(drink, steps), strength(drink)].filter(Boolean);
  const untidy = [unusedIngredients(drink, steps), stirredTooSoon(drink, steps)].filter(Boolean);
  const issues = [...serious, ...untidy];
  return issues.length > 0 ? { text: issues.join("\n"), serious: serious.length > 0 } : null;
}
