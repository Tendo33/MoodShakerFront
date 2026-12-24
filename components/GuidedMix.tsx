"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Volume2, VolumeX } from "lucide-react";
import { AmountRow } from "@/components/AmountRow";
import { Glass } from "@/components/Glass";
import { GlassDiagram } from "@/components/GlassDiagram";
import { StepText } from "@/components/Method";
import { MotionRoot } from "@/components/MotionRoot";
import { Segment } from "@/components/Segment";
import { StepTimer } from "@/components/StepTimer";
import { Button } from "@/components/ui/button";
import { recordDrinkMade, undoDrinkMade } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe-view";
import { poursByStep } from "@/lib/domain/steps";
import type { Mood } from "@/lib/domain/vocabulary";
import { shortName } from "@/lib/glass";
import { asFigures, formatMeasure, SERVING_OPTIONS, type Measure } from "@/lib/measures";
import { DUR, EASE_IN, EASE_OUT } from "@/lib/motion";
import { extractSeconds, formatClock, type Countdowns } from "@/lib/timers";
import { cn } from "@/lib/utils";
import { useWakeLock } from "@/lib/wake-lock";

const SWIPE = 56;

/** One step at a time, full screen, for wet hands: how much, what to do, how long, and the glass so far. */
export function GuidedMix({
  drinkKey,
  recipe,
  mood,
  imageUrl,
  servings,
  onServings,
  measure,
  clocks,
  sound,
  onSound,
  open,
  onClose,
  dict,
}: {
  drinkKey: string;
  recipe: RecipeView;
  mood: Mood;
  /** Shown once it is made; until then the glass is drawn as it fills. */
  imageUrl: string | null;
  servings: number;
  onServings: (servings: number) => void;
  measure: Measure;
  /** Shared with the recipe behind it. */
  clocks: Countdowns;
  sound: boolean;
  onSound: (sound: boolean) => void;
  /** Closed, it keeps its place and its clocks. */
  open: boolean;
  onClose: () => void;
  dict: Pick<Dictionary, "guided" | "recipe" | "bar" | "pour">;
}) {
  const t = dict.guided;
  const dialog = useRef<HTMLDialogElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [at, setAt] = useState(0);
  const [listing, setListing] = useState(false);
  const [logged, setLogged] = useState(false);
  const { countdown, calling } = clocks;
  /** When the last page came up: a second press of "done" must not leave it before it is seen. */
  const arrived = useRef(0);
  useWakeLock(open);

  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    dialog.current?.focus({ preventScroll: true });
  }, [open]);

  const names = useMemo(() => recipe.ingredients.map((item) => item.name), [recipe]);
  const pours = useMemo(() => poursByStep(recipe.steps.map((step) => step.description), names), [recipe, names]);
  const total = recipe.steps.length;
  const finished = at >= total;
  const step = recipe.steps[at];
  const seconds = step ? extractSeconds(step.description) : null;
  const inGlass = pours.slice(0, at + 1).flat().map((index) => recipe.ingredients[index]);
  const measured = (index: number) => {
    const { name, amount, unit } = recipe.ingredients[index];
    return { name, ...formatMeasure(amount, unit, measure, servings) };
  };

  const secondsOf = (index: number) => extractSeconds(recipe.steps[index].description) ?? 0;
  const elsewhere = calling.filter((index) => listing || index !== at)[0];
  const away = elsewhere === undefined ? null : countdown(elsewhere, secondsOf(elsewhere));

  /** A button that went with its page takes the focus along; without it the keys would stop working. */
  const keepFocus = () => {
    if (!dialog.current?.contains(document.activeElement)) dialog.current?.focus({ preventScroll: true });
  };
  /** After a click the keys belong to the page again, not to the button under the pointer. */
  const letGo = (event: React.MouseEvent) => {
    if (event.detail > 0) dialog.current?.focus({ preventScroll: true });
  };
  const go = (wanted: number) => {
    const next = Math.max(0, Math.min(wanted, total));
    // A clock that ran out has been seen once its step is left.
    if (!listing && seconds !== null && next !== at && countdown(at, seconds).finished) countdown(at, seconds).reset();
    if (next === total && !finished) arrived.current = performance.now();
    setListing(false);
    setAt(next);
  };

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (target.closest("input")) return;
    const scroll = { ArrowDown: 80, ArrowUp: -80, PageDown: 0.8 * (page.current?.clientHeight ?? 0), PageUp: -0.8 * (page.current?.clientHeight ?? 0) }[event.key];
    if (scroll !== undefined) page.current?.scrollBy({ top: scroll });
    else if (event.key === "ArrowRight") go(at + 1);
    else if (event.key === "ArrowLeft") go(at - 1);
    else if (event.key === " " && !target.closest("button")) {
      if (seconds !== null && !listing) countdown(at, seconds).toggle();
    }
    else return;
    event.preventDefault();
  }

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      data-mood={mood}
      aria-label={`${t.start} ${recipe.name}`}
      onCancel={(event) => {
        // Escape leaves the list first, then the mixing.
        if (!listing) return;
        event.preventDefault();
        setListing(false);
      }}
      onClose={() => {
        if (finished) {
          setAt(0);
          setLogged(false);
        }
        onClose();
      }}
      onKeyDown={onKeyDown}
      onTouchStart={(event) => {
        touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      }}
      onTouchEnd={(event) => {
        const from = touch.current;
        touch.current = null;
        if (!from || listing) return;
        const dx = event.changedTouches[0].clientX - from.x;
        const dy = event.changedTouches[0].clientY - from.y;
        if (Math.abs(dx) >= SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5) go(at + (dx < 0 ? 1 : -1));
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-field p-0 text-ink outline-none"
    >
      <div className="grid h-full grid-cols-[minmax(0,4fr)_minmax(0,8fr)] grid-rows-[auto_minmax(0,1fr)_auto] gap-x-[clamp(--spacing(5),5vw,--spacing(20))] px-(--pad) pt-4 pb-[max(--spacing(5),env(safe-area-inset-bottom))] max-[760px]:grid-cols-1 max-[760px]:grid-rows-[auto_auto_minmax(0,1fr)_auto]">
        <div className="col-span-full flex min-w-0 items-center justify-between gap-3">
          <p className="min-w-0 truncate font-semibold">
            {recipe.name}
            {!finished && <span className="num font-normal">{`  ${format(t.stepOf, { n: at + 1, total })}`}</span>}
          </p>
          <div className="-me-3 flex shrink-0 items-center">
            <span role="status" className="sr-only">
              {away?.finished && format(t.timerAt, { n: elsewhere + 1, time: dict.recipe.timerDone })}
            </span>
            {elsewhere !== undefined && (
              <Button variant={away?.finished ? "default" : "quiet"} size="sm" className="num me-1 px-3" onClick={() => go(elsewhere)}>
                {format(t.timerAt, { n: elsewhere + 1, time: away?.finished ? dict.recipe.timerDone : formatClock(away?.remaining ?? 0) })}
              </Button>
            )}
            <Button variant="ghost" size="icon" aria-pressed={sound} aria-label={sound ? t.soundOn : t.soundOff} onClick={() => onSound(!sound)}>
              {sound ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
            </Button>
            <Button variant="ghost" size="sm" className="px-3" onClick={() => dialog.current?.close()}>
              {t.exit}
            </Button>
          </div>
        </div>

        <div className={cn("min-h-0 py-3 max-[760px]:h-[24svh]", listing ? "max-[760px]:[@media(max-height:640px)]:hidden" : "max-[760px]:[@media(max-height:500px)]:hidden")}>
          {finished && imageUrl ? (
            <Glass src={imageUrl} alt={recipe.name} className="drop-in" />
          ) : (
            <GlassDiagram glass={recipe.servingGlass} items={inGlass} labels={false} t={dict.pour} />
          )}
        </div>

        <div ref={page} className="-mx-1.5 flex min-h-0 min-w-0 flex-col overflow-x-clip overflow-y-auto overscroll-contain px-1.5 py-1.5 max-[760px]:row-start-3" aria-live="polite">
          <MotionRoot>
            <AnimatePresence mode="wait" initial={false} onExitComplete={keepFocus}>
              <m.div
                key={listing ? "list" : at}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                transition={{ duration: DUR.print, ease: EASE_OUT }}
                className="my-auto max-[760px]:mt-0"
              >
                {listing ? (
                  <div className="max-w-2xl">
                    <Segment
                      label={dict.recipe.servings}
                      value={servings}
                      onChange={onServings}
                      options={SERVING_OPTIONS.map((n) => ({ value: n, label: format(dict.recipe.servingOption, { n }) }))}
                    />
                    <ul className="amounts mt-2">
                      {names.map((name, index) => {
                        const item = measured(index);
                        return <AmountRow key={index} name={name} amount={item.amount} unit={item.unit} />;
                      })}
                    </ul>
                  </div>
                ) : finished ? (
                  <>
                    <h2 className="text-pour">{t.cheersTitle}</h2>
                    <div className="mt-8 flex flex-wrap gap-3">
                      <Button
                        variant="quiet"
                        onClick={() => {
                          if ((logged ? undoDrinkMade : recordDrinkMade)(drinkKey) !== null) setLogged(!logged);
                        }}
                      >
                        {logged ? dict.bar.loggedMade : dict.bar.madeIt}
                      </Button>
                      <Button variant="quiet" onClick={() => go(0)}>{t.restart}</Button>
                    </div>
                  </>
                ) : (
                  <>
                    {pours[at].length > 0 && (
                      <ul className="mb-7 flex flex-wrap gap-x-10 gap-y-3 max-[760px]:mb-4 max-[760px]:gap-x-7">
                        {pours[at].map((index) => {
                          const item = measured(index);
                          const long = item.amount.length > 5;
                          return (
                            <li key={index}>
                              <span className={`display num block leading-none ${long ? "text-title" : "text-pour"}`}>
                                {asFigures(item.amount)}
                                {item.unit && <small className="ms-2 font-sans text-name font-semibold">{item.unit}</small>}
                              </span>
                              <span className="mt-1 block text-lg font-semibold">{shortName(item.name)}</span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    <h2 className="max-w-[22em] text-step leading-[1.34]">
                      <StepText large text={step.description} names={names} />
                    </h2>
                    {step.tips && <p className="mt-4 max-w-[34em] text-lg">{step.tips}</p>}
                    {seconds !== null && (
                      <div className="mt-6">
                        <StepTimer seconds={seconds} timer={countdown(at, seconds)} t={dict.recipe} size="default" />
                      </div>
                    )}
                  </>
                )}
              </m.div>
            </AnimatePresence>
          </MotionRoot>
          {/* Fades what goes on below the edge; at the end it lies on nothing. */}
          <div aria-hidden className="pointer-events-none sticky -bottom-1.5 h-8 shrink-0 bg-linear-to-t from-field to-transparent" />
        </div>

        <div className="col-span-full flex items-center gap-3 pt-3 max-[760px]:row-start-4">
          {!finished && (
            <>
              <Button variant="quiet" className="max-[380px]:px-3 max-[380px]:text-sm" aria-disabled={at === 0 || undefined} onClick={(event) => {
                go(at - 1);
                letGo(event);
              }}>{t.prev}</Button>
              <Button variant="ghost" className="max-[760px]:px-2 max-[760px]:text-sm max-[380px]:px-1" aria-expanded={listing} onClick={(event) => {
                setListing(!listing);
                letGo(event);
              }}>
                {listing ? t.allSteps : t.allIngredients}
              </Button>
            </>
          )}
          <p className="ms-auto text-sm max-[1000px]:hidden">{!finished && (seconds !== null && !listing ? t.keyboardTimer : t.keyboardHint)}</p>
          <Button
            className="max-[1000px]:ms-auto max-[760px]:flex-1 max-[380px]:px-3 max-[380px]:whitespace-nowrap"
            onClick={(event) => {
              if (finished) {
                if (performance.now() - arrived.current > 600) dialog.current?.close();
                return;
              }
              go(at + 1);
              letGo(event);
            }}
          >
            {finished ? t.back : at === total - 1 ? t.finish : t.next}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
