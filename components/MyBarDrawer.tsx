"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { ArrowRight, Bookmark, Check, Trash2, Wine } from "lucide-react";
import { Button } from "@/components/action-button";
import { BackupPanel } from "@/components/BackupPanel";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetHeader, SheetPopup, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { toastManager } from "@/components/ui/toast";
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
import { MOOD_COLORS, MOOD_DOTS } from "@/lib/moods";
import { DUR, EASE_IN, NUDGE, SPRING_SETTLE, iconSwap } from "@/lib/motion";

const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;

function displayNames(name: string, altName: string | undefined, locale: Locale) {
  if (!altName || altName === name) return { primary: name };
  const nameIsCjk = HAS_CJK.test(name);
  const altIsCjk = HAS_CJK.test(altName);
  if (locale === "en" && nameIsCjk && !altIsCjk) return { primary: altName, secondary: name };
  if (locale === "cn" && !nameIsCjk && altIsCjk) return { primary: altName, secondary: name };
  return { primary: name, secondary: altName };
}

/**
 * COSMOS BAR My Bar Sheet powered by coss ui (@base-ui/react) Sheet + Tabs + NumberFlow.
 * Includes personal 3-panel triptych collections preview, visual 7-bottle Home Pantry,
 * and private browser cellar with backup management.
 */
export function MyBarDrawer({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Pick<Dictionary, "bar" | "vocab" | "backup">;
}) {
  const [open, setOpen] = useState(false);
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
      setOpen(true);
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
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={openDrawer}
        aria-label={dict.bar.button}
        className="nav-link min-h-8 gap-1.5 px-2 text-[0.8125rem] sm:px-2.5 sm:text-sm"
      >
        <Wine className="size-3.5 shrink-0 sm:hidden" strokeWidth={1.75} aria-hidden />
        <span className="max-sm:hidden">{dict.bar.button}</span>
        {totalBadge > 0 && (
          <Badge
            variant="secondary"
            size="sm"
            className="min-w-5 rounded-full bg-surface px-1.5 font-mono text-[10.5px] font-semibold text-ink num"
          >
            <NumberFlow value={totalBadge} />
          </Badge>
        )}
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetPopup
          side="right"
          variant="inset"
          closeProps={{ className: "absolute top-5 end-5 rounded-full" }}
          className="max-w-[29rem] rounded-[24px] border border-ink/[0.08] bg-white text-ink shadow-2xl max-sm:rounded-none"
        >
          <SheetHeader className="border-b border-ink/[0.08] px-6 pt-6 pb-4">
            <p className="eyebrow-mono text-note/70">
              {locale === "cn" ? "PRIVATE CELLAR · 私人酒单" : "PRIVATE CELLAR"}
            </p>
            <SheetTitle className="mt-1 font-editorial text-[1.625rem] font-medium tracking-tight text-ink">
              {dict.bar.title}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {format(dict.bar.drawerStats, {
                saved: favorites.length,
                poured: poured.length,
                pantry: pantry.length,
                made: madeTotal,
              })}
            </SheetDescription>
            <div className="mt-3.5 grid grid-cols-4 gap-2 border-t border-ink/[0.07] pt-3">
              {[
                { label: locale === "cn" ? "收藏" : "Saved", value: favorites.length },
                { label: locale === "cn" ? "定制" : "Poured", value: poured.length },
                { label: locale === "cn" ? "基酒" : "Pantry", value: pantry.length },
                { label: locale === "cn" ? "已调" : "Made", value: madeTotal },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="font-mono text-[0.9375rem] font-medium text-ink num">
                    <NumberFlow value={stat.value} />
                  </p>
                  <p className="mt-0.5 text-[11px] text-note">{stat.label}</p>
                </div>
              ))}
            </div>
          </SheetHeader>

          <Tabs
            value={tab}
            onValueChange={(value) => setTab(value as BarTab)}
            className="flex min-h-0 flex-1 flex-col gap-0"
          >
            <div className="px-6 pt-4 pb-2">
              <TabsList className="w-full rounded-full bg-surface p-1">
                <TabsTab value="favorites" className="rounded-full text-xs">
                  <span>{dict.bar.favoritesTab}</span>
                  {favorites.length > 0 && (
                    <span className="font-mono text-[10.5px] text-note num">{favorites.length}</span>
                  )}
                </TabsTab>
                <TabsTab value="poured" className="rounded-full text-xs">
                  <span>{dict.bar.pouredTab}</span>
                  {poured.length > 0 && (
                    <span className="font-mono text-[10.5px] text-note num">{poured.length}</span>
                  )}
                </TabsTab>
                <TabsTab value="pantry" className="rounded-full text-xs">
                  <span>{dict.bar.pantryTab}</span>
                  {pantry.length > 0 && (
                    <span className="font-mono text-[10.5px] text-note num">{pantry.length}</span>
                  )}
                </TabsTab>
              </TabsList>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              <TabsPanel value="favorites">
                {favorites.length === 0 ? (
                  <div className="rounded-[20px] border border-ink/[0.075] bg-canvas px-6 py-12 text-center">
                    <Bookmark className="mx-auto size-5 text-note/55" strokeWidth={1.5} aria-hidden />
                    <p className="mx-auto mt-3.5 max-w-[26ch] text-small text-note">{dict.bar.emptyFavorites}</p>
                    <Button
                      variant="default"
                      size="default"
                      className="mt-5"
                      render={<Link href={localizePath("/gallery", locale)} onClick={() => setOpen(false)} />}
                    >
                      {dict.bar.browseMenu}
                    </Button>
                  </div>
                ) : (
                  <ul className="divide-y divide-ink/[0.07]">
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
                            <Link
                              href={localizePath(`/cocktail/${drink.slug}`, locale)}
                              onClick={() => setOpen(false)}
                              className="group flex min-w-0 flex-1 items-center gap-3.5"
                            >
                              <span
                                className="studio-plinth relative size-14 shrink-0 overflow-hidden rounded-[12px]"
                                style={
                                  {
                                    "--plinth-mood": drink.mood ? MOOD_COLORS[drink.mood] : MOOD_COLORS.reflect,
                                  } as CSSProperties
                                }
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
                                  <span className="truncate font-sans text-[0.9375rem] font-semibold text-ink group-hover:opacity-70">
                                    {primary}
                                  </span>
                                  {secondary && <span className="truncate text-xs text-note/80">{secondary}</span>}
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
                                    <span className="shrink-0 font-mono text-[10px] font-medium text-ink num">
                                      · {format(dict.bar.madeCount, { n: tastingLog[drink.slug].madeCount })}
                                    </span>
                                  )}
                                </span>
                                {tastingLog[drink.slug]?.note && (
                                  <span className="mt-1 block truncate text-xs text-note/85">
                                    “{tastingLog[drink.slug].note}”
                                  </span>
                                )}
                              </span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                removeFavorite(drink.slug);
                                toastManager.add({
                                  title: locale === "cn" ? `已移出收藏：${primary}` : `Removed ${primary}`,
                                  type: "info",
                                });
                              }}
                              aria-label={dict.bar.removeSaved}
                              className="grid size-8 shrink-0 place-items-center rounded-full text-note transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-surface hover:text-destructive active:scale-90"
                            >
                              <Trash2 className="size-3.5" strokeWidth={1.75} />
                            </button>
                          </motion.li>
                        );
                      })}
                    </AnimatePresence>
                  </ul>
                )}
              </TabsPanel>

              <TabsPanel value="poured">
                {poured.length === 0 ? (
                  <div className="rounded-[20px] border border-ink/[0.075] bg-canvas px-6 py-10 text-center">
                    <p className="mx-auto max-w-[26ch] text-small text-note">{dict.bar.emptyPoured}</p>
                    <Button
                      size="default"
                      className="mt-5"
                      render={<Link href={localizePath("/questions", locale)} onClick={() => setOpen(false)} />}
                    >
                      <span>{dict.bar.shakeOne}</span>
                      <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
                    </Button>
                  </div>
                ) : (
                  <ul className="divide-y divide-ink/[0.07]">
                    {poured.map((drink) => (
                      <li key={drink.id} className="py-3.5">
                        <Link
                          href={localizePath(`/drink/${drink.id}`, locale)}
                          onClick={() => setOpen(false)}
                          className="group flex items-center justify-between gap-3 rounded-xl px-1 py-0.5"
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <span
                              aria-hidden
                              className="size-2 shrink-0 rounded-full"
                              style={{ backgroundColor: drink.mood ? MOOD_DOTS[drink.mood] : MOOD_DOTS.reflect }}
                            />
                            <span className="truncate font-sans text-[0.9375rem] font-semibold text-ink group-hover:opacity-70">
                              {drink.name?.[locale] ?? drink.id}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2 text-xs text-note num">
                            {(tastingLog[drink.id]?.madeCount ?? 0) > 0 && (
                              <span className="font-mono text-[10px] text-ink">
                                {format(dict.bar.madeCount, { n: tastingLog[drink.id].madeCount })}
                              </span>
                            )}
                            <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-6 rounded-[18px] bg-surface p-5">
                  <BackupPanel labels={dict.backup} />
                </div>
              </TabsPanel>

              <TabsPanel value="pantry">
                <p className="text-small leading-relaxed text-note">{dict.bar.pantryHint}</p>
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  {STOCKABLE_SPIRITS.map((spirit) => {
                    const owned = pantry.includes(spirit);
                    return (
                      <button
                        key={spirit}
                        type="button"
                        aria-pressed={owned}
                        onClick={() => togglePantrySpirit(spirit)}
                        className={`group relative flex flex-col items-center rounded-[14px] border-[1.5px] p-3 transition-[background-color,border-color,box-shadow,scale] duration-[var(--dur-feedback)] active:scale-[0.97] ${
                          owned
                            ? "border-ink bg-white shadow-sm"
                            : "border-transparent bg-surface/90 hover:bg-surface"
                        }`}
                      >
                        <span className="relative block aspect-[3/4] w-12">
                          <Image
                            src={`/questions/spirit-${spirit}.webp`}
                            alt=""
                            fill
                            sizes="48px"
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
                              className="absolute top-2 right-2 grid size-4.5 place-items-center rounded-full bg-ink text-white"
                            >
                              <Check className="size-2.5" strokeWidth={2.5} />
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink/[0.07] pt-5">
                  {pantry.length > 0 ? (
                    <>
                      <button type="button" onClick={clearPantry} className="link text-xs font-medium">
                        {dict.bar.pantryClear}
                      </button>
                      <Button
                        size="default"
                        render={<Link href={`${localizePath("/gallery", locale)}?mybar=1`} onClick={() => setOpen(false)} />}
                      >
                        <span>{dict.bar.pantryExplore}</span>
                        <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="secondary"
                      size="default"
                      className="w-full"
                      render={<Link href={localizePath("/gallery", locale)} onClick={() => setOpen(false)} />}
                    >
                      {dict.bar.browseMenu}
                    </Button>
                  )}
                </div>
              </TabsPanel>
            </div>
          </Tabs>
        </SheetPopup>
      </Sheet>
    </>
  );
}
