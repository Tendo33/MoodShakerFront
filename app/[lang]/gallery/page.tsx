import * as motion from "motion/react-client";
import { enter } from "@/lib/motion";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { listPublishedDrinks } from "@/lib/db/drinks";
import { getDictionary } from "@/lib/dictionaries";
import {
  ALCOHOL_LEVELS,
  BASE_SPIRITS,
  FLAVOR_PROFILES,
  isAlcoholLevel,
  isBaseSpirit,
  isFlavorProfile,
  isMood,
  MOODS,
  STOCKABLE_SPIRITS,
} from "@/lib/domain/vocabulary";
import { isLocale, localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS } from "@/lib/moods";
import { pageMetadata } from "@/lib/seo";
import { summarize } from "@/lib/summaries";
import { GalleryGrid } from "@/components/GalleryGrid";
import { SurpriseModal } from "@/components/SurpriseModal";
import { Button } from "@/components/action-button";
import { LinkHint } from "@/components/LinkHint";

const FILTERS = [...STOCKABLE_SPIRITS, "other", "none"] as const satisfies readonly (typeof BASE_SPIRITS)[number][];

/**
 * Hairline editorial filter link — zero heavy box chrome, crisp obsidian active state.
 */
function FilterLink({
  href: to,
  active,
  all,
  swatch,
  children,
}: {
  href: string;
  active: boolean;
  all?: boolean;
  swatch?: string;
  children: React.ReactNode;
}) {
  const state = active
    ? all
      ? "font-semibold text-ink underline decoration-ink/60 decoration-1 underline-offset-4"
      : "bg-ink font-medium text-ivory"
    : "text-note hover:bg-surface hover:text-ink";

  return (
    <Link
      href={to}
      aria-current={active ? "page" : undefined}
      className={`relative inline-flex min-h-8 items-center gap-1.5 rounded-full px-1.5 text-[0.8125rem] whitespace-nowrap transition-[background-color,color] duration-[var(--dur-feedback)] ease-out sm:px-2 ${state}`}
    >
      <LinkHint />
      {swatch && <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: swatch }} />}
      {children}
    </Link>
  );
}

export async function generateMetadata({ params }: PageProps<"/[lang]/gallery">) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : "cn";
  const dict = getDictionary(locale);
  return pageMetadata({
    locale,
    path: "/gallery",
    title: dict.meta.galleryTitle,
    description: dict.meta.galleryDescription,
  });
}

export default async function GalleryPage({ params, searchParams }: PageProps<"/[lang]/gallery">) {
  const { lang } = await params;
  const query = await searchParams;
  const locale = lang as Locale;
  const dict = getDictionary(locale);

  const mood = isMood(query.mood) ? query.mood : undefined;
  const spirit = isBaseSpirit(query.spirit) ? query.spirit : undefined;
  const alcohol = isAlcoholLevel(query.alcohol) ? query.alcohol : undefined;
  const flavor = isFlavorProfile(query.flavor) ? query.flavor : undefined;
  const cursor = typeof query.cursor === "string" ? query.cursor : undefined;
  const mybar = query.mybar === "1";

  const page = await listPublishedDrinks({ mood, spirit, alcohol, flavor, cursor });
  const drinks = page.drinks.map((row) => summarize(row, locale));

  const keep = { mood, spirit, alcohol, flavor };
  const activeCount = [mood, spirit, alcohol, flavor].filter(Boolean).length;
  const filtered = activeCount > 0;

  const href = (params: { mood?: string; spirit?: string; alcohol?: string; flavor?: string; cursor?: string }) => {
    const search = new URLSearchParams();
    if (params.mood) search.set("mood", params.mood);
    if (params.spirit) search.set("spirit", params.spirit);
    if (params.alcohol) search.set("alcohol", params.alcohol);
    if (params.flavor) search.set("flavor", params.flavor);
    if (params.cursor) search.set("cursor", params.cursor);
    const qs = search.toString();
    return localizePath("/gallery", locale) + (qs ? `?${qs}` : "");
  };

  const activeChips = [
    mood ? { label: dict.options.moods[mood].label, removeHref: href({ ...keep, mood: undefined }), swatch: MOOD_COLORS[mood] } : null,
    spirit ? { label: dict.vocab.spirits[spirit], removeHref: href({ ...keep, spirit: undefined }) } : null,
    alcohol ? { label: dict.vocab.alcohol[alcohol], removeHref: href({ ...keep, alcohol: undefined }) } : null,
    flavor ? { label: dict.vocab.flavors[flavor], removeHref: href({ ...keep, flavor: undefined }) } : null,
  ].filter((chip): chip is { label: string; removeHref: string; swatch?: string } => Boolean(chip));

  const axisLabelWidth = locale === "en" ? "sm:w-18" : "sm:w-14";

  const filterIndex = (
    <div
      className={`grid gap-y-3 ${
        locale === "en" ? "gap-x-5 lg:grid-cols-[1.28fr_1fr]" : "gap-x-6 lg:grid-cols-[1.16fr_1fr]"
      }`}
    >
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:gap-3">
        <span aria-hidden className={`${axisLabelWidth} shrink-0 font-mono text-[11px] font-medium tracking-[0.1em] text-note uppercase`}>
          {dict.recipe.mood}
        </span>
        <nav aria-label={dict.recipe.mood} className="flex flex-wrap gap-1">
          {[undefined, ...MOODS].map((code) => (
            <FilterLink
              key={code ?? "all"}
              href={href({ ...keep, mood: code })}
              all={code === undefined}
              active={code === mood}
              swatch={code ? MOOD_COLORS[code] : undefined}
            >
              {code ? dict.options.moods[code].label : dict.gallery.all}
            </FilterLink>
          ))}
        </nav>
      </div>

      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:gap-3">
        <span aria-hidden className={`${axisLabelWidth} shrink-0 font-mono text-[11px] font-medium tracking-[0.1em] text-note uppercase`}>
          {dict.recipe.strength}
        </span>
        <nav aria-label={dict.recipe.strength} className="flex flex-wrap gap-1">
          {[undefined, ...ALCOHOL_LEVELS].map((code) => (
            <FilterLink
              key={code ?? "all"}
              href={href({ ...keep, alcohol: code })}
              all={code === undefined}
              active={code === alcohol}
            >
              {code ? dict.vocab.alcohol[code] : dict.gallery.all}
            </FilterLink>
          ))}
        </nav>
      </div>

      <div className="flex flex-col gap-1.5 border-t border-ink/8 pt-3 sm:flex-row sm:items-baseline sm:gap-3">
        <span aria-hidden className={`${axisLabelWidth} shrink-0 font-mono text-[11px] font-medium tracking-[0.1em] text-note uppercase`}>
          {dict.recipe.spirit}
        </span>
        <nav aria-label={dict.recipe.spirit} className="flex flex-wrap gap-1">
          {[undefined, ...FILTERS].map((code) => (
            <FilterLink
              key={code ?? "all"}
              href={href({ ...keep, spirit: code })}
              all={code === undefined}
              active={code === spirit}
            >
              {code ? dict.vocab.spirits[code] : dict.gallery.all}
            </FilterLink>
          ))}
        </nav>
      </div>

      <div className="flex flex-col gap-1.5 border-t border-ink/8 pt-3 sm:flex-row sm:items-baseline sm:gap-3">
        <span aria-hidden className={`${axisLabelWidth} shrink-0 font-mono text-[11px] font-medium tracking-[0.1em] text-note uppercase`}>
          {dict.recipe.flavor}
        </span>
        <nav aria-label={dict.recipe.flavor} className="flex flex-wrap gap-1">
          {[undefined, ...FLAVOR_PROFILES].map((code) => (
            <FilterLink
              key={code ?? "all"}
              href={href({ ...keep, flavor: code })}
              all={code === undefined}
              active={code === flavor}
            >
              {code ? dict.vocab.flavors[code] : dict.gallery.all}
            </FilterLink>
          ))}
        </nav>
      </div>
    </div>
  );

  return (
    <div className="frame pt-8 pb-10 sm:pt-12">
      <header className="flex flex-col gap-5 pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <motion.h1 {...enter(0)} className="title">
            {dict.gallery.title}
          </motion.h1>
          <motion.p {...enter(1)} className="measure mt-2.5 text-lead text-note">
            {dict.gallery.lede}
          </motion.p>
        </div>
        {drinks.length > 1 && (
          <motion.div {...enter(1)} className="shrink-0">
            <SurpriseModal
              locale={locale}
              drinks={drinks}
              dict={{ surprise: dict.surprise, bar: dict.bar, options: dict.options, vocab: dict.vocab }}
              variant="light"
            />
          </motion.div>
        )}
      </header>

      {/* Whisper-quiet 2x2 Hairline Editorial Index (NO card soup box!) */}
      <motion.div {...enter(2)}>
        <div className="sm:hidden">
          <details className="group w-full rounded-2xl border border-ink/12 bg-elevated/80">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-small font-medium text-ink [&::-webkit-details-marker]:hidden">
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="size-4 text-note" strokeWidth={1.75} aria-hidden />
                <span>{dict.gallery.filter}</span>
                {activeCount > 0 && (
                  <span className="rounded-full bg-ink px-2 py-0.5 font-mono text-xs text-ivory num">
                    {activeCount}
                  </span>
                )}
              </span>
              <span aria-hidden className="font-mono text-sm text-note group-open:hidden">+</span>
              <span aria-hidden className="hidden font-mono text-sm text-note group-open:inline">−</span>
            </summary>
            <div className="border-t border-ink/10 px-4 pt-3 pb-4">{filterIndex}</div>
          </details>
          {activeChips.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeChips.map((chip) => (
                  <Link
                    key={chip.label}
                    href={chip.removeHref}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full border border-ink/14 bg-elevated px-2.5 text-xs font-medium text-ink"
                  >
                    {chip.swatch && (
                      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: chip.swatch }} />
                    )}
                    <span>{chip.label}</span>
                    <X className="size-3 text-note" strokeWidth={2} aria-hidden />
                  </Link>
                ))}
              </div>
              {filtered && (
                <Link href={href({})} className="link text-xs font-medium text-ink">
                  {dict.gallery.reset}
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="hidden border-y border-ink/11 py-4 sm:block">
          {filterIndex}
          {filtered && (
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/8 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-note num">
                  {dict.gallery.filter} · {activeCount}
                </span>
                {activeChips.map((chip) => (
                  <Link
                    key={chip.label}
                    href={chip.removeHref}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full border border-ink/14 bg-elevated px-2.5 text-xs font-medium text-ink transition-colors hover:border-ink/35"
                  >
                    {chip.swatch && (
                      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: chip.swatch }} />
                    )}
                    <span>{chip.label}</span>
                    <X className="size-3 text-note" strokeWidth={2} aria-hidden />
                  </Link>
                ))}
              </div>
              <Link href={href({})} className="link inline-flex items-center text-small font-medium text-ink">
                {dict.gallery.reset}
              </Link>
            </div>
          )}
        </div>
      </motion.div>

      {drinks.length === 0 ? (
        <motion.div
          {...enter(0)}
          className="mt-12 grid items-center gap-10 border-b border-ink/10 pb-14 lg:grid-cols-12"
        >
          <div className="lg:col-span-6">
            <p aria-hidden className="font-mono text-xs tracking-wider text-note uppercase">00 / 00</p>
            <motion.p {...enter(1)} className="measure mt-3 text-lead text-ink">{dict.gallery.empty}</motion.p>
            <motion.div {...enter(2)} className="mt-7 flex flex-wrap gap-3">
              <Button render={<Link href={localizePath("/questions", locale)} />}>
                {dict.nav.shake} <span aria-hidden>→</span>
              </Button>
              {filtered && (
                <Button variant="secondary" render={<Link href={href({})} />}>
                  {dict.gallery.reset}
                </Button>
              )}
            </motion.div>
          </div>
          <motion.div
            {...enter(1)}
            className="studio-plinth relative aspect-square w-full max-w-[18rem] justify-self-center overflow-hidden rounded-[22px] lg:col-span-5 lg:col-start-8 lg:justify-self-end"
            style={{ "--plinth-mood": mood ? MOOD_COLORS[mood] : MOOD_COLORS.reflect } as CSSProperties}
          >
            <Image src="/stages/shaker.webp" alt="" fill sizes="(min-width: 1024px) 28vw, 60vw" className="specimen p-6 opacity-75" />
          </motion.div>
        </motion.div>
      ) : (
        <GalleryGrid
          locale={locale}
          drinks={drinks}
          initialMyBar={mybar}
          dict={{ gallery: dict.gallery, options: dict.options, vocab: dict.vocab, bar: dict.bar }}
        />
      )}

      {(page.nextCursor || page.prevCursor || cursor) && (
        <div className="mt-14 flex items-center justify-between gap-4 border-t border-ink/10 pt-8">
          <div className="flex flex-wrap items-center gap-4">
            {page.prevCursor && (
              <Button variant="secondary" size="lg" render={<Link href={href({ ...keep, cursor: page.prevCursor })} />}>
                <span aria-hidden>←</span> {dict.gallery.prev}
                <LinkHint />
              </Button>
            )}
            {cursor && (
              <Link href={href(keep)} className="link py-2 text-small text-note hover:text-ink">
                {dict.gallery.first}
              </Link>
            )}
          </div>
          {page.nextCursor && (
            <Button variant="secondary" size="lg" render={<Link href={href({ ...keep, cursor: page.nextCursor })} />}>
              {dict.gallery.next} <span className="arrow" aria-hidden>→</span>
              <LinkHint />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
