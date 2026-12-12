"use client";

import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import type { Mood } from "@/lib/domain/vocabulary";
import { MOOD_COLORS, MOOD_DOTS } from "@/lib/moods";
import { DUR, EASE_IN, EASE_OUT, SPRING_SETTLE } from "@/lib/motion";
import type { BriefRow } from "./draft";

export function TastingBrief({
  title,
  rows,
  step,
  total,
  progress,
  mood,
  previewImage,
  inverted = false,
  onJump,
}: {
  title: string;
  rows: BriefRow[];
  step: number;
  total: number;
  progress: string;
  mood: Mood | null;
  previewImage?: string;
  inverted?: boolean;
  onJump?: (step: number) => void;
}) {
  const reduce = useReducedMotion();
  const swatch = mood ? MOOD_COLORS[mood] : MOOD_COLORS.reflect;
  const dot = mood ? MOOD_DOTS[mood] : MOOD_DOTS.reflect;
  const activeRowTerm = rows.find((r) => r.step === step)?.term;

  return (
    <div
      className={
        inverted
          ? "rounded-[24px] border border-white/10 bg-night-surface p-6 text-ivory"
          : "cosmos-float rounded-[24px] p-6 text-ink"
      }
    >
      <div
        className={`flex items-center justify-between gap-3 border-b pb-3.5 ${
          inverted ? "border-white/[0.09]" : "border-ink/[0.08]"
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="size-1.5 rounded-full transition-colors duration-[var(--dur-field)]"
            style={{ backgroundColor: dot }}
          />
          <span className="eyebrow-mono">{title}</span>
        </div>
        <span className="sr-only">{progress}</span>
        <span
          aria-hidden
          className={`inline-flex items-baseline gap-0.5 font-mono text-xs num ${
            inverted ? "text-ivory/60" : "text-note"
          }`}
        >
          <span>0</span>
          <NumberFlow value={step + 1} />
          <span>/ 0{total}</span>
        </span>
      </div>

      {!inverted && previewImage && (
        <div
          className="studio-plinth relative mx-auto mt-5 h-36 w-full overflow-hidden rounded-[16px]"
          style={{ "--plinth-mood": swatch } as React.CSSProperties}
        >
          <span aria-hidden className="glass-shadow absolute inset-x-[30%] bottom-[12%] h-[5.5%]" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={previewImage}
              initial={reduce ? false : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
              transition={{ duration: DUR.feedback, ease: EASE_OUT }}
              className="relative size-full"
            >
              <Image src={previewImage} alt="" fill quality={90} sizes="220px" className="specimen scale-[0.9] p-2" />
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      <div className="mt-5 grid grid-cols-4 gap-1.5" aria-hidden>
        {Array.from({ length: total }).map((_, idx) => (
          <span
            key={idx}
            className={`h-[3px] rounded-full transition-colors duration-[var(--dur-turn)] ${
              idx <= step ? (inverted ? "bg-success" : "bg-ink") : inverted ? "bg-white/12" : "bg-surface"
            }`}
          />
        ))}
      </div>

      <dl className={`mt-4 divide-y ${inverted ? "divide-white/[0.08]" : "divide-ink/[0.07]"}`}>
        {rows.map((row) => {
          const isCurrent = row.step === step && !inverted;
          const isAnchor = row.term === activeRowTerm && !inverted;
          return (
            <div key={row.term} className="flex items-baseline justify-between gap-4 py-2.5 text-small">
              <dt
                className={`relative flex items-center gap-2 transition-colors duration-[var(--dur-feedback)] ${
                  isCurrent
                    ? inverted
                      ? "font-semibold text-ivory"
                      : "font-semibold text-ink"
                    : inverted
                      ? "text-ivory/50"
                      : "text-note"
                }`}
              >
                {isAnchor ? (
                  <motion.span
                    layoutId={reduce ? undefined : "brief-active-dot"}
                    transition={SPRING_SETTLE}
                    aria-hidden
                    className="size-1.5 shrink-0 rounded-full bg-ink"
                  />
                ) : isCurrent ? (
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-ink/40" />
                ) : null}
                <span>{row.term}</span>
              </dt>
              <dd
                className={`text-end font-medium transition-colors duration-[var(--dur-feedback)] ${
                  row.value
                    ? inverted
                      ? "text-ivory"
                      : "text-ink"
                    : inverted
                      ? "text-ivory/25"
                      : "text-ink/25"
                }`}
              >
                {row.value !== null && onJump && row.step < step ? (
                  <button type="button" onClick={() => onJump(row.step)} className="link text-end font-medium">
                    {row.value}
                  </button>
                ) : (
                  <motion.span
                    key={row.value ?? "empty"}
                    initial={reduce ? false : { opacity: 0.55 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                    className="inline-block"
                  >
                    {row.value ?? "—"}
                  </motion.span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
