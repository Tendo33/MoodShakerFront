"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as motion from "motion/react-client";
import Link from "next/link";
import { Check, Search, Wine, X } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/coss/card";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Specimen } from "@/components/Specimen";
import { Button } from "@/components/action-button";
import { canMakeWithPantry, openMyBarDrawer, usePantry } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { AlcoholLevel } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";
import { card } from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";

const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;
const STRENGTH_RANK: Record<AlcoholLevel, number> = { none: 0, low: 1, medium: 2, high: 3 };
type SortMode = "default" | "light" | "strong";

/**
 * Interactive Gallery Grid with `/` instant search, Home Bar Pantry filter,
 * strength sorting, Favorite bookmarking, and borderless luminous alcoves.
 */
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
    let list = drinks;
    if (onlyMyBar && pantry.length > 0) {
      list = list.filter((drink) => canMakeWithPantry(drink.baseSpirit, pantry));
    }
    if (trimmed) {
      list = list.filter((drink) => {
        const spirit = dict.vocab.spirits[drink.baseSpirit].toLowerCase();
        const alcohol = dict.vocab.alcohol[drink.alcoholLevel].toLowerCase();
        const mood = drink.mood ? dict.options.moods[drink.mood].label.toLowerCase() : "";
        const flavors = drink.flavorProfiles.map((f) => dict.vocab.flavors[f].toLowerCase()).join(" ");
        return (
          drink.name.toLowerCase().includes(trimmed) ||
          drink.altName.toLowerCase().includes(trimmed) ||
          spirit.includes(trimmed) ||
          alcohol.includes(trimmed) ||
          mood.includes(trimmed) ||
          flavors.includes(trimmed)
        );
      });
    }
    if (sort === "default") return list;
    return [...list].sort((a, b) => {
      const diff = STRENGTH_RANK[a.alcoholLevel] - STRENGTH_RANK[b.alcoholLevel];
      return sort === "light" ? diff : -diff;
    });
  }, [drinks, trimmed, sort, onlyMyBar, pantry, dict]);

  const sortOptions: { key: SortMode; label: string }[] = [
    { key: "default", label: dict.gallery.sortDefault },
    { key: "light", label: dict.gallery.sortLightFirst },
    { key: "strong", label: dict.gallery.sortStrongFirst },
  ];

  return (
    <div className="mt-7">
      {/* Clean Single-Row Discovery Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-note"
              strokeWidth={1.75}
              aria-hidden
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setQuery("");
                  inputRef.current?.blur();
                }
              }}
              placeholder={dict.gallery.searchPlaceholder}
              aria-label={dict.gallery.searchPlaceholder}
              className="h-10 w-full rounded-full border border-ink/14 bg-elevated/85 pr-10 pl-10 text-small text-ink transition-[border-color,background-color] duration-[var(--dur-feedback)] placeholder:text-note/70 focus:border-ink/45 focus:bg-elevated focus:outline-none"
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
                className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-ink/12 bg-surface px-1.5 py-0.5 font-mono text-[11px] leading-none text-note sm:inline-block"
              >
                /
              </kbd>
            )}
          </div>

          <button
            type="button"
            aria-pressed={pantry.length > 0 ? onlyMyBar : false}
            onClick={() => {
              if (pantry.length === 0) {
                openMyBarDrawer("pantry");
              } else {
                setOnlyMyBar((v) => !v);
              }
            }}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium whitespace-nowrap transition-[background-color,border-color,color] duration-[var(--dur-feedback)] ${
              onlyMyBar && pantry.length > 0
                ? "border-ink bg-ink text-ivory"
                : "border-ink/14 bg-elevated/80 text-ink hover:border-ink/35"
            }`}
          >
            <Wine className="size-3.5" strokeWidth={1.75} aria-hidden />
            <span>{pantry.length > 0 ? dict.bar.makeWithBar : dict.bar.stockPantry}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {drinks.length > 1 && (
            <div
              role="group"
              aria-label={dict.gallery.sortLabel}
              className="inline-flex rounded-full bg-ink/[0.06] p-0.5"
            >
              {sortOptions.map((option) => {
                const on = sort === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSort(option.key)}
                    className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-[var(--dur-feedback)] ease-out ${
                      on
                        ? "bg-elevated text-ink shadow-[0_1px_3px_rgba(22,20,18,0.1)]"
                        : "text-note hover:text-ink"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          )}

          <p className="font-mono text-xs text-note num">
            {onlyMyBar && pantry.length > 0
              ? format(dict.gallery.myBarCount, { n: filtered.length })
              : format(dict.gallery.resultCount, { n: filtered.length })}
          </p>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center border-y border-ink/10 px-6 py-16 text-center">
          <p className="text-lead text-ink">
            {query.trim() ? format(dict.gallery.noSearchMatch, { q: query.trim() }) : dict.gallery.empty}
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {query && (
              <Button type="button" variant="secondary" size="lg" onClick={() => setQuery("")}>
                {dict.gallery.clearSearch}
              </Button>
            )}
            {onlyMyBar && (
              <Button type="button" variant="secondary" size="lg" onClick={() => setOnlyMyBar(false)}>
                {dict.gallery.reset}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-11 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-13">
          {filtered.map((drink, index) => {
            const readyInBar = canMakeWithPantry(drink.baseSpirit, pantry);
            const meta = Array.from(
              new Set([
                ...spiritAndStrengthLabels(
                  drink.baseSpirit,
                  drink.alcoholLevel,
                  dict.vocab.spirits,
                  dict.vocab.alcohol,
                ),
                ...drink.flavorProfiles.slice(0, 2).map((flavor) => dict.vocab.flavors[flavor]),
              ]),
            ).join(" · ");

            return (
              <motion.li key={drink.slug} {...card(index % 4)} className="min-w-0">
                <Link href={localizePath(`/cocktail/${drink.slug}`, locale)} className="group block h-full">
                  <Card className="h-full gap-0 overflow-visible rounded-none border-0 bg-transparent shadow-none before:hidden">
                    <Specimen
                      src={drink.thumbnailUrl}
                      alt={drink.name}
                      mood={drink.mood}
                      transitionName={`drink-${drink.slug}`}
                      sizes="(min-width: 1024px) 23vw, (min-width: 768px) 32vw, 48vw"
                      priority={index < 4}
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
                    <CardHeader className="mt-4 flex flex-1 flex-col gap-0.5 border-t border-ink/10 px-0 pt-3 pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle
                          className="caption w-fit text-balance text-ink underline-offset-4 group-hover:underline"
                          render={<h2 />}
                        >
                          {drink.name}
                        </CardTitle>
                        {drink.mood && (
                          <span className="mt-1 inline-flex shrink-0 items-center gap-1.5 text-xs text-note">
                            <span
                              aria-hidden
                              className="size-1.5 rounded-full"
                              style={{ backgroundColor: MOOD_COLORS[drink.mood] }}
                            />
                            <span className="max-sm:hidden">{dict.options.moods[drink.mood].label}</span>
                          </span>
                        )}
                      </div>
                      {drink.altName && drink.altName !== drink.name && (
                        <p
                          className={
                            HAS_CJK.test(drink.altName)
                              ? "truncate text-xs text-note/85"
                              : "flourish truncate text-[0.95rem] text-note/85"
                          }
                        >
                          {drink.altName}
                        </p>
                      )}
                      <CardDescription className="mt-auto pt-1.5 text-xs text-note/85">
                        {meta}
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </Link>
              </motion.li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
