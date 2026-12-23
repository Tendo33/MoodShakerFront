import Link from "next/link";
import { Menu } from "@/components/Menu";
import { MoreFilters } from "@/components/MoreFilters";
import { Button } from "@/components/ui/button";
import { FilterLink } from "@/components/ui/filter-link";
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
} from "@/lib/domain/vocabulary";
import { isLocale, localizePath, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { summarize } from "@/lib/summaries";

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
  const t = dict.gallery;

  const chosen = {
    mood: isMood(query.mood) ? query.mood : undefined,
    alcohol: isAlcoholLevel(query.alcohol) ? query.alcohol : undefined,
    spirit: isBaseSpirit(query.spirit) ? query.spirit : undefined,
    flavor: isFlavorProfile(query.flavor) ? query.flavor : undefined,
  };
  const cursor = typeof query.cursor === "string" ? query.cursor : undefined;
  const page = await listPublishedDrinks({ ...chosen, cursor });
  const filters: Record<string, string> = {};
  for (const [name, value] of Object.entries(chosen)) if (value) filters[name] = value;

  const href = (change: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    for (const [name, value] of Object.entries({ ...filters, ...change })) if (value) search.set(name, value);
    return localizePath("/gallery", locale) + (search.size ? `?${search}` : "");
  };
  const row = <T extends string>(name: keyof typeof chosen, codes: readonly T[], labels: Record<T, string>) => [
    { code: undefined, label: t.all, href: href({ [name]: undefined }), current: !chosen[name] },
    ...codes.map((code) => ({ code, label: labels[code], href: href({ [name]: code }), current: chosen[name] === code })),
  ];
  const finer = [
    { label: dict.recipe.strength, items: row("alcohol", ALCOHOL_LEVELS, dict.vocab.alcohol) },
    { label: dict.recipe.spirit, items: row("spirit", BASE_SPIRITS, dict.vocab.spirits) },
    { label: dict.recipe.flavor, items: row("flavor", FLAVOR_PROFILES, dict.vocab.flavors) },
  ];
  const finerChosen = [
    chosen.alcohol && dict.vocab.alcohol[chosen.alcohol],
    chosen.spirit && dict.vocab.spirits[chosen.spirit],
    chosen.flavor && dict.vocab.flavors[chosen.flavor],
  ].filter(Boolean);
  const moodLabels = Object.fromEntries(MOODS.map((mood) => [mood, dict.options.moods[mood].label])) as Record<(typeof MOODS)[number], string>;

  return (
    <div data-room={chosen.mood} className="px-(--pad) pt-24 pb-20 max-[760px]:pt-18">
      <h1 className="text-page">{t.title}</h1>
      <nav aria-label={t.moods} className="doors mt-5 max-[760px]:mt-3">
        {row("mood", MOODS, moodLabels).map((item) => (
          <Link key={item.href} href={item.href} data-mood={item.code} aria-current={item.current || undefined} className={item.code ? undefined : "paper"}>{item.label}</Link>
        ))}
      </nav>

      <MoreFilters label={t.more} chosen={finerChosen.length > 0 ? (locale === "cn" ? `：${finerChosen.join("、")}` : `: ${finerChosen.join(", ")}`) : ""}>
        {finer.map((axis) => (
          <nav key={axis.label} aria-label={axis.label} className="grid grid-cols-[6em_minmax(0,1fr)] items-start border-t border-rule py-1.5 max-[760px]:grid-cols-1">
            <span aria-hidden className="pt-2.5 font-semibold">{axis.label}</span>
            <div className="-mx-3 flex flex-wrap">
              {axis.items.map((item) => (
                <FilterLink key={item.href} href={item.href} current={item.current}>{item.label}</FilterLink>
              ))}
            </div>
          </nav>
        ))}
      </MoreFilters>
      {finerChosen.length > 0 && (
        <Button variant="link" size="inline" render={<Link href={localizePath("/gallery", locale)} />}>{t.reset}</Button>
      )}

      <Menu
        // A different set of filters is a different menu; its search and pages start over.
        key={href({ cursor })}
        locale={locale}
        page={{ drinks: page.drinks.map((drink) => summarize(drink, locale)), nextCursor: page.nextCursor, total: page.total }}
        filters={filters}
        nextHref={page.nextCursor && href({ cursor: page.nextCursor })}
        startWithMyBar={query.mybar === "1"}
        dict={{ gallery: t, options: dict.options, vocab: dict.vocab, bar: dict.bar, surprise: dict.surprise }}
      />
      {cursor && (
        <p className="mt-6 flex gap-6">
          {page.prevCursor && <Button variant="link" size="inline" render={<Link href={href({ cursor: page.prevCursor })} />}>{t.prev}</Button>}
          <Button variant="link" size="inline" render={<Link href={href({})} />}>{t.first}</Button>
        </p>
      )}
    </div>
  );
}
