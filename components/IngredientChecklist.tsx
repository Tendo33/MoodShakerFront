"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as motion from "motion/react-client";
import { AnimatePresence } from "motion/react";
import NumberFlow from "@number-flow/react";
import { Check, Copy, Printer, RotateCcw, Sun } from "lucide-react";
import { Tabs, TabsList, TabsTab } from "@/components/ui/tabs";
import { toastManager } from "@/components/ui/toast";
import { format } from "@/lib/dictionaries";
import {
  estimatePourVolume,
  formatMeasure,
  MEASURE_KEYS,
  parseNumericAmount,
  SERVING_OPTIONS,
  type Measure,
} from "@/lib/measures";
import { iconSwap, notice } from "@/lib/motion";

const noSubscription = () => () => {};

interface Item {
  name: string;
  amount: string;
  unit: string | null;
  substitute: string | null;
}

/**
 * COSMOS BAR Ingredient Checklist:
 * - coss ui Tabs segmented pill controls for 1×/2×/4× and ml/oz/tbsp
 * - Mechanical @number-flow/react rolling digits for numeric measures
 * - Tactile rounded-square checkbox with drawn SVG checkmark on the feedback clock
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
    estimatedVolume: string;
    printRecipe: string;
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
      if (!active || document.visibilityState !== "visible") return;
      if (sentinelRef.current && !sentinelRef.current.released) return;
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        if (!active) return sentinel.release();
        sentinelRef.current = sentinel;
        sentinel.addEventListener(
          "release",
          () => {
            if (sentinelRef.current === sentinel) sentinelRef.current = null;
          },
          { once: true },
        );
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
      toastManager.add({ title: measures.ingredientsCopied, type: "success" });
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
  const estVolume = estimatePourVolume(items, measure, servings);

  return (
    <div className="mt-4">
      {(scalable || convertible) && (
        <div data-no-print className="flex flex-wrap items-center justify-between gap-2.5 pb-3.5">
          {scalable && (
            <Tabs value={String(servings)} onValueChange={(v) => setServings(Number(v))}>
              <TabsList aria-label={measures.servings} className="rounded-full bg-surface p-0.5">
                {SERVING_OPTIONS.map((count) => (
                  <TabsTab key={count} value={String(count)} size="sm" className="num rounded-full px-2.5 text-xs">
                    {format(measures.servingOption, { n: count })}
                  </TabsTab>
                ))}
              </TabsList>
            </Tabs>
          )}

          {convertible && (
            <Tabs value={measure} onValueChange={(v) => setMeasure(v as Measure)}>
              <TabsList aria-label={measures.label} className="rounded-full bg-surface p-0.5">
                {MEASURE_KEYS.map((key) => (
                  <TabsTab key={key} value={key} size="sm" className="rounded-full px-2.5 text-xs">
                    {measures[key]}
                  </TabsTab>
                ))}
              </TabsList>
            </Tabs>
          )}
        </div>
      )}

      <div data-no-print className="space-y-2.5 text-xs">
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
                    {allReady && <Check className="size-3" strokeWidth={2.25} aria-hidden />}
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
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {estVolume && (
              <span className="font-mono text-[11px] text-note/80 num">
                {format(measures.estimatedVolume, { volume: estVolume })}
              </span>
            )}
            {wakeSupported && (
              <button
                type="button"
                aria-pressed={awake}
                onClick={() => setAwake((v) => !v)}
                className={`inline-flex h-7.5 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] ${
                  awake ? "bg-ink text-white" : "bg-surface text-ink/80 hover:bg-desk hover:text-ink"
                }`}
              >
                <Sun className="size-3" strokeWidth={1.75} aria-hidden />
                <span>{awake ? measures.awakeOn : measures.keepAwake}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void copyList()}
              className="inline-flex h-7.5 items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-medium text-ink/80 transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-desk hover:text-ink active:scale-[0.97]"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={copied ? "ok" : "copy"} {...iconSwap()} className="inline-flex items-center gap-1.5">
                  {copied ? (
                    <Check className="size-3 text-success" strokeWidth={2.25} aria-hidden />
                  ) : (
                    <Copy className="size-3" strokeWidth={1.75} aria-hidden />
                  )}
                  <span>{copied ? measures.ingredientsCopied : measures.copyIngredients}</span>
                </motion.span>
              </AnimatePresence>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              aria-label={measures.printRecipe}
              title={measures.printRecipe}
              className="grid size-7.5 place-items-center rounded-full bg-surface text-ink/75 transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-desk hover:text-ink active:scale-[0.95]"
            >
              <Printer className="size-3" strokeWidth={1.75} aria-hidden />
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {done.size > 0 && (
            <motion.div key="rail" {...notice()} className="h-[3px] w-full overflow-hidden rounded-full bg-surface" aria-hidden>
              <div
                className={`h-full w-full origin-left rounded-full transition-[transform,background-color] duration-[var(--dur-turn)] ease-out ${
                  allReady ? "bg-success" : "bg-ink"
                }`}
                style={{ transform: `scaleX(${done.size / items.length})` }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <ul className="mt-3 divide-y divide-ink/[0.07] border-t border-ink/[0.08]">
        {items.map((item, index) => {
          const checked = done.has(index);
          const shown = formatMeasure(item.amount, item.unit, measure, servings);
          const numericVal = /^\d+(\.\d+)?$/.test(shown.amount.trim()) ? Number(shown.amount.trim()) : null;
          const strike = `line-through transition-[color,text-decoration-color] duration-[var(--dur-feedback)] ease-out ${
            checked ? "text-ink/38 decoration-ink/30" : "text-ink decoration-transparent"
          }`;

          return (
            <li key={`${item.name}-${index}`}>
              <label className="flex min-h-13.5 cursor-pointer items-start justify-between gap-4 rounded-xl px-1.5 py-3.5 transition-colors hover:bg-surface/65">
                <span className="flex min-w-0 items-start gap-3">
                  <span className="relative mt-0.5 size-4.5 shrink-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(index)}
                      className="peer absolute inset-0 z-10 size-full cursor-pointer appearance-none rounded-[5px] opacity-0"
                    />
                    <span
                      aria-hidden
                      className={`pointer-events-none grid size-full place-items-center rounded-[5px] border-[1.5px] transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] ease-out peer-active:scale-90 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink ${
                        checked ? "border-ink bg-ink" : "border-ink/20 bg-white"
                      }`}
                    >
                      <svg viewBox="0 0 10 10" className="size-2.5 text-white">
                        <path
                          d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.75"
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
                <span
                  className={`num inline-flex shrink-0 items-baseline gap-1 pt-0.5 text-end font-mono text-[0.8125rem] font-medium leading-snug ${strike}`}
                >
                  {numericVal !== null ? (
                    <NumberFlow value={numericVal} format={{ maximumFractionDigits: 2 }} />
                  ) : (
                    <span>{shown.amount}</span>
                  )}
                  {shown.unit ? <span>{shown.unit}</span> : null}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
