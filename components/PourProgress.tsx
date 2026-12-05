"use client";

import { useEffect, useState } from "react";
import { Progress, ProgressIndicator, ProgressTrack } from "@/components/coss/progress";
import { cn } from "@/lib/utils";

/**
 * The wait progress rail: advances briskly then eases asymptotically, closing
 * to 100% only when the real response arrives.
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
  const elapsed = shared ?? own;

  useEffect(() => {
    if (done || shared !== undefined) return;
    const timer = window.setInterval(() => setOwn((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [done, shared]);

  const value = done ? 100 : 94 * (1 - Math.exp(-elapsed / seconds));

  return (
    <Progress value={value} aria-hidden className={cn("gap-0", className)}>
      <ProgressTrack
        className={cn(
          "h-1.5 rounded-full",
          inverted ? "bg-bone/15" : "bg-ink/10",
        )}
      >
        <ProgressIndicator
          className={cn(
            "rounded-full transition-[width]",
            inverted ? "bg-bone" : "bg-ink",
            done ? "duration-[var(--dur-feedback)] ease-out" : "duration-1000 ease-linear",
          )}
        />
      </ProgressTrack>
    </Progress>
  );
}
