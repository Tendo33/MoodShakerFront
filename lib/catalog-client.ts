import type { Dictionary } from "@/lib/dictionaries";
import type { DrinkSummary } from "@/lib/summaries";

export interface CatalogPage {
  drinks: DrinkSummary[];
  nextCursor: string | null;
  total: number;
}

/** One page of the public menu. Null when it could not be had; the caller decides what to show instead. */
export async function fetchCatalog(params: Record<string, string>, signal?: AbortSignal): Promise<CatalogPage | null> {
  try {
    const response = await fetch(`/api/catalog?${new URLSearchParams(params)}`, { signal });
    const payload = (await response.json()) as { ok: boolean; data?: CatalogPage };
    return payload.ok && payload.data ? payload.data : null;
  } catch {
    return null;
  }
}

/** The menu's search, for drinks already in the browser: every word has to appear somewhere. */
export function matchesQuery(drink: DrinkSummary, query: string, { vocab, options }: Pick<Dictionary, "vocab" | "options">): boolean {
  const text = [
    drink.name,
    drink.altName,
    vocab.spirits[drink.baseSpirit],
    vocab.alcohol[drink.alcoholLevel],
    drink.mood ? options.moods[drink.mood].label : "",
    ...drink.flavorProfiles.map((flavor) => vocab.flavors[flavor]),
    ...drink.ingredients.map((item) => item.name),
  ]
    .join(" ")
    .toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}
