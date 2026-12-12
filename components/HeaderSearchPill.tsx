"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Compass, Loader2, Search, Sparkles, Wine, X } from "lucide-react";
import { MoodWheelIcon } from "@/components/BrandMark";
import { Dialog, DialogPopup } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipPopup, TooltipTrigger } from "@/components/ui/tooltip";
import { openMyBarDrawer } from "@/lib/bar-store";
import type { Dictionary } from "@/lib/dictionaries";
import {
  ALCOHOL_LEVELS,
  MOODS,
  STOCKABLE_SPIRITS,
  type AlcoholLevel,
  type BaseSpirit,
  type FlavorProfile,
  type Mood,
} from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS, MOOD_DOTS } from "@/lib/moods";
import type { DrinkSummary } from "@/lib/summaries";
import { cn } from "@/lib/utils";

const OPEN_SEARCH_EVENT = "moodshaker:open-search";

export function openCommandPalette(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));
}

export interface SearchDrink {
  slug: string;
  name: string;
  altName?: string;
  imageUrl: string | null;
  mood: Mood | null;
  baseSpirit: BaseSpirit;
  alcoholLevel: AlcoholLevel;
  flavorProfiles: FlavorProfile[];
  ingredients?: string[];
}

interface PaletteEntry {
  id: string;
  kind: "drink" | "filter";
  label: string;
  sublabel?: string;
  group: string;
  href: string;
  imageUrl?: string | null;
  mood?: Mood | null;
  dot?: string;
}

/**
 * Lightweight header trigger slot (mounted in desktop center or mobile/tablet right):
 * Never renders a Dialog itself — dispatches `OPEN_SEARCH_EVENT` to the single
 * `<HeaderCommandPalette>` mounted once in `SiteHeader`.
 */
const noopSubscribe = () => () => {};
const getShortcutHint = () =>
  typeof navigator !== "undefined" && !/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)
    ? "Ctrl K"
    : "⌘K";
const getServerShortcutHint = () => "⌘K";

export function HeaderSearchTrigger({
  locale,
  dict,
  mobileTrigger = false,
}: {
  locale: Locale;
  dict: Pick<Dictionary, "gallery">;
  mobileTrigger?: boolean;
}) {
  const pathname = usePathname() || "";
  const router = useRouter();
  const shortcutHint = useSyncExternalStore(noopSubscribe, getShortcutHint, getServerShortcutHint);
  const isHome = pathname === `/${locale}` || pathname === `/${locale}/`;

  const jumpRandomMood = () => {
    const pick = MOODS[Math.floor(Math.random() * MOODS.length)];
    router.push(`${localizePath("/gallery", locale)}?mood=${pick}`);
  };

  if (mobileTrigger) {
    return (
      <button
        type="button"
        onClick={openCommandPalette}
        aria-label={dict.gallery.searchPlaceholder}
        className="nav-link min-h-8 px-1.5 text-note hover:text-ink md:hidden"
      >
        <Search className="size-3.5" strokeWidth={1.8} aria-hidden />
      </button>
    );
  }

  if (isHome) {
    return (
      <Link
        href={localizePath("/", locale)}
        className="hidden select-none font-sans text-[0.8125rem] font-bold tracking-[0.18em] uppercase text-ink transition-opacity duration-[var(--dur-feedback)] hover:opacity-70 md:inline-block"
      >
        MOODSHAKER
      </Link>
    );
  }

  return (
    <div className="hidden w-full max-w-[360px] items-center justify-between gap-2 rounded-full border border-ink/[0.085] bg-white/92 px-1.5 py-1 pl-3.5 shadow-[0_1px_2px_rgba(18,18,16,0.03)] transition-[background-color,border-color,box-shadow] duration-[var(--dur-feedback)] hover:border-ink/16 hover:bg-white md:flex">
      <button
        type="button"
        onClick={openCommandPalette}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-full py-0.5 text-left text-[0.8125rem] text-note focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/25 focus-visible:ring-offset-1"
      >
        <Search className="size-3.5 shrink-0 text-note/80" strokeWidth={1.65} aria-hidden />
        <span className="truncate">
          {locale === "cn" ? "搜酒名、基酒或手边原料…" : "Search drinks or ingredients…"}
        </span>
        <Kbd className="ml-auto shrink-0 border border-ink/[0.08] bg-canvas text-[10px] text-note">{shortcutHint}</Kbd>
      </button>

      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              onClick={jumpRandomMood}
              aria-label={locale === "cn" ? "按随机心情探索酒单" : "Explore a random mood"}
              className="grid size-7 shrink-0 place-items-center rounded-full border border-ink/[0.06] bg-canvas transition-transform duration-[var(--dur-feedback)] hover:scale-105 active:scale-95"
            />
          }
        >
          <MoodWheelIcon className="size-4" />
        </TooltipTrigger>
        <TooltipPopup sideOffset={8}>
          {locale === "cn" ? "随机心情探索" : "Random mood filter"}
        </TooltipPopup>
      </Tooltip>
    </div>
  );
}

/**
 * Single-portal Raycast-grade ⌘K Command Palette:
 * - Instant local search across preloaded drinks (including ingredients)
 * - Live debounced `/api/catalog` query for full-catalog bilingual & ingredient matches
 * - Full ArrowUp / ArrowDown / Enter keyboard navigation
 */
export function HeaderCommandPalette({
  locale,
  dict,
  drinks = [],
}: {
  locale: Locale;
  dict: Pick<Dictionary, "nav" | "options" | "vocab" | "bar" | "gallery" | "recipe">;
  drinks?: SearchDrink[];
}) {
  const router = useRouter();
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [remoteResult, setRemoteResult] = useState<{ q: string; drinks: SearchDrink[] } | null>(null);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const onOpenRequest = () => setOpen(true);
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener(OPEN_SEARCH_EVENT, onOpenRequest);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpenRequest);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (!open || trimmedQuery.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingRemote(true);
      try {
        const res = await fetch(
          `/api/catalog?lang=${locale}&q=${encodeURIComponent(trimmedQuery)}&limit=10`,
          { signal: controller.signal },
        );
        const payload = (await res.json().catch(() => null)) as
          | { ok: true; data: { drinks: DrinkSummary[] } }
          | null;
        if (!controller.signal.aborted && payload?.ok) {
          setRemoteResult({
            q: trimmedQuery,
            drinks: payload.data.drinks.map((d) => ({
              slug: d.slug,
              name: d.name,
              altName: d.altName,
              imageUrl: d.thumbnailUrl ?? d.imageUrl,
              mood: d.mood,
              baseSpirit: d.baseSpirit,
              alcoholLevel: d.alcoholLevel,
              flavorProfiles: d.flavorProfiles,
              ingredients: d.ingredients.map((i) => i.name),
            })),
          });
        }
      } catch {
        // Abort or offline: local results remain visible.
      } finally {
        if (!controller.signal.aborted) setSearchingRemote(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
      setSearchingRemote(false);
    };
  }, [open, trimmedQuery, locale]);

  const { drinkEntries, filterEntries, flatEntries } = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

    const sourcePool =
      q && remoteResult && remoteResult.q === trimmedQuery ? remoteResult.drinks : drinks;

    const matchedDrinks: PaletteEntry[] = sourcePool
      .filter((d) => {
        if (tokens.length === 0) return true;
        if (remoteResult && remoteResult.q === trimmedQuery) return true;
        const hay = [
          d.name,
          d.altName,
          dict.vocab.spirits[d.baseSpirit],
          dict.vocab.alcohol[d.alcoholLevel],
          d.mood ? dict.options.moods[d.mood].label : "",
          ...d.flavorProfiles.map((f) => dict.vocab.flavors[f]),
          ...(d.ingredients ?? []),
        ]
          .join(" ")
          .toLowerCase();
        return tokens.every((token) => hay.includes(token));
      })
      .slice(0, q ? 8 : 5)
      .map((d) => {
        const matchedIngredient =
          q && d.ingredients
            ? d.ingredients.find((ing) => tokens.some((token) => ing.toLowerCase().includes(token)))
            : undefined;
        return {
          id: `drink-${d.slug}`,
          kind: "drink",
          label: d.name,
          sublabel: [
            matchedIngredient ? `${dict.recipe.ingredients}: ${matchedIngredient}` : null,
            !matchedIngredient && d.altName && d.altName !== d.name ? d.altName : null,
            ...spiritAndStrengthLabels(d.baseSpirit, d.alcoholLevel, dict.vocab.spirits, dict.vocab.alcohol),
          ]
            .filter(Boolean)
            .join(" · "),
          group: d.mood ? dict.options.moods[d.mood].label : dict.nav.menu,
          href: localizePath(`/cocktail/${d.slug}`, locale),
          imageUrl: d.imageUrl,
          mood: d.mood,
          dot: d.mood ? MOOD_DOTS[d.mood] : MOOD_DOTS.reflect,
        };
      });

    const allFilters: PaletteEntry[] = [
      ...MOODS.map((mood) => ({
        id: `mood-${mood}`,
        kind: "filter" as const,
        group: dict.recipe.mood,
        label: dict.options.moods[mood].label,
        sublabel: dict.options.moods[mood].note,
        href: `${localizePath("/gallery", locale)}?mood=${mood}`,
        dot: MOOD_DOTS[mood],
      })),
      ...STOCKABLE_SPIRITS.map((spirit) => ({
        id: `spirit-${spirit}`,
        kind: "filter" as const,
        group: dict.recipe.spirit,
        label: dict.vocab.spirits[spirit],
        sublabel: dict.nav.menu,
        href: `${localizePath("/gallery", locale)}?spirit=${spirit}`,
      })),
      ...ALCOHOL_LEVELS.map((level) => ({
        id: `alc-${level}`,
        kind: "filter" as const,
        group: dict.recipe.strength,
        label: dict.vocab.alcohol[level],
        sublabel: dict.nav.menu,
        href: `${localizePath("/gallery", locale)}?alcohol=${level}`,
      })),
    ];

    const matchedFilters = (
      q
        ? allFilters.filter(
            (item) =>
              item.label.toLowerCase().includes(q) ||
              (item.sublabel?.toLowerCase().includes(q) ?? false) ||
              item.group.toLowerCase().includes(q),
          )
        : allFilters.slice(0, 6)
    ).slice(0, 6);

    return {
      drinkEntries: matchedDrinks,
      filterEntries: matchedFilters,
      flatEntries: [...matchedDrinks, ...matchedFilters],
    };
  }, [drinks, remoteResult, dict, locale, trimmedQuery]);

  const clampedIndex = flatEntries.length > 0 ? Math.min(activeIndex, flatEntries.length - 1) : 0;

  useEffect(() => {
    if (!open) return;
    itemRefs.current[clampedIndex]?.scrollIntoView({ block: "nearest" });
  }, [clampedIndex, open]);

  const navigateTo = (href: string) => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    router.push(href);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setQuery("");
      setActiveIndex(0);
    }
  };

  const renderEntry = (item: PaletteEntry, flatIdx: number) => {
    const selected = flatIdx === clampedIndex;
    return (
      <li key={item.id} role="presentation">
        <button
          id={`${listboxId}-${item.id}`}
          role="option"
          aria-selected={selected}
          ref={(el) => {
            itemRefs.current[flatIdx] = el;
          }}
          type="button"
          onMouseEnter={() => setActiveIndex(flatIdx)}
          onClick={() => navigateTo(item.href)}
          className={cn(
            "group flex w-full items-center justify-between gap-3 rounded-[14px] px-3 py-2 text-left transition-colors duration-[var(--dur-press)]",
            selected ? "bg-surface" : "hover:bg-surface/70",
          )}
        >
          <span className="flex min-w-0 items-center gap-3">
            {item.kind === "drink" ? (
              <span
                className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-[10px] shadow-[inset_0_0_0_1px_rgba(11,11,13,0.05)]"
                style={{ backgroundColor: MOOD_COLORS[item.mood ?? "reflect"] }}
              >
                {item.imageUrl && (
                  <Image
                    src={item.imageUrl}
                    alt=""
                    fill
                    sizes="40px"
                    className="specimen p-1"
                  />
                )}
              </span>
            ) : item.dot ? (
              <span className="grid size-6 shrink-0 place-items-center">
                <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: item.dot }} />
              </span>
            ) : (
              <span className="grid size-6 shrink-0 place-items-center">
                <span aria-hidden className="size-1.5 rounded-full bg-ink/20" />
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate font-editorial text-[0.96875rem] font-medium text-ink">{item.label}</span>
              {item.sublabel && <span className="block truncate text-xs text-note">{item.sublabel}</span>}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-note">
            <span>{item.group}</span>
            <ArrowRight
              className={cn(
                "size-3.5 transition-all duration-150",
                selected ? "translate-x-0.5 text-ink opacity-100" : "opacity-0",
              )}
              strokeWidth={1.75}
              aria-hidden
            />
          </span>
        </button>
      </li>
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogPopup
        showCloseButton={false}
        bottomStickOnMobile
        className="max-w-lg overflow-hidden rounded-[24px] border border-ink/[0.08] bg-white p-0 shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-ink/[0.07] px-4 py-3.5">
          {searchingRemote ? (
            <Loader2 className="size-4 shrink-0 animate-spin text-note" strokeWidth={1.75} aria-hidden />
          ) : (
            <Search className="size-4 shrink-0 text-note" strokeWidth={1.75} aria-hidden />
          )}
          <input
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={
              flatEntries[clampedIndex] ? `${listboxId}-${flatEntries[clampedIndex].id}` : undefined
            }
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) => (flatEntries.length ? (prev + 1) % flatEntries.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  flatEntries.length ? (prev - 1 + flatEntries.length) % flatEntries.length : 0,
                );
              } else if (e.key === "Home" && flatEntries.length > 0) {
                e.preventDefault();
                setActiveIndex(0);
              } else if (e.key === "End" && flatEntries.length > 0) {
                e.preventDefault();
                setActiveIndex(flatEntries.length - 1);
              } else if (e.key === "Enter" && flatEntries[clampedIndex]) {
                e.preventDefault();
                navigateTo(flatEntries[clampedIndex].href);
              }
            }}
            placeholder={
              locale === "cn"
                ? "搜索酒名、基酒、风味或原料（如：薄荷、蜂蜜）…"
                : "Search by name, spirit, flavour, or ingredient (e.g. mint)…"
            }
            className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-note/65"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
              }}
              aria-label={dict.gallery.clearSearch}
              className="grid size-6 shrink-0 place-items-center rounded-full text-note hover:bg-surface hover:text-ink"
            >
              <X className="size-3.5" strokeWidth={1.75} />
            </button>
          ) : (
            <Kbd className="border border-ink/[0.08] bg-surface text-[10px] text-note">ESC</Kbd>
          )}
        </div>

        <div className="max-h-[25rem] overflow-y-auto p-2.5">
          {!trimmedQuery && (
            <div className="mb-3 grid grid-cols-3 gap-1.5 px-0.5">
              <button
                type="button"
                onClick={() => navigateTo(localizePath("/questions", locale))}
                className="flex flex-col items-start gap-1.5 rounded-[14px] bg-ink p-3 text-left text-white transition-opacity hover:opacity-90"
              >
                <Sparkles className="size-4" strokeWidth={1.75} aria-hidden />
                <span className="text-xs font-semibold">{dict.nav.shake}</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo(localizePath("/gallery", locale))}
                className="flex flex-col items-start gap-1.5 rounded-[14px] bg-surface p-3 text-left text-ink transition-colors hover:bg-desk"
              >
                <Compass className="size-4 text-note" strokeWidth={1.75} aria-hidden />
                <span className="text-xs font-semibold">{dict.nav.menu}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleOpenChange(false);
                  openMyBarDrawer("favorites");
                }}
                className="flex flex-col items-start gap-1.5 rounded-[14px] bg-surface p-3 text-left text-ink transition-colors hover:bg-desk"
              >
                <Wine className="size-4 text-note" strokeWidth={1.75} aria-hidden />
                <span className="text-xs font-semibold">{dict.bar.button}</span>
              </button>
            </div>
          )}

          {flatEntries.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-note">
              {locale === "cn"
                ? `没有找到与「${trimmedQuery}」相关的酒谱`
                : `No cocktails matching “${trimmedQuery}”`}
            </div>
          ) : (
            <div id={listboxId} role="listbox" className="space-y-3">
              {drinkEntries.length > 0 && (
                <div>
                  <p className="eyebrow-mono px-3 pb-1.5 text-[10.5px] text-note/80">
                    {locale === "cn" ? "在架酒谱" : "Cocktails"}
                  </p>
                  <ul className="space-y-0.5">
                    {drinkEntries.map((item, idx) => renderEntry(item, idx))}
                  </ul>
                </div>
              )}

              {filterEntries.length > 0 && (
                <div>
                  <p className="eyebrow-mono px-3 pb-1.5 text-[10.5px] text-note/80">
                    {locale === "cn" ? "按分类探索" : "Explore filters"}
                  </p>
                  <ul className="space-y-0.5">
                    {filterEntries.map((item, idx) => renderEntry(item, drinkEntries.length + idx))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="hidden items-center justify-between border-t border-ink/[0.07] bg-canvas px-4 py-2 text-[11px] text-note sm:flex">
          <span className="inline-flex items-center gap-2">
            <Kbd className="border border-ink/[0.08] bg-white text-[10px]">↑</Kbd>
            <Kbd className="border border-ink/[0.08] bg-white text-[10px]">↓</Kbd>
            <span>{locale === "cn" ? "选择" : "Navigate"}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <Kbd className="border border-ink/[0.08] bg-white text-[10px]">↵</Kbd>
            <span>{locale === "cn" ? "打开" : "Open"}</span>
          </span>
        </div>
      </DialogPopup>
    </Dialog>
  );
}
