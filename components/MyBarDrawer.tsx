"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { Bookmark, Check, Trash2, Wine, X } from "lucide-react";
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
import {
  DUR,
  EASE_IN,
  NUDGE,
  SPRING_SETTLE,
  iconSwap,
  numberTick,
  panelSwitch,
} from "@/lib/motion";

const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;
const TAB_ORDER: readonly BarTab[] = ["favorites", "poured", "pantry"];

function displayNames(name: string, altName: string | undefined, locale: Locale) {
  if (!altName || altName === name) return { primary: name };
  const nameIsCjk = HAS_CJK.test(name);
  const altIsCjk = HAS_CJK.test(altName);
  if (locale === "en" && nameIsCjk && !altIsCjk) return { primary: altName, secondary: name };
  if (locale === "cn" && !nameIsCjk && altIsCjk) return { primary: altName, secondary: name };
  return { primary: name, secondary: altName };
}

/**
 * Architectural My Bar Inspector Drawer:
 * - Zero-jump header badge with inner numeric tick
 * - Smart default tab (`poured` when saved is empty and poured > 0)
 * - Directional panel transitions synced with the sliding tab underline
 * - Smooth spatial reflow on favorite removal and animated pantry checkmarks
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
  const [tab, setTab] = useState<BarTab>("favorites");
  const [tabDir, setTabDir] = useState<1 | -1>(1);
  const reduce = useReducedMotion();

  const favorites = useFavorites();
  const poured = useSavedDrinks() ?? [];
  const pantry = usePantry();
  const tastingLog = useTastingLog();

  function selectTab(nextTab: BarTab) {
    if (nextTab === tab) return;
    setTabDir(TAB_ORDER.indexOf(nextTab) >= TAB_ORDER.indexOf(tab) ? 1 : -1);
    setTab(nextTab);
  }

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
    if (favorites.length === 0 && poured.length > 0 && tab === "favorites") {
      setTab("poured");
    }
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
        className="nav-link min-h-8 gap-1.5 px-1.5 text-[0.75rem] sm:px-2 sm:text-[0.8125rem]"
      >
        <Wine className="size-3.5 shrink-0" strokeWidth={1.5} aria-hidden />
        <span className="max-sm:hidden">{dict.bar.button}</span>
        <AnimatePresence initial={false}>
          {totalBadge > 0 && (
            <motion.span
              key="badge"
              {...iconSwap()}
              className="inline-flex min-w-4.5 items-center justify-center overflow-hidden rounded-[2px] bg-ink px-1 py-0.5 font-mono text-[10px] font-medium leading-none text-elevated num"
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span key={totalBadge} {...numberTick(1)} className="inline-block">
                  {totalBadge}
                </motion.span>
              </AnimatePresence>
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <dialog
        ref={dialogRef}
        tabIndex={-1}
        aria-labelledby={titleId}
        className="bar-drawer m-0 ml-auto h-dvh max-h-dvh w-[min(28rem,100vw)] border-l border-ink/[0.16] bg-elevated p-0 text-ink shadow-[-16px_0_48px_rgba(18,18,17,0.14)] outline-none backdrop:bg-night/45"
        {...({ closedby: "any" } as HTMLAttributes<HTMLDialogElement>)}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-ink/[0.12] px-6 py-5">
            <div>
              <h2 id={titleId} className="font-display text-[1.375rem] font-medium text-ink">
                {dict.bar.title}
              </h2>
              <p className="mt-1 font-mono text-[11px] text-note num">
                {format(dict.bar.drawerStats, {
                  saved: favorites.length,
                  poured: poured.length,
                  pantry: pantry.length,
                  made: madeTotal,
                })}
              </p>
            </div>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label={dict.bar.close}
              className="grid size-8 place-items-center rounded-[2px] border border-ink/18 text-note transition-[border-color,color,scale] duration-[var(--dur-feedback)] hover:border-ink/45 hover:text-ink active:scale-95 active:duration-[var(--dur-press)]"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="border-b border-ink/[0.12] bg-canvas px-6">
            <div
              role="tablist"
              aria-labelledby={titleId}
              className="-mb-px grid grid-cols-3"
              onKeyDown={(e) => {
                const idx = TAB_ORDER.indexOf(tab);
                let nextIdx = -1;
                if (e.key === "ArrowRight") nextIdx = (idx + 1) % TAB_ORDER.length;
                else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
                else if (e.key === "Home") nextIdx = 0;
                else if (e.key === "End") nextIdx = TAB_ORDER.length - 1;
                if (nextIdx >= 0) {
                  e.preventDefault();
                  const nextKey = TAB_ORDER[nextIdx];
                  selectTab(nextKey);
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
                    onClick={() => selectTab(key)}
                    className={`relative flex items-center justify-center gap-1.5 py-3 text-xs font-medium transition-colors duration-[var(--dur-feedback)] ${
                      active ? "text-ink" : "text-note hover:text-ink"
                    }`}
                  >
                    <span>{label}</span>
                    {count > 0 && <span className="font-mono text-[11px] text-note/80 num">{count}</span>}
                    {active && (
                      <motion.span
                        layoutId={reduce ? undefined : "bar-drawer-tab"}
                        transition={SPRING_SETTLE}
                        aria-hidden
                        className="absolute inset-x-0 bottom-0 h-[1.5px] bg-ink"
                      />
                    )}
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
                  {...panelSwitch(tabDir)}
                >
                  {favorites.length === 0 ? (
                    <div className="py-12 text-center">
                      <Bookmark className="mx-auto size-6 text-note/45" strokeWidth={1.4} aria-hidden />
                      <p className="mx-auto mt-4 max-w-[26ch] text-small text-note">{dict.bar.emptyFavorites}</p>
                      <Button variant="secondary" size="lg" className="mt-6" render={<Link href={localizePath("/gallery", locale)} onClick={closeDrawer} />}>
                        {dict.bar.browseMenu}
                      </Button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-ink/[0.1]">
                      <AnimatePresence initial={false}>
                        {favorites.map((drink) => {
                          const { primary, secondary } = displayNames(drink.name, drink.altName, locale);
                          return (
                            <motion.li
                              key={drink.slug}
                              layout={reduce ? false : "position"}
                              exit={
                                reduce
                                  ? { opacity: 0 }
                                  : { opacity: 0, x: -NUDGE, transition: { duration: DUR.exit, ease: EASE_IN } }
                              }
                              transition={SPRING_SETTLE}
                              className="flex items-center justify-between gap-3 py-3.5"
                            >
                              <Link href={localizePath(`/cocktail/${drink.slug}`, locale)} onClick={closeDrawer} className="group flex min-w-0 flex-1 items-center gap-3.5">
                                <span
                                  className="studio-plinth relative size-14 shrink-0 overflow-hidden rounded-[2px]"
                                  style={{ "--plinth-mood": drink.mood ? MOOD_COLORS[drink.mood] : MOOD_COLORS.reflect } as CSSProperties}
                                >
                                  {drink.imageUrl && (
                                    <Image
                                      src={drink.imageUrl}
                                      alt=""
                                      fill
                                      quality={90}
                                      sizes="56px"
                                      className="specimen p-1.5 transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-105"
                                    />
                                  )}
                                </span>
                                <span className="min-w-0">
                                  <span className="flex items-baseline gap-1.5 truncate">
                                    <span className="truncate font-display text-[1rem] font-medium text-ink group-hover:opacity-70">{primary}</span>
                                    {secondary && <span className="truncate text-xs text-note/80">{secondary}</span>}
                                  </span>
                                  <span className="mt-0.5 flex items-center gap-2 truncate text-xs text-note">
                                    <span className="truncate">
                                      {spiritAndStrengthLabels(drink.baseSpirit, drink.alcoholLevel, dict.vocab.spirits, dict.vocab.alcohol).join(" · ")}
                                    </span>
                                    {(tastingLog[drink.slug]?.madeCount ?? 0) > 0 && (
                                      <span className="shrink-0 font-mono text-[10px] font-medium text-ink num">
                                        · {format(dict.bar.madeCount, { n: tastingLog[drink.slug].madeCount })}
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
                                aria-label={dict.bar.removeSaved}
                                className="grid size-8 shrink-0 place-items-center rounded-[2px] text-note transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-surface hover:text-destructive active:scale-90 active:duration-[var(--dur-press)]"
                              >
                                <Trash2 className="size-3.5" strokeWidth={1.5} />
                              </button>
                            </motion.li>
                          );
                        })}
                      </AnimatePresence>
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
                  {...panelSwitch(tabDir)}
                >
                  {poured.length === 0 ? (
                    <div className="py-10 text-center">
                      <p className="mx-auto max-w-[26ch] text-small text-note">{dict.bar.emptyPoured}</p>
                      <Button size="lg" className="mt-5" render={<Link href={localizePath("/questions", locale)} onClick={closeDrawer} />}>
                        <span>{dict.bar.shakeOne}</span>
                        <span aria-hidden className="arrow">→</span>
                      </Button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-ink/[0.1]">
                      {poured.map((drink) => (
                        <li key={drink.id} className="py-3.5">
                          <Link href={localizePath(`/drink/${drink.id}`, locale)} onClick={closeDrawer} className="group flex items-center justify-between gap-3">
                            <span className="flex min-w-0 items-center gap-3">
                              <span
                                aria-hidden
                                className="size-2.5 shrink-0 rounded-[1px] ring-1 ring-ink/10"
                                style={{ backgroundColor: drink.mood ? MOOD_COLORS[drink.mood] : MOOD_COLORS.reflect }}
                              />
                              <span className="truncate font-display text-[1.0625rem] font-medium text-ink group-hover:opacity-70">
                                {drink.name?.[locale] ?? drink.id}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2 text-xs text-note num">
                              {(tastingLog[drink.id]?.madeCount ?? 0) > 0 && (
                                <span className="font-mono text-[10px] text-ink">
                                  {format(dict.bar.madeCount, { n: tastingLog[drink.id].madeCount })}
                                </span>
                              )}
                              <span aria-hidden className="arrow">→</span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-7 border border-ink/[0.12] bg-canvas p-5">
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
                  {...panelSwitch(tabDir)}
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
                          className={`group relative flex flex-col items-center rounded-[2px] border p-2.5 transition-[background-color,border-color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] active:duration-[var(--dur-press)] ${
                            owned
                              ? "border-ink bg-elevated ring-1 ring-ink"
                              : "border-ink/[0.12] bg-canvas hover:border-ink/35 hover:bg-elevated"
                          }`}
                        >
                          <span className="relative block aspect-[3/4] w-14">
                            <Image
                              src={`/questions/spirit-${spirit}.webp`}
                              alt=""
                              fill
                              sizes="56px"
                              className="specimen transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-105"
                            />
                          </span>
                          <span className="mt-2 text-xs font-medium text-ink">{dict.vocab.spirits[spirit]}</span>
                          <AnimatePresence initial={false}>
                            {owned && (
                              <motion.span
                                key="owned"
                                {...iconSwap()}
                                aria-hidden
                                className="absolute top-2 right-2 grid size-4.5 place-items-center rounded-[2px] bg-ink text-elevated"
                              >
                                <Check className="size-2.5" strokeWidth={2.2} />
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink/[0.12] pt-5">
                    {pantry.length > 0 ? (
                      <>
                        <button type="button" onClick={clearPantry} className="link text-xs font-medium">{dict.bar.pantryClear}</button>
                        <Button size="lg" render={<Link href={`${localizePath("/gallery", locale)}?mybar=1`} onClick={closeDrawer} />}>
                          <span>{dict.bar.pantryExplore}</span>
                          <span aria-hidden className="arrow">→</span>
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
