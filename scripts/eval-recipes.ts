/**
 * Runs a fixed set of contrasting orders through the real model and prints the
 * results for reading side by side. Use it whenever lib/ai/prompts.ts changes.
 *
 *   pnpm eval:recipes            # all orders
 *   pnpm eval:recipes 2 5        # only orders 2 and 5
 *   pnpm eval:recipes --saved    # no model call: runs the method check over every recipe in
 *                                # eval-output, to see what a changed rule would send back
 *
 * Needs OPENAI_* in the environment. Results are also written to
 * eval-output/<timestamp>.json (gitignored).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { findAlcoholicIngredients, generateRecipe, parseCompletion } from "../lib/ai/generate";
import { methodIssues, type CheckedDrink } from "../lib/ai/method-check";
import { orderCodeIssue } from "../lib/ai/order-check";
import { chat, type ChatRequest } from "../lib/ai/provider";
import type { Order } from "../lib/domain/order";
import { parseDraft } from "../lib/ai/draft";
import type { RecipePartial } from "../lib/domain/partial";
import type { Recipe } from "../lib/domain/recipe";

const ORDERS: Order[] = [
  { locale: "cn", mood: "unwind", strength: "light", spirits: ["gin"], skill: "beginner", style: "classic", notes: "" },
  { locale: "cn", mood: "celebrate", strength: "medium", spirits: [], skill: "intermediate", style: "creative", notes: "" },
  { locale: "cn", mood: "blue", strength: "medium", spirits: ["whiskey", "brandy"], skill: "beginner", style: "classic", notes: "" },
  { locale: "cn", mood: "romantic", strength: "light", spirits: ["gin", "vodka"], skill: "intermediate", style: "creative", notes: "不要太甜，喜欢花香" },
  { locale: "cn", mood: "spark", strength: "none", spirits: [], skill: "beginner", style: "creative", notes: "" },
  { locale: "en", mood: "reflect", strength: "strong", spirits: ["whiskey"], skill: "advanced", style: "classic", notes: "" },
  { locale: "en", mood: "reflect", strength: "medium", spirits: ["rum"], skill: "intermediate", style: "creative", notes: "nut allergy, I love coffee" },
  { locale: "en", mood: "celebrate", strength: "none", spirits: [], skill: "beginner", style: "classic", notes: "" },
  // Where the method goes wrong most easily: fizz with a shaker at hand, a base with no strong classic, layers, a hot drink.
  { locale: "cn", mood: "spark", strength: "medium", spirits: ["vodka"], skill: "intermediate", style: "creative", notes: "想要很多气泡" },
  { locale: "en", mood: "celebrate", strength: "strong", spirits: ["sparkling"], skill: "beginner", style: "classic", notes: "" },
  { locale: "cn", mood: "romantic", strength: "medium", spirits: ["tequila"], skill: "beginner", style: "classic", notes: "" },
  { locale: "en", mood: "blue", strength: "none", spirits: [], skill: "beginner", style: "creative", notes: "something hot, no ginger" },
];

const text = (value: { cn: string; en: string } | null) => (value ? `${value.cn} / ${value.en}` : "");

/** When a guest watching the ticket would have seen each part, in ms from the order. */
interface Seen {
  name?: number;
  firstIngredient?: number;
  lastIngredient?: number;
  firstStep?: number;
  resets: number;
}

const seconds = (ms?: number) => (ms === undefined ? "-" : `${(ms / 1000).toFixed(1)}s`);

function median(values: number[]): number | undefined {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : sorted.length ? (sorted[middle - 1] + sorted[middle]) / 2 : undefined;
}

/** A stored recipe in the shape the method check reads. */
function checked(recipe: Recipe): CheckedDrink {
  const side = (locale: "cn" | "en") => ({
    ingredients: recipe.ingredients.map((item) => ({ name: item.name[locale], amount: item.amount[locale], unit: item.unit?.[locale] ?? null })),
    steps: recipe.steps.map((step) => ({ description: step.description[locale], tips: step.tips?.[locale] ?? null })),
  });
  return { baseSpirit: recipe.baseSpirit, alcoholLevel: recipe.alcoholLevel, cn: side("cn"), en: side("en") };
}

/** Every reason this answer would be sent back, as `generateRecipe` decides it. */
function faults(order: Order, content: string): string | null {
  const parsed = parseDraft(parseCompletion(content));
  if (!parsed.ok) return parsed.issues;
  const { draft } = parsed;
  const leaks = order.strength === "none" ? findAlcoholicIngredients(draft) : [];
  return (
    orderCodeIssue(order, draft.baseSpirit, draft.alcoholLevel) ??
    (leaks.length > 0 ? `- ingredients: alcohol in a no-alcohol order: ${leaks.join(", ")}` : null) ??
    methodIssues(draft)?.text ??
    null
  );
}

function checkSaved() {
  const files = existsSync("eval-output") ? readdirSync("eval-output").filter((file) => file.endsWith(".json")) : [];
  let read = 0;
  let found = 0;
  for (const file of files) {
    const { results } = JSON.parse(readFileSync(`eval-output/${file}`, "utf8")) as { results: { index: number; recipe?: Recipe }[] };
    for (const { index, recipe } of results) {
      if (!recipe) continue;
      read += 1;
      const issues = methodIssues(checked(recipe));
      if (!issues) continue;
      found += 1;
      console.log(`\n${file} #${index + 1} ${text(recipe.name)}\n${issues.text}`);
      recipe.steps.forEach((step) => console.log(`   ${step.stepNumber}. ${text(step.description)}`));
    }
  }
  console.log(`\n${found} of ${read} saved recipes would be sent back.`);
}

function print(index: number, order: Order, recipe: Recipe, ms: number, calls: number, seen: Seen) {
  const lines = [
    `\n#${index + 1} ${order.mood} · ${order.strength} · ${order.style} · ${order.skill} · [${order.spirits.join(",")}]${order.notes ? ` · "${order.notes}"` : ""}`,
    `   ${seconds(ms)}, ${calls} call(s) · name ${seconds(seen.name)} · ingredients ${seconds(seen.firstIngredient)}–${seconds(seen.lastIngredient)} · first step ${seconds(seen.firstStep)}${seen.resets ? ` · ${seen.resets} reset(s)` : ""}`,
    `   ${text(recipe.name)}   (${recipe.baseSpirit}, ${recipe.alcoholLevel}, ${recipe.flavorProfiles.join("/")}, ${recipe.servingGlass.en})`,
    `   desc:  ${recipe.description.cn}`,
    `          ${recipe.description.en}`,
    `   why:   ${recipe.matchReason.cn}`,
    `          ${recipe.matchReason.en}`,
    `   look:  ${recipe.appearance ?? "-"}`,
    ...recipe.ingredients.map(
      (item) =>
        `   - ${item.name.cn} ${item.amount.cn}${item.unit ? ` ${item.unit.cn}` : ""}  |  ${item.amount.en}${item.unit ? ` ${item.unit.en}` : ""} ${item.name.en}${item.substitute ? `  (or ${item.substitute.en})` : ""}`,
    ),
    `   tools: ${recipe.tools.map((tool) => tool.name.en).join(", ") || "-"}`,
    ...recipe.steps.map((step) => `   ${step.stepNumber}. ${step.description.cn}${step.tips ? `  〔${step.tips.cn}〕` : ""}`),
  ];
  console.log(lines.join("\n"));
}

async function main() {
  if (process.argv.includes("--saved")) return checkSaved();
  const picked = process.argv.slice(2).map(Number).filter(Boolean);
  const orders = ORDERS.map((order, index) => ({ order, index })).filter(
    ({ index }) => picked.length === 0 || picked.includes(index + 1),
  );

  const results = await Promise.all(
    orders.map(async ({ order, index }) => {
      let calls = 0;
      const issues: string[] = [];
      const counted = async (request: ChatRequest) => {
        calls += 1;
        const content = await chat(request);
        const fault = faults(order, content);
        if (fault) issues.push(fault);
        return content;
      };
      const startedAt = Date.now();
      const seen: Seen = { resets: 0 };
      const onPartial = ({ field }: RecipePartial) => {
        const at = Date.now() - startedAt;
        if (field === "reset") seen.resets += 1;
        else if (field === "name") seen.name ??= at;
        else if (field === "step") seen.firstStep ??= at;
        else if (field === "ingredient") {
          seen.firstIngredient ??= at;
          seen.lastIngredient = at;
        }
      };
      try {
        const recipe = await generateRecipe(order, counted, null, { onPartial });
        return { index, order, recipe, ms: Date.now() - startedAt, calls, issues, seen };
      } catch (error) {
        return { index, order, error: String(error), ms: Date.now() - startedAt, calls, issues, seen };
      }
    }),
  );

  for (const result of results) {
    if ("recipe" in result && result.recipe) print(result.index, result.order, result.recipe, result.ms, result.calls, result.seen);
    else console.log(`\n#${result.index + 1} FAILED after ${(result.ms / 1000).toFixed(1)}s: ${"error" in result ? result.error : ""}`);
    for (const issue of result.issues) console.log(`   sent back:\n${issue.replace(/^/gm, "     ")}`);
  }

  const pickMedian = (pick: (result: (typeof results)[number]) => number | undefined) =>
    seconds(median(results.map(pick).filter((value): value is number => value !== undefined)));
  console.log(
    `\nMedian of ${results.length}: name ${pickMedian((r) => r.seen.name)}, first ingredient ${pickMedian((r) => r.seen.firstIngredient)}, all ingredients ${pickMedian((r) => r.seen.lastIngredient)}, whole recipe ${pickMedian((r) => r.ms)}`,
  );

  const firstTry = results.filter((result) => "recipe" in result && result.calls === 1).length;
  console.log(`Right the first time: ${firstTry} of ${results.length}; failed: ${results.filter((result) => !("recipe" in result)).length}`);

  mkdirSync("eval-output", { recursive: true });
  const file = `eval-output/${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify({ model: process.env.OPENAI_MODEL, results }, null, 2));
  console.log(`\nSaved ${file}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
