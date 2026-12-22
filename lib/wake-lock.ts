"use client";

import { useEffect, useSyncExternalStore } from "react";

const noSubscription = () => () => {};

export function useWakeLockSupported(): boolean {
  return useSyncExternalStore(noSubscription, () => "wakeLock" in navigator, () => false);
}

/** Keeps the screen on while `active`. The browser drops the lock in the background, so it is asked for again on return. */
export function useWakeLock(active: boolean, onRefused?: () => void): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let live = true;
    let held: WakeLockSentinel | null = null;
    const acquire = async () => {
      if (!live || document.visibilityState !== "visible" || (held && !held.released)) return;
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        if (live) held = sentinel;
        else void sentinel.release();
      } catch {
        if (live) onRefused?.();
      }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", acquire);
      void held?.release().catch(() => undefined);
    };
  }, [active, onRefused]);
}
