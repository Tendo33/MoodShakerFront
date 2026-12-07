"use client";

import { useEffect, useState } from "react";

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

export function useCountdown(seconds: number) {
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(false);
  const finished = remaining === 0;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  function toggle() {
    if (finished) {
      setRemaining(seconds);
      setRunning(true);
    } else {
      setRunning((r) => !r);
    }
  }

  function reset() {
    setRunning(false);
    setRemaining(seconds);
  }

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
