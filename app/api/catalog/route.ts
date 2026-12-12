import { createHash } from "node:crypto";
import type { CatalogSort } from "@/lib/db/catalog-cache";
import { getPublishedCatalog } from "@/lib/db/catalog-cache";
import { getPublishedDrinksBySlugs, listPublishedDrinks } from "@/lib/db/drinks";
import { computePantryInsight, type PantryInsight } from "@/lib/domain/similarity";
import {
  isAlcoholLevel,
  isBaseSpirit,
  isFlavorProfile,
  isMood,
  STOCKABLE_SPIRITS,
  type StockableSpirit,
} from "@/lib/domain/vocabulary";
import { createRequestId, fail } from "@/lib/http";
import { isLocale, type Locale } from "@/lib/i18n";
import { logger } from "@/lib/log";
import { summarize, type DrinkSummary } from "@/lib/summaries";

const STOCKABLE_SET = new Set<string>(STOCKABLE_SPIRITS);
const MAX_LIMIT = 60;
const MAX_QUERY_LEN = 100;

function parseStockableSpirits(raw: string | null): StockableSpirit[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter((item): item is StockableSpirit => STOCKABLE_SET.has(item)),
    ),
  );
}

function parseSort(raw: string | null): CatalogSort {
  if (raw === "light" || raw === "strong") return raw;
  return "newest";
}

export interface CatalogResponseData {
  drinks: DrinkSummary[];
  total: number;
  nextCursor: string | null;
  pantryInsight?: PantryInsight;
}

/**
 * Public read-only catalog search & pantry intelligence endpoint.
 * Backed by the 15s process-local indexed catalog cache with safe SQL fallback.
 * Never returns private drinks or editTokenHash.
 */
export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const url = new URL(request.url);
    const params = url.searchParams;

    const langParam = params.get("lang");
    const locale: Locale = isLocale(langParam) ? langParam : "cn";
    const q = (params.get("q") ?? "").trim().slice(0, MAX_QUERY_LEN) || undefined;
    const moodParam = params.get("mood");
    const spiritParam = params.get("spirit");
    const alcoholParam = params.get("alcohol");
    const flavorParam = params.get("flavor");

    const mood = isMood(moodParam) ? moodParam : undefined;
    const spirit = isBaseSpirit(spiritParam) ? spiritParam : undefined;
    const alcohol = isAlcoholLevel(alcoholParam) ? alcoholParam : undefined;
    const flavor = isFlavorProfile(flavorParam) ? flavorParam : undefined;
    const spirits = parseStockableSpirits(params.get("spirits"));
    const sort = parseSort(params.get("sort"));

    const rawLimit = Number.parseInt(params.get("limit") ?? "32", 10);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(rawLimit, MAX_LIMIT)) : 32;

    const slugsParam = params.get("slugs");
    const requestedSlugs = slugsParam
      ? Array.from(
          new Set(
            slugsParam
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          ),
        ).slice(0, MAX_LIMIT)
      : null;

    const wantPantryInsight = params.get("pantryInsight") === "1";
    const pantryOwned = parseStockableSpirits(params.get("pantry"));

    let summaries: DrinkSummary[];
    let total: number;
    let nextCursor: string | null = null;
    let pantryInsight: PantryInsight | undefined;

    if (requestedSlugs) {
      const matched = await getPublishedDrinksBySlugs(requestedSlugs);
      summaries = matched.map((row) => summarize(row, locale));
      total = summaries.length;
    } else {
      const cursor = params.get("cursor")?.trim() || undefined;
      const page = await listPublishedDrinks({
        mood,
        spirit,
        alcohol,
        flavor,
        spirits: spirits.length > 0 ? spirits : undefined,
        q,
        sort,
        cursor,
        limit,
      });
      summaries = page.drinks.map((row) => summarize(row, locale));
      total = page.total ?? summaries.length;
      nextCursor = page.nextCursor;
    }

    const catalog = await getPublishedCatalog();
    if (wantPantryInsight) {
      const pool = catalog ? catalog.sorted : (await listPublishedDrinks({ limit: 200 })).drinks;
      pantryInsight = computePantryInsight(pool, pantryOwned);
    }

    const data: CatalogResponseData = {
      drinks: summaries,
      total,
      nextCursor,
      ...(pantryInsight ? { pantryInsight } : {}),
    };

    const headers: Record<string, string> = {
      "Cache-Control": "public, max-age=15, stale-while-revalidate=60",
      Vary: "Accept-Encoding",
    };

    if (catalog) {
      const tagSeed = `${catalog.loadedAt}:${locale}:${url.search}:${total}:${summaries.map((d) => d.slug).join(",")}`;
      const etag = `W/"${createHash("sha256").update(tagSeed).digest("base64url").slice(0, 16)}"`;
      headers.ETag = etag;
      const inm = request.headers.get("if-none-match");
      if (inm) {
        const normalizeTag = (tag: string) => tag.trim().replace(/^W\//, "");
        const target = normalizeTag(etag);
        const matched = inm.split(",").some((part) => {
          const t = part.trim();
          return t === "*" || normalizeTag(t) === target;
        });
        if (matched) {
          return new Response(null, { status: 304, headers });
        }
      }
    }

    return Response.json({ ok: true, data }, { status: 200, headers });
  } catch (error) {
    logger("catalog", { requestId }).error("Catalog query failed", { error });
    return fail("INTERNAL", 500, requestId);
  }
}
