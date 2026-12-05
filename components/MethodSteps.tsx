"use client";

import * as motion from "motion/react-client";
import { useEffect, useState } from "react";
import { Check, Pause, RotateCcw, Timer } from "lucide-react";
import { format } from "@/lib/dictionaries";
import { reveal } from "@/lib/motion";

interface Step {
  stepNumber: number;
  description: string;
  tips: string | null;
}

interface TimerLabels {
  timerStart: string;
  timerPause: string;
  timerReset: string;
  timerDone: string;
  stepDone: string;
  stepsProgress: string;
}

/** Detects a mixology duration in a step ("10秒", "15 seconds", "1分钟", "20s"). */
function extractSeconds(text: string): { seconds: number; label: string } | null {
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

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function StepTimer({ seconds, label, labels }: { seconds: number; label: string; labels: TimerLabels }) {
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

  return (
    <div
      className="mt-3 inline-flex items-center gap-1.5"
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => {
          if (finished) {
            setRemaining(seconds);
            setRunning(true);
          } else {
            setRunning((r) => !r);
          }
        }}
        className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-xs font-medium transition-[background-color,border-color,color] duration-[var(--dur-feedback)] ${
          finished
            ? "border-brand bg-brand text-bone"
            : running
              ? "border-ink bg-ink text-bone"
              : "border-ink/15 bg-surface text-ink hover:border-ink/35"
        }`}
      >
        {running ? (
          <Pause className="size-3" strokeWidth={2} aria-hidden />
        ) : (
          <Timer className="size-3" strokeWidth={2} aria-hidden />
        )}
        <span className="num">
          {finished
            ? labels.timerDone
            : running || remaining < seconds
              ? formatClock(remaining)
              : format(labels.timerStart, { label })}
        </span>
      </button>
      {(running || remaining < seconds) && (
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setRemaining(seconds);
          }}
          aria-label={labels.timerReset}
          className="grid size-8 place-items-center rounded-full border border-ink/12 bg-elevated text-note transition-colors hover:border-ink/30 hover:text-ink"
        >
          <RotateCcw className="size-3" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}

/**
 * Interactive Step-by-Step Mixology Method: click any step to mark it complete,
 * hover to focus the current line with wet hands, and launch inline timers
 * whenever a step specifies a shake/stir duration.
 */
export function MethodSteps({ steps, labels }: { steps: Step[]; labels?: TimerLabels }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [completed, setCompleted] = useState<ReadonlySet<number>>(new Set());

  function toggleStep(stepNumber: number) {
    setCompleted((prev) => {
      const next = new Set(prev);
      if (next.has(stepNumber)) next.delete(stepNumber);
      else next.add(stepNumber);
      return next;
    });
  }

  return (
    <div className="mt-5">
      {completed.size > 0 && labels && (
        <div className="mb-3.5 space-y-2 px-1 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-note num">
              <span
                aria-hidden
                className={`size-2 rounded-full ${completed.size === steps.length ? "bg-success" : "bg-ink"}`}
              />
              {format(labels.stepsProgress, { done: completed.size, total: steps.length })}
            </span>
            <button
              type="button"
              onClick={() => setCompleted(new Set())}
              className="inline-flex items-center gap-1 text-note transition-colors hover:text-ink"
            >
              <RotateCcw className="size-3" strokeWidth={1.75} aria-hidden />
              {labels.timerReset}
            </button>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-ink/8" aria-hidden>
            <div
              className="h-full rounded-full bg-ink transition-[width] duration-[var(--dur-turn)] ease-out"
              style={{ width: `${(completed.size / steps.length) * 100}%` }}
            />
          </div>
        </div>
      )}
      <ol className="divide-y divide-ink/10 border-t border-ink/12" onPointerLeave={() => setHovered(null)}>
        {steps.map((step) => {
          const isDone = completed.has(step.stepNumber);
          const dim = hovered !== null && hovered !== step.stepNumber && !isDone;
          const duration = labels ? extractSeconds(step.description) : null;

          return (
            <motion.li
              key={step.stepNumber}
              {...reveal(step.stepNumber - 1)}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setHovered(step.stepNumber);
              }}
              className="transition-opacity duration-[var(--dur-feedback)] ease-out"
              style={{ opacity: dim ? 0.45 : 1 }}
            >
              <div
                onClick={() => toggleStep(step.stepNumber)}
                className="group -mx-3 cursor-pointer rounded-2xl px-3 py-5 transition-colors hover:bg-surface/45"
              >
                <div className="grid grid-cols-[2.25rem_1fr] items-start gap-x-4">
                  <button
                    type="button"
                    aria-pressed={isDone}
                    aria-label={`${step.stepNumber}. ${labels?.stepDone ?? ""}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleStep(step.stepNumber);
                    }}
                    className={`grid size-8 shrink-0 place-items-center rounded-full border font-mono text-xs font-medium transition-[background-color,border-color,color] duration-[var(--dur-feedback)] ${
                      isDone
                        ? "border-ink bg-ink text-ivory"
                        : hovered === step.stepNumber
                          ? "border-ink text-ink"
                          : "border-ink/16 text-note"
                    }`}
                  >
                    {isDone ? (
                      <Check className="size-3.5" strokeWidth={2.2} aria-hidden />
                    ) : (
                      <span className="num">{String(step.stepNumber).padStart(2, "0")}</span>
                    )}
                  </button>
                  <div className="min-w-0 pt-0.5">
                    <p
                      className={`text-[1.03125rem] leading-relaxed text-pretty transition-colors duration-[var(--dur-feedback)] ${
                        isDone ? "text-ink/45 line-through decoration-ink/30" : "text-ink"
                      }`}
                    >
                      {step.description}
                    </p>
                    {step.tips ? (
                      <p className="mt-2 text-small text-pretty text-note">{step.tips}</p>
                    ) : null}
                    {duration && labels ? (
                      <StepTimer seconds={duration.seconds} label={duration.label} labels={labels} />
                    ) : null}
                  </div>
                </div>
              </div>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
