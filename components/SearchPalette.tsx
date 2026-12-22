"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { SmallGlass } from "@/components/SmallGlass";
import { Dialog, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { format, type Dictionary } from "@/lib/dictionaries";
import { ALCOHOL_LEVELS, MOODS, STOCKABLE_SPIRITS, type Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { fetchCatalog, matchesQuery } from "@/lib/catalog-client";
import { drinkLine } from "@/lib/drink-line";
import type { DrinkSummary } from "@/lib/summaries";
import { cn } from "@/lib/utils";

const OPEN_SEARCH_EVENT = "moodshaker:open-search";
export const openSearch = () => void window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));

export type SearchDrink = DrinkSummary;

interface Entry {
  id: string;
  label: string;
  line: string;
  href: string;
  drink?: { imageUrl: string | null; mood: Mood | null };
}

/** Search from anywhere (⌘K): the drinks already on hand at once, the whole menu a moment later. */
export function SearchPalette({
  locale,
  dict,
  drinks,
}: {
  locale: Locale;
  dict: Pick<Dictionary, "nav" | "search" | "options" | "vocab" | "recipe" | "bar">;
  drinks: SearchDrink[];
}) {
  const t = dict.search;
  const router = useRouter();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [found, setFound] = useState<{ q: string; drinks: SearchDrink[] } | null>(null);
  const q = query.trim();
  const searching = q.length > 1 && found?.q !== q;

  useEffect(() => {
    const show = () => setOpen(true);
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((now) => !now);
      }
    };
    window.addEventListener(OPEN_SEARCH_EVENT, show);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener(OPEN_SEARCH_EVENT, show);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!open || q.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const page = await fetchCatalog({ lang: locale, q, limit: "10" }, controller.signal);
      // When the search fails, what is already on hand stays as the answer.
      if (!controller.signal.aborted) setFound({ q, drinks: page?.drinks ?? drinks.filter((drink) => matchesQuery(drink, q, dict)) });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, q, locale, drinks, dict]);

  const { drinkEntries, filterEntries } = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const pool = found?.q === q ? found.drinks : drinks.filter((drink) => matchesQuery(drink, q, dict));
    const gallery = localizePath("/gallery", locale);
    const comma = locale === "cn" ? "，" : ", ";
    const drinkEntries: Entry[] = pool.slice(0, q ? 8 : 5).map((drink) => {
      const hit = drink.ingredients.find((item) => words.some((word) => item.name.toLowerCase().includes(word)));
      return {
        id: `drink-${drink.slug}`,
        label: drink.name,
        line: [drinkLine(drink, dict, locale), ...(hit ? [hit.name] : [])].join(comma),
        href: localizePath(`/cocktail/${drink.slug}`, locale),
        drink,
      };
    });
    const filters: Entry[] = [
      ...MOODS.map((mood) => ({ id: `mood-${mood}`, label: dict.options.moods[mood].label, line: dict.recipe.mood, href: `${gallery}?mood=${mood}` })),
      ...STOCKABLE_SPIRITS.map((spirit) => ({ id: `spirit-${spirit}`, label: dict.vocab.spirits[spirit], line: dict.recipe.spirit, href: `${gallery}?spirit=${spirit}` })),
      ...ALCOHOL_LEVELS.map((level) => ({ id: `alcohol-${level}`, label: dict.vocab.alcohol[level], line: dict.recipe.strength, href: `${gallery}?alcohol=${level}` })),
    ];
    return { drinkEntries, filterEntries: filters.filter((item) => !q || `${item.label} ${item.line}`.toLowerCase().includes(q.toLowerCase())).slice(0, 6) };
  }, [q, found, drinks, dict, locale]);
  const entries = [...drinkEntries, ...filterEntries];
  const current = Math.min(active, entries.length - 1);

  function close() {
    setOpen(false);
    setQuery("");
    setActive(0);
  }
  function go(entry: Entry | undefined) {
    if (!entry) return;
    close();
    router.push(entry.href);
  }
  function move(by: number) {
    const next = (current + by + entries.length) % entries.length;
    setActive(next);
    document.getElementById(`${listId}-${entries[next].id}`)?.scrollIntoView({ block: "nearest" });
  }

  const option = (entry: Entry, index: number) => (
    <li
      key={entry.id}
      id={`${listId}-${entry.id}`}
      role="option"
      aria-selected={index === current}
      onPointerMove={() => setActive(index)}
      onClick={() => go(entry)}
      className={cn("flex min-h-12 cursor-pointer items-center gap-4 rounded-md px-3 py-1.5", index === current && "bg-ink/10")}
    >
      {entry.drink && <SmallGlass src={entry.drink.imageUrl} mood={entry.drink.mood} />}
      {/* A drink takes two lines beside its glass; a way to filter the menu takes one. */}
      <span className={entry.drink ? "min-w-0" : "flex min-w-0 flex-1 items-baseline justify-between gap-4"}>
        <span className="display block text-[19px] leading-snug">{entry.label}</span>
        <span className="block truncate text-[15px] text-note">{entry.line}</span>
      </span>
    </li>
  );

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      {/* Not autoFocus: that would take the focus before the dialog notes where to give it back. */}
      <DialogPopup initialFocus={input} closeLabel={dict.bar.close} className="overflow-hidden p-0 max-sm:h-[78svh] max-sm:pb-0">
        <DialogTitle className="sr-only">{t.label}</DialogTitle>
        <div className="flex items-center gap-3 border-b border-rule py-3 ps-6 pe-16">
          <Search className="size-5 shrink-0" aria-hidden />
          <input
            ref={input}
            type="text"
            role="combobox"
            aria-label={t.label}
            aria-expanded
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={entries[current] ? `${listId}-${entries[current].id}` : undefined}
            autoComplete="off"
            enterKeyHint="go"
            value={query}
            placeholder={t.placeholder}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                go(entries[current]);
              } else if (entries.length > 0 && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                event.preventDefault();
                move(event.key === "ArrowDown" ? 1 : -1);
              }
            }}
            className="min-h-11 w-full min-w-0 text-base outline-none placeholder:text-note"
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pt-2 pb-4 sm:max-h-[56svh]">
          <p role="status" className={cn("px-3 text-note", searching || entries.length === 0 ? "py-3" : "sr-only")}>
            {searching ? t.searching : entries.length === 0 ? format(t.none, { q }) : ""}
          </p>
          <div id={listId} role="listbox" aria-label={t.label}>
            {drinkEntries.length > 0 && (
              <ul role="group" aria-label={t.drinks}>{drinkEntries.map(option)}</ul>
            )}
            {filterEntries.length > 0 && (
              <ul role="group" aria-label={t.filters} className="mt-3 border-t border-rule pt-3 first:mt-0 first:border-0">
                <li role="presentation" className="px-3 pb-1 text-[15px] text-note">{t.filters}</li>
                {filterEntries.map((entry, index) => option(entry, drinkEntries.length + index))}
              </ul>
            )}
          </div>
        </div>
      </DialogPopup>
    </Dialog>
  );
}
