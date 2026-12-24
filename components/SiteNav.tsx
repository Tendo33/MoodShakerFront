"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Search, Wine } from "lucide-react";
import { openSearch } from "@/components/SearchPalette";
import { openMyBarDrawer, useFavorites } from "@/lib/bar-store";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/lib/dictionaries";
import { HTML_LANG, LOCALE_COOKIE, localizePath, type Locale } from "@/lib/i18n";
import { usePours } from "@/lib/live-pour";
import { cn } from "@/lib/utils";
import { carryVisit } from "@/lib/visit-state";

export const ITEM = "inline-flex min-h-11 items-center justify-center rounded-md px-3 whitespace-nowrap transition-[background-color,scale] duration-(--dur-feedback) hover:bg-hover active:scale-[0.97] active:bg-press max-[760px]:min-w-10 max-[760px]:px-1.5";

export function OrderLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return <Button size="sm" className={cn("px-5", className)} render={<Link href={href} />}>{children}</Button>;
}

/** A place in the header. It is underlined from the press on, not only once the page is in. */
function Place({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={cn("underline-offset-[0.45em] group-aria-[current=page]:underline group-aria-[current=page]:decoration-2", pending && "underline decoration-2")}>{children}</span>;
}

/** The header's own links. Everything fits on one line down to 320px. */
export function SiteNav({ locale, dict }: { locale: Locale; dict: Pick<Dictionary, "nav" | "bar"> }) {
  const pathname = usePathname();
  const favorites = useFavorites().length;
  const pours = usePours();
  const poured = pours.poured.length + pours.failed.length;
  const kept = favorites + poured;
  const other: Locale = locale === "cn" ? "en" : "cn";
  const menu = localizePath("/gallery", locale);
  const order = localizePath("/questions", locale);
  // Home and the order form have this button as their own main action.
  const orderElsewhere = pathname !== localizePath("/", locale) && pathname !== order;

  return (
    <nav className="-me-3 flex items-center max-[760px]:-me-2">
      <Link href={menu} aria-current={pathname === menu ? "page" : undefined} className={`group ${ITEM} aria-[current=page]:font-semibold`}><Place>{dict.nav.menu}</Place></Link>
      <button
        type="button"
        aria-label={kept > 0 ? `${dict.bar.button} (${kept})` : dict.bar.button}
        onClick={() => openMyBarDrawer(favorites === 0 && poured > 0 ? "poured" : undefined)}
        className={`relative ${ITEM}`}
      >
        <Wine className="size-5 min-[761px]:hidden" aria-hidden />
        <span className="max-[760px]:hidden">{dict.bar.button}</span>
        {kept > 0 && <span className="num ms-1.5 text-sm max-[760px]:absolute max-[760px]:start-[calc(50%+--spacing(2))] max-[760px]:top-1.5 max-[760px]:ms-0 max-[760px]:text-xs max-[760px]:leading-none max-[760px]:font-semibold">{kept > 99 ? "99+" : kept}</span>}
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
          if (!(event.metaKey || event.ctrlKey || event.shiftKey)) carryVisit();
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
