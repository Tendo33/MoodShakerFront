import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { HeaderCommandPalette, HeaderSearchTrigger, type SearchDrink } from "@/components/HeaderSearchPill";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { MenuLink } from "@/components/MenuLink";
import { MyBarButton, MyBarDrawer } from "@/components/MyBarDrawer";
import { ScrollRule } from "@/components/ScrollRule";
import { Button } from "@/components/action-button";
import type { Dictionary } from "@/lib/dictionaries";
import { MOODS } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_DOTS } from "@/lib/moods";

/**
 * COSMOS BAR 3-Zone Sticky Glass Header:
 * - Left: 6-dot constellation emblem + quiet nav (`Menu`, `My Bar`).
 * - Center: uppercase `MOODSHAKER` wordmark on Home, floating Search + 6-dot Mood Wheel pill on inner pages.
 * - Right: mobile Search trigger, `EN`/`中` switch, and single crisp black pill primary CTA.
 * Zero wrapping down to 320px.
 */
export function SiteHeader({
  locale,
  dict,
  drinks = [],
}: {
  locale: Locale;
  dict: Dictionary;
  drinks?: SearchDrink[];
}) {
  const searchDict = {
    nav: dict.nav,
    options: dict.options,
    vocab: dict.vocab,
    bar: dict.bar,
    gallery: dict.gallery,
    recipe: dict.recipe,
  };

  return (
    <header className="gallery-header sticky top-0 z-40 text-ink">
      <ScrollRule />
      <div className="mx-auto grid h-14 w-full max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:h-[72px] sm:gap-4 sm:px-[clamp(20px,3.5vw,36px)]">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2.5 focus:left-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
        >
          {dict.nav.skip}
        </a>

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-5">
          <Link
            href={localizePath("/", locale)}
            aria-label={dict.nav.home}
            className="group inline-flex shrink-0 items-center gap-2 py-1 whitespace-nowrap text-ink transition-opacity duration-[var(--dur-feedback)] hover:opacity-70"
          >
            <BrandMark className="size-5 shrink-0 text-ink transition-transform duration-300 group-hover:rotate-30" />
            <span className="font-sans text-[0.75rem] font-bold tracking-[0.14em] uppercase text-ink max-[430px]:hidden md:hidden">
              MoodShaker
            </span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            <MenuLink href={localizePath("/gallery", locale)}>{dict.nav.menu}</MenuLink>
            <MyBarButton label={dict.bar.button} />
          </nav>
        </div>

        <div className="flex items-center justify-center">
          <HeaderSearchTrigger locale={locale} dict={{ gallery: dict.gallery }} />
        </div>

        <div className="flex shrink-0 items-center justify-end gap-0.5 whitespace-nowrap sm:gap-2.5">
          <div className="flex items-center gap-0.5 sm:hidden">
            <MenuLink href={localizePath("/gallery", locale)}>{dict.nav.menu}</MenuLink>
            <HeaderSearchTrigger locale={locale} dict={{ gallery: dict.gallery }} mobileTrigger />
            <MyBarButton label={dict.bar.button} />
          </div>
          <div className="hidden sm:flex md:hidden">
            <HeaderSearchTrigger locale={locale} dict={{ gallery: dict.gallery }} mobileTrigger />
          </div>
          <LanguageSwitch locale={locale} label={dict.nav.switchTo} ariaLabel={dict.nav.switchLabel} />
          <Button
            render={<Link href={localizePath("/questions", locale)} />}
            size="sm"
            className="ml-0.5 h-8.5 px-3 text-xs sm:h-9.5 sm:px-5 sm:text-[0.84375rem]"
          >
            {dict.nav.shake}
          </Button>
        </div>
      </div>
      {/* Single-portal overlays mounted once so events never open duplicate modals/sheets */}
      <HeaderCommandPalette locale={locale} dict={searchDict} drinks={drinks} />
      <MyBarDrawer
        locale={locale}
        dict={{ bar: dict.bar, vocab: dict.vocab, backup: dict.backup }}
        catalogDrinks={drinks}
      />
    </header>
  );
}

/**
 * COSMOS BAR Minimalist Monochrome Footer:
 * Clean white archival close with 6-dot constellation, mood-dot index, explore links, and subtle wordmark.
 */
export function SiteFooter({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <footer className="mt-20 border-t border-ink/[0.085] bg-canvas text-ink sm:mt-28">
      <div className="frame pt-14 pb-10 sm:pt-16 sm:pb-12">
        <div className="grid gap-10 border-b border-ink/[0.075] pb-12 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <Link
              href={localizePath("/", locale)}
              className="inline-flex items-center gap-2.5 text-ink transition-opacity hover:opacity-70"
            >
              <BrandMark className="size-4.5 text-ink" />
              <span className="font-sans text-[0.75rem] font-semibold tracking-[0.22em] uppercase">MoodShaker</span>
            </Link>
            <p className="mt-4 max-w-[36ch] font-editorial text-[1.0625rem] leading-relaxed text-ink/80">
              {dict.meta.homeDescription}
            </p>
            <div className="mt-6 space-y-1 text-xs leading-relaxed text-note/80">
              <p>{dict.footer.credit}</p>
              <p>{dict.footer.disclaimer}</p>
            </div>
          </div>

          <div className="sm:col-span-4">
            <h2 className="eyebrow-mono text-note">{dict.recipe.mood}</h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5">
              {MOODS.map((mood) => (
                <li key={mood}>
                  <Link
                    href={`${localizePath("/gallery", locale)}?mood=${mood}`}
                    className="group inline-flex items-center gap-2 text-small text-note transition-colors hover:text-ink"
                  >
                    <span
                      aria-hidden
                      className="size-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: MOOD_DOTS[mood] }}
                    />
                    <span className="group-hover:underline underline-offset-4">{dict.options.moods[mood].label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="sm:col-span-3">
            <h2 className="eyebrow-mono text-note">{dict.footer.explore}</h2>
            <ul className="mt-4 space-y-2.5 text-small">
              <li>
                <Link
                  href={localizePath("/questions", locale)}
                  className="text-note transition-colors hover:text-ink hover:underline underline-offset-4"
                >
                  {dict.nav.shake}
                </Link>
              </li>
              <li>
                <Link
                  href={localizePath("/gallery", locale)}
                  className="text-note transition-colors hover:text-ink hover:underline underline-offset-4"
                >
                  {dict.nav.menu}
                </Link>
              </li>
              <li>
                <Link
                  href={`${localizePath("/gallery", locale)}?alcohol=none`}
                  className="text-note transition-colors hover:text-ink hover:underline underline-offset-4"
                >
                  {dict.vocab.alcohol.none}
                </Link>
              </li>
              <li>
                <LanguageSwitch
                  locale={locale}
                  label={dict.nav.switchTo}
                  ariaLabel={dict.nav.switchLabel}
                  variant="footer"
                />
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <p aria-hidden className="wordmark leading-none">
            MOODSHAKER
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-note">
            <p>© {new Date().getFullYear()} MoodShaker</p>
            <p>{dict.footer.studioLine}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
