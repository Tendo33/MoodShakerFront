import * as motion from "motion/react-client";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/action-button";
import { GalleryFacetToggle } from "@/components/GalleryFacetToggle";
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
import { MOOD_COLORS, MOOD_DOTS } from "@/lib/moods";
import { enter } from "@/lib/motion";
import { pageMetadata } from "@/lib/seo";
import { summarize } from "@/lib/summaries";

const FILTERS = [...STOCKABLE_SPIRITS, "other", "none"] as const satisfies readonly (typeof BASE_SPIRITS)[number][];

function FilterLink({
  href: to,
  active,
  isAll = false,
  dot,
  children,
}: {
  href: string;
  active: boolean;
  isAll?: boolean;
  dot?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={to}
      aria-current={active ? "page" : undefined}
      className={`relative inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] whitespace-nowrap transition-[background-color,color,box-shadow,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.97] ${
        active
          ? isAll
            ? "bg-white font-semibold text-ink shadow-[0_1px_2px_rgba(11,11,13,0.06),0_0_0_1px_rgba(11,11,13,0.06)]"
            : "bg-ink font-semibold text-white"
          : "text-note hover:bg-white/75 hover:text-ink"
      }`}
    >
      <LinkHint />
      {dot && (
        <span
          aria-hidden
          className="size-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: dot }}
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
    mood ? { label: dict.options.moods[mood].label, removeHref: href({ ...keep, mood: undefined }), dot: MOOD_DOTS[mood] } : null,
    spirit ? { label: dict.vocab.spirits[spirit], removeHref: href({ ...keep, spirit: undefined }) } : null,
    alcohol ? { label: dict.vocab.alcohol[alcohol], removeHref: href({ ...keep, alcohol: undefined }) } : null,
    flavor ? { label: dict.vocab.flavors[flavor], removeHref: href({ ...keep, flavor: undefined }) } : null,
  ].filter((c): c is { label: string; removeHref: string; dot?: string } => Boolean(c));

  const axisRows = [
    {
      label: dict.recipe.mood,
      items: [undefined, ...MOODS].map((code) => ({
        key: code ?? "all",
        href: href({ ...keep, mood: code }),
        active: code === mood,
        dot: code ? MOOD_DOTS[code] : undefined,
        text: code ? dict.options.moods[code].label : dict.gallery.all,
      })),
    },
    {
      label: dict.recipe.strength,
      items: [undefined, ...ALCOHOL_LEVELS].map((code) => ({
        key: code ?? "all",
        href: href({ ...keep, alcohol: code }),
        active: code === alcohol,
        dot: undefined,
        text: code ? dict.vocab.alcohol[code] : dict.gallery.all,
      })),
    },
    {
      label: dict.recipe.spirit,
      items: [undefined, ...FILTERS].map((code) => ({
        key: code ?? "all",
        href: href({ ...keep, spirit: code }),
        active: code === spirit,
        dot: undefined,
        text: code ? dict.vocab.spirits[code] : dict.gallery.all,
      })),
    },
    {
      label: dict.recipe.flavor,
      items: [undefined, ...FLAVOR_PROFILES].map((code) => ({
        key: code ?? "all",
        href: href({ ...keep, flavor: code }),
        active: code === flavor,
        dot: undefined,
        text: code ? dict.vocab.flavors[code] : dict.gallery.all,
      })),
    },
  ];

  // Curated Cosmos Theme Triptych Clusters on the default unfiltered Explore view
  const pictured = drinks.filter((d) => d.imageUrl);
  const pickThree = (matches: typeof pictured) => {
    const picked = matches.slice(0, 3);
    if (picked.length < 3) {
      const seen = new Set(picked.map((d) => d.slug));
      for (const fallback of pictured) {
        if (!seen.has(fallback.slug)) {
          picked.push(fallback);
          seen.add(fallback.slug);
          if (picked.length === 3) break;
        }
      }
    }
    return picked;
  };
  const clusters =
    !filtered && !cursor && pictured.length >= 6
      ? [
          {
            title: locale === "cn" ? "下班后的清爽第一口" : "Crisp after work",
            sub: locale === "cn" ? "低度与无酒精" : "Light & zero-proof",
            href: href({ alcohol: "low" }),
            items: pickThree(pictured.filter((d) => d.alcoholLevel === "none" || d.alcoholLevel === "low")),
          },
          {
            title: locale === "cn" ? "深夜慢饮 · 烈酒经典" : "Late night classics",
            sub: locale === "cn" ? "威士忌与白兰地" : "Spirit-forward pours",
            href: href({ mood: "reflect" }),
            items: pickThree(
              pictured.filter(
                (d) =>
                  d.mood === "reflect" ||
                  d.alcoholLevel === "high" ||
                  d.baseSpirit === "whiskey" ||
                  d.baseSpirit === "brandy",
              ),
            ),
          },
          {
            title: locale === "cn" ? "日落果香与起泡" : "Sunset fruit & fizz",
            sub: locale === "cn" ? "浪漫与庆祝" : "Romantic & sparkling",
            href: href({ mood: "romantic" }),
            items: pickThree(pictured.filter((d) => d.mood === "romantic" || d.mood === "celebrate")),
          },
          {
            title: locale === "cn" ? "醒神辛香 · 柑橘与姜" : "Bright citrus & spice",
            sub: locale === "cn" ? "清爽提神" : "Spark & crisp",
            href: href({ mood: "spark" }),
            items: pickThree(pictured.filter((d) => d.mood === "spark" || d.mood === "unwind")),
          },
        ].filter((c) => c.items.length === 3)
      : [];

  const axisLabelWidth = locale === "en" ? "sm:w-20" : "sm:w-14";
  const [moodRow, ...secondaryAxisRows] = axisRows;
  const secondaryActiveCount = [spirit, alcohol, flavor].filter(Boolean).length;

  const filterIndex = (
    <div className="divide-y divide-ink/[0.06] rounded-[18px] border border-ink/[0.08] bg-white px-3.5 py-1.5 sm:px-4">
      {axisRows.map((row) => (
        <div key={row.label} className="flex flex-col gap-1.5 py-2 sm:flex-row sm:items-center sm:gap-4">
          <span aria-hidden className={`${axisLabelWidth} eyebrow-mono shrink-0 text-note/80`}>
            {row.label}
          </span>
          <nav aria-label={row.label} className="flex flex-wrap gap-1">
            {row.items.map((item) => (
              <FilterLink
                key={item.key}
                href={item.href}
                active={item.active}
                isAll={item.key === "all"}
                dot={item.dot}
              >
                {item.text}
              </FilterLink>
            ))}
          </nav>
        </div>
      ))}
    </div>
  );

  const desktopMoodRail = (
    <nav aria-label={moodRow.label} className="no-scrollbar flex items-center gap-1 overflow-x-auto">
      {moodRow.items.map((item) => (
        <FilterLink
          key={item.key}
          href={item.href}
          active={item.active}
          isAll={item.key === "all"}
          dot={item.dot}
        >
          {item.text}
        </FilterLink>
      ))}
    </nav>
  );

  const desktopSecondaryFacets = secondaryAxisRows.map((row) => (
    <div key={row.label} className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:gap-5">
      <span aria-hidden className={`${axisLabelWidth} eyebrow-mono shrink-0 text-note/75`}>
        {row.label}
      </span>
      <nav aria-label={row.label} className="flex flex-wrap gap-1">
        {row.items.map((item) => (
          <FilterLink
            key={item.key}
            href={item.href}
            active={item.active}
            isAll={item.key === "all"}
            dot={item.dot}
          >
            {item.text}
          </FilterLink>
        ))}
      </nav>
    </div>
  ));

  return (
    <div className="frame pt-8 pb-20 sm:pt-12">
      <header className="flex flex-col gap-4 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow-mono text-note/75">
            {locale === "cn" ? "COCKTAIL ARCHIVE · 在架典藏" : "COCKTAIL ARCHIVE"}
          </p>
          <motion.h1 {...enter(0)} className="title mt-2 text-ink">
            {dict.gallery.title}
          </motion.h1>
          <motion.p {...enter(1)} className="measure mt-2 text-small text-note sm:text-body">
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
                    className="relative inline-flex h-7 items-center gap-1.5 rounded-full border border-ink/[0.08] bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-surface"
                  >
                    <LinkHint />
                    {chip.dot && <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: chip.dot }} />}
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
          <GalleryFacetToggle
            label={locale === "cn" ? "基酒 · 风味筛选" : "Refine"}
            activeSecondaryCount={secondaryActiveCount}
            moodRail={desktopMoodRail}
            secondaryFacets={desktopSecondaryFacets}
          />
          {filtered && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="eyebrow-mono text-note num">{dict.gallery.filter} · {activeCount}</span>
                {activeChips.map((chip) => (
                  <Link
                    key={chip.label}
                    href={chip.removeHref}
                    className="relative inline-flex h-7 items-center gap-1.5 rounded-full border border-ink/[0.08] bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-surface"
                  >
                    <LinkHint />
                    {chip.dot && <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: chip.dot }} />}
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

      {/* Cosmos Curated Theme Triptych Clusters */}
      {clusters.length > 0 && (
        <section className="mt-8" aria-label={locale === "cn" ? "精选主题合集" : "Curated clusters"}>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-editorial text-[1.25rem] font-medium text-ink">
              {locale === "cn" ? "精选主题合集" : "Curated clusters"}
            </h2>
            <span className="eyebrow-mono text-note/75">{clusters.length} COLLECTIONS</span>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {clusters.map((cluster, idx) => (
              <Link key={cluster.title} href={cluster.href} className="group block">
                <div className="grid h-[146px] grid-cols-3 gap-[2px] overflow-hidden rounded-[20px] border border-ink/[0.07] bg-white p-[3px] shadow-[0_1px_2px_rgba(18,18,16,0.03)] transition-[transform,box-shadow,border-color] duration-300 ease-out group-hover:-translate-y-0.5 group-hover:border-ink/[0.12] group-hover:shadow-[0_16px_36px_-12px_rgba(18,18,16,0.1)]">
                  {cluster.items.map((item, paneIdx) => (
                    <div
                      key={`${cluster.title}-${item.slug}`}
                      className={`relative flex items-center justify-center p-2.5 ${
                        paneIdx === 0 ? "rounded-l-[16px]" : paneIdx === 2 ? "rounded-r-[16px]" : ""
                      }`}
                      style={{ backgroundColor: MOOD_COLORS[item.mood ?? "reflect"] }}
                    >
                      {item.imageUrl && (
                        <div className="relative h-[86%] w-full">
                          <Image
                            src={item.imageUrl}
                            alt=""
                            fill
                            loading="eager"
                            quality={85}
                            sizes="120px"
                            className="specimen transition-transform duration-300 ease-out group-hover:scale-105"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-2.5 flex items-baseline justify-between gap-2 px-0.5">
                  <p className="font-editorial text-[1.03125rem] font-medium text-ink">{cluster.title}</p>
                  <span className="font-mono text-[10px] tracking-[0.08em] text-note/70 num">0{idx + 1}</span>
                </div>
                <p className="mt-0.5 px-0.5 text-xs text-note">{cluster.sub}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {drinks.length === 0 ? (
        <motion.div
          {...enter(0)}
          className="mt-10 grid items-center gap-10 rounded-[24px] bg-surface p-8 sm:p-12 lg:grid-cols-12"
        >
          <div className="lg:col-span-6">
            <motion.p {...enter(1)} className="measure text-lead font-medium text-ink">{dict.gallery.empty}</motion.p>
            <motion.div {...enter(2)} className="mt-6 flex flex-wrap gap-3">
              <Button render={<Link href={localizePath("/questions", locale)} />}>
                <span>{dict.nav.shake}</span>
                <ArrowRight className="size-4 arrow" strokeWidth={1.75} aria-hidden />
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
          activeFacets={keep}
          dict={{ gallery: dict.gallery, options: dict.options, vocab: dict.vocab, bar: dict.bar }}
        />
      )}

      {(page.nextCursor || page.prevCursor || cursor) && (
        <div className="mt-14 flex items-center justify-between gap-4 border-t border-ink/[0.08] pt-8">
          <div className="flex flex-wrap items-center gap-4">
            {page.prevCursor && (
              <Button variant="secondary" size="lg" render={<Link href={href({ ...keep, cursor: page.prevCursor })} />}>
                <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden />
                <span>{dict.gallery.prev}</span>
                <LinkHint />
              </Button>
            )}
            {cursor && (
              <Link href={href(keep)} className="link py-2 text-small font-medium">
                {dict.gallery.first}
              </Link>
            )}
          </div>
          {page.nextCursor && (
            <Button variant="secondary" size="lg" render={<Link href={href({ ...keep, cursor: page.nextCursor })} />}>
              <span>{dict.gallery.next}</span>
              <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
              <LinkHint />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
