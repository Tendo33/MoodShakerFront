"use client";

import { useState } from "react";
import * as motion from "motion/react-client";
import { useReducedMotion } from "motion/react";
import Link from "next/link";
import { CocktailCard } from "@/components/CocktailCard";
import { canMakeWithPantry, usePantry } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MOODS, type Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";
import { card, DUR, EASE_OUT } from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";

/** Apple Store lineup preview: sliding dark-active mood rail over unified product tiles. */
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
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
          <div
            className="no-scrollbar inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-[22px] bg-[#e8e8ed]/90 p-1 sm:rounded-full"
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
                  className={`relative inline-flex h-8.5 items-center gap-1.5 rounded-full px-3.5 text-[0.8125rem] font-medium transition-colors duration-[var(--dur-feedback)] ease-out sm:px-4 ${
                    active ? "text-white" : "text-ink/75 hover:text-ink"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={reduce ? undefined : "home-mood-tab"}
                      transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                      aria-hidden
                      className="absolute inset-0 rounded-full bg-ink shadow-[0_2px_6px_rgba(0,0,0,0.14)]"
                    />
                  )}
                  {code !== "all" && (
                    <span aria-hidden className="relative z-10 size-1.5 rounded-full" style={{ backgroundColor: MOOD_COLORS[code] }} />
                  )}
                  <span className="relative z-10">{code === "all" ? dict.home.allMoods : dict.options.moods[code].label}</span>
                </button>
              );
            })}
          </div>

          {filterMood !== "all" && (
            <Link
              href={`${localizePath("/gallery", locale)}?mood=${filterMood}`}
              className="link group/link inline-flex items-center gap-1 text-small font-medium"
            >
              {format(dict.home.exploreMood, { mood: dict.options.moods[filterMood].label })}
              <span aria-hidden className="arrow">›</span>
            </Link>
          )}
        </div>
      )}

      <ul key={filterMood} className="mt-9 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
        {visible.map((drink, index) => {
          const meta = Array.from(
            new Set([
              ...spiritAndStrengthLabels(drink.baseSpirit, drink.alcoholLevel, dict.vocab.spirits, dict.vocab.alcohol),
              ...drink.flavorProfiles.slice(0, 1).map((f) => dict.vocab.flavors[f]),
            ]),
          ).join(" · ");
          return (
            <motion.li key={drink.slug} {...card(index % 4)} className="min-w-0">
              <CocktailCard
                drink={drink}
                locale={locale}
                meta={meta}
                moodLabel={drink.mood ? dict.options.moods[drink.mood].label : undefined}
                readyInBar={canMakeWithPantry(drink.baseSpirit, pantry)}
                inBarLabel={dict.bar.inYourBar}
                saveLabel={dict.bar.saveDrink}
                savedLabel={dict.bar.savedDrink}
                aspectClass="aspect-[4/4.3]"
                titleAs="p"
                sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 46vw"
              />
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
