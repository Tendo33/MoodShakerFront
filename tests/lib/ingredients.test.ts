import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findAlcoholicIngredients } from "@/lib/ai/generate";
import { classifyIngredientName, toComputableRecipe } from "@/lib/domain/ingredients";
import { computePantryInsight } from "@/lib/domain/similarity";
import { sampleRecipe } from "../fixtures/recipe";

describe("single-source ingredient classifier & computable RecipeV2 adapter", () => {
  it("allows alcohol-free lookalikes like agave syrup and ginger beer while blocking real beer and spirits", () => {
    assert.equal(classifyIngredientName("Agave syrup").alcoholStatus, "free");
    assert.equal(classifyIngredientName("龙舌兰糖浆").alcoholStatus, "free");
    assert.equal(classifyIngredientName("Ginger beer").alcoholStatus, "free");
    assert.equal(classifyIngredientName("酒渍樱桃").alcoholStatus, "contains");
    assert.equal(classifyIngredientName("糖渍樱桃").alcoholStatus, "free");
    assert.equal(classifyIngredientName("Ginger ale").alcoholStatus, "free");
    assert.equal(classifyIngredientName("Maraschino cherry").alcoholStatus, "free");
    assert.equal(classifyIngredientName("Maraschino liqueur").alcoholStatus, "contains");
    assert.equal(classifyIngredientName("姜汁啤酒").alcoholStatus, "free");

    assert.equal(classifyIngredientName("Lager beer").alcoholStatus, "contains");
    assert.equal(classifyIngredientName("啤酒").alcoholStatus, "contains");
    assert.equal(classifyIngredientName("Blanco tequila").alcoholStatus, "contains");
    assert.equal(classifyIngredientName("龙舌兰酒").alcoholStatus, "contains");
    assert.equal(classifyIngredientName("龙舌兰酒").stockableSpirit, "tequila");
  });

  it("evaluates EN/CN names and substitutes independently in zero-proof guard", () => {
    const clean = {
      cn: {
        ingredients: [
          { name: "龙舌兰糖浆", substitute: "蜂蜜" },
          { name: "姜汁啤酒", substitute: null },
        ],
      },
      en: {
        ingredients: [
          { name: "Agave syrup", substitute: "Honey" },
          { name: "Ginger beer", substitute: null },
        ],
      },
    };
    assert.deepEqual(findAlcoholicIngredients(clean), []);

    const leakyBeer = {
      cn: { ingredients: [{ name: "拉格啤酒", substitute: null }] },
      en: { ingredients: [{ name: "Lager beer", substitute: null }] },
    };
    assert.deepEqual(findAlcoholicIngredients(leakyBeer), ["Lager beer"]);

    const leakySub = {
      cn: { ingredients: [{ name: "西柚汁", substitute: "金巴利" }] },
      en: { ingredients: [{ name: "Grapefruit juice", substitute: "Campari" }] },
    };
    assert.deepEqual(findAlcoholicIngredients(leakySub), ["Campari"]);
  });

  it("computes identical multi-spirit pantry insights across SearchDrink, DrinkSummary, and DrinkRow shapes", () => {
    const searchShape = [{ slug: "duo", baseSpirit: "gin", ingredients: ["Gin", "White Rum", "Lime juice"] }];
    const summaryShape = [
      { slug: "duo", baseSpirit: "gin", ingredients: [{ name: "Gin" }, { name: "White Rum" }, { name: "Lime juice" }] },
    ];
    const rowShape = [
      {
        slug: "duo",
        baseSpirit: "gin",
        recipe: {
          ingredients: [
            { name: { cn: "金酒", en: "Gin" }, amount: { cn: "30", en: "30" }, unit: { cn: "ml", en: "ml" }, substitute: null },
            { name: { cn: "白朗姆酒", en: "White Rum" }, amount: { cn: "30", en: "30" }, unit: { cn: "ml", en: "ml" }, substitute: null },
          ],
        },
      },
    ];

    for (const pool of [searchShape, summaryShape, rowShape]) {
      const insight = computePantryInsight(pool, ["gin"]);
      assert.equal(insight.readyNow, 0);
      assert.equal(insight.almostReady, 1);
      assert.equal(insight.recommendations[0]?.spirit, "rum");
      assert.equal(insight.recommendations[0]?.unlocks, 1);
    }
  });

  it("lifts a stored Recipe into a computable RecipeV2 view", () => {
    const comp = toComputableRecipe(sampleRecipe);
    assert.equal(comp.containsAlcohol, true);
    assert.deepEqual(comp.requiredSpirits, ["gin"]);
    assert.equal(comp.ingredients[0].quantity, 30);
    assert.equal(comp.ingredients[0].category, "base_spirit");
    assert.equal(comp.ingredients[0].alcoholStatus, "contains");
  });
});
