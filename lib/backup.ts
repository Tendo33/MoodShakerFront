import {
  isAlcoholLevel,
  isBaseSpirit,
  isMood,
  STOCKABLE_SPIRITS,
  type AlcoholLevel,
  type BaseSpirit,
  type Mood,
  type StockableSpirit,
} from "@/lib/domain/vocabulary";
import type { LocalizedText } from "@/lib/i18n";

/**
 * Drinks this browser poured, and the file that carries them to another browser.
 * The edit token is the only key to a private drink, so a backup file is a set of
 * keys: it is built and read in the browser and never sent to the server.
 */
export interface SavedDrink {
  id: string;
  editToken: string;
  name: LocalizedText;
  createdAt: string;
  /** Lets the drink's page open on its colour before the recipe has been fetched. */
  mood?: Mood | null;
}

export interface BackupFavorite {
  slug: string;
  name: string;
  altName?: string;
  mood: Mood | null;
  baseSpirit: BaseSpirit;
  alcoholLevel: AlcoholLevel;
  imageUrl: string | null;
  savedAt: string;
}

export interface BackupTastingEntry {
  madeCount: number;
  lastMadeAt?: string;
  note?: string;
  rating?: number;
}

export interface BarBackupSection {
  favorites: BackupFavorite[];
  pantry: StockableSpirit[];
  tastingLog: Record<string, BackupTastingEntry>;
}

export const MAX_SAVED = 30;
/** More than a browser can hold, so a hostile file cannot make the page do unbounded work. */
const MAX_BACKUP_DRINKS = 200;
const MAX_BACKUP_FAVORITES = 60;
const MAX_BACKUP_LOG_ENTRIES = 200;
const BACKUP_KIND = "moodshaker-backup";
const STOCKABLE_SET = new Set<string>(STOCKABLE_SPIRITS);

const isText = (value: unknown): value is string => typeof value === "string" && value.length > 0;

export function parseSaved(raw: string | null): SavedDrink[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((item): item is SavedDrink => typeof item?.id === "string" && typeof item?.editToken === "string")
      : [];
  } catch {
    return [];
  }
}

/** One entry of a file, reduced to what the app stores, or null when it cannot be used. */
function normalize(item: unknown, stamp: string): SavedDrink | null {
  if (typeof item !== "object" || item === null) return null;
  const { id, editToken, name, createdAt, mood } = item as Record<string, unknown>;
  // The same limits the API applies to an id and a token.
  if (!isText(id) || id.length > 64 || !isText(editToken) || editToken.length > 256) return null;

  const names = (name ?? {}) as Partial<Record<keyof LocalizedText, unknown>>;
  return {
    id,
    editToken,
    name: {
      cn: isText(names.cn) ? names.cn.slice(0, 120) : id,
      en: isText(names.en) ? names.en.slice(0, 120) : id,
    },
    createdAt: typeof createdAt === "string" && !Number.isNaN(Date.parse(createdAt)) ? createdAt : stamp,
    mood: isMood(mood) ? mood : null,
  };
}

function normalizeBarSection(raw: unknown, stamp: string): BarBackupSection | undefined {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;

  const favorites: BackupFavorite[] = [];
  if (Array.isArray(obj.favorites)) {
    const seen = new Set<string>();
    for (const item of obj.favorites.slice(0, MAX_BACKUP_FAVORITES)) {
      if (typeof item !== "object" || item === null) continue;
      const f = item as Record<string, unknown>;
      if (!isText(f.slug) || f.slug.length > 120 || !isText(f.name) || seen.has(f.slug)) continue;
      seen.add(f.slug);
      favorites.push({
        slug: f.slug,
        name: f.name.slice(0, 120),
        altName: isText(f.altName) ? f.altName.slice(0, 120) : undefined,
        mood: isMood(f.mood) ? f.mood : null,
        baseSpirit: isBaseSpirit(f.baseSpirit) ? f.baseSpirit : "other",
        alcoholLevel: isAlcoholLevel(f.alcoholLevel) ? f.alcoholLevel : "medium",
        imageUrl: typeof f.imageUrl === "string" && f.imageUrl.length <= 512 ? f.imageUrl : null,
        savedAt: typeof f.savedAt === "string" && !Number.isNaN(Date.parse(f.savedAt)) ? f.savedAt : stamp,
      });
    }
  }

  const pantry: StockableSpirit[] = Array.isArray(obj.pantry)
    ? Array.from(
        new Set(
          obj.pantry.filter(
            (s): s is StockableSpirit => typeof s === "string" && STOCKABLE_SET.has(s),
          ),
        ),
      )
    : [];

  const tastingLog: Record<string, BackupTastingEntry> = {};
  if (typeof obj.tastingLog === "object" && obj.tastingLog !== null && !Array.isArray(obj.tastingLog)) {
    const entries = Object.entries(obj.tastingLog as Record<string, unknown>).slice(0, MAX_BACKUP_LOG_ENTRIES);
    for (const [key, value] of entries) {
      if (!isText(key) || key.length > 120 || typeof value !== "object" || value === null) continue;
      const e = value as Record<string, unknown>;
      const madeCount =
        typeof e.madeCount === "number" && Number.isFinite(e.madeCount) && e.madeCount >= 0
          ? Math.min(999, Math.floor(e.madeCount))
          : 0;
      const note = typeof e.note === "string" && e.note.trim() ? e.note.trim().slice(0, 240) : undefined;
      const rating =
        typeof e.rating === "number" && Number.isFinite(e.rating) && e.rating >= 1 && e.rating <= 5
          ? Math.round(e.rating)
          : undefined;
      const lastMadeAt =
        typeof e.lastMadeAt === "string" && !Number.isNaN(Date.parse(e.lastMadeAt))
          ? e.lastMadeAt
          : undefined;
      if (madeCount > 0 || note || rating) {
        tastingLog[key] = { madeCount, ...(lastMadeAt ? { lastMadeAt } : {}), ...(note ? { note } : {}), ...(rating ? { rating } : {}) };
      }
    }
  }

  if (favorites.length === 0 && pantry.length === 0 && Object.keys(tastingLog).length === 0) {
    return undefined;
  }
  return { favorites, pantry, tastingLog };
}

export function buildBackup(
  drinks: SavedDrink[],
  now = new Date(),
  bar?: BarBackupSection,
): string {
  const hasBar =
    bar && (bar.favorites.length > 0 || bar.pantry.length > 0 || Object.keys(bar.tastingLog).length > 0);
  return JSON.stringify(
    {
      kind: BACKUP_KIND,
      version: hasBar ? 2 : 1,
      exportedAt: now.toISOString(),
      drinks,
      ...(hasBar ? { bar } : {}),
    },
    null,
    2,
  );
}

/** Reads both v1 (drinks only) and v2 (drinks + favorites/pantry/tastingLog) backup files. */
export function readFullBackup(
  text: string,
  now = new Date(),
): { drinks: SavedDrink[]; bar?: BarBackupSection } | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const body = parsed as { kind?: unknown; drinks?: unknown; bar?: unknown } | null;
  if (body?.kind !== BACKUP_KIND || !Array.isArray(body.drinks)) return null;

  const stamp = now.toISOString();
  const seen = new Set<string>();
  const drinks: SavedDrink[] = [];
  for (const item of body.drinks.slice(0, MAX_BACKUP_DRINKS)) {
    const drink = normalize(item, stamp);
    if (drink && !seen.has(drink.id)) {
      seen.add(drink.id);
      drinks.push(drink);
    }
  }
  const bar = normalizeBarSection(body.bar, stamp);
  return bar ? { drinks, bar } : { drinks };
}

/** The drinks in a backup file; null when the text is not a MoodShaker backup at all. */
export function readBackup(text: string, now = new Date()): SavedDrink[] | null {
  return readFullBackup(text, now)?.drinks ?? null;
}

/** Newest first, capped. A drink already here keeps its own token; `added` counts what actually got in. */
export function mergeSaved(existing: SavedDrink[], incoming: SavedDrink[]) {
  const have = new Set(existing.map((drink) => drink.id));
  const fresh = incoming.filter((drink) => !have.has(drink.id));
  const time = (drink: SavedDrink) => Date.parse(drink.createdAt) || 0;
  const merged = [...existing, ...fresh].sort((a, b) => time(b) - time(a)).slice(0, MAX_SAVED);
  return { merged, added: fresh.filter((drink) => merged.includes(drink)).length };
}
