import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPublishedCatalog, queryPublishedCatalog } from "@/lib/db/catalog-cache";
import type { DrinkRow } from "@/lib/db/schema";
import { sampleRecipe } from "../fixtures/recipe";

function makeRow(id: string, slug: string, publishedAt: Date, patch: Partial<DrinkRow> = {}): DrinkRow {
  return {
    id,
    editTokenHash: null,
    order: null,
    recipe: sampleRecipe,
    baseSpirit: "gin",
    mood: "unwind",
    alcoholLevel: "low",
    flavorProfiles: ["bitter", "refreshing"],
    imageUrl: `/drinks/${slug}.webp`,
    thumbnailUrl: `/drinks/${slug}-thumb.webp`,
    slug,
    publishedAt,
    createdAt: publishedAt,
    ...patch,
  };
}

describe("published catalog index", () => {
  const t2 = new Date("2026-06-02T00:00:00Z");
  const t1 = new Date("2026-06-01T00:00:00Z");
  const catalog = buildPublishedCatalog([
    makeRow("a", "drink-a", t1, { mood: "romantic", baseSpirit: "whiskey", alcoholLevel: "high", flavorProfiles: ["smoky"] }),
    makeRow("b", "drink-b", t2, { mood: "unwind", baseSpirit: "gin", alcoholLevel: "low", flavorProfiles: ["refreshing", "herbal"] }),
    makeRow("c", "drink-c", t2, { mood: "unwind", baseSpirit: "rum", alcoholLevel: "medium", flavorProfiles: ["fruity", "refreshing"] }),
  ]);

  it("sorts newest first with id DESC tie-break and serves O(1) slug lookups", () => {
    assert.deepEqual(catalog.sorted.map((r) => r.id), ["c", "b", "a"]);
    assert.equal(catalog.bySlug.get("drink-b")?.id, "b");
    assert.equal(catalog.bySlug.get("missing"), undefined);
    assert.deepEqual(catalog.slugs.map((s) => s.slug), ["drink-c", "drink-b", "drink-a"]);
  });

  it("intersects multi-axis filters using inverted indexes", () => {
    assert.deepEqual(queryPublishedCatalog(catalog, {}).map((r) => r.id), ["c", "b", "a"]);
    assert.deepEqual(queryPublishedCatalog(catalog, { mood: "unwind" }).map((r) => r.id), ["c", "b"]);
    assert.deepEqual(queryPublishedCatalog(catalog, { mood: "unwind", flavor: "herbal" }).map((r) => r.id), ["b"]);
    assert.deepEqual(queryPublishedCatalog(catalog, { spirit: "whiskey", alcohol: "high" }).map((r) => r.id), ["a"]);
    assert.deepEqual(queryPublishedCatalog(catalog, { mood: "unwind", spirit: "tequila" }), []);
  });

  it("deduplicates repeated flavor profiles on a single row so pagination never repeats cards", () => {
    const dup = buildPublishedCatalog([
      makeRow("dup", "dup-slug", t2, { flavorProfiles: ["refreshing", "refreshing", "herbal"] }),
    ]);
    assert.deepEqual(queryPublishedCatalog(dup, { flavor: "refreshing" }).map((r) => r.id), ["dup"]);
  });

  it("searches across bilingual names, ingredients, and vocab with multi-token AND matching", () => {
    const spiced = makeRow("d", "ginger-spark", t2, {
      mood: "spark",
      baseSpirit: "none",
      alcoholLevel: "none",
      flavorProfiles: ["spicy", "refreshing"],
      recipe: {
        ...sampleRecipe,
        name: { cn: "姜汁火花", en: "Ginger Spark" },
        ingredients: [
          {
            name: { cn: "生姜汁", en: "Fresh ginger juice" },
            amount: { cn: "20", en: "20" },
            unit: { cn: "ml", en: "ml" },
            substitute: null,
          },
          {
            name: { cn: "薄荷叶", en: "Mint leaves" },
            amount: { cn: "6", en: "6" },
            unit: { cn: "片", en: "leaves" },
            substitute: null,
          },
        ],
      },
    });
    const indexed = buildPublishedCatalog([...catalog.sorted, spiced]);
    assert.deepEqual(queryPublishedCatalog(indexed, { q: "mint" }).map((r) => r.id), ["d"]);
    assert.deepEqual(queryPublishedCatalog(indexed, { q: "薄荷 生姜" }).map((r) => r.id), ["d"]);
    assert.deepEqual(queryPublishedCatalog(indexed, { q: "whiskey smoky" }).map((r) => r.id), ["a"]);
    assert.deepEqual(queryPublishedCatalog(indexed, { q: "薄荷 威士忌" }), []);
  });

  it("filters by pantry spirits (including mocktails and multi-spirit recipes) and sorts by strength", () => {
    const whiskeyOnly = makeRow("w", "whiskey-neat", t1, {
      mood: "romantic",
      baseSpirit: "whiskey",
      alcoholLevel: "high",
      flavorProfiles: ["smoky"],
      recipe: {
        ...sampleRecipe,
        baseSpirit: "whiskey",
        alcoholLevel: "high",
        ingredients: [
          { name: { cn: "波本威士忌", en: "Bourbon whiskey" }, amount: { cn: "60", en: "60" }, unit: { cn: "ml", en: "ml" }, substitute: null },
        ],
      },
    });
    const mocktail = makeRow("m", "zero-proof", t1, {
      mood: "unwind",
      baseSpirit: "none",
      alcoholLevel: "none",
      flavorProfiles: ["refreshing"],
      recipe: {
        ...sampleRecipe,
        baseSpirit: "none",
        alcoholLevel: "none",
        ingredients: [
          { name: { cn: "汤力水", en: "Tonic water" }, amount: { cn: "120", en: "120" }, unit: { cn: "ml", en: "ml" }, substitute: null },
        ],
      },
    });
    // Row "a" has baseSpirit whiskey + Gin in sampleRecipe ingredients -> requires BOTH whiskey & gin
    const indexed = buildPublishedCatalog([...catalog.sorted, whiskeyOnly, mocktail]);
    assert.deepEqual(
      queryPublishedCatalog(indexed, { spirits: ["whiskey"] }).map((r) => r.id),
      ["w", "m"],
    );
    assert.deepEqual(
      queryPublishedCatalog(indexed, { spirits: ["whiskey", "gin"] }).map((r) => r.id),
      ["b", "w", "m", "a"],
    );
    assert.deepEqual(
      queryPublishedCatalog(indexed, { sort: "light" }).map((r) => r.id),
      ["m", "b", "c", "w", "a"],
    );
    assert.deepEqual(
      queryPublishedCatalog(indexed, { sort: "strong" }).map((r) => r.id),
      ["w", "a", "c", "b", "m"],
    );
  });
});
