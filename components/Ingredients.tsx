"use client";

import NumberFlow from "@number-flow/react";
import { useCallback, useState } from "react";
import { Copy, Printer, Sun } from "lucide-react";
import { AmountRow } from "@/components/AmountRow";
import { Segment } from "@/components/Segment";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/toast";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import { estimatePourVolume, formatMeasure, MEASURE_KEYS, parseNumericAmount, SERVING_OPTIONS, type Measure } from "@/lib/measures";
import { useWakeLock, useWakeLockSupported } from "@/lib/wake-lock";

/** An amount that rolls to its new value when servings or units change. */
export function MeasuredAmount({ value }: { value: string }) {
  return /^\d+(?:\.\d+)?$/.test(value) ? <NumberFlow value={Number(value)} format={{ maximumFractionDigits: 2 }} /> : value;
}

/** What to put out, scaled to how many glasses, in the units of the kitchen it is made in. */
export function Ingredients({
  recipe,
  servings,
  onServings,
  measure,
  onMeasure,
  t,
}: {
  recipe: RecipeView;
  servings: number;
  onServings: (servings: number) => void;
  measure: Measure;
  onMeasure: (measure: Measure) => void;
  t: Dictionary["recipe"];
}) {
  const items = recipe.ingredients;
  const [ready, setReady] = useState<ReadonlySet<number>>(new Set());
  const [awake, setAwake] = useState(false);
  const canStayAwake = useWakeLockSupported();
  useWakeLock(awake, useCallback(() => setAwake(false), []));

  const scalable = items.some((item) => parseNumericAmount(item.amount) !== null);
  const convertible = items.some((item) => /^(ml|cl)$/i.test(item.unit ?? ""));
  const volume = estimatePourVolume(items, measure, servings);

  function toggle(index: number) {
    const next = new Set(ready);
    if (!next.delete(index)) next.add(index);
    setReady(next);
  }

  async function copy() {
    const lines = items.map((item) => {
      const { amount, unit } = formatMeasure(item.amount, item.unit, measure, servings);
      return `${item.name} ${[amount, unit].filter(Boolean).join(" ")}`;
    });
    try {
      await navigator.clipboard.writeText([`${recipe.name} (${format(t.servingOption, { n: servings })})`, ...lines].join("\n"));
      toastManager.add({ title: t.ingredientsCopied, type: "success" });
    } catch {
      // Refused clipboard access: the list is right there to read.
    }
  }

  return (
    <section aria-labelledby="ingredients-heading" className="mt-11">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <h2 id="ingredients-heading" className="text-[28px]">{t.ingredients}</h2>
        <div data-no-print className="flex flex-wrap gap-x-4">
          {scalable && (
            <Segment
              label={t.servings}
              value={servings}
              onChange={onServings}
              options={SERVING_OPTIONS.map((n) => ({ value: n, label: format(t.servingOption, { n }) }))}
            />
          )}
          {convertible && (
            <Segment label={t.measure} value={measure} onChange={onMeasure} options={MEASURE_KEYS.map((key) => ({ value: key, label: t.measures[key] }))} />
          )}
        </div>
      </div>

      <ul className="mt-3">
        {items.map((item, index) => {
          const { amount, unit } = formatMeasure(item.amount, item.unit, measure, servings);
          return (
            <AmountRow
              key={`${item.name}-${index}`}
              amount={<MeasuredAmount value={amount} />}
              unit={unit}
              className="has-checked:text-note has-checked:line-through"
              name={
                <label className="flex items-baseline gap-3">
                  <input
                    type="checkbox"
                    checked={ready.has(index)}
                    onChange={() => toggle(index)}
                    data-no-print
                    className="size-5 shrink-0 translate-y-0.5 cursor-pointer accent-ink"
                  />
                  <span>
                    {item.name}
                    {item.substitute && (
                      <span className="block text-[15px] text-note">
                        {t.substitute}{/[\u3400-\u9fff]/.test(item.substitute) ? "" : " "}{item.substitute}
                      </span>
                    )}
                  </span>
                </label>
              }
            />
          );
        })}
      </ul>

      <div data-no-print className="mt-2 flex flex-wrap items-center gap-x-1">
        <Button variant="ghost" size="sm" className="px-3" onClick={() => void copy()}>
          <Copy aria-hidden />
          {t.copyIngredients}
        </Button>
        {canStayAwake && (
          <Button variant={awake ? "default" : "ghost"} size="sm" className="px-3" aria-pressed={awake} onClick={() => setAwake(!awake)}>
            <Sun aria-hidden />
            {awake ? t.awakeOn : t.keepAwake}
          </Button>
        )}
        <Button variant="ghost" size="sm" className="px-3" onClick={() => window.print()}>
          <Printer aria-hidden />
          {t.print}
        </Button>
      </div>
      <p className="mt-1 text-[15px] text-note" role="status">
        {volume && format(t.volume, { volume })}
      </p>
      {ready.size > 0 && (
        <p data-no-print className="flex flex-wrap items-center gap-x-4 text-[15px]">
          <span className="num">{format(t.checked, { done: ready.size, total: items.length })}</span>
          <Button variant="link" size="inline" className="text-[15px]" onClick={() => setReady(new Set())}>
            {t.resetChecklist}
          </Button>
        </p>
      )}
    </section>
  );
}
