"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Wine } from "lucide-react";
import { openSearch } from "@/components/SearchPalette";
import { openMyBarDrawer, useFavorites } from "@/lib/bar-store";
import { useSavedDrinks } from "@/lib/client";
import type { Dictionary } from "@/lib/dictionaries";
import { HTML_LANG, LOCALE_COOKIE, localizePath, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const ITEM = "inline-flex min-h-11 items-center justify-center rounded-md px-3 whitespace-nowrap transition-colors duration-(--dur-feedback) hover:bg-ink/10 max-[760px]:min-w-10 max-[760px]:px-1.5";

export function OrderLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn("inline-flex min-h-11 items-center rounded-md bg-ink px-5 font-semibold whitespace-nowrap text-paper transition-[scale] duration-(--dur-press) active:scale-[0.97]", className)}>{children}</Link>
  );
}

/** The header's own links. Everything fits on one line down to 320px. */
export function SiteNav({ locale, dict }: { locale: Locale; dict: Pick<Dictionary, "nav" | "bar"> }) {
  const pathname = usePathname();
  const favorites = useFavorites().length;
  const poured = useSavedDrinks()?.length ?? 0;
  const kept = favorites + poured;
  const other: Locale = locale === "cn" ? "en" : "cn";
  const menu = localizePath("/gallery", locale);
  const order = localizePath("/questions", locale);
  // Home and the order form have this button as their own main action.
  const orderElsewhere = pathname !== localizePath("/", locale) && pathname !== order;

  return (
    <nav className="-me-3 flex items-center max-[760px]:-me-2">
      <Link href={menu} aria-current={pathname === menu ? "page" : undefined} className={`${ITEM} underline-offset-[0.45em] aria-[current=page]:font-semibold aria-[current=page]:underline aria-[current=page]:decoration-2`}>{dict.nav.menu}</Link>
      <button
        type="button"
        aria-label={kept > 0 ? `${dict.bar.button} (${kept})` : dict.bar.button}
        onClick={() => openMyBarDrawer(favorites === 0 && poured > 0 ? "poured" : undefined)}
        className={`relative ${ITEM}`}
      >
        <Wine className="size-5 min-[761px]:hidden" aria-hidden />
        <span className="max-[760px]:hidden">{dict.bar.button}</span>
        {kept > 0 && <span className="num ms-1.5 text-[15px] max-[760px]:absolute max-[760px]:start-[calc(50%+7px)] max-[760px]:top-1 max-[760px]:text-[13px] max-[760px]:leading-none max-[760px]:font-semibold">{kept}</span>}
      </button>
      <button type="button" onClick={openSearch} aria-label={dict.nav.search} className={ITEM}>
        <Search className="size-5" aria-hidden />
      </button>
      {/* A full load, not a client navigation: <html lang> and the fonts follow the language. */}
      <a
        href={localizePath(pathname, other)}
        hrefLang={HTML_LANG[other]}
        lang={HTML_LANG[other]}
        aria-label={dict.nav.switchLabel}
        onClick={(event) => {
          document.cookie = `${LOCALE_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`;
          event.currentTarget.href = localizePath(pathname, other) + window.location.search;
        }}
        className={ITEM}
      >
        <span className="max-[760px]:hidden">{dict.nav.switchTo}</span>
        <span aria-hidden className="min-[761px]:hidden">{other === "en" ? "EN" : "中"}</span>
      </a>
      {orderElsewhere && (
        <OrderLink href={order} className="me-3 ms-3 max-[760px]:hidden">{dict.nav.shake}</OrderLink>
      )}
    </nav>
  );
}
