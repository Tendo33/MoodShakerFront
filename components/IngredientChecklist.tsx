"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { Check, Copy, RotateCcw, Sun } from "lucide-react";
import { format } from "@/lib/dictionaries";
import { formatMeasure, MEASURE_KEYS, parseNumericAmount, SERVING_OPTIONS, type Measure } from "@/lib/measures";
import { DUR, EASE_OUT, SPRING_TACTILE, iconSwap, notice } from "@/lib/motion";

const noSubscription = () => () => {};

interface Item {
  name: string;
  amount: string;
  unit: string | null;
  substitute: string | null;
}

/** Architectural Ingredients Ledger with spring segmented controls, completion rail, and drawn SVG checkmarks. */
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
  const wakeSupported = useSyncExternalStore(
    noSubscription,
    () => typeof navigator !== "undefined" && "wakeLock" in navigator,
    () => false,
  );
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
    const onVis = () => {
      if (document.visibilityState === "visible") void acquire();
    };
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
  const allReady = items.length > 0 && done.size === items.length;

  return (
    <div className="mt-5">
      {(scalable || convertible) && (
        <div data-no-print className="flex flex-wrap items-center justify-between gap-3 border-y border-ink/[0.1] py-3">
          {scalable && (
            <div role="group" aria-label={measures.servings} className="flex items-center gap-2.5">
              <span aria-hidden className="eyebrow-mono text-note">{measures.servings}</span>
              <div className="segmented-track inline-flex bg-elevated">
                {SERVING_OPTIONS.map((count) => {
                  const on = servings === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setServings(count)}
                      className={`num relative rounded-[1px] px-2.5 py-1 text-xs font-medium transition-[color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.97] active:duration-[var(--dur-press)] ${
                        on ? "text-elevated" : "text-note hover:text-ink"
                      }`}
                    >
                      {on && (
                        <motion.span
                          layoutId={reduce ? undefined : "serving-thumb"}
                          transition={SPRING_TACTILE}
                          aria-hidden
                          className="absolute inset-0 rounded-[1px] bg-ink"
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
            <div role="group" aria-label={measures.label} className="flex items-center gap-2.5">
              <span aria-hidden className="eyebrow-mono text-note">{measures.label}</span>
              <div className="segmented-track inline-flex bg-elevated">
                {MEASURE_KEYS.map((key) => {
                  const on = measure === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setMeasure(key)}
                      className={`relative rounded-[1px] px-2.5 py-1 text-xs font-medium transition-[color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.97] active:duration-[var(--dur-press)] ${
                        on ? "text-elevated" : "text-note hover:text-ink"
                      }`}
                    >
                      {on && (
                        <motion.span
                          layoutId={reduce ? undefined : "unit-thumb"}
                          transition={SPRING_TACTILE}
                          aria-hidden
                          className="absolute inset-0 rounded-[1px] bg-ink"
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

      <div data-no-print className="mt-3.5 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <AnimatePresence initial={false}>
              {done.size > 0 && (
                <motion.div key="progress" {...notice()} className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-medium num transition-colors duration-[var(--dur-feedback)] ${
                      allReady ? "text-success" : "text-note"
                    }`}
                  >
                    {allReady && <Check className="size-3" strokeWidth={2.2} aria-hidden />}
                    {format(measures.checkedProgress, { done: done.size, total: items.length })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDone(new Set())}
                    className="inline-flex items-center gap-1 text-note transition-[color,scale] duration-[var(--dur-feedback)] hover:text-ink active:scale-95 active:duration-[var(--dur-press)]"
                  >
                    <RotateCcw className="size-3" strokeWidth={1.5} aria-hidden />
                    {measures.resetChecklist}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-2">
            {wakeSupported && (
              <button
                type="button"
                aria-pressed={awake}
                onClick={() => setAwake((v) => !v)}
                className={`inline-flex h-7.5 items-center gap-1.5 rounded-[2px] border px-2.5 text-xs font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] active:duration-[var(--dur-press)] ${
                  awake
                    ? "border-ink bg-ink text-elevated"
                    : "border-ink/18 bg-elevated text-ink/80 hover:border-ink/45 hover:text-ink"
                }`}
              >
                <Sun className="size-3" strokeWidth={1.5} aria-hidden />
                <span>{awake ? measures.awakeOn : measures.keepAwake}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void copyList()}
              className="inline-flex h-7.5 items-center gap-1.5 rounded-[2px] border border-ink/18 bg-elevated px-2.5 text-xs font-medium text-ink/80 transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] hover:border-ink/45 hover:text-ink active:scale-[0.97] active:duration-[var(--dur-press)]"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={copied ? "ok" : "copy"}
                  {...iconSwap()}
                  className="inline-flex items-center gap-1.5"
                >
                  {copied ? <Check className="size-3 text-success" strokeWidth={2} aria-hidden /> : <Copy className="size-3" strokeWidth={1.5} aria-hidden />}
                  <span>{copied ? measures.ingredientsCopied : measures.copyIngredients}</span>
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {done.size > 0 && (
            <motion.div key="rail" {...notice()} className="h-[2px] w-full overflow-hidden bg-ink/[0.1]" aria-hidden>
              <div
                className={`h-full w-full origin-left transition-[transform,background-color] duration-[var(--dur-turn)] ease-out ${
                  allReady ? "bg-success" : "bg-ink"
                }`}
                style={{ transform: `scaleX(${done.size / items.length})` }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <ul className="mt-4 divide-y divide-ink/[0.1] border-y border-ink/[0.12]">
        {items.map((item, index) => {
          const checked = done.has(index);
          const shown = formatMeasure(item.amount, item.unit, measure, servings);
          const displayAmount = shown.unit ? `${shown.amount} ${shown.unit}` : shown.amount;
          const strike = `line-through transition-[color,text-decoration-color] duration-[var(--dur-feedback)] ease-out ${
            checked ? "text-ink/38 decoration-ink/30" : "text-ink decoration-transparent"
          }`;

          return (
            <li key={`${item.name}-${index}`}>
              <label className="flex min-h-14 cursor-pointer items-start justify-between gap-4 py-3.5 transition-colors hover:bg-elevated/65">
                <span className="flex min-w-0 items-start gap-3.5">
                  <span className="relative mt-0.5 size-4.5 shrink-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(index)}
                      className="peer absolute inset-0 z-10 size-full cursor-pointer appearance-none rounded-[2px] opacity-0"
                    />
                    <span
                      aria-hidden
                      className={`pointer-events-none grid size-full place-items-center rounded-[2px] border transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] ease-out peer-active:scale-90 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink ${
                        checked ? "border-ink bg-ink" : "border-ink/35 bg-elevated"
                      }`}
                    >
                      <svg viewBox="0 0 10 10" className="size-2.5 text-elevated">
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
                    {item.substitute && (
                      <span className="mt-0.5 block text-xs text-note">
                        {substituteLabel} {item.substitute}
                      </span>
                    )}
                  </span>
                </span>
                <motion.span
                  key={displayAmount}
                  initial={reduce ? false : { opacity: 0.45, y: -2 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                  className={`num shrink-0 pt-0.5 text-end font-mono text-[0.8125rem] font-medium leading-snug ${strike}`}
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
