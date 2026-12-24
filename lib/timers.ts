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

export interface Clock {
  left: number;
  /** Wall-clock time it runs out, while it runs. */
  endAt: number | null;
}
export type Clocks = Record<number, Clock>;

/**
 * Drift-free countdowns, one per key, anchored to the wall clock, so neither a dimmed screen nor another page slows
 * one down. The clocks belong to whoever calls this, not to the buttons that show them.
 */
export function useCountdowns([clocks, setClocks]: readonly [Clocks, (next: Clocks) => void], onFinish?: () => void) {
  const [now, setNow] = useState(() => Date.now());
  const [opened] = useState(() => Date.now());
  const finish = useRef(onFinish);
  useEffect(() => {
    finish.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    const due = Object.entries(clocks).filter(([, clock]) => clock.endAt !== null);
    if (due.length === 0) return;
    let rung = false;
    const tick = () => {
      // The new clocks start this over; until they are in, it has nothing left to say.
      if (rung) return;
      const ended = due.filter(([, clock]) => clock.endAt! <= Date.now());
      if (ended.length === 0) return setNow(Date.now());
      rung = true;
      setClocks({ ...clocks, ...Object.fromEntries(ended.map(([key]) => [key, { left: 0, endAt: null }])) });
      // One that ran out while the page was away is shown as done, without a late ring.
      if (ended.some(([, clock]) => clock.endAt! > opened)) finish.current?.();
    };
    const id = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [clocks, setClocks, opened]);

  /** The countdown of one key. It asks for its length until it is first started. */
  function countdown(key: number, seconds: number) {
    const clock = clocks[key] ?? { left: seconds, endAt: null };
    const running = clock.endAt !== null;
    const remaining = clock.endAt === null ? clock.left : Math.max(0, Math.min(clock.left, Math.ceil((clock.endAt - now) / 1000)));
    const put = (next: Clock) => {
      setNow(Date.now());
      setClocks({ ...clocks, [key]: next });
    };
    return {
      remaining,
      running,
      finished: remaining === 0,
      active: running || remaining < seconds,
      toggle: () => {
        const left = remaining || seconds;
        put(running ? { left, endAt: null } : { left, endAt: Date.now() + left * 1000 });
      },
      reset: () => put({ left: seconds, endAt: null }),
    };
  }
  /** The keys whose clock runs or has just run out, the most urgent first. */
  const calling = Object.entries(clocks)
    .filter(([, clock]) => clock.endAt !== null || clock.left === 0)
    .sort(([, a], [, b]) => (a.endAt ?? 0) - (b.endAt ?? 0))
    .map(([key]) => Number(key));
  /** Those of these that ran out start over, together: one after the other, each would bring the last one back. */
  function dismiss(keys: readonly number[]) {
    const rest = Object.entries(clocks).filter(([key, clock]) => clock.endAt !== null || clock.left > 0 || !keys.includes(Number(key)));
    if (rest.length < Object.keys(clocks).length) setClocks(Object.fromEntries(rest));
  }
  return { countdown, calling, dismiss };
}

export type Countdowns = ReturnType<typeof useCountdowns>;
export type Countdown = ReturnType<Countdowns["countdown"]>;
