"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { SearchOption } from "@/components/rows";
import { CloseButton, Dialog, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { SearchField } from "@/components/ui/field";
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
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  /** Null until a key or the pointer moves it: then the first answer, or none while there is only a consolation. */
  const [active, setActive] = useState<number | null>(null);
  const [found, setFound] = useState<{ q: string; drinks: SearchDrink[] } | null>(null);
  const q = query.trim();
  const searching = q.length > 1 && found?.q !== q;

  useEffect(() => {
    const show = () => setOpen(true);
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        // The browser's own full-screen dialog (guided mixing) would cover it.
        if (!document.querySelector("dialog[open]")) setOpen((now) => !now);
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

  const { drinkEntries, filterEntries, matched } = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const pool = found?.q === q ? found.drinks : drinks.filter((drink) => matchesQuery(drink, q, dict));
    const gallery = localizePath("/gallery", locale);
    const comma = locale === "cn" ? "，" : ", ";
    const drinkEntries: Entry[] = pool.slice(0, q ? 8 : 5).map((drink) => {
      const line = drinkLine(drink, dict, locale);
      // What matched, unless the line says it already.
      const hit = drink.ingredients.find((item) => words.some((word) => item.name.toLowerCase().includes(word)) && !line.toLowerCase().includes(item.name.toLowerCase()));
      return {
        id: `drink-${drink.slug}`,
        label: drink.name,
        line: [line, ...(hit ? [hit.name] : [])].join(comma),
        href: localizePath(`/cocktail/${drink.slug}`, locale),
        drink,
      };
    });
    const filters: Entry[] = [
      ...MOODS.map((mood) => ({ id: `mood-${mood}`, label: dict.options.moods[mood].label, line: dict.recipe.mood, href: `${gallery}?mood=${mood}` })),
      ...STOCKABLE_SPIRITS.map((spirit) => ({ id: `spirit-${spirit}`, label: dict.vocab.spirits[spirit], line: dict.recipe.spirit, href: `${gallery}?spirit=${spirit}` })),
      ...ALCOHOL_LEVELS.map((level) => ({ id: `alcohol-${level}`, label: dict.vocab.alcohol[level], line: dict.recipe.strength, href: `${gallery}?alcohol=${level}` })),
    ];
    const hits = filters.filter((item) => !q || `${item.label} ${item.line}`.toLowerCase().includes(q.toLowerCase()));
    const matched = drinkEntries.length + hits.length > 0;
    // Nothing found is not the end: the ways into the menu are still there.
    return { drinkEntries, filterEntries: (matched ? hits : filters).slice(0, 6), matched };
  }, [q, found, drinks, dict, locale]);
  const entries = [...drinkEntries, ...filterEntries];
  const current = Math.min(active ?? (matched ? 0 : -1), entries.length - 1);

  function close() {
    setOpen(false);
    setQuery("");
    setActive(null);
  }
  function go(entry: Entry | undefined) {
    if (!entry) return;
    close();
    router.push(entry.href);
  }
  function move(by: number) {
    const next = current < 0 && by < 0 ? entries.length - 1 : (current + by + entries.length) % entries.length;
    setActive(next);
    document.getElementById(`${listId}-${entries[next].id}`)?.scrollIntoView({ block: "nearest" });
  }

  const option = (entry: Entry, index: number) => (
    <SearchOption
      key={entry.id}
      id={`${listId}-${entry.id}`}
      name={entry.label}
      line={entry.line}
      drink={entry.drink}
      active={index === current}
      onPointerMove={() => setActive(index)}
      onClick={() => go(entry)}
    />
  );

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      {/* Hung from its top edge, so what is being typed stays where it is however much is found.
          Not autoFocus: that would take the focus before the dialog notes where to give it back. */}
      <DialogPopup initialFocus={input} className="overflow-hidden p-0 max-sm:h-[78svh] max-sm:pb-0 sm:row-span-3 sm:row-start-1 sm:mt-[10svh] sm:max-h-[min(78svh,--spacing(143))] sm:self-start">
        <DialogTitle className="sr-only">{t.label}</DialogTitle>
        <div className="flex items-center gap-2 border-b border-rule py-3 ps-6 pe-3">
          <SearchField
            className="flex-1"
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
              setActive(null);
              list.current?.scrollTo(0, 0);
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
          />
          <CloseButton label={dict.bar.close} className="" />
        </div>
        <div ref={list} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-3 pb-4">
          <p role="status" className={cn("px-3 text-note", matched ? "sr-only" : "pt-1 pb-3")}>
            {searching ? t.searching : !matched ? format(t.none, { q }) : ""}
          </p>
          <div id={listId} role="listbox" aria-label={t.label}>
            {drinkEntries.length > 0 && (
              <ul role="group" aria-label={t.drinks}>{drinkEntries.map(option)}</ul>
            )}
            {filterEntries.length > 0 && (
              <ul role="group" aria-label={t.filters} className="mt-3 border-t border-rule pt-3 first:mt-0 first:border-0">
                <li role="presentation" className="px-3 pb-1 text-sm text-note">{t.filters}</li>
                {filterEntries.map((entry, index) => option(entry, drinkEntries.length + index))}
              </ul>
            )}
          </div>
        </div>
      </DialogPopup>
    </Dialog>
  );
}
