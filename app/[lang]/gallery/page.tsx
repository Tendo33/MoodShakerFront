import * as motion from "motion/react-client";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/action-button";
import { GalleryGrid } from "@/components/GalleryGrid";
import { LinkHint } from "@/components/LinkHint";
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
      className={`relative inline-flex min-h-7.5 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] whitespace-nowrap transition-[background-color,color,box-shadow,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.96] active:duration-[var(--dur-press)] ${
        active ? "bg-ink font-medium text-white shadow-[0_2px_6px_rgba(0,0,0,0.14)]" : "text-note hover:bg-surface hover:text-ink"
      }`}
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
  return pageMetadata({ locale, path: "/gallery", title: dict.meta.galleryTitle, description: dict.meta.galleryDescription });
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

  const axisLabelWidth = locale === "en" ? "sm:w-20" : "sm:w-14";

  const filterIndex = (
    <div className="divide-y divide-black/[0.06]">
      {axisRows.map((row, idx) => (
        <div
          key={row.label}
          className={`flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4 ${
            idx === 0 ? "pb-2" : idx === axisRows.length - 1 ? "pt-2" : "py-2"
          }`}
        >
          <span aria-hidden className={`${axisLabelWidth} shrink-0 text-xs font-semibold text-note`}>{row.label}</span>
          <nav aria-label={row.label} className="flex flex-wrap gap-1">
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
    <div className="frame pt-7 pb-12 sm:pt-9">
      <header className="flex flex-col gap-4 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <motion.h1 {...enter(0)} className="title max-w-4xl text-ink">
          <span>{dict.gallery.title}{locale === "cn" ? "。" : "."}</span>{" "}
          <span className="text-note">{dict.gallery.lede}</span>
        </motion.h1>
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
          <details className="group w-full rounded-[22px] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04]">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-small font-medium text-ink [&::-webkit-details-marker]:hidden">
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="size-4 text-note" strokeWidth={1.65} aria-hidden />
                <span>{dict.gallery.filter}</span>
                {activeCount > 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white num">{activeCount}</span>}
              </span>
              <span aria-hidden className="text-base text-note group-open:hidden">+</span>
              <span aria-hidden className="hidden text-base text-note group-open:inline">−</span>
            </summary>
            <div className="border-t border-black/[0.06] px-4 pt-4 pb-5">{filterIndex}</div>
          </details>
          {activeChips.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeChips.map((chip) => (
                  <Link key={chip.label} href={chip.removeHref} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-ink shadow-[0_1px_3px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.05]">
                    {chip.swatch && <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: chip.swatch }} />}
                    <span>{chip.label}</span>
                    <X className="size-3 text-note" strokeWidth={2} aria-hidden />
                  </Link>
                ))}
              </div>
              {filtered && <Link href={href({})} className="link text-xs font-medium">{dict.gallery.reset}</Link>}
            </div>
          )}
        </div>

        <div className="hidden rounded-[22px] bg-white px-5 py-3.5 shadow-[0_2px_14px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] sm:block">
          {filterIndex}
          {filtered && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-note num">{dict.gallery.filter} · {activeCount}</span>
                {activeChips.map((chip) => (
                  <Link key={chip.label} href={chip.removeHref} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-desk">
                    {chip.swatch && <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: chip.swatch }} />}
                    <span>{chip.label}</span>
                    <X className="size-3 text-note" strokeWidth={2} aria-hidden />
                  </Link>
                ))}
              </div>
              <Link href={href({})} className="link inline-flex items-center text-small font-medium">{dict.gallery.reset}</Link>
            </div>
          )}
        </div>
      </motion.div>

      {drinks.length === 0 ? (
        <motion.div {...enter(0)} className="mt-10 grid items-center gap-10 rounded-[28px] bg-white p-8 shadow-[0_2px_14px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] sm:p-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <motion.p {...enter(1)} className="measure text-lead text-ink">{dict.gallery.empty}</motion.p>
            <motion.div {...enter(2)} className="mt-6 flex flex-wrap gap-3">
              <Button render={<Link href={localizePath("/questions", locale)} />}>{dict.nav.shake}</Button>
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
          dict={{ gallery: dict.gallery, options: dict.options, vocab: dict.vocab, bar: dict.bar }}
        />
      )}

      {(page.nextCursor || page.prevCursor || cursor) && (
        <div className="mt-14 flex items-center justify-between gap-4 border-t border-black/[0.08] pt-8">
          <div className="flex flex-wrap items-center gap-4">
            {page.prevCursor && (
              <Button variant="secondary" size="lg" render={<Link href={href({ ...keep, cursor: page.prevCursor })} />}>
                <span aria-hidden>‹</span> {dict.gallery.prev}
                <LinkHint />
              </Button>
            )}
            {cursor && <Link href={href(keep)} className="link py-2 text-small font-medium">{dict.gallery.first}</Link>}
          </div>
          {page.nextCursor && (
            <Button variant="secondary" size="lg" render={<Link href={href({ ...keep, cursor: page.nextCursor })} />}>
              {dict.gallery.next} <span className="arrow" aria-hidden>›</span>
              <LinkHint />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
