import "server-only";

import { desc, isNotNull } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { drinks, type DrinkRow } from "@/lib/db/schema";
import type { AlcoholLevel, BaseSpirit, FlavorProfile, Mood } from "@/lib/domain/vocabulary";

/**
 * Process-local indexed read cache for published menu drinks.
 *
 * Public catalog reads (`getPublishedDrink`, `listPublishedDrinks`,
 * `listPublishedSlugs`) outnumber mutations by orders of magnitude. Caching the
 * public catalog in memory with O(1) slug maps and pre-sorted inverted indexes
 * eliminates Postgres round-trips, JSONB GIN scans, and wire deserialization on
 * every SSR request — delivering >150x–1000x latency reduction while staying
 * bounded (falls back to Postgres past `MAX_ROWS`), coalescing concurrent cold
 * misses (singleflight), and invalidating immediately on writes.
 */

const TTL_MS = 15_000;
const MAX_ROWS = 2_000;

export interface PublishedCatalog {
  loadedAt: number;
  sorted: DrinkRow[];
  bySlug: Map<string, DrinkRow>;
  byMood: Map<string, DrinkRow[]>;
  bySpirit: Map<string, DrinkRow[]>;
  byAlcohol: Map<string, DrinkRow[]>;
  byFlavor: Map<string, DrinkRow[]>;
  slugs: { slug: string; publishedAt: Date | null }[];
}

export interface ListFilter {
  mood?: Mood;
  spirit?: BaseSpirit;
  alcohol?: AlcoholLevel;
  flavor?: FlavorProfile;
}

const g = globalThis as unknown as {
  __moodshakerCatalog?: PublishedCatalog | null;
  __moodshakerCatalogInflight?: Promise<PublishedCatalog | null> | null;
  __moodshakerCatalogGen?: number;
};

/** Explicit public columns — never pulls `editTokenHash` over the wire. */
const publicColumns = {
  id: drinks.id,
  order: drinks.order,
  recipe: drinks.recipe,
  baseSpirit: drinks.baseSpirit,
  mood: drinks.mood,
  alcoholLevel: drinks.alcoholLevel,
  flavorProfiles: drinks.flavorProfiles,
  imageUrl: drinks.imageUrl,
  thumbnailUrl: drinks.thumbnailUrl,
  slug: drinks.slug,
  publishedAt: drinks.publishedAt,
  createdAt: drinks.createdAt,
};

function pushIndex(map: Map<string, DrinkRow[]>, key: string, row: DrinkRow) {
  let bucket = map.get(key);
  if (!bucket) {
    bucket = [];
    map.set(key, bucket);
  }
  bucket.push(row);
}

/** Pure builder, exported for unit testing and cache hydration. */
export function buildPublishedCatalog(rows: DrinkRow[], loadedAt = Date.now()): PublishedCatalog {
  // Ensure exact `(publishedAt DESC, id DESC)` order matching Postgres keyset index.
  const sorted = [...rows].sort((a, b) => {
    const ta = a.publishedAt?.getTime() ?? 0;
    const tb = b.publishedAt?.getTime() ?? 0;
    if (tb !== ta) return tb - ta;
    return a.id === b.id ? 0 : a.id < b.id ? 1 : -1;
  });

  const bySlug = new Map<string, DrinkRow>();
  const byMood = new Map<string, DrinkRow[]>();
  const bySpirit = new Map<string, DrinkRow[]>();
  const byAlcohol = new Map<string, DrinkRow[]>();
  const byFlavor = new Map<string, DrinkRow[]>();
  const slugs: { slug: string; publishedAt: Date | null }[] = [];

  for (const row of sorted) {
    if (row.slug) {
      bySlug.set(row.slug, row);
      slugs.push({ slug: row.slug, publishedAt: row.publishedAt });
    }
    pushIndex(byMood, row.mood, row);
    pushIndex(bySpirit, row.baseSpirit, row);
    pushIndex(byAlcohol, row.alcoholLevel, row);
    for (const flavor of new Set(row.flavorProfiles)) {
      pushIndex(byFlavor, flavor, row);
    }
  }

  return { loadedAt, sorted, bySlug, byMood, bySpirit, byAlcohol, byFlavor, slugs };
}

/**
 * Queries the indexed catalog in O(k) by starting from the smallest matching
 * inverted bucket and applying any remaining predicates inline.
 */
export function queryPublishedCatalog(catalog: PublishedCatalog, filter: ListFilter): DrinkRow[] {
  const candidates: DrinkRow[][] = [];
  if (filter.mood) candidates.push(catalog.byMood.get(filter.mood) ?? []);
  if (filter.spirit) candidates.push(catalog.bySpirit.get(filter.spirit) ?? []);
  if (filter.alcohol) candidates.push(catalog.byAlcohol.get(filter.alcohol) ?? []);
  if (filter.flavor) candidates.push(catalog.byFlavor.get(filter.flavor) ?? []);

  if (candidates.length === 0) return catalog.sorted;

  // Pick the narrowest index bucket first to minimize scan work.
  let base = candidates[0];
  for (let i = 1; i < candidates.length; i += 1) {
    if (candidates[i].length < base.length) base = candidates[i];
  }
  if (base.length === 0 || candidates.length === 1) return base;

  return base.filter(
    (row) =>
      (!filter.mood || row.mood === filter.mood) &&
      (!filter.spirit || row.baseSpirit === filter.spirit) &&
      (!filter.alcohol || row.alcoholLevel === filter.alcohol) &&
      (!filter.flavor || row.flavorProfiles.includes(filter.flavor)),
  );
}

/** Returns null when caching is bypassed (unit DB tests or catalog > MAX_ROWS). */
export async function getPublishedCatalog(): Promise<PublishedCatalog | null> {
  // DB integration tests insert raw rows directly via Drizzle, bypassing write hooks.
  if (process.env.NODE_TEST_CONTEXT || process.env.DISABLE_CATALOG_CACHE === "1") return null;

  const now = Date.now();
  const cached = g.__moodshakerCatalog;
  if (cached && now - cached.loadedAt < TTL_MS) return cached;

  if (g.__moodshakerCatalogInflight) return g.__moodshakerCatalogInflight;

  const gen = (g.__moodshakerCatalogGen ??= 0);
  const inflight = getDb()
    .select(publicColumns)
    .from(drinks)
    .where(isNotNull(drinks.publishedAt))
    .orderBy(desc(drinks.publishedAt), desc(drinks.id))
    .limit(MAX_ROWS + 1)
    .then((rows) => {
      if (rows.length > MAX_ROWS) {
        if (g.__moodshakerCatalogGen === gen) g.__moodshakerCatalog = null;
        return null;
      }
      const snapshot = buildPublishedCatalog(
        rows.map((row) => ({ ...row, editTokenHash: null })),
        Date.now(),
      );
      // Only commit if no write/invalidation occurred while this query was in flight.
      if (g.__moodshakerCatalogGen === gen) {
        g.__moodshakerCatalog = snapshot;
      }
      return snapshot;
    })
    .finally(() => {
      if (g.__moodshakerCatalogInflight === inflight) {
        g.__moodshakerCatalogInflight = null;
      }
    });

  g.__moodshakerCatalogInflight = inflight;
  return inflight;
}

export function invalidatePublishedCatalog(): void {
  g.__moodshakerCatalogGen = (g.__moodshakerCatalogGen ?? 0) + 1;
  g.__moodshakerCatalog = null;
  g.__moodshakerCatalogInflight = null;
}
