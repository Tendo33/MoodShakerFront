import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { DrinkRow } from "@/lib/db/schema";
import { ImageBudgetError, inflightDrinkImage, photographDrink } from "@/lib/drink-image";

const R2_ON: Record<string, string> = {
  R2_ACCOUNT_ID: "test-account",
  R2_ACCESS_KEY_ID: "test-key",
  R2_SECRET_ACCESS_KEY: "test-secret",
  R2_BUCKET: "test-bucket",
  R2_PUBLIC_BASE_URL: "https://images.example.test",
};

const originalEnv = new Map(Object.keys(R2_ON).map((key) => [key, process.env[key]]));
const originalFetch = globalThis.fetch;
let fetches = 0;

before(() => {
  Object.assign(process.env, R2_ON);
  globalThis.fetch = (async () => {
    fetches += 1;
    throw new Error("no network in tests");
  }) as typeof fetch;
});

after(() => {
  for (const [key, value] of originalEnv) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  globalThis.fetch = originalFetch;
});

const row = { id: "drink-image-test", recipe: {}, imageUrl: null, thumbnailUrl: null } as unknown as DrinkRow;

describe("photographDrink charge", () => {
  it("rejects with ImageBudgetError before generating anything when the charge is denied", async () => {
    fetches = 0;
    await assert.rejects(photographDrink(row, { charge: async () => false }), ImageBudgetError);
    assert.equal(fetches, 0);
    assert.equal(inflightDrinkImage(row.id), undefined);
  });

  it("never charges a caller who joins a photograph already under way", async () => {
    let release!: (allowed: boolean) => void;
    const first = photographDrink(row, { charge: () => new Promise<boolean>((resolve) => (release = resolve)) });
    let joinerCharged = false;
    const joined = photographDrink(row, {
      charge: async () => {
        joinerCharged = true;
        return true;
      },
    });

    assert.equal(joined, first);
    release(false);
    await assert.rejects(joined, ImageBudgetError);
    assert.equal(joinerCharged, false);
  });
});
