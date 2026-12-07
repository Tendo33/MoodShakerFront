"use client";

import { useEffect, useState } from "react";
import { Check, Wine } from "lucide-react";
import { GuidedMixMode } from "@/components/GuidedMixMode";
import { IngredientChecklist } from "@/components/IngredientChecklist";
import { MethodSteps } from "@/components/MethodSteps";
import { recordDrinkMade, saveTastingNote, useTastingLog } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import type { Measure } from "@/lib/measures";

/**
 * Unified Home-Bar Make Workbench: lifts servings (1×/2×/4×) and volume unit
 * state so IngredientChecklist and Full-Screen GuidedMixMode always stay in
 * sync, and anchors a quiet Apple Notes-style Personal Bar Diary below.
 */
export function MakeWorkbench({
  ticketKey,
  recipe,
  mood,
  dict,
}: {
  ticketKey: string;
  recipe: RecipeView;
  mood: Mood | null;
  dict: Pick<Dictionary, "recipe" | "guided" | "bar">;
}) {
  const { recipe: t, bar } = dict;
  const [servings, setServings] = useState<number>(1);
  const [measure, setMeasure] = useState<Measure>("as-written");

  const log = useTastingLog();
  const entry = log[ticketKey];
  const madeCount = entry?.madeCount ?? 0;

  const [draftNote, setDraftNote] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  const noteValue = draftNote ?? entry?.note ?? "";

  useEffect(() => {
    if (!savedFlash) return;
    const id = window.setTimeout(() => setSavedFlash(false), 1800);
    return () => window.clearTimeout(id);
  }, [savedFlash]);

  function commitNote(nextValue: string) {
    saveTastingNote(ticketKey, nextValue);
    setDraftNote(null);
    if (nextValue.trim()) setSavedFlash(true);
  }

  return (
    <div className="sheet mt-12 sm:mt-16">
      <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="rounded-[28px] bg-white p-6 shadow-[0_2px_16px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] sm:p-8 lg:col-span-5">
          <section aria-labelledby="ingredients-heading">
            <h2 id="ingredients-heading" className="text-section text-ink">
              {t.ingredients}
            </h2>
            <IngredientChecklist
              drinkName={recipe.name}
              items={recipe.ingredients}
              substituteLabel={t.substitute}
              servings={servings}
              onServingsChange={setServings}
              measure={measure}
              onMeasureChange={setMeasure}
              measures={{
                label: t.measure,
                "as-written": t.measureAsWritten,
                oz: t.measureOz,
                tbsp: t.measureTbsp,
                servings: t.servings,
                servingOption: t.servingOption,
                checkedProgress: t.checkedProgress,
                resetChecklist: t.resetChecklist,
                copyIngredients: t.copyIngredients,
                ingredientsCopied: t.ingredientsCopied,
                keepAwake: t.keepAwake,
                awakeOn: t.awakeOn,
              }}
            />
          </section>

          {recipe.tools.length > 0 && (
            <section className="mt-10 border-t border-black/[0.08] pt-8" aria-labelledby="tools-heading">
              <h2 id="tools-heading" className="text-xs font-semibold text-note">
                {t.tools}
              </h2>
              <ul className="mt-4 space-y-2.5 text-small text-ink">
                {recipe.tools.map((tool, index) => (
                  <li key={`${tool.name}-${index}`} className="flex flex-wrap items-baseline gap-1.5">
                    <span className="font-medium">{tool.name}</span>
                    {tool.alternative ? (
                      <span className="text-note">
                        — {t.alternative} {tool.alternative}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Apple Notes-Style Local Personal Bar Diary */}
          <section
            data-no-print
            className="mt-10 rounded-[22px] bg-surface p-5"
            aria-labelledby="bar-diary-heading"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="bar-diary-heading" className="text-xs font-semibold text-note">
                {bar.tastingNoteLabel}
              </h2>
              <button
                type="button"
                onClick={() => recordDrinkMade(ticketKey)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] ${
                  madeCount > 0
                    ? "bg-ink text-white hover:bg-ink/90"
                    : "bg-white text-ink shadow-[0_1px_3px_rgba(0,0,0,0.08)] hover:bg-desk"
                }`}
              >
                {madeCount > 0 ? (
                  <Check className="size-3" strokeWidth={2.2} aria-hidden />
                ) : (
                  <Wine className="size-3 text-note" strokeWidth={1.65} aria-hidden />
                )}
                <span className="num">
                  {madeCount > 0 ? format(bar.madeCount, { n: madeCount }) : bar.madeIt}
                </span>
              </button>
            </div>
            <textarea
              rows={2}
              maxLength={240}
              value={noteValue}
              onChange={(event) => setDraftNote(event.target.value)}
              onBlur={(event) => commitNote(event.target.value)}
              placeholder={bar.tastingNotePlaceholder}
              aria-label={bar.tastingNoteLabel}
              className="mt-3 w-full resize-none rounded-[14px] border border-transparent bg-white px-3.5 py-2.5 text-small text-ink transition-[border-color,box-shadow] duration-[var(--dur-feedback)] placeholder:text-note/70 focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
            <p
              role="status"
              className={`mt-1.5 text-xs text-note transition-opacity duration-[var(--dur-feedback)] ease-out ${
                savedFlash ? "opacity-100" : "h-0 overflow-hidden opacity-0"
              }`}
            >
              {bar.noteSaved}
            </p>
          </section>
        </div>

        <section className="rounded-[28px] bg-white p-6 shadow-[0_2px_16px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] sm:p-8 lg:col-span-7" aria-labelledby="method-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="method-heading" className="text-section text-ink">
              {t.method}
            </h2>
            <GuidedMixMode
              ticketKey={ticketKey}
              recipe={recipe}
              mood={mood}
              servings={servings}
              onServingsChange={setServings}
              measure={measure}
              dict={{ guided: dict.guided, recipe: dict.recipe, bar: dict.bar }}
            />
          </div>
          <MethodSteps
            steps={recipe.steps}
            labels={{
              timerStart: t.timerStart,
              timerPause: t.timerPause,
              timerReset: t.timerReset,
              timerDone: t.timerDone,
              stepDone: t.stepDone,
              stepsProgress: t.stepsProgress,
            }}
          />
        </section>
      </div>
    </div>
  );
}
