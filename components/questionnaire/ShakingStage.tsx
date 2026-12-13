"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MotionImage } from "@/components/MotionImage";
import { PourProgress } from "@/components/PourProgress";
import type { StreamPourStage } from "@/lib/client";
import type { Mood } from "@/lib/domain/vocabulary";
import { MOOD_DOTS } from "@/lib/moods";
import {
  BEAT,
  DUR,
  EASE_IN,
  EASE_IN_OUT,
  EASE_OUT,
  SHAKER,
  SHAKER_REST,
  SHAKER_TRANSITION,
  enter,
  swap,
  ticketFeed,
} from "@/lib/motion";
import { formatShakingClock, type BriefRow, type Labels, type Printed } from "./draft";
import { TastingBrief } from "./TastingBrief";

const LINE_STARTS = [0, 6, 16, 30];

const STAGE_TO_STEP: Record<StreamPourStage, number> = {
  preparing: 0,
  drafting: 1,
  validating: 2,
  repairing: 2,
  saving: 3,
};

export function ShakingStage({
  mood,
  dict,
  done,
  liveStage = null,
  showReceipt,
  printed,
  order,
}: {
  mood: Mood;
  dict: Labels["questions"]["shaking"];
  done: boolean;
  liveStage?: StreamPourStage | null;
  showReceipt: boolean;
  printed: Printed | null;
  order: { title: string; rows: BriefRow[]; step: number; total: number; progress: string; mood: Mood };
}) {
  const reduce = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (done) return;
    const timer = window.setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => window.clearInterval(timer);
  }, [done]);

  const timerStep = Math.max(0, LINE_STARTS.filter((s) => s <= elapsed).length - 1);
  const stageStep = liveStage ? STAGE_TO_STEP[liveStage] : 0;
  // Real server stage leads progression; during long LLM drafting, timer gently steps up to index 2 max
  const active = done
    ? dict.lines.length
    : liveStage
      ? Math.min(dict.lines.length - 1, Math.max(stageStep, liveStage === "drafting" ? Math.min(2, timerStep) : stageStep))
      : timerStep;
  const moodDotHex = MOOD_DOTS[mood];

  return (
    <div
      className="bg-night text-ivory"
      style={{
        background: `radial-gradient(circle at 74% 46%, color-mix(in srgb, ${moodDotHex} 20%, transparent) 0%, transparent 52%), #10100f`,
      }}
    >
      <div
        className="frame grid min-h-[calc(100svh-4.5rem)] content-center gap-12 py-14 lg:grid-cols-12 lg:items-center"
        role="status"
      >
        <div className="lg:col-span-5">
          <p className="eyebrow-mono mb-3 inline-flex items-center gap-2" style={{ color: moodDotHex }}>
            <span className="size-1.5 rounded-full" style={{ backgroundColor: moodDotHex }} />
            <span className="num">{formatShakingClock(elapsed)}</span>
          </p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.h1 key={done ? "done" : "working"} {...swap()} className="headline text-ivory">
              {done ? dict.done : dict.title}
            </motion.h1>
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false}>
            {showReceipt && printed ? (
              <motion.div
                key="printed"
                {...ticketFeed()}
                className="mt-7 rounded-[24px] border border-white/12 bg-night-surface p-6"
                role="group"
                aria-label={printed.name}
              >
                <motion.p {...enter(0)} className="font-editorial text-[1.75rem] font-medium leading-snug text-ivory">
                  {printed.name}
                </motion.p>
                <ul className="mt-4 space-y-2 border-t border-white/10 pt-4">
                  {printed.lines.map((line, i) => (
                    <motion.li key={`${line}-${i}`} {...enter(i + 1)} className="text-small text-ivory/75">
                      {line}
                    </motion.li>
                  ))}
                </ul>
              </motion.div>
            ) : (
              <motion.ul
                key="steps"
                {...enter(1)}
                exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                className="mt-7 space-y-3.5 text-base sm:text-lg"
              >
                {dict.lines.map((line, i) => {
                  const state = i < active ? "done" : i === active ? "active" : "waiting";
                  return (
                    <li
                      key={line}
                      className={`flex items-center gap-3.5 transition-opacity duration-[var(--dur-feedback)] ease-out ${
                        state === "waiting" ? "opacity-35" : ""
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`relative grid size-5 shrink-0 place-items-center rounded-full border transition-[background-color,border-color] duration-[var(--dur-feedback)] ease-out ${
                          state === "waiting"
                            ? "border-white/25"
                            : state === "done"
                              ? "border-white bg-white text-night"
                              : "border-success"
                        }`}
                      >
                        {state === "active" && (
                          <motion.span
                            className="size-1.5 rounded-full"
                            style={{ backgroundColor: moodDotHex }}
                            animate={reduce ? { opacity: 1 } : { opacity: [1, 0.25, 1] }}
                            transition={
                              reduce
                                ? { duration: 0 }
                                : { duration: DUR.ambient, ease: EASE_IN_OUT, repeat: Infinity }
                            }
                          />
                        )}
                        {state === "done" && (
                          <svg viewBox="0 0 10 10" className="size-3 text-night">
                            <motion.path
                              d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{
                                duration: reduce ? 0 : DUR.feedback,
                                delay: reduce ? 0 : i * BEAT,
                                ease: EASE_OUT,
                              }}
                            />
                          </svg>
                        )}
                      </span>
                      <span className="text-ivory">{line}</span>
                    </li>
                  );
                })}
              </motion.ul>
            )}
          </AnimatePresence>

          <motion.div {...enter(2)} className="mt-8 flex items-center gap-4" aria-hidden>
            <PourProgress done={done} seconds={40} elapsed={elapsed} inverted className="flex-1" />
            <span className="w-11 text-right font-mono text-xs text-ivory/65 num">{formatShakingClock(elapsed)}</span>
          </motion.div>
          {!done && <motion.p {...enter(3)} className="mt-3.5 text-small text-ivory/55">{dict.note}</motion.p>}
          <motion.div {...enter(4)} className="mt-7 max-w-[24rem]">
            <TastingBrief {...order} inverted />
          </motion.div>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[24rem] max-lg:max-w-[220px] lg:col-span-6 lg:col-start-7">
          <MotionImage
            src="/stages/shaker.webp"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 36vw, 240px"
            className="specimen drop-shadow-[0_32px_48px_rgba(0,0,0,0.9)]"
            animate={done || reduce ? SHAKER_REST : SHAKER}
            transition={done || reduce ? { duration: DUR.feedback } : SHAKER_TRANSITION}
          />
        </div>
      </div>
    </div>
  );
}
