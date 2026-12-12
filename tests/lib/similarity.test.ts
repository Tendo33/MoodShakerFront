import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computePantryInsight, rankSimilarDrinks, type ComparableDrink } from "@/lib/domain/similarity";
import { sampleRecipe } from "../fixtures/recipe";

function drink(
  id: string,
  patch: Partial<ComparableDrink> & { ingredientEn?: string[] } = {},
): ComparableDrink {
  const { ingredientEn, ...rest } = patch;
  return {
    id,
    slug: id,
    mood: "unwind",
    baseSpirit: "gin",
    alcoholLevel: "low",
    flavorProfiles: ["bitter", "refreshing"],
    recipe: ingredientEn
      ? {
          ingredients: ingredientEn.map((en) => ({
            name: { cn: en, en },
            amount: { cn: "30", en: "30" },
            unit: { cn: "ml", en: "ml" },
            substitute: null,
          })),
        }
      : sampleRecipe,
    publishedAt: new Date("2026-06-01T00:00:00Z"),
    ...rest,
  };
}

describe("rankSimilarDrinks", () => {
  it("ranks flavour, mood, spirit, and distinctive ingredient kinship ahead of unrelated drinks", () => {
    const source = drink("negroni", {
      mood: "reflect",
      baseSpirit: "gin",
      alcoholLevel: "high",
      flavorProfiles: ["bitter", "herbal"],
      ingredientEn: ["Gin", "Campari", "Sweet vermouth"],
    });

    const boulevardier = drink("boulevardier", {
      mood: "reflect",
      baseSpirit: "whiskey",
      alcoholLevel: "high",
      flavorProfiles: ["bitter", "herbal"],
      ingredientEn: ["Bourbon", "Campari", "Sweet vermouth"],
    });

    const ginTonic = drink("gin-tonic", {
      mood: "unwind",
      baseSpirit: "gin",
      alcoholLevel: "low",
      flavorProfiles: ["bitter", "refreshing"],
      ingredientEn: ["Gin", "Tonic water"],
    });

    const mocktail = drink("berry-fizz", {
      mood: "celebrate",
      baseSpirit: "none",
      alcoholLevel: "none",
      flavorProfiles: ["sweet", "fruity"],
      ingredientEn: ["Blackberries", "Honey"],
    });

    const ranked = rankSimilarDrinks(source, [source, mocktail, ginTonic, boulevardier], 3);
    assert.deepEqual(
      ranked.map((m) => m.row.id),
      ["boulevardier", "gin-tonic", "berry-fizz"],
    );
    assert.deepEqual(ranked[0].sharedFlavors, ["bitter", "herbal"]);
    assert.equal(ranked[0].sameMood, true);
    assert.equal(ranked[1].sameSpirit, true);
  });
});

describe("computePantryInsight", () => {
  const catalog = [
    { slug: "gt", baseSpirit: "gin" },
    { slug: "f75", baseSpirit: "gin" },
    { slug: "negroni", baseSpirit: "gin" },
    { slug: "boul", baseSpirit: "whiskey" },
    { slug: "toddy", baseSpirit: "whiskey" },
    { slug: "mule", baseSpirit: "vodka" },
    { slug: "tea", baseSpirit: "none" },
  ];

  it("counts ready drinks and ranks the unowned bottle that unlocks the most recipes", () => {
    const empty = computePantryInsight(catalog, []);
    assert.equal(empty.totalCatalog, 7);
    assert.equal(empty.readyNow, 1);
    assert.equal(empty.recommendations[0].spirit, "gin");
    assert.equal(empty.recommendations[0].unlocks, 3);
    assert.deepEqual(empty.recommendations[0].sampleSlugs, ["gt", "f75", "negroni"]);

    const withGin = computePantryInsight(catalog, ["gin"]);
    assert.equal(withGin.readyNow, 4);
    assert.equal(withGin.almostReady, 3);
    assert.equal(withGin.recommendations[0].spirit, "whiskey");
    assert.equal(withGin.recommendations[0].unlocks, 2);
  });

  it("accounts for multi-spirit recipes when ingredient names are provided", () => {
    const multiCatalog = [
      {
        slug: "french-75",
        baseSpirit: "gin",
        ingredients: [{ name: "Gin" }, { name: "Champagne" }, { name: "Lemon juice" }],
      },
      {
        slug: "gin-tonic",
        baseSpirit: "gin",
        ingredients: [{ name: "Gin" }, { name: "Tonic water" }],
      },
    ];
    const withGinOnly = computePantryInsight(multiCatalog, ["gin"]);
    assert.equal(withGinOnly.readyNow, 1);
    assert.equal(withGinOnly.almostReady, 1);
    assert.equal(withGinOnly.recommendations[0].spirit, "sparkling");
    assert.equal(withGinOnly.recommendations[0].unlocks, 1);
  });
});
