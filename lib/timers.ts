"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Detects a mixology duration in a recipe step ("10秒", "15 seconds", "1分钟", "20s"). */
export function extractSeconds(text: string): { seconds: number; label: string } | null {
  const secMatch = /(\d{1,3})\s*(?:–|-|~|到|至)?\s*(?:\d{1,3}\s*)?(?:秒钟|秒|seconds?|secs?|s\b)/i.exec(text);
  if (secMatch) {
    const seconds = Number.parseInt(secMatch[1], 10);
    if (seconds >= 3 && seconds <= 300) return { seconds, label: `${seconds}s` };
  }
  const minMatch = /(\d{1,2})\s*(?:分钟|minutes?|mins?)/i.exec(text);
  if (minMatch) {
    const mins = Number.parseInt(minMatch[1], 10);
    if (mins >= 1 && mins <= 10) return { seconds: mins * 60, label: `${mins}m` };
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

/**
 * Drift-free countdown anchored to wall-clock `endAt` timestamp, so backgrounding
 * a mobile browser tab or dimming the screen never slows down the timer.
 */
export function useCountdown(
  seconds: number,
  options?: { onFinish?: () => void },
) {
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(false);
  const endAtRef = useRef<number | null>(null);
  const onFinishRef = useRef(options?.onFinish);
  useEffect(() => {
    onFinishRef.current = options?.onFinish;
  }, [options?.onFinish]);

  const finished = remaining === 0;

  useEffect(() => {
    if (!running) return;

    const tick = () => {
      if (endAtRef.current === null) return;
      const next = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setRemaining(next);
      if (next === 0) {
        endAtRef.current = null;
        setRunning(false);
        onFinishRef.current?.();
      }
    };

    const id = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [running]);

  const toggle = useCallback(() => {
    if (remaining === 0) {
      endAtRef.current = Date.now() + seconds * 1000;
      setRemaining(seconds);
      setRunning(true);
    } else if (running) {
      if (endAtRef.current !== null) {
        setRemaining(Math.max(1, Math.ceil((endAtRef.current - Date.now()) / 1000)));
      }
      endAtRef.current = null;
      setRunning(false);
    } else {
      endAtRef.current = Date.now() + remaining * 1000;
      setRunning(true);
    }
  }, [remaining, running, seconds]);

  const reset = useCallback(() => {
    endAtRef.current = null;
    setRunning(false);
    setRemaining(seconds);
  }, [seconds]);

  return {
    remaining,
    running,
    finished,
    active: running || remaining < seconds,
    progress: Math.max(0, Math.min(1, remaining / seconds)),
    toggle,
    reset,
  };
}
