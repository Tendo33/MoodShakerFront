"use client";

import { useEffect, useId, useRef, useState, type HTMLAttributes, type TouchEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, ListChecks, Pause, Play, RotateCcw, Volume2, VolumeX, Wine, X } from "lucide-react";
import { recordDrinkMade } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { formatMeasure, SERVING_OPTIONS, type Measure } from "@/lib/measures";
import { MOOD_DOTS } from "@/lib/moods";
import { DUR, EASE_IN, EASE_OUT, STEP_SHIFT, enter, iconSwap } from "@/lib/motion";
import { extractSeconds, formatClock, playTimerChime, useCountdown } from "@/lib/timers";

function FocusedTimer({
  seconds,
  label,
  labels,
  soundEnabled,
  toggleSignal,
}: {
  seconds: number;
  label: string;
  labels: Pick<Dictionary["recipe"], "timerStart" | "timerPause" | "timerReset" | "timerDone">;
  soundEnabled: boolean;
  toggleSignal: number;
}) {
  const timer = useCountdown(seconds, {
    onFinish: () => {
      if (soundEnabled) playTimerChime();
    },
  });
  const reduce = useReducedMotion();
  const { toggle: toggleTimer } = timer;
  const prevSignal = useRef(toggleSignal);
  useEffect(() => {
    if (toggleSignal !== prevSignal.current) {
      prevSignal.current = toggleSignal;
      toggleTimer();
    }
  }, [toggleSignal, toggleTimer]);
  const iconState = timer.finished ? "done" : timer.running ? "pause" : "timer";

  return (
    <div className="mt-8 inline-flex flex-wrap items-center gap-3 rounded-full border border-white/12 bg-night-surface p-2 pr-4">
      <motion.button
        type="button"
        onClick={timer.toggle}
        aria-label={timer.running ? `${labels.timerPause} (${formatClock(timer.remaining)})` : undefined}
        animate={!reduce && timer.finished ? { scale: [1, 1.04, 1] } : { scale: 1 }}
        transition={{ duration: DUR.feedback, ease: EASE_OUT }}
        className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] ${
          timer.finished
            ? "bg-success text-white"
            : timer.running
              ? "bg-white text-night"
              : "bg-white text-night hover:bg-white/90"
        }`}
      >
        <AnimatePresence initial={false} mode="wait">
          <motion.span key={iconState} {...iconSwap()} className="inline-flex">
            {timer.finished ? (
              <svg viewBox="0 0 10 10" className="size-4 text-white" aria-hidden>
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
              <Pause className="size-4" strokeWidth={2} aria-hidden />
            ) : (
              <Play className="size-4 fill-current" strokeWidth={1.75} aria-hidden />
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
      <div className="h-[3px] w-24 overflow-hidden rounded-full bg-white/12" aria-hidden>
        <div
          className="h-full w-full origin-left rounded-full bg-success transition-transform duration-1000 ease-linear"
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
            className="grid size-9 place-items-center rounded-full bg-white/10 text-ivory/80 transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-white/18 hover:text-white active:scale-95"
          >
            <RotateCcw className="size-3.5" strokeWidth={1.75} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * COSMOS BAR Nocturnal Darkroom Full-Screen Guided Mix Mode:
 * - Top 3px continuous progress rail + radial spotlight vignette
 * - Centered high-legibility step typography + white pill timer
 * - Right-docked overlay Ingredients Drawer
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
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [timerSignal, setTimerSignal] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  const total = recipe.steps.length;
  const finished = index >= total;
  const activeStep = !finished ? recipe.steps[index] : null;
  const duration = activeStep ? extractSeconds(activeStep.description) : null;
  const moodDotHex = mood ? MOOD_DOTS[mood] : "#2ea072";
  const accentColor = `color-mix(in srgb, ${moodDotHex} 70%, #ffffff)`;

  function jumpTo(next: number) {
    const clamped = Math.max(0, Math.min(next, total));
    setDir(clamped >= index ? 1 : -1);
    setIndex(clamped);
  }

  useEffect(() => {
    if (!open || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let live = true;
    const acquire = () => {
      if (!live || document.visibilityState !== "visible") return;
      if (sentinelRef.current && !sentinelRef.current.released) return;
      void navigator.wakeLock
        .request("screen")
        .then((sentinel) => {
          if (!live) return sentinel.release();
          sentinelRef.current = sentinel;
          sentinel.addEventListener(
            "release",
            () => {
              if (sentinelRef.current === sentinel) sentinelRef.current = null;
            },
            { once: true },
          );
        })
        .catch(() => undefined);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") acquire();
    };
    acquire();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisibilityChange);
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
      } else if (e.key === " " && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "BUTTON" || tag === "A" || tag === "INPUT") return;
        e.preventDefault();
        if (duration) {
          setTimerSignal((n) => n + 1);
        } else if (!finished) {
          setDir(1);
          setIndex((i) => Math.min(i + 1, total));
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, total, duration, finished]);

  function onTouchStart(event: TouchEvent) {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  }

  function onTouchEnd(event: TouchEvent) {
    if (touchStartX.current === null) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 56) return;
    if (dx < 0 && index < total) jumpTo(index + 1);
    else if (dx > 0 && index > 0) jumpTo(index - 1);
  }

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

  const progressRatio = finished ? 1 : (index + 1) / total;

  return (
    <>
      <button
        type="button"
        data-no-print
        onClick={openMode}
        className="inline-flex h-9.5 items-center gap-2 rounded-full bg-ink px-4.5 text-xs font-semibold text-white transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-brand-hover active:scale-[0.97]"
      >
        <Play className="size-3 fill-current" strokeWidth={1.75} aria-hidden />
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
            background: `radial-gradient(circle at 50% 48%, color-mix(in srgb, ${moodDotHex} 14%, transparent) 0%, transparent 52%), #10100f`,
          }}
        >
          {/* Top 3px continuous darkroom progress bar */}
          <div className="absolute inset-x-0 top-0 z-30 h-[3px] bg-white/8" aria-hidden>
            <div
              className="h-full origin-left transition-transform duration-[var(--dur-turn)] ease-out"
              style={{
                backgroundColor: accentColor,
                transform: `scaleX(${progressRatio})`,
              }}
            />
          </div>

          <div className="frame relative z-20 flex h-18 items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: moodDotHex }} />
              <h2 id={titleId} className="truncate font-editorial text-[1.125rem] font-medium text-ivory">
                {recipe.name}
              </h2>
              {!finished && (
                <span className="eyebrow-mono hidden text-ivory/50 num sm:inline-block">
                  · {format(dict.guided.stepOf, { n: index + 1, total })}
                </span>
              )}
              {scaleBadge && (
                <span className="hidden rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-ivory/80 num md:inline-block">
                  {scaleBadge}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? dict.guided.soundOn : dict.guided.soundOff}
                title={soundEnabled ? dict.guided.soundOn : dict.guided.soundOff}
                onClick={() => setSoundEnabled((v) => !v)}
                className="grid size-9 place-items-center rounded-full bg-white/10 text-ivory/80 transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-white/18 hover:text-white active:scale-95"
              >
                {soundEnabled ? (
                  <Volume2 className="size-3.5" strokeWidth={1.75} aria-hidden />
                ) : (
                  <VolumeX className="size-3.5 text-ivory/50" strokeWidth={1.75} aria-hidden />
                )}
              </button>
              <button
                type="button"
                aria-expanded={showIngredients}
                onClick={() => setShowIngredients((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] ${
                  showIngredients ? "bg-white text-night" : "bg-white/10 text-ivory hover:bg-white/16"
                }`}
              >
                <ListChecks className="size-3.5" strokeWidth={1.75} aria-hidden />
                <span>{showIngredients ? dict.guided.ingredientsHide : dict.guided.ingredientsShow}</span>
              </button>
              <button
                type="button"
                onClick={closeMode}
                aria-label={dict.guided.exit}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/14 px-3.5 text-xs font-medium text-ivory transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-white/22 active:scale-95"
              >
                <X className="size-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Stable centered step canvas */}
          <div
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            className="frame relative flex flex-1 flex-col justify-center overflow-y-auto py-8"
          >
            <div className="mx-auto w-full max-w-3xl text-center">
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
                      className="mx-auto grid size-14 place-items-center rounded-full text-night"
                      style={{ backgroundColor: moodDotHex }}
                    >
                      <svg viewBox="0 0 12 12" className="size-5 text-white" aria-hidden>
                        <motion.path
                          d="M2.2 6.3 L4.9 8.8 L9.8 3.4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.85"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={reduce ? false : { pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: DUR.feedback, delay: reduce ? 0 : 0.12, ease: EASE_OUT }}
                        />
                      </svg>
                    </span>
                    <motion.p {...enter(0)} className="mt-6 font-editorial text-[clamp(2.2rem,4.2vw,3.5rem)] font-medium leading-tight text-white">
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
                        className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-small font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] ${
                          logged ? "bg-white/16 text-white" : "bg-white/10 text-ivory hover:bg-white/18"
                        }`}
                      >
                        <AnimatePresence initial={false} mode="wait">
                          <motion.span key={logged ? "logged" : "idle"} {...iconSwap()} className="inline-flex">
                            {logged ? <Check className="size-4" strokeWidth={2} aria-hidden /> : <Wine className="size-4" strokeWidth={1.75} aria-hidden />}
                          </motion.span>
                        </AnimatePresence>
                        {logged ? dict.bar.loggedMade : dict.bar.logMade}
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpTo(0)}
                        className="inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 text-small font-medium text-ivory/85 transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-white/18 hover:text-white active:scale-[0.97]"
                      >
                        <RotateCcw className="size-4" strokeWidth={1.75} aria-hidden />
                        {dict.guided.restart}
                      </button>
                      <button
                        type="button"
                        onClick={closeMode}
                        className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-7 text-small font-semibold text-night transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-white/90 active:scale-[0.97]"
                      >
                        <Check className="size-4" strokeWidth={2} aria-hidden />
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
                    <p className="eyebrow-mono num" style={{ color: accentColor }}>
                      {format(dict.guided.stepOf, { n: activeStep.stepNumber, total })}
                    </p>
                    <p className="mt-5 font-editorial text-[clamp(1.85rem,3.6vw,3.15rem)] font-normal leading-[1.34] text-pretty text-white">
                      {activeStep.description}
                    </p>
                    {activeStep.tips && (
                      <p className="mx-auto mt-7 max-w-xl border-t border-white/[0.12] pt-4 text-base text-ivory/68">
                        {activeStep.tips}
                      </p>
                    )}
                    {duration && (
                      <FocusedTimer
                        key={`${activeStep.stepNumber}-${duration.seconds}`}
                        seconds={duration.seconds}
                        label={duration.label}
                        labels={dict.recipe}
                        soundEnabled={soundEnabled}
                        toggleSignal={timerSignal}
                      />
                    )}
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            {/* Overlay Ingredients Drawer */}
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
                    className="fixed inset-x-0 top-18 bottom-0 z-20 bg-black/55"
                    aria-hidden
                  />
                  <motion.aside
                    key="ingredients-panel"
                    initial={reduce ? false : { opacity: 0, x: 28 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, x: 24, transition: { duration: DUR.exit, ease: EASE_IN } }}
                    transition={{ duration: DUR.turn, ease: EASE_OUT }}
                    className="fixed top-18 right-0 bottom-0 z-30 w-[min(24rem,100vw)] overflow-y-auto border-l border-white/10 bg-night-surface p-6 shadow-2xl"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="eyebrow-mono text-ivory/60">{dict.recipe.ingredients}</p>
                      {onServingsChange && (
                        <div className="inline-flex rounded-full bg-white/8 p-0.5">
                          {SERVING_OPTIONS.map((count) => (
                            <button
                              key={count}
                              type="button"
                              aria-pressed={servings === count}
                              onClick={() => onServingsChange(count)}
                              className={`num rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                                servings === count ? "bg-white text-night" : "text-ivory/65 hover:text-white"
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
            <div className="frame relative z-10 flex items-center justify-between gap-4 py-6">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => jumpTo(index - 1)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 text-small font-medium text-ivory transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-white/16 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
                <span>{dict.guided.prev}</span>
              </button>
              <div className="hidden flex-col items-center gap-2 sm:flex">
                <div className="flex items-center gap-1.5">
                  {recipe.steps.map((s, idx) => (
                    <button
                      key={s.stepNumber}
                      type="button"
                      onClick={() => jumpTo(idx)}
                      aria-label={format(dict.guided.stepOf, { n: idx + 1, total })}
                      className={`h-1.5 rounded-full transition-all duration-[var(--dur-feedback)] ${
                        idx === index ? "w-5 bg-white" : idx < index ? "w-1.5 bg-white/60" : "w-1.5 bg-white/20 hover:bg-white/40"
                      }`}
                    />
                  ))}
                </div>
                <p className="eyebrow-mono text-ivory/40">{dict.guided.keyboardHint}</p>
              </div>
              <button
                type="button"
                onClick={() => jumpTo(index + 1)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-7 text-small font-semibold text-night transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-white/90 active:scale-[0.97]"
              >
                <span>{index === total - 1 ? dict.guided.finish : dict.guided.next}</span>
                <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
              </button>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
