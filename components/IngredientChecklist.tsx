"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { Check, Copy, RotateCcw, Sun } from "lucide-react";
import { format } from "@/lib/dictionaries";
import { formatMeasure, MEASURE_KEYS, parseNumericAmount, SERVING_OPTIONS, type Measure } from "@/lib/measures";
import { DUR, EASE_IN, EASE_OUT, notice } from "@/lib/motion";

const noSubscription = () => () => {};

interface Item {
  name: string;
  amount: string;
  unit: string | null;
  substitute: string | null;
}

/** Apple-style Home-Bar Ingredients Checklist with sliding segmented controls, quantity tick motion, and drawn checkmarks. */
export function IngredientChecklist({
  drinkName,
  items,
  substituteLabel,
  measures,
  servings: controlledServings,
  onServingsChange,
  measure: controlledMeasure,
  onMeasureChange,
}: {
  drinkName?: string;
  items: Item[];
  substituteLabel: string;
  servings?: number;
  onServingsChange?: (servings: number) => void;
  measure?: Measure;
  onMeasureChange?: (measure: Measure) => void;
  measures: Record<Measure | "label", string> & {
    servings: string;
    servingOption: string;
    checkedProgress: string;
    resetChecklist: string;
    copyIngredients: string;
    ingredientsCopied: string;
    keepAwake: string;
    awakeOn: string;
  };
}) {
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const [localMeasure, setLocalMeasure] = useState<Measure>("as-written");
  const [localServings, setLocalServings] = useState<number>(1);
  const measure = controlledMeasure ?? localMeasure;
  const setMeasure = onMeasureChange ?? setLocalMeasure;
  const servings = controlledServings ?? localServings;
  const setServings = onServingsChange ?? setLocalServings;
  const [copied, setCopied] = useState(false);
  const wakeSupported = useSyncExternalStore(noSubscription, () => typeof navigator !== "undefined" && "wakeLock" in navigator, () => false);
  const [awake, setAwake] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!awake) {
      void sentinelRef.current?.release().catch(() => undefined);
      sentinelRef.current = null;
      return;
    }
    let active = true;
    const acquire = async () => {
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        if (!active) return sentinel.release();
        sentinelRef.current = sentinel;
      } catch {
        if (active) setAwake(false);
      }
    };
    void acquire();
    const onVis = () => { if (document.visibilityState === "visible") void acquire(); };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVis);
      void sentinelRef.current?.release().catch(() => undefined);
      sentinelRef.current = null;
    };
  }, [awake]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyList() {
    const lines = items.map((item) => {
      const shown = formatMeasure(item.amount, item.unit, measure, servings);
      return `• ${item.name} — ${shown.unit ? `${shown.amount} ${shown.unit}` : shown.amount}`;
    });
    const header = drinkName ? `${drinkName} (${format(measures.servingOption, { n: servings })})\n` : "";
    try {
      await navigator.clipboard.writeText(`${header}${lines.join("\n")}`);
      setCopied(true);
    } catch {
      // Clipboard may be restricted.
    }
  }

  function toggle(index: number) {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  const convertible = items.some((i) => /^(ml|cl)$/i.test(i.unit ?? ""));
  const scalable = items.some((i) => parseNumericAmount(i.amount) !== null);

  return (
    <div className="mt-5">
      {(scalable || convertible) && (
        <div data-no-print className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-surface p-2.5">
          {scalable && (
            <div role="group" aria-label={measures.servings} className="flex items-center gap-2">
              <span aria-hidden className="pl-1.5 text-xs font-medium text-note">{measures.servings}</span>
              <div className="segmented-track inline-flex">
                {SERVING_OPTIONS.map((count) => {
                  const on = servings === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setServings(count)}
                      className={`num relative rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-[var(--dur-feedback)] ease-out ${
                        on ? "text-ink" : "text-note hover:text-ink"
                      }`}
                    >
                      {on && (
                        <motion.span
                          layoutId={reduce ? undefined : "serving-thumb"}
                          transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                          aria-hidden
                          className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.1)] ring-1 ring-black/[0.04]"
                        />
                      )}
                      <span className="relative z-10">{format(measures.servingOption, { n: count })}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {convertible && (
            <div role="group" aria-label={measures.label} className="flex items-center gap-2">
              <span aria-hidden className="pl-1.5 text-xs font-medium text-note">{measures.label}</span>
              <div className="segmented-track inline-flex">
                {MEASURE_KEYS.map((key) => {
                  const on = measure === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setMeasure(key)}
                      className={`relative rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-[var(--dur-feedback)] ease-out ${
                        on ? "text-ink" : "text-note hover:text-ink"
                      }`}
                    >
                      {on && (
                        <motion.span
                          layoutId={reduce ? undefined : "unit-thumb"}
                          transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                          aria-hidden
                          className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.1)] ring-1 ring-black/[0.04]"
                        />
                      )}
                      <span className="relative z-10">{measures[key]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <div data-no-print className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <div className="flex items-center gap-3">
          <AnimatePresence initial={false}>
            {done.size > 0 && (
              <motion.div key="progress" {...notice()} className="flex items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1 font-medium num transition-colors duration-[var(--dur-feedback)] ${
                    done.size === items.length ? "rounded-full bg-success px-2.5 py-0.5 text-white" : "text-note"
                  }`}
                >
                  {done.size === items.length && <Check className="size-3" strokeWidth={2.2} aria-hidden />}
                  {format(measures.checkedProgress, { done: done.size, total: items.length })}
                </span>
                <button
                  type="button"
                  onClick={() => setDone(new Set())}
                  className="inline-flex items-center gap-1 text-note transition-colors hover:text-ink"
                >
                  <RotateCcw className="size-3" strokeWidth={1.65} aria-hidden />
                  {measures.resetChecklist}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="flex items-center gap-1.5">
          {wakeSupported && (
            <button
              type="button"
              aria-pressed={awake}
              onClick={() => setAwake((v) => !v)}
              className={`inline-flex h-7.5 items-center gap-1.5 rounded-full px-3 font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.96] active:duration-[var(--dur-press)] ${
                awake ? "bg-ink text-white" : "bg-surface text-ink/75 hover:bg-desk hover:text-ink"
              }`}
            >
              <Sun className="size-3" strokeWidth={1.75} aria-hidden />
              <span>{awake ? measures.awakeOn : measures.keepAwake}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void copyList()}
            className="inline-flex h-7.5 items-center gap-1.5 rounded-full bg-surface px-3 font-medium text-ink/75 transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-desk hover:text-ink active:scale-[0.96] active:duration-[var(--dur-press)]"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={copied ? "ok" : "copy"}
                initial={reduce ? false : { opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8, transition: { duration: DUR.exit, ease: EASE_IN } }}
                transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                className="inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="size-3 text-success" strokeWidth={2.2} aria-hidden /> : <Copy className="size-3" strokeWidth={1.75} aria-hidden />}
                <span>{copied ? measures.ingredientsCopied : measures.copyIngredients}</span>
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </div>

      <ul className="mt-3 divide-y divide-black/[0.07] border-t border-black/[0.08]">
        {items.map((item, index) => {
          const checked = done.has(index);
          const shown = formatMeasure(item.amount, item.unit, measure, servings);
          const displayAmount = shown.unit ? `${shown.amount} ${shown.unit}` : shown.amount;
          const strike = `line-through transition-[color,text-decoration-color] duration-[var(--dur-feedback)] ease-out ${
            checked ? "text-ink/38 decoration-ink/30" : "text-ink decoration-transparent"
          }`;

          return (
            <li key={`${item.name}-${index}`}>
              <label className="-mx-2 flex min-h-14 cursor-pointer items-start justify-between gap-4 rounded-[14px] px-2 py-3.5 transition-colors hover:bg-surface/75">
                <span className="flex min-w-0 items-start gap-3.5">
                  <span className="relative mt-0.5 size-5 shrink-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(index)}
                      className="peer absolute inset-0 z-10 size-full cursor-pointer appearance-none rounded-full opacity-0"
                    />
                    <span
                      aria-hidden
                      className={`pointer-events-none grid size-full place-items-center rounded-full border transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] ease-out peer-active:scale-90 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand ${
                        checked ? "border-brand bg-brand" : "border-black/22 bg-white"
                      }`}
                    >
                      <svg viewBox="0 0 10 10" className="size-3 text-white">
                        <path
                          d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className={`[stroke-dasharray:10] transition-[stroke-dashoffset] duration-[var(--dur-feedback)] ease-out ${
                            checked ? "[stroke-dashoffset:0]" : "[stroke-dashoffset:10]"
                          }`}
                        />
                      </svg>
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className={`block font-medium leading-snug ${strike}`}>{item.name}</span>
                    {item.substitute && <span className="mt-0.5 block text-xs text-note">{substituteLabel} {item.substitute}</span>}
                  </span>
                </span>
                <motion.span
                  key={displayAmount}
                  initial={reduce ? false : { opacity: 0.45, y: -2 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                  className={`num shrink-0 pt-0.5 text-end text-small font-medium leading-snug ${strike}`}
                >
                  {displayAmount}
                </motion.span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
