"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  buildBackup,
  MAX_SAVED,
  mergeSaved,
  parseSaved,
  readFullBackup,
  type SavedDrink,
} from "@/lib/backup";
import { getBarBackupPayload, mergeBarBackupPayload } from "@/lib/bar-store";
import type { DrinkView } from "@/lib/db/drinks";
import { orderSchema, type Order } from "@/lib/domain/order";

/**
 * In-memory cross-route handoff cache for newly poured drinks.
 * Eliminates the duplicate POST /api/drinks/[id] round-trip right after pouring,
 * lets Questionnaire pre-trigger image generation immediately, and keeps private
 * drinks openable during the current session even when localStorage is blocked.
 */
const pouredHandoff = new Map<string, { drink: DrinkView; editToken: string; stashedAt: number }>();
const sessionEditTokens = new Map<string, string>();
const inflightImageRequests = new Map<
  string,
  Promise<{ ok: true; data: DrinkView } | { ok: false; code: string; status: number }>
>();
const HANDOFF_TTL_MS = 10 * 60_000;

export function stashPouredDrink(drink: DrinkView, editToken: string): void {
  pouredHandoff.set(drink.id, { drink, editToken, stashedAt: Date.now() });
  sessionEditTokens.set(drink.id, editToken);
  // Keep memory bounded
  if (pouredHandoff.size > 16) {
    const oldest = pouredHandoff.keys().next().value;
    if (oldest) pouredHandoff.delete(oldest);
  }
}

export function peekPouredDrink(id: string): { drink: DrinkView; editToken: string } | null {
  const entry = pouredHandoff.get(id);
  if (!entry) return null;
  if (Date.now() - entry.stashedAt > HANDOFF_TTL_MS) {
    pouredHandoff.delete(id);
    return null;
  }
  return { drink: entry.drink, editToken: entry.editToken };
}

export function updateStashedDrink(drink: DrinkView): void {
  const entry = pouredHandoff.get(drink.id);
  if (entry) {
    entry.drink = drink;
    entry.stashedAt = Date.now();
  }
}

export function getSessionEditToken(id: string): string | null {
  return sessionEditTokens.get(id) ?? null;
}

/**
 * Singleflight image generation request shared between Questionnaire (pre-trigger)
 * and DrinkClient (detail view), preventing duplicate image API calls.
 */
export function ensureDrinkImageRequest(
  id: string,
  editToken: string,
  { forceNew = false }: { forceNew?: boolean } = {},
): Promise<{ ok: true; data: DrinkView } | { ok: false; code: string; status: number }> {
  const existing = !forceNew ? inflightImageRequests.get(id) : undefined;
  if (existing) return existing;

  const promise = callApi<DrinkView>(`/api/drinks/${id}/image`, { editToken })
    .then((result) => {
      if (result.ok) updateStashedDrink(result.data);
      return result;
    })
    .finally(() => {
      if (inflightImageRequests.get(id) === promise) {
        inflightImageRequests.delete(id);
      }
    });

  inflightImageRequests.set(id, promise);
  return promise;
}

export function hasInflightDrinkImage(id: string): boolean {
  return inflightImageRequests.has(id);
}

/**
 * Drinks this browser poured. The edit token is the only key to a private
 * drink, so it lives here and is sent in POST bodies, never in a URL.
 * The shape, the limits and the backup file format live in lib/backup.ts.
 */
const KEY = "moodshaker:drinks";
const CHANGE_EVENT = "moodshaker:drinks-changed";
const parse = parseSaved;

function readRaw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveDrink(drink: SavedDrink) {
  const rest = parse(readRaw()).filter((item) => item.id !== drink.id);
  try {
    localStorage.setItem(KEY, JSON.stringify([drink, ...rest].slice(0, MAX_SAVED)));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Storage full or disabled: the drink still opens now, it just won't be listed later.
  }
}

export function removeSavedDrink(id: string) {
  const next = parse(readRaw()).filter((item) => item.id !== id);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Safe to ignore.
  }
}

/** The backup file's text for what this browser holds, or null when it holds nothing. */
export function exportDrinks(): string | null {
  const drinks = parse(readRaw());
  const bar = getBarBackupPayload();
  const hasBar =
    bar.favorites.length > 0 || bar.pantry.length > 0 || Object.keys(bar.tastingLog).length > 0;
  if (drinks.length === 0 && !hasBar) return null;
  return buildBackup(drinks, new Date(), hasBar ? bar : undefined);
}

/**
 * Merges a backup file into this browser. Nothing leaves the browser: the file
 * is read here and the keys go straight into local storage.
 */
export function importDrinks(
  text: string,
): { ok: true; added: number; barAdded: number; total: number } | { ok: false; reason: "invalid" | "storage" } {
  const backup = readFullBackup(text);
  if (!backup) return { ok: false, reason: "invalid" };

  const { merged, added } = mergeSaved(parse(readRaw()), backup.drinks);
  try {
    localStorage.setItem(KEY, JSON.stringify(merged));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    return { ok: false, reason: "storage" };
  }
  const barAdded = backup.bar ? mergeBarBackupPayload(backup.bar) : 0;
  return { ok: true, added, barAdded, total: merged.length };
}

/** The last order this browser sent, so "shake another" can start from it. Answers only: it opens nothing. */
const LAST_ORDER_KEY = "moodshaker:last-order";
export type LastOrder = Omit<Order, "locale">;

export function saveLastOrder(order: LastOrder) {
  try {
    localStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
  } catch {
    // Without storage the next order simply starts blank.
  }
}

export function readLastOrderRaw(): string | null {
  try {
    return localStorage.getItem(LAST_ORDER_KEY);
  } catch {
    return null;
  }
}

export function parseLastOrder(raw: string | null): LastOrder | null {
  if (!raw) return null;
  try {
    const parsed = orderSchema.omit({ locale: true }).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/**
 * Drinks saved in this browser, or `null` until hydration has finished (the
 * server cannot know). The raw string is the snapshot, so React compares by value.
 */
export function useSavedDrinks(): SavedDrink[] | null {
  const raw = useSyncExternalStore(subscribe, readRaw, () => undefined);
  return useMemo(() => (raw === undefined ? null : parse(raw)), [raw]);
}

/** POSTs JSON to our API and unwraps `{ ok, data }` / `{ ok, error }`. */
export async function callApi<T>(
  url: string,
  body: unknown,
  method: "POST" | "DELETE" = "POST",
): Promise<{ ok: true; data: T } | { ok: false; code: string; status: number }> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => null)) as
      | { ok: true; data: T }
      | { ok: false; error: { code: string } }
      | null;
    if (payload?.ok) return { ok: true, data: payload.data };
    return { ok: false, code: payload?.error.code ?? "INTERNAL", status: response.status };
  } catch {
    return { ok: false, code: "NETWORK", status: 0 };
  }
}
