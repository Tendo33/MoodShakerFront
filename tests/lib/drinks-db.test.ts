import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import {
  beatPour,
  completePour,
  createDrink,
  createPour,
  deleteDrink,
  cancelUnclaimedPour,
  deleteOwnedPour,
  failPour,
  getOwnedPour,
  findSimilarPublishedDrinks,
  getOwnedDrink,
  getPublishedDrink,
  listPublishedDrinks,
  publishDrink,
  withdrawDrink,
} from "@/lib/db/drinks";
import { drinks, pours } from "@/lib/db/schema";
import type { Order } from "@/lib/domain/order";
import type { Recipe } from "@/lib/domain/recipe";
import { sampleRecipe } from "../fixtures/recipe";

/**
 * These tests write real rows, so they run only against a database on this
 * machine. A DATABASE_URL that points anywhere else (a shared or production
 * database left in the shell) makes the suite skip instead of writing to it.
 */
const url = process.env.DATABASE_URL ?? "";
const isLocal = /@(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(url);

const tag = Date.now().toString(36);
const created: string[] = [];

const order: Order = {
  locale: "cn",
  mood: "blue",
  strength: "none",
  spirits: [],
  skill: "beginner",
  style: "creative",
  notes: "",
};

function recipeNamed(en: string): Recipe {
  return { ...sampleRecipe, name: { cn: "测试酒", en } };
}

async function pour(en: string) {
  const result = await createDrink(order, recipeNamed(en));
  created.push(result.drink.id);
  return result;
}

describe(
  "drinks data layer",
  { skip: isLocal ? false : "needs a DATABASE_URL on this machine; it writes rows" },
  () => {
    after(async () => {
      const db = getDb();
      if (created.length > 0) {
        await db.delete(drinks).where(inArray(drinks.id, created));
        await db.delete(pours).where(inArray(pours.id, created));
      }
      await db.$client.end();
    });

    it("opens a drink only with its own token, and never exposes token material", async () => {
      const { drink, editToken } = await pour(`Zz Owner ${tag}`);

      const row = await getOwnedDrink(drink.id, editToken);
      assert.equal(row?.id, drink.id);
      // Only a SHA-256 digest is stored, never the token.
      assert.equal(row?.editTokenHash?.length, 64);
      assert.notEqual(row?.editTokenHash, editToken);

      assert.equal(await getOwnedDrink(drink.id, `${editToken}x`), null);
      assert.equal(await getOwnedDrink(`missing${tag}`, editToken), null);

      const json = JSON.stringify(drink);
      assert.ok(!json.includes(editToken));
      assert.ok(!json.includes(row!.editTokenHash!));
      assert.doesNotMatch(json, /edit_?token/i);
    });

    it("publishes under a readable slug, falls back on a clash, and keeps the slug on re-publish", async () => {
      const name = `Zz Twin ${tag}`;
      const first = await pour(name);
      const second = await pour(name);

      const slugA = await publishDrink((await getOwnedDrink(first.drink.id, first.editToken))!);
      const slugB = await publishDrink((await getOwnedDrink(second.drink.id, second.editToken))!);
      assert.match(slugA, new RegExp(`^zz-twin-${tag}$`));
      assert.notEqual(slugB, slugA);
      assert.ok(slugB.startsWith(`${slugA}-`));

      assert.equal((await getPublishedDrink(slugA))?.id, first.drink.id);
      assert.equal((await getPublishedDrink(slugB))?.id, second.drink.id);

      await withdrawDrink((await getOwnedDrink(first.drink.id, first.editToken))!);
      assert.equal(await getPublishedDrink(slugA), null);

      const again = await publishDrink((await getOwnedDrink(first.drink.id, first.editToken))!);
      assert.equal(again, slugA);
      assert.equal((await getPublishedDrink(slugA))?.id, first.drink.id);
    });

    it("pages newest first with a keyset cursor, tie-breaking on id, without gaps or repeats", async () => {
      // Far in the future, so these rows lead the list whatever else is in the table.
      const head = new Date("2099-01-01T00:00:00Z");
      const older = new Date(head.getTime() - 60_000);
      const rows = [
        { suffix: "a", publishedAt: head },
        { suffix: "b", publishedAt: head },
        { suffix: "c", publishedAt: head },
        { suffix: "d", publishedAt: older },
        { suffix: "e", publishedAt: older },
      ].map((row) => ({ ...row, id: `t${tag}${row.suffix}` }));

      created.push(...rows.map((row) => row.id));
      await getDb()
        .insert(drinks)
        .values(
          rows.map((row) => ({
            id: row.id,
            order,
            recipe: recipeNamed(`Zz Page ${row.suffix} ${tag}`),
            baseSpirit: "gin",
            alcoholLevel: sampleRecipe.alcoholLevel,
            flavorProfiles: sampleRecipe.flavorProfiles,
            mood: "blue",
            publishedAt: row.publishedAt,
          })),
        );

      // Same publishedAt: the larger id comes first. Then the older pair, same rule.
      const expected = [`t${tag}c`, `t${tag}b`, `t${tag}a`, `t${tag}e`, `t${tag}d`];

      const seen: string[] = [];
      let cursor: string | undefined;
      let lastCursor: string | null = null;
      for (let guard = 0; guard < 50; guard += 1) {
        const page = await listPublishedDrinks({ limit: 2, cursor });
        assert.ok(page.drinks.length <= 2);
        seen.push(...page.drinks.map((drink) => drink.id));
        lastCursor = page.nextCursor;
        if (!page.nextCursor) break;
        cursor = page.nextCursor;
      }

      assert.equal(lastCursor, null, "the walk should reach the last page");
      assert.deepEqual(seen.slice(0, expected.length), expected);
      assert.equal(new Set(seen).size, seen.length, "no drink appears on two pages");

      // Walking back lands on exactly the page we left, and the ends have no cursor.
      const ids = (page: { drinks: { id: string }[] }) => page.drinks.map((drink) => drink.id);
      const first = await listPublishedDrinks({ limit: 2 });
      assert.equal(first.prevCursor, null);
      assert.ok(first.nextCursor);

      const second = await listPublishedDrinks({ limit: 2, cursor: first.nextCursor! });
      assert.deepEqual(ids(second), [`t${tag}a`, `t${tag}e`]);
      assert.ok(second.prevCursor);

      const backToFirst = await listPublishedDrinks({ limit: 2, cursor: second.prevCursor! });
      assert.deepEqual(ids(backToFirst), ids(first));
      assert.equal(backToFirst.prevCursor, null, "the first page has nothing behind it");
      assert.equal(backToFirst.nextCursor, first.nextCursor);

      const third = await listPublishedDrinks({ limit: 2, cursor: second.nextCursor! });
      const backToSecond = await listPublishedDrinks({ limit: 2, cursor: third.prevCursor! });
      assert.deepEqual(ids(backToSecond), ids(second));
      assert.ok(backToSecond.prevCursor, "the second page still has the first behind it");

      // A cursor in the old format, or garbage, starts again from the first page.
      const stale = Buffer.from(`${new Date().toISOString()}|${expected[0]}`).toString("base64url");
      assert.deepEqual(ids(await listPublishedDrinks({ limit: 2, cursor: stale })), ids(first));
      assert.deepEqual(ids(await listPublishedDrinks({ limit: 2, cursor: "not-a-cursor" })), ids(first));

      // Alcohol level and flavour narrow the listing; a flavour is a containment test.
      const lowBitter = await listPublishedDrinks({ alcohol: "low", flavor: "bitter", mood: "blue", limit: 5 });
      assert.deepEqual(ids(lowBitter), expected);
      const refreshing = await listPublishedDrinks({ flavor: "refreshing", mood: "blue", limit: 5 });
      assert.deepEqual(ids(refreshing), expected);
      const high = await listPublishedDrinks({ alcohol: "high", limit: 50 });
      assert.ok(high.drinks.every((drink) => !expected.includes(drink.id)));
      const smoky = await listPublishedDrinks({ flavor: "smoky", limit: 50 });
      assert.ok(smoky.drinks.every((drink) => !expected.includes(drink.id)));

      // Filters narrow the same listing.
      const blue = await listPublishedDrinks({ mood: "blue", limit: 5 });
      assert.deepEqual(blue.drinks.map((drink) => drink.id), expected);
      const other = await listPublishedDrinks({ mood: "romantic", limit: 50 });
      assert.ok(other.drinks.every((drink) => !expected.includes(drink.id)));
      const noTequila = await listPublishedDrinks({ spirit: "tequila", limit: 50 });
      assert.ok(noTequila.drinks.every((drink) => !expected.includes(drink.id)));
    });

    it("deletes an owned drink permanently and ranks similar published drinks", async () => {
      const poured = await pour(`Zz DeleteMe ${tag}`);
      const owned = await getOwnedDrink(poured.drink.id, poured.editToken);
      assert.ok(owned);
      const slug = await publishDrink(owned!);
      assert.equal((await getPublishedDrink(slug))?.id, poured.drink.id);

      const similar = await findSimilarPublishedDrinks((await getPublishedDrink(slug))!, 3);
      assert.ok(similar.every((match) => match.row.id !== poured.drink.id));

      const deleted = await deleteDrink((await getOwnedDrink(poured.drink.id, poured.editToken))!);
      assert.deepEqual(deleted, []);
      assert.equal(await getOwnedDrink(poured.drink.id, poured.editToken), null);
      assert.equal(await getPublishedDrink(slug), null);
    });

    it("turns an accepted pour into a drink under the same id and token", async () => {
      const { id, editToken } = await createPour(order);
      created.push(id);

      assert.equal((await getOwnedPour(id, editToken))?.status, "pending");
      assert.equal(await getOwnedPour(id, `${editToken}x`), null);
      assert.equal(await getOwnedDrink(id, editToken), null);

      const row = await completePour(id, order, recipeNamed(`Zz Pour ${tag}`));
      assert.equal(row?.id, id);
      assert.equal((await getOwnedDrink(id, editToken))?.recipe.name.en, `Zz Pour ${tag}`);
      // The pour row is gone once the drink is in; a second completion stores nothing.
      assert.equal(await getOwnedPour(id, editToken), null);
      assert.equal(await completePour(id, order, recipeNamed(`Zz Pour ${tag}`)), null);
    });

    it("reports a failed pour with its code, and an expired one as failed", async () => {
      const failed = await createPour(order);
      created.push(failed.id);
      await failPour(failed.id, "RECIPE_INVALID");
      assert.deepEqual(await getOwnedPour(failed.id, failed.editToken), { status: "failed", code: "RECIPE_INVALID" });
      // A failed pour cannot be completed afterwards.
      assert.equal(await completePour(failed.id, order, sampleRecipe), null);

      // Too old: failed for the reader, and it can no longer land.
      const old = await createPour(order);
      created.push(old.id);
      await getDb().update(pours).set({ createdAt: sql`now() - interval '7 minutes'` }).where(eq(pours.id, old.id));
      assert.deepEqual(await getOwnedPour(old.id, old.editToken), { status: "failed", code: "INTERNAL" });
      assert.equal(await completePour(old.id, order, sampleRecipe), null);

      // Its job stopped beating (process restart): failed within a minute, not after six.
      const orphan = await createPour(order);
      created.push(orphan.id);
      await getDb().update(pours).set({ heartbeatAt: sql`now() - interval '1 minute'` }).where(eq(pours.id, orphan.id));
      assert.deepEqual(await getOwnedPour(orphan.id, orphan.editToken), { status: "failed", code: "INTERNAL" });
      // Expiry is final: a late heartbeat does not bring it back, and it still cannot land.
      await beatPour(orphan.id);
      assert.deepEqual(await getOwnedPour(orphan.id, orphan.editToken), { status: "failed", code: "INTERNAL" });
      assert.equal(await completePour(orphan.id, order, sampleRecipe), null);
    });

    it("cancels an unclaimed pour, but not one its owner has read back", async () => {
      const unclaimed = await createPour(order);
      created.push(unclaimed.id);
      assert.equal(await cancelUnclaimedPour(unclaimed.id), true);
      assert.equal(await getOwnedPour(unclaimed.id, unclaimed.editToken), null);

      const claimed = await createPour(order);
      created.push(claimed.id);
      assert.deepEqual(await getOwnedPour(claimed.id, claimed.editToken), { status: "pending" });
      assert.equal(await cancelUnclaimedPour(claimed.id), false);
      assert.equal((await completePour(claimed.id, order, sampleRecipe))?.id, claimed.id);
    });

    it("cancels a pending pour when its owner deletes it", async () => {
      const { id, editToken } = await createPour(order);
      created.push(id);
      assert.equal(await deleteOwnedPour(id, `${editToken}x`), false);
      assert.equal(await deleteOwnedPour(id, editToken), true);
      assert.equal(await completePour(id, order, sampleRecipe), null);
      assert.equal(await getOwnedDrink(id, editToken), null);
    });
  },
);
