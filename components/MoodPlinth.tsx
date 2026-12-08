"use client";

import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/action-button";
import { FavoriteButton } from "@/components/FavoriteButton";
import { SurpriseModal } from "@/components/SurpriseModal";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MOODS, type AlcoholLevel, type BaseSpirit, type Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS, moodForHour } from "@/lib/moods";
import {
  DUR,
  EASE_IN,
  EASE_OUT,
  SPRING_SETTLE,
  STEP_SHIFT,
  enter,
  iconSwap,
  numberTick,
  swap,
} from "@/lib/motion";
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

/**
 * Full-Bleed Architectural Split Hero:
 * - True CSS `@property --plinth-mood` radial pigment wash interpolation (600ms)
 * - Sliding `layoutId` obsidian indicator across the 2×3 mood matrix
 * - Causal directional cocktail transitions on both desktop and mobile
 * - Synchronized caption, counter ticks, and zero-jump CTA anchoring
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
  const [interacted, setInteracted] = useState(false);
  const [stepDir, setStepDir] = useState<1 | -1>(1);
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [visible, setVisible] = useState(true);
  const figure = useRef<HTMLElement | null>(null);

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

  const moodIndex = MOODS.indexOf(mood) + 1;
  const moodLabel = dict.options.moods[mood].label;
  const moodNote = dict.options.moods[mood].note;
  const moodHex = MOOD_COLORS[mood];
  const formattedMoodIdx = String(moodIndex).padStart(2, "0");
  const formattedDrinkIdx = String(currentIndex + 1).padStart(2, "0");

  function stepDrink(delta: number) {
    if (shown.length < 2) return;
    setInteracted(true);
    setStepDir(delta >= 0 ? 1 : -1);
    setTick((v) => v + delta);
  }

  function selectMood(code: Mood) {
    if (code === mood) return;
    setInteracted(true);
    setStepDir(MOODS.indexOf(code) >= MOODS.indexOf(mood) ? 1 : -1);
    setPicked(code);
    setTick(0);
  }

  return (
    <section
      aria-labelledby="home-title"
      className="relative border-b border-ink/[0.12] bg-canvas text-ink"
    >
      {/* Subtle ultrawide bleed so the pigment wall extends cleanly past 1440px on large monitors */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-[50vw] transition-colors duration-[var(--dur-field)] ease-out lg:block"
        style={{ backgroundColor: moodHex }}
      />

      <div className="relative mx-auto grid w-full max-w-[1440px] grid-cols-1 lg:min-h-[min(calc(100svh-3.5rem),54rem)] lg:grid-cols-12">
        {/* Left Editorial Column */}
        <div className="relative z-10 flex flex-col justify-between bg-canvas px-5 pt-7 pb-8 sm:px-[clamp(24px,4vw,52px)] sm:pt-9 sm:pb-10 lg:col-span-5 lg:border-r lg:border-ink/[0.12] lg:py-11">
          <div className="eyebrow-mono flex items-center justify-between gap-4 text-note">
            <span className="inline-flex items-center gap-1.5 num">
              <span>NO.</span>
              <span className="inline-flex overflow-hidden">
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span key={formattedMoodIdx} {...numberTick(stepDir)} className="inline-block">
                    {formattedMoodIdx}
                  </motion.span>
                </AnimatePresence>
              </span>
              <span>/ 06 ·</span>
              <AnimatePresence initial={false} mode="wait">
                <motion.span key={mood} {...swap()} className="inline-block">
                  {moodLabel}
                </motion.span>
              </AnimatePresence>
            </span>
            <span>CN · EN</span>
          </div>

          <div className="my-auto py-7 sm:py-9 lg:py-8">
            <motion.h1 {...enter(0)} id="home-title" className="headline text-ink">
              <span className="block">{dict.home.headline[0]}</span>
              <span className="block">{dict.home.headline[1]}</span>
            </motion.h1>

            <motion.p
              {...enter(1)}
              className={`mt-5 text-[0.9375rem] leading-relaxed text-note sm:text-[1rem] ${
                locale === "cn" ? "max-w-[26em]" : "max-w-[38ch]"
              }`}
            >
              {dict.home.lede}
            </motion.p>

            {/* Mobile inline glass preview — shares the same pigment wash & directional motion */}
            {active && (
              <div
                className="studio-plinth relative mt-6 overflow-hidden rounded-[2px] p-4 lg:hidden"
                style={{ "--plinth-mood": moodHex } as CSSProperties}
              >
                <div className="flex items-center justify-between text-[11px] font-mono tracking-[0.06em] text-ink/70">
                  <span className="inline-flex items-center gap-1.5 num">
                    <span>{format(dict.home.pouredFor, { mood: moodLabel })}</span>
                    {shown.length > 1 && (
                      <span>
                        · {formattedDrinkIdx}/{String(shown.length).padStart(2, "0")}
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {shown.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => stepDrink(-1)}
                          aria-label={dict.home.prevDrink}
                          className="grid size-7 place-items-center rounded-[2px] border border-ink/20 bg-elevated/30 text-ink transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] active:scale-95 active:duration-[var(--dur-press)]"
                        >
                          <ChevronLeft className="size-3.5" strokeWidth={1.6} />
                        </button>
                        <button
                          type="button"
                          onClick={() => stepDrink(1)}
                          aria-label={dict.home.nextDrink}
                          className="grid size-7 place-items-center rounded-[2px] border border-ink/20 bg-elevated/30 text-ink transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] active:scale-95 active:duration-[var(--dur-press)]"
                        >
                          <ChevronRight className="size-3.5" strokeWidth={1.6} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div className="relative mx-auto my-2 flex aspect-[4/3.1] w-full max-w-[18rem] items-center justify-center overflow-hidden">
                  <AnimatePresence initial={false} mode="wait">
                    <motion.div
                      key={active.slug}
                      initial={!interacted || reduce ? false : { opacity: 0, scale: 0.985, x: stepDir * STEP_SHIFT }}
                      animate={{ opacity: 1, scale: 1, x: 0 }}
                      exit={
                        !interacted || reduce
                          ? { opacity: 0, transition: { duration: 0.01 } }
                          : { opacity: 0, scale: 0.99, x: -stepDir * 10, transition: { duration: DUR.exit, ease: EASE_IN } }
                      }
                      transition={{ duration: interacted && !reduce ? DUR.turn : 0, ease: EASE_OUT }}
                      className="flex size-full items-center justify-center"
                    >
                      <Link
                        href={localizePath(`/cocktail/${active.slug}`, locale)}
                        className="flex size-full items-center justify-center"
                      >
                        <Image
                          src={active.imageUrl}
                          alt={active.name}
                          width={480}
                          height={480}
                          priority
                          unoptimized
                          className="specimen h-full w-auto max-w-full p-1"
                        />
                      </Link>
                    </motion.div>
                  </AnimatePresence>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-t border-ink/[0.14] pt-2.5">
                  <AnimatePresence initial={false} mode="wait">
                    <motion.div key={active.slug} {...swap()} className="min-w-0 truncate">
                      <Link
                        href={localizePath(`/cocktail/${active.slug}`, locale)}
                        className="font-display text-lg font-medium text-ink"
                      >
                        {active.name}
                      </Link>
                    </motion.div>
                  </AnimatePresence>
                  <Link
                    href={localizePath(`/cocktail/${active.slug}`, locale)}
                    className="link group/link shrink-0 inline-flex items-center gap-1 text-xs font-medium"
                  >
                    <span>{dict.home.viewRecipe}</span>
                    <span aria-hidden className="arrow">→</span>
                  </Link>
                </div>
              </div>
            )}

            {/* Architectural 2×3 Mood Matrix with sliding obsidian selection plate */}
            <fieldset className="mt-7 border-0 p-0 sm:mt-8">
              <div className="mb-2.5 flex items-baseline justify-between gap-3 text-xs">
                <legend className="font-medium text-note">{dict.home.moodPrompt}</legend>
                <AnimatePresence initial={false} mode="wait">
                  <motion.span key={mood} {...swap()} className="truncate font-medium text-ink">
                    {moodNote}
                  </motion.span>
                </AnimatePresence>
              </div>

              <div className="grid grid-cols-3 border-t border-l border-ink/[0.14]">
                {MOODS.map((code) => {
                  const selected = code === mood;
                  return (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => selectMood(code)}
                      className={cn(
                        "group/mood relative flex min-h-11 items-center gap-2 overflow-hidden border-r border-b border-ink/[0.14] px-2.5 py-2.5 text-left text-[0.8125rem] whitespace-nowrap transition-[background-color,color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.98] active:duration-[var(--dur-press)] sm:gap-2.5 sm:px-3.5",
                        selected ? "font-medium text-elevated" : "bg-transparent text-note hover:bg-elevated hover:text-ink",
                      )}
                    >
                      {selected && (
                        <motion.span
                          layoutId={reduce ? undefined : "hero-mood-cell"}
                          transition={SPRING_SETTLE}
                          aria-hidden
                          className="absolute inset-0 bg-ink"
                        />
                      )}
                      <span
                        aria-hidden
                        className={cn(
                          "relative z-10 size-2.5 shrink-0 rounded-[1px] ring-1 transition-colors duration-[var(--dur-feedback)]",
                          selected ? "ring-white/30" : "ring-ink/12",
                        )}
                        style={{ backgroundColor: MOOD_COLORS[code] }}
                      />
                      <span className="relative z-10 truncate">{dict.options.moods[code].label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <motion.div {...enter(2)} className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button
                render={<Link href={`${localizePath("/questions", locale)}?mood=${mood}`} />}
                className={cn(
                  "min-h-12 px-7 text-[0.9375rem] max-sm:w-full",
                  locale === "en" ? "sm:min-w-[14.75rem]" : "sm:min-w-[11.5rem]",
                )}
              >
                <motion.span
                  key={mood}
                  initial={reduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                  className="inline-flex items-center gap-2"
                >
                  <span>{format(dict.home.ctaForMood, { mood: moodLabel })}</span>
                  <span aria-hidden className="arrow">→</span>
                </motion.span>
              </Button>

              <SurpriseModal
                locale={locale}
                drinks={allDrinks}
                dict={{ surprise: dict.surprise, bar: dict.bar, options: dict.options, vocab: dict.vocab }}
                variant="hero"
              />
            </motion.div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/[0.1] pt-4 text-xs text-note">
            <span>{dict.home.ctaNote}</span>
            <span className="num">{format(dict.home.heroMenuCount, { n: allDrinks.length })}</span>
          </div>
        </div>

        {/* Right Full-Bleed Pigment Stage (Desktop) */}
        <motion.figure
          ref={figure as React.Ref<HTMLElement>}
          {...enter(0)}
          className="studio-plinth relative hidden flex-col justify-between overflow-hidden px-8 py-9 lg:col-span-7 lg:flex xl:px-12 xl:py-11"
          style={{ "--plinth-mood": moodHex } as CSSProperties}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocusCapture={() => setHeld(true)}
          onBlurCapture={() => setHeld(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              stepDrink(-1);
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              stepDrink(1);
            }
          }}
        >
          {/* Stage Top Bar */}
          <div className="flex items-center justify-between gap-4">
            <span className="eyebrow-mono inline-flex items-center gap-1.5 text-ink/75 num">
              <AnimatePresence initial={false} mode="wait">
                <motion.span key={mood} {...swap()} className="inline-block">
                  {format(dict.home.pouredFor, { mood: moodLabel })}
                </motion.span>
              </AnimatePresence>
              {shown.length > 1 && (
                <>
                  <span>·</span>
                  <span className="inline-flex overflow-hidden">
                    <AnimatePresence initial={false} mode="popLayout">
                      <motion.span key={`${mood}-${formattedDrinkIdx}`} {...numberTick(stepDir)} className="inline-block">
                        {formattedDrinkIdx}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                  <span>/ {String(shown.length).padStart(2, "0")}</span>
                </>
              )}
            </span>

            <div className="flex items-center gap-1.5">
              {active && (
                <FavoriteButton
                  drink={{ ...active, imageUrl: active.imageUrl ?? active.thumbnailUrl }}
                  saveLabel={dict.bar.saveDrink}
                  savedLabel={dict.bar.savedDrink}
                  className="size-8.5 border-ink/20 bg-elevated/25 hover:bg-elevated/60"
                />
              )}
              {shown.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepDrink(-1)}
                    aria-label={dict.home.prevDrink}
                    className="grid size-8.5 place-items-center rounded-[2px] border border-ink/20 bg-elevated/25 text-ink transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] hover:border-ink/45 hover:bg-elevated/60 active:scale-95 active:duration-[var(--dur-press)]"
                  >
                    <ChevronLeft className="size-3.5" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaused((v) => !v)}
                    aria-label={paused ? dict.home.playRotation : dict.home.pauseRotation}
                    className="grid size-8.5 place-items-center rounded-[2px] border border-ink/20 bg-elevated/25 text-ink transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] hover:border-ink/45 hover:bg-elevated/60 active:scale-95 active:duration-[var(--dur-press)]"
                  >
                    <AnimatePresence initial={false} mode="wait">
                      <motion.span key={paused ? "play" : "pause"} {...iconSwap()} className="inline-flex">
                        {paused ? (
                          <Play className="size-3 translate-x-[0.5px]" strokeWidth={1.6} />
                        ) : (
                          <Pause className="size-3" strokeWidth={1.6} />
                        )}
                      </motion.span>
                    </AnimatePresence>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepDrink(1)}
                    aria-label={dict.home.nextDrink}
                    className="grid size-8.5 place-items-center rounded-[2px] border border-ink/20 bg-elevated/25 text-ink transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] hover:border-ink/45 hover:bg-elevated/60 active:scale-95 active:duration-[var(--dur-press)]"
                  >
                    <ChevronRight className="size-3.5" strokeWidth={1.6} />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Monumental Studio Cocktail Photograph */}
          <div className="group relative mx-auto my-auto h-[clamp(25rem,56vh,35rem)] w-full max-w-[36rem]">
            <span aria-hidden className="glass-shadow absolute inset-x-[30%] bottom-[13%] h-[3.5%]" />
            <AnimatePresence initial={false}>
              {active && (
                <motion.div
                  key={active.slug}
                  initial={!interacted || reduce ? false : { opacity: 0, scale: 0.985, x: stepDir * STEP_SHIFT }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={
                    !interacted || reduce
                      ? { opacity: 0, transition: { duration: 0.01 } }
                      : {
                          opacity: 0,
                          scale: 0.99,
                          x: -stepDir * 12,
                          transition: { duration: DUR.exit, ease: EASE_IN },
                        }
                  }
                  transition={{ duration: interacted && !reduce ? DUR.turn : 0, ease: EASE_OUT }}
                  className="absolute inset-0"
                >
                  <Link
                    href={localizePath(`/cocktail/${active.slug}`, locale)}
                    className="relative block size-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
                  >
                    <Image
                      src={active.imageUrl}
                      alt={active.name}
                      fill
                      priority
                      unoptimized
                      sizes="560px"
                      className="specimen scale-[0.94] p-2 transition-[translate,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1.5 group-hover:scale-[0.98]"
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

          {/* Stage Hairline Caption Footer */}
          {active && (
            <figcaption className="flex items-baseline justify-between gap-6 border-t border-ink/[0.15] pt-4">
              <AnimatePresence initial={false} mode="wait">
                <motion.div
                  key={active.slug}
                  initial={reduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                  transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                  className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5"
                >
                  <Link
                    href={localizePath(`/cocktail/${active.slug}`, locale)}
                    className="font-display text-[1.625rem] font-medium leading-tight text-ink transition-opacity hover:opacity-70"
                  >
                    {active.name}
                  </Link>
                  {active.altName && active.altName !== active.name && (
                    <span className="truncate text-small text-ink/70">{active.altName}</span>
                  )}
                  <span className="text-xs text-ink/65">
                    · {spiritAndStrengthLabels(active.baseSpirit, active.alcoholLevel, dict.vocab.spirits, dict.vocab.alcohol).join(" · ")}
                  </span>
                </motion.div>
              </AnimatePresence>
              <Link
                href={localizePath(`/cocktail/${active.slug}`, locale)}
                className="link group/link shrink-0 inline-flex items-center gap-1.5 text-small font-medium text-ink"
              >
                <span>{dict.home.viewRecipe}</span>
                <span aria-hidden className="arrow">→</span>
              </Link>
            </figcaption>
          )}
        </motion.figure>
      </div>
    </section>
  );
}
