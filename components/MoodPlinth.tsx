"use client";

import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/action-button";
import { Tooltip, TooltipPopup, TooltipTrigger } from "@/components/ui/tooltip";

const SurpriseModal = dynamic(
  () => import("@/components/SurpriseModal").then((mod) => mod.SurpriseModal),
);
import { format, type Dictionary } from "@/lib/dictionaries";
import { MOODS, type AlcoholLevel, type BaseSpirit, type Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS, MOOD_DOTS, moodForHour } from "@/lib/moods";
import { DUR, EASE_OUT, SPRING_SETTLE, enter, swap } from "@/lib/motion";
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

const noSubscription = () => () => {};

/**
 * Spatial coordinates for the 12 orbiting cocktail specimens on desktop (3 depth rings)
 * plus curated 4-corner slots for mobile so cards never collide with center typography.
 */
const ORBIT_SLOTS = [
  { pos: "top-[28px] -left-[26px] w-[124px] h-[156px]", rot: -7, depth: 0.4, ring: "mid", dur: "11.5s", delay: "-1.2s", mobile: "" },
  { pos: "top-[58px] left-[10.5%] w-[144px] h-[164px]", rot: -4, depth: 0.9, ring: "near", dur: "9.8s", delay: "-4.1s", mobile: "mob-tl" },
  { pos: "top-[22px] left-[27.5%] w-[98px] h-[126px]", rot: 6, depth: 0.3, ring: "far", dur: "12.4s", delay: "-2.7s", mobile: "" },
  { pos: "top-[20px] right-[27.5%] w-[96px] h-[120px]", rot: -5, depth: 0.25, ring: "far", dur: "13.1s", delay: "-6.3s", mobile: "" },
  { pos: "top-[54px] right-[10.5%] w-[142px] h-[168px]", rot: 5, depth: 0.95, ring: "near", dur: "10.2s", delay: "-0.8s", mobile: "mob-tr" },
  { pos: "top-[94px] -right-[24px] w-[122px] h-[154px]", rot: -6, depth: 0.5, ring: "mid", dur: "11.8s", delay: "-5.5s", mobile: "" },
  { pos: "top-[43%] left-[2.6%] w-[132px] h-[152px]", rot: 5, depth: 0.7, ring: "mid", dur: "10.8s", delay: "-3.4s", mobile: "" },
  { pos: "top-[41%] right-[2.8%] w-[148px] h-[170px]", rot: -4, depth: 1.0, ring: "near", dur: "9.5s", delay: "-7.2s", mobile: "" },
  { pos: "bottom-[42px] left-[10.5%] w-[146px] h-[164px]", rot: -5, depth: 0.85, ring: "near", dur: "10.6s", delay: "-2.1s", mobile: "mob-bl" },
  { pos: "bottom-[26px] left-[29.5%] w-[104px] h-[130px]", rot: 7, depth: 0.35, ring: "far", dur: "12.8s", delay: "-8.0s", mobile: "" },
  { pos: "bottom-[28px] right-[29%] w-[106px] h-[134px]", rot: -6, depth: 0.35, ring: "far", dur: "12.2s", delay: "-4.9s", mobile: "" },
  { pos: "bottom-[40px] right-[10%] w-[142px] h-[168px]", rot: 5, depth: 0.8, ring: "mid", dur: "10.4s", delay: "-1.6s", mobile: "mob-br" },
] as const;

const MOBILE_SLOT_CLASSES: Record<string, string> = {
  "mob-tl": "max-lg:flex max-lg:top-4 max-lg:left-4 max-lg:w-[88px] max-lg:h-[104px] max-lg:-rotate-6",
  "mob-tr": "max-lg:flex max-lg:top-4 max-lg:right-4 max-lg:w-[88px] max-lg:h-[104px] max-lg:rotate-6",
  "mob-bl": "max-lg:flex max-lg:bottom-7 max-lg:left-5 max-lg:w-[92px] max-lg:h-[108px] max-lg:-rotate-5",
  "mob-br": "max-lg:flex max-lg:bottom-7 max-lg:right-5 max-lg:w-[92px] max-lg:h-[108px] max-lg:rotate-5",
};

/**
 * COSMOS BAR Spatial Floating Cocktail Universe Hero:
 * - 12 real cocktail specimens orbiting in 3 optical depth rings (4 corners on mobile)
 * - Centered display H1 with inline 2-card fanned cocktail cluster synced to mood
 * - Floating machined Mood Composer Bar (6 chromatic dots + sliding active pill + primary CTA)
 * - Live representative cocktail link, blind-pick trigger, and smooth scroll cue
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
  const [hoveredMood, setHoveredMood] = useState<Mood | null>(null);
  const mood = picked ?? hourMood;
  const spotlightMood = hoveredMood ?? picked;
  const heroRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  const forMood = drinks.filter((d) => d.mood === mood);
  const shown = forMood.length > 0 ? forMood : drinks;
  const leadDrink = shown[0] ?? drinks[0] ?? null;
  const backDrink =
    shown[1] ??
    drinks.find((d) => d.slug !== leadDrink?.slug && d.mood === "reflect") ??
    drinks.find((d) => d.slug !== leadDrink?.slug) ??
    leadDrink;

  // Build 12 distinct orbital specimens (cycling cleanly if fewer than 12 drinks exist)
  const orbitDrinks = ORBIT_SLOTS.map((_, index) => drinks[index % Math.max(drinks.length, 1)]).filter(Boolean);

  useEffect(() => {
    if (reduce) return;
    const hero = heroRef.current;
    if (!hero) return;
    let raf = 0;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = hero.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        cardRefs.current.forEach((node, i) => {
          if (!node) return;
          const depth = ORBIT_SLOTS[i]?.depth ?? 0.5;
          node.style.translate = `${(-nx * 24 * depth).toFixed(1)}px ${(-ny * 16 * depth).toFixed(1)}px`;
        });
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(raf);
      cardRefs.current.forEach((node) => {
        if (node) node.style.translate = "0px 0px";
      });
    };
    hero.addEventListener("pointermove", onMove, { passive: true });
    hero.addEventListener("pointerleave", onLeave, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
    };
  }, [reduce]);

  const moodLabel = dict.options.moods[mood].label;
  const moodTint = MOOD_COLORS[mood];

  return (
    <section
      ref={heroRef}
      aria-labelledby="home-title"
      className="relative grid min-h-[calc(100svh-56px)] place-items-center overflow-hidden bg-canvas text-ink max-lg:py-[134px] max-lg:pb-[158px] sm:min-h-[calc(100svh-72px)] lg:h-[min(calc(100svh-72px),860px)] lg:min-h-[720px]"
    >
      {/* Whisper gallery softbox behind the focal typography */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 56% 52% at 50% 48%, rgba(255, 255, 255, 0.96) 0%, rgba(252, 251, 249, 0.35) 55%, transparent 78%)",
        }}
      />

      {/* 3-Depth Floating Cocktail Cosmos */}
      <div className="pointer-events-none absolute inset-0" aria-hidden={false}>
        {ORBIT_SLOTS.map((slot, idx) => {
          const drink = orbitDrinks[idx];
          if (!drink) return null;
          const mobClass = slot.mobile ? MOBILE_SLOT_CLASSES[slot.mobile] : "max-lg:hidden";
          const isMatched = Boolean(spotlightMood && drink.mood === spotlightMood);
          const isDimmed = Boolean(spotlightMood && drink.mood !== spotlightMood);
          const ringDepth = isMatched
            ? "lg:opacity-100 lg:blur-none lg:z-15"
            : isDimmed
              ? "lg:opacity-42 lg:blur-[0.6px] lg:hover:opacity-100 lg:hover:blur-none"
              : slot.ring === "far"
                ? "lg:opacity-78 lg:blur-[0.3px] lg:hover:blur-none lg:hover:opacity-100"
                : slot.ring === "mid"
                  ? "lg:opacity-92 lg:hover:opacity-100"
                  : "lg:opacity-100";
          const tipLabel = drink.mood
            ? `${drink.name} · ${dict.options.moods[drink.mood].label}`
            : drink.name;

          return (
            <Tooltip key={`${slot.pos}-${drink.slug}`}>
              <TooltipTrigger
                render={
                  <Link
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    href={localizePath(`/cocktail/${drink.slug}`, locale)}
                    aria-label={drink.name}
                    className={cn(
                      "cosmos-plate pointer-events-auto absolute flex items-center justify-center rounded-[18px] p-2 transition-[transform,translate,box-shadow,opacity,filter] duration-[460ms] ease-out hover:z-30 hover:scale-[1.07] hover:shadow-[0_24px_52px_-12px_rgba(18,18,16,0.16)] focus-visible:z-30",
                      isMatched && "ring-1 ring-ink/14 shadow-[0_22px_48px_-10px_rgba(18,18,16,0.14)]",
                      slot.pos,
                      ringDepth,
                      mobClass,
                    )}
                    style={
                      {
                        backgroundColor: MOOD_COLORS[drink.mood ?? "reflect"],
                        transform: `rotate(${slot.rot}deg)${isMatched ? " scale(1.045)" : ""}`,
                      } as CSSProperties
                    }
                  />
                }
              >
                <div
                  className="cosmos-float-drift relative size-[90%]"
                  style={{ "--drift-dur": slot.dur, "--drift-delay": slot.delay } as CSSProperties}
                >
                  <Image
                    src={drink.thumbnailUrl ?? drink.imageUrl}
                    alt={drink.name}
                    fill
                    loading={idx === 1 || idx === 4 ? "eager" : "lazy"}
                    priority={idx === 1 || idx === 4}
                    quality={82}
                    sizes="150px"
                    className="specimen"
                  />
                </div>
              </TooltipTrigger>
              <TooltipPopup side="bottom" sideOffset={8}>
                {tipLabel}
              </TooltipPopup>
            </Tooltip>
          );
        })}
      </div>

      {/* Center Focal Composition */}
      <div
        className={cn(
          "relative z-20 flex w-full min-w-0 flex-col items-center px-4 text-center sm:px-6",
          locale === "en" ? "max-w-[880px]" : "max-w-[740px]",
        )}
      >
        <motion.p
          {...enter(0)}
          className="eyebrow-mono mb-4 inline-flex items-center gap-2 text-note/80 sm:mb-5"
        >
          <span
            aria-hidden
            className="size-1.5 rounded-full transition-colors duration-[var(--dur-field)]"
            style={{ backgroundColor: MOOD_DOTS[mood] }}
          />
          <span>
            {locale === "cn" ? "情绪鸡尾酒典藏 · 私人吧台" : "CURATED COCKTAIL ARCHIVE · PRIVATE BAR"}
          </span>
        </motion.p>

        <motion.h1 {...enter(0)} id="home-title" className="headline text-ink">
          {locale === "cn" ? (
            <>
              <span className="whitespace-nowrap">今晚想喝一杯</span>
              <br />
              <span className="whitespace-nowrap">属于</span>
              {leadDrink && (
                <Link
                  href={localizePath(`/cocktail/${leadDrink.slug}`, locale)}
                  aria-label={leadDrink.name}
                  className="group/fan relative mx-2.5 inline-flex h-[48px] w-[68px] -translate-y-1 align-middle sm:mx-3 sm:h-[68px] sm:w-[96px]"
                >
                  {backDrink && (
                    <span
                      className="absolute top-[3px] left-[24px] grid h-[44px] w-[38px] rotate-9 place-items-center rounded-[11px] border-[2.5px] border-white p-1 shadow-[0_0_0_1px_rgba(18,18,16,0.08),0_12px_24px_-6px_rgba(18,18,16,0.14)] transition-transform duration-300 ease-out group-hover/fan:translate-x-1 group-hover/fan:rotate-13 sm:left-[36px] sm:h-[64px] sm:w-[54px] sm:rounded-[14px]"
                      style={{ backgroundColor: MOOD_COLORS[backDrink.mood ?? "reflect"] }}
                    >
                      <span className="relative block size-[92%]">
                        <Image src={backDrink.thumbnailUrl ?? backDrink.imageUrl} alt="" fill quality={82} sizes="64px" className="specimen" />
                      </span>
                    </span>
                  )}
                  <span
                    className="absolute top-0 left-[2px] grid h-[44px] w-[38px] -rotate-6 place-items-center rounded-[11px] border-[2.5px] border-white p-1 shadow-[0_0_0_1px_rgba(18,18,16,0.08),0_12px_24px_-6px_rgba(18,18,16,0.14)] transition-[transform,background-color] duration-300 ease-out group-hover/fan:-translate-x-1 group-hover/fan:-rotate-10 sm:h-[64px] sm:w-[54px] sm:rounded-[14px]"
                    style={{ backgroundColor: moodTint }}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={leadDrink.slug}
                        initial={reduce ? false : { opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                        transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                        className="relative block size-[92%]"
                      >
                        <Image src={leadDrink.thumbnailUrl ?? leadDrink.imageUrl} alt="" fill priority quality={85} sizes="64px" className="specimen" />
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </Link>
              )}
              <span className="whitespace-nowrap">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={mood} {...swap()} className="inline-block">
                    {moodLabel}
                  </motion.span>
                </AnimatePresence>
                的酒
              </span>
            </>
          ) : (
            <>
              <span className="whitespace-nowrap">{dict.home.headline[0]}</span>
              <br />
              <span className="inline-flex flex-wrap items-center justify-center">
                {leadDrink && (
                  <Link
                    href={localizePath(`/cocktail/${leadDrink.slug}`, locale)}
                    aria-label={leadDrink.name}
                    className="group/fan relative mr-3 inline-flex h-[46px] w-[66px] -translate-y-0.5 align-middle sm:mr-3.5 sm:h-[64px] sm:w-[92px]"
                  >
                    {backDrink && (
                      <span
                        className="absolute top-[3px] left-[22px] grid h-[42px] w-[36px] rotate-9 place-items-center rounded-[11px] border-[2.5px] border-white p-1 shadow-[0_0_0_1px_rgba(18,18,16,0.08),0_12px_24px_-6px_rgba(18,18,16,0.14)] transition-transform duration-300 ease-out group-hover/fan:translate-x-1 group-hover/fan:rotate-13 sm:left-[34px] sm:h-[60px] sm:w-[52px] sm:rounded-[14px]"
                        style={{ backgroundColor: MOOD_COLORS[backDrink.mood ?? "reflect"] }}
                      >
                        <span className="relative block size-[92%]">
                          <Image src={backDrink.imageUrl} alt="" fill sizes="64px" className="specimen" />
                        </span>
                      </span>
                    )}
                    <span
                      className="absolute top-0 left-[2px] grid h-[42px] w-[36px] -rotate-6 place-items-center rounded-[11px] border-[2.5px] border-white p-1 shadow-[0_0_0_1px_rgba(18,18,16,0.08),0_12px_24px_-6px_rgba(18,18,16,0.14)] transition-[transform,background-color] duration-300 ease-out group-hover/fan:-translate-x-1 group-hover/fan:-rotate-10 sm:h-[60px] sm:w-[52px] sm:rounded-[14px]"
                      style={{ backgroundColor: moodTint }}
                    >
                      <span className="relative block size-[92%]">
                        <Image src={leadDrink.thumbnailUrl ?? leadDrink.imageUrl} alt="" fill priority quality={85} sizes="64px" className="specimen" />
                      </span>
                    </span>
                  </Link>
                )}
                <span className="italic">{dict.home.headline[1]}</span>
              </span>
            </>
          )}
        </motion.h1>

        {/* Floating Machined Mood Composer Pill */}
        <motion.div
          {...enter(1)}
          className={cn(
            "cosmos-composer mt-6 flex w-full min-w-0 flex-col gap-2.5 rounded-[22px] p-2.5 sm:mt-8 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:rounded-full sm:py-1.5 sm:pr-1.5 sm:pl-2.5",
            locale === "en" ? "max-w-[820px]" : "max-w-[660px]",
          )}
        >
          <div
            role="group"
            aria-label={dict.home.moodPrompt}
            className="no-scrollbar flex w-full min-w-0 items-center justify-between gap-0.5 overflow-x-auto sm:w-auto sm:justify-start sm:gap-0.5"
          >
            {MOODS.map((code) => {
              const selected = code === mood;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setPicked(code)}
                  onMouseEnter={() => setHoveredMood(code)}
                  onMouseLeave={() => setHoveredMood(null)}
                  className={cn(
                    "relative inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-2 text-[0.78125rem] font-medium whitespace-nowrap transition-colors duration-[var(--dur-feedback)] sm:gap-1.5 sm:py-2",
                    locale === "en" ? "sm:px-2.5 sm:text-[0.8125rem]" : "sm:px-3 sm:text-[0.84375rem]",
                    selected ? "font-semibold text-ink" : "text-note hover:text-ink",
                  )}
                >
                  {selected && (
                    <motion.span
                      layoutId={reduce ? undefined : "cosmos-hero-mood-pill"}
                      transition={SPRING_SETTLE}
                      aria-hidden
                      className="absolute inset-0 rounded-full bg-surface shadow-[inset_0_0_0_1px_rgba(11,11,13,0.06)]"
                    />
                  )}
                  <span
                    aria-hidden
                    className={cn(
                      "relative z-10 size-1.5 shrink-0 rounded-full transition-transform duration-200",
                      selected ? "scale-125 opacity-100" : "opacity-65",
                    )}
                    style={{ backgroundColor: MOOD_DOTS[code] }}
                  />
                  <span className="relative z-10">{dict.options.moods[code].label}</span>
                </button>
              );
            })}
          </div>

          <Button
            render={<Link href={`${localizePath("/questions", locale)}?mood=${mood}`} />}
            size="lg"
            className="w-full shrink-0 sm:w-auto"
          >
            <span>{format(dict.home.ctaForMood, { mood: moodLabel })}</span>
            <ArrowRight className="size-3.5 arrow" strokeWidth={2} aria-hidden />
          </Button>
        </motion.div>

        {/* Quiet Live Tasting Ribbon */}
        <motion.div
          {...enter(2)}
          className="mt-5 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2 text-[0.8125rem] text-note sm:text-[0.84375rem]"
        >
          {leadDrink && (
            <Link
              href={localizePath(`/cocktail/${leadDrink.slug}`, locale)}
              className="group/prev inline-flex items-center gap-1 border-b border-ink/18 pb-0.5 font-medium text-ink transition-colors hover:border-ink"
            >
              <span>
                {locale === "cn" ? "今晚代表：" : "Tonight: "}
                {leadDrink.name}
                {leadDrink.altName && leadDrink.altName !== leadDrink.name ? ` · ${leadDrink.altName}` : ""}
              </span>
              <ArrowUpRight className="size-3.5 text-note transition-transform group-hover/prev:translate-x-0.5 group-hover/prev:-translate-y-0.5 group-hover/prev:text-ink" strokeWidth={1.75} aria-hidden />
            </Link>
          )}
          <span aria-hidden className="text-ink/20">·</span>
          <SurpriseModal
            locale={locale}
            drinks={allDrinks}
            dict={{ surprise: dict.surprise, bar: dict.bar, options: dict.options, vocab: dict.vocab }}
            variant="hero"
          />
          <span aria-hidden className="text-ink/20 max-sm:hidden">·</span>
          <Link
            href={localizePath("/gallery", locale)}
            className="group/link inline-flex items-center gap-1 font-medium text-note transition-colors hover:text-ink"
          >
            <span>{format(dict.home.heroMenuCount, { n: allDrinks.length })}</span>
            <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
          </Link>
        </motion.div>
      </div>

      {/* Subtle Scroll Cue */}
      <a
        href="#home-clusters"
        aria-label={dict.home.menuTitle}
        className="absolute bottom-5 left-1/2 z-20 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-ink/[0.08] bg-white/90 text-note shadow-xs backdrop-blur-sm transition-[transform,color] duration-200 hover:translate-y-0.5 hover:text-ink"
      >
        <ArrowDown className="size-4" strokeWidth={1.75} aria-hidden />
      </a>
    </section>
  );
}
