"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Star, Trash2 } from "lucide-react";
import { BackupPanel } from "@/components/BackupPanel";
import { CopyButton } from "@/components/CopyButton";
import { DrinkRow } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTitle, SheetPopup } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { toastManager } from "@/components/ui/toast";
import {
  OPEN_BAR_EVENT,
  insertFavorite,
  setPantrySpirits,
  toggleFavorite,
  togglePantrySpirit,
  useFavorites,
  usePantry,
  useTastingLog,
  type BarTab,
  type FavoriteDrink,
  type TastingEntry,
} from "@/lib/bar-store";
import type { SavedDrink } from "@/lib/backup";
import { fetchCatalog } from "@/lib/catalog-client";
import { callApi, removeSavedDrink } from "@/lib/client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { computePantryInsight } from "@/lib/domain/similarity";
import { STOCKABLE_SPIRITS, type StockableSpirit } from "@/lib/domain/vocabulary";
import { drinkLine } from "@/lib/drink-line";
import { keepFocusIn } from "@/lib/focus";
import { localizePath, type Locale } from "@/lib/i18n";
import { settlePour, tellOnce, usePours, type FailedPour } from "@/lib/live-pour";
import { askCanMake } from "@/lib/menu-href";
import type { DrinkSummary } from "@/lib/summaries";

type Labels = Pick<Dictionary, "bar" | "vocab" | "backup" | "nav" | "home">;
const PANEL = "min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-rule px-6 pt-4 pb-10";
const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;

/** A drink saved while reading one language keeps both its names; show the one being read now. */
function nameIn(drink: FavoriteDrink, locale: Locale): string {
  return drink.altName && HAS_CJK.test(drink.name) !== (locale === "cn") && HAS_CJK.test(drink.altName) === (locale === "cn") ? drink.altName : drink.name;
}

/** The row being taken away holds the focus: hand it to the next one, or to the tab when it was the last. */
function passFocusOn(row: Element | null) {
  const next = row?.nextElementSibling ?? row?.previousElementSibling;
  const heir = next ? next.querySelector<HTMLElement>("button") : row?.closest("[role=dialog]")?.querySelector<HTMLElement>("[role=tab][aria-selected=true]");
  heir?.focus();
}

/** Everything this browser keeps: saved drinks, poured drinks and the shelf at home. */
export function MyBar({ locale, dict, catalog }: { locale: Locale; dict: Labels; catalog: DrinkSummary[] }) {
  const t = dict.bar;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<BarTab>("favorites");
  const favorites = useFavorites();
  const { poured, failed } = usePours();
  const router = useRouter();
  const pantry = usePantry();
  const close = () => setOpen(false);

  useEffect(() => {
    const show = (event: Event) => {
      const wanted = (event as CustomEvent<BarTab | undefined>).detail;
      if (wanted) setTab(wanted);
      setOpen(true);
    };
    window.addEventListener(OPEN_BAR_EVENT, show);
    return () => window.removeEventListener(OPEN_BAR_EVENT, show);
  }, []);

  useEffect(() => {
    for (const { id, partial } of failed) {
      const href = localizePath(`/drink/${id}`, locale);
      // Its own page says so itself.
      if (!tellOnce(id) || window.location.pathname === href) continue;
      const toast = toastManager.add({
        title: partial.name ? format(t.pourFailed, { name: partial.name }) : t.pourFailedUnnamed,
        type: "error",
        timeout: 15_000,
        actionProps: {
          children: t.pourFailedOpen,
          onClick: () => {
            toastManager.close(toast);
            router.push(href);
          },
        },
      });
    }
  }, [failed, locale, router, t]);

  const tabs: [BarTab, string, number][] = [
    ["favorites", t.favoritesTab, favorites.length],
    ["poured", t.pouredTab, poured.length + failed.length],
    ["pantry", t.pantryTab, pantry.length],
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <SheetPopup closeLabel={t.close}>
        <div className="px-6 pt-6">
          <DialogTitle>{t.title}</DialogTitle>
          <p className="mt-1 text-note">{t.note}</p>
        </div>
        <Tabs value={tab} onValueChange={(value) => setTab(value as BarTab)} className="flex min-h-0 flex-1 flex-col">
          <TabsList className="px-6 pt-4 pb-3" aria-label={t.title}>
            {tabs.map(([value, label, count]) => (
              <TabsTab key={value} value={value}>
                {label}
                {count > 0 && <span className="num font-sans text-sm font-normal">{count}</span>}
              </TabsTab>
            ))}
          </TabsList>
          {/* Each scrolls by itself and stays where it was left. */}
          <TabsPanel keepMounted value="favorites" className={PANEL}><Favorites favorites={favorites} locale={locale} dict={dict} close={close} /></TabsPanel>
          <TabsPanel keepMounted value="poured" className={PANEL}><Poured poured={poured} failed={failed} locale={locale} dict={dict} close={close} /></TabsPanel>
          <TabsPanel keepMounted value="pantry" className={PANEL}><Shelf catalog={catalog} locale={locale} dict={dict} close={close} /></TabsPanel>
        </Tabs>
      </SheetPopup>
    </Dialog>
  );
}

/** What the guest logged about a drink, in one line. */
export function Logged({ entry, t }: { entry: TastingEntry | undefined; t: Dictionary["bar"] }) {
  if (!entry) return null;
  return (
    <>
      {(entry.rating || entry.madeCount > 0) && (
        <span className="num flex items-center gap-3 text-sm">
          {entry.rating && (
            <span className="inline-flex items-center gap-1" aria-label={format(t.ratingOf, { n: entry.rating })}>
              <Star className="size-4 fill-current" aria-hidden />
              {entry.rating}
            </span>
          )}
          {entry.madeCount > 0 && format(t.madeCount, { n: entry.madeCount })}
        </span>
      )}
      {entry.note && <span className="block text-sm wrap-anywhere text-note">{entry.note}</span>}
    </>
  );
}

function Favorites({ favorites, locale, dict, close }: { favorites: FavoriteDrink[]; locale: Locale; dict: Labels; close: () => void }) {
  const t = dict.bar;
  const log = useTastingLog();
  // What is taken away stays in its row until My Bar is closed, with the way back where the bin was.
  const [taken, setTaken] = useState<{ drink: FavoriteDrink; row: number }[]>([]);
  // What is saved is not gone, whoever put it back: the undo here, a backup, another tab.
  const gone = taken.filter((item) => !favorites.some((drink) => drink.slug === item.drink.slug));
  const rows = [...favorites];
  for (const { drink, row } of [...gone].sort((a, b) => a.row - b.row)) rows.splice(row, 0, drink);

  async function copyShoppingList() {
    const page = await fetchCatalog({ lang: locale, slugs: favorites.map((drink) => drink.slug).join(",") });
    if (!page?.drinks.length) throw new Error("no drinks");
    const uses = new Map<string, { name: string; drinks: string[] }>();
    for (const drink of page.drinks) {
      for (const item of drink.ingredients) {
        const key = item.name.trim().toLowerCase();
        const entry = uses.get(key) ?? { name: item.name.trim(), drinks: [] };
        entry.drinks.push(`${drink.name}${item.amount ? ` (${item.amount})` : ""}`);
        uses.set(key, entry);
      }
    }
    const lines = [...uses.values()].map((entry) => `• ${entry.name}: ${entry.drinks.join(", ")}`);
    await navigator.clipboard.writeText([format(t.shoppingListTitle, { n: page.drinks.length }), ...lines].join("\n"));
  }

  if (rows.length === 0) {
    return (
      <Empty text={t.emptyFavorites}>
        <Button size="sm" render={<Link href={localizePath("/gallery", locale)} onClick={close} />}>{t.browseMenu}</Button>
      </Empty>
    );
  }
  return (
    <>
      <ul>
        {rows.map((drink, row) => {
          const name = nameIn(drink, locale);
          const away = gone.some((item) => item.drink === drink);
          return (
            <DrinkRow
              key={drink.slug}
              href={localizePath(`/cocktail/${drink.slug}`, locale)}
              name={name}
              image={drink.imageUrl}
              mood={drink.mood}
              onClick={close}
              gone={away}
              action={
                <Button
                  size={away ? "sm" : "icon"}
                  variant="ghost"
                  className="min-w-11 px-2.5"
                  aria-label={format(away ? t.putBack : t.removeSaved, { name })}
                  onClick={() => {
                    if (away) insertFavorite(drink, row - gone.filter((item) => item.row < row).length);
                    else {
                      toggleFavorite(drink);
                      setTaken([...gone, { drink, row }]);
                    }
                  }}
                >
                  {away ? t.undo : <Trash2 aria-hidden />}
                </Button>
              }
            >
              <span className="block text-sm text-note">{away ? t.removedSaved : drinkLine(drink, dict, locale)}</span>
              <Logged entry={log[drink.slug]} t={t} />
            </DrinkRow>
          );
        })}
      </ul>
      {favorites.length > 0 && <CopyButton className="mt-5" label={t.copyShoppingList} copied={t.shoppingListCopied} failed={t.shoppingListFailed} copy={copyShoppingList} />}
    </>
  );
}

function Poured({ poured, failed, locale, dict, close }: { poured: SavedDrink[]; locale: Locale; dict: Labels; failed: FailedPour[]; close: () => void }) {
  const t = dict.bar;
  const log = useTastingLog();
  const [asking, setAsking] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function remove(drink: (typeof poured)[number], name: string, row: Element | null) {
    setDeleting(true);
    const result = await callApi<unknown>(`/api/drinks/${drink.id}`, { editToken: drink.editToken }, "DELETE");
    setDeleting(false);
    // The browser's key goes only once the server has let go of the drink, or never had it.
    if (result.ok || result.code === "NOT_FOUND") {
      // Whoever has moved on to another row stays there.
      if (row?.contains(document.activeElement)) passFocusOn(row);
      removeSavedDrink(drink.id);
      setAsking((now) => (now === drink.id ? null : now));
      toastManager.add({ title: format(t.deleted, { name }), type: "info" });
    } else {
      toastManager.add({ title: t.deleteFailed, type: "error" });
    }
  }

  return (
    <>
      {failed.length > 0 && (
        <ul>
          {failed.map(({ id, partial, order }) => {
            const name = partial.name ?? t.pourFailedName;
            return (
              <DrinkRow
                key={id}
                href={localizePath(`/drink/${id}`, locale)}
                name={name}
                mood={order.mood}
                onClick={close}
                action={
                  <Button size="icon" variant="ghost" aria-label={format(t.deletePoured, { name })} onClick={(event) => {
                    passFocusOn(event.currentTarget.closest("li"));
                    settlePour(id);
                  }}>
                    <Trash2 aria-hidden />
                  </Button>
                }
              >
                <span className="block text-sm text-note">{t.pourFailedRow}</span>
              </DrinkRow>
            );
          })}
        </ul>
      )}
      {poured.length === 0 && failed.length > 0 ? null : poured.length === 0 ? (
        <Empty text={t.emptyPoured}>
          <Button size="sm" render={<Link href={localizePath("/questions", locale)} onClick={close} />}>{dict.nav.shake}</Button>
        </Empty>
      ) : (
        <ul>
          {poured.map((drink) => {
            const name = drink.name?.[locale] || dict.home.pending;
            return (
              <DrinkRow
                key={drink.id}
                href={localizePath(`/drink/${drink.id}`, locale)}
                name={name}
                mood={drink.mood ?? null}
                onClick={close}
                action={
                  <Button size="icon" variant="ghost" aria-expanded={asking === drink.id} aria-label={format(t.deletePoured, { name })} onClick={() => setAsking(asking === drink.id ? null : drink.id)}>
                    <Trash2 aria-hidden />
                  </Button>
                }
                below={
                  asking === drink.id && (
                    <div className="print-in pb-3">
                      <p role="alert">{format(t.deleteConfirm, { name })}</p>
                      <div className="mt-3 flex gap-2.5">
                        <Button size="sm" variant="quiet" disabled={deleting} onClick={() => setAsking(null)}>{t.deleteKeep}</Button>
                        <Button size="sm" variant="destructive" loading={deleting} onClick={(event) => void remove(drink, name, event.currentTarget.closest("li"))}>{t.deleteDo}</Button>
                      </div>
                    </div>
                  )
                }
              >
                <Logged entry={log[drink.id]} t={t} />
              </DrinkRow>
            );
          })}
        </ul>
      )}
      <div className="mt-9">
        <BackupPanel labels={dict.backup} />
      </div>
    </>
  );
}

function Shelf({ catalog, locale, dict, close }: { catalog: DrinkSummary[]; locale: Locale; dict: Labels; close: () => void }) {
  const t = dict.bar;
  const pantry = usePantry();
  const [cleared, setCleared] = useState<readonly StockableSpirit[]>([]);
  const next = useMemo(() => computePantryInsight(catalog, pantry).recommendations[0], [catalog, pantry]);
  const named = (spirit: (typeof STOCKABLE_SPIRITS)[number]) => (locale === "en" ? dict.vocab.spirits[spirit].toLowerCase() : dict.vocab.spirits[spirit]);
  return (
    <>
      <p className="text-note">{t.pantryHint}</p>
      <div role="group" aria-label={t.pantryTab} className="mt-4 flex flex-wrap gap-2">
        {STOCKABLE_SPIRITS.map((spirit) => (
          <label key={spirit} className="choice">
            <input type="checkbox" checked={pantry.includes(spirit)} onChange={() => togglePantrySpirit(spirit)} />
            <span>{dict.vocab.spirits[spirit]}</span>
          </label>
        ))}
      </div>
      {next && (
        <p className="mt-4 flex flex-wrap items-center gap-x-4">
          <span>{format(t.nextBottle, { spirit: named(next.spirit), n: next.unlocks })}</span>
          <Button
            variant="link"
            size="inline"
            onClick={(event) => {
              togglePantrySpirit(next.spirit);
              keepFocusIn(event.currentTarget.closest("[role=tabpanel]"));
            }}
          >
            {t.nextBottleAdd}
          </Button>
        </p>
      )}
      {(pantry.length > 0 || cleared.length > 0) && (
        <div className="mt-6 flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2">
          {pantry.length > 0 ? (
            <Button size="sm" render={<Link href={`${localizePath("/gallery", locale)}?mybar=1`} onClick={() => { askCanMake(); close(); }} />}>{t.pantryExplore}</Button>
          ) : (
            <p>{t.pantryCleared}</p>
          )}
          {/* One button both ways, so the focus stays on it. */}
          <Button key="clear" variant="link" size="inline" onClick={() => {
            if (setPantrySpirits(pantry.length > 0 ? [] : cleared)) setCleared(pantry);
          }}>{pantry.length > 0 ? t.pantryClear : t.undo}</Button>
        </div>
      )}
    </>
  );
}

export function Empty({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="py-4">
      <p className="mb-5 max-w-[26em] text-lg">{text}</p>
      {children}
    </div>
  );
}
