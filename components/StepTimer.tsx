"use client";

import { useEffect, useRef } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format, type Dictionary } from "@/lib/dictionaries";
import { cn } from "@/lib/utils";
import { formatClock, playTimerChime, useCountdown } from "@/lib/timers";

type Labels = Dictionary["recipe"];

const spoken = (seconds: number, t: Labels) =>
  seconds % 60 === 0 ? format(t.minutes, { n: seconds / 60 }) : format(t.seconds, { n: seconds });

/** A step's own countdown. The button says what pressing it does, and shows the time while it runs. */
export function StepTimer({
  seconds,
  t,
  sound = true,
  size = "sm",
  toggleSignal = 0,
}: {
  seconds: number;
  t: Labels;
  sound?: boolean;
  size?: "default" | "sm";
  /** Counts up when a key outside presses the timer. */
  toggleSignal?: number;
}) {
  const timer = useCountdown(seconds, { onFinish: () => sound && playTimerChime() });
  const { toggle } = timer;
  const heard = useRef(toggleSignal);
  useEffect(() => {
    if (heard.current === toggleSignal) return;
    heard.current = toggleSignal;
    toggle();
  }, [toggleSignal, toggle]);

  const clock = format(t.timerLeft, { time: formatClock(timer.remaining) });
  return (
    <div data-no-print className="flex flex-wrap items-center gap-2">
      <Button size={size} variant={timer.active ? "default" : "quiet"} onClick={toggle} className={cn("num", size === "sm" ? "min-w-36" : "min-w-46")}>
        {timer.finished ? t.timerDone : timer.running ? clock : timer.active ? `${t.timerResume} ${formatClock(timer.remaining)}` : format(t.timerStart, { time: spoken(seconds, t) })}
      </Button>
      {timer.active && (
        <Button size="icon" variant="ghost" aria-label={t.timerReset} onClick={timer.reset}>
          <RotateCcw aria-hidden />
        </Button>
      )}
      <span role="status" className="sr-only">
        {timer.finished ? t.timerDone : ""}
      </span>
    </div>
  );
}
