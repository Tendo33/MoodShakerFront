"use client";

import { useState } from "react";
import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import Link from "next/link";
import { CocktailCard } from "@/components/CocktailCard";
import { canMakeWithPantry, usePantry } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MOODS, type Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";
import { DUR, EASE_IN, EASE_OUT, NUDGE, SPRING_SETTLE, notice } from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";

/** Architectural hairline mood tabs above smoothly reflowing unframed gallery plates. */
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

  return (
    <div>
      {availableMoods.length > 1 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-b border-ink/[0.1]">
          <div
            className="no-scrollbar -mb-px flex max-w-full items-center gap-5 overflow-x-auto sm:gap-7"
            role="tablist"
            aria-label={dict.home.moodPrompt}
          >
            {(["all", ...availableMoods] as const).map((code) => {
              const active = filterMood === code;
              return (
                <button
                  key={code}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilterMood(code)}
                  className={`relative inline-flex shrink-0 items-center gap-2 py-3.5 text-[0.8125rem] whitespace-nowrap transition-[color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.98] active:duration-[var(--dur-press)] ${
                    active ? "font-medium text-ink" : "text-note hover:text-ink"
                  }`}
                >
                  {code !== "all" && (
                    <span
                      aria-hidden
                      className="size-2 shrink-0 rounded-[1px] ring-1 ring-ink/10"
                      style={{ backgroundColor: MOOD_COLORS[code] }}
                    />
                  )}
                  <span>{code === "all" ? dict.home.allMoods : dict.options.moods[code].label}</span>
                  {active && (
                    <motion.span
                      layoutId={reduce ? undefined : "home-mood-tab"}
                      transition={SPRING_SETTLE}
                      aria-hidden
                      className="absolute inset-x-0 bottom-0 h-[1.5px] bg-ink"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <AnimatePresence initial={false} mode="wait">
            {filterMood !== "all" && (
              <motion.div key={filterMood} {...notice()}>
                <Link
                  href={`${localizePath("/gallery", locale)}?mood=${filterMood}`}
                  className="link group/link inline-flex items-center gap-1 py-2 text-xs font-medium"
                >
                  <span>{format(dict.home.exploreMood, { mood: dict.options.moods[filterMood].label })}</span>
                  <span aria-hidden className="arrow">→</span>
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-11">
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
                  aspectClass="aspect-[4/5]"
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
