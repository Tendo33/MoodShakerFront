import { isMood, type Mood } from "@/lib/domain/vocabulary";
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

export const MAX_SAVED = 30;
/** More than a browser can hold, so a hostile file cannot make the page do unbounded work. */
const MAX_BACKUP_DRINKS = 200;
const BACKUP_KIND = "moodshaker-backup";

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

export function buildBackup(drinks: SavedDrink[], now = new Date()): string {
  return JSON.stringify({ kind: BACKUP_KIND, version: 1, exportedAt: now.toISOString(), drinks }, null, 2);
}

/** The drinks in a backup file; null when the text is not a MoodShaker backup at all. */
export function readBackup(text: string, now = new Date()): SavedDrink[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const body = parsed as { kind?: unknown; drinks?: unknown } | null;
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
  return drinks;
}

/** Newest first, capped. A drink already here keeps its own token; `added` counts what actually got in. */
export function mergeSaved(existing: SavedDrink[], incoming: SavedDrink[]) {
  const have = new Set(existing.map((drink) => drink.id));
  const fresh = incoming.filter((drink) => !have.has(drink.id));
  const time = (drink: SavedDrink) => Date.parse(drink.createdAt) || 0;
  const merged = [...existing, ...fresh].sort((a, b) => time(b) - time(a)).slice(0, MAX_SAVED);
  return { merged, added: fresh.filter((drink) => merged.includes(drink)).length };
}
