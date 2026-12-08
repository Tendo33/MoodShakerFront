"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Razor-thin architectural wait rail: begins moving immediately on mount and
 * eases asymptotically toward 94%, closing smoothly to 100% on completion.
 */
export function PourProgress({
  done = false,
  seconds = 30,
  elapsed: shared,
  inverted = false,
  className,
}: {
  done?: boolean;
  seconds?: number;
  elapsed?: number;
  inverted?: boolean;
  className?: string;
}) {
  const [own, setOwn] = useState(0);
  const [started, setStarted] = useState(false);
  const elapsed = shared ?? own;

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setStarted(true));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (done || shared !== undefined) return;
    const timer = window.setInterval(() => setOwn((v) => v + 1), 1000);
    return () => window.clearInterval(timer);
  }, [done, shared]);

  // Lead by +1s once mounted so the linear 1000ms sweep glides immediately without a 1s dead stall.
  const effectiveElapsed = started ? elapsed + 1 : elapsed;
  const value = done ? 100 : Math.max(started ? 3 : 0, 94 * (1 - Math.exp(-effectiveElapsed / seconds)));
  const scale = Math.max(0, Math.min(1, value / 100));

  return (
    <div
      aria-hidden
      className={cn("h-[2px] w-full overflow-hidden", inverted ? "bg-ivory/15" : "bg-ink/[0.12]", className)}
    >
      <div
        className={cn(
          "h-full w-full origin-left transition-transform",
          inverted ? "bg-ivory" : "bg-ink",
          done ? "duration-[var(--dur-feedback)] ease-out" : "duration-1000 ease-linear",
        )}
        style={{ transform: `scaleX(${scale})` }}
      />
    </div>
  );
}
