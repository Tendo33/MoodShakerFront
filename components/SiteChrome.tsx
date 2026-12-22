import Link from "next/link";
import { MyBar } from "@/components/MyBar";
import { SearchPalette, type SearchDrink } from "@/components/SearchPalette";
import { SiteNav } from "@/components/SiteNav";
import type { Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";

/** Sits on the room's colour. The search and My Bar are mounted once here and opened by events. */
export function SiteHeader({ locale, dict, drinks = [] }: { locale: Locale; dict: Dictionary; drinks?: SearchDrink[] }) {
  return (
    <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-(--pad) py-4 max-[760px]:py-2.5">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:rounded-md focus:bg-ink focus:px-5 focus:py-3 focus:font-semibold focus:text-paper">
        {dict.nav.skip}
      </a>
      <Link href={localizePath("/", locale)} aria-label={dict.nav.home} className="display inline-flex min-h-11 items-center text-[24px] font-normal max-[760px]:text-[20px] max-[340px]:text-[18px]">
        MoodShaker
      </Link>
      <SiteNav locale={locale} dict={{ nav: dict.nav, bar: dict.bar }} />
      <SearchPalette locale={locale} dict={{ nav: dict.nav, search: dict.search, options: dict.options, vocab: dict.vocab, recipe: dict.recipe, bar: dict.bar }} drinks={drinks} />
      <MyBar locale={locale} dict={{ bar: dict.bar, vocab: dict.vocab, backup: dict.backup, nav: dict.nav, home: dict.home }} catalog={drinks} />
    </header>
  );
}

export function SiteFooter({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <footer className="paper flex flex-wrap justify-between gap-x-10 gap-y-2 px-(--pad) pt-7 pb-14 text-[15px] text-note">
      <p className="max-w-[46em]">{dict.footer.disclaimer}</p>
      <p className="flex gap-6">
        <Link className="underlined py-0.5" href={localizePath("/questions", locale)}>{dict.nav.shake}</Link>
        <Link className="underlined py-0.5" href={localizePath("/gallery", locale)}>{dict.nav.menu}</Link>
        <Link className="underlined py-0.5" href={`${localizePath("/gallery", locale)}?alcohol=none`}>{dict.vocab.alcohol.none}</Link>
      </p>
    </footer>
  );
}
