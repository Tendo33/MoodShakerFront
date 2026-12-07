"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { Bookmark, Check, ChevronRight, Trash2, Wine, X } from "lucide-react";
import { Button } from "@/components/action-button";
import { BackupPanel } from "@/components/BackupPanel";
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
import { DUR, EASE_IN, EASE_OUT } from "@/lib/motion";

const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;

function displayNames(name: string, altName: string | undefined, locale: Locale) {
  if (!altName || altName === name) return { primary: name };
  const nameIsCjk = HAS_CJK.test(name);
  const altIsCjk = HAS_CJK.test(altName);
  if (locale === "en" && nameIsCjk && !altIsCjk) return { primary: altName, secondary: name };
  if (locale === "cn" && !nameIsCjk && altIsCjk) return { primary: altName, secondary: name };
  return { primary: name, secondary: altName };
}

/** Apple Inspector Sheet Drawer for My Bar with sliding segmented tabs and badge pop. */
export function MyBarDrawer({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Pick<Dictionary, "bar" | "vocab" | "backup">;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [tab, setTab] = useState<BarTab>("favorites");
  const reduce = useReducedMotion();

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
        dialogRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener(OPEN_BAR_EVENT, onOpenRequest);
    return () => window.removeEventListener(OPEN_BAR_EVENT, onOpenRequest);
  }, []);

  const totalBadge = favorites.length + poured.length;
  const madeTotal = Object.values(tastingLog).reduce((sum, entry) => sum + (entry.madeCount ?? 0), 0);
  const openDrawer = () => {
    dialogRef.current?.showModal();
    dialogRef.current?.focus({ preventScroll: true });
  };
  const closeDrawer = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={openDrawer}
        aria-label={dict.bar.button}
        className="nav-link min-h-8 gap-1 px-1.5 text-[0.75rem] sm:gap-1.5 sm:px-3 sm:text-[0.8125rem]"
      >
        <Wine className="size-3.5 shrink-0 text-ink/75" strokeWidth={1.65} aria-hidden />
        <span className="max-sm:hidden">{dict.bar.button}</span>
        <AnimatePresence initial={false}>
          {totalBadge > 0 && (
            <motion.span
              key={totalBadge}
              initial={reduce ? false : { scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.7, opacity: 0, transition: { duration: DUR.exit } }}
              transition={{ duration: DUR.feedback, ease: EASE_OUT }}
              className="inline-flex min-w-4 items-center justify-center rounded-full bg-ink px-1 py-0.5 text-[10px] font-semibold leading-none text-white num sm:min-w-4.5 sm:px-1.5"
            >
              {totalBadge}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <dialog
        ref={dialogRef}
        tabIndex={-1}
        aria-labelledby={titleId}
        className="bar-drawer m-0 ml-auto h-dvh max-h-dvh w-[min(28rem,100vw)] border-l border-black/[0.08] bg-white p-0 text-ink shadow-[-16px_0_48px_rgba(0,0,0,0.12)] outline-none backdrop:bg-black/35"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-black/[0.08] px-6 py-5">
            <div>
              <h2 id={titleId} className="font-display text-[1.25rem] font-semibold tracking-[-0.02em] text-ink">
                {dict.bar.title}
              </h2>
              <p className="mt-1 text-xs text-note num">
                {format(dict.bar.drawerStats, { saved: favorites.length, pantry: pantry.length, made: madeTotal })}
              </p>
            </div>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label={dict.bar.close}
              className="grid size-8 place-items-center rounded-full bg-surface text-note transition-colors hover:bg-desk hover:text-ink"
            >
              <X className="size-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="border-b border-black/[0.06] bg-white px-6 py-3.5">
            <div
              role="tablist"
              aria-labelledby={titleId}
              className="segmented-track grid grid-cols-3"
              onKeyDown={(e) => {
                const keys: readonly BarTab[] = ["favorites", "poured", "pantry"];
                const idx = keys.indexOf(tab);
                let nextIdx = -1;
                if (e.key === "ArrowRight") nextIdx = (idx + 1) % keys.length;
                else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + keys.length) % keys.length;
                else if (e.key === "Home") nextIdx = 0;
                else if (e.key === "End") nextIdx = keys.length - 1;
                if (nextIdx >= 0) {
                  e.preventDefault();
                  const nextKey = keys[nextIdx];
                  setTab(nextKey);
                  document.getElementById(`${titleId}-tab-${nextKey}`)?.focus();
                }
              }}
            >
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
                    id={`${titleId}-tab-${key}`}
                    type="button"
                    role="tab"
                    tabIndex={active ? 0 : -1}
                    aria-selected={active}
                    aria-controls={`${titleId}-panel-${key}`}
                    onClick={() => setTab(key)}
                    className={`relative flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-medium transition-colors duration-[var(--dur-feedback)] ${
                      active ? "text-ink" : "text-note hover:text-ink"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={reduce ? undefined : "bar-drawer-tab"}
                        transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                        aria-hidden
                        className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.1)] ring-1 ring-black/[0.04]"
                      />
                    )}
                    <span className="relative z-10">{label}</span>
                    {count > 0 && <span className={`relative z-10 text-[11px] num ${active ? "text-note" : "text-note/70"}`}>{count}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            <AnimatePresence mode="wait" initial={false}>
              {tab === "favorites" && (
                <motion.div
                  key="favorites"
                  id={`${titleId}-panel-favorites`}
                  role="tabpanel"
                  aria-labelledby={`${titleId}-tab-favorites`}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                  transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                >
                  {favorites.length === 0 ? (
                    <div className="py-12 text-center">
                      <Bookmark className="mx-auto size-7 text-note/40" strokeWidth={1.5} aria-hidden />
                      <p className="mx-auto mt-4 max-w-[26ch] text-small text-note">{dict.bar.emptyFavorites}</p>
                      <Button variant="secondary" size="lg" className="mt-6" render={<Link href={localizePath("/gallery", locale)} onClick={closeDrawer} />}>
                        {dict.bar.browseMenu}
                      </Button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-black/[0.07]">
                      {favorites.map((drink) => {
                        const { primary, secondary } = displayNames(drink.name, drink.altName, locale);
                        return (
                          <li key={drink.slug} className="flex items-center justify-between gap-3 py-3.5">
                            <Link href={localizePath(`/cocktail/${drink.slug}`, locale)} onClick={closeDrawer} className="group flex min-w-0 flex-1 items-center gap-3.5">
                              <span
                                className="studio-plinth relative size-14 shrink-0 overflow-hidden rounded-[14px]"
                                style={{ "--plinth-mood": drink.mood ? MOOD_COLORS[drink.mood] : MOOD_COLORS.reflect } as CSSProperties}
                              >
                                {drink.imageUrl && <Image src={drink.imageUrl} alt="" fill quality={90} sizes="56px" className="specimen p-1" />}
                              </span>
                              <span className="min-w-0">
                                <span className="flex items-baseline gap-1.5 truncate">
                                  <span className="truncate font-display text-[0.9375rem] font-semibold tracking-[-0.014em] text-ink group-hover:text-link">{primary}</span>
                                  {secondary && <span className="truncate text-xs text-note/80">{secondary}</span>}
                                </span>
                                <span className="mt-0.5 flex items-center gap-2 truncate text-xs text-note">
                                  <span className="truncate">
                                    {spiritAndStrengthLabels(drink.baseSpirit, drink.alcoholLevel, dict.vocab.spirits, dict.vocab.alcohol).join(" · ")}
                                  </span>
                                  {(tastingLog[drink.slug]?.madeCount ?? 0) > 0 && (
                                    <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-ink num">
                                      {format(dict.bar.madeCount, { n: tastingLog[drink.slug].madeCount })}
                                    </span>
                                  )}
                                </span>
                                {tastingLog[drink.slug]?.note && (
                                  <span className="mt-1 block truncate text-xs text-note/85">“{tastingLog[drink.slug].note}”</span>
                                )}
                              </span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeFavorite(drink.slug)}
                              aria-label={dict.bar.savedDrink}
                              className="grid size-8 shrink-0 place-items-center rounded-full text-note transition-colors hover:bg-surface hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" strokeWidth={1.65} />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </motion.div>
              )}

              {tab === "poured" && (
                <motion.div
                  key="poured"
                  id={`${titleId}-panel-poured`}
                  role="tabpanel"
                  aria-labelledby={`${titleId}-tab-poured`}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                  transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                >
                  {poured.length === 0 ? (
                    <div className="py-10 text-center">
                      <p className="mx-auto max-w-[26ch] text-small text-note">{dict.bar.emptyPoured}</p>
                      <Button size="lg" className="mt-5" render={<Link href={localizePath("/questions", locale)} onClick={closeDrawer} />}>
                        {dict.bar.shakeOne}
                      </Button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-black/[0.07]">
                      {poured.map((drink) => (
                        <li key={drink.id} className="py-3">
                          <Link href={localizePath(`/drink/${drink.id}`, locale)} onClick={closeDrawer} className="group flex items-center justify-between gap-3">
                            <span className="flex min-w-0 items-center gap-3">
                              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: drink.mood ? MOOD_COLORS[drink.mood] : MOOD_COLORS.reflect }} />
                              <span className="truncate font-display text-[0.9375rem] font-semibold tracking-[-0.014em] text-ink group-hover:text-link">
                                {drink.name?.[locale] ?? drink.id}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2 text-xs text-note num">
                              {(tastingLog[drink.id]?.madeCount ?? 0) > 0 && (
                                <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-ink">
                                  {format(dict.bar.madeCount, { n: tastingLog[drink.id].madeCount })}
                                </span>
                              )}
                              <ChevronRight className="size-4 text-note/60 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" strokeWidth={1.75} />
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-7 rounded-[20px] bg-surface p-5">
                    <BackupPanel labels={dict.backup} />
                  </div>
                </motion.div>
              )}

              {tab === "pantry" && (
                <motion.div
                  key="pantry"
                  id={`${titleId}-panel-pantry`}
                  role="tabpanel"
                  aria-labelledby={`${titleId}-tab-pantry`}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                  transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                >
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
                          className={`group relative flex flex-col items-center rounded-[18px] bg-surface p-2.5 transition-[background-color,box-shadow,scale] duration-[var(--dur-feedback)] hover:bg-desk/80 active:scale-[0.96] active:duration-[var(--dur-press)] ${
                            owned ? "bg-white ring-2 ring-brand" : ""
                          }`}
                        >
                          <span className="relative block aspect-[3/4] w-14">
                            <Image src={`/questions/spirit-${spirit}.webp`} alt="" fill sizes="56px" className="specimen transition-transform duration-[var(--dur-turn)] group-hover:scale-105" />
                          </span>
                          <span className="mt-2 text-xs font-medium text-ink">{dict.vocab.spirits[spirit]}</span>
                          {owned && (
                            <span aria-hidden className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-brand text-white">
                              <Check className="size-3" strokeWidth={2.2} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.07] pt-5">
                    {pantry.length > 0 ? (
                      <>
                        <button type="button" onClick={clearPantry} className="link text-xs font-medium">{dict.bar.pantryClear}</button>
                        <Button size="lg" render={<Link href={`${localizePath("/gallery", locale)}?mybar=1`} onClick={closeDrawer} />}>
                          {dict.bar.pantryExplore}
                        </Button>
                      </>
                    ) : (
                      <Button variant="secondary" size="lg" className="w-full" render={<Link href={localizePath("/gallery", locale)} onClick={closeDrawer} />}>
                        {dict.bar.browseMenu}
                      </Button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </dialog>
    </>
  );
}
