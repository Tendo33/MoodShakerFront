import type { BaseSpirit, StockableSpirit } from "@/lib/domain/vocabulary";
import { STOCKABLE_SPIRITS } from "@/lib/domain/vocabulary";
import type { Recipe } from "@/lib/domain/recipe";
import { parseNumericAmount } from "@/lib/measures";

export type IngredientCategory =
  | "base_spirit"
  | "liqueur_or_bitters"
  | "wine_or_beer"
  | "staple"
  | "modifier";

export type AlcoholStatus = "contains" | "free" | "unknown";

export interface ClassifiedIngredient {
  raw: string;
  category: IngredientCategory;
  stockableSpirit: StockableSpirit | null;
  alcoholStatus: AlcoholStatus;
}

export interface ComputableIngredient {
  index: number;
  name: { cn: string; en: string };
  quantity: number | null;
  unit: string | null;
  category: IngredientCategory;
  stockableSpirit: StockableSpirit | null;
  alcoholStatus: AlcoholStatus;
  substitute: { cn: string; en: string } | null;
}

export interface ComputableRecipe {
  baseSpirit: BaseSpirit;
  alcoholLevel: Recipe["alcoholLevel"];
  ingredients: ComputableIngredient[];
  requiredSpirits: StockableSpirit[];
  containsAlcohol: boolean;
}

/**
 * Explicit alcohol-free items whose names share a root with an alcoholic drink
 * (e.g. agave syrup / 龙舌兰糖浆, ginger beer / 姜汁啤酒, ginger ale, root beer, zero-proof).
 */
const EXPLICIT_FREE_RE =
  /\b(agave\s+(?:syrup|nectar)|ginger\s+(?:beer|ale)|root\s+beer|birch\s+beer|maraschino\s+cherr(?:y|ies)|non[- ]?alcoholic|alcohol[- ]?free|zero[- ]?proof|virgin|apple\s+cider\s+vinegar|wine\s+vinegar|rice\s+vinegar)\b|龙舌兰糖浆|龙舌兰蜜|姜汁啤酒|姜啤|根啤|无酒精|零酒精|果醋|酒醋/i;

const STOCKABLE_SPIRIT_MATCHERS: ReadonlyArray<{ spirit: StockableSpirit; pattern: RegExp }> = [
  { spirit: "gin", pattern: /\bgin\b|金酒|琴酒/i },
  { spirit: "vodka", pattern: /\bvodka\b|伏特加/i },
  { spirit: "rum", pattern: /\brum\b|朗姆酒?/i },
  { spirit: "whiskey", pattern: /\b(whiskey|whisky|bourbon|rye\s+whiskey|rye\s+whisky|\brye\b|scotch)\b|威士忌|波本|黑麦威士忌/i },
  { spirit: "tequila", pattern: /\b(tequila|mezcal)\b|龙舌兰(?!糖浆|蜜)|梅斯卡尔/i },
  { spirit: "brandy", pattern: /\b(brandy|cognac|armagnac|pisco|calvados)\b|白兰地|干邑|雅文邑/i },
  {
    spirit: "sparkling",
    pattern: /\b(champagne|prosecco|cava|sparkling\s+wine|cremant|crémant)\b|香槟|起泡酒|普罗塞克/i,
  },
];

const LIQUEUR_OR_BITTERS_RE =
  /\b(liqueur|bitters|angostura|peychaud|vermouth|campari|aperol|cointreau|triple\s+sec|chartreuse|amaro|kahlua|kahlúa|baileys|cynar|maraschino|st-germain|absinthe|schnapps|curacao|curaçao|amaretto|frangelico|drambuie|benedictine|bénédictine|fernet|grand\s+marnier|midori|galliano|sambuca|chambord|lillet|suze|pimms|pimm's)\b|利口酒|力娇酒|苦精|味美思|金巴利|阿佩罗|君度|橙皮酒|苦艾酒|杏仁酒|咖啡酒|柑曼怡|利莱|酒渍|酒浸|酒酿/i;

const OTHER_WINE_OR_BEER_RE =
  /\b(beer|lager|ale|stout|ipa|pilsner|porter|wheat\s+beer|hard\s+cider|cider|red\s+wine|white\s+wine|ros[eé]\s+wine|wine|sake|sherry|port\s+wine|\bport\b|soju|baijiu|shochu|mead|fermented\s+plum\s+wine|umeshu)\b|啤酒|精酿|拉格|黑啤|艾尔|世涛|红酒|葡萄酒|起泡酒|清酒|梅酒|雪莉酒?|波特酒|烧酒|白酒|黄酒|米酒/i;

const PANTRY_STAPLES_RE =
  /\b(ice|water|soda|club\s+soda|sparkling\s+water|tonic|ginger\s+beer|ginger\s+ale|cola|lemon|lime|orange|grapefruit|mint|sugar|syrup|simple\s+syrup|agave|honey|salt|pepper|egg\s+white|milk|cream|coffee|espresso|tea|cinnamon|cucumber|berry|berries|peach|pineapple|cranberry|tomato|apple|basil|rosemary|thyme)\b|冰|水|苏打|汤力|姜汁|可乐|柠檬|青柠|橙|柚|薄荷|糖|糖浆|蜂蜜|盐|胡椒|蛋清|牛奶|奶油|咖啡|茶|肉桂|黄瓜|浆果|桃|菠萝|蔓越莓|番茄|苹果|罗勒|迷迭香|百里香/i;

/**
 * Single-source ingredient classifier used by zero-proof validation, Home Pantry
 * readiness, catalog unlock intelligence, and computable RecipeV2 normalization.
 */
export function classifyIngredientName(rawName: string): ClassifiedIngredient {
  const raw = rawName.trim();
  if (!raw) {
    return { raw: "", category: "staple", stockableSpirit: null, alcoholStatus: "free" };
  }

  // Check explicit non-alcoholic exceptions before spirit/beer patterns (e.g. agave syrup, ginger beer)
  if (EXPLICIT_FREE_RE.test(raw)) {
    const isStaple = PANTRY_STAPLES_RE.test(raw);
    return {
      raw,
      category: isStaple ? "staple" : "modifier",
      stockableSpirit: null,
      alcoholStatus: "free",
    };
  }

  const spiritMatch = STOCKABLE_SPIRIT_MATCHERS.find((m) => m.pattern.test(raw));
  if (spiritMatch) {
    return {
      raw,
      category: "base_spirit",
      stockableSpirit: spiritMatch.spirit,
      alcoholStatus: "contains",
    };
  }

  if (LIQUEUR_OR_BITTERS_RE.test(raw)) {
    return {
      raw,
      category: "liqueur_or_bitters",
      stockableSpirit: null,
      alcoholStatus: "contains",
    };
  }

  if (OTHER_WINE_OR_BEER_RE.test(raw)) {
    return {
      raw,
      category: "wine_or_beer",
      stockableSpirit: null,
      alcoholStatus: "contains",
    };
  }

  if (PANTRY_STAPLES_RE.test(raw)) {
    return {
      raw,
      category: "staple",
      stockableSpirit: null,
      alcoholStatus: "free",
    };
  }

  return {
    raw,
    category: "modifier",
    stockableSpirit: null,
    alcoholStatus: "unknown",
  };
}

const EVERY_FREE = new RegExp(EXPLICIT_FREE_RE.source, "gi");
/** Vessels named after what they usually hold, and drinks a step says to leave out. */
const NOT_POURED_RE =
  /(?:香槟|葡萄酒|红酒|白酒|啤酒|雪莉酒?|威士忌|白兰地|干邑)(?:酒)?杯|\b(?:champagne|wine|beer|sherry|whiske?y|brandy|cognac|port|sake)[\s-]+(?:glass|flute|coupe|goblet|tumbler|bottle|opener)(?:e?s)?\b|\b(?:no|without(?: any)?|instead of)\s+(?:the\s+)?\w+|(?:不加|不含|不用|无需|代替|替代)(?:任何)?[\u4e00-\u9fff]{2,4}/gi;

/** Whether a line of prose puts alcohol in the drink. */
export function mentionsAlcohol(text: string): boolean {
  const poured = text.replace(NOT_POURED_RE, " ").replace(EVERY_FREE, " ");
  return (
    STOCKABLE_SPIRIT_MATCHERS.some(({ pattern }) => pattern.test(poured)) ||
    LIQUEUR_OR_BITTERS_RE.test(poured) ||
    OTHER_WINE_OR_BEER_RE.test(poured)
  );
}

export type IngredientBearingDrink = {
  baseSpirit: BaseSpirit | string;
  ingredients?: readonly (string | { name: string | { cn: string; en: string } })[];
  recipe?: Pick<Recipe, "ingredients">;
};

/**
 * Normalize ingredient names from any drink shape used across the app:
 * - `SearchDrink` (`ingredients: string[]`)
 * - `DrinkSummary` (`ingredients: { name: string }[]`)
 * - `DrinkRow` (`recipe.ingredients: { name: { cn, en } }[]`)
 */
export function extractIngredientNames(drink: IngredientBearingDrink): string[] {
  const names: string[] = [];
  if (Array.isArray(drink.ingredients)) {
    for (const item of drink.ingredients) {
      if (typeof item === "string") {
        if (item.trim()) names.push(item.trim());
      } else if (item && typeof item.name === "string") {
        if (item.name.trim()) names.push(item.name.trim());
      } else if (item && item.name && typeof item.name === "object") {
        if (item.name.en?.trim()) names.push(item.name.en.trim());
        else if (item.name.cn?.trim()) names.push(item.name.cn.trim());
      }
    }
  } else if (drink.recipe?.ingredients) {
    for (const item of drink.recipe.ingredients) {
      if (item.name.en?.trim()) names.push(item.name.en.trim());
      else if (item.name.cn?.trim()) names.push(item.name.cn.trim());
    }
  }
  return names;
}

/**
 * Return every stockable spirit required to build a drink (base spirit + any secondary spirit
 * detected in its ingredient list, e.g. Champagne in a French 75 or Rum + Gin).
 */
export function requiredStockableSpirits(drink: IngredientBearingDrink): Set<StockableSpirit> {
  const needed = new Set<StockableSpirit>();
  if (drink.baseSpirit === "none") return needed;
  if ((STOCKABLE_SPIRITS as readonly string[]).includes(drink.baseSpirit)) {
    needed.add(drink.baseSpirit as StockableSpirit);
  }
  for (const name of extractIngredientNames(drink)) {
    const info = classifyIngredientName(name);
    if (info.stockableSpirit) {
      needed.add(info.stockableSpirit);
    }
  }
  return needed;
}

/**
 * Lift a stored bilingual Recipe into a computable RecipeV2 view with parsed quantities,
 * single-source ingredient categories, alcohol status, and required stockable bottles.
 */
export function toComputableRecipe(recipe: Recipe): ComputableRecipe {
  const required = new Set<StockableSpirit>();
  if ((STOCKABLE_SPIRITS as readonly string[]).includes(recipe.baseSpirit)) {
    required.add(recipe.baseSpirit as StockableSpirit);
  }

  let containsAlcohol = recipe.alcoholLevel !== "none" || recipe.baseSpirit !== "none";
  const ingredients: ComputableIngredient[] = recipe.ingredients.map((item, index) => {
    const enInfo = classifyIngredientName(item.name.en);
    const cnInfo = classifyIngredientName(item.name.cn);
    const stockableSpirit = enInfo.stockableSpirit ?? cnInfo.stockableSpirit;
    if (stockableSpirit) required.add(stockableSpirit);

    const alcoholStatus: AlcoholStatus =
      enInfo.alcoholStatus === "contains" || cnInfo.alcoholStatus === "contains"
        ? "contains"
        : enInfo.alcoholStatus === "free" && cnInfo.alcoholStatus === "free"
          ? "free"
          : enInfo.alcoholStatus === "free" || cnInfo.alcoholStatus === "free"
            ? "free"
            : "unknown";
    if (alcoholStatus === "contains") containsAlcohol = true;

    const category =
      enInfo.category !== "modifier"
        ? enInfo.category
        : cnInfo.category;

    return {
      index,
      name: item.name,
      quantity: parseNumericAmount(item.amount.en) ?? parseNumericAmount(item.amount.cn),
      unit: item.unit?.en ?? item.unit?.cn ?? null,
      category,
      stockableSpirit,
      alcoholStatus,
      substitute: item.substitute,
    };
  });

  return {
    baseSpirit: recipe.baseSpirit,
    alcoholLevel: recipe.alcoholLevel,
    ingredients,
    requiredSpirits: Array.from(required),
    containsAlcohol,
  };
}
