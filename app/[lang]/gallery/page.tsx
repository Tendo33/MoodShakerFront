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

// Other and none are bases too; without them those drinks could only be found under All.
const FILTERS = [...STOCKABLE_SPIRITS, "other", "none"] as const satisfies readonly (typeof BASE_SPIRITS)[number][];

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
  const filtered = Boolean(mood || spirit || alcohol || flavor);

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

  return (
    <div className="frame">
      <header className="grid gap-6 pt-6 lg:grid-cols-12 lg:items-end">
        <motion.h1 {...enter(0)} className="title lg:col-span-7">{dict.gallery.title}</motion.h1>
        <motion.p {...enter(1)} className="max-w-[36ch] text-lead lg:col-span-5 lg:justify-self-end lg:pb-3">{dict.gallery.lede}</motion.p>
      </header>

      {/* Two axes, two rows, each named: without the labels both rows open with
          "全部" and the page asks the guest to guess which is which. */}
      <motion.div {...enter(2)} className="mt-14 grid gap-y-1">
        <div className="flex items-baseline gap-x-5">
          <span aria-hidden className="edge w-20 shrink-0 text-note">{dict.recipe.mood}</span>
          <nav aria-label={dict.recipe.mood} className="flex flex-wrap gap-x-5 text-body">
            {[undefined, ...MOODS].map((code) => {
              const active = code === mood;
              return (
                <Link
                  key={code ?? "all"}
                  href={href({ ...keep, mood: code })}
                  aria-current={active ? "page" : undefined}
                  className={`nav-link ${active ? "text-ink" : "text-note hover:text-ink"}`}
                >
                  {code ? dict.options.moods[code].label : dict.gallery.all}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-baseline gap-x-5">
          <span aria-hidden className="edge w-20 shrink-0 text-note">{dict.recipe.spirit}</span>
          <nav aria-label={dict.recipe.spirit} className="flex flex-wrap gap-x-5 text-body">
            {[undefined, ...FILTERS].map((code) => {
              const active = code === spirit;
              return (
                <Link
                  key={code ?? "all"}
                  href={href({ ...keep, spirit: code })}
                  aria-current={active ? "page" : undefined}
                  className={`nav-link ${active ? "text-ink" : "text-note hover:text-ink"}`}
                >
                  {code ? dict.vocab.spirits[code] : dict.gallery.all}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-baseline gap-x-5">
          <span aria-hidden className="edge w-20 shrink-0 text-note">{dict.recipe.strength}</span>
          <nav aria-label={dict.recipe.strength} className="flex flex-wrap gap-x-5 text-body">
            {[undefined, ...ALCOHOL_LEVELS].map((code) => {
              const active = code === alcohol;
              return (
                <Link
                  key={code ?? "all"}
                  href={href({ ...keep, alcohol: code })}
                  aria-current={active ? "page" : undefined}
                  className={`nav-link ${active ? "text-ink" : "text-note hover:text-ink"}`}
                >
                  {code ? dict.vocab.alcohol[code] : dict.gallery.all}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-baseline gap-x-5">
          <span aria-hidden className="edge w-20 shrink-0 text-note">{dict.recipe.flavor}</span>
          <nav aria-label={dict.recipe.flavor} className="flex flex-wrap gap-x-5 text-body">
            {[undefined, ...FLAVOR_PROFILES].map((code) => {
              const active = code === flavor;
              return (
                <Link
                  key={code ?? "all"}
                  href={href({ ...keep, flavor: code })}
                  aria-current={active ? "page" : undefined}
                  className={`nav-link ${active ? "text-ink" : "text-note hover:text-ink"}`}
                >
                  {code ? dict.vocab.flavors[code] : dict.gallery.all}
                </Link>
              );
            })}
          </nav>
        </div>
      </motion.div>

      {drinks.length === 0 ? (
        // A blank slip: the filter is still on the desk, so its field keeps its
        // colour and the shaker stands on it, empty. The way out is beside it.
        <motion.div
          {...enter(0)}
          className="mt-12 grid gap-10 border-t border-ink/12 pt-12 lg:grid-cols-12 lg:items-center lg:gap-8"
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
            className="relative aspect-[16/10] transition-colors duration-[var(--dur-field)] ease-out lg:col-span-6 lg:aspect-[5/4]"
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
        <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
          {drinks.map((drink, index) => {
            const meta = [
              dict.vocab.spirits[drink.baseSpirit],
              dict.vocab.alcohol[drink.alcoholLevel],
              drink.mood ? dict.options.moods[drink.mood].label : null,
            ]
              .filter((part): part is string => Boolean(part))
              .join(" · ");
            return (
              <motion.li key={drink.slug} {...card(index % 4)} className="min-w-0">
                <Link href={localizePath(`/cocktail/${drink.slug}`, locale)} className="group block h-full">
                  <Card className="h-full gap-0 overflow-visible rounded-none border-0 bg-transparent shadow-none before:hidden">
                    <Specimen
                      src={drink.thumbnailUrl}
                      alt={drink.name}
                      mood={drink.mood}
                      sizes="(min-width: 768px) 25vw, 50vw"
                      priority={index < 4}
                      className="aspect-[4/5]"
                    />
                    <CardHeader className="flex flex-1 flex-col gap-1 px-0 pt-4 pb-0">
                      <CardTitle className="w-fit text-balance text-[1.0625rem] leading-snug font-medium tracking-[-0.01em] underline-offset-4 group-hover:underline" render={<h2 />}>
                        {drink.name}
                      </CardTitle>
                      <CardDescription className="mt-auto text-pretty text-small text-note">{meta}</CardDescription>
                    </CardHeader>
                  </Card>
                </Link>
              </motion.li>
            );
          })}
        </ul>
      )}

      {(page.nextCursor || page.prevCursor || cursor) && (
        <div className="mt-20 flex items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {page.prevCursor && (
              <Button variant="secondary" render={<Link href={href({ ...keep, cursor: page.prevCursor })} />}>
                <span aria-hidden>←</span> {dict.gallery.prev}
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
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
