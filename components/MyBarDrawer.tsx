"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type HTMLAttributes } from "react";
import { ArrowUpRight, Bookmark, Check, Trash2, Wine, X } from "lucide-react";
import {
  clearPantry,
  OPEN_BAR_EVENT,
  removeFavorite,
  togglePantrySpirit,
  useFavorites,
  usePantry,
  useTastingLog,
  type BarTab,
} from "@/lib/bar-store";
import { useSavedDrinks } from "@/lib/client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { STOCKABLE_SPIRITS } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";
import { BackupPanel } from "@/components/BackupPanel";
import { Button } from "@/components/action-button";

type Tab = BarTab;

/**
 * Global Private Bar Drawer accessible from the Obsidian Header on every page:
 * manages Saved Favorites, Poured Private Cellar (+ backup), and Home Pantry spirits.
 */
export function MyBarDrawer({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Pick<Dictionary, "bar" | "vocab" | "backup">;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [tab, setTab] = useState<Tab>("favorites");

  const favorites = useFavorites();
  const poured = useSavedDrinks() ?? [];
  const pantry = usePantry();
  const tastingLog = useTastingLog();

  useEffect(() => {
    const onOpenRequest = (event: Event) => {
      const requestedTab = (event as CustomEvent<BarTab | undefined>).detail;
      if (requestedTab) setTab(requestedTab);
      if (!dialogRef.current?.open) {
        dialogRef.current?.showModal();
      }
    };
    window.addEventListener(OPEN_BAR_EVENT, onOpenRequest);
    return () => window.removeEventListener(OPEN_BAR_EVENT, onOpenRequest);
  }, []);

  const totalBadge = favorites.length + poured.length;
  const madeTotal = Object.values(tastingLog).reduce((sum, entry) => sum + (entry.madeCount ?? 0), 0);

  function openDrawer() {
    dialogRef.current?.showModal();
  }

  function closeDrawer() {
    dialogRef.current?.close();
  }

  return (
    <>
      <button
        type="button"
        onClick={openDrawer}
        aria-label={dict.bar.button}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-ivory/16 bg-ivory/[0.05] px-2 text-[0.75rem] font-medium whitespace-nowrap text-ivory/90 transition-[background-color,border-color,color] duration-[var(--dur-feedback)] ease-out hover:border-ivory/35 hover:bg-ivory/[0.1] hover:text-ivory sm:h-10 sm:px-3.5 sm:text-[0.875rem]"
      >
        <Wine className="size-3.5 text-ivory/75" strokeWidth={1.75} aria-hidden />
        <span className="max-sm:hidden">{dict.bar.button}</span>
        {totalBadge > 0 && (
          <span className="rounded-full bg-ivory/16 px-1.5 py-0.5 font-mono text-[11px] leading-none text-ivory num">
            {totalBadge}
          </span>
        )}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="bar-drawer m-0 ml-auto h-dvh max-h-dvh w-[min(29rem,100vw)] border-l border-ink/10 bg-canvas p-0 text-ink shadow-2xl backdrop:bg-night/60"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <div className="flex h-full flex-col">
          {/* Obsidian Drawer Top */}
          <div className="obsidian-grain flex items-center justify-between gap-3 bg-night px-6 py-5 text-ivory">
            <div>
              <h2 id={titleId} className="font-display text-[1.5rem] font-medium leading-tight text-ivory">
                {dict.bar.title}
              </h2>
              <p className="mt-1 font-mono text-[11px] tracking-[0.06em] text-ivory/55 num">
                {format(dict.bar.drawerStats, {
                  saved: favorites.length,
                  pantry: pantry.length,
                  made: madeTotal,
                })}
              </p>
            </div>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label={dict.bar.close}
              className="grid size-9 place-items-center rounded-full border border-ivory/15 bg-ivory/[0.06] text-ivory/80 transition-colors hover:border-ivory/35 hover:text-ivory"
            >
              <X className="size-4" strokeWidth={1.75} />
            </button>
          </div>

          {/* 3-Tab Segmented Rail */}
          <div className="border-b border-ink/10 bg-canvas px-6 pt-4 pb-3">
            <div role="tablist" className="grid grid-cols-3 rounded-full bg-surface p-1">
              {(
                [
                  ["favorites", dict.bar.favoritesTab, favorites.length],
                  ["poured", dict.bar.pouredTab, poured.length],
                  ["pantry", dict.bar.pantryTab, pantry.length],
                ] as const
              ).map(([key, label, count]) => {
                const active = tab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(key)}
                    className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-medium transition-[background-color,color,box-shadow] duration-[var(--dur-feedback)] ${
                      active
                        ? "bg-night text-ivory shadow-sm"
                        : "text-note hover:text-ink"
                    }`}
                  >
                    <span>{label}</span>
                    {count > 0 && (
                      <span className={`font-mono text-[11px] num ${active ? "text-ivory/75" : "text-note/70"}`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Drawer Content */}
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {tab === "favorites" && (
              <div>
                {favorites.length === 0 ? (
                  <div className="py-12 text-center">
                    <Bookmark className="mx-auto size-7 text-note/45" strokeWidth={1.5} aria-hidden />
                    <p className="mx-auto mt-4 max-w-[26ch] text-small text-note">{dict.bar.emptyFavorites}</p>
                    <Button
                      variant="secondary"
                      size="lg"
                      className="mt-6"
                      render={<Link href={localizePath("/gallery", locale)} onClick={closeDrawer} />}
                    >
                      {dict.bar.browseMenu} →
                    </Button>
                  </div>
                ) : (
                  <ul className="divide-y divide-ink/10">
                    {favorites.map((drink) => (
                      <li key={drink.slug} className="flex items-center justify-between gap-3 py-3.5">
                        <Link
                          href={localizePath(`/cocktail/${drink.slug}`, locale)}
                          onClick={closeDrawer}
                          className="group flex min-w-0 flex-1 items-center gap-3.5"
                        >
                          <span
                            className="studio-plinth relative size-14 shrink-0 overflow-hidden rounded-xl"
                            style={{ "--plinth-mood": drink.mood ? MOOD_COLORS[drink.mood] : MOOD_COLORS.reflect } as React.CSSProperties}
                          >
                            {drink.imageUrl && (
                              <Image src={drink.imageUrl} alt="" fill sizes="56px" className="specimen p-1.5" />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-display text-[1.125rem] font-medium text-ink group-hover:underline underline-offset-4">
                              {drink.name}
                            </span>
                            <span className="mt-0.5 flex items-center gap-2 truncate text-xs text-note">
                              <span className="truncate">
                                {spiritAndStrengthLabels(
                                  drink.baseSpirit,
                                  drink.alcoholLevel,
                                  dict.vocab.spirits,
                                  dict.vocab.alcohol,
                                ).join(" · ")}
                              </span>
                              {(tastingLog[drink.slug]?.madeCount ?? 0) > 0 && (
                                <span className="shrink-0 rounded-full bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink num">
                                  {format(dict.bar.madeCount, { n: tastingLog[drink.slug].madeCount })}
                                </span>
                              )}
                            </span>
                            {tastingLog[drink.slug]?.note && (
                              <span className="mt-1 block truncate text-xs italic text-note/80">
                                “{tastingLog[drink.slug].note}”
                              </span>
                            )}
                          </span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeFavorite(drink.slug)}
                          aria-label={dict.bar.savedDrink}
                          className="grid size-8 shrink-0 place-items-center rounded-full text-note transition-colors hover:bg-surface hover:text-ink"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.75} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {tab === "poured" && (
              <div>
                {poured.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="mx-auto max-w-[26ch] text-small text-note">{dict.bar.emptyPoured}</p>
                    <Button
                      size="lg"
                      className="mt-5"
                      render={<Link href={localizePath("/questions", locale)} onClick={closeDrawer} />}
                    >
                      {dict.bar.shakeOne} →
                    </Button>
                  </div>
                ) : (
                  <ul className="divide-y divide-ink/10">
                    {poured.map((drink, index) => (
                      <li key={drink.id} className="py-3">
                        <Link
                          href={localizePath(`/drink/${drink.id}`, locale)}
                          onClick={closeDrawer}
                          className="group flex items-center justify-between gap-3"
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <span
                              aria-hidden
                              className="size-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: drink.mood ? MOOD_COLORS[drink.mood] : MOOD_COLORS.reflect }}
                            />
                            <span className="truncate font-display text-[1.125rem] font-medium text-ink group-hover:underline underline-offset-4">
                              {drink.name?.[locale] ?? drink.id}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2 font-mono text-xs text-note num">
                            {(tastingLog[drink.id]?.madeCount ?? 0) > 0 && (
                              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10px] text-ink">
                                {format(dict.bar.madeCount, { n: tastingLog[drink.id].madeCount })}
                              </span>
                            )}
                            <span>{String(index + 1).padStart(2, "0")}</span>
                            <ArrowUpRight className="size-3.5" strokeWidth={1.75} />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-8 border-t border-ink/10 pt-6">
                  <BackupPanel labels={dict.backup} />
                </div>
              </div>
            )}

            {tab === "pantry" && (
              <div>
                <p className="text-small leading-relaxed text-note">{dict.bar.pantryHint}</p>
                <div className="mt-5 grid grid-cols-3 gap-2.5">
                  {STOCKABLE_SPIRITS.map((spirit) => {
                    const owned = pantry.includes(spirit);
                    return (
                      <button
                        key={spirit}
                        type="button"
                        aria-pressed={owned}
                        onClick={() => togglePantrySpirit(spirit)}
                        className={`studio-tile group relative flex flex-col items-center rounded-2xl border p-2.5 transition-[border-color,box-shadow,transform] duration-[var(--dur-feedback)] hover:-translate-y-0.5 ${
                          owned
                            ? "border-ink ring-1 ring-ink"
                            : "border-ink/[0.08] hover:border-ink/25"
                        }`}
                      >
                        <span className="relative block aspect-[3/4] w-14">
                          <Image
                            src={`/questions/spirit-${spirit}.webp`}
                            alt=""
                            fill
                            sizes="56px"
                            className="specimen transition-transform duration-[var(--dur-turn)] group-hover:scale-105"
                          />
                        </span>
                        <span className="mt-2 text-xs font-medium text-ink">{dict.vocab.spirits[spirit]}</span>
                        {owned && (
                          <span
                            aria-hidden
                            className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-ink text-ivory"
                          >
                            <Check className="size-3" strokeWidth={2.2} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-5">
                  {pantry.length > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={clearPantry}
                        className="text-xs font-medium text-note transition-colors hover:text-ink"
                      >
                        {dict.bar.pantryClear}
                      </button>
                      <Button
                        size="lg"
                        render={<Link href={`${localizePath("/gallery", locale)}?mybar=1`} onClick={closeDrawer} />}
                      >
                        {dict.bar.pantryExplore} →
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="secondary"
                      size="lg"
                      className="w-full"
                      render={<Link href={localizePath("/gallery", locale)} onClick={closeDrawer} />}
                    >
                      {dict.bar.browseMenu} →
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
