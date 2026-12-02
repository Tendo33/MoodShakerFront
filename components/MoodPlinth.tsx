"use client";

import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { enter, DUR, EASE_IN_OUT, EASE_OUT } from "@/lib/motion";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MOODS, type Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS, moodForHour } from "@/lib/moods";
import { Button } from "@/components/action-button";
import Image from "next/image";
import { Toggle } from "@/components/coss/toggle";
import { Fieldset, FieldsetLegend } from "@/components/coss/fieldset";
import { cn } from "@/lib/utils";

export interface PlinthDrink {
  slug: string;
  name: string;
  imageUrl: string;
  mood: Mood | null;
}

const HOLD_MS = 5500;
const noSubscription = () => () => {};

/**
 * The live part of the home page: pick tonight's mood and the plinth takes its
 * colour and shows drinks poured for it, one after another. The button carries
 * the mood into the questionnaire. Before a pick, the mood follows the
 * visitor's clock, so the page is different at breakfast and at midnight.
 *
 * The crossfade is the site's signature move. It has two speeds: the slow
 * ambient one between two drinks of the same mood, and a quicker one when the
 * guest picks a mood and has asked for the change themselves.
 */
export function MoodPlinth({
  locale,
  drinks,
  dict,
}: {
  locale: Locale;
  drinks: PlinthDrink[];
  dict: Pick<Dictionary, "home" | "options">;
}) {
  const reduce = useReducedMotion();
  // Desktop: description, picker and action on the left, the plinth on the right.
  // Phone: description, then the drink, then the picker, so a drink is on the first screen.
  const hourMood = useSyncExternalStore(
    noSubscription,
    () => moodForHour(new Date().getHours()),
    () => "unwind" as Mood,
  );
  const [picked, setPicked] = useState<Mood | null>(null);
  const mood = picked ?? hourMood;

  // The server always renders the morning mood; the visitor's clock corrects it
  // on hydration. That first correction is a cut, not a sweep of colour.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setArmed(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const forMood = drinks.filter((drink) => drink.mood === mood);
  const shown = forMood.length > 0 ? forMood : drinks;
  const [tick, setTick] = useState(0);
  // A guest's own pick arrives quicker than the ambient rotation.
  const [pace, setPace] = useState<"pick" | "auto">("auto");
  const active = shown.length > 0 ? shown[tick % shown.length] : null;
  const prev = shown.length > 1 ? shown[(tick - 1 + shown.length) % shown.length] : null;
  const next = shown.length > 1 ? shown[(tick + 1) % shown.length] : null;

  // Still while the guest is pointing at it, reading it, or has the tab hidden:
  // a drink must not change under the cursor.
  const [held, setHeld] = useState(false);
  const [visible, setVisible] = useState(true);
  const figure = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const node = figure.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0.2,
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (shown.length < 2 || reduce || held || !visible) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setPace("auto");
      setTick((value) => value + 1);
    }, HOLD_MS);
    return () => window.clearInterval(timer);
  }, [shown.length, mood, reduce, held, visible]);

  const moodLabel = dict.options.moods[mood].label;
  const fade = pace === "pick" ? DUR.field : DUR.ambient;
  const ease = pace === "pick" ? EASE_OUT : EASE_IN_OUT;

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:gap-x-8 lg:gap-y-12">
      {/* One column that spans both rows and centres itself against the plinth:
          `contents` on small screens keeps the mobile order lede, drink, picker. */}
      <div className="max-lg:contents lg:col-span-5 lg:row-span-2 lg:flex lg:flex-col lg:justify-center">
        <div className="@container order-1">
          <motion.h1 {...enter(0)}
            id="home-title"
            className="headline"
          >
            {dict.home.headline[0]}
            <br />
            {dict.home.headline[1]}
          </motion.h1>
          <motion.p {...enter(1)} className="mt-6 max-w-[34ch] text-lead lg:mt-8">
            {dict.home.lede}
          </motion.p>
        </div>
        <div className="order-3 mt-0 lg:mt-12">
          <motion.div {...enter(2)}>
          <Fieldset>
            <FieldsetLegend className="text-small font-medium tracking-[0.04em] text-note">
              {dict.home.moodPrompt}
            </FieldsetLegend>
            {/* Each mood is its own colour, so the picker is the palette of the whole site.
                The chosen one is ink, with its own colour kept as a rule along the foot;
                the swatch it replaces read as a stray dot at this size. */}
            {/* A printer's colour index rather than six buttons: numbered
                chips in the six mood inks, ruled together as one strip. The
                chosen chip is inked and keeps its own colour as the rule along
                its foot, so the selection is a proof mark, not a tab. */}
            {/* A printer's colour index rather than six buttons: numbered
                chips in the six mood inks, ruled together as one strip by the
                gaps themselves. The chosen chip is inked and keeps its own
                colour as the rule along its foot, so a pick is a proof mark. */}
            <div className="mt-3 grid grid-cols-3 gap-px bg-ink/20 p-px sm:grid-cols-6">
              {MOODS.map((code, index) => {
                const selected = code === mood;
                return (
                  <Toggle
                    key={code}
                    pressed={selected}
                    onPressedChange={() => {
                      if (code === mood) return;
                      setPace("pick");
                      setPicked(code);
                      setTick(0);
                    }}
                    className={cn(
                      "relative flex h-[4.25rem] min-w-0 flex-col items-start justify-between overflow-hidden rounded-none border-0 px-2.5 pt-2 pb-3 text-left font-display text-[0.9375rem] font-semibold whitespace-nowrap transition-[background-color,color,scale] duration-[var(--dur-feedback)] ease-out hover:bg-transparent hover:brightness-[1.03] active:scale-[0.98] active:duration-[var(--dur-press)] sm:h-[4.5rem] data-pressed:bg-transparent data-pressed:text-bone",
                      selected && "text-bone",
                    )}
                    style={{ backgroundColor: selected ? "var(--color-ink)" : MOOD_COLORS[code] }}
                  >
                    <span aria-hidden className="edge text-[0.625rem] opacity-65">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {dict.options.moods[code].label}
                    <span
                      aria-hidden
                      className="absolute inset-x-0 bottom-0 h-[3px] origin-left transition-transform duration-[var(--dur-feedback)] ease-out"
                      style={{
                        backgroundColor: MOOD_COLORS[code],
                        transform: selected ? "scaleX(1)" : "scaleX(0)",
                      }}
                    />
                  </Toggle>
                );
              })}
            </div>
            {/* The mood's own line, printed under its index like a caption on a
                colour card. It changes on the same clock as the field. */}
            <p className="mt-3 text-small text-ink/70">{dict.options.moods[mood].note}</p>
          </Fieldset>
          </motion.div>
          <motion.div {...enter(3)} className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button
              render={<Link href={`${localizePath("/questions", locale)}?mood=${mood}`} />}
              className="max-sm:w-full"
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={mood}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: DUR.exit } }}
                  transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                  className="inline-flex items-center gap-2"
                >
                  {format(dict.home.ctaForMood, { mood: moodLabel })} <span aria-hidden>→</span>
                </motion.span>
              </AnimatePresence>
            </Button>
            <span className="text-note">{dict.home.ctaNote}</span>
          </motion.div>
        </div>
      </div>

      <motion.figure
        ref={figure as React.Ref<HTMLElement>}
        {...enter(1)}
        className="group/figure order-2 lg:order-none lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1 lg:flex lg:flex-col"
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocusCapture={() => setHeld(true)}
        onBlurCapture={() => setHeld(false)}
      >
        <div
          className={cn(
            "relative aspect-[5/4] w-full overflow-hidden transition-colors ease-out sm:aspect-[4/3] lg:aspect-auto lg:min-h-[max(560px,calc(100svh-13rem))] lg:flex-1",
            armed ? "duration-[var(--dur-field)]" : "duration-0",
          )}
          style={{
            backgroundColor: MOOD_COLORS[mood],
            backgroundImage:
              "radial-gradient(58% 46% at 50% 38%, rgb(255 255 255 / 0.34), transparent 72%)",
          }}
        >
          {/* At most three layers exist: the one leaving, the one showing, the one
              after it. Both sides of the change run on the same clock, so a mood
              pick reads as one photograph replaced by another, not a cut. */}
          <AnimatePresence initial={false}>
            {[prev, active, next]
              .filter((drink): drink is PlinthDrink => Boolean(drink))
              .filter((drink, index, all) => all.findIndex((other) => other.slug === drink.slug) === index)
              .map((drink) => (
                <motion.div
                  key={drink.slug}
                  initial={armed ? { opacity: 0 } : false}
                  animate={{ opacity: drink === active ? 1 : 0 }}
                  exit={{ opacity: 0, transition: { duration: fade, ease } }}
                  transition={{ duration: fade, ease }}
                  // One layer for each photograph, and the field behind them all: each
                  // drink is a cut-out, so a fading layer never shows as a white square.
                  className="group absolute inset-0"
                  style={{ pointerEvents: drink === active ? "auto" : "none" }}
                  aria-hidden={drink !== active}
                >
                  <Link
                    href={localizePath(`/cocktail/${drink.slug}`, locale)}
                    tabIndex={drink === active ? 0 : -1}
                    className="block size-full"
                  >
                    {/* The photograph holds still; the crossfade between drinks is the
                        only movement, so the plinth never competes with the copy beside it. */}
                    <Image
                      src={drink.imageUrl}
                      alt={drink.name}
                      fill
                      priority={drink === active}
                      sizes="(min-width: 1024px) 45vw, 100vw"
                      className="specimen specimen-lifted transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.03]"
                    />
                  </Link>
                </motion.div>
              ))}
          </AnimatePresence>
        </div>
        {/* The name changes with the photograph, on a beat rather than a cut. The
            line keeps its height so a longer name never moves the picker below. */}
        <figcaption className="mt-4 flex min-h-[1.75rem] flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={active?.slug ?? "none"}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN_OUT } }}
              transition={{ duration: DUR.feedback, ease: EASE_OUT }}
              className="w-fit font-display font-medium text-[clamp(1.375rem,1.1rem+0.8vw,1.75rem)] underline-offset-[6px] group-hover/figure:underline"
            >
              {active?.name ?? ""}
            </motion.span>
          </AnimatePresence>
          {/* The mood note changes with the name, not before it: a guest who
              picks a new mood sees the photograph, the name and the reason
              cross together. */}
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={active?.slug ?? "none"}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN_OUT } }}
              transition={{ duration: DUR.feedback, ease: EASE_OUT }}
              className="text-note"
            >
              {active
                ? format(dict.home.pouredFor, { mood: dict.options.moods[active.mood ?? mood].label })
                : ""}
            </motion.span>
          </AnimatePresence>
        </figcaption>
      </motion.figure>
    </div>
  );
}
