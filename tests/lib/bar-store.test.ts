import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  assessRecipePantry,
  canMakeWithPantry,
  getBarBackupPayload,
  mergeBarBackupPayload,
  recordDrinkMade,
  insertFavorite,
  setFavorites,
  saveTastingNote,
  saveTastingRating,
  setPantrySpirits,
  toggleFavorite,
  togglePantrySpirit,
} from "@/lib/bar-store";

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

const origLocalStorage = globalThis.localStorage;
const origWindow = globalThis.window;

beforeEach(() => {
  const storage = new MemoryStorage();
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
  Object.defineProperty(globalThis, "window", {
    value: { dispatchEvent: () => true },
    configurable: true,
    writable: true,
  });
  // Flush module-level snapshot caches cleanly between tests
  setPantrySpirits([]);
  setFavorites([]);
  for (const key of Object.keys(getBarBackupPayload().tastingLog)) {
    saveTastingNote(key, "");
    saveTastingRating(key, undefined);
  }
  storage.clear();
});

afterEach(() => {
  Object.defineProperty(globalThis, "localStorage", { value: origLocalStorage, configurable: true, writable: true });
  Object.defineProperty(globalThis, "window", { value: origWindow, configurable: true, writable: true });
});

describe("bar-store", () => {
  it("evaluates canMakeWithPantry across spirits and mocktails", () => {
    assert.equal(canMakeWithPantry("gin", []), false);
    assert.equal(canMakeWithPantry("none", []), false);
    assert.equal(canMakeWithPantry("none", ["gin"]), true);
    assert.equal(canMakeWithPantry("gin", ["gin", "rum"]), true);
    assert.equal(canMakeWithPantry("whiskey", ["gin", "rum"]), false);
  });

  it("assesses recipe ingredients against pantry spirits and separates staples from modifiers", () => {
    const negroni = assessRecipePantry("gin", ["London Dry Gin", "Campari", "Sweet Vermouth", "Orange peel"], ["gin"]);
    assert.equal(negroni.status, "almost");
    assert.equal(negroni.hasBaseSpirit, true);
    assert.deepEqual(negroni.missingSpirits, []);
    assert.deepEqual(negroni.specialtyModifiers, ["Campari", "Sweet Vermouth"]);

    const gt = assessRecipePantry("gin", ["金酒", "汤力水", "青柠角"], ["gin"]);
    assert.equal(gt.status, "ready");
    assert.deepEqual(gt.missingSpirits, []);
    assert.deepEqual(gt.specialtyModifiers, []);

    const missing = assessRecipePantry("whiskey", ["Bourbon", "Campari", "Sweet Vermouth"], ["gin"]);
    assert.equal(missing.status, "missing");
    assert.deepEqual(missing.missingSpirits, ["whiskey"]);
    assert.deepEqual(missing.specialtyModifiers, ["Campari", "Sweet Vermouth"]);

    // Infused spirits, sparkling wine, and flavored liqueurs/bitters must NOT be swallowed by staples
    const tricky = assessRecipePantry(
      "gin",
      ["Earl Grey Gin", "Sparkling Wine", "Coffee Liqueur", "Orange Bitters", "Sparkling Water"],
      ["gin"],
    );
    assert.deepEqual(tricky.missingSpirits, ["sparkling"]);
    assert.deepEqual(tricky.specialtyModifiers, ["Coffee Liqueur", "Orange Bitters"]);
    assert.equal(tricky.status, "missing");
  });

  it("toggles and removes favorites and pantry spirits cleanly", () => {
    const negroni = {
      slug: "negroni",
      name: "Negroni",
      mood: "unwind" as const,
      baseSpirit: "gin" as const,
      alcoholLevel: "high" as const,
      imageUrl: "/negroni.webp",
    };
    const added = toggleFavorite(negroni);
    assert.equal(added, true);
    assert.equal(getBarBackupPayload().favorites.length, 1);

    const removed = toggleFavorite(negroni);
    assert.equal(removed, false);
    assert.equal(getBarBackupPayload().favorites.length, 0);

    toggleFavorite({
      slug: "gin-tonic",
      name: "Gin & Tonic",
      mood: "celebrate",
      baseSpirit: "gin",
      alcoholLevel: "low",
      imageUrl: "/gt.webp",
    });
    // Taken away and put back where it stood, without losing what was saved in between.
    toggleFavorite({ ...negroni, slug: "first" });
    const taken = getBarBackupPayload().favorites[1];
    toggleFavorite(taken);
    toggleFavorite(negroni);
    insertFavorite(taken, 2);
    insertFavorite(taken, 0);
    assert.deepEqual(getBarBackupPayload().favorites.map((item) => item.slug), ["negroni", "first", "gin-tonic"]);

    togglePantrySpirit("gin");
    togglePantrySpirit("rum");
    assert.deepEqual(getBarBackupPayload().pantry, ["gin", "rum"]);
    setPantrySpirits(["whiskey"]);
    assert.deepEqual(getBarBackupPayload().pantry, ["whiskey"]);
    setPantrySpirits([]);
    assert.deepEqual(getBarBackupPayload().pantry, []);
  });

  it("puts a drink back within the limit, and owns up when nothing can be kept", () => {
    const { favorites } = getBarBackupPayload();
    const many = Array.from({ length: 60 }, (_, index) => ({ slug: `d${index}`, name: "D", mood: null, baseSpirit: "gin" as const, alcoholLevel: "low" as const, imageUrl: null, savedAt: "2026-01-01" }));
    setFavorites(many);
    insertFavorite({ ...many[0], slug: "back" }, 1);
    assert.deepEqual(getBarBackupPayload().favorites.map((item) => item.slug).slice(0, 2), ["d0", "back"]);
    assert.equal(getBarBackupPayload().favorites.length, 60);
    setFavorites(favorites);

    const write = localStorage.setItem;
    localStorage.setItem = () => {
      throw new Error("full");
    };
    assert.equal(recordDrinkMade("slug:full"), null);
    assert.equal(setPantrySpirits(["gin"]), false);
    localStorage.setItem = write;
  });

  it("records tasting counts, trims notes, clamps ratings, and merges backups without duplicates", () => {
    assert.equal(recordDrinkMade("slug:negroni"), 1);
    assert.equal(recordDrinkMade("slug:negroni"), 2);
    saveTastingNote("slug:negroni", "  Extra orange peel  ");
    saveTastingRating("slug:negroni", 4.6);

    const snap = getBarBackupPayload();
    assert.equal(snap.tastingLog["slug:negroni"]?.madeCount, 2);
    assert.equal(snap.tastingLog["slug:negroni"]?.note, "Extra orange peel");
    assert.equal(snap.tastingLog["slug:negroni"]?.rating, 5);

    // Invalid rating clears rating while preserving madeCount/note
    saveTastingRating("slug:negroni", 9);
    assert.equal(getBarBackupPayload().tastingLog["slug:negroni"]?.rating, undefined);

    // Empty entry with zero count/note/rating is pruned
    saveTastingNote("slug:empty", "temp");
    saveTastingNote("slug:empty", "   ");
    assert.equal(getBarBackupPayload().tastingLog["slug:empty"], undefined);

    // Backup merge deduplicates favorites and filters invalid spirits
    toggleFavorite({
      slug: "negroni",
      name: "Negroni",
      mood: "unwind",
      baseSpirit: "gin",
      alcoholLevel: "high",
      imageUrl: "/negroni.webp",
    });
    const mergedCount = mergeBarBackupPayload({
      favorites: [
        {
          slug: "negroni",
          name: "Negroni",
          mood: "unwind",
          baseSpirit: "gin",
          alcoholLevel: "high",
          imageUrl: "/negroni.webp",
          savedAt: "2026-01-01",
        },
        {
          slug: "martini",
          name: "Martini",
          mood: "reflect",
          baseSpirit: "gin",
          alcoholLevel: "high",
          imageUrl: "/martini.webp",
          savedAt: "2026-01-02",
        },
      ],
      pantry: ["gin", "rum"],
      tastingLog: {
        "slug:negroni": { madeCount: 99 },
        "slug:martini": { madeCount: 1, rating: 4 },
      },
    });
    assert.equal(mergedCount, 4); // 1 new favorite + 2 pantry + 1 new log entry
    const after = getBarBackupPayload();
    assert.equal(after.favorites.length, 2);
    assert.deepEqual(after.pantry, ["gin", "rum"]);
    assert.equal(after.tastingLog["slug:negroni"]?.madeCount, 2); // existing entry preserved
    assert.equal(after.tastingLog["slug:martini"]?.rating, 4);
  });
});
