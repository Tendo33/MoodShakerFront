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
 * Architectural Gallery Global Header: 56px warm limestone bar with a razor-thin
 * 1px bottom rule, fine-stroke coupe monogram, quiet text navigation, and a single
 * sharp obsidian primary CTA. Zero wrapping down to 320px.
 */
export function SiteHeader({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <header className="gallery-header sticky top-0 z-40 text-ink">
      <ScrollRule />
      <div className="mx-auto flex h-13 w-full max-w-[1440px] items-center justify-between gap-1.5 px-3 sm:h-14 sm:gap-6 sm:px-[clamp(20px,4vw,48px)]">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2.5 focus:left-4 focus:z-50 focus:rounded-[2px] focus:bg-ink focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-elevated"
        >
          {dict.nav.skip}
        </a>

        <Link
          href={localizePath("/", locale)}
          aria-label={dict.nav.home}
          className="group flex shrink-0 items-center gap-1.5 py-1 whitespace-nowrap text-ink transition-opacity duration-[var(--dur-feedback)] hover:opacity-70 sm:gap-2.5"
        >
          <BrandMark className="size-4.5 shrink-0 text-ink max-[359px]:hidden sm:size-[1.1875rem]" />
          <span className="font-sans text-[0.75rem] font-semibold tracking-[0.06em] uppercase text-ink sm:text-[0.8125rem] sm:tracking-[0.16em]">
            MoodShaker
          </span>
        </Link>

        <nav className="flex shrink-0 items-center gap-0.5 whitespace-nowrap sm:gap-4">
          <MenuLink href={localizePath("/gallery", locale)}>{dict.nav.menu}</MenuLink>
          <LanguageSwitch locale={locale} label={dict.nav.switchTo} ariaLabel={dict.nav.switchLabel} />
          <MyBarDrawer locale={locale} dict={{ bar: dict.bar, vocab: dict.vocab, backup: dict.backup }} />
          <Button
            render={<Link href={localizePath("/questions", locale)} />}
            size="sm"
            className="ml-0.5 min-h-8 px-2.5 text-[0.75rem] sm:ml-2 sm:min-h-8.5 sm:px-4 sm:text-[0.8125rem]"
          >
            {dict.nav.shake}
          </Button>
        </nav>
      </div>
    </header>
  );
}

/**
 * Architectural Monograph Footer: structured 12-column hairline directory,
 * calibrated pigment swatch legend, subtle giant wordmark, and colophon.
 */
export function SiteFooter({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <footer className="mt-20 border-t border-ink/[0.12] bg-canvas text-ink sm:mt-28">
      <div className="frame pt-12 pb-10 sm:pt-16 sm:pb-12">
        <div className="grid gap-10 border-b border-ink/[0.12] pb-12 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <Link
              href={localizePath("/", locale)}
              className="inline-flex items-center gap-2.5 text-ink transition-opacity hover:opacity-70"
            >
              <BrandMark className="size-4 text-ink" />
              <span className="font-sans text-xs font-semibold tracking-[0.16em] uppercase">MoodShaker</span>
            </Link>
            <p className="mt-4 max-w-[38ch] text-small leading-relaxed text-note">
              {dict.meta.homeDescription}
            </p>
            <div className="mt-6 space-y-1 text-xs leading-relaxed text-note/80">
              <p>{dict.footer.credit}</p>
              <p>{dict.footer.disclaimer}</p>
            </div>
          </div>

          <div className="sm:col-span-4 sm:border-l sm:border-ink/[0.1] sm:pl-8">
            <h2 className="eyebrow-mono text-note">{dict.recipe.mood}</h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5">
              {MOODS.map((mood) => (
                <li key={mood}>
                  <Link
                    href={`${localizePath("/gallery", locale)}?mood=${mood}`}
                    className="group inline-flex items-center gap-2.5 text-small text-note transition-colors hover:text-ink"
                  >
                    <span
                      aria-hidden
                      className="size-2.5 shrink-0 rounded-[1px] ring-1 ring-ink/10"
                      style={{ backgroundColor: MOOD_COLORS[mood] }}
                    />
                    <span className="group-hover:underline underline-offset-4">{dict.options.moods[mood].label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="sm:col-span-3 sm:border-l sm:border-ink/[0.1] sm:pl-8">
            <h2 className="eyebrow-mono text-note">
              {locale === "cn" ? "探索" : "Explore"}
            </h2>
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

        <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <p aria-hidden className="wordmark leading-none">
            MoodShaker
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-note">
            <p>© {new Date().getFullYear()} MoodShaker</p>
            <p>{locale === "cn" ? "中英双语 AI 调酒工作室" : "Bilingual AI Mixology Studio"}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
