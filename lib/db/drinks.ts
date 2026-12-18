import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import {
  getPublishedCatalog,
  invalidatePublishedCatalog,
  queryPublishedCatalog,
  STRENGTH_RANK,
  type CatalogSort,
} from "@/lib/db/catalog-cache";
import { getDb } from "@/lib/db/client";
import { drinks, pours, type DrinkRow } from "@/lib/db/schema";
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

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

function drinkValues(id: string, editTokenHash: string, order: Order, recipe: Recipe) {
  return {
    id,
    editTokenHash,
    order,
    recipe,
    baseSpirit: recipe.baseSpirit,
    alcoholLevel: recipe.alcoholLevel,
    flavorProfiles: recipe.flavorProfiles,
    mood: order.mood,
  };
}

function newKey() {
  const editToken = randomBytes(32).toString("base64url");
  return { id: createId(), editToken, editTokenHash: hashToken(editToken) };
}

export async function createDrink(order: Order, recipe: Recipe) {
  const { id, editToken, editTokenHash } = newKey();
  const [row] = await getDb().insert(drinks).values(drinkValues(id, editTokenHash, order, recipe)).returning();
  return { drink: toView(row), editToken };
}

/**
 * The job's own deadline. Past it the model call is aborted and the pour is
 * marked failed, whatever the provider's timeouts and retries would allow.
 */
export const POUR_DEADLINE_MS = 5 * 60_000;
/** A pending pour this old is failed even if nothing marked it: a minute past the job's deadline. */
export const POUR_STALE_MS = POUR_DEADLINE_MS + 60_000;
/** How often a running job bumps `heartbeat_at`. */
export const POUR_HEARTBEAT_MS = 10_000;
/** A pending pour with no beat for this long lost its job (process restart, crash). */
export const POUR_HEARTBEAT_STALE_MS = 45_000;
/** Failed and abandoned pours are swept after a day. */
const POUR_KEEP_MS = 24 * 60 * 60_000;

/**
 * True when a pending pour can no longer finish: too old, or its job stopped
 * beating. Read with the database clock, and shared by `getOwnedPour` and
 * `completePour`, so a pour the browser was told had failed can never land later.
 */
const pourExpired = sql<boolean>`(${pours.createdAt} < now() - make_interval(secs => ${POUR_STALE_MS / 1000})
  or ${pours.heartbeatAt} < now() - make_interval(secs => ${POUR_HEARTBEAT_STALE_MS / 1000}))`;

/**
 * Accepts a pour before there is a recipe. The id and the token are the ones
 * the finished drink keeps, so this is where the token is handed out, once.
 */
export async function createPour(order: Order): Promise<{ id: string; editToken: string }> {
  const { id, editToken, editTokenHash } = newKey();
  const db = getDb();
  await db.insert(pours).values({ id, editTokenHash, order });
  if (Math.random() < 0.05) {
    void db
      .delete(pours)
      .where(lt(pours.createdAt, new Date(Date.now() - POUR_KEEP_MS)))
      .catch(() => {});
  }
  return { id, editToken };
}

/** The running job's sign of life. An expired pour is never renewed: expiry is final. */
export async function beatPour(id: string): Promise<void> {
  await getDb()
    .update(pours)
    .set({ heartbeatAt: sql`now()` })
    .where(and(eq(pours.id, id), eq(pours.status, "pending"), sql`not ${pourExpired}`));
}

/**
 * Turns a pending pour into a drink with the same id and token hash, in one
 * transaction. Returns null when the pour is gone (cancelled or deleted by its
 * owner) or expired, in which case nothing is stored.
 */
export async function completePour(id: string, order: Order, recipe: Recipe): Promise<DrinkRow | null> {
  return getDb().transaction(async (tx: Tx) => {
    const [pour] = await tx
      .delete(pours)
      .where(and(eq(pours.id, id), eq(pours.status, "pending"), sql`not ${pourExpired}`))
      .returning({ editTokenHash: pours.editTokenHash });
    if (!pour) return null;
    const [row] = await tx.insert(drinks).values(drinkValues(id, pour.editTokenHash, order, recipe)).returning();
    return row;
  });
}

export async function failPour(id: string, code: string): Promise<void> {
  await getDb()
    .update(pours)
    .set({ status: "failed", errorCode: code })
    .where(and(eq(pours.id, id), eq(pours.status, "pending")));
}

export type PourState = { status: "pending" } | { status: "failed"; code: string };

/**
 * A pour that `token` opens and that has no drink yet. Unknown id and wrong
 * token are indistinguishable. Reading a pending pour claims it: the browser
 * evidently holds the key, so a dropped connection no longer cancels it.
 */
export async function getOwnedPour(id: string, token: string): Promise<PourState | null> {
  const db = getDb();
  const [row] = await db
    .select({
      editTokenHash: pours.editTokenHash,
      status: pours.status,
      errorCode: pours.errorCode,
      claimedAt: pours.claimedAt,
      expired: pourExpired,
    })
    .from(pours)
    .where(eq(pours.id, id))
    .limit(1);
  if (!row || !tokenMatches(row, token)) return null;
  if (row.status === "failed") return { status: "failed", code: row.errorCode ?? "INTERNAL" };
  if (row.expired) {
    // Record it, so nothing (a late heartbeat, a late completion) can bring back a pour the browser was told had failed.
    await db
      .update(pours)
      .set({ status: "failed", errorCode: "INTERNAL" })
      .where(and(eq(pours.id, id), eq(pours.status, "pending"), pourExpired));
    return { status: "failed", code: "INTERNAL" };
  }
  if (!row.claimedAt) {
    await db
      .update(pours)
      .set({ claimedAt: sql`now()` })
      .where(and(eq(pours.id, id), isNull(pours.claimedAt)));
  }
  return { status: "pending" };
}

/**
 * Cancels a pending pour nobody has claimed: its `accepted` frame never
 * demonstrably reached a browser, so nobody could ever open the drink.
 * Returns true when it was cancelled; false when it was claimed or is done.
 */
export async function cancelUnclaimedPour(id: string): Promise<boolean> {
  const deleted = await getDb()
    .delete(pours)
    .where(and(eq(pours.id, id), eq(pours.status, "pending"), isNull(pours.claimedAt)))
    .returning({ id: pours.id });
  return deleted.length > 0;
}

/** Deletes an owned pour. A pending one is thereby cancelled: completePour then stores nothing. */
export async function deleteOwnedPour(id: string, token: string): Promise<boolean> {
  const [row] = await getDb().select().from(pours).where(eq(pours.id, id)).limit(1);
  if (!row || !tokenMatches(row, token)) return false;
  const deleted = await getDb().delete(pours).where(eq(pours.id, id)).returning({ id: pours.id });
  return deleted.length > 0;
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

/**
 * Permanently deletes an owned drink row and invalidates the public catalog if needed. Answers with the
 * image URLs the row held as it was deleted, not the caller's possibly older copy; null when no row was deleted.
 */
export async function deleteDrink(row: DrinkRow): Promise<string[] | null> {
  const [deleted] = await getDb()
    .delete(drinks)
    .where(eq(drinks.id, row.id))
    .returning({ imageUrl: drinks.imageUrl, thumbnailUrl: drinks.thumbnailUrl, publishedAt: drinks.publishedAt });
  if (!deleted) return null;
  if (deleted.publishedAt) invalidatePublishedCatalog();
  return [deleted.imageUrl, deleted.thumbnailUrl].filter((url): url is string => Boolean(url));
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
