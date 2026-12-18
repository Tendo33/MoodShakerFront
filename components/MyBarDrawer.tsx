"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import * as motion from "motion/react-client";
import { AnimatePresence, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { ArrowRight, Bookmark, Check, Copy, Loader2, Plus, Sparkles, Star, Trash2, Wine } from "lucide-react";
import { Button } from "@/components/action-button";
import { BackupPanel } from "@/components/BackupPanel";
import type { SearchDrink } from "@/components/HeaderSearchPill";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetHeader, SheetPopup, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { toastManager } from "@/components/ui/toast";
import {
  clearPantry,
  OPEN_BAR_EVENT,
  openMyBarDrawer,
  removeFavorite,
  togglePantrySpirit,
  useFavorites,
  usePantry,
  useTastingLog,
  type BarTab,
} from "@/lib/bar-store";
import { callApi, removeSavedDrink, useSavedDrinks } from "@/lib/client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { computePantryInsight } from "@/lib/domain/similarity";
import { STOCKABLE_SPIRITS, type StockableSpirit } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS, MOOD_DOTS } from "@/lib/moods";
import { DUR, EASE_IN, NUDGE, SPRING_SETTLE, iconSwap } from "@/lib/motion";
import type { DrinkSummary } from "@/lib/summaries";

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
 * Lightweight header trigger button — dispatches `OPEN_BAR_EVENT` to the single
 * `<MyBarDrawer>` sheet portal mounted once in `SiteHeader`.
 */
export function MyBarButton({ label }: { label: string }) {
  const favorites = useFavorites();
  const poured = useSavedDrinks() ?? [];
  const totalBadge = favorites.length + poured.length;

  return (
    <button
      type="button"
      onClick={() => openMyBarDrawer(favorites.length === 0 && poured.length > 0 ? "poured" : undefined)}
      aria-label={totalBadge > 0 ? `${label} (${totalBadge})` : label}
      className="nav-link min-h-8 gap-1.5 px-2 text-[0.8125rem] sm:px-2.5 sm:text-sm"
    >
      <Wine className="size-3.5 shrink-0 sm:hidden" strokeWidth={1.75} aria-hidden />
      <span className="max-sm:hidden">{label}</span>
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
  );
}

/**
 * Single-portal COSMOS BAR My Bar Sheet powered by coss ui (@base-ui/react) Sheet + Tabs + NumberFlow.
 * Features:
 * - Saved drinks with ratings, notes, and one-click consolidated shopping list export
 * - Private browser cellar with server-backed delete + v2 full-bar backup panel
 * - Visual 7-bottle Home Pantry with "Next Bottle to Stock" catalog unlock intelligence
 */
export function MyBarDrawer({
  locale,
  dict,
  catalogDrinks = [],
}: {
  locale: Locale;
  dict: Pick<Dictionary, "bar" | "vocab" | "backup">;
  catalogDrinks?: Pick<SearchDrink, "slug" | "baseSpirit" | "mood" | "ingredients">[];
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<BarTab>("favorites");
  const [copyingList, setCopyingList] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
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

  const madeTotal = Object.values(tastingLog).reduce((sum, entry) => sum + (entry.madeCount ?? 0), 0);

  const pantryInsight = useMemo(
    () => (catalogDrinks.length > 0 ? computePantryInsight(catalogDrinks, pantry) : null),
    [catalogDrinks, pantry],
  );
  const topBottle = pantryInsight?.recommendations[0] ?? null;

  async function copyShoppingList() {
    if (copyingList || favorites.length === 0) return;
    setCopyingList(true);
    try {
      const slugs = favorites.map((d) => d.slug).join(",");
      const res = await fetch(`/api/catalog?lang=${locale}&slugs=${encodeURIComponent(slugs)}`);
      const payload = (await res.json().catch(() => null)) as
        | { ok: true; data: { drinks: DrinkSummary[] } }
        | null;
      const drinks = payload?.ok ? payload.data.drinks : [];
      if (drinks.length === 0) return;

      const byIngredient = new Map<string, { label: string; uses: string[] }>();
      for (const drink of drinks) {
        for (const item of drink.ingredients) {
          const display = item.name.trim();
          if (!display) continue;
          const normKey = display.toLowerCase();
          const bucket = byIngredient.get(normKey) ?? { label: display, uses: [] };
          bucket.uses.push(`${drink.name}${item.amount ? ` (${item.amount})` : ""}`);
          byIngredient.set(normKey, bucket);
        }
      }

      const header =
        locale === "cn"
          ? `MoodShaker 备料清单（${drinks.length} 款收藏）`
          : `MoodShaker Shopping List (${drinks.length} saved drinks)`;
      const lines = Array.from(byIngredient.values()).map(
        ({ label: ingName, uses }) => `• ${ingName} — ${uses.join(", ")}`,
      );
      await navigator.clipboard.writeText(`${header}\n${lines.join("\n")}`);
      toastManager.add({
        title: format(dict.bar.shoppingListCopied, { n: drinks.length }),
        type: "success",
      });
    } catch {
      toastManager.add({
        title: locale === "cn" ? "复制失败，请检查剪贴板或网络权限" : "Could not copy shopping list",
        type: "error",
      });
    } finally {
      setCopyingList(false);
    }
  }

  async function deletePouredDrink(drink: (typeof poured)[number]) {
    if (deletingId) return;
    setDeletingId(drink.id);
    const name = drink.name?.[locale] || dict.bar.pouredPending;
    const result = await callApi<{ id: string; deleted: boolean }>(
      `/api/drinks/${drink.id}`,
      { editToken: drink.editToken },
      "DELETE",
    );
    setDeletingId(null);
    // Only discard the browser's key once the server confirms deletion or the row is already gone.
    if (result.ok || result.code === "NOT_FOUND") {
      removeSavedDrink(drink.id);
      setConfirmDeleteId(null);
      toastManager.add({
        title: format(dict.bar.deletePouredDeleted, { name }),
        type: "info",
      });
    } else {
      toastManager.add({
        title: locale === "cn" ? "删除失败，你的私人配方仍保留在本地" : "Delete failed; kept locally",
        type: "error",
      });
    }
  }

  function handleStockRecommendation(spirit: StockableSpirit) {
    togglePantrySpirit(spirit);
    toastManager.add({
      title: format(dict.bar.pantryMarkedToast, { spirit: dict.vocab.spirits[spirit] }),
      type: "success",
    });
  }

  return (
    <Sheet open={open} onOpenChange={(next) => { setOpen(next); if (!next) setConfirmDeleteId(null); }}>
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
                <>
                  <div className="mb-3 flex justify-end">
                    <button
                      type="button"
                      disabled={copyingList}
                      onClick={() => void copyShoppingList()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-desk disabled:opacity-50"
                    >
                      {copyingList ? (
                        <Loader2 className="size-3 animate-spin text-note" strokeWidth={1.75} aria-hidden />
                      ) : (
                        <Copy className="size-3 text-note" strokeWidth={1.75} aria-hidden />
                      )}
                      <span>{dict.bar.copyShoppingList}</span>
                    </button>
                  </div>
                  <ul className="divide-y divide-ink/[0.07]">
                    <AnimatePresence initial={false}>
                      {favorites.map((drink) => {
                        const { primary, secondary } = displayNames(drink.name, drink.altName, locale);
                        const logEntry = tastingLog[drink.slug];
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
                                  {logEntry?.rating && (
                                    <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] font-medium text-ink num">
                                      <Star className="size-2.5 fill-ink text-ink" aria-hidden />
                                      {logEntry.rating}
                                    </span>
                                  )}
                                  {(logEntry?.madeCount ?? 0) > 0 && (
                                    <span className="shrink-0 font-mono text-[10px] font-medium text-ink num">
                                      · {format(dict.bar.madeCount, { n: logEntry!.madeCount })}
                                    </span>
                                  )}
                                </span>
                                {logEntry?.note && (
                                  <span className="mt-1 block truncate text-xs text-note/85">
                                    “{logEntry.note}”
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
                </>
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
                  {poured.map((drink) => {
                    const name = drink.name?.[locale] || dict.bar.pouredPending;
                    const logEntry = tastingLog[drink.id];
                    const confirming = confirmDeleteId === drink.id;
                    const busy = deletingId === drink.id;
                    return (
                      <li key={drink.id} className="py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            href={localizePath(`/drink/${drink.id}`, locale)}
                            onClick={() => setOpen(false)}
                            className="group flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl px-1 py-0.5"
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <span
                                aria-hidden
                                className="size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: drink.mood ? MOOD_DOTS[drink.mood] : MOOD_DOTS.reflect }}
                              />
                              <span className="truncate font-sans text-[0.9375rem] font-semibold text-ink group-hover:opacity-70">
                                {name}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2 text-xs text-note num">
                              {logEntry?.rating && (
                                <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-ink">
                                  <Star className="size-2.5 fill-ink text-ink" aria-hidden />
                                  {logEntry.rating}
                                </span>
                              )}
                              {(logEntry?.madeCount ?? 0) > 0 && (
                                <span className="font-mono text-[10px] text-ink">
                                  {format(dict.bar.madeCount, { n: logEntry!.madeCount })}
                                </span>
                              )}
                              <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
                            </span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(confirming ? null : drink.id)}
                            aria-label={dict.bar.deletePoured}
                            className="grid size-8 shrink-0 place-items-center rounded-full text-note transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-surface hover:text-destructive active:scale-90"
                          >
                            <Trash2 className="size-3.5" strokeWidth={1.75} />
                          </button>
                        </div>

                        {confirming && (
                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-destructive/20 bg-destructive/[0.04] px-3 py-2 text-xs">
                            <span className="text-ink/85">{format(dict.bar.deletePouredConfirm, { name })}</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-full px-2.5 py-1 font-medium text-note hover:bg-white hover:text-ink"
                              >
                                {dict.bar.close}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void deletePouredDrink(drink)}
                                className="inline-flex items-center gap-1 rounded-full bg-destructive px-2.5 py-1 font-medium text-white hover:opacity-90 disabled:opacity-50"
                              >
                                {busy && <Loader2 className="size-3 animate-spin" aria-hidden />}
                                <span>{locale === "cn" ? "删除" : "Delete"}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-6 rounded-[18px] bg-surface p-5">
                <BackupPanel labels={dict.backup} />
              </div>
            </TabsPanel>

            <TabsPanel value="pantry">
              <p className="text-small leading-relaxed text-note">{dict.bar.pantryHint}</p>

              {topBottle && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-[16px] border border-ink/[0.08] bg-canvas p-3.5">
                  <div className="min-w-0">
                    <p className="eyebrow-mono flex items-center gap-1.5 text-note/80">
                      <Sparkles className="size-3 text-ink/70" strokeWidth={1.75} aria-hidden />
                      <span>{dict.bar.nextBottleEyebrow}</span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed font-medium text-ink">
                      {format(dict.bar.nextBottleText, {
                        spirit: dict.vocab.spirits[topBottle.spirit],
                        n: topBottle.unlocks,
                      })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStockRecommendation(topBottle.spirit)}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-ink px-3 text-xs font-medium text-white transition-[opacity,scale] duration-[var(--dur-feedback)] hover:opacity-90 active:scale-[0.97]"
                  >
                    <Plus className="size-3" strokeWidth={2.2} aria-hidden />
                    <span>{dict.bar.nextBottleAdd}</span>
                  </button>
                </div>
              )}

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
  );
}
