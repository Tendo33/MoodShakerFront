"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { Check, Wine } from "lucide-react";
import { GuidedMixMode } from "@/components/GuidedMixMode";
import { IngredientChecklist } from "@/components/IngredientChecklist";
import { MethodSteps } from "@/components/MethodSteps";
import { toastManager } from "@/components/ui/toast";
import { recordDrinkMade, saveTastingNote, useTastingLog } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import type { Measure } from "@/lib/measures";
import { iconSwap, notice } from "@/lib/motion";

/**
 * COSMOS BAR Home-Bar Make Workbench:
 * Clean 12-column optical workspace with synced servings/units across checklist
 * and Guided Mix Mode, rolling pour counter, and Personal Bar Diary card.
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
    if (nextValue.trim()) {
      setSavedFlash(true);
      toastManager.add({ title: bar.noteSaved, type: "success" });
    }
  }

  return (
    <div className="sheet mt-12 sm:mt-16">
      <div className="grid items-start gap-10 border-t border-ink/[0.08] pt-10 lg:grid-cols-12 lg:gap-12">
        {/* Left: Ingredients, Tools & Private Bar Diary */}
        <div className="lg:col-span-5">
          <section aria-labelledby="ingredients-heading">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="ingredients-heading" className="font-editorial text-[1.5rem] font-medium text-ink">
                {t.ingredients}
              </h2>
              <span className="eyebrow-mono text-note/70 num">
                {String(recipe.ingredients.length).padStart(2, "0")}
              </span>
            </div>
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
            <section className="mt-9 border-t border-ink/[0.08] pt-7" aria-labelledby="tools-heading">
              <h2 id="tools-heading" className="eyebrow-mono text-note">
                {t.tools}
              </h2>
              <ul className="mt-3.5 space-y-2 text-small text-ink">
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
            className="mt-9 rounded-[20px] border border-ink/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(18,18,16,0.03)]"
            aria-labelledby="bar-diary-heading"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="bar-diary-heading" className="eyebrow-mono text-note">
                {bar.tastingNoteLabel}
              </h2>
              <button
                type="button"
                onClick={() => {
                  recordDrinkMade(ticketKey);
                  toastManager.add({ title: bar.loggedMade, type: "success" });
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] ${
                  madeCount > 0 ? "bg-ink text-white hover:bg-brand-hover" : "bg-white text-ink shadow-xs hover:bg-desk"
                }`}
              >
                <AnimatePresence initial={false} mode="wait">
                  <motion.span key={madeCount > 0 ? "done" : "idle"} {...iconSwap()} className="inline-flex">
                    {madeCount > 0 ? (
                      <Check className="size-3" strokeWidth={2.25} aria-hidden />
                    ) : (
                      <Wine className="size-3 text-note" strokeWidth={1.75} aria-hidden />
                    )}
                  </motion.span>
                </AnimatePresence>
                <span className="inline-flex items-center gap-1 num">
                  {madeCount > 0 ? (
                    <>
                      <span>{format(bar.madeCount, { n: madeCount }).replace(String(madeCount), "").trim() ? format(bar.madeCount, { n: madeCount }) : null}</span>
                      {!format(bar.madeCount, { n: madeCount }).replace(String(madeCount), "").trim() && (
                        <NumberFlow value={madeCount} />
                      )}
                    </>
                  ) : (
                    bar.madeIt
                  )}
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
              className="mt-3.5 w-full resize-none rounded-[14px] border border-ink/[0.08] bg-white px-3.5 py-2.5 text-small text-ink transition-[border-color,box-shadow] duration-[var(--dur-feedback)] placeholder:text-note/65 focus:border-ink/30 focus:shadow-xs focus:outline-none"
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

        {/* Right: Method & Guided Focus Mode */}
        <section className="lg:col-span-7" aria-labelledby="method-heading">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <h2 id="method-heading" className="font-editorial text-[1.5rem] font-medium text-ink">
                {t.method}
              </h2>
              <span className="eyebrow-mono text-note/70 num">
                {String(recipe.steps.length).padStart(2, "0")}
              </span>
            </div>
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
