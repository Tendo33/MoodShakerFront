"use client";

import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Check, Pause, Play, RotateCcw } from "lucide-react";
import { format } from "@/lib/dictionaries";
import { DUR, EASE_OUT, iconSwap, notice, reveal } from "@/lib/motion";
import { extractSeconds, formatClock, playTimerChime, useCountdown } from "@/lib/timers";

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
  const timer = useCountdown(seconds, { onFinish: playTimerChime });
  const reduce = useReducedMotion();
  const iconState = timer.finished ? "done" : timer.running ? "pause" : "timer";

  return (
    <div className="mt-3 inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      <motion.button
        type="button"
        onClick={timer.toggle}
        aria-label={timer.running ? `${labels.timerPause} (${formatClock(timer.remaining)})` : undefined}
        animate={!reduce && timer.finished ? { scale: [1, 1.04, 1] } : { scale: 1 }}
        transition={{ duration: DUR.feedback, ease: EASE_OUT }}
        className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] ${
          timer.finished
            ? "bg-success text-white"
            : timer.running
              ? "bg-ink text-white"
              : "bg-surface text-ink hover:bg-desk"
        }`}
      >
        <AnimatePresence initial={false} mode="wait">
          <motion.span key={iconState} {...iconSwap()} className="inline-flex">
            {timer.finished ? (
              <svg viewBox="0 0 10 10" className="size-3 text-white" aria-hidden>
                <motion.path
                  d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                />
              </svg>
            ) : timer.running ? (
              <Pause className="size-3" strokeWidth={2} aria-hidden />
            ) : (
              <Play className="size-3 fill-current" strokeWidth={1.75} aria-hidden />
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
            className="grid size-8 place-items-center rounded-full bg-surface text-note transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-desk hover:text-ink active:scale-95"
          >
            <RotateCcw className="size-3" strokeWidth={1.75} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/** COSMOS BAR Numbered Method Steps: tap to draw-check off, hover to focus, pill step timers. */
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
    <div className="mt-4">
      <AnimatePresence initial={false}>
        {completed.size > 0 && labels && (
          <motion.div key="progress" {...notice()} className="mb-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-medium num transition-colors duration-[var(--dur-feedback)] ${
                  allDone ? "text-success" : "text-note"
                }`}
              >
                {allDone ? (
                  <Check className="size-3" strokeWidth={2.25} aria-hidden />
                ) : (
                  <span aria-hidden className="size-1.5 rounded-full bg-ink" />
                )}
                {format(labels.stepsProgress, { done: completed.size, total: steps.length })}
              </span>
              <button
                type="button"
                onClick={() => setCompleted(new Set())}
                className="inline-flex items-center gap-1 text-note transition-colors hover:text-ink"
              >
                <RotateCcw className="size-3" strokeWidth={1.75} aria-hidden />
                {labels.resetSteps}
              </button>
            </div>
            <div className="h-[3px] w-full overflow-hidden rounded-full bg-surface" aria-hidden>
              <div
                className={`h-full w-full origin-left rounded-full transition-[transform,background-color] duration-[var(--dur-turn)] ease-out ${
                  allDone ? "bg-success" : "bg-ink"
                }`}
                style={{ transform: `scaleX(${completed.size / steps.length})` }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ol className="divide-y divide-ink/[0.07] border-t border-ink/[0.08]" onPointerLeave={() => setHovered(null)}>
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
                className={`group cursor-pointer rounded-xl px-1.5 py-4.5 transition-[background-color,opacity] duration-[var(--dur-feedback)] ease-out hover:bg-surface/65 ${
                  dim ? "opacity-40" : "opacity-100"
                }`}
              >
                <div className="grid grid-cols-[2.25rem_1fr] items-start gap-x-3.5">
                  <button
                    type="button"
                    aria-pressed={isDone}
                    aria-label={`${step.stepNumber}. ${labels?.stepDone ?? ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleStep(step.stepNumber);
                    }}
                    className={`relative grid size-8 shrink-0 place-items-center rounded-full border font-mono text-[11px] font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] active:scale-95 ${
                      isDone
                        ? "border-ink bg-ink text-white"
                        : hovered === step.stepNumber
                          ? "border-ink/30 bg-white text-ink shadow-xs"
                          : "border-ink/[0.11] bg-white text-note"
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
                      className={`col-start-1 row-start-1 size-3 text-white transition-opacity duration-[var(--dur-feedback)] ${
                        isDone ? "opacity-100" : "opacity-0"
                      }`}
                    >
                      <path
                        d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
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
                      className={`text-[1rem] leading-relaxed text-pretty transition-colors duration-[var(--dur-feedback)] ${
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
