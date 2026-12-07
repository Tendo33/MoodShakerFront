"use client";

import * as motion from "motion/react-client";
import { AnimatePresence } from "motion/react";
import { useState } from "react";
import { Check, Pause, RotateCcw, Timer } from "lucide-react";
import { format } from "@/lib/dictionaries";
import { DUR, EASE_OUT, notice, reveal } from "@/lib/motion";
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
}

function StepTimer({ seconds, label, labels }: { seconds: number; label: string; labels: TimerLabels }) {
  const timer = useCountdown(seconds);

  return (
    <div className="mt-3 inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={timer.toggle}
        className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.96] active:duration-[var(--dur-press)] ${
          timer.finished
            ? "bg-success text-white"
            : timer.running
              ? "bg-brand text-white"
              : "bg-surface text-ink hover:bg-desk"
        }`}
      >
        {timer.running ? (
          <Pause className="size-3" strokeWidth={2} aria-hidden />
        ) : (
          <Timer className="size-3" strokeWidth={1.75} aria-hidden />
        )}
        <span className="num">
          {timer.finished
            ? labels.timerDone
            : timer.active
              ? formatClock(timer.remaining)
              : format(labels.timerStart, { label })}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {timer.active && (
          <motion.button
            key="reset"
            type="button"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: DUR.feedback, ease: EASE_OUT }}
            onClick={timer.reset}
            aria-label={labels.timerReset}
            className="grid size-8 place-items-center rounded-full bg-surface text-note transition-colors hover:bg-desk hover:text-ink"
          >
            <RotateCcw className="size-3" strokeWidth={1.65} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Interactive mixology method: tap to complete with spring progress rail, hover to focus, inline timers. */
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
      <AnimatePresence initial={false}>
        {completed.size > 0 && labels && (
          <motion.div key="progress" {...notice()} className="mb-4 space-y-2 px-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-note num">
                <span
                  aria-hidden
                  className={`size-2 rounded-full transition-colors duration-[var(--dur-feedback)] ${
                    completed.size === steps.length ? "bg-success" : "bg-brand"
                  }`}
                />
                {format(labels.stepsProgress, { done: completed.size, total: steps.length })}
              </span>
              <button
                type="button"
                onClick={() => setCompleted(new Set())}
                className="inline-flex items-center gap-1 text-note transition-colors hover:text-ink"
              >
                <RotateCcw className="size-3" strokeWidth={1.65} aria-hidden />
                {labels.timerReset}
              </button>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-black/[0.08]" aria-hidden>
              <div
                className={`h-full w-full origin-left rounded-full transition-[transform,background-color] duration-[var(--dur-turn)] ease-out ${
                  completed.size === steps.length ? "bg-success" : "bg-brand"
                }`}
                style={{ transform: `scaleX(${completed.size / steps.length})` }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <ol className="divide-y divide-black/[0.07] border-t border-black/[0.08]" onPointerLeave={() => setHovered(null)}>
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
              className="transition-opacity duration-[var(--dur-feedback)] ease-out"
              style={{ opacity: dim ? 0.42 : 1 }}
            >
              <div
                onClick={() => toggleStep(step.stepNumber)}
                className="group -mx-3 cursor-pointer rounded-[18px] px-3 py-5 transition-colors hover:bg-surface/75"
              >
                <div className="grid grid-cols-[2.25rem_1fr] items-start gap-x-4">
                  <button
                    type="button"
                    aria-pressed={isDone}
                    aria-label={`${step.stepNumber}. ${labels?.stepDone ?? ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleStep(step.stepNumber);
                    }}
                    className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-90 active:duration-[var(--dur-press)] ${
                      isDone
                        ? "bg-brand text-white"
                        : hovered === step.stepNumber
                          ? "bg-ink text-white"
                          : "bg-surface text-ink"
                    }`}
                  >
                    {isDone ? <Check className="size-3.5" strokeWidth={2.2} aria-hidden /> : <span className="num">{step.stepNumber}</span>}
                  </button>
                  <div className="min-w-0 pt-0.5">
                    <p
                      className={`text-[1rem] leading-relaxed text-pretty transition-colors duration-[var(--dur-feedback)] ${
                        isDone ? "text-ink/40 line-through decoration-ink/30" : "text-ink"
                      }`}
                    >
                      {step.description}
                    </p>
                    {step.tips && <p className="mt-2 text-small text-pretty text-note">{step.tips}</p>}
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
