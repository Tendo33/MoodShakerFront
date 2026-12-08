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
import { DUR, EASE_IN, EASE_OUT, STEP_SHIFT, enter, iconSwap } from "@/lib/motion";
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
  const reduce = useReducedMotion();
  const iconState = timer.finished ? "done" : timer.running ? "pause" : "timer";

  return (
    <div className="mt-8 inline-flex flex-wrap items-center gap-3 border border-ivory/15 bg-night-surface px-3 py-2">
      <motion.button
        type="button"
        onClick={timer.toggle}
        aria-label={timer.running ? `${labels.timerPause} (${formatClock(timer.remaining)})` : undefined}
        animate={!reduce && timer.finished ? { scale: [1, 1.04, 1] } : { scale: 1 }}
        transition={{ duration: DUR.feedback, ease: EASE_OUT }}
        className={`inline-flex h-10 items-center gap-2 rounded-[2px] px-5 text-sm font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] active:duration-[var(--dur-press)] ${
          timer.finished
            ? "bg-success text-ivory"
            : timer.running
              ? "bg-ivory text-night"
              : "bg-ivory/92 text-night hover:bg-ivory"
        }`}
      >
        <AnimatePresence initial={false} mode="wait">
          <motion.span key={iconState} {...iconSwap()} className="inline-flex">
            {timer.finished ? (
              <svg viewBox="0 0 10 10" className="size-4 text-ivory" aria-hidden>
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
              <Pause className="size-4" strokeWidth={1.75} aria-hidden />
            ) : (
              <Timer className="size-4" strokeWidth={1.5} aria-hidden />
            )}
          </motion.span>
        </AnimatePresence>
        <span className="font-mono num">
          {timer.finished ? labels.timerDone : timer.active ? formatClock(timer.remaining) : format(labels.timerStart, { label })}
        </span>
      </motion.button>
      <span role="status" className="sr-only">
        {timer.finished ? labels.timerDone : ""}
      </span>
      <div className="h-[2px] w-24 overflow-hidden bg-ivory/15" aria-hidden>
        <div
          className="h-full w-full origin-left bg-ivory transition-transform duration-1000 ease-linear"
          style={{ transform: `scaleX(${timer.progress})` }}
        />
      </div>
      <AnimatePresence initial={false}>
        {timer.active && (
          <motion.button
            key="reset"
            type="button"
            {...iconSwap()}
            onClick={timer.reset}
            aria-label={labels.timerReset}
            className="grid size-9 place-items-center rounded-[2px] border border-ivory/18 text-ivory/80 transition-[border-color,color,scale] duration-[var(--dur-feedback)] hover:border-ivory/45 hover:text-ivory active:scale-95 active:duration-[var(--dur-press)]"
          >
            <RotateCcw className="size-3.5" strokeWidth={1.5} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Nocturnal Obsidian Focus Mode for Full-Screen Guided Mixing:
 * - Zero edge scale gap (`guided-dialog`)
 * - Right-docked overlay Ingredients Drawer (zero step typography reflow)
 * - Continuous 1000ms timer rail, drawn SVG completion check, and synchronized amounts
 */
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
        className="inline-flex h-9 items-center gap-2 rounded-[2px] border border-ink bg-ink px-4 text-xs font-medium text-elevated transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-brand-hover active:scale-[0.98] active:duration-[var(--dur-press)]"
      >
        <Play className="size-3 fill-current" strokeWidth={1.5} aria-hidden />
        <span>{dict.guided.start}</span>
      </button>

      <dialog
        ref={dialogRef}
        tabIndex={-1}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        className="guided-dialog m-0 h-dvh max-h-dvh w-screen max-w-none border-0 bg-night p-0 text-ivory outline-none backdrop:bg-black/95"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <div
          className="relative flex h-full flex-col overflow-hidden"
          style={{
            background: `radial-gradient(circle at 50% 14%, color-mix(in srgb, ${moodHex} 12%, transparent) 0%, transparent 48%), #0d0d0c`,
          }}
        >
          <div className="frame relative z-20 flex h-16 items-center justify-between gap-4 border-b border-ivory/[0.12]">
            <div className="flex min-w-0 items-center gap-3">
              <span aria-hidden className="size-2.5 shrink-0 rounded-[1px]" style={{ backgroundColor: moodHex }} />
              <h2 id={titleId} className="truncate font-display text-[1.125rem] font-normal text-ivory">
                {recipe.name}
              </h2>
              {!finished && (
                <span className="eyebrow-mono hidden text-ivory/55 num sm:inline-block">
                  {format(dict.guided.stepOf, { n: index + 1, total })}
                </span>
              )}
              {scaleBadge && (
                <span className="hidden rounded-[2px] border border-ivory/15 px-2 py-0.5 font-mono text-[11px] text-ivory/80 num md:inline-block">
                  {scaleBadge}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                aria-expanded={showIngredients}
                onClick={() => setShowIngredients((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-[2px] border px-3.5 text-xs font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] active:duration-[var(--dur-press)] ${
                  showIngredients
                    ? "border-ivory bg-ivory text-night"
                    : "border-ivory/20 bg-transparent text-ivory hover:border-ivory/50"
                }`}
              >
                <ListChecks className="size-3.5" strokeWidth={1.5} aria-hidden />
                <span>{showIngredients ? dict.guided.ingredientsHide : dict.guided.ingredientsShow}</span>
              </button>
              <button
                type="button"
                onClick={closeMode}
                aria-label={dict.guided.exit}
                className="grid size-9 place-items-center rounded-[2px] border border-ivory/20 text-ivory/80 transition-[border-color,color,scale] duration-[var(--dur-feedback)] hover:border-ivory/50 hover:text-ivory active:scale-95 active:duration-[var(--dur-press)]"
              >
                <X className="size-4" strokeWidth={1.5} />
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
                  className="h-[2px] transition-colors duration-[var(--dur-turn)]"
                  style={{
                    backgroundColor: idx < index ? moodHex : idx === index ? "#f4f1ea" : "rgba(244, 241, 234, 0.16)",
                  }}
                />
              ))}
            </div>
          </div>

          {/* Stable centered step canvas — toggling ingredients never causes step text to jump */}
          <div className="frame relative flex flex-1 flex-col justify-center overflow-y-auto py-8">
            <div className="mx-auto w-full max-w-3xl">
              <AnimatePresence mode="wait" initial={false}>
                {finished ? (
                  <motion.div
                    key="done"
                    initial={reduce ? false : { opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                    transition={{ duration: DUR.turn, ease: EASE_OUT }}
                    className="text-center"
                  >
                    <span
                      className="mx-auto grid size-12 place-items-center rounded-[2px] text-night"
                      style={{ backgroundColor: moodHex }}
                    >
                      <svg viewBox="0 0 12 12" className="size-5" aria-hidden>
                        <motion.path
                          d="M2.2 6.3 L4.9 8.8 L9.8 3.4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={reduce ? false : { pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: DUR.feedback, delay: reduce ? 0 : 0.12, ease: EASE_OUT }}
                        />
                      </svg>
                    </span>
                    <motion.p {...enter(0)} className="mt-6 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-normal leading-tight text-ivory">
                      {dict.guided.cheersTitle}
                    </motion.p>
                    <motion.p {...enter(1)} className="mx-auto mt-4 max-w-[34ch] text-lead text-ivory/65">
                      {dict.guided.cheersBody}
                    </motion.p>
                    <motion.div {...enter(2)} className="mt-10 flex flex-wrap justify-center gap-3">
                      <button
                        type="button"
                        disabled={logged}
                        onClick={() => {
                          if (!logged) {
                            recordDrinkMade(ticketKey);
                            setLogged(true);
                          }
                        }}
                        className={`inline-flex h-11 items-center gap-2 rounded-[2px] border px-6 text-small font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.98] active:duration-[var(--dur-press)] ${
                          logged
                            ? "border-ivory/30 bg-ivory/12 text-ivory/90"
                            : "border-ivory/20 text-ivory hover:border-ivory/50"
                        }`}
                      >
                        <AnimatePresence initial={false} mode="wait">
                          <motion.span key={logged ? "logged" : "idle"} {...iconSwap()} className="inline-flex">
                            {logged ? <Check className="size-4" strokeWidth={1.75} aria-hidden /> : <Wine className="size-4" strokeWidth={1.5} aria-hidden />}
                          </motion.span>
                        </AnimatePresence>
                        {logged ? dict.bar.loggedMade : dict.bar.logMade}
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpTo(0)}
                        className="inline-flex h-11 items-center gap-2 rounded-[2px] border border-ivory/20 px-5 text-small font-medium text-ivory/85 transition-[border-color,color,scale] duration-[var(--dur-feedback)] hover:border-ivory/50 hover:text-ivory active:scale-[0.98] active:duration-[var(--dur-press)]"
                      >
                        <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden />
                        {dict.guided.restart}
                      </button>
                      <button
                        type="button"
                        onClick={closeMode}
                        className="inline-flex h-11 items-center gap-2 rounded-[2px] bg-ivory px-7 text-small font-medium text-night transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-ivory/90 active:scale-[0.98] active:duration-[var(--dur-press)]"
                      >
                        <Check className="size-4" strokeWidth={1.75} aria-hidden />
                        {dict.guided.exit}
                      </button>
                    </motion.div>
                  </motion.div>
                ) : activeStep ? (
                  <motion.div
                    key={activeStep.stepNumber}
                    initial={reduce ? false : { opacity: 0, x: dir * STEP_SHIFT }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, x: -dir * STEP_SHIFT, transition: { duration: DUR.exit, ease: EASE_IN } }}
                    transition={{ duration: DUR.turn, ease: EASE_OUT }}
                  >
                    <p className="eyebrow-mono num" style={{ color: moodHex }}>
                      {format(dict.guided.stepOf, { n: activeStep.stepNumber, total })}
                    </p>
                    <p className="mt-5 font-display text-[clamp(1.75rem,3.4vw,3rem)] font-normal leading-[1.28] text-pretty text-ivory">
                      {activeStep.description}
                    </p>
                    {activeStep.tips && (
                      <p className="mt-6 border-l-2 pl-4 text-lead text-ivory/65" style={{ borderColor: moodHex }}>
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

            {/* Overlay Ingredients Drawer — glides cleanly from right edge without reflowing step copy */}
            <AnimatePresence initial={false}>
              {showIngredients && (
                <>
                  <motion.div
                    key="ingredients-scrim"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                    transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                    onClick={() => setShowIngredients(false)}
                    className="fixed inset-x-0 top-16 bottom-0 z-20 bg-black/55"
                    aria-hidden
                  />
                  <motion.aside
                    key="ingredients-panel"
                    initial={reduce ? false : { opacity: 0, x: 28 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, x: 24, transition: { duration: DUR.exit, ease: EASE_IN } }}
                    transition={{ duration: DUR.turn, ease: EASE_OUT }}
                    className="fixed top-16 right-0 bottom-0 z-30 w-[min(24rem,100vw)] overflow-y-auto border-l border-ivory/[0.14] bg-night-surface p-6 shadow-[-16px_0_48px_rgba(0,0,0,0.45)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="eyebrow-mono text-ivory/60">{dict.recipe.ingredients}</p>
                      {onServingsChange && (
                        <div className="inline-flex border border-ivory/20 p-0.5">
                          {SERVING_OPTIONS.map((count) => (
                            <button
                              key={count}
                              type="button"
                              aria-pressed={servings === count}
                              onClick={() => onServingsChange(count)}
                              className={`num rounded-[1px] px-2.5 py-0.5 font-mono text-[11px] font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-95 active:duration-[var(--dur-press)] ${
                                servings === count ? "bg-ivory text-night" : "text-ivory/65 hover:text-ivory"
                              }`}
                            >
                              {format(dict.recipe.servingOption, { n: count })}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <ul className="mt-4 divide-y divide-ivory/[0.1]">
                      {recipe.ingredients.map((item, idx) => {
                        const shown = formatMeasure(item.amount, item.unit, measure, servings);
                        const displayAmount = shown.unit ? `${shown.amount} ${shown.unit}` : shown.amount;
                        return (
                          <li key={`${item.name}-${idx}`} className="flex items-baseline justify-between gap-4 py-3 text-small">
                            <span className="text-ivory/92">{item.name}</span>
                            <motion.span
                              key={displayAmount}
                              initial={reduce ? false : { opacity: 0.45, y: -2 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                              className="font-mono text-xs text-ivory/65 num"
                            >
                              {displayAmount}
                            </motion.span>
                          </li>
                        );
                      })}
                    </ul>
                  </motion.aside>
                </>
              )}
            </AnimatePresence>
          </div>

          {!finished && (
            <div className="frame relative z-10 flex items-center justify-between gap-4 border-t border-ivory/[0.12] py-5">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => jumpTo(index - 1)}
                className="inline-flex h-11 items-center gap-2 rounded-[2px] border border-ivory/22 px-5 text-small font-medium text-ivory transition-[border-color,scale] duration-[var(--dur-feedback)] hover:border-ivory/55 active:scale-[0.98] active:duration-[var(--dur-press)] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ArrowLeft className="size-4" strokeWidth={1.5} aria-hidden />
                <span>{dict.guided.prev}</span>
              </button>
              <p className="eyebrow-mono hidden text-ivory/45 sm:block">{dict.guided.keyboardHint}</p>
              <button
                type="button"
                onClick={() => jumpTo(index + 1)}
                className="inline-flex h-11 items-center gap-2 rounded-[2px] bg-ivory px-7 text-small font-medium text-night transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-ivory/90 active:scale-[0.98] active:duration-[var(--dur-press)]"
              >
                <span>{index === total - 1 ? dict.guided.finish : dict.guided.next}</span>
                <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
              </button>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
