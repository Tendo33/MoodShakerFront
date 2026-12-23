"use client";

import { useCallback, useState } from "react";

const kept = new Map<string, unknown>();

/** State that outlives its page, but not the visit: looking at another drink and coming back finds it; a reload does not. */
export function useVisitState<T>(key: string, initial: T): [T, (next: T) => void] {
  // Only ever filled in the browser, so the server and the first paint agree on `initial`.
  const [value, setValue] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : initial));
  const set = useCallback(
    (next: T) => {
      kept.set(key, next);
      setValue(next);
    },
    [key],
  );
  return [value, set];
}
