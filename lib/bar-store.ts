"use client";

import { useSyncExternalStore } from "react";
import { STOCKABLE_SPIRITS, type AlcoholLevel, type BaseSpirit, type Mood, type StockableSpirit } from "@/lib/domain/vocabulary";

const FAVORITES_KEY = "moodshaker:favorites";
const PANTRY_KEY = "moodshaker:pantry";
const LOG_KEY = "moodshaker:tasting-log";
const BAR_EVENT = "moodshaker:bar-change";
export const OPEN_BAR_EVENT = "moodshaker:open-bar";
const MAX_FAVORITES = 60;

export type BarTab = "favorites" | "poured" | "pantry";

export interface FavoriteDrink {
  slug: string;
  name: string;
  altName?: string;
  mood: Mood | null;
  baseSpirit: BaseSpirit;
  alcoholLevel: AlcoholLevel;
  imageUrl: string | null;
  savedAt: string;
}

export interface TastingEntry {
  madeCount: number;
  lastMadeAt?: string;
  note?: string;
  rating?: number;
}

export type TastingLog = Record<string, TastingEntry>;

const VALID_SPIRITS = new Set<string>(STOCKABLE_SPIRITS);

const EMPTY_FAVS: FavoriteDrink[] = [];
const EMPTY_PANTRY: StockableSpirit[] = [];
const EMPTY_LOG: TastingLog = {};

let cachedFavRaw: string | null = null;
let cachedFavList: FavoriteDrink[] = EMPTY_FAVS;

let cachedPantryRaw: string | null = null;
let cachedPantryList: StockableSpirit[] = EMPTY_PANTRY;

let cachedLogRaw: string | null = null;
let cachedLogMap: TastingLog = EMPTY_LOG;

function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === FAVORITES_KEY || event.key === PANTRY_KEY || event.key === LOG_KEY) {
      callback();
    }
  };
  window.addEventListener(BAR_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(BAR_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

function readFavoritesSnapshot(): FavoriteDrink[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (raw === cachedFavRaw) return cachedFavList;
    cachedFavRaw = raw;
    if (!raw) {
      cachedFavList = EMPTY_FAVS;
      return cachedFavList;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedFavList = EMPTY_FAVS;
      return cachedFavList;
    }
    cachedFavList = parsed
      .filter((item): item is FavoriteDrink => Boolean(item && typeof item.slug === "string" && typeof item.name === "string"))
      .slice(0, MAX_FAVORITES);
    return cachedFavList;
  } catch {
    return EMPTY_FAVS;
  }
}

function readPantrySnapshot(): StockableSpirit[] {
  try {
    const raw = localStorage.getItem(PANTRY_KEY);
    if (raw === cachedPantryRaw) return cachedPantryList;
    cachedPantryRaw = raw;
    if (!raw) {
      cachedPantryList = EMPTY_PANTRY;
      return cachedPantryList;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedPantryList = EMPTY_PANTRY;
      return cachedPantryList;
    }
    cachedPantryList = parsed.filter(
      (item): item is StockableSpirit => typeof item === "string" && VALID_SPIRITS.has(item),
    );
    return cachedPantryList;
  } catch {
    return EMPTY_PANTRY;
  }
}

function readTastingLogSnapshot(): TastingLog {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (raw === cachedLogRaw) return cachedLogMap;
    cachedLogRaw = raw;
    if (!raw) {
      cachedLogMap = EMPTY_LOG;
      return cachedLogMap;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      cachedLogMap = EMPTY_LOG;
      return cachedLogMap;
    }
    cachedLogMap = parsed as TastingLog;
    return cachedLogMap;
  } catch {
    return EMPTY_LOG;
  }
}

function emitChange() {
  window.dispatchEvent(new Event(BAR_EVENT));
}

export function openMyBarDrawer(tab?: BarTab): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<BarTab | undefined>(OPEN_BAR_EVENT, { detail: tab }));
}

export function useFavorites(): FavoriteDrink[] {
  return useSyncExternalStore(subscribe, readFavoritesSnapshot, () => EMPTY_FAVS);
}

export function usePantry(): StockableSpirit[] {
  return useSyncExternalStore(subscribe, readPantrySnapshot, () => EMPTY_PANTRY);
}

export function useTastingLog(): TastingLog {
  return useSyncExternalStore(subscribe, readTastingLogSnapshot, () => EMPTY_LOG);
}

export function toggleFavorite(drink: Omit<FavoriteDrink, "savedAt">): boolean {
  const current = readFavoritesSnapshot();
  const exists = current.some((item) => item.slug === drink.slug);
  const next = exists
    ? current.filter((item) => item.slug !== drink.slug)
    : [{ ...drink, savedAt: new Date().toISOString() }, ...current].slice(0, MAX_FAVORITES);
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(FAVORITES_KEY, raw);
    cachedFavRaw = raw;
    cachedFavList = next;
    emitChange();
  } catch {
    // Storage may be full or blocked.
  }
  return !exists;
}

export function removeFavorite(slug: string): void {
  const current = readFavoritesSnapshot();
  const next = current.filter((item) => item.slug !== slug);
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(FAVORITES_KEY, raw);
    cachedFavRaw = raw;
    cachedFavList = next;
    emitChange();
  } catch {
    // Safe to ignore.
  }
}

export function togglePantrySpirit(spirit: StockableSpirit): void {
  const current = readPantrySnapshot();
  const next = current.includes(spirit)
    ? current.filter((item) => item !== spirit)
    : [...current, spirit];
  setPantrySpirits(next);
}

export function setPantrySpirits(spirits: readonly StockableSpirit[]): void {
  const next = Array.from(new Set(spirits.filter((item) => VALID_SPIRITS.has(item))));
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(PANTRY_KEY, raw);
    cachedPantryRaw = raw;
    cachedPantryList = next;
    emitChange();
  } catch {
    // Safe to ignore.
  }
}

export function clearPantry(): void {
  try {
    localStorage.removeItem(PANTRY_KEY);
    cachedPantryRaw = null;
    cachedPantryList = EMPTY_PANTRY;
    emitChange();
  } catch {
    // Safe to ignore.
  }
}

export function recordDrinkMade(key: string): number {
  const current = readTastingLogSnapshot();
  const prev = current[key];
  const nextCount = (prev?.madeCount ?? 0) + 1;
  const next: TastingLog = {
    ...current,
    [key]: {
      ...prev,
      madeCount: nextCount,
      lastMadeAt: new Date().toISOString(),
    },
  };
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(LOG_KEY, raw);
    cachedLogRaw = raw;
    cachedLogMap = next;
    emitChange();
  } catch {
    // Safe to ignore.
  }
  return nextCount;
}

export function saveTastingNote(key: string, note: string): void {
  const current = readTastingLogSnapshot();
  const prev = current[key] ?? { madeCount: 0 };
  const trimmed = note.trim();
  const next: TastingLog = { ...current };
  if (!trimmed && prev.madeCount === 0 && !prev.rating) {
    delete next[key];
  } else {
    next[key] = { ...prev, note: trimmed || undefined };
  }
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(LOG_KEY, raw);
    cachedLogRaw = raw;
    cachedLogMap = next;
    emitChange();
  } catch {
    // Safe to ignore.
  }
}

export function saveTastingRating(key: string, rating: number | undefined): void {
  const current = readTastingLogSnapshot();
  const prev = current[key] ?? { madeCount: 0 };
  const normalized = rating && rating >= 1 && rating <= 5 ? Math.round(rating) : undefined;
  const next: TastingLog = { ...current };
  if (!normalized && prev.madeCount === 0 && !prev.note) {
    delete next[key];
  } else {
    next[key] = { ...prev, rating: normalized };
  }
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(LOG_KEY, raw);
    cachedLogRaw = raw;
    cachedLogMap = next;
    emitChange();
  } catch {
    // Safe to ignore.
  }
}

/** Snapshot readers for v2 full-bar backup export/import. */
export function getBarBackupPayload(): {
  favorites: FavoriteDrink[];
  pantry: StockableSpirit[];
  tastingLog: TastingLog;
} {
  return {
    favorites: readFavoritesSnapshot(),
    pantry: readPantrySnapshot(),
    tastingLog: readTastingLogSnapshot(),
  };
}

export function mergeBarBackupPayload(incoming: {
  favorites?: FavoriteDrink[];
  pantry?: StockableSpirit[];
  tastingLog?: TastingLog;
}): number {
  let addedCount = 0;

  if (incoming.favorites && incoming.favorites.length > 0) {
    const current = readFavoritesSnapshot();
    const seen = new Set(current.map((d) => d.slug));
    const fresh = incoming.favorites.filter((d) => !seen.has(d.slug));
    if (fresh.length > 0) {
      const next = [...current, ...fresh].slice(0, MAX_FAVORITES);
      try {
        const raw = JSON.stringify(next);
        localStorage.setItem(FAVORITES_KEY, raw);
        cachedFavRaw = raw;
        cachedFavList = next;
        addedCount += Math.max(0, next.length - current.length);
      } catch {
        // Safe to ignore.
      }
    }
  }

  if (incoming.pantry && incoming.pantry.length > 0) {
    const current = readPantrySnapshot();
    const merged = Array.from(new Set([...current, ...incoming.pantry.filter((s) => VALID_SPIRITS.has(s))]));
    if (merged.length !== current.length) {
      try {
        const raw = JSON.stringify(merged);
        localStorage.setItem(PANTRY_KEY, raw);
        cachedPantryRaw = raw;
        cachedPantryList = merged;
        addedCount += merged.length - current.length;
      } catch {
        // Safe to ignore.
      }
    }
  }

  if (incoming.tastingLog && Object.keys(incoming.tastingLog).length > 0) {
    const current = readTastingLogSnapshot();
    const next: TastingLog = { ...current };
    let logAdded = 0;
    for (const [key, entry] of Object.entries(incoming.tastingLog)) {
      if (!next[key]) {
        next[key] = entry;
        logAdded += 1;
      }
    }
    if (logAdded > 0) {
      try {
        const raw = JSON.stringify(next);
        localStorage.setItem(LOG_KEY, raw);
        cachedLogRaw = raw;
        cachedLogMap = next;
        addedCount += logAdded;
      } catch {
        // Safe to ignore.
      }
    }
  }

  if (addedCount > 0) emitChange();
  return addedCount;
}

/** Whether a cocktail can be made with the user's stocked spirits (mocktails always qualify). */
export function canMakeWithPantry(baseSpirit: BaseSpirit, pantry: readonly StockableSpirit[]): boolean {
  if (pantry.length === 0) return false;
  if (baseSpirit === "none") return true;
  return (pantry as readonly string[]).includes(baseSpirit);
}

const PANTRY_STAPLES_RE =
  /\b(ice|water|soda|club soda|sparkling water|tonic|ginger beer|ginger ale|cola|lemon|lime|orange|grapefruit|mint|sugar|syrup|simple syrup|honey|salt|egg white|milk|cream|coffee|espresso|tea)\b|冰|水|苏打|汤力|姜汁|可乐|柠檬|青柠|橙|柚|薄荷|糖|蜂蜜|盐|蛋清|牛奶|奶油|咖啡|茶/i;

const LIQUEUR_OR_BITTERS_RE =
  /\b(liqueur|bitters|vermouth|campari|aperol|cointreau|triple sec|chartreuse|amaro|kahlua|baileys|cynar|maraschino|st-germain|absinthe|schnapps|curacao|curaçao|amaretto|frangelico|drambuie|benedictine|fernet)\b|利口酒|力娇酒|苦精|味美思|金巴利|阿佩罗|君度|苦艾酒|杏仁酒/i;

const SPIRIT_MATCHERS: ReadonlyArray<{ spirit: StockableSpirit; pattern: RegExp }> = [
  { spirit: "gin", pattern: /\bgin\b|金酒|琴酒/i },
  { spirit: "vodka", pattern: /\bvodka\b|伏特加/i },
  { spirit: "rum", pattern: /\brum\b|朗姆/i },
  { spirit: "whiskey", pattern: /\b(whiskey|whisky|bourbon|rye|scotch)\b|威士忌|波本|黑麦/i },
  { spirit: "tequila", pattern: /\b(tequila|mezcal)\b|龙舌兰|梅斯卡尔/i },
  { spirit: "brandy", pattern: /\b(brandy|cognac|armagnac|pisco)\b|白兰地|干邑/i },
  {
    spirit: "sparkling",
    pattern: /\b(champagne|prosecco|cava|sparkling wine|wine|sake|sherry|port)\b|香槟|起泡酒|普罗塞克|清酒|雪莉|波特/i,
  },
];

export interface RecipePantryAssessment {
  status: "ready" | "almost" | "missing";
  hasBaseSpirit: boolean;
  missingSpirits: StockableSpirit[];
  specialtyModifiers: string[];
}

/**
 * Ingredient-aware pantry assessment: checks stockable spirits and liqueurs/bitters
 * BEFORE pantry staples so infused spirits (e.g. "Earl Grey Gin"), "Sparkling Wine",
 * "Coffee Liqueur", or "Orange Bitters" are never misclassified as common staples.
 */
export function assessRecipePantry(
  baseSpirit: BaseSpirit,
  ingredientNames: readonly string[],
  pantry: readonly StockableSpirit[],
): RecipePantryAssessment {
  const owned = new Set<string>(pantry);
  const hasBaseSpirit = baseSpirit === "none" ? true : owned.has(baseSpirit);
  const missingSpirits = new Set<StockableSpirit>();
  if (baseSpirit !== "none" && baseSpirit !== "other" && !owned.has(baseSpirit)) {
    missingSpirits.add(baseSpirit as StockableSpirit);
  }

  const specialtyModifiers: string[] = [];
  for (const rawName of ingredientNames) {
    const name = rawName.trim();
    if (!name) continue;
    const matched = SPIRIT_MATCHERS.find((m) => m.pattern.test(name));
    if (matched) {
      if (!owned.has(matched.spirit)) missingSpirits.add(matched.spirit);
      continue;
    }
    if (LIQUEUR_OR_BITTERS_RE.test(name)) {
      specialtyModifiers.push(name);
      continue;
    }
    if (PANTRY_STAPLES_RE.test(name)) continue;
    specialtyModifiers.push(name);
  }

  const missingList = Array.from(missingSpirits);
  const status: RecipePantryAssessment["status"] =
    missingList.length === 0 && specialtyModifiers.length === 0
      ? "ready"
      : (missingList.length === 0 && specialtyModifiers.length <= 2) ||
          (missingList.length === 1 && specialtyModifiers.length === 0)
        ? "almost"
        : "missing";

  return {
    status,
    hasBaseSpirit,
    missingSpirits: missingList,
    specialtyModifiers,
  };
}
