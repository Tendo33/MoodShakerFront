import { ScrollRule } from "@/components/ScrollRule";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { MenuLink } from "@/components/MenuLink";
import { MyBarDrawer } from "@/components/MyBarDrawer";
import type { Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS } from "@/lib/moods";
import { MOODS } from "@/lib/domain/vocabulary";
import { Button } from "@/components/action-button";

/**
 * Apple-style translucent sticky global navigation bar: ultra-slim 48–52px height,
 * frosted white glass that reveals a crisp hairline on scroll, monochrome vector mark,
 * and zero heavy visual chrome competing with the product photography below.
 */
export function SiteHeader({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <header className="apple-header sticky top-0 z-40 text-ink">
      <ScrollRule />
      <div className="mx-auto flex h-11 w-full max-w-[1280px] items-center justify-between gap-1 px-3 sm:h-12 sm:gap-5 sm:px-[clamp(20px,4vw,48px)]">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2.5 focus:left-4 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-white focus:shadow-lg"
        >
          {dict.nav.skip}
        </a>

        <Link
          href={localizePath("/", locale)}
          aria-label={dict.nav.home}
          className="group flex shrink-0 items-center gap-1.5 py-1 whitespace-nowrap text-ink transition-opacity duration-[var(--dur-feedback)] hover:opacity-75 sm:gap-2"
        >
          <BrandMark className="size-[1.0625rem] shrink-0 text-ink max-[359px]:hidden sm:size-5" />
          <span className="font-display text-[0.875rem] font-semibold tracking-[-0.022em] text-ink sm:text-[1.0625rem]">
            MoodShaker
          </span>
        </Link>

        <nav className="flex shrink-0 items-center gap-0 whitespace-nowrap sm:gap-1.5">
          <MenuLink href={localizePath("/gallery", locale)}>{dict.nav.menu}</MenuLink>
          <LanguageSwitch locale={locale} label={dict.nav.switchTo} ariaLabel={dict.nav.switchLabel} />
          <MyBarDrawer locale={locale} dict={{ bar: dict.bar, vocab: dict.vocab, backup: dict.backup }} />
          <Button
            render={<Link href={localizePath("/questions", locale)} />}
            size="sm"
            className="ml-0.5 h-7 shrink-0 px-2.5 text-[0.75rem] sm:ml-1.5 sm:h-8 sm:px-3.5 sm:text-[0.8125rem]"
          >
            {dict.nav.shake}
          </Button>
        </nav>
      </div>
    </header>
  );
}

/**
 * Serene Apple-style light gray footer: footnote disclaimers above a hairline,
 * structured multi-column directory below, and clean legal colophon.
 */
export function SiteFooter({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <footer className="mt-16 border-t border-black/[0.08] bg-surface text-ink sm:mt-24">
      <div className="frame pt-10 pb-10 sm:pt-12 sm:pb-12">
        {/* Apple-style quiet footnotes */}
        <div className="space-y-1.5 border-b border-black/[0.08] pb-6 text-[0.75rem] leading-relaxed text-note">
          <p>{dict.footer.credit}</p>
          <p>{dict.footer.disclaimer}</p>
        </div>

        {/* Structured directory */}
        <div className="grid gap-8 border-b border-black/[0.08] py-8 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <Link
              href={localizePath("/", locale)}
              className="inline-flex items-center gap-2 text-ink transition-opacity hover:opacity-75"
            >
              <BrandMark className="size-4 text-ink" />
              <span className="font-display text-sm font-semibold tracking-[-0.018em]">MoodShaker</span>
            </Link>
            <p className="mt-3 max-w-[38ch] text-[0.8125rem] leading-relaxed text-note">
              {dict.meta.homeDescription}
            </p>
          </div>

          <div className="sm:col-span-4">
            <h2 className="text-[0.75rem] font-semibold text-ink">{dict.recipe.mood}</h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
              {MOODS.map((mood) => (
                <li key={mood}>
                  <Link
                    href={`${localizePath("/gallery", locale)}?mood=${mood}`}
                    className="inline-flex items-center gap-2 text-[0.8125rem] text-note transition-colors hover:text-ink hover:underline underline-offset-4"
                  >
                    <span
                      aria-hidden
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: MOOD_COLORS[mood] }}
                    />
                    <span>{dict.options.moods[mood].label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="sm:col-span-3">
            <h2 className="text-[0.75rem] font-semibold text-ink">
              {locale === "cn" ? "探索" : "Explore"}
            </h2>
            <ul className="mt-3 space-y-2 text-[0.8125rem]">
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
                <Link
                  href={localizePath("/", locale === "cn" ? "en" : "cn")}
                  className="text-note transition-colors hover:text-ink hover:underline underline-offset-4"
                >
                  {dict.nav.switchTo}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Clean colophon */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 text-[0.75rem] text-note">
          <p>Copyright © {new Date().getFullYear()} MoodShaker.</p>
          <p>{locale === "cn" ? "中英双语 AI 调酒工作室" : "Bilingual AI Mixology Studio"}</p>
        </div>
      </div>
    </footer>
  );
}
