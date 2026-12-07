"use client";

import { useEffect, useId, useRef, useState, type HTMLAttributes } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, ListChecks, Pause, Play, RotateCcw, Timer, Wine, X } from "lucide-react";
import { recordDrinkMade } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { formatMeasure, SERVING_OPTIONS, type Measure } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";
import { DUR, EASE_IN, EASE_OUT, STEP_SHIFT } from "@/lib/motion";
import { extractSeconds, formatClock, useCountdown } from "@/lib/timers";

function FocusedTimer({
  seconds,
  label,
  labels,
}: {
  seconds: number;
  label: string;
  labels: Pick<Dictionary["recipe"], "timerStart" | "timerPause" | "timerReset" | "timerDone">;
}) {
  const timer = useCountdown(seconds);

  return (
    <div className="mt-8 inline-flex flex-wrap items-center gap-3 rounded-full bg-white/[0.08] px-3 py-2 backdrop-blur-md">
      <button
        type="button"
        onClick={timer.toggle}
        className={`inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.96] active:duration-[var(--dur-press)] ${
          timer.finished
            ? "bg-success text-white"
            : timer.running
              ? "bg-brand text-white"
              : "bg-white text-black hover:bg-white/90"
        }`}
      >
        {timer.running ? <Pause className="size-4" strokeWidth={2} aria-hidden /> : <Timer className="size-4" strokeWidth={1.75} aria-hidden />}
        <span className="num">
          {timer.finished ? labels.timerDone : timer.active ? formatClock(timer.remaining) : format(labels.timerStart, { label })}
        </span>
      </button>
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/15" aria-hidden>
        <div
          className="h-full w-full origin-left rounded-full bg-white transition-transform duration-500 ease-linear"
          style={{ transform: `scaleX(${timer.progress})` }}
        />
      </div>
      {timer.active && (
        <button
          type="button"
          onClick={timer.reset}
          aria-label={labels.timerReset}
          className="grid size-9 place-items-center rounded-full bg-white/[0.1] text-white/80 hover:bg-white/[0.18] hover:text-white"
        >
          <RotateCcw className="size-3.5" strokeWidth={1.65} />
        </button>
      )}
    </div>
  );
}

/** Pure Obsidian Apple Focus Mode for Guided Mixing with direction-aware step motion. */
export function GuidedMixMode({
  ticketKey,
  recipe,
  mood,
  servings = 1,
  onServingsChange,
  measure = "as-written",
  dict,
}: {
  ticketKey: string;
  recipe: RecipeView;
  mood: Mood | null;
  servings?: number;
  onServingsChange?: (servings: number) => void;
  measure?: Measure;
  dict: Pick<Dictionary, "guided" | "recipe" | "bar">;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [showIngredients, setShowIngredients] = useState(false);
  const [logged, setLogged] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  const total = recipe.steps.length;
  const finished = index >= total;
  const activeStep = !finished ? recipe.steps[index] : null;
  const duration = activeStep ? extractSeconds(activeStep.description) : null;
  const moodHex = mood ? MOOD_COLORS[mood] : MOOD_COLORS.reflect;

  function jumpTo(next: number) {
    const clamped = Math.max(0, Math.min(next, total));
    setDir(clamped >= index ? 1 : -1);
    setIndex(clamped);
  }

  useEffect(() => {
    if (!open || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let live = true;
    void navigator.wakeLock
      .request("screen")
      .then((sentinel) => {
        if (!live) return sentinel.release();
        sentinelRef.current = sentinel;
      })
      .catch(() => undefined);
    return () => {
      live = false;
      void sentinelRef.current?.release().catch(() => undefined);
      sentinelRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setDir(1);
        setIndex((i) => Math.min(i + 1, total));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setDir(-1);
        setIndex((i) => Math.max(i - 1, 0));
      } else if (e.key.toLowerCase() === "i" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setShowIngredients((v) => !v);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, total]);

  if (total === 0) return null;

  const measureLabel = measure === "oz" ? dict.recipe.measureOz : measure === "tbsp" ? dict.recipe.measureTbsp : null;
  const scaleBadge = [servings > 1 ? format(dict.recipe.servingOption, { n: servings }) : null, measureLabel]
    .filter(Boolean)
    .join(" · ");

  function openMode() {
    setIndex(0);
    setDir(1);
    setShowIngredients(false);
    setLogged(false);
    setOpen(true);
    dialogRef.current?.showModal();
    dialogRef.current?.focus({ preventScroll: true });
  }

  function closeMode() {
    setOpen(false);
    dialogRef.current?.close();
  }

  return (
    <>
      <button
        type="button"
        data-no-print
        onClick={openMode}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-medium text-white transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-ink/85 active:scale-[0.97] active:duration-[var(--dur-press)]"
      >
        <Play className="size-3 fill-current" strokeWidth={1.65} aria-hidden />
        <span>{dict.guided.start}</span>
      </button>

      <dialog
        ref={dialogRef}
        tabIndex={-1}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        className="m-0 h-dvh max-h-dvh w-screen max-w-none border-0 bg-night p-0 text-white outline-none backdrop:bg-black/95"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <div
          className="flex h-full flex-col"
          style={{
            background: `radial-gradient(circle at 50% 18%, color-mix(in srgb, ${moodHex} 14%, transparent) 0%, transparent 52%), #000000`,
          }}
        >
          <div className="frame flex h-16 items-center justify-between gap-4 border-b border-white/[0.1]">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: moodHex }} />
              <h2 id={titleId} className="truncate font-display text-[1.0625rem] font-semibold tracking-[-0.015em] text-white">
                {recipe.name}
              </h2>
              {!finished && (
                <span className="hidden rounded-full bg-white/[0.1] px-2.5 py-0.5 text-xs font-medium text-white/80 num sm:inline-block">
                  {format(dict.guided.stepOf, { n: index + 1, total })}
                </span>
              )}
              {scaleBadge && (
                <span className="hidden rounded-full bg-white/[0.12] px-2.5 py-0.5 text-xs font-medium text-white/90 num md:inline-block">
                  {scaleBadge}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                aria-expanded={showIngredients}
                onClick={() => setShowIngredients((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors ${
                  showIngredients ? "bg-white text-black" : "bg-white/[0.1] text-white hover:bg-white/[0.18]"
                }`}
              >
                <ListChecks className="size-3.5" strokeWidth={1.65} aria-hidden />
                <span>{showIngredients ? dict.guided.ingredientsHide : dict.guided.ingredientsShow}</span>
              </button>
              <button
                type="button"
                onClick={closeMode}
                aria-label={dict.guided.exit}
                className="grid size-9 place-items-center rounded-full bg-white/[0.1] text-white/80 hover:bg-white/[0.18] hover:text-white"
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div className="frame pt-5">
            <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
              {recipe.steps.map((s, idx) => (
                <button
                  key={s.stepNumber}
                  type="button"
                  onClick={() => jumpTo(idx)}
                  aria-label={format(dict.guided.stepOf, { n: idx + 1, total })}
                  className="h-1 rounded-full transition-colors duration-[var(--dur-turn)]"
                  style={{
                    backgroundColor: idx < index ? moodHex : idx === index ? "#ffffff" : "rgba(255, 255, 255, 0.16)",
                  }}
                />
              ))}
            </div>
          </div>

          <div className="frame flex flex-1 flex-col justify-center overflow-y-auto py-8">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className={showIngredients ? "lg:col-span-7" : "mx-auto w-full max-w-3xl lg:col-span-12"}>
                <AnimatePresence mode="wait" initial={false}>
                  {finished ? (
                    <motion.div
                      key="done"
                      initial={reduce ? false : { opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                      transition={{ duration: DUR.turn, ease: EASE_OUT }}
                      className="text-center"
                    >
                      <span className="mx-auto grid size-14 place-items-center rounded-full text-black" style={{ backgroundColor: moodHex }}>
                        <Check className="size-6" strokeWidth={2.2} aria-hidden />
                      </span>
                      <p className="mt-6 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-semibold leading-tight tracking-[-0.025em] text-white">
                        {dict.guided.cheersTitle}
                      </p>
                      <p className="mx-auto mt-4 max-w-[34ch] text-lead text-[#a1a1a6]">{dict.guided.cheersBody}</p>
                      <div className="mt-10 flex flex-wrap justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (!logged) {
                              recordDrinkMade(ticketKey);
                              setLogged(true);
                            }
                          }}
                          className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-small font-medium transition-colors ${
                            logged ? "bg-white/20 text-white" : "bg-white/[0.1] text-white hover:bg-white/[0.18]"
                          }`}
                        >
                          {logged ? <Check className="size-4" strokeWidth={2} aria-hidden /> : <Wine className="size-4" strokeWidth={1.65} aria-hidden />}
                          {logged ? dict.bar.loggedMade : dict.bar.logMade}
                        </button>
                        <button
                          type="button"
                          onClick={() => jumpTo(0)}
                          className="inline-flex h-11 items-center gap-2 rounded-full bg-white/[0.1] px-5 text-small font-medium text-white/85 hover:bg-white/[0.18] hover:text-white"
                        >
                          <RotateCcw className="size-4" strokeWidth={1.65} aria-hidden />
                          {dict.recipe.timerReset}
                        </button>
                        <button
                          type="button"
                          onClick={closeMode}
                          className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-7 text-small font-medium text-white hover:bg-brand-hover"
                        >
                          <Check className="size-4" strokeWidth={2} aria-hidden />
                          {dict.guided.exit}
                        </button>
                      </div>
                    </motion.div>
                  ) : activeStep ? (
                    <motion.div
                      key={activeStep.stepNumber}
                      initial={reduce ? false : { opacity: 0, x: dir * STEP_SHIFT }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, x: -dir * STEP_SHIFT, transition: { duration: DUR.exit, ease: EASE_IN } }}
                      transition={{ duration: DUR.turn, ease: EASE_OUT }}
                    >
                      <p className="text-xs font-semibold text-[#2997ff] num">
                        {format(dict.guided.stepOf, { n: activeStep.stepNumber, total })}
                      </p>
                      <p className="mt-4 font-display text-[clamp(1.75rem,3.4vw,3rem)] font-semibold leading-[1.24] tracking-[-0.022em] text-pretty text-white">
                        {activeStep.description}
                      </p>
                      {activeStep.tips && (
                        <p className="mt-6 border-l-2 pl-4 text-lead text-[#a1a1a6]" style={{ borderColor: moodHex }}>
                          {activeStep.tips}
                        </p>
                      )}
                      {duration && (
                        <FocusedTimer
                          key={`${activeStep.stepNumber}-${duration.seconds}`}
                          seconds={duration.seconds}
                          label={duration.label}
                          labels={dict.recipe}
                        />
                      )}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              <AnimatePresence initial={false}>
                {showIngredients && (
                  <motion.aside
                    key="ingredients-panel"
                    initial={reduce ? false : { opacity: 0, x: STEP_SHIFT }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, x: STEP_SHIFT, transition: { duration: DUR.exit, ease: EASE_IN } }}
                    transition={{ duration: DUR.turn, ease: EASE_OUT }}
                    className="rounded-[24px] bg-night-surface p-6 ring-1 ring-white/[0.1] lg:col-span-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#a1a1a6]">{dict.recipe.ingredients}</p>
                      {onServingsChange && (
                        <div className="inline-flex rounded-full bg-white/[0.08] p-0.5">
                          {SERVING_OPTIONS.map((count) => (
                            <button
                              key={count}
                              type="button"
                              aria-pressed={servings === count}
                              onClick={() => onServingsChange(count)}
                              className={`num rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                                servings === count ? "bg-white text-black" : "text-white/70 hover:text-white"
                              }`}
                            >
                              {format(dict.recipe.servingOption, { n: count })}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <ul className="mt-4 divide-y divide-white/[0.08]">
                      {recipe.ingredients.map((item, idx) => {
                        const shown = formatMeasure(item.amount, item.unit, measure, servings);
                        return (
                          <li key={`${item.name}-${idx}`} className="flex items-baseline justify-between gap-4 py-3 text-small">
                            <span className="text-white/92">{item.name}</span>
                            <span className="font-medium text-[#a1a1a6] num">
                              {shown.unit ? `${shown.amount} ${shown.unit}` : shown.amount}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </motion.aside>
                )}
              </AnimatePresence>
            </div>
          </div>

          {!finished && (
            <div className="frame flex items-center justify-between gap-4 border-t border-white/[0.1] py-5">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => jumpTo(index - 1)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-white/[0.1] px-5 text-small font-medium text-white transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-white/[0.18] active:scale-[0.97] active:duration-[var(--dur-press)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft className="size-4" strokeWidth={1.65} aria-hidden />
                <span>{dict.guided.prev}</span>
              </button>
              <p className="hidden text-xs text-white/45 sm:block">{dict.guided.keyboardHint}</p>
              <button
                type="button"
                onClick={() => jumpTo(index + 1)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-7 text-small font-medium text-white transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-brand-hover active:scale-[0.97] active:duration-[var(--dur-press)]"
              >
                <span>{index === total - 1 ? dict.guided.finish : dict.guided.next}</span>
                <ArrowRight className="size-4" strokeWidth={1.65} aria-hidden />
              </button>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
