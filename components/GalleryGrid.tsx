"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { Loader2, Search, Sparkles, X } from "lucide-react";
import { Button } from "@/components/action-button";
import { CocktailCard } from "@/components/CocktailCard";
import { Kbd } from "@/components/ui/kbd";
import { Tabs, TabsList, TabsTab } from "@/components/ui/tabs";
import { assessRecipePantry, canMakeWithPantry, openMyBarDrawer, usePantry } from "@/lib/bar-store";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { AlcoholLevel, BaseSpirit, FlavorProfile, Mood } from "@/lib/domain/vocabulary";
import type { Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { DUR, EASE_IN, EASE_OUT, NUDGE, SPRING_SETTLE, iconSwap, notice } from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";

const STRENGTH_RANK: Record<AlcoholLevel, number> = { none: 0, low: 1, medium: 2, high: 3 };
type SortMode = "default" | "light" | "strong";

/** Natural glass silhouette rhythm for authentic Cosmos staggered masonry. */
function masonryAspect(index: number): string {
  const mod = index % 6;
  if (mod === 1 || mod === 4) return "aspect-[4/5.3]";
  if (mod === 0 || mod === 3) return "aspect-[4/4.2]";
  return "aspect-[4/5]";
}

/**
 * COSMOS BAR Explore Wall:
 * - Floating pill search with `/` shortcut + coss ui Kbd
 * - Home Pantry pill filter with live NumberFlow badge
 * - coss ui Tabs segmented sort control
 * - Staggered natural-silhouette Cosmos masonry wall (`columns-2 md:columns-3 lg:columns-4`)
 */
export function GalleryGrid({
  locale,
  drinks,
  initialMyBar = false,
  hasMorePages = false,
  activeFacets,
  dict,
}: {
  locale: Locale;
  drinks: DrinkSummary[];
  initialMyBar?: boolean;
  hasMorePages?: boolean;
  activeFacets?: { mood?: Mood; spirit?: BaseSpirit; alcohol?: AlcoholLevel; flavor?: FlavorProfile };
  dict: Pick<Dictionary, "gallery" | "options" | "vocab" | "bar">;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("default");
  const [onlyMyBar, setOnlyMyBar] = useState(initialMyBar);
  const [remoteCatalog, setRemoteCatalog] = useState<{
    key: string;
    drinks: DrinkSummary[];
    nextCursor: string | null;
    total: number;
  } | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const pantry = usePantry();
  const reduce = useReducedMotion();
  const trimmed = query.trim().toLowerCase();

  const needsFullCatalog =
    hasMorePages && (Boolean(trimmed) || (onlyMyBar && pantry.length > 0) || sort !== "default");

  const remoteQueryKey = useMemo(() => {
    if (!needsFullCatalog) return "";
    const params = new URLSearchParams();
    params.set("lang", locale);
    params.set("limit", "60");
    if (activeFacets?.mood) params.set("mood", activeFacets.mood);
    if (activeFacets?.spirit) params.set("spirit", activeFacets.spirit);
    if (activeFacets?.alcohol) params.set("alcohol", activeFacets.alcohol);
    if (activeFacets?.flavor) params.set("flavor", activeFacets.flavor);
    if (trimmed) params.set("q", trimmed);
    if (onlyMyBar && pantry.length > 0) params.set("spirits", pantry.join(","));
    if (sort === "light" || sort === "strong") params.set("sort", sort);
    return params.toString();
  }, [needsFullCatalog, locale, activeFacets, trimmed, onlyMyBar, pantry, sort]);

  useEffect(() => {
    if (!remoteQueryKey) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoadingRemote(true);
      try {
        const res = await fetch(`/api/catalog?${remoteQueryKey}`, { signal: controller.signal });
        const payload = (await res.json().catch(() => null)) as
          | { ok: true; data: { drinks: DrinkSummary[]; nextCursor: string | null; total: number } }
          | null;
        if (!controller.signal.aborted && payload?.ok) {
          setRemoteCatalog({
            key: remoteQueryKey,
            drinks: payload.data.drinks,
            nextCursor: payload.data.nextCursor ?? null,
            total: payload.data.total ?? payload.data.drinks.length,
          });
        }
      } catch {
        // Offline or aborted: keep local filter view.
      } finally {
        if (!controller.signal.aborted) setLoadingRemote(false);
      }
    }, trimmed ? 180 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
      setLoadingRemote(false);
    };
  }, [remoteQueryKey, trimmed]);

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

  const usingRemote = Boolean(remoteQueryKey && remoteCatalog && remoteCatalog.key === remoteQueryKey);

  async function loadMoreRemote() {
    if (!usingRemote || !remoteCatalog?.nextCursor || loadingMore) return;
    const keySnapshot = remoteCatalog.key;
    const cursor = remoteCatalog.nextCursor;
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/catalog?${keySnapshot}&cursor=${encodeURIComponent(cursor)}`);
      const payload = (await res.json().catch(() => null)) as
        | { ok: true; data: { drinks: DrinkSummary[]; nextCursor: string | null; total: number } }
        | null;
      if (payload?.ok) {
        setRemoteCatalog((prev) => {
          if (!prev || prev.key !== keySnapshot) return prev;
          const seen = new Set(prev.drinks.map((d) => d.slug));
          const merged = [...prev.drinks, ...payload.data.drinks.filter((d) => !seen.has(d.slug))];
          return {
            key: keySnapshot,
            drinks: merged,
            nextCursor: payload.data.nextCursor ?? null,
            total: payload.data.total ?? merged.length,
          };
        });
      }
    } finally {
      setLoadingMore(false);
    }
  }

  const filtered = useMemo(() => {
    const rankByPantry = (items: DrinkSummary[]) => {
      if (!onlyMyBar || pantry.length === 0) return items;
      const rank = (d: DrinkSummary) => {
        const assessment = assessRecipePantry(
          d.baseSpirit,
          d.ingredients.map((i) => i.name),
          pantry,
        );
        return assessment.status === "ready" ? 0 : assessment.status === "almost" ? 1 : 2;
      };
      return [...items].sort((a, b) => rank(a) - rank(b));
    };

    if (usingRemote && remoteCatalog) {
      return sort === "default" ? rankByPantry(remoteCatalog.drinks) : remoteCatalog.drinks;
    }
    const tokens = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
    let list = onlyMyBar && pantry.length > 0 ? drinks.filter((d) => canMakeWithPantry(d.baseSpirit, pantry)) : drinks;
    if (tokens.length > 0) {
      list = list.filter((d) => {
        const hay = [
          d.name,
          d.altName,
          dict.vocab.spirits[d.baseSpirit],
          dict.vocab.alcohol[d.alcoholLevel],
          d.mood ? dict.options.moods[d.mood].label : "",
          ...d.flavorProfiles.map((f) => dict.vocab.flavors[f]),
          ...d.ingredients.map((i) => i.name),
        ]
          .join(" ")
          .toLowerCase();
        return tokens.every((token) => hay.includes(token));
      });
    }
    if (sort === "default") return rankByPantry(list);
    return [...list].sort((a, b) => {
      const diff = STRENGTH_RANK[a.alcoholLevel] - STRENGTH_RANK[b.alcoholLevel];
      return sort === "light" ? diff : -diff;
    });
  }, [usingRemote, remoteCatalog, drinks, trimmed, sort, onlyMyBar, pantry, dict]);

  const pantryReadyCount = useMemo(
    () => (pantry.length > 0 ? drinks.filter((d) => canMakeWithPantry(d.baseSpirit, pantry)).length : 0),
    [drinks, pantry],
  );

  const countLabel =
    onlyMyBar && pantry.length > 0
      ? format(dict.gallery.myBarCount, { n: filtered.length })
      : locale === "en" && filtered.length === 1
        ? "1 drink"
        : format(dict.gallery.resultCount, { n: filtered.length });

  return (
    <div className="mt-10">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-b border-ink/[0.085] pb-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-3.5">
          <div className="relative w-full sm:max-w-[16rem]">
            {loadingRemote ? (
              <Loader2
                className="pointer-events-none absolute top-1/2 left-0 size-3.5 -translate-y-1/2 animate-spin text-note/75"
                strokeWidth={1.65}
                aria-hidden
              />
            ) : (
              <Search
                className="pointer-events-none absolute top-1/2 left-0 size-3.5 -translate-y-1/2 text-note/75"
                strokeWidth={1.65}
                aria-hidden
              />
            )}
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
              placeholder={locale === "cn" ? "搜酒名、基酒或原料…" : "Search drinks or ingredients…"}
              aria-label={dict.gallery.searchPlaceholder}
              className="h-9 w-full bg-transparent pr-7 pl-6 text-small text-ink transition-colors duration-[var(--dur-feedback)] placeholder:text-note/65 focus:outline-none"
            />
            <AnimatePresence initial={false} mode="wait">
              {query ? (
                <motion.button
                  key="clear"
                  type="button"
                  {...iconSwap()}
                  onClick={() => setQuery("")}
                  aria-label={dict.gallery.clearSearch}
                  className="absolute top-1/2 right-0 grid size-6 -translate-y-1/2 place-items-center rounded-full text-note transition-[color,scale] duration-[var(--dur-feedback)] hover:text-ink active:scale-90"
                >
                  <X className="size-3.5" strokeWidth={1.75} />
                </motion.button>
              ) : (
                <span className="pointer-events-none absolute top-1/2 right-0 hidden -translate-y-1/2 sm:inline-flex">
                  <Kbd className="border border-ink/[0.09] bg-white text-[10px] text-note">/</Kbd>
                </span>
              )}
            </AnimatePresence>
          </div>

          <span aria-hidden className="hidden h-4 w-px bg-ink/[0.1] sm:inline-block" />

          <button
            type="button"
            aria-pressed={pantry.length > 0 ? onlyMyBar : false}
            onClick={() => (pantry.length === 0 ? openMyBarDrawer("pantry") : setOnlyMyBar((v) => !v))}
            className={`inline-flex h-8.5 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium whitespace-nowrap transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] ${
              onlyMyBar && pantry.length > 0
                ? "border-ink bg-ink text-white"
                : "border-ink/[0.09] bg-white text-ink hover:border-ink/20 hover:bg-surface/60"
            }`}
          >
            <Sparkles className="size-3" strokeWidth={1.65} aria-hidden />
            <span>{pantry.length > 0 ? dict.bar.makeWithBar : dict.bar.stockPantry}</span>
            {pantry.length > 0 && (
              <span
                className={`font-mono text-[10.5px] leading-none num ${
                  onlyMyBar ? "text-white/75" : "text-note"
                }`}
              >
                <NumberFlow value={pantryReadyCount} />
              </span>
            )}
          </button>
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-4">
          {drinks.length > 1 && (
            <Tabs value={sort} onValueChange={(value) => setSort(value as SortMode)}>
              <TabsList
                variant="underline"
                aria-label={dict.gallery.sortLabel}
                className="gap-1 bg-transparent p-0"
              >
                <TabsTab value="default" size="sm" className="rounded-none px-2 py-1 text-xs">
                  {dict.gallery.sortDefault}
                </TabsTab>
                <TabsTab value="light" size="sm" className="rounded-none px-2 py-1 text-xs">
                  {dict.gallery.sortLightFirst}
                </TabsTab>
                <TabsTab value="strong" size="sm" className="rounded-none px-2 py-1 text-xs">
                  {dict.gallery.sortStrongFirst}
                </TabsTab>
              </TabsList>
            </Tabs>
          )}

          <motion.p
            key={countLabel}
            initial={reduce ? false : { opacity: 0.55, y: -2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR.feedback, ease: EASE_OUT }}
            className="eyebrow-mono text-note/80 num"
          >
            {countLabel}
          </motion.p>
        </div>
      </div>

      {hasMorePages && !usingRemote && (trimmed || onlyMyBar || sort !== "default") && (
        <p className="mb-4 text-xs text-note">{dict.gallery.pageScopeNote}</p>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {filtered.length === 0 ? (
          <motion.div
            key="empty"
            {...notice()}
            className="mt-4 flex flex-col items-center justify-center rounded-[24px] bg-surface px-6 py-16 text-center"
          >
            <p className="text-lead font-medium text-ink">
              {query.trim() ? format(dict.gallery.noSearchMatch, { q: query.trim() }) : dict.gallery.empty}
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              {query && (
                <Button variant="default" size="default" onClick={() => setQuery("")}>
                  {dict.gallery.clearSearch}
                </Button>
              )}
              {onlyMyBar && (
                <Button variant="secondary" size="default" onClick={() => setOnlyMyBar(false)}>
                  {dict.gallery.reset}
                </Button>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.ul
            key="masonry"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
            className="columns-2 gap-4 sm:gap-5 md:columns-3 lg:columns-4"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {filtered.map((drink, index) => {
                const meta = Array.from(
                  new Set([
                    ...spiritAndStrengthLabels(
                      drink.baseSpirit,
                      drink.alcoholLevel,
                      dict.vocab.spirits,
                      dict.vocab.alcohol,
                    ),
                    ...drink.flavorProfiles.slice(0, 1).map((f) => dict.vocab.flavors[f]),
                  ]),
                ).join(" · ");

                return (
                  <motion.li
                    key={drink.slug}
                    layout={reduce ? false : "position"}
                    initial={reduce ? false : { opacity: 0, y: NUDGE }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      reduce
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.98, transition: { duration: DUR.exit, ease: EASE_IN } }
                    }
                    transition={
                      reduce ? { duration: 0 } : { layout: SPRING_SETTLE, duration: DUR.turn, ease: EASE_OUT }
                    }
                    className="mb-7 break-inside-avoid sm:mb-8"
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
                      aspectClass={masonryAspect(index)}
                      transitionName={`drink-${drink.slug}`}
                    />
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>

      {usingRemote && remoteCatalog?.nextCursor && (
        <div className="mt-10 flex justify-center">
          <Button variant="secondary" size="default" disabled={loadingMore} onClick={loadMoreRemote}>
            {loadingMore ? "…" : `${dict.gallery.next} (${filtered.length} / ${remoteCatalog.total})`}
          </Button>
        </div>
      )}
    </div>
  );
}
