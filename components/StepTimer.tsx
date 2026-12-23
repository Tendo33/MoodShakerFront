"use client";

import { useRef } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format, type Dictionary } from "@/lib/dictionaries";
import { cn } from "@/lib/utils";
import { formatClock, playTimerChime, useCountdowns, type Countdown } from "@/lib/timers";

type Labels = Dictionary["recipe"];

const spoken = (seconds: number, t: Labels) =>
  seconds % 60 === 0 ? format(t.minutes, { n: seconds / 60 }) : format(t.seconds, { n: seconds });

/** A step's countdown. The button says what pressing it does, and shows the time while it runs. */
export function TimerButton({ seconds, timer, t, size = "sm" }: { seconds: number; timer: Countdown; t: Labels; size?: "default" | "sm" }) {
  const main = useRef<HTMLButtonElement>(null);
  const clock = format(t.timerLeft, { time: formatClock(timer.remaining) });
  return (
    <div data-no-print className="flex flex-wrap items-center gap-2">
      <Button ref={main} size={size} variant={timer.active ? "default" : "quiet"} onClick={timer.toggle} className={cn("num", size === "sm" ? "min-w-36" : "min-w-46")}>
        {timer.finished ? t.timerDone : timer.running ? clock : timer.active ? `${t.timerResume} ${formatClock(timer.remaining)}` : format(t.timerStart, { time: spoken(seconds, t) })}
      </Button>
      {timer.active && (
        <Button
          size="icon"
          variant="ghost"
          aria-label={t.timerReset}
          onClick={() => {
            timer.reset();
            // This button goes; the focus stays with the timer.
            main.current?.focus();
          }}
        >
          <RotateCcw aria-hidden />
        </Button>
      )}
      <span role="status" className="sr-only">
        {timer.finished ? t.timerDone : ""}
      </span>
    </div>
  );
}

/** The same, keeping its own time, beside a step in the recipe. */
export function StepTimer({ seconds, t, sound = true }: { seconds: number; t: Labels; sound?: boolean }) {
  const { countdown } = useCountdowns(() => sound && playTimerChime());
  return <TimerButton seconds={seconds} timer={countdown(0, seconds)} t={t} />;
}
