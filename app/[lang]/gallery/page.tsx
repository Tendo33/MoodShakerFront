import * as motion from "motion/react-client";
import { card, enter } from "@/lib/motion";
import Image from "next/image";
import Link from "next/link";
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
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/coss/card";
import { Specimen } from "@/components/Specimen";
import { Button } from "@/components/action-button";
import { LinkHint } from "@/components/LinkHint";

// Other and none are bases too; without them those drinks could only be found under All.
const FILTERS = [...STOCKABLE_SPIRITS, "other", "none"] as const satisfies readonly (typeof BASE_SPIRITS)[number][];

/**
 * One filter: a square chip of the paper, an ink fill when it is the one in
 * force. The mood row carries its own field colour as a small swatch, so the
 * palette of the home page is still legible here.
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
  /** "All" is the absence of a filter: underlined, never filled. */
  all?: boolean;
  swatch?: string;
  children: React.ReactNode;
}) {
  const state = active
    ? all
      ? "text-ink underline decoration-2 underline-offset-8"
      : "bg-ink text-bone"
    : "text-note hover:bg-surface hover:text-ink";
  return (
    <Link
      href={to}
      aria-current={active ? "page" : undefined}
      className={`relative inline-flex min-h-11 items-center gap-2 px-2 text-body sm:px-2.5 transition-[background-color,color] duration-[var(--dur-feedback)] ease-out ${state}`}
    >
      <LinkHint />
      {swatch && <span aria-hidden className="size-2.5 shrink-0" style={{ backgroundColor: swatch }} />}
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
  const page = await listPublishedDrinks({ mood, spirit, alcohol, flavor, cursor });
  const drinks = page.drinks.map((row) => summarize(row, locale));

  const keep = { mood, spirit, alcohol, flavor };
  const activeCount = [mood, spirit, alcohol, flavor].filter(Boolean).length;
  const filtered = activeCount > 0;

  // A link keeps every filter that is on except the one it changes, and a changed filter starts again from the first page.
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

  const filterRows = (
    <div className="grid gap-y-2 sm:gap-y-1">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-x-5">
        <span aria-hidden className="edge w-20 shrink-0 text-note">{dict.recipe.mood}</span>
        <nav aria-label={dict.recipe.mood} className="flex flex-wrap gap-x-1 gap-y-0.5 sm:gap-x-1.5 sm:gap-y-1">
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
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-x-5">
        <span aria-hidden className="edge w-20 shrink-0 text-note">{dict.recipe.spirit}</span>
        <nav aria-label={dict.recipe.spirit} className="flex flex-wrap gap-x-1 gap-y-0.5 sm:gap-x-1.5 sm:gap-y-1">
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
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-x-5">
        <span aria-hidden className="edge w-20 shrink-0 text-note">{dict.recipe.strength}</span>
        <nav aria-label={dict.recipe.strength} className="flex flex-wrap gap-x-1 gap-y-0.5 sm:gap-x-1.5 sm:gap-y-1">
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
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-x-5">
        <span aria-hidden className="edge w-20 shrink-0 text-note">{dict.recipe.flavor}</span>
        <nav aria-label={dict.recipe.flavor} className="flex flex-wrap gap-x-1 gap-y-0.5 sm:gap-x-1.5 sm:gap-y-1">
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
    <div className="frame">
      <header className="grid gap-6 pt-6 lg:grid-cols-12 lg:items-end">
        <motion.h1 {...enter(0)} className="title lg:col-span-7">{dict.gallery.title}</motion.h1>
        <motion.p {...enter(1)} className="max-w-[36ch] text-lead lg:col-span-5 lg:col-start-8 lg:pb-1">{dict.gallery.lede}</motion.p>
      </header>

      {/* Four axes, each named: collapsed behind one tonal bar on phones so the
          first row of drinks stays above the fold even after picking a filter. */}
      <motion.div {...enter(2)} className="mt-8">
        <div className="sm:hidden">
          <div className="flex items-start justify-between gap-3">
            <details className="group flex-1 bg-surface">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3.5 text-body font-medium text-ink [&::-webkit-details-marker]:hidden">
                <span className="inline-flex items-center gap-2">
                  <span>{dict.gallery.filter}</span>
                  {activeCount > 0 && (
                    <span className="edge num bg-ink px-1.5 py-0.5 text-bone">{activeCount}</span>
                  )}
                </span>
                <span aria-hidden className="edge text-note group-open:hidden">+</span>
                <span aria-hidden className="edge hidden text-note group-open:inline">−</span>
              </summary>
              <div className="px-3.5 pt-1 pb-3.5">
                {filterRows}
              </div>
            </details>
            {filtered && (
              <Link href={href({})} className="link inline-flex min-h-11 shrink-0 items-center px-2 text-note hover:text-ink">
                {dict.gallery.reset}
              </Link>
            )}
          </div>
        </div>

        <div className="hidden sm:block">
          {filterRows}
          {filtered && (
            <div className="mt-3 flex items-center gap-3 pt-1">
              <span className="edge num text-note">
                {dict.gallery.filter} · {activeCount}
              </span>
              <Link href={href({})} className="link inline-flex min-h-11 items-center text-note hover:text-ink">
                {dict.gallery.reset}
              </Link>
            </div>
          )}
        </div>
      </motion.div>

      {drinks.length === 0 ? (
        // A blank slip: the filter is still on the desk, so its field keeps its
        // colour and the shaker stands on it, empty. The way out is beside it.
        <motion.div
          {...enter(0)}
          className="section-gap grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-8"
        >
          <div className="lg:col-span-6">
            <p aria-hidden className="edge num text-note">No. — — — —</p>
            <motion.p {...enter(1)} className="measure mt-4 text-lead">{dict.gallery.empty}</motion.p>
            <motion.div {...enter(2)} className="mt-8 flex flex-wrap gap-2">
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
          <motion.div {...enter(1)}
            className="relative aspect-square w-full max-w-[22rem] justify-self-end transition-colors duration-[var(--dur-field)] ease-out lg:col-span-5 lg:col-start-8"
            style={{ backgroundColor: mood ? MOOD_COLORS[mood] : undefined }}
          >
            <div className="absolute inset-[6%] opacity-60">
              <Image src="/stages/shaker.webp" alt="" fill sizes="(min-width: 1024px) 40vw, 100vw" className="specimen" />
            </div>
          </motion.div>
        </motion.div>
      ) : (
        // No frame around the card: the specimen's own field is the boundary.
        // The name and the facts sit under it, on the paper, like a label.
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
          {drinks.map((drink, index) => {
            const meta = [
              dict.vocab.spirits[drink.baseSpirit],
              dict.vocab.alcohol[drink.alcoholLevel],
              drink.mood ? dict.options.moods[drink.mood].label : null,
            ]
              .filter((part): part is string => Boolean(part))
              .join(" · ");
            return (
              <motion.li
                key={drink.slug}
                {...card(index % 4)}
                className="min-w-0"
              >
                <Link href={localizePath(`/cocktail/${drink.slug}`, locale)} className="group block h-full">
                  <Card className="h-full gap-0 overflow-visible rounded-none border-0 bg-transparent shadow-none before:hidden">
                    <Specimen
                      src={drink.thumbnailUrl}
                      alt={drink.name}
                      mood={drink.mood}
                      transitionName={`drink-${drink.slug}`}
                      sizes="(min-width: 768px) 25vw, 50vw"
                      priority={index < 4}
                      className="aspect-[4/5]"
                    />
                    <CardHeader className="flex flex-1 flex-col gap-1 px-0 pt-3 pb-0">
                      <CardTitle className="caption w-fit text-balance underline-offset-4 group-hover:underline" render={<h2 />}>
                        {drink.name}
                      </CardTitle>
                      <CardDescription className="edge mt-auto text-note">{meta}</CardDescription>
                    </CardHeader>
                  </Card>
                </Link>
              </motion.li>
            );
          })}
        </ul>
      )}

      {(page.nextCursor || page.prevCursor || cursor) && (
        <div className="section-gap flex items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {page.prevCursor && (
              <Button variant="secondary" render={<Link href={href({ ...keep, cursor: page.prevCursor })} />}>
                <span aria-hidden>←</span> {dict.gallery.prev}
                <LinkHint />
              </Button>
            )}
            {cursor && (
              <Link href={href(keep)} className="link py-2">
                {dict.gallery.first}
              </Link>
            )}
          </div>
          {page.nextCursor && (
            <Button variant="secondary" render={<Link href={href({ ...keep, cursor: page.nextCursor })} />}>
              {dict.gallery.next} <span className="arrow" aria-hidden>→</span>
              <LinkHint />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
