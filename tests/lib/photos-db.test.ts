import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { createDrink, deleteDrink, getOwnedDrink } from "@/lib/db/drinks";
import { beatPhoto, failPhoto, finishPhoto, getPhotoState, openPhoto, takeOverPhotos } from "@/lib/db/photos";
import { drinks, photos } from "@/lib/db/schema";
import { sampleRecipe } from "../fixtures/recipe";

const isLocal = /@(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(process.env.DATABASE_URL ?? "");
const created: string[] = [];
const images = (n: number) => ({ imageUrl: `https://img.example.test/${n}-full.webp`, thumbnailUrl: `https://img.example.test/${n}-thumb.webp` });

async function drink() {
  const made = await createDrink(
    { locale: "cn", mood: "blue", strength: "none", spirits: [], skill: "beginner", style: "creative", notes: "" },
    sampleRecipe,
  );
  created.push(made.drink.id);
  return { id: made.drink.id, token: made.editToken };
}
/** As if its process had stopped a minute ago. */
const abandon = (id: string) => getDb().update(photos).set({ heartbeatAt: sql`now() - interval '1 minute'` }).where(eq(photos.drinkId, id));

describe("photographs in the database", { skip: isLocal ? false : "needs a DATABASE_URL on this machine; it writes rows" }, () => {
  after(async () => {
    await getDb().delete(drinks).where(inArray(drinks.id, created));
    await getDb().$client.end();
  });

  it("lets one process at a time photograph a drink", async () => {
    const { id, token } = await drink();
    const leases = await Promise.all(Array.from({ length: 8 }, () => openPhoto(id)));
    const [lease] = leases.filter((value) => value !== null);
    assert.equal(leases.filter((value) => value !== null).length, 1);
    assert.equal(await getPhotoState(id), "running");

    const done = await finishPhoto(id, lease, images(1));
    assert.deepEqual(done?.replaced, []);
    assert.equal((await getOwnedDrink(id, token))?.imageUrl, images(1).imageUrl);
    assert.equal(await getPhotoState(id), null);

    // The answer to the commit was lost, so it is sent again: the picture is on the drink, not lost.
    assert.deepEqual((await finishPhoto(id, lease, images(1)))?.replaced, []);

    const retake = await openPhoto(id);
    assert.deepEqual((await finishPhoto(id, retake!, images(2)))?.replaced, [images(1).imageUrl, images(1).thumbnailUrl]);
  });

  it("hands an abandoned photograph to exactly one process, and ignores the one that comes back late", async () => {
    const { id, token } = await drink();
    const lost = await openPhoto(id);
    assert.deepEqual(await takeOverPhotos(id), [], "still beating");
    await abandon(id);
    assert.equal(await getPhotoState(id), "stale");

    const taken = (await Promise.all(Array.from({ length: 6 }, () => takeOverPhotos(id)))).flat();
    assert.equal(taken.length, 1);
    assert.equal(taken[0].row.id, id);

    assert.equal(await finishPhoto(id, lost!, images(3)), null);
    assert.equal((await getOwnedDrink(id, token))?.imageUrl, null);
    assert.ok(await finishPhoto(id, taken[0].lease, images(4)));
  });

  it("stops after one takeover, and a visitor may still ask again", async () => {
    const { id } = await drink();
    await openPhoto(id);
    await abandon(id);
    const [taken] = await takeOverPhotos(id);
    await beatPhoto(id, taken.lease);
    assert.equal(await getPhotoState(id), "running");
    await abandon(id);
    assert.deepEqual(await takeOverPhotos(id), []);
    assert.equal(await getPhotoState(id), "failed");

    const again = await openPhoto(id);
    assert.ok(again);
    await failPhoto(id, "someone else");
    assert.equal(await getPhotoState(id), "running");
    await failPhoto(id, again);
    assert.equal(await getPhotoState(id), "failed");
  });

  it("leaves one alone that was forgotten long ago", async () => {
    const { id } = await drink();
    await openPhoto(id);
    await getDb().update(photos).set({ heartbeatAt: sql`now() - interval '2 hours'` }).where(eq(photos.drinkId, id));
    assert.deepEqual(await takeOverPhotos(id), []);
    assert.equal(await getPhotoState(id), "failed");
  });

  it("goes with its drink", async () => {
    const { id, token } = await drink();
    const lease = await openPhoto(id);
    const row = await getOwnedDrink(id, token);
    const [, finished] = await Promise.all([deleteDrink(row!), finishPhoto(id, lease!, images(5))]);
    assert.equal(await getPhotoState(id), null);
    assert.ok(finished === null || finished.row.id === id);
  });
});
