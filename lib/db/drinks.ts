import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, lt, or, sql } from "drizzle-orm";
import {
  getPublishedCatalog,
  invalidatePublishedCatalog,
  queryPublishedCatalog,
  STRENGTH_RANK,
  type CatalogSort,
} from "@/lib/db/catalog-cache";
import { getDb } from "@/lib/db/client";
import { drinks, type DrinkRow } from "@/lib/db/schema";
import { closestStrongGlass, type Order } from "@/lib/domain/order";
import type { Recipe } from "@/lib/domain/recipe";
import { rankSimilarDrinks, type SimilarDrinkMatch } from "@/lib/domain/similarity";
import { buildSlug } from "@/lib/domain/slug";
import type {
  AlcoholLevel,
  BaseSpirit,
  FlavorProfile,
  Mood,
  StockableSpirit,
} from "@/lib/domain/vocabulary";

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

/** Permanently deletes an owned drink row and invalidates the public catalog if needed. */
export async function deleteDrink(row: DrinkRow): Promise<boolean> {
  const deleted = await getDb().delete(drinks).where(eq(drinks.id, row.id)).returning({ id: drinks.id });
  if (row.publishedAt) invalidatePublishedCatalog();
  return deleted.length > 0;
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

/** Batch slug lookup preserving requested order (O(k) on cache, exact `IN` query fallback). */
export async function getPublishedDrinksBySlugs(slugs: readonly string[]): Promise<DrinkRow[]> {
  if (slugs.length === 0) return [];
  const catalog = await getPublishedCatalog();
  if (catalog) {
    return slugs
      .map((slug) => catalog.bySlug.get(slug))
      .filter((row): row is DrinkRow => Boolean(row));
  }
  const rows = await getDb()
    .select()
    .from(drinks)
    .where(and(inArray(drinks.slug, [...slugs]), isNotNull(drinks.publishedAt)));
  const bySlug = new Map(rows.map((row) => [row.slug ?? row.id, row]));
  return slugs
    .map((slug) => bySlug.get(slug))
    .filter((row): row is DrinkRow => Boolean(row));
}

const GALLERY_PAGE_SIZE = 16;

type Direction = "next" | "prev";

function strengthRankOf(level: string): number {
  return STRENGTH_RANK[level as AlcoholLevel] ?? 2;
}

/**
 * The row a page starts after (`next`) or ends before (`prev`), and which way to walk from it.
 * Encodes `(strengthRank, publishedAt, id)` for `light`/`strong` sorts so pagination works across all sorts.
 */
function encodeCursor(row: DrinkRow, direction: Direction, sort: CatalogSort = "newest"): string {
  if (sort === "newest") {
    return Buffer.from(`${direction}|${row.publishedAt!.toISOString()}|${row.id}`).toString("base64url");
  }
  return Buffer.from(
    `${direction}|${sort}|${strengthRankOf(row.alcoholLevel)}|${row.publishedAt!.toISOString()}|${row.id}`,
  ).toString("base64url");
}

function decodeCursor(
  cursor: string,
  expectedSort: CatalogSort = "newest",
): { direction: Direction; publishedAt: Date; id: string; rank?: number } | null {
  const parts = Buffer.from(cursor, "base64url").toString().split("|");
  if (expectedSort === "newest") {
    const [direction, iso, id] = parts;
    const publishedAt = new Date(iso);
    if (!id || (direction !== "next" && direction !== "prev") || Number.isNaN(publishedAt.getTime())) return null;
    return { direction, publishedAt, id };
  }
  const [direction, sortTag, rankStr, iso, id] = parts;
  const rank = Number.parseInt(rankStr ?? "", 10);
  const publishedAt = new Date(iso);
  if (
    !id ||
    (direction !== "next" && direction !== "prev") ||
    sortTag !== expectedSort ||
    !Number.isInteger(rank) ||
    Number.isNaN(publishedAt.getTime())
  ) {
    return null;
  }
  return { direction, publishedAt, id, rank };
}

function compareSortedRows(a: DrinkRow, b: { rank?: number; publishedAt: Date; id: string }, sort: CatalogSort): number {
  if (sort === "light" || sort === "strong") {
    const dir = sort === "light" ? 1 : -1;
    const rankDiff = (strengthRankOf(a.alcoholLevel) - (b.rank ?? 2)) * dir;
    if (rankDiff !== 0) return rankDiff;
  }
  const ta = a.publishedAt!.getTime();
  const tb = b.publishedAt.getTime();
  if (ta !== tb) return tb - ta;
  return a.id === b.id ? 0 : a.id < b.id ? 1 : -1;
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
  spirits?: readonly StockableSpirit[];
  q?: string;
  sort?: CatalogSort;
  cursor?: string;
  limit?: number;
}) {
  const limit = options.limit ?? GALLERY_PAGE_SIZE;
  const sort = options.sort ?? "newest";
  const at = options.cursor ? decodeCursor(options.cursor, sort) : null;
  const backwards = at?.direction === "prev";

  const catalog = await getPublishedCatalog();
  if (catalog) {
    const matching = queryPublishedCatalog(catalog, {
      mood: options.mood,
      spirit: options.spirit,
      alcohol: options.alcohol,
      flavor: options.flavor,
      spirits: options.spirits,
      q: options.q,
      sort,
    });
    let slice: DrinkRow[];
    if (!at) {
      slice = matching.slice(0, limit + 1);
    } else if (backwards) {
      // Items strictly before cursor in menu order, walked backwards then reversed to menu order.
      const before: DrinkRow[] = [];
      for (let i = matching.length - 1; i >= 0 && before.length < limit + 1; i -= 1) {
        if (compareSortedRows(matching[i], at, sort) < 0) before.push(matching[i]);
      }
      slice = before;
    } else {
      const after: DrinkRow[] = [];
      for (let i = 0; i < matching.length && after.length < limit + 1; i += 1) {
        if (compareSortedRows(matching[i], at, sort) > 0) after.push(matching[i]);
      }
      slice = after;
    }
    const more = slice.length > limit;
    const page = backwards ? slice.slice(0, limit).reverse() : slice.slice(0, limit);
    if (page.length === 0) return { drinks: page, nextCursor: null, prevCursor: null, total: matching.length };
    return {
      drinks: page,
      nextCursor: backwards || more ? encodeCursor(page[page.length - 1], "next", sort) : null,
      prevCursor: at && (!backwards || more) ? encodeCursor(page[0], "prev", sort) : null,
      total: matching.length,
    };
  }

  const tokens = options.q
    ? options.q
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
    : [];
  const spiritsList =
    options.spirits && options.spirits.length > 0 ? ["none", ...options.spirits] : null;
  const escapeLike = (token: string) => token.replace(/[\\%_]/g, "\\$&");
  const tokenClauses = tokens.map((token) => {
    const pattern = `%${escapeLike(token)}%`;
    return sql`(${drinks.recipe}::text || ' ' || ${drinks.baseSpirit} || ' ' || ${drinks.mood} || ' ' || ${drinks.alcoholLevel}) ILIKE ${pattern} ESCAPE '\\'`;
  });

  const strengthOrderExpr = sql<number>`CASE ${drinks.alcoholLevel} WHEN 'none' THEN 0 WHEN 'low' THEN 1 WHEN 'medium' THEN 2 WHEN 'high' THEN 3 ELSE 2 END`;
  const orderByClauses =
    sort === "light"
      ? backwards
        ? [desc(strengthOrderExpr), asc(drinks.publishedAt), asc(drinks.id)]
        : [asc(strengthOrderExpr), desc(drinks.publishedAt), desc(drinks.id)]
      : sort === "strong"
        ? backwards
          ? [asc(strengthOrderExpr), asc(drinks.publishedAt), asc(drinks.id)]
          : [desc(strengthOrderExpr), desc(drinks.publishedAt), desc(drinks.id)]
        : backwards
          ? [asc(drinks.publishedAt), asc(drinks.id)]
          : [desc(drinks.publishedAt), desc(drinks.id)];

  const baseFilter = and(
    isNotNull(drinks.publishedAt),
    options.mood ? eq(drinks.mood, options.mood) : undefined,
    options.spirit ? eq(drinks.baseSpirit, options.spirit) : undefined,
    options.alcohol ? eq(drinks.alcoholLevel, options.alcohol) : undefined,
    spiritsList ? inArray(drinks.baseSpirit, spiritsList) : undefined,
    // Containment on the jsonb array, served by the GIN index.
    options.flavor ? sql`${drinks.flavorProfiles} @> ${JSON.stringify([options.flavor])}::jsonb` : undefined,
    ...tokenClauses,
  );

  const cursorClause = at
    ? sort === "newest"
      ? backwards
        ? or(
            gt(drinks.publishedAt, at.publishedAt),
            and(eq(drinks.publishedAt, at.publishedAt), gt(drinks.id, at.id)),
          )
        : or(
            lt(drinks.publishedAt, at.publishedAt),
            and(eq(drinks.publishedAt, at.publishedAt), lt(drinks.id, at.id)),
          )
      : sort === "light"
        ? backwards
          ? or(
              lt(strengthOrderExpr, at.rank!),
              and(eq(strengthOrderExpr, at.rank!), gt(drinks.publishedAt, at.publishedAt)),
              and(eq(strengthOrderExpr, at.rank!), eq(drinks.publishedAt, at.publishedAt), gt(drinks.id, at.id)),
            )
          : or(
              gt(strengthOrderExpr, at.rank!),
              and(eq(strengthOrderExpr, at.rank!), lt(drinks.publishedAt, at.publishedAt)),
              and(eq(strengthOrderExpr, at.rank!), eq(drinks.publishedAt, at.publishedAt), lt(drinks.id, at.id)),
            )
        : backwards
          ? or(
              gt(strengthOrderExpr, at.rank!),
              and(eq(strengthOrderExpr, at.rank!), gt(drinks.publishedAt, at.publishedAt)),
              and(eq(strengthOrderExpr, at.rank!), eq(drinks.publishedAt, at.publishedAt), gt(drinks.id, at.id)),
            )
          : or(
              lt(strengthOrderExpr, at.rank!),
              and(eq(strengthOrderExpr, at.rank!), lt(drinks.publishedAt, at.publishedAt)),
              and(eq(strengthOrderExpr, at.rank!), eq(drinks.publishedAt, at.publishedAt), lt(drinks.id, at.id)),
            )
    : undefined;

  const [rows, countRows] = await Promise.all([
    getDb()
      .select()
      .from(drinks)
      .where(and(baseFilter, cursorClause))
      .orderBy(...orderByClauses)
      .limit(limit + 1),
    getDb().select({ total: count() }).from(drinks).where(baseFilter),
  ]);

  const total = Number(countRows[0]?.total ?? 0);
  const more = rows.length > limit;
  const page = backwards ? rows.slice(0, limit).reverse() : rows.slice(0, limit);
  if (page.length === 0) return { drinks: page, nextCursor: null, prevCursor: null, total };

  return {
    drinks: page,
    // Having walked back from a cursor, the row we came from is still ahead.
    nextCursor: backwards || more ? encodeCursor(page[page.length - 1], "next", sort) : null,
    // Anything arrived at from a cursor has pages behind it, unless paging back ran out.
    prevCursor: at && (!backwards || more) ? encodeCursor(page[0], "prev", sort) : null,
    total,
  };
}

/** Multi-axis taste similarity over the published catalog (cached O(N), Postgres candidate fallback). */
export async function findSimilarPublishedDrinks(
  source: DrinkRow,
  limit = 4,
): Promise<SimilarDrinkMatch<DrinkRow>[]> {
  const catalog = await getPublishedCatalog();
  if (catalog) {
    return rankSimilarDrinks(source, catalog.sorted, limit);
  }
  const flavorArray = source.flavorProfiles.length > 0 ? source.flavorProfiles : null;
  const rows = await getDb()
    .select()
    .from(drinks)
    .where(
      and(
        isNotNull(drinks.publishedAt),
        or(
          eq(drinks.baseSpirit, source.baseSpirit),
          eq(drinks.mood, source.mood),
          flavorArray ? sql`${drinks.flavorProfiles} ?| ARRAY[${sql.join(flavorArray.map((f) => sql`${f}`), sql`, `)}]::text[]` : undefined,
        ),
      ),
    )
    .orderBy(desc(drinks.publishedAt), desc(drinks.id))
    .limit(180);
  return rankSimilarDrinks(source, rows, limit);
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
