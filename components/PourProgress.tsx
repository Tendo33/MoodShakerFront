"use client";

import { useEffect, useState } from "react";
import { Progress, ProgressIndicator, ProgressTrack } from "@/components/coss/progress";
import { cn } from "@/lib/utils";

/**
 * The wait, as a coss Progress: it runs fast, then slows, and never quite
 * arrives. Only `done` closes it, because the real end is the answer.
 * `seconds` is the time constant: after that long the bar is about 60% full.
 *
 * Pass `elapsed` to share the wait screen's clock; left out, the bar keeps its
 * own, one second at a time.
 */
export function PourProgress({
  done = false,
  seconds = 30,
  elapsed: shared,
  className,
}: {
  done?: boolean;
  seconds?: number;
  /** Seconds waited, owned by the screen when it shows a clock of its own. */
  elapsed?: number;
  className?: string;
}) {
  const [own, setOwn] = useState(0);
  const elapsed = shared ?? own;

  useEffect(() => {
    if (done || shared !== undefined) return;
    const timer = window.setInterval(() => setOwn((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [done, shared]);

  const value = done ? 100 : 94 * (1 - Math.exp(-elapsed / seconds));

  return (
    <Progress value={value} aria-hidden className={cn("gap-0", className)}>
      <ProgressTrack className="h-[3px] rounded-none bg-ink/15">
        {/* Creeping is linear; closing is a short, eased arrival. */}
        <ProgressIndicator
          className={cn(
            "rounded-none bg-ink transition-[width]",
            done ? "duration-[var(--dur-feedback)] ease-out" : "duration-1000 ease-linear",
          )}
        />
      </ProgressTrack>
    </Progress>
  );
}
