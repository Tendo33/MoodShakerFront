"use client";

import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { enter, DUR, EASE_IN_OUT, EASE_OUT } from "@/lib/motion";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { SurpriseModal } from "@/components/SurpriseModal";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MOODS, type AlcoholLevel, type BaseSpirit, type Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS, moodForHour } from "@/lib/moods";
import type { DrinkSummary } from "@/lib/summaries";
import { Button } from "@/components/action-button";
import Image from "next/image";
import { Toggle } from "@/components/coss/toggle";
import { Fieldset, FieldsetLegend } from "@/components/coss/fieldset";
import { cn } from "@/lib/utils";

export interface PlinthDrink {
  slug: string;
  name: string;
  altName?: string;
  imageUrl: string;
  thumbnailUrl?: string | null;
  mood: Mood | null;
  baseSpirit: BaseSpirit;
  alcoholLevel: AlcoholLevel;
}

const HOLD_MS = 5500;
const noSubscription = () => () => {};
const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;

/**
 * Nocturnal Obsidian Lounge Hero with a back-lit arched museum alcove.
 * Switching moods shifts the entire dark lounge's atmospheric light, mood
 * whisper, and glowing arched niche in sync.
 */
export function MoodPlinth({
  locale,
  drinks,
  allDrinks,
  dict,
}: {
  locale: Locale;
  drinks: PlinthDrink[];
  allDrinks: DrinkSummary[];
  dict: Pick<Dictionary, "home" | "options" | "vocab" | "bar" | "surprise">;
}) {
  const reduce = useReducedMotion();
  const hourMood = useSyncExternalStore(
    noSubscription,
    () => moodForHour(new Date().getHours()),
    () => "unwind" as Mood,
  );
  const [picked, setPicked] = useState<Mood | null>(null);
  const mood = picked ?? hourMood;

  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setArmed(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const forMood = drinks.filter((drink) => drink.mood === mood);
  const shown = forMood.length > 0 ? forMood : drinks;
  const [tick, setTick] = useState(0);
  const [pace, setPace] = useState<"pick" | "auto">("auto");
  const [paused, setPaused] = useState(false);

  const currentIndex = shown.length > 0 ? ((tick % shown.length) + shown.length) % shown.length : 0;
  const active = shown.length > 0 ? shown[currentIndex] : null;
  const prev = shown.length > 1 ? shown[(currentIndex - 1 + shown.length) % shown.length] : null;
  const next = shown.length > 1 ? shown[(currentIndex + 1) % shown.length] : null;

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
    if (shown.length < 2 || reduce || held || paused || !visible) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setPace("auto");
      setTick((value) => value + 1);
    }, HOLD_MS);
    return () => window.clearInterval(timer);
  }, [shown.length, mood, reduce, held, paused, visible]);

  const moodLabel = dict.options.moods[mood].label;
  const moodHex = MOOD_COLORS[mood];
  const fade = pace === "pick" ? DUR.field : DUR.ambient;
  const ease = pace === "pick" ? EASE_OUT : EASE_IN_OUT;

  function stepDrink(delta: number) {
    if (shown.length < 2) return;
    setPace("pick");
    setTick((value) => value + delta);
  }

  return (
    <section
      aria-labelledby="home-title"
      className="obsidian-grain bg-night text-ivory transition-[background] duration-[var(--dur-field)] ease-out"
      style={{
        background: `radial-gradient(circle at 74% 46%, color-mix(in srgb, ${moodHex} 20%, transparent) 0%, transparent 52%), radial-gradient(circle at 14% 12%, rgba(200, 122, 75, 0.09) 0%, transparent 45%), var(--color-night)`,
      }}
    >
      <div className="frame pt-10 pb-8 sm:pt-14 sm:pb-10 lg:pt-18 lg:pb-10">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left column: monumental editorial serif promise + dark lounge mood selector */}
          <div className="max-lg:contents lg:col-span-6 lg:flex lg:flex-col lg:justify-center">
            <div className="@container order-1">
              <motion.p
                {...enter(0)}
                className="mb-4 inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-ivory/58 uppercase"
              >
                <span
                  aria-hidden
                  className="size-1.5 rounded-full transition-colors duration-[var(--dur-field)]"
                  style={{ backgroundColor: moodHex }}
                />
                <span>{dict.home.eyebrow}</span>
              </motion.p>
              <motion.h1 {...enter(0)} id="home-title" className="headline text-ivory">
                {dict.home.headline[0]}
                <br />
                {dict.home.headline[1]}
              </motion.h1>
              <motion.p {...enter(1)} className="measure mt-5 text-lead text-ivory/72 lg:mt-6">
                {dict.home.lede}
              </motion.p>
            </div>

            <div className="order-3 mt-2 border-t border-ivory/12 pt-6 lg:mt-10">
              <motion.div {...enter(2)}>
                <Fieldset>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <FieldsetLegend className="text-xs font-medium tracking-[0.08em] text-ivory/50 uppercase">
                      {dict.home.moodPrompt}
                    </FieldsetLegend>
                    <AnimatePresence initial={false} mode="wait">
                      <motion.span
                        key={mood}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, transition: { duration: DUR.exit } }}
                        transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                        className="font-display text-[1.0625rem] font-normal"
                        style={{ color: moodHex }}
                      >
                        {dict.options.moods[mood].note}
                      </motion.span>
                    </AnimatePresence>
                  </div>

                  <div
                    className={cn(
                      "mt-3.5 gap-2",
                      locale === "en"
                        ? "grid grid-cols-2 sm:grid-cols-3"
                        : "flex flex-wrap lg:grid lg:grid-cols-3 xl:flex xl:flex-wrap",
                    )}
                  >
                    {MOODS.map((code) => {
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
                            "h-10 gap-2 rounded-full border px-4 text-[0.9375rem] font-medium whitespace-nowrap transition-[background-color,border-color,color,transform] duration-[var(--dur-feedback)] ease-out active:scale-[0.97] active:duration-[var(--dur-press)]",
                            locale === "en" && "justify-start",
                            selected
                              ? "border-ivory bg-ivory text-night hover:bg-ivory/92 hover:text-night data-pressed:bg-ivory data-pressed:text-night"
                              : "border-ivory/14 bg-ivory/[0.04] text-ivory/75 hover:-translate-y-px hover:border-ivory/35 hover:bg-ivory/[0.08] hover:text-ivory data-pressed:bg-ivory data-pressed:text-night",
                          )}
                        >
                          <span
                            aria-hidden
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: MOOD_COLORS[code] }}
                          />
                          {dict.options.moods[code].label}
                        </Toggle>
                      );
                    })}
                  </div>
                </Fieldset>
              </motion.div>

              <motion.div {...enter(3)} className="mt-8 flex flex-wrap items-center gap-3">
                <Button
                  render={<Link href={`${localizePath("/questions", locale)}?mood=${mood}`} />}
                  className="h-12 border-ivory bg-ivory px-7 text-[0.96875rem] font-semibold text-night shadow-none hover:border-surface hover:bg-surface hover:text-night max-sm:w-full"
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
                <SurpriseModal
                  locale={locale}
                  drinks={allDrinks}
                  dict={{
                    surprise: dict.surprise,
                    bar: dict.bar,
                    options: dict.options,
                    vocab: dict.vocab,
                  }}
                  variant="dark"
                />
              </motion.div>
              <motion.p {...enter(3)} className="mt-3.5 text-xs text-ivory/50">
                {dict.home.ctaNote}
              </motion.p>
            </div>
          </div>

          {/* Right column: Back-lit Arched Museum Alcove */}
          <motion.figure
            ref={figure as React.Ref<HTMLElement>}
            {...enter(1)}
            className="group/figure order-2 lg:order-none lg:col-span-6"
            onPointerEnter={() => setHeld(true)}
            onPointerLeave={() => setHeld(false)}
            onFocusCapture={() => setHeld(true)}
            onBlurCapture={() => setHeld(false)}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") {
                event.preventDefault();
                stepDrink(-1);
              } else if (event.key === "ArrowRight") {
                event.preventDefault();
                stepDrink(1);
              }
            }}
          >
            <div
              className={cn(
                "alcove-arch relative mx-auto aspect-[4/4.5] w-full max-w-[34rem] overflow-hidden sm:aspect-[4/4.55]",
                armed ? "transition-[background,box-shadow] duration-[var(--dur-field)]" : "duration-0",
              )}
              style={{ "--plinth-mood": moodHex } as CSSProperties}
            >
              {/* Top-center quiet museum index pill */}
              <div className="pointer-events-none absolute top-5 left-1/2 z-10 -translate-x-1/2">
                <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-elevated/78 px-3.5 py-1 text-xs font-medium text-ink/82 backdrop-blur-md">
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: MOOD_COLORS[active?.mood ?? mood] }}
                  />
                  <span>
                    {active ? format(dict.home.pouredFor, { mood: dict.options.moods[active.mood ?? mood].label }) : moodLabel}
                  </span>
                  {shown.length > 1 && (
                    <span className="font-mono text-[11px] text-note num">
                      · {String(currentIndex + 1).padStart(2, "0")}/{String(shown.length).padStart(2, "0")}
                    </span>
                  )}
                </span>
              </div>

              {/* Crossfading studio glassware centerpiece */}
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
                      className="group absolute inset-x-0 top-10 bottom-24 sm:top-12 sm:bottom-26"
                      style={{ pointerEvents: drink === active ? "auto" : "none" }}
                      aria-hidden={drink !== active}
                    >
                      <Link
                        href={localizePath(`/cocktail/${drink.slug}`, locale)}
                        tabIndex={drink === active ? 0 : -1}
                        className="block size-full"
                      >
                        <Image
                          src={drink.imageUrl}
                          alt={drink.name}
                          fill
                          priority={drink === active}
                          sizes="(min-width: 1024px) 40vw, 96vw"
                          className="specimen p-4 transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.04] sm:p-6"
                        />
                      </Link>
                    </motion.div>
                  ))}
              </AnimatePresence>

              {/* Nocturnal obsidian floating dock */}
              <figcaption className="studio-dock-dark absolute inset-x-3.5 bottom-3.5 z-10 flex items-center justify-between gap-2.5 rounded-2xl px-4 py-3 sm:inset-x-4 sm:bottom-4 sm:px-5 sm:py-3.5">
                <Link
                  href={active ? localizePath(`/cocktail/${active.slug}`, locale) : localizePath("/gallery", locale)}
                  className="group/dock min-w-0 flex-1"
                >
                  <AnimatePresence initial={false} mode="popLayout">
                    <motion.div
                      key={active?.slug ?? "none"}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4, transition: { duration: DUR.exit, ease: EASE_IN_OUT } }}
                      transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                      className="min-w-0"
                    >
                      <div className="flex items-baseline gap-2 truncate">
                        <span className="truncate font-display text-[1.25rem] font-medium text-ivory group-hover/dock:underline underline-offset-4">
                          {active?.name ?? ""}
                        </span>
                        {active?.altName && active.altName !== active.name ? (
                          <span
                            className={cn(
                              "hidden truncate text-ivory/60 sm:inline",
                              HAS_CJK.test(active.altName) ? "text-xs" : "flourish text-[1rem]",
                            )}
                          >
                            {active.altName}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-ivory/65">
                        {active ? (
                          <>
                            {spiritAndStrengthLabels(
                              active.baseSpirit,
                              active.alcoholLevel,
                              dict.vocab.spirits,
                              dict.vocab.alcohol,
                            ).join(" · ")}
                            <span className="hidden sm:inline"> · {dict.home.viewRecipe} →</span>
                          </>
                        ) : (
                          ""
                        )}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </Link>

                <div className="flex shrink-0 items-center gap-1.5">
                  {active && (
                    <FavoriteButton
                      variant="icon-dark"
                      drink={{
                        slug: active.slug,
                        name: active.name,
                        altName: active.altName,
                        mood: active.mood,
                        baseSpirit: active.baseSpirit,
                        alcoholLevel: active.alcoholLevel,
                        imageUrl: active.thumbnailUrl ?? active.imageUrl,
                      }}
                      saveLabel={dict.bar.saveDrink}
                      savedLabel={dict.bar.savedDrink}
                      className="size-8"
                    />
                  )}
                  {shown.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => stepDrink(-1)}
                        aria-label={dict.home.prevDrink}
                        className="grid size-8 place-items-center rounded-full border border-ivory/18 bg-ivory/[0.06] text-ivory transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] ease-out hover:border-ivory/40 hover:bg-ivory/[0.12] active:scale-95"
                      >
                        <ArrowLeft className="size-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaused((value) => !value)}
                        aria-label={paused ? dict.home.playRotation : dict.home.pauseRotation}
                        className="grid size-8 place-items-center rounded-full border border-ivory/18 bg-ivory/[0.06] text-ivory transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] ease-out hover:border-ivory/40 hover:bg-ivory/[0.12] active:scale-95"
                      >
                        {paused ? (
                          <Play className="size-3.5 translate-x-[0.5px]" strokeWidth={1.75} />
                        ) : (
                          <Pause className="size-3.5" strokeWidth={1.75} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => stepDrink(1)}
                        aria-label={dict.home.nextDrink}
                        className="grid size-8 place-items-center rounded-full border border-ivory/18 bg-ivory/[0.06] text-ivory transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] ease-out hover:border-ivory/40 hover:bg-ivory/[0.12] active:scale-95"
                      >
                        <ArrowRight className="size-3.5" strokeWidth={1.75} />
                      </button>
                    </>
                  )}
                </div>
              </figcaption>
            </div>
          </motion.figure>
        </div>

        {/* Quiet Swiss-editorial craft strip anchoring the nocturnal hero */}
        <motion.div
          {...enter(3)}
          className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-ivory/10 pt-5 text-xs text-ivory/52 lg:mt-14"
        >
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-1.5">
            {dict.home.heroStrip.map((item, idx) => (
              <li key={item} className="inline-flex items-center gap-2">
                <span aria-hidden className="font-mono text-[11px] text-ivory/35">
                  0{idx + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Link
            href={localizePath("/gallery", locale)}
            className="group/strip inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.06em] text-ivory/65 transition-colors hover:text-ivory num"
          >
            <span>{format(dict.home.heroMenuCount, { n: allDrinks.length })}</span>
            <span aria-hidden className="arrow">→</span>
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
