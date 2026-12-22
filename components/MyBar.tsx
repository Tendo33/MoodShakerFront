"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Copy, Star, Trash2 } from "lucide-react";
import { BackupPanel } from "@/components/BackupPanel";
import { SmallGlass } from "@/components/SmallGlass";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTitle, SheetPopup } from "@/components/ui/dialog";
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
  type FavoriteDrink,
  type TastingEntry,
} from "@/lib/bar-store";
import { fetchCatalog } from "@/lib/catalog-client";
import { callApi, removeSavedDrink, useSavedDrinks } from "@/lib/client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { computePantryInsight } from "@/lib/domain/similarity";
import { STOCKABLE_SPIRITS } from "@/lib/domain/vocabulary";
import { drinkLine } from "@/lib/drink-line";
import { localizePath, type Locale } from "@/lib/i18n";
import { DEFAULT_MOOD } from "@/lib/moods";
import type { DrinkSummary } from "@/lib/summaries";

type Labels = Pick<Dictionary, "bar" | "vocab" | "backup" | "nav" | "home">;
const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;

/** A drink saved while reading one language keeps both its names; show the one being read now. */
function nameIn(drink: FavoriteDrink, locale: Locale): string {
  return drink.altName && HAS_CJK.test(drink.name) !== (locale === "cn") && HAS_CJK.test(drink.altName) === (locale === "cn") ? drink.altName : drink.name;
}

/** Everything this browser keeps: saved drinks, poured drinks and the shelf at home. */
export function MyBar({ locale, dict, catalog }: { locale: Locale; dict: Labels; catalog: DrinkSummary[] }) {
  const t = dict.bar;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<BarTab>("favorites");
  const favorites = useFavorites();
  const poured = useSavedDrinks() ?? [];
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

  const tabs: [BarTab, string, number][] = [
    ["favorites", t.favoritesTab, favorites.length],
    ["poured", t.pouredTab, poured.length],
    ["pantry", t.pantryTab, pantry.length],
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <SheetPopup closeLabel={t.close}>
        <div className="px-6 pt-5">
          <DialogTitle>{t.title}</DialogTitle>
          <p className="mt-1 text-note">{t.note}</p>
        </div>
        <Tabs value={tab} onValueChange={(value) => setTab(value as BarTab)} className="flex min-h-0 flex-1 flex-col">
          <TabsList className="px-2.5 pt-4 pb-3" aria-label={t.title}>
            {tabs.map(([value, label, count]) => (
              <TabsTab key={value} value={value}>
                {label}
                {count > 0 && <span className="num font-sans text-[15px] font-normal">{count}</span>}
              </TabsTab>
            ))}
          </TabsList>
          <div className="min-h-0 flex-1 overflow-y-auto border-t border-rule px-6 pt-4 pb-10">
            <TabsPanel value="favorites"><Favorites favorites={favorites} locale={locale} dict={dict} close={close} /></TabsPanel>
            <TabsPanel value="poured"><Poured poured={poured} locale={locale} dict={dict} close={close} /></TabsPanel>
            <TabsPanel value="pantry"><Shelf catalog={catalog} locale={locale} dict={dict} close={close} /></TabsPanel>
          </div>
        </Tabs>
      </SheetPopup>
    </Dialog>
  );
}

/** What the guest logged about a drink, in one line. */
function Logged({ entry, t }: { entry: TastingEntry | undefined; t: Dictionary["bar"] }) {
  if (!entry) return null;
  return (
    <>
      {(entry.rating || entry.madeCount > 0) && (
        <span className="num flex items-center gap-3 text-[15px]">
          {entry.rating && (
            <span className="inline-flex items-center gap-1" aria-label={format(t.ratingOf, { n: entry.rating })}>
              <Star className="size-4 fill-current" aria-hidden />
              {entry.rating}
            </span>
          )}
          {entry.madeCount > 0 && format(t.madeCount, { n: entry.madeCount })}
        </span>
      )}
      {entry.note && <span className="block text-[15px] text-note">{entry.note}</span>}
    </>
  );
}

function Favorites({ favorites, locale, dict, close }: { favorites: FavoriteDrink[]; locale: Locale; dict: Labels; close: () => void }) {
  const t = dict.bar;
  const log = useTastingLog();
  const [copying, setCopying] = useState(false);

  async function copyShoppingList() {
    setCopying(true);
    try {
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
      toastManager.add({ title: format(t.shoppingListCopied, { n: page.drinks.length }), type: "success" });
    } catch {
      toastManager.add({ title: t.shoppingListFailed, type: "error" });
    }
    setCopying(false);
  }

  if (favorites.length === 0) {
    return (
      <Empty text={t.emptyFavorites}>
        <Button size="sm" render={<Link href={localizePath("/gallery", locale)} onClick={close} />}>{t.browseMenu}</Button>
      </Empty>
    );
  }
  return (
    <>
      <ul>
        {favorites.map((drink) => {
          const name = nameIn(drink, locale);
          return (
            <li key={drink.slug} className="flex items-center gap-2 border-b border-rule py-3">
              <Link href={localizePath(`/cocktail/${drink.slug}`, locale)} onClick={close} className="flex min-w-0 flex-1 items-center gap-4">
                <SmallGlass src={drink.imageUrl} mood={drink.mood} />
                <span className="min-w-0">
                  <span className="display block text-[19px] leading-snug">{name}</span>
                  <span className="block text-[15px] text-note">{drinkLine(drink, dict, locale)}</span>
                  <Logged entry={log[drink.slug]} t={t} />
                </span>
              </Link>
              <Button
                size="icon"
                variant="ghost"
                aria-label={format(t.removeSaved, { name })}
                onClick={() => {
                  removeFavorite(drink.slug);
                  toastManager.add({ title: t.removedSaved, type: "info" });
                }}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          );
        })}
      </ul>
      <Button size="sm" variant="quiet" loading={copying} className="mt-5" onClick={() => void copyShoppingList()}>
        {!copying && <Copy aria-hidden />}
        {t.copyShoppingList}
      </Button>
    </>
  );
}

function Poured({ poured, locale, dict, close }: { poured: NonNullable<ReturnType<typeof useSavedDrinks>>; locale: Locale; dict: Labels; close: () => void }) {
  const t = dict.bar;
  const log = useTastingLog();
  const [asking, setAsking] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function remove(drink: (typeof poured)[number], name: string) {
    setDeleting(true);
    const result = await callApi<unknown>(`/api/drinks/${drink.id}`, { editToken: drink.editToken }, "DELETE");
    setDeleting(false);
    // The browser's key goes only once the server has let go of the drink, or never had it.
    if (result.ok || result.code === "NOT_FOUND") {
      removeSavedDrink(drink.id);
      setAsking(null);
      toastManager.add({ title: format(t.deleted, { name }), type: "info" });
    } else {
      toastManager.add({ title: t.deleteFailed, type: "error" });
    }
  }

  return (
    <>
      {poured.length === 0 ? (
        <Empty text={t.emptyPoured}>
          <Button size="sm" render={<Link href={localizePath("/questions", locale)} onClick={close} />}>{dict.nav.shake}</Button>
        </Empty>
      ) : (
        <ul>
          {poured.map((drink) => {
            const name = drink.name?.[locale] || dict.home.pending;
            return (
              <li key={drink.id} className="border-b border-rule py-1.5">
                <div className="flex items-center gap-2">
                  <Link href={localizePath(`/drink/${drink.id}`, locale)} onClick={close} className="flex min-w-0 flex-1 items-center gap-4 py-2">
                    <span aria-hidden data-mood={drink.mood ?? DEFAULT_MOOD} className="h-9 w-1.5 shrink-0 bg-field" />
                    <span className="min-w-0">
                      <span className="display block text-[19px] leading-snug">{name}</span>
                      <Logged entry={log[drink.id]} t={t} />
                    </span>
                  </Link>
                  <Button size="icon" variant="ghost" aria-expanded={asking === drink.id} aria-label={format(t.deletePoured, { name })} onClick={() => setAsking(asking === drink.id ? null : drink.id)}>
                    <Trash2 aria-hidden />
                  </Button>
                </div>
                {asking === drink.id && (
                  <div className="print-in pb-3">
                    <p role="alert">{format(t.deleteConfirm, { name })}</p>
                    <div className="mt-3 flex gap-2.5">
                      <Button size="sm" variant="quiet" disabled={deleting} onClick={() => setAsking(null)}>{t.deleteKeep}</Button>
                      <Button size="sm" variant="destructive" loading={deleting} onClick={() => void remove(drink, name)}>{t.deleteDo}</Button>
                    </div>
                  </div>
                )}
              </li>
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
            onClick={() => {
              togglePantrySpirit(next.spirit);
              toastManager.add({ title: format(t.pantryMarked, { spirit: dict.vocab.spirits[next.spirit] }), type: "success" });
            }}
          >
            {t.nextBottleAdd}
          </Button>
        </p>
      )}
      {pantry.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button size="sm" render={<Link href={`${localizePath("/gallery", locale)}?mybar=1`} onClick={close} />}>{t.pantryExplore}</Button>
          <Button variant="link" size="inline" onClick={clearPantry}>{t.pantryClear}</Button>
        </div>
      )}
    </>
  );
}

function Empty({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="py-4">
      <p className="mb-5 max-w-[26em] text-lg">{text}</p>
      {children}
    </div>
  );
}
