"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Wait progress rail: eases asymptotically, closing to 100% only when done. */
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
    const timer = window.setInterval(() => setOwn((v) => v + 1), 1000);
    return () => window.clearInterval(timer);
  }, [done, shared]);

  const value = done ? 100 : 94 * (1 - Math.exp(-elapsed / seconds));

  const scale = Math.max(0, Math.min(1, value / 100));

  return (
    <div
      aria-hidden
      className={cn("h-1.5 w-full overflow-hidden rounded-full", inverted ? "bg-white/15" : "bg-black/[0.08]", className)}
    >
      <div
        className={cn(
          "h-full w-full origin-left rounded-full transition-transform",
          inverted ? "bg-white" : "bg-brand",
          done ? "duration-[var(--dur-feedback)] ease-out" : "duration-1000 ease-linear",
        )}
        style={{ transform: `scaleX(${scale})` }}
      />
    </div>
  );
}
