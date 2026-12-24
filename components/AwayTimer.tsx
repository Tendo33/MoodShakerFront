"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { format } from "@/lib/dictionaries";
import { formatClock, type Countdown } from "@/lib/timers";

/** A step's clock, in a corner of the screen while the step itself is out of sight. Pressing it leads there. */
export function AwayTimer({ step, clock, done, label, onClick }: { step: number; clock: Countdown; done: string; label: string; onClick?: () => void }) {
  return (
    <Button variant={clock.finished ? "default" : "ghost"} size="sm" className="num px-4 font-semibold" onClick={onClick}>
      {format(label, { n: step + 1, time: clock.finished ? done : formatClock(clock.remaining) })}
    </Button>
  );
}

/** Which of these clocks' steps are on the screen. One that ran out and was seen there starts over once it is left, as in guided mixing. */
export function useClocksInView(calling: readonly number[], watching: boolean, onLeave: (steps: readonly number[]) => void): ReadonlySet<number> {
  const [inView, setInView] = useState<ReadonlySet<number>>(new Set());
  const leave = useEffectEvent(onLeave);
  const steps = [...calling].sort((a, b) => a - b).join();
  useEffect(() => {
    if (!watching || !steps) return;
    const seen = new Set<number>();
    const observer = new IntersectionObserver((entries) => {
      const left: number[] = [];
      for (const { target, isIntersecting } of entries) {
        const step = Number(target.id.slice("timer-".length));
        if (isIntersecting) seen.add(step);
        else if (seen.delete(step)) left.push(step);
      }
      if (left.length > 0) leave(left);
      setInView(new Set(seen));
    });
    for (const step of steps.split(",")) {
      const timer = document.getElementById(`timer-${step}`);
      if (timer) observer.observe(timer);
    }
    return () => observer.disconnect();
  }, [steps, watching]);
  return inView;
}
