"use client";

import { useEffect, useRef } from "react";
import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import type { Locale } from "@/lib/i18n";
import type { DrinkSummary } from "@/lib/summaries";
import { cn } from "@/lib/utils";
import { force, useForcedStates, type Forced } from "@/components/specimens/force";
import { exhibits } from "@/components/specimens/exhibits";

export interface WallProps {
  locale: Locale;
  dict: Dictionary;
  drinks: DrinkSummary[];
  recipe: RecipeView;
}

export interface Specimen {
  /** What it is doing: "default", "hover", "long"… */
  state: string;
  node: React.ReactNode;
  force?: Forced;
  /** What the pointer or the focus is on, when it is not the first control. */
  target?: string;
  /** Pressed once after it is hung, for a state only a click can reach. */
  press?: string;
}

export interface Exhibit {
  id: string;
  name: string;
  /** Stands in a room; on paper otherwise. */
  mood?: Mood;
  /** How wide the cell is: a control, half a phone, a phone, or a whole sheet. */
  width?: "s" | "m" | "l" | "xl";
  specimens: Specimen[];
}

const CONTROL = "a, button, input, textarea, summary, [role=option]";
const WIDTH = { s: "w-[220px]", m: "w-[340px]", l: "w-[560px]", xl: "w-[900px]" };

function Cell({ exhibit, specimen }: { exhibit: Exhibit; specimen: Specimen }) {
  const frame = useRef<HTMLDivElement>(null);
  const { force: state, target, press } = specimen;
  const pressed = useRef(false);
  useEffect(() => {
    if (!frame.current) return;
    if (press && !pressed.current) frame.current.querySelector<HTMLElement>(press)?.click();
    pressed.current = true;
    const node = frame.current.querySelector(target ?? CONTROL);
    if (state && node) force(node, frame.current, state);
  }, [state, target, press]);
  return (
    <figure className={cn("shrink-0", WIDTH[exhibit.width ?? "s"])}>
      <div
        ref={frame}
        data-exhibit={exhibit.id}
        data-state={specimen.state}
        data-mood={exhibit.mood}
        className={cn("grid min-h-24 content-center p-5 [&>*]:justify-self-start", exhibit.width && "[&>*]:w-full", exhibit.mood ? "bg-field text-ink" : "paper")}
      >
        {specimen.node}
      </div>
      <figcaption className="pt-1 pb-5 text-note">{specimen.state}</figcaption>
    </figure>
  );
}

export function Wall({ only, ...props }: WallProps & { only?: string[] }) {
  useForcedStates();
  const shown = exhibits(props).filter((exhibit) => !only || only.includes(exhibit.id));
  return (
    <div data-wall className="bg-rule px-6 pt-28 pb-24">
      <h1 className="text-[44px]">标本墙</h1>
      {shown.map((exhibit) => (
        <section key={exhibit.id} className="mt-10">
          <h2 className="mb-3 text-[22px]">
            {exhibit.name} <span className="font-sans text-[15px] font-normal">{exhibit.id}</span>
          </h2>
          <div className="flex flex-wrap items-start gap-4">
            {exhibit.specimens.map((specimen) => (
              <Cell key={specimen.state} exhibit={exhibit} specimen={specimen} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
