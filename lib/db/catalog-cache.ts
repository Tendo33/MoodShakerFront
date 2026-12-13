import "server-only";

import { desc, isNotNull } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { drinks, type DrinkRow } from "@/lib/db/schema";
import { cn } from "@/lib/dictionaries/cn";
import { en } from "@/lib/dictionaries/en";
import { requiredStockableSpirits } from "@/lib/domain/ingredients";
import type {
  AlcoholLevel,
  BaseSpirit,
  FlavorProfile,
  Mood,
  StockableSpirit,
} from "@/lib/domain/vocabulary";

/**
 * Process-local indexed read cache for published menu drinks.
 *
 * Public catalog reads (`getPublishedDrink`, `listPublishedDrinks`,
 * `listPublishedSlugs`, `/api/catalog`) outnumber mutations by orders of
 * magnitude. Caching the public catalog in memory with O(1) slug maps,
 * pre-sorted inverted indexes, and pre-normalized bilingual search strings
 * eliminates Postgres round-trips, JSONB GIN scans, and wire deserialization on
 * every SSR/search request — while staying bounded (falls back to Postgres past
 * `MAX_ROWS`), coalescing concurrent cold misses (singleflight), and
 * invalidating immediately on writes.
 */

const TTL_MS = 15_000;
const OVERFLOW_TTL_MS = 60_000;
const MAX_ROWS = 2_000;

export type CatalogSort = "newest" | "light" | "strong";

export const STRENGTH_RANK: Record<AlcoholLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

export interface PublishedCatalog {
  loadedAt: number;
  sorted: DrinkRow[];
  bySlug: Map<string, DrinkRow>;
  byMood: Map<string, DrinkRow[]>;
  bySpirit: Map<string, DrinkRow[]>;
  byAlcohol: Map<string, DrinkRow[]>;
  byFlavor: Map<string, DrinkRow[]>;
  searchTextById: Map<string, string>;
  slugs: { slug: string; publishedAt: Date | null }[];
}

export interface ListFilter {
  mood?: Mood;
  spirit?: BaseSpirit;
  alcohol?: AlcoholLevel;
  flavor?: FlavorProfile;
  /** Pantry mode: matches mocktails (`none`) plus any drink built on one of these spirits. */
  spirits?: readonly StockableSpirit[];
  /** Multi-token bilingual query across name, ingredients, flavours, spirit, mood, glass. */
  q?: string;
  sort?: CatalogSort;
}

const g = globalThis as unknown as {
  __moodshakerCatalog?: PublishedCatalog | null;
  __moodshakerCatalogInflight?: Promise<PublishedCatalog | null> | null;
  __moodshakerCatalogGen?: number;
  __moodshakerCatalogOverflowUntil?: number;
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

/** Builds a lowercased bilingual haystack covering names, ingredients, flavours, mood, spirit, and glass. */
export function buildSearchText(row: DrinkRow): string {
  const { recipe } = row;
  const moodKey = (row.order?.mood ?? row.mood) as Mood;
  const spiritKey = row.baseSpirit as BaseSpirit;
  const alcoholKey = row.alcoholLevel as AlcoholLevel;

  const parts: string[] = [
    recipe.name.cn,
    recipe.name.en,
    recipe.description.cn,
    recipe.description.en,
    recipe.servingGlass.cn,
    recipe.servingGlass.en,
    row.baseSpirit,
    row.alcoholLevel,
    row.mood,
    cn.vocab.spirits[spiritKey] ?? "",
    en.vocab.spirits[spiritKey] ?? "",
    cn.vocab.alcohol[alcoholKey] ?? "",
    en.vocab.alcohol[alcoholKey] ?? "",
    cn.options.moods[moodKey]?.label ?? "",
    en.options.moods[moodKey]?.label ?? "",
  ];

  for (const flavor of row.flavorProfiles) {
    parts.push(flavor, cn.vocab.flavors[flavor] ?? "", en.vocab.flavors[flavor] ?? "");
  }
  for (const ingredient of recipe.ingredients) {
    parts.push(ingredient.name.cn, ingredient.name.en);
    if (ingredient.substitute) {
      parts.push(ingredient.substitute.cn, ingredient.substitute.en);
    }
  }

  return parts.filter(Boolean).join(" ").toLowerCase();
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
  const searchTextById = new Map<string, string>();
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
    searchTextById.set(row.id, buildSearchText(row));
  }

  return { loadedAt, sorted, bySlug, byMood, bySpirit, byAlcohol, byFlavor, searchTextById, slugs };
}

/**
 * Queries the indexed catalog in O(k) by starting from the smallest matching
 * inverted bucket and applying any remaining predicates (including pantry
 * spirits, bilingual multi-token search, and sorting) inline.
 */
export function queryPublishedCatalog(catalog: PublishedCatalog, filter: ListFilter): DrinkRow[] {
  const candidates: DrinkRow[][] = [];
  if (filter.mood) candidates.push(catalog.byMood.get(filter.mood) ?? []);
  if (filter.spirit) candidates.push(catalog.bySpirit.get(filter.spirit) ?? []);
  if (filter.alcohol) candidates.push(catalog.byAlcohol.get(filter.alcohol) ?? []);
  if (filter.flavor) candidates.push(catalog.byFlavor.get(filter.flavor) ?? []);

  let base: DrinkRow[];
  if (candidates.length === 0) {
    base = catalog.sorted;
  } else {
    base = candidates[0];
    for (let i = 1; i < candidates.length; i += 1) {
      if (candidates[i].length < base.length) base = candidates[i];
    }
    if (base.length === 0) return base;
  }

  const spiritsSet =
    filter.spirits && filter.spirits.length > 0 ? new Set<string>(filter.spirits) : null;
  const tokens = filter.q
    ? filter.q
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
    : [];

  const needsFilter = candidates.length > 1 || spiritsSet !== null || tokens.length > 0;
  let result = needsFilter
    ? base.filter((row) => {
        if (filter.mood && row.mood !== filter.mood) return false;
        if (filter.spirit && row.baseSpirit !== filter.spirit) return false;
        if (filter.alcohol && row.alcoholLevel !== filter.alcohol) return false;
        if (filter.flavor && !row.flavorProfiles.includes(filter.flavor)) return false;
        if (spiritsSet) {
          const needed = requiredStockableSpirits(row);
          for (const required of needed) {
            if (!spiritsSet.has(required)) return false;
          }
        }
        if (tokens.length > 0) {
          const hay = catalog.searchTextById.get(row.id) ?? "";
          for (const token of tokens) {
            if (!hay.includes(token)) return false;
          }
        }
        return true;
      })
    : base;

  if (filter.sort === "light" || filter.sort === "strong") {
    const dir = filter.sort === "light" ? 1 : -1;
    result = [...result].sort((a, b) => {
      const diff =
        (STRENGTH_RANK[a.alcoholLevel as AlcoholLevel] ?? 2) -
        (STRENGTH_RANK[b.alcoholLevel as AlcoholLevel] ?? 2);
      if (diff !== 0) return diff * dir;
      // Preserve newest-first tie-breaking.
      const ta = a.publishedAt?.getTime() ?? 0;
      const tb = b.publishedAt?.getTime() ?? 0;
      if (tb !== ta) return tb - ta;
      return a.id === b.id ? 0 : a.id < b.id ? 1 : -1;
    });
  }

  return result;
}

/** Returns null when caching is bypassed (unit DB tests or catalog > MAX_ROWS). */
export async function getPublishedCatalog(): Promise<PublishedCatalog | null> {
  // DB integration tests insert raw rows directly via Drizzle, bypassing write hooks.
  if (process.env.NODE_TEST_CONTEXT || process.env.DISABLE_CATALOG_CACHE === "1") return null;

  const now = Date.now();
  if (g.__moodshakerCatalogOverflowUntil && now < g.__moodshakerCatalogOverflowUntil) {
    return null;
  }
  const cached = g.__moodshakerCatalog;
  if (cached && now - cached.loadedAt < TTL_MS) return cached;

  if (g.__moodshakerCatalogInflight) return g.__moodshakerCatalogInflight;

  const gen = (g.__moodshakerCatalogGen ??= 0);
  const wasOverflowed = Boolean(g.__moodshakerCatalogOverflowUntil);
  const inflight = (async (): Promise<PublishedCatalog | null> => {
    if (wasOverflowed) {
      // Lightweight index-only probe so large catalogs don't pull 2,001 full JSONB recipe payloads
      const idProbe = await getDb()
        .select({ id: drinks.id })
        .from(drinks)
        .where(isNotNull(drinks.publishedAt))
        .limit(MAX_ROWS + 1);
      if (idProbe.length > MAX_ROWS) {
        if (g.__moodshakerCatalogGen === gen) {
          g.__moodshakerCatalog = null;
          g.__moodshakerCatalogOverflowUntil = Date.now() + OVERFLOW_TTL_MS;
        }
        return null;
      }
    }

    const rows = await getDb()
      .select(publicColumns)
      .from(drinks)
      .where(isNotNull(drinks.publishedAt))
      .orderBy(desc(drinks.publishedAt), desc(drinks.id))
      .limit(MAX_ROWS + 1);

    if (rows.length > MAX_ROWS) {
      if (g.__moodshakerCatalogGen === gen) {
        g.__moodshakerCatalog = null;
        g.__moodshakerCatalogOverflowUntil = Date.now() + OVERFLOW_TTL_MS;
      }
      return null;
    }
    const snapshot = buildPublishedCatalog(
      rows.map((row) => ({ ...row, editTokenHash: null })),
      Date.now(),
    );
    // Only commit if no write/invalidation occurred while this query was in flight.
    if (g.__moodshakerCatalogGen === gen) {
      g.__moodshakerCatalog = snapshot;
      g.__moodshakerCatalogOverflowUntil = 0;
    }
    return snapshot;
  })().finally(() => {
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
  g.__moodshakerCatalogOverflowUntil = 0;
}
