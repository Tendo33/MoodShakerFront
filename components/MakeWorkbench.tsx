"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Wine } from "lucide-react";
import { GuidedMixMode } from "@/components/GuidedMixMode";
import { IngredientChecklist } from "@/components/IngredientChecklist";
import { MethodSteps } from "@/components/MethodSteps";
import { recordDrinkMade, saveTastingNote, useTastingLog } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import type { Measure } from "@/lib/measures";
import { iconSwap, notice, numberTick } from "@/lib/motion";

/**
 * Architectural Home-Bar Make Workbench: 12-column hairline ledger, synced
 * servings/units across checklist and Guided Mix Mode, numeric pour counter,
 * and zero-jump local Personal Bar Diary.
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
    <div className="sheet mt-14 sm:mt-20">
      <div className="grid items-start gap-12 border-t border-ink/[0.14] pt-10 lg:grid-cols-12 lg:gap-0 lg:pt-12">
        {/* Left Ledger: Ingredients, Tools & Private Bar Diary */}
        <div className="lg:col-span-5 lg:border-r lg:border-ink/[0.12] lg:pr-10">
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
            <section className="mt-10 border-t border-ink/[0.12] pt-8" aria-labelledby="tools-heading">
              <h2 id="tools-heading" className="eyebrow-mono text-note">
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

          {/* Local Personal Bar Diary */}
          <section
            data-no-print
            className="mt-10 border border-ink/[0.12] bg-elevated p-5"
            aria-labelledby="bar-diary-heading"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="bar-diary-heading" className="eyebrow-mono text-note">
                {bar.tastingNoteLabel}
              </h2>
              <button
                type="button"
                onClick={() => recordDrinkMade(ticketKey)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-[2px] border px-3 text-xs font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] active:duration-[var(--dur-press)] ${
                  madeCount > 0
                    ? "border-ink bg-ink text-elevated hover:bg-brand-hover"
                    : "border-ink/22 bg-canvas text-ink hover:border-ink/48 hover:bg-surface"
                }`}
              >
                <AnimatePresence initial={false} mode="wait">
                  <motion.span key={madeCount > 0 ? "done" : "idle"} {...iconSwap()} className="inline-flex">
                    {madeCount > 0 ? (
                      <Check className="size-3" strokeWidth={2} aria-hidden />
                    ) : (
                      <Wine className="size-3 text-note" strokeWidth={1.5} aria-hidden />
                    )}
                  </motion.span>
                </AnimatePresence>
                <span className="inline-flex overflow-hidden num">
                  <AnimatePresence initial={false} mode="popLayout">
                    <motion.span key={madeCount} {...numberTick(1)} className="inline-block">
                      {madeCount > 0 ? format(bar.madeCount, { n: madeCount }) : bar.madeIt}
                    </motion.span>
                  </AnimatePresence>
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
              className="mt-3.5 w-full resize-none rounded-[2px] border border-ink/18 bg-canvas px-3.5 py-2.5 text-small text-ink transition-[border-color,background-color,box-shadow] duration-[var(--dur-feedback)] placeholder:text-note/70 focus:border-ink focus:bg-elevated focus-visible:ring-1 focus-visible:ring-ink focus:outline-none"
            />
            <div className="mt-1.5 min-h-4" role="status" aria-live="polite">
              <AnimatePresence initial={false}>
                {savedFlash && (
                  <motion.p key="saved" {...notice()} className="text-xs text-note">
                    {bar.noteSaved}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </section>
        </div>

        {/* Right Ledger: Method & Guided Focus Mode */}
        <section className="lg:col-span-7 lg:pl-12" aria-labelledby="method-heading">
          <div className="flex flex-wrap items-center justify-between gap-4">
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
              resetSteps: t.resetSteps,
            }}
          />
        </section>
      </div>
    </div>
  );
}
