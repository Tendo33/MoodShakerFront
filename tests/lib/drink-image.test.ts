import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { inArray } from "drizzle-orm";
import sharp from "sharp";
import type { DrinkRow } from "@/lib/db/schema";
import { getDb } from "@/lib/db/client";
import { createDrink } from "@/lib/db/drinks";
import { drinks } from "@/lib/db/schema";
import { ImageBudgetError, inflightDrinkImage, photographDrink } from "@/lib/drink-image";
import { sampleRecipe } from "../fixtures/recipe";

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

const isLocal = /@(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(process.env.DATABASE_URL ?? "");

describe("pictures that come as an address", { skip: isLocal ? false : "needs a DATABASE_URL on this machine; it writes rows" }, () => {
  it("a slow picture host does not hold up the others", { timeout: 30_000 }, async () => {
    const picture = await sharp({ create: { width: 200, height: 200, channels: 3, background: "#ffffff" } })
      .composite([{ input: { create: { width: 60, height: 120, channels: 3, background: "#203040" } }, left: 70, top: 40 }])
      .png()
      .toBuffer();
    const refuse = globalThis.fetch;
    const settings = { IMAGE_PROVIDER: "siliconflow", IMAGE_API_URL: "https://images.example.test/v1", IMAGE_API_KEY: "key" };
    const before = Object.keys(settings).map((key) => [key, process.env[key]] as const);
    Object.assign(process.env, settings);
    let now = 0;
    let peak = 0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/v1")) return Response.json({ images: [{ url: "https://images.example.test/out.png" }] });
      if (init?.method === "PUT") return new Response(null, { status: 200 });
      peak = Math.max(peak, (now += 1));
      await new Promise((resolve) => setTimeout(resolve, 500));
      now -= 1;
      return new Response(new Uint8Array(picture));
    }) as typeof fetch;

    const order = { locale: "cn", mood: "blue", strength: "none", spirits: [], skill: "beginner", style: "creative", notes: "" } as const;
    const made = await Promise.all(Array.from({ length: 8 }, () => createDrink({ ...order, spirits: [] }, sampleRecipe)));
    const ids = made.map(({ drink }) => drink.id);
    try {
      const rows = await getDb().select().from(drinks).where(inArray(drinks.id, ids));
      const views = await Promise.all(rows.map((drink) => photographDrink(drink)));
      assert.ok(views.every((view) => view?.imageUrl));
      assert.equal(peak, 8);
    } finally {
      globalThis.fetch = refuse;
      for (const [key, value] of before) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      await getDb().delete(drinks).where(inArray(drinks.id, ids));
      await getDb().$client.end();
    }
  });
});
