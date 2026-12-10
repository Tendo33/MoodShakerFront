import {
  STOCKABLE_SPIRITS,
  type AlcoholLevel,
  type BaseSpirit,
  type FlavorProfile,
  type Mood,
  type StockableSpirit,
} from "@/lib/domain/vocabulary";
import type { Recipe } from "@/lib/domain/recipe";

export interface ComparableDrink {
  id: string;
  slug: string | null;
  mood: string;
  baseSpirit: string;
  alcoholLevel: string;
  flavorProfiles: FlavorProfile[];
  recipe: Pick<Recipe, "ingredients">;
  publishedAt: Date | null;
}

export interface SimilarDrinkMatch<T extends ComparableDrink> {
  row: T;
  score: number;
  sharedFlavors: FlavorProfile[];
  sameMood: boolean;
  sameSpirit: boolean;
}

const ALCOHOL_RANK: Record<AlcoholLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

/** Staples that appear in too many cocktails to signal a meaningful flavour kinship. */
const GENERIC_INGREDIENTS = new Set([
  "ice",
  "water",
  "hot water",
  "soda water",
  "club soda",
  "sparkling water",
  "simple syrup",
  "sugar",
  "sugar cube",
  "salt",
  "lemon juice",
  "lime juice",
]);

function keyIngredients(recipe: Pick<Recipe, "ingredients">): Set<string> {
  const out = new Set<string>();
  for (const item of recipe.ingredients) {
    const normalized = item.name.en.trim().toLowerCase();
    if (normalized && !GENERIC_INGREDIENTS.has(normalized)) {
      out.add(normalized);
    }
  }
  return out;
}

/**
 * Multi-axis cocktail taste kinship scorer.
 * Balances flavour overlap, mood alignment, base spirit kinship, strength proximity,
 * and shared distinctive ingredients so detail-page recommendations feel curated.
 */
export function scoreDrinkSimilarity(source: ComparableDrink, candidate: ComparableDrink): {
  score: number;
  sharedFlavors: FlavorProfile[];
  sameMood: boolean;
  sameSpirit: boolean;
} {
  const sourceFlavors = new Set(source.flavorProfiles);
  const sharedFlavors = candidate.flavorProfiles.filter((f) => sourceFlavors.has(f));

  let score = Math.min(sharedFlavors.length, 4) * 3;

  const sameMood = Boolean(source.mood && source.mood === candidate.mood);
  if (sameMood) score += 3;

  const sameSpirit = Boolean(
    source.baseSpirit &&
      source.baseSpirit === candidate.baseSpirit &&
      source.baseSpirit !== "other",
  );
  if (sameSpirit) {
    score += source.baseSpirit === "none" ? 3 : 2.5;
  }

  const srcLevel = ALCOHOL_RANK[source.alcoholLevel as AlcoholLevel];
  const candLevel = ALCOHOL_RANK[candidate.alcoholLevel as AlcoholLevel];
  if (srcLevel !== undefined && candLevel !== undefined) {
    const diff = Math.abs(srcLevel - candLevel);
    if (diff === 0) score += 1.5;
    else if (diff === 1) score += 0.5;
  }

  const srcIngs = keyIngredients(source.recipe);
  const candIngs = keyIngredients(candidate.recipe);
  let sharedIngs = 0;
  for (const ing of candIngs) {
    if (srcIngs.has(ing)) sharedIngs += 1;
  }
  score += Math.min(sharedIngs, 3);

  return { score, sharedFlavors, sameMood, sameSpirit };
}

export function rankSimilarDrinks<T extends ComparableDrink>(
  source: ComparableDrink,
  candidates: readonly T[],
  limit = 4,
): SimilarDrinkMatch<T>[] {
  const scored: SimilarDrinkMatch<T>[] = [];
  for (const candidate of candidates) {
    if (candidate.id === source.id) continue;
    const match = scoreDrinkSimilarity(source, candidate);
    scored.push({ row: candidate, ...match });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const ta = a.row.publishedAt?.getTime() ?? 0;
    const tb = b.row.publishedAt?.getTime() ?? 0;
    if (tb !== ta) return tb - ta;
    return a.row.id === b.row.id ? 0 : a.row.id < b.row.id ? 1 : -1;
  });

  return scored.slice(0, limit);
}

export interface BottleUnlockRecommendation {
  spirit: StockableSpirit;
  unlocks: number;
  sampleSlugs: string[];
}

export interface PantryInsight {
  totalCatalog: number;
  readyNow: number;
  recommendations: BottleUnlockRecommendation[];
}

/**
 * Given the published catalog and the user's stocked spirits, calculates how many
 * drinks are mixable right now and which single bottle unlocks the most new cocktails.
 */
export function computePantryInsight(
  drinks: readonly { slug: string | null; baseSpirit: BaseSpirit | string; mood?: Mood | string | null }[],
  ownedSpirits: readonly StockableSpirit[],
): PantryInsight {
  const owned = new Set<string>(ownedSpirits);
  const byUnowned = new Map<StockableSpirit, string[]>();
  let readyNow = 0;

  for (const drink of drinks) {
    if (drink.baseSpirit === "none" || (owned.size > 0 && owned.has(drink.baseSpirit))) {
      if (owned.size > 0 || drink.baseSpirit === "none") {
        readyNow += 1;
      }
      continue;
    }
    if (
      (STOCKABLE_SPIRITS as readonly string[]).includes(drink.baseSpirit) &&
      !owned.has(drink.baseSpirit)
    ) {
      const spirit = drink.baseSpirit as StockableSpirit;
      let list = byUnowned.get(spirit);
      if (!list) {
        list = [];
        byUnowned.set(spirit, list);
      }
      if (drink.slug) list.push(drink.slug);
    }
  }

  const recommendations: BottleUnlockRecommendation[] = [];
  for (const [spirit, slugs] of byUnowned.entries()) {
    if (slugs.length > 0) {
      recommendations.push({
        spirit,
        unlocks: slugs.length,
        sampleSlugs: slugs.slice(0, 3),
      });
    }
  }

  recommendations.sort((a, b) => {
    if (b.unlocks !== a.unlocks) return b.unlocks - a.unlocks;
    return STOCKABLE_SPIRITS.indexOf(a.spirit) - STOCKABLE_SPIRITS.indexOf(b.spirit);
  });

  return {
    totalCatalog: drinks.length,
    readyNow: owned.size === 0 ? drinks.filter((d) => d.baseSpirit === "none").length : readyNow,
    recommendations: recommendations.slice(0, 3),
  };
}
