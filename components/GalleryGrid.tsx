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
import {
  DUR,
  EASE_IN,
  EASE_OUT,
  NUDGE,
  SPRING_SETTLE,
  SPRING_TACTILE,
  iconSwap,
  notice,
} from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";

const STRENGTH_RANK: Record<AlcoholLevel, number> = { none: 0, low: 1, medium: 2, high: 3 };
type SortMode = "default" | "light" | "strong";

/** Architectural Gallery Grid with `/` search, Home Pantry filter, spring sort glides, and uniform 4:5 pigment plates. */
export function GalleryGrid({
  locale,
  drinks,
  initialMyBar = false,
  hasMorePages = false,
  dict,
}: {
  locale: Locale;
  drinks: DrinkSummary[];
  initialMyBar?: boolean;
  hasMorePages?: boolean;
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
      : locale === "en" && filtered.length === 1
        ? "1 drink"
        : format(dict.gallery.resultCount, { n: filtered.length });

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/[0.12] pb-5">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-note"
              strokeWidth={1.5}
              aria-hidden
            />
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
              className="h-10 w-full rounded-[2px] border border-ink/22 bg-elevated pr-9 pl-9 text-small text-ink transition-[border-color,box-shadow] duration-[var(--dur-feedback)] placeholder:text-note/75 focus:border-ink focus-visible:ring-1 focus-visible:ring-ink focus:outline-none"
            />
            <AnimatePresence initial={false} mode="wait">
              {query ? (
                <motion.button
                  key="clear"
                  type="button"
                  {...iconSwap()}
                  onClick={() => setQuery("")}
                  aria-label={dict.gallery.clearSearch}
                  className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center text-note transition-[color,scale] duration-[var(--dur-feedback)] hover:text-ink active:scale-90 active:duration-[var(--dur-press)]"
                >
                  <X className="size-3.5" strokeWidth={1.6} />
                </motion.button>
              ) : (
                <motion.kbd
                  key="slash"
                  {...iconSwap()}
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded-[2px] border border-ink/15 bg-canvas px-1.5 py-0.5 font-mono text-[10px] leading-none text-note sm:inline-block"
                >
                  /
                </motion.kbd>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            aria-pressed={pantry.length > 0 ? onlyMyBar : false}
            onClick={() => (pantry.length === 0 ? openMyBarDrawer("pantry") : setOnlyMyBar((v) => !v))}
            className={`inline-flex h-10 items-center gap-2 rounded-[2px] border px-3.5 text-[0.8125rem] font-medium whitespace-nowrap transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.98] active:duration-[var(--dur-press)] ${
              onlyMyBar && pantry.length > 0
                ? "border-ink bg-ink text-elevated"
                : "border-ink/22 bg-elevated text-ink hover:border-ink/48 hover:bg-surface"
            }`}
          >
            <Wine className="size-3.5" strokeWidth={1.5} aria-hidden />
            <span>{pantry.length > 0 ? dict.bar.makeWithBar : dict.bar.stockPantry}</span>
            {pantry.length > 0 && (
              <span
                className={`font-mono text-[11px] leading-none num ${
                  onlyMyBar ? "text-elevated/75" : "text-note"
                }`}
              >
                {pantryReadyCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-4">
          {drinks.length > 1 && (
            <div role="group" aria-label={dict.gallery.sortLabel} className="segmented-track no-scrollbar inline-flex max-w-full overflow-x-auto bg-elevated">
              {sortOptions.map((option) => {
                const on = sort === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSort(option.key)}
                    className={`relative shrink-0 rounded-[1px] px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-[color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.98] active:duration-[var(--dur-press)] sm:px-3 ${
                      on ? "text-elevated" : "text-note hover:text-ink"
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId={reduce ? undefined : "gallery-sort-thumb"}
                        transition={SPRING_TACTILE}
                        aria-hidden
                        className="absolute inset-0 rounded-[1px] bg-ink"
                      />
                    )}
                    <span className="relative z-10">{option.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <motion.p
            key={countLabel}
            initial={reduce ? false : { opacity: 0.55, y: -2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR.feedback, ease: EASE_OUT }}
            className="eyebrow-mono text-note num"
          >
            {countLabel}
          </motion.p>
        </div>
      </div>

      {hasMorePages && (trimmed || onlyMyBar || sort !== "default") && (
        <p className="mt-3 text-xs text-note">{dict.gallery.pageScopeNote}</p>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {filtered.length === 0 ? (
          <motion.div
            key="empty"
            {...notice()}
            className="mt-10 flex flex-col items-center justify-center border border-ink/[0.12] bg-elevated px-6 py-16 text-center"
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
          <motion.ul
            key="grid"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
            className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {filtered.map((drink, index) => {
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
                      priority={index < 4}
                      aspectClass="aspect-[4/5]"
                      transitionName={`drink-${drink.slug}`}
                    />
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
