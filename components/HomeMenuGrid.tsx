"use client";

import { useState } from "react";
import * as motion from "motion/react-client";
import Link from "next/link";
import { Check } from "lucide-react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Specimen } from "@/components/Specimen";
import { canMakeWithPantry, usePantry } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MOODS, type Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";
import { card } from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";

const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;

/**
 * Editorial Curated Cellar on Home: borderless luminous alcoves, hairline
 * caption dividers, live Pantry match badges, and one-tap Favorite bookmarking.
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

  const availableMoods = MOODS.filter((code) => drinks.some((drink) => drink.mood === code));
  const visible =
    filterMood === "all"
      ? drinks.slice(0, 8)
      : drinks.filter((drink) => drink.mood === filterMood).slice(0, 8);

  return (
    <div>
      {availableMoods.length > 1 && (
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={dict.home.moodPrompt}>
            <button
              type="button"
              role="tab"
              aria-selected={filterMood === "all"}
              onClick={() => setFilterMood("all")}
              className={`inline-flex h-9 items-center rounded-full border px-4 text-small font-medium transition-[background-color,border-color,color] duration-[var(--dur-feedback)] ease-out ${
                filterMood === "all"
                  ? "border-ink bg-ink text-ivory"
                  : "border-ink/14 bg-transparent text-note hover:border-ink/35 hover:text-ink"
              }`}
            >
              {dict.home.allMoods}
            </button>
            {availableMoods.map((code) => {
              const active = filterMood === code;
              return (
                <button
                  key={code}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilterMood(code)}
                  className={`inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-small font-medium transition-[background-color,border-color,color] duration-[var(--dur-feedback)] ease-out ${
                    active
                      ? "border-ink bg-ink text-ivory"
                      : "border-ink/14 bg-transparent text-note hover:border-ink/35 hover:text-ink"
                  }`}
                >
                  <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: MOOD_COLORS[code] }} />
                  {dict.options.moods[code].label}
                </button>
              );
            })}
          </div>

          {filterMood !== "all" && (
            <Link
              href={`${localizePath("/gallery", locale)}?mood=${filterMood}`}
              className="link group/link inline-flex items-center gap-1.5 text-small font-medium text-ink"
            >
              {format(dict.home.exploreMood, { mood: dict.options.moods[filterMood].label })}
              <span aria-hidden className="arrow">→</span>
            </Link>
          )}
        </div>
      )}

      <ul key={filterMood} className="mt-9 grid grid-cols-2 gap-x-4 gap-y-11 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12">
        {visible.map((drink, index) => {
          const readyInBar = canMakeWithPantry(drink.baseSpirit, pantry);
          return (
            <motion.li key={drink.slug} {...card(index % 4)} className="min-w-0">
              <Link href={localizePath(`/cocktail/${drink.slug}`, locale)} className="group block">
                <Specimen
                  src={drink.thumbnailUrl}
                  alt={drink.name}
                  mood={drink.mood}
                  transitionName={`drink-${drink.slug}`}
                  sizes="(min-width: 1024px) 23vw, (min-width: 640px) 32vw, 48vw"
                  className="aspect-[4/5]"
                  badge={
                    readyInBar ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-night/85 px-2.5 py-1 text-[11px] font-medium text-ivory backdrop-blur-md">
                        <Check className="size-3" strokeWidth={2.2} aria-hidden />
                        {dict.bar.inYourBar}
                      </span>
                    ) : null
                  }
                  action={
                    <FavoriteButton
                      drink={{
                        slug: drink.slug,
                        name: drink.name,
                        altName: drink.altName,
                        mood: drink.mood,
                        baseSpirit: drink.baseSpirit,
                        alcoholLevel: drink.alcoholLevel,
                        imageUrl: drink.thumbnailUrl,
                      }}
                      saveLabel={dict.bar.saveDrink}
                      savedLabel={dict.bar.savedDrink}
                      quiet
                    />
                  }
                />

                {/* Zero-card-soup hairline editorial caption */}
                <div className="mt-4 flex items-start justify-between gap-2 border-t border-ink/10 pt-3">
                  <div className="min-w-0">
                    <p className="caption truncate text-ink underline-offset-4 group-hover:underline">
                      {drink.name}
                    </p>
                    {drink.altName && drink.altName !== drink.name && (
                      <p
                        className={
                          HAS_CJK.test(drink.altName)
                            ? "mt-0.5 truncate text-xs text-note"
                            : "flourish mt-0.5 truncate text-[0.95rem] text-note"
                        }
                      >
                        {drink.altName}
                      </p>
                    )}
                    <p className="mt-1.5 truncate text-xs text-note/85">
                      {Array.from(
                        new Set([
                          ...spiritAndStrengthLabels(
                            drink.baseSpirit,
                            drink.alcoholLevel,
                            dict.vocab.spirits,
                            dict.vocab.alcohol,
                          ),
                          ...drink.flavorProfiles.slice(0, 1).map((flavor) => dict.vocab.flavors[flavor]),
                        ]),
                      ).join(" · ")}
                    </p>
                  </div>
                  {drink.mood && (
                    <span className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 text-xs text-note">
                      <span
                        aria-hidden
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: MOOD_COLORS[drink.mood] }}
                      />
                      {dict.options.moods[drink.mood].label}
                    </span>
                  )}
                </div>
              </Link>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
