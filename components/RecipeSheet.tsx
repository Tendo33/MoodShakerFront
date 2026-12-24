"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, ViewTransition } from "react";
import { AwayTimer, useClocksInView } from "@/components/AwayTimer";
import { Diary } from "@/components/Diary";
import { Glass } from "@/components/Glass";
import { GlassDiagram } from "@/components/GlassDiagram";
import { Ingredients } from "@/components/Ingredients";
import { Method } from "@/components/Method";
import { PantryStatus } from "@/components/PantryStatus";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { DEFAULT_MOOD } from "@/lib/moods";
import { extractSeconds, playTimerChime, useCountdowns, type Clocks } from "@/lib/timers";
import { useVisitState } from "@/lib/visit-state";
import type { Measure } from "@/lib/measures";

const GuidedMix = dynamic(() => import("@/components/GuidedMix").then((mod) => mod.GuidedMix));

export type RecipeLabels = Pick<Dictionary, "recipe" | "vocab" | "guided" | "bar" | "pour">;

/**
 * One drink, whole: the glass on the left, everything about it on one sheet of
 * paper on the right. The private page and the public page both use it, so a
 * drink looks the same before and after it goes on the menu.
 */
export function RecipeSheet({
  locale,
  recipe,
  mood,
  imageUrl: photograph,
  drinkKey,
  visitKey = drinkKey,
  dict,
  note,
  actions,
  photo,
  manage,
  before,
}: {
  locale: Locale;
  recipe: RecipeView;
  mood: Mood | null;
  imageUrl: string | null;
  /** The key of this drink's notes in the browser: a slug, or a private id. */
  drinkKey: string;
  /** What this visit keeps its servings, ticks and clocks under, when `drinkKey` can change while the page is open. */
  visitKey?: string;
  dict: RecipeLabels;
  note?: string;
  /** Beside "make it with me". */
  actions?: React.ReactNode;
  /** Under the glass: the state of its photograph. */
  photo?: React.ReactNode;
  /** After the recipe: what the owner can do with it, or how to share it. */
  manage?: React.ReactNode;
  before?: React.ReactNode;
}) {
  const [servings, setServings] = useVisitState<number>(`${visitKey}:servings`, 1);
  const [measure, setMeasure] = useVisitState<Measure>(`${visitKey}:measure`, "as-written");
  /** Null until it is first opened; after that it stays, with its step and its clocks. */
  const [guided, setGuided] = useState<boolean | null>(null);
  const [sound, setSound] = useVisitState("sound", true);
  const clocks = useCountdowns(useVisitState<Clocks>(`${visitKey}:clocks`, {}), () => sound && playTimerChime());
  const secondsOf = (step: number) => extractSeconds(recipe.steps[step]?.description ?? "") ?? 0;
  const inView = useClocksInView(clocks.calling, !guided, clocks.dismiss);
  const away = guided ? undefined : clocks.calling.find((step) => !inView.has(step));
  const [zoomed, setZoomed] = useState(false);
  // A photograph that will not load gives way to the drawing.
  const [lost, setLost] = useState<string | null>(null);
  const imageUrl = lost === photograph ? null : photograph;
  const { recipe: t, vocab } = dict;
  const gallery = localizePath("/gallery", locale);
  const comma = locale === "cn" ? "，" : ", ";
  const tags = [
    { href: `alcohol=${recipe.alcoholLevel}`, label: vocab.alcohol[recipe.alcoholLevel] },
    ...(recipe.baseSpirit !== "other" && recipe.baseSpirit !== "none" ? [{ href: `spirit=${recipe.baseSpirit}`, label: vocab.spirits[recipe.baseSpirit] }] : []),
    ...recipe.flavorProfiles.map((flavor) => ({ href: `flavor=${flavor}`, label: vocab.flavors[flavor] })),
  ];

  return (
    <article data-room={mood ?? DEFAULT_MOOD} className="split">
      <div className="side flex flex-col">
        <ViewTransition name="glass">
          <div className="min-h-0 flex-1">
            {imageUrl ? (
              <button type="button" onClick={() => setZoomed(true)} aria-label={format(t.zoom, { name: recipe.name })} className="size-full cursor-zoom-in">
                <Glass src={imageUrl} alt={recipe.name} sizes="(min-width: 761px) 42vw, 90vw" priority onLost={() => setLost(photograph)} />
              </button>
            ) : (
              <GlassDiagram glass={recipe.servingGlass} items={recipe.ingredients} t={dict.pour} />
            )}
          </div>
        </ViewTransition>
        {photo}
      </div>

      <div className="ticket paper">
        {before}
        <h1 tabIndex={-1} className="text-title outline-none">{recipe.name}</h1>
        {recipe.altName !== recipe.name && (
          <p lang={locale === "cn" ? "en" : "zh-CN"} className="display mt-1 text-name font-normal text-note">{recipe.altName}</p>
        )}
        <p className="mt-5 max-w-[32em] text-lg">{recipe.description}</p>
        {(note || recipe.matchReason) && (
          <p className="mt-3 max-w-[32em] text-lg">{[note, recipe.matchReason].filter(Boolean).join(" ")}</p>
        )}
        <p className="mt-6 max-[760px]:mt-4 max-[760px]:leading-11">
          {tags.map(({ href, label }, index) => (
            <span key={href}>{index > 0 && comma}<Link className="underlined in-line max-[760px]:py-2.5" href={`${gallery}?${href}`}>{label}</Link></span>
          ))}
        </p>
        <p className="mt-1 max-[760px]:mt-0">
          {[
            recipe.servingGlass && format(t.glass, { glass: locale === "en" ? recipe.servingGlass.toLowerCase() : recipe.servingGlass }),
            recipe.timeRequired && format(t.time, { time: recipe.timeRequired.replace(/^(?:约|about)\s*/i, "") }),
          ]
            .filter(Boolean)
            .join(comma)
            .replace(/^./, (first) => first.toUpperCase())}
        </p>

        <div data-no-print className="mt-8 flex flex-wrap gap-3">
          <Button onClick={() => setGuided(true)}>{dict.guided.start}</Button>
          {actions}
        </div>
        <PantryStatus recipe={recipe} locale={locale} dict={dict} />

        <Ingredients visitKey={visitKey} recipe={recipe} servings={servings} onServings={setServings} measure={measure} onMeasure={setMeasure} t={t} />
        {recipe.tools.length > 0 && (
          <section aria-labelledby="tools-heading" className="mt-11">
            <h2 id="tools-heading" className="text-section">{t.tools}</h2>
            <ul className="mt-2">
              {recipe.tools.map((tool, index) => (
                <li key={index} className="py-1 text-lg">
                  {tool.name}
                  {tool.alternative && <span className="text-note">{locale === "cn" ? `，${t.alternative}${tool.alternative}` : `, ${t.alternative} ${tool.alternative}`}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        <Method recipe={recipe} clocks={clocks} t={t} />
        <Diary drinkKey={drinkKey} t={dict.bar} />
        {manage}
      </div>

      {away !== undefined && (
        <div data-no-print className="paper print-in fixed end-(--pad) bottom-5 z-30 rounded-md shadow-float">
          <AwayTimer
            step={away}
            clock={clocks.countdown(away, secondsOf(away))}
            done={t.timerDone}
            label={dict.guided.timerAt}
            onClick={() => {
              const timer = document.getElementById(`timer-${away}`);
              timer?.scrollIntoView({ block: "center" });
              timer?.querySelector("button")?.focus({ preventScroll: true });
            }}
          />
        </div>
      )}

      {guided !== null && (
        <GuidedMix
          drinkKey={drinkKey}
          recipe={recipe}
          mood={mood ?? DEFAULT_MOOD}
          imageUrl={imageUrl}
          servings={servings}
          onServings={setServings}
          measure={measure}
          clocks={clocks}
          sound={sound}
          onSound={setSound}
          open={guided}
          onClose={() => setGuided(false)}
          dict={dict}
        />
      )}
      {imageUrl && (
        <Dialog open={zoomed} onOpenChange={setZoomed}>
          {/* The glass alone and as tall as the screen allows: never smaller than on the page. */}
          <DialogPopup mood={mood ?? DEFAULT_MOOD} closeLabel={dict.bar.close} className="row-span-3 row-start-1 h-full max-w-5xl overflow-hidden p-4 max-sm:row-start-2 max-sm:row-span-1 max-sm:h-[70svh]">
            <DialogTitle className="sr-only">{recipe.name}</DialogTitle>
            <Glass src={imageUrl} alt={recipe.name} sizes="(min-width: 1024px) 1024px, 100vw" />
          </DialogPopup>
        </Dialog>
      )}
    </article>
  );
}
