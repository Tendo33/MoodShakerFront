import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateRecipe, MAX_CALLS, RecipeValidationError } from "@/lib/ai/generate";
import { methodIssues, type CheckedDrink } from "@/lib/ai/method-check";
import { mentionsAlcohol } from "@/lib/domain/ingredients";
import type { Order } from "@/lib/domain/order";
import type { AlcoholLevel, BaseSpirit } from "@/lib/domain/vocabulary";
import { seedDrinks } from "@/scripts/seed-data";
import { sampleDraft } from "../fixtures/recipe";

type Line = [cn: string, en: string, amount?: string, unit?: string | null];

function drink(baseSpirit: BaseSpirit, alcoholLevel: AlcoholLevel, items: Line[], steps: [cn: string, en: string][]): CheckedDrink {
  const side = (at: 0 | 1) => ({
    ingredients: items.map((item) => ({ name: item[at], amount: item[2] ?? "1", unit: item[3] ?? null })),
    steps: steps.map((step) => ({ description: step[at], tips: null })),
  });
  return { baseSpirit, alcoholLevel, cn: side(0), en: side(1) };
}

const gin: Line = ["金酒", "Gin", "30", "ml"];
const tonic: Line = ["汤力水", "Tonic water", "to top"];
const lemon: Line = ["柠檬汁", "Lemon juice", "20", "ml"];
const soda: Line = ["苏打水", "Soda water", "to top"];
const ice: [string, string] = ["杯中装满冰块。", "Fill the glass with ice."];

describe("reasonable methods pass", () => {
  it("every house drink", () => {
    for (const { recipe } of seedDrinks) {
      const side = (locale: "cn" | "en") => ({
        ingredients: recipe.ingredients.map((item) => ({ name: item.name[locale], amount: item.amount[locale], unit: item.unit?.[locale] ?? null })),
        steps: recipe.steps.map((step) => ({ description: step.description[locale], tips: step.tips?.[locale] ?? null })),
      });
      assert.equal(methodIssues({ ...recipe, cn: side("cn"), en: side("en") }), null, recipe.name.en);
    }
  });

  const fine: Record<string, CheckedDrink> = {
    "a gin and tonic stirred once the tonic is in": drink("gin", "low", [gin, tonic], [
      ice,
      ["倒入金酒。", "Pour in the gin."],
      ["加满汤力水，轻轻提拉一下。", "Top with the tonic water and lift once with the spoon."],
    ]),
    "a whisky highball chilled over ice first, and mixed again after the soda": drink("whiskey", "low", [["威士忌", "Whiskey", "30", "ml"], soda], [
      ["杯中加冰，倒入威士忌搅拌。", "Stir the whiskey over ice."],
      ["加满苏打水。", "Top with soda water."],
      ["轻轻提拉一次。", "Lift gently once."],
    ]),
    "a collins whose spirit, juice and syrup are stirred before the soda": drink("gin", "low", [gin, lemon, soda], [
      ["倒入金酒和柠檬汁，搅匀。", "Pour in the gin and lemon juice and stir."],
      ["加满苏打水。", "Top with soda water."],
    ]),
    "a fizz shaken and topped in one step": drink("gin", "low", [gin, lemon, soda], [
      ["将金酒和柠檬汁加冰摇匀，滤入杯中，再加满苏打水。", "Shake the gin and lemon juice with ice, strain, then top with soda water."],
      ["即刻饮用。", "Serve at once."],
    ]),
    "everything but the soda in the shaker": drink("gin", "low", [gin, lemon, soda], [
      ["将除苏打水外的所有原料加冰摇匀。", "Shake everything except the soda water with ice."],
      ["滤入杯中，加满苏打水。", "Strain into the glass and top with soda water."],
    ]),
    "a warning not to shake": drink("gin", "low", [gin, tonic], [
      ["杯中加冰，倒入金酒。", "Pour the gin over ice."],
      ["加满汤力水，搅一下，不要摇晃。", "Top with tonic water and stir once. Do not shake it."],
    ]),
    "a flute that shares its name with the wine": drink("gin", "low", [gin, lemon, ["香槟", "Champagne", "to top"]], [
      ["冰镇香槟杯。", "Chill the champagne flute."],
      ["将金酒和柠檬汁加冰摇匀。", "Shake the gin and lemon juice with ice."],
      ["滤入杯中，加满香槟。", "Strain into the glass and top with champagne."],
    ]),
    "a sazerac, with its rinse and dashes": drink("whiskey", "high", [["黑麦威士忌", "Rye whiskey", "50", "ml"], ["佩肖苦精", "Peychaud's bitters", "2", "dash"], ["苦艾酒", "Absinthe", "to rinse"]], [
      ["用苦艾酒涮杯。", "Rinse the glass with absinthe."],
      ["将黑麦威士忌和苦精加冰搅拌，滤入杯中。", "Stir the rye whiskey and bitters over ice and strain into the glass."],
    ]),
    "an ingredient the recipe calls optional": drink("none", "none", [["红茶", "Black tea", "120", "ml"], lemon, ["纯净水（可选）", "Still water (optional)", "30", "ml"]], [
      ["倒入红茶和柠檬汁。", "Pour in the black tea and lemon juice."],
      ["搅匀。", "Stir."],
    ]),
    "a mocktail in a wine glass, with ginger ale and a cherry on a cocktail pick": drink("none", "none", [["红石榴糖浆", "Grenadine", "15", "ml"], ["姜汁汽水", "Ginger ale", "150", "ml"], ["樱桃", "Maraschino cherry"]], [
      ["葡萄酒杯中加冰，倒入红石榴糖浆。", "Fill a wine glass with ice and add the grenadine."],
      ["加满姜汁汽水。", "Top with ginger ale."],
      ["用酒签串起樱桃装饰。", "Garnish with the maraschino cherry on a pick."],
    ]),
  };
  for (const [name, made] of Object.entries(fine)) it(name, () => assert.equal(methodIssues(made)?.text ?? null, null));
});

describe("faults are found", () => {
  const faults: [string, CheckedDrink, RegExp, boolean][] = [
    [
      "a gin and tonic stirred before the tonic goes in",
      drink("gin", "low", [gin, tonic], [ice, ["倒入金酒。", "Pour in the gin."], ["轻轻搅拌。", "Stir gently."], ["加满汤力水。", "Top with tonic water."]]),
      /step 3 stirs before Tonic water/,
      false,
    ],
    [
      "tonic in a sealed shaker",
      drink("gin", "low", [gin, tonic], [["将金酒和汤力水倒入摇酒壶。", "Add the gin and tonic water to the shaker."], ["加冰用力摇匀。", "Add ice and shake hard."]]),
      /step 2 shakes Tonic water/,
      true,
    ],
    [
      "an ingredient no step uses",
      drink("gin", "low", [gin, lemon, tonic], [["杯中加冰，倒入金酒。", "Pour the gin over ice."], ["加满汤力水，搅拌。", "Top with tonic water and stir."]]),
      /no step uses Lemon juice/,
      false,
    ],
    ["a light drink with a strong pour", drink("gin", "low", [["金酒", "Gin", "60", "ml"], tonic], [["倒入金酒。", "Pour in the gin."], ["加满汤力水。", "Top with tonic water."]]), /`low` but the recipe pours 60 ml/, true],
    ["a strong drink with a light pour", drink("whiskey", "high", [["威士忌", "Whiskey", "30", "ml"], ["苦精", "Bitters", "2", "dash"]], [["倒入威士忌和苦精。", "Pour in the whiskey and bitters."], ["加冰搅拌。", "Stir over ice."]]), /`high` but the recipe pours 30 ml/, true],
    ["a spirit in the steps of a mocktail", drink("none", "none", [lemon, soda], [["倒入柠檬汁和朗姆酒。", "Pour in the lemon juice and rum."], ["加满苏打水，搅拌。", "Top with soda water and stir."]]), /step 1 names alcohol/, true],
  ];
  for (const [name, made, text, serious] of faults) {
    it(name, () => {
      const issues = methodIssues(made);
      assert.match(issues?.text ?? "", text);
      assert.equal(issues?.serious, serious);
    });
  }
});

it("tells poured alcohol from the words around it", () => {
  for (const text of ["滤入冰镇的香槟杯", "Strain into a wine glass", "加满姜汁啤酒", "Top with ginger ale", "Skip it, no rum needed", "不加朗姆酒也好喝", "Use a cocktail shaker", "放入摇酒壶"]) {
    assert.equal(mentionsAlcohol(text), false, text);
  }
  for (const text of ["加入朗姆酒", "Add a splash of vodka", "淋上金巴利", "Top with prosecco in a champagne flute", "倒入白葡萄酒"]) {
    assert.equal(mentionsAlcohol(text), true, text);
  }
});

describe("in a pour", () => {
  const order: Order = { locale: "cn", mood: "unwind", strength: "light", spirits: ["gin"], skill: "beginner", style: "classic", notes: "" };
  const withSteps = (cn: string[], en: string[]) => ({
    ...sampleDraft,
    cn: { ...sampleDraft.cn, steps: cn.map((description) => ({ description, tips: null })) },
    en: { ...sampleDraft.en, steps: en.map((description) => ({ description, tips: null })) },
  });
  const tooSoon = withSteps(["加冰倒入金酒，搅拌。", "加满汤力水。"], ["Pour the gin over ice and stir.", "Top with tonic water."]);
  const shaken = withSteps(["将金酒和汤力水倒入摇壶。", "加冰摇匀。"], ["Add gin and tonic water to the shaker.", "Shake with ice."]);

  function replying(...drafts: object[]) {
    const asked: string[] = [];
    return {
      asked,
      chat: async ({ messages }: { messages: { content: string }[] }) => {
        asked.push(messages.at(-1)!.content);
        return JSON.stringify(drafts.shift());
      },
    };
  }

  it("a fault goes back to the model with what to change", async () => {
    const { chat, asked } = replying(tooSoon, sampleDraft);
    await generateRecipe(order, chat);
    assert.equal(asked.length, 2);
    assert.match(asked[1], /stirs before Tonic water/);
  });

  it("an untidy method that survives the repair is still served; a dangerous one is not", async () => {
    assert.equal((await generateRecipe(order, replying(tooSoon, tooSoon).chat)).baseSpirit, "gin");
    const { chat, asked } = replying(shaken, shaken);
    await assert.rejects(generateRecipe(order, chat), RecipeValidationError);
    assert.equal(asked.length, MAX_CALLS);
  });

  it("a drink of another strength than the one ordered goes back", async () => {
    const { chat, asked } = replying({ ...sampleDraft, alcoholLevel: "high" }, sampleDraft);
    await generateRecipe(order, chat);
    assert.match(asked[1], /asked for light/);
  });
});
