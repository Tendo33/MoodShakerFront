"use client";

import { useEffect, useId, useRef, useState, type HTMLAttributes } from "react";
import { ArrowLeft, ArrowRight, Check, ListChecks, Pause, Play, RotateCcw, Sparkles, Timer, Wine, X } from "lucide-react";
import { recordDrinkMade } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { formatMeasure, SERVING_OPTIONS, type Measure } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";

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

function FocusedTimer({
  seconds,
  label,
  labels,
}: {
  seconds: number;
  label: string;
  labels: Pick<Dictionary["recipe"], "timerStart" | "timerPause" | "timerReset" | "timerDone">;
}) {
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

  const progress = Math.max(0, Math.min(1, remaining / seconds));

  return (
    <div className="mt-8 inline-flex flex-wrap items-center gap-3 rounded-full border border-ivory/16 bg-ivory/[0.06] px-4 py-2.5">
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
        className={`inline-flex h-10 items-center gap-2 rounded-full px-5 font-mono text-sm font-medium transition-colors ${
          finished
            ? "bg-brand text-ivory"
            : running
              ? "bg-ivory text-night"
              : "bg-ivory/15 text-ivory hover:bg-ivory/25"
        }`}
      >
        {running ? (
          <Pause className="size-4" strokeWidth={2} aria-hidden />
        ) : (
          <Timer className="size-4" strokeWidth={2} aria-hidden />
        )}
        <span className="num">
          {finished
            ? labels.timerDone
            : running || remaining < seconds
              ? formatClock(remaining)
              : format(labels.timerStart, { label })}
        </span>
      </button>

      {/* Visual countdown bar */}
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-ivory/15" aria-hidden>
        <div
          className="h-full rounded-full bg-ivory transition-[width] duration-500 ease-linear"
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      {(running || remaining < seconds) && (
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setRemaining(seconds);
          }}
          aria-label={labels.timerReset}
          className="grid size-9 place-items-center rounded-full border border-ivory/18 text-ivory/75 hover:border-ivory/40 hover:text-ivory"
        >
          <RotateCcw className="size-3.5" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}

/**
 * Full-Screen Obsidian Guided Mix Mode: one giant readable step at a time,
 * synced servings & measure units, built-in countdown timers, collapsible
 * ingredients reference, automatic Screen Wake Lock, and one-tap pour logging.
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
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [showIngredients, setShowIngredients] = useState(false);
  const [logged, setLogged] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  const total = recipe.steps.length;
  const finished = index >= total;
  const activeStep = !finished ? recipe.steps[index] : null;
  const duration = activeStep ? extractSeconds(activeStep.description) : null;
  const moodHex = mood ? MOOD_COLORS[mood] : MOOD_COLORS.reflect;

  // Automatically acquire Screen Wake Lock while Guided Mix Mode is open.
  useEffect(() => {
    if (!open || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let live = true;
    const acquire = async () => {
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        if (!live) {
          await sentinel.release();
          return;
        }
        sentinelRef.current = sentinel;
      } catch {
        // Wake lock permission can be denied silently.
      }
    };
    void acquire();
    return () => {
      live = false;
      void sentinelRef.current?.release().catch(() => undefined);
      sentinelRef.current = null;
    };
  }, [open]);

  // Keyboard navigation inside Guided Mix Mode.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setIndex((i) => Math.min(i + 1, total));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((i) => Math.max(i - 1, 0));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, total]);

  function openMode() {
    setIndex(0);
    setShowIngredients(false);
    setLogged(false);
    setOpen(true);
    dialogRef.current?.showModal();
  }

  function closeMode() {
    setOpen(false);
    dialogRef.current?.close();
  }

  if (total === 0) return null;

  const measureLabel =
    measure === "oz"
      ? dict.recipe.measureOz
      : measure === "tbsp"
        ? dict.recipe.measureTbsp
        : null;

  const scaleBadge = [
    servings > 1 ? format(dict.recipe.servingOption, { n: servings }) : null,
    measureLabel,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <button
        type="button"
        data-no-print
        onClick={openMode}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ink/16 bg-night px-3.5 text-xs font-medium text-ivory transition-[background-color,scale] duration-[var(--dur-feedback)] hover:bg-night-surface active:scale-[0.97]"
      >
        <Play className="size-3 fill-current" strokeWidth={1.75} aria-hidden />
        <span>{dict.guided.start}</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        className="m-0 h-dvh max-h-dvh w-screen max-w-none border-0 bg-night p-0 text-ivory backdrop:bg-night/90"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <div
          className="obsidian-grain flex h-full flex-col"
          style={{
            background: `radial-gradient(circle at 50% 18%, color-mix(in srgb, ${moodHex} 16%, transparent) 0%, transparent 56%), var(--color-night)`,
          }}
        >
          {/* Top Bar */}
          <div className="frame flex h-18 items-center justify-between gap-4 border-b border-ivory/10">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: moodHex }} />
              <h2 id={titleId} className="truncate font-display text-[1.25rem] font-medium text-ivory">
                {recipe.name}
              </h2>
              {!finished && (
                <span className="hidden rounded-full border border-ivory/14 px-2.5 py-0.5 font-mono text-xs text-ivory/75 num sm:inline-block">
                  {format(dict.guided.stepOf, { n: index + 1, total })}
                </span>
              )}
              {scaleBadge && (
                <span className="hidden rounded-full bg-ivory/12 px-2.5 py-0.5 font-mono text-xs text-ivory/85 num md:inline-block">
                  {scaleBadge}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                aria-expanded={showIngredients}
                onClick={() => setShowIngredients((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                  showIngredients
                    ? "border-ivory bg-ivory text-night"
                    : "border-ivory/18 bg-ivory/[0.06] text-ivory hover:border-ivory/35"
                }`}
              >
                <ListChecks className="size-3.5" strokeWidth={1.75} aria-hidden />
                <span>{showIngredients ? dict.guided.ingredientsHide : dict.guided.ingredientsShow}</span>
              </button>

              <button
                type="button"
                onClick={closeMode}
                aria-label={dict.guided.exit}
                className="grid size-9 place-items-center rounded-full border border-ivory/18 bg-ivory/[0.06] text-ivory/80 hover:border-ivory/40 hover:text-ivory"
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Progress Rail */}
          <div className="frame pt-5">
            <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
              {recipe.steps.map((s, idx) => (
                <button
                  key={s.stepNumber}
                  type="button"
                  onClick={() => setIndex(idx)}
                  aria-label={format(dict.guided.stepOf, { n: idx + 1, total })}
                  className="h-1.5 rounded-full transition-colors duration-[var(--dur-turn)]"
                  style={{
                    backgroundColor:
                      idx < index
                        ? moodHex
                        : idx === index
                          ? "#f5f1e8"
                          : "rgba(245, 241, 232, 0.14)",
                  }}
                />
              ))}
            </div>
          </div>

          {/* Focal Stage */}
          <div className="frame flex flex-1 flex-col justify-center overflow-y-auto py-8">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className={showIngredients ? "lg:col-span-7" : "mx-auto w-full max-w-3xl lg:col-span-12"}>
                {finished ? (
                  <div className="text-center">
                    <span
                      className="mx-auto grid size-14 place-items-center rounded-full text-night"
                      style={{ backgroundColor: moodHex }}
                    >
                      <Sparkles className="size-6" strokeWidth={1.75} aria-hidden />
                    </span>
                    <p className="mt-6 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-medium leading-tight text-ivory">
                      {dict.guided.cheersTitle}
                    </p>
                    <p className="mx-auto mt-4 max-w-[32ch] text-lead text-ivory/72">
                      {dict.guided.cheersBody}
                    </p>
                    <div className="mt-10 flex flex-wrap justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (!logged) {
                            recordDrinkMade(ticketKey);
                            setLogged(true);
                          }
                        }}
                        className={`inline-flex h-12 items-center gap-2 rounded-full border px-6 text-small font-medium transition-colors ${
                          logged
                            ? "border-ivory/30 bg-ivory/14 text-ivory"
                            : "border-ivory/25 bg-ivory/[0.06] text-ivory hover:border-ivory/50 hover:bg-ivory/[0.12]"
                        }`}
                      >
                        {logged ? (
                          <Check className="size-4" strokeWidth={2} aria-hidden />
                        ) : (
                          <Wine className="size-4" strokeWidth={1.75} aria-hidden />
                        )}
                        {logged ? dict.bar.loggedMade : dict.bar.logMade}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIndex(0)}
                        className="inline-flex h-12 items-center gap-2 rounded-full border border-ivory/22 px-5 text-small font-medium text-ivory/85 hover:border-ivory/45 hover:text-ivory"
                      >
                        <RotateCcw className="size-4" strokeWidth={1.75} aria-hidden />
                        {dict.recipe.timerReset}
                      </button>
                      <button
                        type="button"
                        onClick={closeMode}
                        className="inline-flex h-12 items-center gap-2 rounded-full bg-ivory px-7 text-small font-semibold text-night hover:bg-surface"
                      >
                        <Check className="size-4" strokeWidth={2} aria-hidden />
                        {dict.guided.exit}
                      </button>
                    </div>
                  </div>
                ) : activeStep ? (
                  <div>
                    <p className="font-mono text-xs tracking-[0.16em] text-ivory/55 uppercase num">
                      STEP {String(activeStep.stepNumber).padStart(2, "0")} / {String(total).padStart(2, "0")}
                    </p>
                    <p className="mt-5 font-display text-[clamp(1.75rem,3.4vw,3rem)] font-medium leading-[1.3] text-pretty text-ivory">
                      {activeStep.description}
                    </p>
                    {activeStep.tips && (
                      <p className="mt-6 border-l-2 pl-4 text-lead text-ivory/72" style={{ borderColor: moodHex }}>
                        {activeStep.tips}
                      </p>
                    )}
                    {duration && (
                      <FocusedTimer
                        key={`${activeStep.stepNumber}-${duration.seconds}`}
                        seconds={duration.seconds}
                        label={duration.label}
                        labels={{
                          timerStart: dict.recipe.timerStart,
                          timerPause: dict.recipe.timerPause,
                          timerReset: dict.recipe.timerReset,
                          timerDone: dict.recipe.timerDone,
                        }}
                      />
                    )}
                  </div>
                ) : null}
              </div>

              {showIngredients && (
                <aside className="rounded-3xl border border-ivory/14 bg-ivory/[0.04] p-6 lg:col-span-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-xs tracking-[0.14em] text-ivory/60 uppercase">
                      {dict.recipe.ingredients}
                    </p>
                    {onServingsChange && (
                      <div className="inline-flex rounded-full bg-ivory/[0.08] p-0.5">
                        {SERVING_OPTIONS.map((count) => {
                          const on = servings === count;
                          return (
                            <button
                              key={count}
                              type="button"
                              aria-pressed={on}
                              onClick={() => onServingsChange(count)}
                              className={`num rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                                on ? "bg-ivory text-night" : "text-ivory/70 hover:text-ivory"
                              }`}
                            >
                              {format(dict.recipe.servingOption, { n: count })}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <ul className="mt-4 divide-y divide-ivory/10">
                    {recipe.ingredients.map((item, idx) => {
                      const shown = formatMeasure(item.amount, item.unit, measure, servings);
                      const amt = shown.unit ? `${shown.amount} ${shown.unit}` : shown.amount;
                      return (
                        <li key={`${item.name}-${idx}`} className="flex items-baseline justify-between gap-4 py-3 text-small">
                          <span className="text-ivory/92">{item.name}</span>
                          <span className="font-mono text-ivory/70 num">{amt}</span>
                        </li>
                      );
                    })}
                  </ul>
                </aside>
              )}
            </div>
          </div>

          {/* Bottom Controls */}
          {!finished && (
            <div className="frame flex items-center justify-between gap-4 border-t border-ivory/10 py-5">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => setIndex((i) => Math.max(i - 1, 0))}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-ivory/22 px-5 text-small font-medium text-ivory transition-colors hover:border-ivory/45 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
                <span>{dict.guided.prev}</span>
              </button>

              <p className="hidden font-mono text-xs text-ivory/48 sm:block">{dict.guided.keyboardHint}</p>

              <button
                type="button"
                onClick={() => setIndex((i) => i + 1)}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-ivory px-7 text-small font-semibold text-night transition-colors hover:bg-surface"
              >
                <span>{index === total - 1 ? dict.guided.finish : dict.guided.next}</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
              </button>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
