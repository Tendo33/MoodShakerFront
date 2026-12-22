import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ingredientsByStep, mentionedIngredients, poursByStep } from "@/lib/domain/steps";
import { seedDrinks } from "@/scripts/seed-data";

const named = (text: string, names: string[]) => [...new Set(mentionedIngredients(text, names).map((hit) => names[hit.index]))];

describe("mentionedIngredients", () => {
  it("finds an ingredient by a shorter name for it", () => {
    assert.deepEqual(named("倒入金酒和柠檬汁", ["伦敦干金酒", "鲜榨柠檬汁（过滤）"]), ["伦敦干金酒", "鲜榨柠檬汁（过滤）"]);
    assert.deepEqual(named("Add the gin and lemon juice.", ["London dry gin", "Fresh lemon juice"]), ["London dry gin", "Fresh lemon juice"]);
    assert.deepEqual(named("Top with raspberries", ["Raspberry"]), ["Raspberry"]);
  });

  it("gives a name to the ingredient it fits best", () => {
    assert.deepEqual(named("挂上柠檬皮", ["柠檬汁", "柠檬皮"]), ["柠檬皮"]);
    assert.deepEqual(named("Garnish with a lemon peel", ["Lemon juice", "Lemon peel"]), ["Lemon peel"]);
    assert.deepEqual(named("加入黑朗姆酒", ["白朗姆酒", "黑朗姆酒"]), ["黑朗姆酒"]);
  });

  it("does not take a describing word for a name", () => {
    assert.deepEqual(named("Shake hard until cold, then keep the glass dry.", ["Dry vermouth", "Cold brew"]), []);
  });

  it("does not take a glass for the wine it is named after", () => {
    assert.deepEqual(named("Strain into a chilled wine glass", ["Dry sparkling wine"]), []);
    assert.deepEqual(named("滤入冰镇过的葡萄酒杯", ["白葡萄酒"]), []);
  });

  it("points at the text it matched", () => {
    const text = "Squeeze the limes over ice";
    const [hit] = mentionedIngredients(text, ["Fresh lime juice"]);
    assert.equal(text.slice(hit.start, hit.end), "limes");
  });
});

describe("ingredientsByStep", () => {
  const names = ["金酒", "柠檬汁", "汤力水", "柠檬片"];

  it("gives 'everything else' to the step that says it", () => {
    assert.deepEqual(ingredientsByStep(["将除汤力水外的所有原料倒入摇酒壶", "倒入汤力水", "放上柠檬片"], names), [[0, 1], [2], [3]]);
    assert.deepEqual(
      ingredientsByStep(["Shake all ingredients except the tonic water.", "Top with tonic water."], ["Gin", "Lime juice", "Tonic water"]),
      [[0, 1], [2]],
    );
  });

  it("leaves an ingredient no step mentions out of every step", () => {
    assert.equal(ingredientsByStep(["倒入金酒", "加满汤力水"], names).flat().includes(1), false);
  });

  it("puts an amount beside the first step that uses it", () => {
    assert.deepEqual(poursByStep(["杯中加入金酒和柠檬汁", "再搅拌金酒与柠檬汁", "加满汤力水"], names), [[0, 1], [], [2]]);
  });
});

it("accounts for every ingredient of every house drink, in both languages", () => {
  for (const drink of seedDrinks) {
    for (const locale of ["cn", "en"] as const) {
      const names = drink.recipe.ingredients.map((item) => item.name[locale]);
      const used = new Set(ingredientsByStep(drink.recipe.steps.map((step) => step.description[locale]), names).flat());
      assert.deepEqual(names.filter((name, index) => !used.has(index) && !/可选|optional/i.test(name)), [], `${drink.recipe.name.en} (${locale})`);
    }
  }
});
