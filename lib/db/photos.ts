import "server-only";

import { randomUUID } from "node:crypto";
import { and, eq, gte, lt, or, sql } from "drizzle-orm";
import { invalidatePublishedCatalog } from "@/lib/db/catalog-cache";
import { getDb } from "@/lib/db/client";
import { drinks, photos, type DrinkRow } from "@/lib/db/schema";

/** How often a running photograph bumps `heartbeat_at`. */
export const PHOTO_HEARTBEAT_MS = 10_000;
/** One with no beat for this long lost its process. */
export const PHOTO_STALE_MS = 45_000;
/** Nobody waits for one this old, and its drink may have got a picture some other way since. */
const FORGOTTEN_MS = 60 * 60_000;
/** The first start and one takeover: a picture that takes its process down with it must not be paid for forever. */
const MAX_STARTS = 2;

const stale = sql`${photos.heartbeatAt} < now() - make_interval(secs => ${PHOTO_STALE_MS / 1000})`;
const running = eq(photos.status, "running");

/** Starts a photograph and answers with its lease, or null while another process is working on one. */
export async function openPhoto(drinkId: string): Promise<string | null> {
  const lease = randomUUID();
  const [row] = await getDb()
    .insert(photos)
    .values({ drinkId, lease })
    .onConflictDoUpdate({
      target: photos.drinkId,
      set: { lease, status: "running", starts: 1, heartbeatAt: sql`now()` },
      setWhere: or(eq(photos.status, "failed"), stale),
    })
    .returning({ lease: photos.lease });
  return row?.lease ?? null;
}

/** Whether anything is left to finish or take over. */
export async function hasUnfinishedPhotos(): Promise<boolean> {
  return (await getDb().select({ drinkId: photos.drinkId }).from(photos).where(running).limit(1)).length > 0;
}

/** Takes over photographs whose process died: one drink's, or all of them. */
export async function takeOverPhotos(drinkId?: string): Promise<{ row: DrinkRow; lease: string }[]> {
  const db = getDb();
  const lost = and(running, stale, drinkId === undefined ? undefined : eq(photos.drinkId, drinkId));
  await db.update(photos).set({ status: "failed" }).where(and(lost, or(gte(photos.starts, MAX_STARTS), sql`${photos.heartbeatAt} < now() - make_interval(secs => ${FORGOTTEN_MS / 1000})`)));
  const taken = await db
    .update(photos)
    .set({ lease: sql`gen_random_uuid()::text`, starts: sql`${photos.starts} + 1`, heartbeatAt: sql`now()` })
    .from(drinks)
    .where(and(lost, lt(photos.starts, MAX_STARTS), eq(drinks.id, photos.drinkId)))
    .returning({ row: drinks, lease: photos.lease });
  return taken;
}

export async function beatPhoto(drinkId: string, lease: string): Promise<void> {
  await getDb().update(photos).set({ heartbeatAt: sql`now()` }).where(and(eq(photos.drinkId, drinkId), eq(photos.lease, lease)));
}

export async function failPhoto(drinkId: string, lease: string): Promise<void> {
  await getDb().update(photos).set({ status: "failed" }).where(and(eq(photos.drinkId, drinkId), eq(photos.lease, lease)));
}

export async function getPhotoState(drinkId: string): Promise<"running" | "stale" | "failed" | null> {
  const [row] = await getDb()
    .select({ status: photos.status, stale: sql<boolean>`${stale}` })
    .from(photos)
    .where(eq(photos.drinkId, drinkId));
  if (!row) return null;
  return row.status === "running" && row.stale ? "stale" : row.status;
}

/**
 * Puts the picture on the drink and closes the photograph. Null when the drink
 * was deleted or somebody else took over meanwhile; nothing is changed then.
 * `replaced` holds the URLs nothing points at any more. Safe to send again when
 * the answer was lost: a picture that is already there is a success.
 */
export async function finishPhoto(
  drinkId: string,
  lease: string,
  images: { imageUrl: string; thumbnailUrl: string },
): Promise<{ row: DrinkRow; replaced: string[] } | null> {
  const done = await getDb().transaction(async (tx) => {
    // The drink first, in the order deleting one locks them, so the two can never wait for each other.
    const [before] = await tx.select().from(drinks).where(eq(drinks.id, drinkId)).for("update");
    if (!before) return null;
    const closed = await tx
      .delete(photos)
      .where(and(eq(photos.drinkId, drinkId), eq(photos.lease, lease)))
      .returning({ drinkId: photos.drinkId });
    if (closed.length === 0) return before.imageUrl === images.imageUrl ? { row: before, replaced: [] } : null;
    const [row] = await tx.update(drinks).set(images).where(eq(drinks.id, drinkId)).returning();
    const kept = [images.imageUrl, images.thumbnailUrl];
    const replaced = [before.imageUrl, before.thumbnailUrl].filter((url): url is string => url !== null && !kept.includes(url));
    return { row, replaced };
  });
  if (done?.row.publishedAt) invalidatePublishedCatalog();
  return done;
}
