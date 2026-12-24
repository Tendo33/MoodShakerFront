import { Fragment } from "react";
import { StepTimer } from "@/components/StepTimer";
import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe-view";
import { mentionedIngredients } from "@/lib/domain/steps";
import { extractSeconds, type Countdowns } from "@/lib/timers";
import { phrases } from "@/lib/phrases";
import { cn } from "@/lib/utils";

/** Text that turns only between its phrases. */
const turning = (text: string) => phrases(text).map((phrase, index) => <Fragment key={index}>{index > 0 && <wbr />}{phrase}</Fragment>);
const CLOSES = /^[\p{P}\s]/u;

/**
 * A step's text with every ingredient it names in bold, so the hand finds the next bottle first.
 * `large` sets Chinese by the phrase: on a line of a dozen characters a word cut in two is hard to read.
 */
export function StepText({ text, names, large = false }: { text: string; names: readonly string[]; large?: boolean }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  const plain = (piece: string) => {
    if (!large || !piece) return piece;
    return <Fragment key={`t${at}`}>{at > 0 && !CLOSES.test(piece) && <wbr />}{turning(piece)}{!/[（「『“(]$/.test(piece) && <wbr />}</Fragment>;
  };
  for (const { start, end } of mentionedIngredients(text, names)) {
    if (start < at) continue;
    parts.push(plain(text.slice(at, start)), <strong key={start}>{text.slice(start, end)}</strong>);
    at = end;
  }
  return <>{parts}{plain(text.slice(at))}</>;
}

/** One step: its number is level with the first line to the eye, which for Chinese is a little below its baseline. */
export function Step({ n, className, children }: { n: number; className?: string; children: React.ReactNode }) {
  return (
    <li className={cn("grid grid-cols-[2.4em_minmax(0,1fr)] py-3 text-lg", className)}>
      <span aria-hidden className="display num text-section leading-[1.1]">{n}</span>
      <div>{children}</div>
    </li>
  );
}

export function Method({ recipe, clocks, t }: { recipe: RecipeView; clocks: Countdowns; t: Dictionary["recipe"] }) {
  const names = recipe.ingredients.map((item) => item.name);
  return (
    <section aria-labelledby="method-heading" className="mt-11">
      <h2 id="method-heading" className="text-section">{t.method}</h2>
      <ol className="mt-3">
        {recipe.steps.map((step, index) => {
          const seconds = extractSeconds(step.description);
          return (
            <Step key={step.stepNumber} n={step.stepNumber}>
              <p><StepText text={step.description} names={names} /></p>
              {step.tips && <p className="mt-1 text-sm text-note">{step.tips}</p>}
              {seconds !== null && <div id={`timer-${index}`} className="mt-3"><StepTimer seconds={seconds} timer={clocks.countdown(index, seconds)} t={t} /></div>}
            </Step>
          );
        })}
      </ol>
    </section>
  );
}
