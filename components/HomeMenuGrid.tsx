"use client";

import { useState } from "react";
import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CocktailCard } from "@/components/CocktailCard";
import { Tabs, TabsList, TabsTab } from "@/components/ui/tabs";
import { canMakeWithPantry, usePantry } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MOODS, type Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS, MOOD_DOTS } from "@/lib/moods";
import { DUR, EASE_IN, EASE_OUT, NUDGE, SPRING_SETTLE, notice } from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";

const FEATURED_CLUSTERS: readonly Mood[] = ["unwind", "romantic", "reflect", "spark"];

/**
 * COSMOS BAR Home Exploration Band:
 * 1. Authentic Cosmos 3-Panel Mood Triptych Clusters (clickable to filter or explore)
 * 2. coss ui Tabs (segmented pill track with Base UI Indicator) above clean specimen cards
 */
export function HomeMenuGrid({
  locale,
  drinks,
  dict,
}: {
  locale: Locale;
  drinks: DrinkSummary[];
  dict: Pick<Dictionary, "home" | "options" | "vocab" | "bar">;
}) {
  const [filterMood, setFilterMood] = useState<Mood | "all">("all");
  const pantry = usePantry();
  const reduce = useReducedMotion();

  const availableMoods = MOODS.filter((code) => drinks.some((d) => d.mood === code));
  const visible = (filterMood === "all" ? drinks : drinks.filter((d) => d.mood === filterMood)).slice(0, 8);

  const usedFallbackSlugs = new Set<string>();
  const clusters = FEATURED_CLUSTERS.map((mood) => {
    const moodDrinks = drinks.filter((d) => d.mood === mood && d.imageUrl);
    const panes = moodDrinks.slice(0, 3);
    if (panes.length < 3) {
      const seen = new Set(panes.map((d) => d.slug));
      for (const candidate of drinks) {
        if (!candidate.imageUrl || seen.has(candidate.slug) || usedFallbackSlugs.has(candidate.slug)) continue;
        panes.push(candidate);
        seen.add(candidate.slug);
        usedFallbackSlugs.add(candidate.slug);
        if (panes.length === 3) break;
      }
    }
    return { mood, count: moodDrinks.length, panes };
  }).filter((c) => c.panes.length > 0);

  return (
    <div>
      {/* Authentic Cosmos 3-Panel Mood Triptych Clusters */}
      {clusters.length > 0 && (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {clusters.map((cluster, clusterIndex) => (
            <Link
              key={cluster.mood}
              href={`${localizePath("/gallery", locale)}?mood=${cluster.mood}`}
              className="group block"
            >
              <div className="grid h-[172px] grid-cols-3 gap-[2px] overflow-hidden rounded-[20px] border border-ink/[0.07] bg-white p-[3px] shadow-[0_1px_2px_rgba(18,18,16,0.03)] transition-[transform,box-shadow,border-color] duration-300 ease-out group-hover:-translate-y-0.5 group-hover:border-ink/[0.12] group-hover:shadow-[0_16px_36px_-12px_rgba(18,18,16,0.1)]">
                {cluster.panes.map((drink, i) => (
                  <div
                    key={`${cluster.mood}-${drink.slug}-${i}`}
                    className={`relative flex items-center justify-center p-3 ${
                      i === 0 ? "rounded-l-[16px]" : i === 2 ? "rounded-r-[16px]" : ""
                    }`}
                    style={{ backgroundColor: MOOD_COLORS[drink.mood ?? cluster.mood] }}
                  >
                    {drink.imageUrl && (
                      <div className="relative h-[84%] w-full">
                        <Image
                          src={drink.imageUrl}
                          alt=""
                          fill
                          quality={85}
                          sizes="130px"
                          className="specimen transition-transform duration-300 ease-out group-hover:scale-105"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2 px-0.5">
                <p className="font-editorial text-[1.0625rem] font-medium text-ink">
                  {dict.options.moods[cluster.mood].label}
                </p>
                <span className="font-mono text-[10.5px] tracking-[0.08em] text-note/80 num">
                  {String(clusterIndex + 1).padStart(2, "0")} · {cluster.count}
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 px-0.5 text-xs text-note">
                <span
                  aria-hidden
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: MOOD_DOTS[cluster.mood] }}
                />
                <span className="truncate">{dict.options.moods[cluster.mood].note}</span>
              </p>
            </Link>
          ))}
        </div>
      )}

      {/* Interactive Open Hairline Filter Tabs powered by coss ui (@base-ui/react) Tabs */}
      {availableMoods.length > 1 && (
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-b border-ink/[0.085]">
          <Tabs
            value={filterMood}
            onValueChange={(value) => setFilterMood(value as Mood | "all")}
            className="max-w-full"
          >
            <TabsList
              variant="underline"
              aria-label={dict.home.moodPrompt}
              className="no-scrollbar max-w-full justify-start gap-2 overflow-x-auto bg-transparent p-0"
            >
              {(["all", ...availableMoods] as const).map((code) => (
                <TabsTab
                  key={code}
                  value={code}
                  className="rounded-none px-2.5 pb-3 text-[0.84375rem] data-active:font-semibold"
                >
                  {code !== "all" && (
                    <span
                      aria-hidden
                      className="size-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: MOOD_DOTS[code] }}
                    />
                  )}
                  <span>{code === "all" ? dict.home.allMoods : dict.options.moods[code].label}</span>
                </TabsTab>
              ))}
            </TabsList>
          </Tabs>

          <AnimatePresence initial={false} mode="wait">
            {filterMood !== "all" && (
              <motion.div key={filterMood} {...notice()} className="pb-2.5">
                <Link
                  href={`${localizePath("/gallery", locale)}?mood=${filterMood}`}
                  className="group/link inline-flex items-center gap-1 text-xs font-medium text-ink hover:opacity-75"
                >
                  <span>{format(dict.home.exploreMood, { mood: dict.options.moods[filterMood].label })}</span>
                  <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      <ul className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-10">
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((drink) => {
            const meta = Array.from(
              new Set([
                ...spiritAndStrengthLabels(drink.baseSpirit, drink.alcoholLevel, dict.vocab.spirits, dict.vocab.alcohol),
                ...drink.flavorProfiles.slice(0, 1).map((f) => dict.vocab.flavors[f]),
              ]),
            ).join(" · ");
            return (
              <motion.li
                key={drink.slug}
                layout={reduce ? false : "position"}
                initial={reduce ? false : { opacity: 0, y: NUDGE }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98, transition: { duration: DUR.exit, ease: EASE_IN } }}
                transition={reduce ? { duration: 0 } : { layout: SPRING_SETTLE, duration: DUR.turn, ease: EASE_OUT }}
                className="min-w-0"
              >
                <CocktailCard
                  drink={drink}
                  locale={locale}
                  meta={meta}
                  moodLabel={drink.mood ? dict.options.moods[drink.mood].label : undefined}
                  readyInBar={canMakeWithPantry(drink.baseSpirit, pantry)}
                  inBarLabel={dict.bar.inYourBar}
                  saveLabel={dict.bar.saveDrink}
                  savedLabel={dict.bar.savedDrink}
                  aspectClass="aspect-[4/4.65]"
                  titleAs="p"
                  sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 46vw"
                />
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}
