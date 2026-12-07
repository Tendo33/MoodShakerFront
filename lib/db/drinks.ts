import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, asc, desc, eq, gt, isNotNull, lt, or, sql } from "drizzle-orm";
import {
  getPublishedCatalog,
  invalidatePublishedCatalog,
  queryPublishedCatalog,
} from "@/lib/db/catalog-cache";
import { getDb } from "@/lib/db/client";
import { drinks, type DrinkRow } from "@/lib/db/schema";
import { closestStrongGlass, type Order } from "@/lib/domain/order";
import type { Recipe } from "@/lib/domain/recipe";
import { buildSlug } from "@/lib/domain/slug";
import type { AlcoholLevel, BaseSpirit, FlavorProfile, Mood } from "@/lib/domain/vocabulary";

const ID_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

function createId(length = 12): string {
  const bytes = randomBytes(length);
  return Array.from(bytes, (byte) => ID_ALPHABET[byte % ID_ALPHABET.length]).join("");
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function tokenMatches(row: Pick<DrinkRow, "editTokenHash">, token: string): boolean {
  if (!row.editTokenHash) return false;
  const expected = Buffer.from(row.editTokenHash, "hex");
  const actual = Buffer.from(hashToken(token), "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** What a drink looks like to the browser. No token material, ever. */
export interface DrinkView {
  id: string;
  recipe: Recipe;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  slug: string | null;
  published: boolean;
  mood: Mood | null;
  /** The guest asked for strong and only had sparkling wine. */
  closestStrong: boolean;
}

export function toView(row: DrinkRow): DrinkView {
  return {
    id: row.id,
    recipe: row.recipe,
    imageUrl: row.imageUrl,
    thumbnailUrl: row.thumbnailUrl,
    slug: row.slug,
    published: row.publishedAt !== null,
    mood: row.order?.mood ?? null,
    closestStrong: closestStrongGlass(row.order),
  };
}

export async function createDrink(order: Order, recipe: Recipe) {
  const id = createId();
  const editToken = randomBytes(32).toString("base64url");

  const [row] = await getDb()
    .insert(drinks)
    .values({
      id,
      editTokenHash: hashToken(editToken),
      order,
      recipe,
      baseSpirit: recipe.baseSpirit,
      alcoholLevel: recipe.alcoholLevel,
      flavorProfiles: recipe.flavorProfiles,
      mood: order.mood,
    })
    .returning();

  return { drink: toView(row), editToken };
}

/** The row, when `token` opens it. Unknown id and wrong token are indistinguishable. */
export async function getOwnedDrink(id: string, token: string): Promise<DrinkRow | null> {
  const [row] = await getDb().select().from(drinks).where(eq(drinks.id, id)).limit(1);
  return row && tokenMatches(row, token) ? row : null;
}

export async function setDrinkImage(id: string, imageUrl: string, thumbnailUrl: string) {
  const [row] = await getDb()
    .update(drinks)
    .set({ imageUrl, thumbnailUrl })
    .where(eq(drinks.id, id))
    .returning();
  if (row?.publishedAt) invalidatePublishedCatalog();
  return row ?? null;
}

const UNIQUE_VIOLATION = "23505";

/** Drizzle wraps the driver's error, so the Postgres code sits on `cause`. */
function isUniqueViolation(error: unknown): boolean {
  const code = (value: unknown) => (value as { code?: string } | null)?.code;
  return code(error) === UNIQUE_VIOLATION || code((error as { cause?: unknown } | null)?.cause) === UNIQUE_VIOLATION;
}

/** Publishes an owned drink, keeping its slug if it was published before. */
export async function publishDrink(row: DrinkRow): Promise<string> {
  const db = getDb();

  if (row.slug) {
    await db.update(drinks).set({ publishedAt: new Date() }).where(eq(drinks.id, row.id));
    invalidatePublishedCatalog();
    return row.slug;
  }

  const base = buildSlug(row.recipe.name, row.id);
  // Readable first; on a clash, suffix with the drink's own id, which is unique.
  for (const slug of [base, `${base}-${row.id.slice(0, 6)}`, `${base}-${row.id}`]) {
    try {
      await db.update(drinks).set({ slug, publishedAt: new Date() }).where(eq(drinks.id, row.id));
      invalidatePublishedCatalog();
      return slug;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new Error(`No free slug for drink ${row.id}.`);
}

export async function withdrawDrink(row: DrinkRow): Promise<void> {
  await getDb().update(drinks).set({ publishedAt: null }).where(eq(drinks.id, row.id));
  invalidatePublishedCatalog();
}

export async function getPublishedDrink(slug: string): Promise<DrinkRow | null> {
  const catalog = await getPublishedCatalog();
  if (catalog) return catalog.bySlug.get(slug) ?? null;

  const [row] = await getDb()
    .select()
    .from(drinks)
    .where(and(eq(drinks.slug, slug), isNotNull(drinks.publishedAt)))
    .limit(1);
  return row ?? null;
}

const GALLERY_PAGE_SIZE = 16;

type Direction = "next" | "prev";

/** The row a page starts after (`next`) or ends before (`prev`), and which way to walk from it. */
function encodeCursor(row: DrinkRow, direction: Direction): string {
  return Buffer.from(`${direction}|${row.publishedAt!.toISOString()}|${row.id}`).toString("base64url");
}

function decodeCursor(cursor: string): { direction: Direction; publishedAt: Date; id: string } | null {
  const [direction, iso, id] = Buffer.from(cursor, "base64url").toString().split("|");
  const publishedAt = new Date(iso);
  if (!id || (direction !== "next" && direction !== "prev") || Number.isNaN(publishedAt.getTime())) return null;
  return { direction, publishedAt, id };
}

/**
 * Keyset-paginated, newest first, in both directions. `nextCursor` is null on the
 * last page and `prevCursor` on the first. Paging back reads the table in the
 * opposite order and flips the page, so the rows come out in menu order either way.
 */
export async function listPublishedDrinks(options: {
  mood?: Mood;
  spirit?: BaseSpirit;
  alcohol?: AlcoholLevel;
  flavor?: FlavorProfile;
  cursor?: string;
  limit?: number;
}) {
  const limit = options.limit ?? GALLERY_PAGE_SIZE;
  const at = options.cursor ? decodeCursor(options.cursor) : null;
  const backwards = at?.direction === "prev";

  const catalog = await getPublishedCatalog();
  if (catalog) {
    const matching = queryPublishedCatalog(catalog, options);
    let slice: DrinkRow[];
    if (!at) {
      slice = matching.slice(0, limit + 1);
    } else {
      const targetTime = at.publishedAt.getTime();
      if (backwards) {
        // Items strictly newer than cursor, walked oldest-first then reversed to menu order.
        const newer: DrinkRow[] = [];
        for (let i = matching.length - 1; i >= 0 && newer.length < limit + 1; i -= 1) {
          const row = matching[i];
          const t = row.publishedAt!.getTime();
          if (t > targetTime || (t === targetTime && row.id > at.id)) newer.push(row);
        }
        slice = newer;
      } else {
        const older: DrinkRow[] = [];
        for (let i = 0; i < matching.length && older.length < limit + 1; i += 1) {
          const row = matching[i];
          const t = row.publishedAt!.getTime();
          if (t < targetTime || (t === targetTime && row.id < at.id)) older.push(row);
        }
        slice = older;
      }
    }
    const more = slice.length > limit;
    const page = backwards ? slice.slice(0, limit).reverse() : slice.slice(0, limit);
    if (page.length === 0) return { drinks: page, nextCursor: null, prevCursor: null };
    return {
      drinks: page,
      nextCursor: backwards || more ? encodeCursor(page[page.length - 1], "next") : null,
      prevCursor: at && (!backwards || more) ? encodeCursor(page[0], "prev") : null,
    };
  }

  const rows = await getDb()
    .select()
    .from(drinks)
    .where(
      and(
        isNotNull(drinks.publishedAt),
        options.mood ? eq(drinks.mood, options.mood) : undefined,
        options.spirit ? eq(drinks.baseSpirit, options.spirit) : undefined,
        options.alcohol ? eq(drinks.alcoholLevel, options.alcohol) : undefined,
        // Containment on the jsonb array, served by the GIN index.
        options.flavor ? sql`${drinks.flavorProfiles} @> ${JSON.stringify([options.flavor])}::jsonb` : undefined,
        at
          ? backwards
            ? or(
                gt(drinks.publishedAt, at.publishedAt),
                and(eq(drinks.publishedAt, at.publishedAt), gt(drinks.id, at.id)),
              )
            : or(
                lt(drinks.publishedAt, at.publishedAt),
                and(eq(drinks.publishedAt, at.publishedAt), lt(drinks.id, at.id)),
              )
          : undefined,
      ),
    )
    .orderBy(...(backwards ? [asc(drinks.publishedAt), asc(drinks.id)] : [desc(drinks.publishedAt), desc(drinks.id)]))
    .limit(limit + 1);

  const more = rows.length > limit;
  const page = backwards ? rows.slice(0, limit).reverse() : rows.slice(0, limit);
  if (page.length === 0) return { drinks: page, nextCursor: null, prevCursor: null };

  return {
    drinks: page,
    // Having walked back from a cursor, the row we came from is still ahead.
    nextCursor: backwards || more ? encodeCursor(page[page.length - 1], "next") : null,
    // Anything arrived at from a cursor has pages behind it, unless paging back ran out.
    prevCursor: at && (!backwards || more) ? encodeCursor(page[0], "prev") : null,
  };
}

export async function listPublishedSlugs() {
  const catalog = await getPublishedCatalog();
  if (catalog) return catalog.slugs;

  return getDb()
    .select({ slug: drinks.slug, publishedAt: drinks.publishedAt })
    .from(drinks)
    .where(and(isNotNull(drinks.publishedAt), isNotNull(drinks.slug)));
}

export async function pingDatabase(): Promise<void> {
  await getDb().execute(sql`select 1`);
}
