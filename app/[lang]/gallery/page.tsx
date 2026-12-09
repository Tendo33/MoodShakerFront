import * as motion from "motion/react-client";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/action-button";
import { GalleryGrid } from "@/components/GalleryGrid";
import { LinkHint } from "@/components/LinkHint";
import { MobileFilterDisclosure } from "@/components/MobileFilterDisclosure";
import { SurpriseModal } from "@/components/SurpriseModal";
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
import { enter } from "@/lib/motion";
import { pageMetadata } from "@/lib/seo";
import { summarize } from "@/lib/summaries";

const FILTERS = [...STOCKABLE_SPIRITS, "other", "none"] as const satisfies readonly (typeof BASE_SPIRITS)[number][];

function FilterLink({
  href: to,
  active,
  swatch,
  children,
}: {
  href: string;
  active: boolean;
  swatch?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={to}
      aria-current={active ? "page" : undefined}
      className={`relative inline-flex min-h-8 items-center gap-1.5 px-1.5 text-[0.8125rem] whitespace-nowrap transition-colors duration-[var(--dur-feedback)] ease-out ${
        active
          ? "font-semibold text-ink after:absolute after:inset-x-1.5 after:bottom-0 after:h-[1.5px] after:bg-ink"
          : "text-note hover:text-ink"
      }`}
    >
      <LinkHint />
      {swatch && (
        <span
          aria-hidden
          className="size-2 shrink-0 rounded-[1px] ring-1 ring-ink/12"
          style={{ backgroundColor: swatch }}
        />
      )}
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

  const href = (p: { mood?: string; spirit?: string; alcohol?: string; flavor?: string; cursor?: string }) => {
    const search = new URLSearchParams();
    if (p.mood) search.set("mood", p.mood);
    if (p.spirit) search.set("spirit", p.spirit);
    if (p.alcohol) search.set("alcohol", p.alcohol);
    if (p.flavor) search.set("flavor", p.flavor);
    if (p.cursor) search.set("cursor", p.cursor);
    const qs = search.toString();
    return localizePath("/gallery", locale) + (qs ? `?${qs}` : "");
  };

  const activeChips = [
    mood ? { label: dict.options.moods[mood].label, removeHref: href({ ...keep, mood: undefined }), swatch: MOOD_COLORS[mood] } : null,
    spirit ? { label: dict.vocab.spirits[spirit], removeHref: href({ ...keep, spirit: undefined }) } : null,
    alcohol ? { label: dict.vocab.alcohol[alcohol], removeHref: href({ ...keep, alcohol: undefined }) } : null,
    flavor ? { label: dict.vocab.flavors[flavor], removeHref: href({ ...keep, flavor: undefined }) } : null,
  ].filter((c): c is { label: string; removeHref: string; swatch?: string } => Boolean(c));

  const axisRows = [
    {
      label: dict.recipe.mood,
      items: [undefined, ...MOODS].map((code) => ({
        key: code ?? "all",
        href: href({ ...keep, mood: code }),
        active: code === mood,
        swatch: code ? MOOD_COLORS[code] : undefined,
        text: code ? dict.options.moods[code].label : dict.gallery.all,
      })),
    },
    {
      label: dict.recipe.strength,
      items: [undefined, ...ALCOHOL_LEVELS].map((code) => ({
        key: code ?? "all",
        href: href({ ...keep, alcohol: code }),
        active: code === alcohol,
        swatch: undefined,
        text: code ? dict.vocab.alcohol[code] : dict.gallery.all,
      })),
    },
    {
      label: dict.recipe.spirit,
      items: [undefined, ...FILTERS].map((code) => ({
        key: code ?? "all",
        href: href({ ...keep, spirit: code }),
        active: code === spirit,
        swatch: undefined,
        text: code ? dict.vocab.spirits[code] : dict.gallery.all,
      })),
    },
    {
      label: dict.recipe.flavor,
      items: [undefined, ...FLAVOR_PROFILES].map((code) => ({
        key: code ?? "all",
        href: href({ ...keep, flavor: code }),
        active: code === flavor,
        swatch: undefined,
        text: code ? dict.vocab.flavors[code] : dict.gallery.all,
      })),
    },
  ];

  const axisLabelWidth = locale === "en" ? "sm:w-24" : "sm:w-16";

  const filterIndex = (
    <div className="divide-y divide-ink/[0.1] border-y border-ink/[0.12]">
      {axisRows.map((row) => (
        <div key={row.label} className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:gap-5">
          <span aria-hidden className={`${axisLabelWidth} eyebrow-mono shrink-0 text-note`}>
            {row.label}
          </span>
          <nav aria-label={row.label} className="flex flex-wrap gap-x-3 gap-y-1">
            {row.items.map((item) => (
              <FilterLink key={item.key} href={item.href} active={item.active} swatch={item.swatch}>
                {item.text}
              </FilterLink>
            ))}
          </nav>
        </div>
      ))}
    </div>
  );

  return (
    <div className="frame pt-10 pb-16 sm:pt-14">
      <header className="flex flex-col gap-5 pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow-mono text-note">{dict.gallery.archiveEyebrow}</p>
          <motion.h1 {...enter(0)} className="headline mt-2 text-ink">
            {dict.gallery.title}
          </motion.h1>
          <motion.p {...enter(1)} className="measure mt-3 text-body text-note">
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

      <motion.div {...enter(2)}>
        <div className="sm:hidden">
          <MobileFilterDisclosure label={dict.gallery.filter} activeCount={activeCount}>
            {filterIndex}
          </MobileFilterDisclosure>
          {activeChips.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeChips.map((chip) => (
                  <Link
                    key={chip.label}
                    href={chip.removeHref}
                    className="relative inline-flex h-7 items-center gap-1.5 rounded-[2px] border border-ink/20 bg-elevated px-2.5 text-xs font-medium text-ink transition-[border-color,scale] duration-[var(--dur-feedback)] active:scale-95 active:duration-[var(--dur-press)]"
                  >
                    <LinkHint />
                    {chip.swatch && <span aria-hidden className="size-2 rounded-[1px]" style={{ backgroundColor: chip.swatch }} />}
                    <span>{chip.label}</span>
                    <X className="size-3 text-note" strokeWidth={1.75} aria-hidden />
                  </Link>
                ))}
              </div>
              {filtered && (
                <Link href={href({})} className="link relative text-xs font-medium">
                  <LinkHint />
                  {dict.gallery.reset}
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="hidden sm:block">
          {filterIndex}
          {filtered && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/[0.1] py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="eyebrow-mono text-note num">{dict.gallery.filter} · {activeCount}</span>
                {activeChips.map((chip) => (
                  <Link
                    key={chip.label}
                    href={chip.removeHref}
                    className="relative inline-flex h-7 items-center gap-1.5 rounded-[2px] border border-ink/18 bg-elevated px-2.5 text-xs font-medium text-ink transition-[border-color,scale] duration-[var(--dur-feedback)] hover:border-ink/45 active:scale-95 active:duration-[var(--dur-press)]"
                  >
                    <LinkHint />
                    {chip.swatch && <span aria-hidden className="size-2 rounded-[1px]" style={{ backgroundColor: chip.swatch }} />}
                    <span>{chip.label}</span>
                    <X className="size-3 text-note" strokeWidth={1.75} aria-hidden />
                  </Link>
                ))}
              </div>
              <Link href={href({})} className="link relative inline-flex items-center text-xs font-medium">
                <LinkHint />
                {dict.gallery.reset}
              </Link>
            </div>
          )}
        </div>
      </motion.div>

      {drinks.length === 0 ? (
        <motion.div
          {...enter(0)}
          className="mt-10 grid items-center gap-10 border border-ink/[0.12] bg-elevated p-8 sm:p-12 lg:grid-cols-12"
        >
          <div className="lg:col-span-6">
            <motion.p {...enter(1)} className="measure text-lead text-ink">{dict.gallery.empty}</motion.p>
            <motion.div {...enter(2)} className="mt-6 flex flex-wrap gap-3">
              <Button render={<Link href={localizePath("/questions", locale)} />}>{dict.nav.shake} →</Button>
              {filtered && <Button variant="secondary" render={<Link href={href({})} />}>{dict.gallery.reset}</Button>}
            </motion.div>
          </div>
          <motion.div
            {...enter(1)}
            className="relative aspect-square w-full max-w-[14rem] justify-self-center lg:col-span-5 lg:col-start-8 lg:justify-self-end"
            style={{ "--plinth-mood": mood ? MOOD_COLORS[mood] : MOOD_COLORS.reflect } as CSSProperties}
          >
            <Image src="/stages/shaker.webp" alt="" fill sizes="(min-width: 1024px) 220px, 50vw" className="specimen p-4 opacity-85" />
          </motion.div>
        </motion.div>
      ) : (
        <GalleryGrid
          locale={locale}
          drinks={drinks}
          initialMyBar={mybar}
          hasMorePages={Boolean(page.nextCursor || page.prevCursor || cursor)}
          dict={{ gallery: dict.gallery, options: dict.options, vocab: dict.vocab, bar: dict.bar }}
        />
      )}

      {(page.nextCursor || page.prevCursor || cursor) && (
        <div className="mt-16 flex items-center justify-between gap-4 border-t border-ink/[0.12] pt-8">
          <div className="flex flex-wrap items-center gap-5">
            {page.prevCursor && (
              <Button variant="secondary" size="lg" render={<Link href={href({ ...keep, cursor: page.prevCursor })} />}>
                <span aria-hidden>←</span> {dict.gallery.prev}
                <LinkHint />
              </Button>
            )}
            {cursor && <Link href={href(keep)} className="link py-2 text-small font-medium">{dict.gallery.first}</Link>}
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
