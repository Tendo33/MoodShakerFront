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
import { savedOrderSchema, type Order } from "@/lib/domain/order";
import type { RecipePartial } from "@/lib/domain/partial";

/**
 * In-memory cross-route handoff cache for newly poured drinks.
 * Eliminates the duplicate POST /api/drinks/[id] round-trip right after pouring and keeps private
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

/** Keeps an accepted pour's key for this tab, so its page opens even when localStorage is blocked. */
export function rememberEditToken(id: string, editToken: string): void {
  sessionEditTokens.set(id, editToken);
}

export function getSessionEditToken(id: string): string | null {
  return sessionEditTokens.get(id) ?? null;
}

/**
 * `first` is the automatic request: the server starts the first photograph as
 * soon as the pour is stored, so it joins that task, or returns the drink when
 * it already has a picture. `retake` always asks for a new one. `watch` only
 * waits for one in progress.
 */
export type ImageAsk = "first" | "retake" | "watch";
const IMAGE_ASK = { first: { ifMissing: true }, retake: {}, watch: { watch: true } } as const;
/** Between two questions about a photograph the server is still making. */
const IMAGE_POLL_MS = 3_000;

/** How long a photograph is waited for without one good answer about it: longer than a deploy takes. */
const IMAGE_PATIENCE_MS = 2 * 60_000;
/** Answers that say nothing about the photograph: a lost connection, a proxy whose app restarts, a database that is away. */
const NO_WORD = new Set(["NETWORK", "INTERNAL"]);

/** `had` is the picture the drink has now, to tell a retake that arrived from one that got lost. */
async function requestDrinkImage(id: string, editToken: string, ask: ImageAsk, had: string | null) {
  const url = `/api/drinks/${id}/image`;
  let result = await callApi<DrinkView>(url, { editToken, ...IMAGE_ASK[ask] });
  /** The server has said that it is on it. */
  let known = ask === "watch";
  let heard = Date.now();
  for (;;) {
    if (result.ok) {
      if (!result.data.photoPending) break;
      known = true;
      heard = Date.now();
    } else {
      // Too many questions is an answer to the first one only; after that it is about the asking.
      if (!NO_WORD.has(result.code) && !(known && result.code === "RATE_LIMITED")) return result;
      if (Date.now() - heard > IMAGE_PATIENCE_MS) return result;
      if (!known && navigator.onLine === false) return result;
    }
    await new Promise((resolve) => setTimeout(resolve, IMAGE_POLL_MS));
    result = await callApi<DrinkView>(url, { editToken, ...IMAGE_ASK.watch });
  }
  // Nothing is under way and nothing has changed: the request never arrived.
  if (!known && result.data.imageUrl === had) return { ok: false as const, code: "NETWORK", status: 0 };
  return result;
}

/** Singleflight image request for the drink page. */
export function ensureDrinkImageRequest(
  id: string,
  editToken: string,
  ask: ImageAsk,
  had: string | null,
): Promise<{ ok: true; data: DrinkView } | { ok: false; code: string; status: number }> {
  const existing = ask !== "retake" ? inflightImageRequests.get(id) : undefined;
  if (existing) return existing;

  const promise = requestDrinkImage(id, editToken, ask, had)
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
    const parsed = savedOrderSchema.safeParse(JSON.parse(raw));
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

export type StreamPourStage = "preparing" | "drafting" | "validating" | "repairing" | "saving";

/** The key to a pour the server has accepted. The drink will carry the same id and token. */
export interface AcceptedPour {
  id: string;
  editToken: string;
}

export type StreamPourResult =
  | { ok: true; data: { drink: DrinkView; editToken: string } }
  | {
      ok: false;
      code: string;
      status: number;
      /**
       * Set when the server accepted the pour before the stream ended without
       * an outcome (dropped connection, timeout, caller abort). The pour keeps
       * going on the server; open its page and it polls until the drink is in.
       */
      accepted?: AcceptedPour;
    };

/**
 * Just above the server's worst case: two chat calls at their 150 s timeout
 * plus the save. Past this the pour is handed to the drink page, which polls.
 */
const STREAM_TOTAL_TIMEOUT_MS = 330_000;
/** The server sends a heartbeat every 10 s; three missed beats mean the line is dead. */
const STREAM_IDLE_TIMEOUT_MS = 35_000;

/**
 * Streams a pour over content-negotiated `POST /api/drinks` (`Accept: text/event-stream, application/json`).
 * The first frame, `accepted`, carries the id and the edit token (reported via `onAccepted` so the
 * caller can save the key at once) and is answered with a read-back that claims the pour; later
 * frames report real server stages via `onStage`. Handles
 * JSON responses too (non-streaming proxies, test mocks), returns on terminal frames, and respects
 * caller abort signals and idle/total timeouts. None of those stop the pour on the server.
 */
export async function streamPourDrink(
  body: unknown,
  options?: {
    onAccepted?: (pour: AcceptedPour) => void;
    onStage?: (stage: StreamPourStage, attempt?: number) => void;
    /** A piece of the recipe as it is written. Provisional until the drink itself arrives. */
    onPartial?: (partial: RecipePartial) => void;
    signal?: AbortSignal;
  },
): Promise<StreamPourResult> {
  const controller = new AbortController();
  const onCallerAbort = () => controller.abort(options?.signal?.reason);
  if (options?.signal?.aborted) {
    return { ok: false, code: "ABORTED", status: 0 };
  }
  options?.signal?.addEventListener("abort", onCallerAbort, { once: true });

  const totalTimer = window.setTimeout(() => controller.abort(), STREAM_TOTAL_TIMEOUT_MS);
  let idleTimer: number | null = null;
  const resetIdle = () => {
    if (idleTimer !== null) window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => controller.abort(), STREAM_IDLE_TIMEOUT_MS);
  };
  let accepted: AcceptedPour | undefined;
  const ended = (code: string): StreamPourResult => ({
    ok: false,
    code: options?.signal?.aborted ? "ABORTED" : code,
    status: 0,
    ...(accepted ? { accepted } : {}),
  });

  try {
    resetIdle();
    const response = await fetch("/api/drinks", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream, application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok || !contentType.includes("text/event-stream") || !response.body) {
      const payload = (await response.json().catch(() => null)) as
        | { ok: true; data: { drink: DrinkView; editToken: string } }
        | { ok: false; error: { code: string } }
        | null;
      if (payload?.ok) return { ok: true, data: payload.data };
      return { ok: false, code: payload?.error?.code ?? "INTERNAL", status: response.status };
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalResult: StreamPourResult | null = null;

    const processFrame = (frame: string) => {
      let eventName = "message";
      const dataLines: string[] = [];
      for (const rawLine of frame.split("\n")) {
        const line = rawLine.replace(/\r$/, "");
        if (!line || line.startsWith(":")) continue;
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
      }
      if (dataLines.length === 0) return;
      try {
        const parsed = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;
        if (eventName === "accepted" && typeof parsed.id === "string" && typeof parsed.editToken === "string") {
          accepted = { id: parsed.id, editToken: parsed.editToken };
          // Read it back once: that claims the pour, so the server keeps making it even if
          // this connection drops. An unclaimed pour that loses its connection is cancelled.
          void callApi(`/api/drinks/${accepted.id}`, { editToken: accepted.editToken });
          options?.onAccepted?.(accepted);
        } else if (eventName === "stage" && typeof parsed.stage === "string") {
          options?.onStage?.(
            parsed.stage as StreamPourStage,
            typeof parsed.attempt === "number" ? parsed.attempt : undefined,
          );
        } else if (eventName === "partial" && typeof parsed.field === "string") {
          options?.onPartial?.(parsed as RecipePartial);
        } else if (eventName === "complete" && parsed.drink && (accepted || typeof parsed.editToken === "string")) {
          const editToken = accepted?.editToken ?? (parsed.editToken as string);
          finalResult = { ok: true, data: { drink: parsed.drink as DrinkView, editToken } };
        } else if (eventName === "error") {
          // A definite failure: the server gave up on this pour, so there is nothing to wait for.
          finalResult = { ok: false, code: typeof parsed.code === "string" ? parsed.code : "INTERNAL", status: 502 };
        }
      } catch {
        // Ignore malformed SSE frame
      }
    };

    try {
      for (;;) {
        resetIdle();
        const { value, done } = await reader.read();
        if (value) {
          buffer += decoder.decode(value, { stream: true });
          let sep = buffer.indexOf("\n\n");
          while (sep !== -1) {
            processFrame(buffer.slice(0, sep));
            buffer = buffer.slice(sep + 2);
            if (finalResult) {
              // Return immediately on terminal frame so a post-complete EOF/drop never loses a succeeded pour
              void reader.cancel().catch(() => undefined);
              return finalResult;
            }
            sep = buffer.indexOf("\n\n");
          }
        }
        if (done) {
          if (buffer.trim()) processFrame(buffer);
          break;
        }
      }
    } finally {
      if (!finalResult) void reader.cancel().catch(() => undefined);
    }

    return finalResult ?? ended("NETWORK");
  } catch {
    return ended("NETWORK");
  } finally {
    window.clearTimeout(totalTimer);
    if (idleTimer !== null) window.clearTimeout(idleTimer);
    options?.signal?.removeEventListener("abort", onCallerAbort);
  }
}
