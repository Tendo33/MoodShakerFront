import { ScrollRule } from "@/components/ScrollRule";
import Link from "next/link";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { MenuLink } from "@/components/MenuLink";
import { MyBarDrawer } from "@/components/MyBarDrawer";
import type { Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS } from "@/lib/moods";
import { MOODS } from "@/lib/domain/vocabulary";
import { Button } from "@/components/action-button";

/**
 * Obsidian Bar Header: melts seamlessly into the Nocturnal Hero on Home and
 * frames the warm travertine editorial canvas across every inner route.
 */
export function SiteHeader({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <header className="sticky top-0 z-40 border-b border-ivory/10 bg-night/94 text-ivory backdrop-blur-xl supports-[backdrop-filter]:bg-night/86">
      <ScrollRule />
      <div className="mx-auto flex h-[3.875rem] w-full max-w-[1380px] items-center justify-between gap-1.5 px-3 sm:h-[4.75rem] sm:gap-5 sm:px-[clamp(18px,3.8vw,52px)]">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-50 focus:rounded-full focus:bg-ivory focus:px-4 focus:py-2 focus:text-small focus:font-medium focus:text-night focus:shadow-lg"
        >
          {dict.nav.skip}
        </a>

        <Link
          href={localizePath("/", locale)}
          aria-label={dict.nav.home}
          className="group flex shrink-0 items-center gap-2 py-1.5 whitespace-nowrap sm:gap-2.5"
        >
          <span
            aria-hidden
            className="relative grid size-6 shrink-0 place-items-center rounded-full border border-ivory/25 bg-ivory/[0.04] transition-transform duration-[var(--dur-feedback)] ease-out group-hover:scale-105 max-[359px]:hidden sm:size-7"
          >
            <span
              className="size-2 rounded-full transition-transform duration-[var(--dur-feedback)] ease-out group-hover:scale-110 sm:size-2.5"
              style={{
                background: `conic-gradient(from 40deg, ${MOOD_COLORS.unwind}, ${MOOD_COLORS.celebrate}, ${MOOD_COLORS.romantic}, ${MOOD_COLORS.blue}, ${MOOD_COLORS.unwind})`,
              }}
            />
          </span>
          <span className="font-display text-[1.125rem] font-medium tracking-[0.01em] text-ivory sm:text-[1.4375rem]">
            MoodShaker
          </span>
        </Link>

        <nav className="flex shrink-0 items-center gap-0.5 whitespace-nowrap sm:gap-2">
          <MenuLink href={localizePath("/gallery", locale)}>{dict.nav.menu}</MenuLink>
          <LanguageSwitch locale={locale} label={dict.nav.switchTo} ariaLabel={dict.nav.switchLabel} />
          <MyBarDrawer locale={locale} dict={{ bar: dict.bar, vocab: dict.vocab, backup: dict.backup }} />
          <Button
            render={<Link href={localizePath("/questions", locale)} />}
            size="default"
            className="ml-0.5 h-8 shrink-0 border-ivory bg-ivory px-2.5 text-[0.75rem] font-semibold text-night shadow-none hover:border-surface hover:bg-surface hover:text-night sm:ml-1 sm:h-10 sm:px-5 sm:text-[0.875rem]"
          >
            {dict.nav.shake}
          </Button>
        </nav>
      </div>
    </header>
  );
}

/**
 * Architectural Obsidian Footer with botanical mood index and high-contrast colophon.
 */
export function SiteFooter({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <footer className="mt-24 bg-night text-ivory sm:mt-32">
      <div className="frame pt-16 pb-12 sm:pt-20">
        <div className="flex flex-col gap-8 border-b border-ivory/12 pb-12 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="wordmark">MoodShaker</h2>
            <p className="mt-4 max-w-[36ch] text-small text-ivory/70">{dict.meta.homeDescription}</p>
          </div>

          <ol className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
            {MOODS.map((mood) => (
              <li key={mood}>
                <Link
                  href={`${localizePath("/gallery", locale)}?mood=${mood}`}
                  className="inline-flex items-center gap-2 rounded-full border border-ivory/14 bg-ivory/[0.04] px-3.5 py-1.5 text-small text-ivory/80 transition-[background-color,color,border-color] duration-[var(--dur-feedback)] ease-out hover:border-ivory/30 hover:bg-ivory/[0.09] hover:text-ivory"
                >
                  <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: MOOD_COLORS[mood] }} />
                  <span>{dict.options.moods[mood].label}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-10 grid gap-8 sm:grid-cols-12">
          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:col-span-5">
            <Link href={localizePath("/questions", locale)} className="link inline-flex min-h-11 items-center text-ivory">
              {dict.nav.shake}
            </Link>
            <Link href={localizePath("/gallery", locale)} className="link inline-flex min-h-11 items-center text-ivory">
              {dict.nav.menu}
            </Link>
            <Link
              href={localizePath("/", locale === "cn" ? "en" : "cn")}
              className="link inline-flex min-h-11 items-center text-ivory/75 hover:text-ivory"
            >
              {dict.nav.switchTo}
            </Link>
          </nav>

          <div className="space-y-1.5 text-small text-ivory/72 sm:col-span-7 sm:text-right">
            <p>{dict.footer.credit}</p>
            <p>{dict.footer.disclaimer}</p>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-ivory/12 pt-6 text-small text-ivory/65">
          <p>© {new Date().getFullYear()} MoodShaker</p>
          <p className="font-mono text-xs tracking-[0.14em] uppercase">Nocturnal AI Mixology Studio</p>
        </div>
      </div>
    </footer>
  );
}
