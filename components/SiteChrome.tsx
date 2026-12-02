import * as motion from "motion/react-client";
import { reveal } from "@/lib/motion";
import { ScrollRule } from "@/components/ScrollRule";
import Link from "next/link";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { MenuLink } from "@/components/MenuLink";
import type { Dictionary } from "@/lib/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS } from "@/lib/moods";
import { MOODS } from "@/lib/domain/vocabulary";
import { Button } from "@/components/action-button";

export function SiteHeader({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <header className="sticky top-0 z-30 bg-bone">
      <ScrollRule />
      {/* Only once the page has moved: a hairline of thermal paper, so the first
          screen has no chrome and the rest has a quiet edge. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-ink/15 opacity-0 transition-opacity duration-[var(--dur-feedback)] ease-out [html[data-scrolled]_&]:opacity-100"
      />
      <div className="frame flex h-[4.5rem] items-center justify-between gap-3 sm:h-20 sm:gap-6">
      <a href="#main" className="skip-link bg-ink px-4 py-2 text-bone">
        {dict.nav.skip}
      </a>
      <Link
        href={localizePath("/", locale)}
        aria-label={dict.nav.home}
        className="group flex items-baseline gap-2.5 py-2 text-[1.0625rem] font-medium tracking-[-0.035em] sm:gap-3 sm:text-lead"
      >
        {/* The footer's block wordmark, in three blocks: the shortest under the
            baseline, the tallest over it, so the mark sits on the same line as the name. */}
        <span aria-hidden className="flex translate-y-[-1px] items-end gap-[3px] self-center max-[419px]:hidden">
          <span className="h-[0.8125rem] w-[5px] origin-bottom transition-[scale] duration-[var(--dur-feedback)] ease-out group-hover:scale-y-110" style={{ backgroundColor: MOOD_COLORS.unwind }} />
          <span className="h-[1.0625rem] w-[5px] origin-bottom transition-[scale] duration-[var(--dur-feedback)] ease-out group-hover:scale-y-90" style={{ backgroundColor: MOOD_COLORS.celebrate }} />
          <span className="h-[0.6875rem] w-[5px] origin-bottom transition-[scale] duration-[var(--dur-feedback)] ease-out group-hover:scale-y-125" style={{ backgroundColor: MOOD_COLORS.romantic }} />
        </span>
        <span className="font-display text-[1.375rem] font-semibold tracking-[-0.01em] sm:text-[1.5rem]">MoodShaker</span>
      </Link>
      <nav className="flex items-center gap-3 whitespace-nowrap sm:gap-7">
        <MenuLink href={localizePath("/gallery", locale)}>{dict.nav.menu}</MenuLink>
        <LanguageSwitch locale={locale} label={dict.nav.switchTo} ariaLabel={dict.nav.switchLabel} />
        <Button render={<Link href={localizePath("/questions", locale)} />} className="h-10 px-3 text-[0.9375rem] sm:h-11 sm:px-4 sm:text-base">
          {dict.nav.shake}
        </Button>
      </nav>
      </div>
    </header>
  );
}

/**
 * The name closes every page, pressed into the night like a blind deboss on a
 * bar label: no ink, only the shadow of the impression. Beneath it, the six
 * mood inks as a printer's colour index — numbered ticks, the field's own chip,
 * and its name. The palette is the mark.
 */
function Wordmark({ dict }: { dict: Dictionary }) {
  return (
    <div>
      <h2 className="wordmark">MoodShaker</h2>
      <ol className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-bone/15 pt-4 sm:mt-9">
        {MOODS.map((mood, index) => (
          <li key={mood} className="flex items-center gap-2">
            <span aria-hidden className="h-2.5 w-6" style={{ backgroundColor: MOOD_COLORS[mood] }} />
            <span className="edge text-bone/55">
              {String(index + 1).padStart(2, "0")} {dict.options.moods[mood].label}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The name closes every page, built from blocks in the six mood colours. */
export function SiteFooter({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <footer className="mt-32 bg-night text-bone">
      <div className="frame pt-16 pb-10">
        <motion.div {...reveal(0)}>
          <Wordmark dict={dict} />
        </motion.div>
        <div className="mt-14 grid gap-10 sm:grid-cols-12">
          <motion.nav {...reveal(0)} className="flex flex-col sm:col-span-4">
            <Link href={localizePath("/questions", locale)} className="link flex min-h-11 w-fit items-center">
              {dict.nav.shake}
            </Link>
            <Link href={localizePath("/gallery", locale)} className="link flex min-h-11 w-fit items-center">
              {dict.nav.menu}
            </Link>
          </motion.nav>
          <motion.div {...reveal(1)} className="space-y-3 text-bone/75 sm:col-span-6 sm:col-start-7">
            <p>{dict.footer.credit}</p>
            <p>{dict.footer.disclaimer}</p>
          </motion.div>
        </div>
        <motion.p {...reveal(2)} className="mt-14 text-small text-bone/60">© {new Date().getFullYear()} MoodShaker</motion.p>
      </div>
    </footer>
  );
}
