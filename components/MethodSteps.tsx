"use client";

import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Check, Pause, RotateCcw, Timer } from "lucide-react";
import { format } from "@/lib/dictionaries";
import { DUR, EASE_OUT, iconSwap, notice, reveal } from "@/lib/motion";
import { extractSeconds, formatClock, useCountdown } from "@/lib/timers";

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
  resetSteps: string;
}

function StepTimer({ seconds, label, labels }: { seconds: number; label: string; labels: TimerLabels }) {
  const timer = useCountdown(seconds);
  const reduce = useReducedMotion();
  const iconState = timer.finished ? "done" : timer.running ? "pause" : "timer";

  return (
    <div className="mt-3.5 inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      <motion.button
        type="button"
        onClick={timer.toggle}
        aria-label={timer.running ? `${labels.timerPause} (${formatClock(timer.remaining)})` : undefined}
        animate={!reduce && timer.finished ? { scale: [1, 1.04, 1] } : { scale: 1 }}
        transition={{ duration: DUR.feedback, ease: EASE_OUT }}
        className={`inline-flex h-8 items-center gap-1.5 rounded-[2px] border px-3 text-xs font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] active:duration-[var(--dur-press)] ${
          timer.finished
            ? "border-success bg-success text-elevated"
            : timer.running
              ? "border-ink bg-ink text-elevated"
              : "border-ink/22 bg-elevated text-ink hover:border-ink/48 hover:bg-surface"
        }`}
      >
        <AnimatePresence initial={false} mode="wait">
          <motion.span key={iconState} {...iconSwap()} className="inline-flex">
            {timer.finished ? (
              <svg viewBox="0 0 10 10" className="size-3 text-elevated" aria-hidden>
                <motion.path
                  d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                />
              </svg>
            ) : timer.running ? (
              <Pause className="size-3" strokeWidth={1.75} aria-hidden />
            ) : (
              <Timer className="size-3" strokeWidth={1.5} aria-hidden />
            )}
          </motion.span>
        </AnimatePresence>
        <span className="font-mono num">
          {timer.finished
            ? labels.timerDone
            : timer.active
              ? formatClock(timer.remaining)
              : format(labels.timerStart, { label })}
        </span>
      </motion.button>
      <span role="status" className="sr-only">
        {timer.finished ? labels.timerDone : ""}
      </span>
      <AnimatePresence initial={false}>
        {timer.active && (
          <motion.button
            key="reset"
            type="button"
            {...iconSwap()}
            onClick={timer.reset}
            aria-label={labels.timerReset}
            className="grid size-8 place-items-center rounded-[2px] border border-ink/18 bg-elevated text-note transition-[border-color,color,scale] duration-[var(--dur-feedback)] hover:border-ink/45 hover:text-ink active:scale-95 active:duration-[var(--dur-press)]"
          >
            <RotateCcw className="size-3" strokeWidth={1.5} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Editorial Numbered Method Steps: tap to draw-check off, hover to focus, inline timers. */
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

  const allDone = steps.length > 0 && completed.size === steps.length;

  return (
    <div className="mt-5">
      <AnimatePresence initial={false}>
        {completed.size > 0 && labels && (
          <motion.div key="progress" {...notice()} className="mb-5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-medium num transition-colors duration-[var(--dur-feedback)] ${
                  allDone ? "text-success" : "text-note"
                }`}
              >
                {allDone ? (
                  <Check className="size-3" strokeWidth={2.2} aria-hidden />
                ) : (
                  <span aria-hidden className="size-2 rounded-[1px] bg-ink" />
                )}
                {format(labels.stepsProgress, { done: completed.size, total: steps.length })}
              </span>
              <button
                type="button"
                onClick={() => setCompleted(new Set())}
                className="inline-flex items-center gap-1 text-note transition-[color,scale] duration-[var(--dur-feedback)] hover:text-ink active:scale-95 active:duration-[var(--dur-press)]"
              >
                <RotateCcw className="size-3" strokeWidth={1.5} aria-hidden />
                {labels.resetSteps}
              </button>
            </div>
            <div className="h-[2px] w-full overflow-hidden bg-ink/[0.1]" aria-hidden>
              <div
                className={`h-full w-full origin-left transition-[transform,background-color] duration-[var(--dur-turn)] ease-out ${
                  allDone ? "bg-success" : "bg-ink"
                }`}
                style={{ transform: `scaleX(${completed.size / steps.length})` }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ol className="divide-y divide-ink/[0.1] border-y border-ink/[0.12]" onPointerLeave={() => setHovered(null)}>
        {steps.map((step) => {
          const isDone = completed.has(step.stepNumber);
          const dim = hovered !== null && hovered !== step.stepNumber && !isDone;
          const duration = labels ? extractSeconds(step.description) : null;

          return (
            <motion.li
              key={step.stepNumber}
              {...reveal(step.stepNumber - 1)}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") setHovered(step.stepNumber);
              }}
            >
              <div
                onClick={() => toggleStep(step.stepNumber)}
                className={`group cursor-pointer py-5 transition-[background-color,opacity] duration-[var(--dur-feedback)] ease-out hover:bg-elevated/55 ${
                  dim ? "opacity-40" : "opacity-100"
                }`}
              >
                <div className="grid grid-cols-[2.5rem_1fr] items-start gap-x-4">
                  <button
                    type="button"
                    aria-pressed={isDone}
                    aria-label={`${step.stepNumber}. ${labels?.stepDone ?? ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleStep(step.stepNumber);
                    }}
                    className={`relative grid size-8 shrink-0 place-items-center rounded-[2px] border font-mono text-xs font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] active:scale-95 active:duration-[var(--dur-press)] ${
                      isDone
                        ? "border-ink bg-ink text-elevated"
                        : hovered === step.stepNumber
                          ? "border-ink bg-surface text-ink"
                          : "border-ink/20 bg-elevated text-ink"
                    }`}
                  >
                    <span
                      className={`num col-start-1 row-start-1 transition-opacity duration-[var(--dur-exit)] ${
                        isDone ? "opacity-0" : "opacity-100"
                      }`}
                    >
                      {String(step.stepNumber).padStart(2, "0")}
                    </span>
                    <svg
                      viewBox="0 0 10 10"
                      aria-hidden
                      className={`col-start-1 row-start-1 size-3 text-elevated transition-opacity duration-[var(--dur-feedback)] ${
                        isDone ? "opacity-100" : "opacity-0"
                      }`}
                    >
                      <path
                        d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className={`[stroke-dasharray:10] transition-[stroke-dashoffset] duration-[var(--dur-feedback)] ease-out ${
                          isDone ? "[stroke-dashoffset:0]" : "[stroke-dashoffset:10]"
                        }`}
                      />
                    </svg>
                  </button>
                  <div className="min-w-0 pt-0.5">
                    <p
                      className={`text-[1.0625rem] leading-relaxed text-pretty transition-colors duration-[var(--dur-feedback)] ${
                        isDone ? "text-ink/38 line-through decoration-ink/30" : "text-ink"
                      }`}
                    >
                      {step.description}
                    </p>
                    {step.tips && (
                      <p className="mt-2.5 border-l border-ink/20 pl-3 text-small text-pretty text-note">
                        {step.tips}
                      </p>
                    )}
                    {duration && labels && <StepTimer seconds={duration.seconds} label={duration.label} labels={labels} />}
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
