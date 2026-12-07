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
});
