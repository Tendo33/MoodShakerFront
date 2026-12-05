"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Copy, RotateCcw, Sun } from "lucide-react";
import { format } from "@/lib/dictionaries";
import {
  formatMeasure,
  MEASURE_KEYS,
  parseNumericAmount,
  SERVING_OPTIONS,
  type Measure,
} from "@/lib/measures";

const noSubscription = () => () => {};

interface Item {
  name: string;
  amount: string;
  unit: string | null;
  substitute: string | null;
}

/**
 * Home-bar Make Mode ingredients workbench: scale servings (1x / 2x / 4x),
 * switch volume units (as written / oz / tbsp), and tick off ingredients as you pour.
 */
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
        if (!active) {
          await sentinel.release();
          return;
        }
        sentinelRef.current = sentinel;
      } catch {
        if (active) setAwake(false);
      }
    };

    void acquire();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void acquire();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibility);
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
      const amt = shown.unit ? `${shown.amount} ${shown.unit}` : shown.amount;
      return `• ${item.name} — ${amt}`;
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
    setDone((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  const convertible = items.some((item) => /^(ml|cl)$/i.test(item.unit ?? ""));
  const scalable = items.some((item) => parseNumericAmount(item.amount) !== null);

  return (
    <div className="mt-5">
      {/* Compact Make-Mode Control Bar */}
      {(scalable || convertible) && (
        <div data-no-print className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface/80 p-2.5">
          {scalable && (
            <div role="group" aria-label={measures.servings} className="flex items-center gap-2">
              <span aria-hidden className="pl-1.5 text-xs font-medium text-note">
                {measures.servings}
              </span>
              <div className="inline-flex rounded-full bg-ink/[0.06] p-0.5">
                {SERVING_OPTIONS.map((count) => {
                  const on = servings === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setServings(count)}
                      className={`num rounded-full px-2.5 py-1 text-xs font-medium transition-[background-color,color,box-shadow] duration-[var(--dur-feedback)] ease-out ${
                        on
                          ? "bg-elevated text-ink shadow-[0_1px_3px_rgba(17,17,16,0.1)]"
                          : "text-note hover:text-ink"
                      }`}
                    >
                      {format(measures.servingOption, { n: count })}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {convertible && (
            <div role="group" aria-label={measures.label} className="flex items-center gap-2">
              <span aria-hidden className="pl-1.5 text-xs font-medium text-note">
                {measures.label}
              </span>
              <div className="inline-flex rounded-full bg-ink/[0.06] p-0.5">
                {MEASURE_KEYS.map((key) => {
                  const on = measure === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setMeasure(key)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition-[background-color,color,box-shadow] duration-[var(--dur-feedback)] ease-out ${
                        on
                          ? "bg-elevated text-ink shadow-[0_1px_3px_rgba(17,17,16,0.1)]"
                          : "text-note hover:text-ink"
                      }`}
                    >
                      {measures[key]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Progress, Reset, Wake Lock & One-Click Copy Scaled List */}
      <div data-no-print className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <div className="flex items-center gap-3">
          {done.size > 0 && (
            <>
              <span
                className={`inline-flex items-center gap-1 font-mono num transition-colors ${
                  done.size === items.length
                    ? "rounded-full bg-ink px-2.5 py-0.5 text-ivory"
                    : "text-note"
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
                <RotateCcw className="size-3" strokeWidth={1.75} aria-hidden />
                {measures.resetChecklist}
              </button>
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {wakeSupported && (
            <button
              type="button"
              aria-pressed={awake}
              onClick={() => setAwake((value) => !value)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition-colors ${
                awake
                  ? "bg-ink text-bone"
                  : "text-note hover:bg-surface hover:text-ink"
              }`}
            >
              <Sun className="size-3" strokeWidth={1.75} aria-hidden />
              <span>{awake ? measures.awakeOn : measures.keepAwake}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void copyList()}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium text-note transition-colors hover:bg-surface hover:text-ink"
          >
            {copied ? (
              <Check className="size-3 text-success" strokeWidth={2.2} aria-hidden />
            ) : (
              <Copy className="size-3" strokeWidth={1.75} aria-hidden />
            )}
            <span>{copied ? measures.ingredientsCopied : measures.copyIngredients}</span>
          </button>
        </div>
      </div>

      {/* Open-Air Editorial Ingredient Ledger (ZERO outer card soup) */}
      <ul className="mt-3 divide-y divide-ink/10 border-t border-ink/12">
        {items.map((item, index) => {
          const checked = done.has(index);
          const shown = formatMeasure(item.amount, item.unit, measure, servings);
          const displayAmount = shown.unit ? `${shown.amount} ${shown.unit}` : shown.amount;
          const strike = `line-through transition-[color,text-decoration-color] duration-[var(--dur-feedback)] ease-out ${
            checked ? "text-ink/40 decoration-ink/35" : "text-ink decoration-transparent"
          }`;

          return (
            <li key={`${item.name}-${index}`}>
              <label className="flex min-h-14 cursor-pointer items-start justify-between gap-4 py-3.5 transition-colors hover:bg-surface/45">
                <span className="flex min-w-0 items-start gap-3.5">
                  <span className="relative mt-0.5 size-5 shrink-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(index)}
                      className="peer absolute inset-0 z-10 size-full cursor-pointer appearance-none rounded-md opacity-0"
                    />
                    <span
                      aria-hidden
                      className={`pointer-events-none grid size-full place-items-center rounded-md border transition-[background-color,border-color] duration-[var(--dur-feedback)] ease-out peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand ${
                        checked ? "border-ink bg-ink" : "border-ink/25 bg-canvas"
                      }`}
                    >
                      <svg viewBox="0 0 10 10" className="size-3 text-bone">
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
                    {item.substitute ? (
                      <span className="mt-1 block text-xs text-note">
                        {substituteLabel} {item.substitute}
                      </span>
                    ) : null}
                  </span>
                </span>
                <span
                  className={`num shrink-0 pt-0.5 text-end font-mono text-small font-medium leading-snug ${strike}`}
                >
                  {displayAmount}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
