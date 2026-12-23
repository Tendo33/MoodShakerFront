"use client";

import { useEffect, useRef, useState } from "react";

/** Detects a mixology duration in a recipe step ("10秒", "15 seconds", "1分钟", "20s"). */
export function extractSeconds(text: string): number | null {
  const secMatch = /(\d{1,3})\s*(?:–|-|~|到|至)?\s*(?:\d{1,3}\s*)?(?:秒钟|秒|seconds?|secs?|s\b)/i.exec(text);
  if (secMatch) {
    const seconds = Number.parseInt(secMatch[1], 10);
    if (seconds >= 3 && seconds <= 300) return seconds;
  }
  const minMatch = /(\d{1,2})\s*(?:分钟|minutes?|mins?)/i.exec(text);
  if (minMatch) {
    const mins = Number.parseInt(minMatch[1], 10);
    if (mins >= 1 && mins <= 10) return mins * 60;
  }
  return null;
}

export function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Synthesizes a subtle two-tone crystal glass chime via Web Audio API.
 * Zero external assets; degrades silently when audio is unavailable or blocked.
 */
export function playTimerChime(): void {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [880, 1318.5]; // A5 -> E6 gentle crystal fifth

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.0001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.6);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 1000);
  } catch {
    // AudioContext blocked or unsupported.
  }
}

interface Clock {
  left: number;
  /** Wall-clock time it runs out, while it runs. */
  endAt: number | null;
}

/**
 * Drift-free countdowns, one per key, anchored to the wall clock, so a backgrounded tab or a dimmed screen never
 * slows one down. They belong to whoever calls this, not to the buttons that show them.
 */
export function useCountdowns(onFinish?: () => void) {
  const [clocks, setClocks] = useState<Record<number, Clock>>({});
  const finish = useRef(onFinish);
  useEffect(() => {
    finish.current = onFinish;
  }, [onFinish]);

  const ticking = Object.values(clocks).some((clock) => clock.endAt !== null);
  useEffect(() => {
    if (!ticking) return;
    const tick = () => {
      const next = { ...clocks };
      let changed = false;
      let ended = false;
      for (const [key, clock] of Object.entries(clocks)) {
        if (clock.endAt === null) continue;
        const left = Math.max(0, Math.ceil((clock.endAt - Date.now()) / 1000));
        if (left === clock.left) continue;
        changed = true;
        ended ||= left === 0;
        next[Number(key)] = { left, endAt: left === 0 ? null : clock.endAt };
      }
      if (changed) setClocks(next);
      if (ended) finish.current?.();
    };
    const id = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ticking, clocks]);

  /** The countdown of one key: as long as it is asked for until it is first started. */
  function countdown(key: number, seconds: number) {
    const clock = clocks[key] ?? { left: seconds, endAt: null };
    const put = (next: Clock) => setClocks((all) => ({ ...all, [key]: next }));
    const running = clock.endAt !== null;
    return {
      remaining: clock.left,
      running,
      finished: clock.left === 0,
      active: running || clock.left < seconds,
      toggle: () => {
        const left = clock.left || seconds;
        put(running ? { left, endAt: null } : { left, endAt: Date.now() + left * 1000 });
      },
      reset: () => put({ left: seconds, endAt: null }),
    };
  }
  /** The keys still counting, soonest first. */
  const running = Object.entries(clocks)
    .filter(([, clock]) => clock.endAt !== null)
    .sort(([, a], [, b]) => a.endAt! - b.endAt!)
    .map(([key]) => Number(key));
  return { countdown, running };
}

export type Countdown = ReturnType<ReturnType<typeof useCountdowns>["countdown"]>;
