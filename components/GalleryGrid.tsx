"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { Search, Wine, X } from "lucide-react";
import { Button } from "@/components/action-button";
import { CocktailCard } from "@/components/CocktailCard";
import { canMakeWithPantry, openMyBarDrawer, usePantry } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { AlcoholLevel } from "@/lib/domain/vocabulary";
import type { Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { card, DUR, EASE_OUT, notice, swap } from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";

const STRENGTH_RANK: Record<AlcoholLevel, number> = { none: 0, low: 1, medium: 2, high: 3 };
type SortMode = "default" | "light" | "strong";

/** Apple Store Gallery Grid with `/` Spotlight search, pantry filter, sliding sort, and uniform 4:5 bays. */
export function GalleryGrid({
  locale,
  drinks,
  initialMyBar = false,
  dict,
}: {
  locale: Locale;
  drinks: DrinkSummary[];
  initialMyBar?: boolean;
  dict: Pick<Dictionary, "gallery" | "options" | "vocab" | "bar">;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("default");
  const [onlyMyBar, setOnlyMyBar] = useState(initialMyBar);
  const inputRef = useRef<HTMLInputElement>(null);
  const pantry = usePantry();
  const reduce = useReducedMotion();
  const trimmed = query.trim().toLowerCase();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      event.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    let list = onlyMyBar && pantry.length > 0 ? drinks.filter((d) => canMakeWithPantry(d.baseSpirit, pantry)) : drinks;
    if (trimmed) {
      list = list.filter((d) => {
        const hay = [
          d.name,
          d.altName,
          dict.vocab.spirits[d.baseSpirit],
          dict.vocab.alcohol[d.alcoholLevel],
          d.mood ? dict.options.moods[d.mood].label : "",
          ...d.flavorProfiles.map((f) => dict.vocab.flavors[f]),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(trimmed);
      });
    }
    if (sort === "default") return list;
    return [...list].sort((a, b) => {
      const diff = STRENGTH_RANK[a.alcoholLevel] - STRENGTH_RANK[b.alcoholLevel];
      return sort === "light" ? diff : -diff;
    });
  }, [drinks, trimmed, sort, onlyMyBar, pantry, dict]);

  const pantryReadyCount = useMemo(
    () => (pantry.length > 0 ? drinks.filter((d) => canMakeWithPantry(d.baseSpirit, pantry)).length : 0),
    [drinks, pantry],
  );

  const sortOptions: { key: SortMode; label: string }[] = [
    { key: "default", label: dict.gallery.sortDefault },
    { key: "light", label: dict.gallery.sortLightFirst },
    { key: "strong", label: dict.gallery.sortStrongFirst },
  ];

  const countLabel =
    onlyMyBar && pantry.length > 0
      ? format(dict.gallery.myBarCount, { n: filtered.length })
      : format(dict.gallery.resultCount, { n: filtered.length });

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-note" strokeWidth={1.65} aria-hidden />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setQuery("");
                  inputRef.current?.blur();
                }
              }}
              placeholder={dict.gallery.searchPlaceholder}
              aria-label={dict.gallery.searchPlaceholder}
              className="h-10 w-full rounded-full border border-black/[0.06] bg-white pr-10 pl-10 text-small text-ink shadow-[0_1px_4px_rgba(0,0,0,0.03)] transition-[border-color,box-shadow] duration-[var(--dur-feedback)] placeholder:text-note/80 focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={dict.gallery.clearSearch}
                className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-note transition-colors hover:bg-surface hover:text-ink"
              >
                <X className="size-3.5" strokeWidth={1.75} />
              </button>
            ) : (
              <kbd
                aria-hidden
                className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md bg-surface px-1.5 py-0.5 font-mono text-[11px] leading-none text-note sm:inline-block"
              >
                /
              </kbd>
            )}
          </div>

          <button
            type="button"
            aria-pressed={pantry.length > 0 ? onlyMyBar : false}
            onClick={() => (pantry.length === 0 ? openMyBarDrawer("pantry") : setOnlyMyBar((v) => !v))}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[0.8125rem] font-medium whitespace-nowrap transition-[background-color,color,box-shadow,scale] duration-[var(--dur-feedback)] active:scale-[0.97] active:duration-[var(--dur-press)] ${
              onlyMyBar && pantry.length > 0
                ? "bg-ink text-white shadow-[0_2px_8px_rgba(0,0,0,0.14)]"
                : "bg-white text-ink shadow-[0_1px_4px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] hover:bg-desk/60"
            }`}
          >
            <Wine className="size-3.5" strokeWidth={1.65} aria-hidden />
            <span>{pantry.length > 0 ? dict.bar.makeWithBar : dict.bar.stockPantry}</span>
            {pantry.length > 0 && (
              <span
                className={`ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none num ${
                  onlyMyBar ? "bg-white/20 text-white" : "bg-surface text-ink"
                }`}
              >
                {pantryReadyCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-3">
          {drinks.length > 1 && (
            <div role="group" aria-label={dict.gallery.sortLabel} className="segmented-track no-scrollbar inline-flex max-w-full overflow-x-auto">
              {sortOptions.map((option) => {
                const on = sort === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSort(option.key)}
                    className={`relative shrink-0 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors duration-[var(--dur-feedback)] ease-out sm:px-3 ${
                      on ? "text-ink" : "text-note hover:text-ink"
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId={reduce ? undefined : "gallery-sort-thumb"}
                        transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                        aria-hidden
                        className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.1)] ring-1 ring-black/[0.04]"
                      />
                    )}
                    <span className="relative z-10">{option.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={countLabel} {...swap()} className="text-xs font-medium text-note num">
              {countLabel}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      {filtered.length === 0 ? (
        <motion.div
          {...notice()}
          className="mt-10 flex flex-col items-center justify-center rounded-[28px] bg-white px-6 py-16 text-center shadow-[0_2px_14px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04]"
        >
          <p className="text-lead text-ink">
            {query.trim() ? format(dict.gallery.noSearchMatch, { q: query.trim() }) : dict.gallery.empty}
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {query && (
              <Button variant="secondary" size="lg" onClick={() => setQuery("")}>
                {dict.gallery.clearSearch}
              </Button>
            )}
            {onlyMyBar && (
              <Button variant="secondary" size="lg" onClick={() => setOnlyMyBar(false)}>
                {dict.gallery.reset}
              </Button>
            )}
          </div>
        </motion.div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {filtered.map((drink, index) => {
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
                  priority={index < 4}
                  aspectClass="aspect-[4/5]"
                  transitionName={`drink-${drink.slug}`}
                />
              </motion.li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
