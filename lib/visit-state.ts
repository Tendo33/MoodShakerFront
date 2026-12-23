"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

const CARRIED = "moodshaker:visit";
const kept = new Map<string, unknown>();
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  // Read once, so a reload still starts afresh.
  try {
    const carried = sessionStorage.getItem(CARRIED);
    sessionStorage.removeItem(CARRIED);
    if (carried) for (const [key, value] of readVisit(carried)) kept.set(key, value);
  } catch {
    // The visit starts over.
  }
}

/** A Set does not survive JSON by itself. */
export const writeVisit = (visit: Iterable<[string, unknown]>) =>
  JSON.stringify([...visit], (_, value: unknown) => (value instanceof Set ? { set: [...value] } : value));
export function readVisit(text: string): [string, unknown][] {
  return JSON.parse(text, (_, value) => (Array.isArray(value?.set) ? new Set(value.set) : value));
}

/** Switching the language loads the page anew, but it is the same visit: takes it across. */
export function carryVisit(): void {
  try {
    if (kept.size > 0) sessionStorage.setItem(CARRIED, writeVisit(kept));
  } catch {
    // The other language then starts over.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** State that outlives its page, but not the visit: looking at another drink and coming back finds it; a reload does not. */
export function useVisitState<T>(key: string, initial: T): [T, (next: T) => void] {
  const [first] = useState(initial);
  // The server and the first paint agree on `initial`; what was carried over follows at once.
  const value = useSyncExternalStore(subscribe, () => (kept.has(key) ? (kept.get(key) as T) : first), () => first);
  const set = useCallback(
    (next: T) => {
      kept.set(key, next);
      for (const listener of listeners) listener();
    },
    [key],
  );
  return [value, set];
}
