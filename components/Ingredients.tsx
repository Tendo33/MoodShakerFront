"use client";

import { useCallback, useState } from "react";
import { Printer, Sun } from "lucide-react";
import { AmountRow } from "@/components/AmountRow";
import { CopyButton } from "@/components/CopyButton";
import { Segment } from "@/components/Segment";
import { Button } from "@/components/ui/button";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe-view";
import { estimatePourVolume, formatMeasure, MEASURE_KEYS, parseNumericAmount, SERVING_OPTIONS, type Measure } from "@/lib/measures";
import { useVisitState } from "@/lib/visit-state";
import { useWakeLock, useWakeLockSupported } from "@/lib/wake-lock";

const NONE: ReadonlySet<number> = new Set();

/** What to put out, scaled to how many glasses, in the units of the kitchen it is made in. */
export function Ingredients({
  visitKey,
  recipe,
  servings,
  onServings,
  measure,
  onMeasure,
  t,
}: {
  visitKey: string;
  recipe: RecipeView;
  servings: number;
  onServings: (servings: number) => void;
  measure: Measure;
  onMeasure: (measure: Measure) => void;
  t: Dictionary["recipe"];
}) {
  const items = recipe.ingredients;
  const [ready, setReady] = useVisitState<ReadonlySet<number>>(`${visitKey}:ready`, NONE);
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

  function copy() {
    const lines = items.map((item) => {
      const { amount, unit } = formatMeasure(item.amount, item.unit, measure, servings);
      return `${item.name} ${[amount, unit].filter(Boolean).join(" ")}`;
    });
    return navigator.clipboard.writeText([`${recipe.name} (${format(t.servingOption, { n: servings })})`, ...lines].join("\n"));
  }

  return (
    <section aria-labelledby="ingredients-heading" className="mt-11">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <h2 id="ingredients-heading" className="text-section">{t.ingredients}</h2>
        <div data-no-print className="flex flex-wrap gap-x-4 gap-y-2">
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

      <ul className="amounts mt-3">
        {items.map((item, index) => {
          const { amount, unit } = formatMeasure(item.amount, item.unit, measure, servings);
          return (
            <AmountRow
              key={`${item.name}-${index}`}
              amount={amount}
              unit={unit}
              className="group relative transition-colors duration-(--dur-feedback) has-checked:text-note"
              name={
                <label className="flex items-baseline gap-3 after:absolute after:inset-0">
                  <input
                    type="checkbox"
                    checked={ready.has(index)}
                    onChange={() => toggle(index)}
                    data-no-print
                    className="tick"
                  />
                  <span>
                    <span className="group-has-checked:line-through">{item.name}</span>
                    {item.substitute && (
                      <span className="block text-sm text-note">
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

      <div data-no-print className="-ms-3 mt-2 flex flex-wrap items-center gap-x-1 max-[760px]:-ms-2 max-[760px]:gap-x-0">
        <CopyButton variant="ghost" className="px-3 max-[760px]:px-2" label={t.copyIngredients} copied={t.ingredientsCopied} failed={t.copyFailed} copy={copy} />
        {canStayAwake && (
          <Button variant={awake ? "default" : "ghost"} size="sm" className="px-3 max-[760px]:px-2" aria-pressed={awake} onClick={() => setAwake(!awake)}>
            <Sun aria-hidden />
            {awake ? t.awakeOn : t.keepAwake}
          </Button>
        )}
        <Button variant="ghost" size="sm" className="px-3 max-[760px]:px-2" onClick={() => window.print()}>
          <Printer aria-hidden />
          {t.print}
        </Button>
      </div>
      <p className="mt-1 text-sm text-note" role="status">
        {volume && format(t.volume, { volume })}
      </p>
      {ready.size > 0 && (
        <p data-no-print className="flex flex-wrap items-center gap-x-4 text-sm">
          <span className="num">{format(t.checked, { done: ready.size, total: items.length })}</span>
          <Button variant="link" size="inline" onClick={() => setReady(new Set())}>
            {t.resetChecklist}
          </Button>
        </p>
      )}
    </section>
  );
}
