"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { use, useEffect, useMemo, useRef, useState } from "react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { MenuCount } from "@/components/MenuRoom";
import { Segment } from "@/components/Segment";
import { ShelfGlass } from "@/components/ShelfGlass";
import { SurpriseMe } from "@/components/SurpriseMe";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/field";
import { assessRecipePantry, canMakeWithPantry, openMyBarDrawer, usePantry } from "@/lib/bar-store";
import { fetchCatalog, matchesQuery, type CatalogPage } from "@/lib/catalog-client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { ALCOHOL_LEVELS } from "@/lib/domain/vocabulary";
import { drinkLine } from "@/lib/drink-line";
import { localizePath, type Locale } from "@/lib/i18n";
import { arrived, expect, menuHref, onCanMake, rememberMenu, sentByFilter } from "@/lib/menu-href";
import type { DrinkSummary } from "@/lib/summaries";
import { cn } from "@/lib/utils";

const SORTS = ["default", "light", "strong"] as const;
type Sort = (typeof SORTS)[number];
const PAGE_SIZE = "60";
/** The search the guest was in goes with its page of the menu; the next one takes the focus over. */
let handOver = false;

/**
 * The bar itself. The page arrives with its drinks from the server; searching,
 * sorting and "I can make" ask the whole menu, and fall back to what is on the
 * page when that fails.
 */
export function Menu({
  locale,
  page,
  filters,
  nextHref,
  dict,
}: {
  locale: Locale;
  page: CatalogPage;
  /** The filters in the address, as the catalogue takes them. */
  filters: Record<string, string>;
  /** The next page's address, for browsers and crawlers that follow links. */
  nextHref: string | null;
  dict: Pick<Dictionary, "gallery" | "options" | "vocab" | "bar" | "surprise">;
}) {
  const t = dict.gallery;
  const pantry = usePantry();
  const input = useRef<HTMLInputElement>(null);
  // The address keeps the search, the order and "I can make", so coming back from a drink finds them again.
  const address = useSearchParams();
  const [query, setQuery] = useState(address.get("q") ?? "");
  const [sort, setSort] = useState<Sort>(SORTS.find((value) => value === address.get("sort")) ?? "default");
  const [myBarOn, setMyBarOn] = useState(address.get("mybar") === "1");
  const [cameTo, setCameTo] = useState(address.toString());
  if (cameTo !== address.toString()) {
    setCameTo(address.toString());
    // Any other way here than the menu's own filters, Back included, says what it wants.
    if (!sentByFilter(address)) {
      setQuery(address.get("q") ?? "");
      setSort(SORTS.find((value) => value === address.get("sort")) ?? "default");
      setMyBarOn(address.get("mybar") === "1");
    }
  }
  useEffect(arrived, [address]);
  useEffect(
    () =>
      onCanMake(() => {
        if (address.toString() !== "mybar=1") return;
        setQuery("");
        setSort("default");
        setMyBarOn(true);
      }),
    [address],
  );
  const [asked, setAsked] = useState<{ key: string; page: CatalogPage | null } | null>(null);
  const [more, setMore] = useState<{ key: string; drinks: DrinkSummary[]; nextCursor: string | null } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const q = query.trim();
  const myBar = myBarOn && pantry.length > 0;

  const params = useMemo(
    () => ({
      lang: locale,
      ...filters,
      ...(q && { q }),
      ...(sort !== "default" && { sort }),
      ...(myBar && { spirits: pantry.join(",") }),
    }),
    [locale, filters, q, sort, myBar, pantry],
  );
  const key = new URLSearchParams(params).toString();
  const asServed = !q && sort === "default" && !myBar;

  useEffect(() => {
    if (asServed) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const found = await fetchCatalog({ ...params, limit: PAGE_SIZE }, controller.signal);
      if (!controller.signal.aborted) setAsked({ key, page: found });
    }, q ? 180 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [asServed, key, params, q]);

  const own = useMemo(() => ({ q, sort: sort === "default" ? "" : sort, mybar: myBarOn ? "1" : "" }), [q, sort, myBarOn]);
  const noted = useRef(q);
  useEffect(() => {
    // Whoever has moved on to something else stays there.
    if (handOver && document.activeElement === document.body) input.current?.focus({ preventScroll: true });
    handOver = false;
  }, []);
  useEffect(() => {
    // Browsers refuse a new address with every letter; anything else is noted before the guest can leave.
    const timer = window.setTimeout(() => {
      noted.current = q;
      rememberMenu(own);
    }, noted.current === q ? 0 : 200);
    return () => window.clearTimeout(timer);
  }, [q, own, address]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if ((event.target as HTMLElement).closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const answer = asked?.key === key ? asked : null;
  const loading = !asServed && !answer;
  const failed = !asServed && answer?.page === null;

  const { drinks, nextCursor, total } = useMemo((): CatalogPage => {
    let base = asServed ? page : answer?.page;
    if (!base) {
      // Until the whole menu answers, and if it never does: the same question put to this page.
      const rank = (drink: DrinkSummary) => ALCOHOL_LEVELS.indexOf(drink.alcoholLevel) * (sort === "strong" ? -1 : 1);
      const here = page.drinks.filter((drink) => (!q || matchesQuery(drink, q, dict)) && (!myBar || canMakeWithPantry(drink.baseSpirit, pantry)));
      if (sort !== "default") here.sort((a, b) => rank(a) - rank(b));
      base = { drinks: here, nextCursor: null, total: here.length };
    }
    const extra = more?.key === key ? more : null;
    let drinks = extra ? [...base.drinks, ...extra.drinks] : base.drinks;
    if (myBar && sort === "default") {
      // What needs nothing else comes first.
      const missing = (drink: DrinkSummary) =>
        assessRecipePantry(drink.baseSpirit, drink.ingredients.map((item) => item.name), pantry).status === "ready" ? 0 : 1;
      drinks = [...drinks].sort((a, b) => missing(a) - missing(b));
    }
    return { drinks, nextCursor: extra ? extra.nextCursor : base.nextCursor, total: base.total };
  }, [asServed, page, answer, more, key, q, sort, myBar, pantry, dict]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    const next = await fetchCatalog({ ...params, cursor: nextCursor, limit: PAGE_SIZE });
    setLoadingMore(false);
    if (!next) {
      // The address of the next page still works on its own.
      if (asServed && nextHref) window.location.assign(nextHref);
      return;
    }
    setMore((before) => ({
      key,
      drinks: [...(before?.key === key ? before.drinks : []), ...next.drinks],
      nextCursor: next.nextCursor,
    }));
  }

  const count = drinks.length < total ? format(t.shown, { n: drinks.length, total }) : total === 1 && locale === "en" ? "1 drink" : format(t.resultCount, { n: total });
  const tellCount = use(MenuCount);
  const told = loading || failed ? null : count;
  useEffect(() => tellCount(told), [tellCount, told]);
  /** Something besides the words searched for keeps drinks out. */
  const narrowed = myBar || Object.keys(filters).length > 0;
  const whole = menuHref(locale, { ...own, mybar: "" });

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-rule py-3">
        <SearchField
          ref={input}
          type="search"
          aria-label={t.searchLabel}
          placeholder={t.searchPlaceholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setQuery("");
          }}
          clear={t.clearSearch}
          onClear={() => {
            setQuery("");
            input.current?.focus();
          }}
          className="-ms-2.5 flex-1 basis-64 ps-2.5 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-ink"
        />
        <Button
          size="sm"
          variant={myBar ? "default" : "quiet"}
          aria-pressed={pantry.length > 0 ? myBar : undefined}
          onClick={() => (pantry.length > 0 ? setMyBarOn(!myBarOn) : openMyBarDrawer("pantry"))}
          className="max-w-full"
        >
          {pantry.length > 0 ? t.myBar : t.stockPantry}
        </Button>
        <Segment label={t.sortLabel} value={sort} onChange={setSort} options={SORTS.map((value) => ({ value, label: t.sorts[value] }))} />
      </div>

      <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-x-6">
        <p role="status" className="num text-note">{loading ? t.loading : failed ? t.searchFailed : count}</p>
        {drinks.length > 1 && <SurpriseMe locale={locale} drinks={drinks} dict={dict} />}
      </div>

      {drinks.length > 0 ? (
        <ul onClickCapture={() => rememberMenu(own)} className={cn("shelf mt-2 transition-opacity duration-(--dur-feedback)", loading && "opacity-60")} aria-busy={loading}>
          {drinks.map((drink, index) => (
            <ShelfGlass
              key={drink.slug}
              href={localizePath(`/cocktail/${drink.slug}`, locale)}
              name={drink.name}
              line={drinkLine(drink, dict, locale)}
              glass={drink.servingGlass}
              imageUrl={drink.imageUrl}
              mood={drink.mood}
              priority={index < 4}
              corner={<FavoriteButton compact t={dict.bar} drink={{ slug: drink.slug, name: drink.name, altName: drink.altName, mood: drink.mood, baseSpirit: drink.baseSpirit, alcoholLevel: drink.alcoholLevel, imageUrl: drink.thumbnailUrl }} />}
            />
          ))}
        </ul>
      ) : (
        !loading && (
          <div className="py-16">
            <p className="display max-w-[20em] text-section leading-snug">{q && narrowed ? format(t.noMatchHere, { q }) : q ? format(t.noSearchMatch, { q }) : myBar ? t.myBarEmpty : t.empty}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {q && narrowed && (
                <Button
                  size="sm"
                  // The button goes with the filters; the search it leaves behind has the focus.
                  onClick={() => input.current?.focus({ preventScroll: true })}
                  render={
                    <Link
                      scroll={false}
                      href={whole}
                      onNavigate={() => {
                        setMyBarOn(false);
                        handOver = address.has("cursor");
                        const wanted = new URL(whole, window.location.origin).searchParams;
                        // What is typed while it is on its way stays. Already there, nothing is on its way.
                        if (wanted.toString() !== address.toString()) expect(wanted);
                      }}
                    />
                  }
                >
                  {t.searchAll}
                </Button>
              )}
              {q && <Button size="sm" variant={narrowed ? "quiet" : "default"} onClick={() => setQuery("")}>{t.clearSearch}</Button>}
              {!q && myBar && <Button size="sm" variant="quiet" onClick={() => setMyBarOn(false)}>{t.reset}</Button>}
              {!q && !myBar && <Button size="sm" render={<Link href={localizePath("/gallery", locale)} />}>{t.reset}</Button>}
            </div>
          </div>
        )
      )}

      {nextCursor && (
        <div className="mt-4">
          {asServed && nextHref ? (
            <Button
              variant="quiet"
              loading={loadingMore}
              render={<Link href={nextHref} prefetch={false} />}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                void loadMore();
              }}
            >
              {t.loadMore}
            </Button>
          ) : (
            <Button variant="quiet" loading={loadingMore} onClick={() => void loadMore()}>{t.loadMore}</Button>
          )}
        </div>
      )}
    </>
  );
}
