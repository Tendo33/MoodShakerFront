"use client";

import { ViewTransition } from "react";
import { AmountRow } from "@/components/AmountRow";
import { GlassDiagram } from "@/components/GlassDiagram";
import type { StreamPourStage } from "@/lib/client";
import type { Dictionary } from "@/lib/dictionaries";
import type { PartialRecipe } from "@/lib/domain/partial";
import type { Mood } from "@/lib/domain/vocabulary";
import { DEFAULT_MOOD } from "@/lib/moods";

/** What the bartender is writing this moment. It follows what has arrived, never a clock. */
function nowWriting(partial: PartialRecipe, stage: StreamPourStage | null, t: Dictionary["pour"]): string {
  if (stage === "saving") return t.saving;
  if (partial.written || stage === "validating") return t.checking;
  if (partial.rewritten && !partial.name) return t.rewriting;
  if (partial.steps.length) return t.method;
  if (partial.ingredients.length) return t.measuringNext;
  if (partial.description) return t.measuring;
  if (partial.name) return t.describing;
  return stage === "drafting" ? t.naming : t.order;
}

/** The recipe being written, as it is written, beside the glass it fills. */
export function PouringTicket({
  partial,
  stage,
  mood,
  lost = false,
  t,
}: {
  partial: PartialRecipe;
  stage: StreamPourStage | null;
  mood: Mood | null;
  /** The live line is gone; the page is asking for the finished drink instead. */
  lost?: boolean;
  t: Dictionary["pour"];
}) {
  return (
    <section data-room={mood ?? DEFAULT_MOOD} className="split">
      <ViewTransition name="glass">
        <div className="side">
          <GlassDiagram glass={partial.servingGlass} items={partial.ingredients} t={t} />
        </div>
      </ViewTransition>

      <div className="ticket paper flex min-h-[calc(100svh-210px)] flex-col max-[760px]:min-h-[50svh]" aria-busy>
        <h1 className="min-h-[1.2em] text-[clamp(38px,5.2vw,76px)]">
          {partial.name ? (
            <span className="print-in inline-block">{partial.name}</span>
          ) : lost ? (
            t.lostTitle
          ) : (
            <>
              <span className="sr-only">{t.title}</span>
              <span aria-hidden className="caret" />
            </>
          )}
        </h1>
        <p className="mt-2.5 min-h-[3.4em] max-w-[32em] text-lg">
          {partial.description ? <span className="print-in inline-block">{partial.description}</span> : lost && !partial.name && t.lostBody}
        </p>

        {partial.ingredients.length > 0 && (
          <ul className="amounts mt-5">
            {partial.ingredients.map((item, index) => (
              <AmountRow key={index} className="print-in" name={item.name} amount={item.amount} unit={item.unit} />
            ))}
          </ul>
        )}
        {partial.steps.length > 0 && (
          <ol className="mt-6">
            {partial.steps.map((step, index) => (
              <li key={index} className="print-in grid grid-cols-[2.4em_minmax(0,1fr)] py-2.5 text-lg">
                <span aria-hidden className="display num text-[26px] leading-[1.1]">{index + 1}</span>
                <span>{step.description}</span>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 pt-7">
          <p role="status" className="font-semibold">
            <span className="waiting">{lost ? t.lostTitle : nowWriting(partial, stage, t)}</span>
          </p>
          <p className="text-note">{lost && partial.name ? t.lostBody : t.leave}</p>
          {partial.name && !lost && <p className="w-full text-[15px] text-note">{t.provisional}</p>}
        </div>
      </div>
    </section>
  );
}
