"use client";

import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/action-button";
import { FavoriteButton } from "@/components/FavoriteButton";
import { SurpriseModal } from "@/components/SurpriseModal";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MOODS, type AlcoholLevel, type BaseSpirit, type Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS, moodForHour } from "@/lib/moods";
import { DUR, EASE_IN, EASE_OUT, enter } from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";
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

const HOLD_MS = 6500;
const noSubscription = () => () => {};

/** Apple Launch Showcase: 6-mood visual chapter strip + pure-white directional studio stage. */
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
  const hourMood = useSyncExternalStore(noSubscription, () => moodForHour(new Date().getHours()), () => "unwind" as Mood);
  const [picked, setPicked] = useState<Mood | null>(null);
  const mood = picked ?? hourMood;
  const [interacted, setInteracted] = useState(false);
  const [stepDir, setStepDir] = useState<1 | -1>(1);
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [visible, setVisible] = useState(true);
  const figure = useRef<HTMLElement | null>(null);

  const repByMood = useMemo(() => {
    const map: Partial<Record<Mood, PlinthDrink>> = {};
    for (const code of MOODS) map[code] = drinks.find((d) => d.mood === code) ?? drinks[0];
    return map;
  }, [drinks]);

  const forMood = drinks.filter((d) => d.mood === mood);
  const shown = forMood.length > 0 ? forMood : drinks;
  const currentIndex = shown.length > 0 ? ((tick % shown.length) + shown.length) % shown.length : 0;
  const active = shown[currentIndex] ?? null;
  const next = shown.length > 1 ? shown[(currentIndex + 1) % shown.length] : null;

  useEffect(() => {
    const node = figure.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (shown.length < 2 || reduce || held || paused || !visible) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setInteracted(true);
      setStepDir(1);
      setTick((v) => v + 1);
    }, HOLD_MS);
    return () => window.clearInterval(timer);
  }, [shown.length, mood, reduce, held, paused, visible]);

  const moodLabel = dict.options.moods[mood].label;
  const moodHex = MOOD_COLORS[mood];

  function stepDrink(delta: number) {
    if (shown.length < 2) return;
    setInteracted(true);
    setStepDir(delta >= 0 ? 1 : -1);
    setTick((v) => v + delta);
  }

  return (
    <section aria-labelledby="home-title" className="bg-surface text-ink">
      <div className="border-b border-black/[0.05] bg-white">
        <div className="frame py-2.5 sm:py-3">
          <fieldset className="w-full min-w-0 border-0 p-0">
            <legend className="sr-only">{dict.home.moodPrompt}</legend>
            <div className="no-scrollbar flex w-full min-w-0 items-center justify-start gap-1.5 overflow-x-auto pb-0.5 sm:justify-center sm:gap-3 lg:gap-5">
              {MOODS.map((code) => {
                const selected = code === mood;
                const rep = repByMood[code];
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      if (code === mood) return;
                      setInteracted(true);
                      setStepDir(1);
                      setPicked(code);
                      setTick(0);
                    }}
                    className={cn(
                      "group/mood relative flex shrink-0 flex-col items-center gap-1.5 rounded-[16px] px-3 py-2 text-[0.75rem] font-medium whitespace-nowrap transition-[color,transform] duration-[var(--dur-feedback)] ease-out active:scale-[0.97] active:duration-[var(--dur-press)] sm:px-4 sm:py-2",
                      selected ? "font-semibold text-ink" : "text-note hover:text-ink",
                    )}
                  >
                    {selected && (
                      <motion.span
                        layoutId={reduce ? undefined : "mood-chapter-active"}
                        transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                        aria-hidden
                        className="absolute inset-0 rounded-[16px] bg-surface ring-1 ring-black/[0.05]"
                      />
                    )}
                    <span className="relative z-10 block size-11 sm:size-[3.25rem]">
                      {rep && (
                        <Image
                          src={rep.imageUrl}
                          alt=""
                          fill
                          unoptimized
                          sizes="56px"
                          className="specimen scale-[1.1] transition-transform duration-[var(--dur-turn)] ease-out group-hover/mood:-translate-y-0.5 group-hover/mood:scale-[1.16]"
                        />
                      )}
                    </span>
                    <span className="relative z-10 inline-flex items-center gap-1.5 leading-none">
                      <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: MOOD_COLORS[code] }} />
                      <span>{dict.options.moods[code].label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
      </div>

      <div className="frame pt-4 pb-8 sm:pt-6 sm:pb-12 lg:pt-6 lg:pb-14">
        <motion.figure
          ref={figure as React.Ref<HTMLElement>}
          {...enter(0)}
          className="relative overflow-hidden rounded-[28px] bg-white shadow-[0_4px_30px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.04] sm:rounded-[34px]"
          style={{ background: `radial-gradient(ellipse 72% 38% at 50% 68%, color-mix(in srgb, ${moodHex} 14%, #ffffff) 0%, #ffffff 74%)` }}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocusCapture={() => setHeld(true)}
          onBlurCapture={() => setHeld(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") { e.preventDefault(); stepDrink(-1); }
            else if (e.key === "ArrowRight") { e.preventDefault(); stepDrink(1); }
          }}
        >
          <div className="flex flex-col justify-between p-5 sm:p-8 lg:min-h-[34rem] lg:p-9">
            <div className="flex items-center justify-between gap-2.5">
              <div className="inline-flex min-w-0 items-center gap-2 rounded-full bg-surface/90 px-3 py-1.5 text-xs font-medium text-ink sm:px-3.5">
                <span aria-hidden className="size-2 shrink-0 rounded-full transition-colors duration-[var(--dur-field)]" style={{ backgroundColor: moodHex }} />
                <span className="truncate">{moodLabel}</span>
                <span aria-hidden className="hidden text-black/20 sm:inline">·</span>
                <AnimatePresence initial={false} mode="wait">
                  <motion.span
                    key={mood}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: DUR.exit } }}
                    transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                    className="hidden truncate text-note sm:inline"
                  >
                    {dict.options.moods[mood].note}
                  </motion.span>
                </AnimatePresence>
                {shown.length > 1 && <span className="ml-0.5 text-[11px] text-note/75 num">{currentIndex + 1}/{shown.length}</span>}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {active && (
                  <FavoriteButton
                    drink={{ ...active, imageUrl: active.imageUrl ?? active.thumbnailUrl }}
                    saveLabel={dict.bar.saveDrink}
                    savedLabel={dict.bar.savedDrink}
                    className="size-8 bg-surface/90 shadow-none ring-1 ring-black/[0.04] hover:bg-desk sm:size-9"
                  />
                )}
                {shown.length > 1 && (
                  <div className="inline-flex items-center gap-0.5 rounded-full bg-surface/90 p-1 ring-1 ring-black/[0.04]">
                    <button
                      type="button"
                      onClick={() => stepDrink(-1)}
                      aria-label={dict.home.prevDrink}
                      className="grid size-6.5 place-items-center rounded-full text-ink/75 transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-white hover:text-ink hover:shadow-[0_1px_2px_rgba(0,0,0,0.08)] active:scale-95 active:duration-[var(--dur-press)] sm:size-7"
                    >
                      <ChevronLeft className="size-3.5" strokeWidth={1.85} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaused((v) => !v)}
                      aria-label={paused ? dict.home.playRotation : dict.home.pauseRotation}
                      className="grid size-6.5 place-items-center rounded-full text-ink/75 transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-white hover:text-ink hover:shadow-[0_1px_2px_rgba(0,0,0,0.08)] active:scale-95 active:duration-[var(--dur-press)] sm:size-7"
                    >
                      {paused ? <Play className="size-3 translate-x-[0.5px]" strokeWidth={1.85} /> : <Pause className="size-3" strokeWidth={1.85} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => stepDrink(1)}
                      aria-label={dict.home.nextDrink}
                      className="grid size-6.5 place-items-center rounded-full text-ink/75 transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-white hover:text-ink hover:shadow-[0_1px_2px_rgba(0,0,0,0.08)] active:scale-95 active:duration-[var(--dur-press)] sm:size-7"
                    >
                      <ChevronRight className="size-3.5" strokeWidth={1.85} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="group relative mx-auto my-2 h-[17.5rem] w-full max-w-[26rem] sm:my-2 sm:h-[20.5rem] sm:max-w-[31rem] lg:my-0 lg:h-[22rem] lg:max-w-[34rem]">
              <span aria-hidden className="glass-shadow absolute inset-x-[25%] bottom-[5%] h-[5.5%]" />
              <AnimatePresence initial={false}>
                {active && (
                  <motion.div
                    key={active.slug}
                    initial={!interacted || reduce ? false : { opacity: 0, scale: 0.98, x: stepDir * 14 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={
                      !interacted || reduce
                        ? { opacity: 0, transition: { duration: 0.01 } }
                        : { opacity: 0, scale: 0.985, x: -stepDir * 10, transition: { duration: DUR.exit, ease: EASE_IN } }
                    }
                    transition={{ duration: interacted && !reduce ? DUR.feedback : 0, ease: EASE_OUT }}
                    className="absolute inset-0"
                  >
                    <Link
                      href={localizePath(`/cocktail/${active.slug}`, locale)}
                      className="block size-full rounded-[24px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                    >
                      <Image
                        src={active.imageUrl}
                        alt={active.name}
                        fill
                        priority
                        unoptimized
                        sizes="(min-width: 1024px) 560px, 90vw"
                        className="specimen scale-[1.09] p-0 transition-[transform,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.13]"
                      />
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
              {next && next.slug !== active?.slug && (
                <div className="pointer-events-none invisible absolute size-0 overflow-hidden" aria-hidden>
                  <Image src={next.imageUrl} alt="" width={16} height={16} />
                </div>
              )}
            </div>

            {shown.length > 1 && (
              <div className="mt-1 flex justify-center gap-1.5" aria-hidden>
                {shown.map((item, idx) => (
                  <button
                    key={item.slug}
                    type="button"
                    tabIndex={-1}
                    onClick={() => {
                      setInteracted(true);
                      setStepDir(idx >= currentIndex ? 1 : -1);
                      setTick(idx);
                    }}
                    className={`h-1.5 rounded-full transition-[width,background-color] duration-[var(--dur-turn)] ease-out ${
                      idx === currentIndex ? "w-5 bg-ink/80" : "w-1.5 bg-black/15 hover:bg-black/30"
                    }`}
                  />
                ))}
              </div>
            )}

            <figcaption className="mt-3 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
              <div className="min-w-0 max-w-2xl">
                <motion.h1
                  {...enter(0)}
                  id="home-title"
                  className="font-display text-[clamp(2.125rem,1.5rem+2.4vw,3.625rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-ink"
                >
                  {dict.home.headline[0]} <span className="inline-block">{dict.home.headline[1]}</span>
                </motion.h1>
                <motion.p
                  {...enter(1)}
                  className={`mt-2.5 text-[1.0625rem] leading-snug text-note sm:text-[1.125rem] ${locale === "cn" ? "max-w-[34em]" : "max-w-[46ch]"}`}
                >
                  {dict.home.lede}
                </motion.p>
                {active && (
                  <div className="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-small">
                    <Link
                      href={localizePath(`/cocktail/${active.slug}`, locale)}
                      className="group/dock inline-flex flex-wrap items-baseline gap-x-2 font-medium text-ink transition-colors hover:text-link"
                    >
                      <span className="font-semibold">{active.name}</span>
                      <span className="text-note">
                        {spiritAndStrengthLabels(active.baseSpirit, active.alcoholLevel, dict.vocab.spirits, dict.vocab.alcohol).join(" · ")}
                      </span>
                      <span className="font-medium text-link">
                        {dict.home.viewRecipe} <span aria-hidden className="arrow">›</span>
                      </span>
                    </Link>
                  </div>
                )}
              </div>

              <motion.div {...enter(2)} className="flex shrink-0 flex-wrap items-center gap-3">
                <Button render={<Link href={`${localizePath("/questions", locale)}?mood=${mood}`} />} className="h-11 px-6 text-[0.9375rem] max-sm:w-full">
                  <AnimatePresence initial={false} mode="popLayout">
                    <motion.span
                      key={mood}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                      transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                      className="inline-flex items-center gap-1.5"
                    >
                      {format(dict.home.ctaForMood, { mood: moodLabel })}
                    </motion.span>
                  </AnimatePresence>
                </Button>
                <SurpriseModal
                  locale={locale}
                  drinks={allDrinks}
                  dict={{ surprise: dict.surprise, bar: dict.bar, options: dict.options, vocab: dict.vocab }}
                  variant="hero"
                />
              </motion.div>
            </figcaption>
          </div>
        </motion.figure>
      </div>
    </section>
  );
}
