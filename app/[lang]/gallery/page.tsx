import Link from "next/link";
import { Menu } from "@/components/Menu";
import { MenuRoom } from "@/components/MenuRoom";
import { Button } from "@/components/ui/button";
import { listPublishedDrinks } from "@/lib/db/drinks";
import { getDictionary } from "@/lib/dictionaries";
import { isAlcoholLevel, isBaseSpirit, isFlavorProfile, isMood } from "@/lib/domain/vocabulary";
import { isLocale, type Locale } from "@/lib/i18n";
import { menuHref } from "@/lib/menu-href";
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

  return (
    <MenuRoom locale={locale} chosen={chosen} dict={{ gallery: t, recipe: dict.recipe, options: dict.options, vocab: dict.vocab }}>
      <Menu
        // Another page of it is another list. Other filters are not: what was typed and sorted by stays.
        key={cursor}
        locale={locale}
        page={{ drinks: page.drinks.map((drink) => summarize(drink, locale)), nextCursor: page.nextCursor, total: page.total }}
        filters={filters}
        nextHref={page.nextCursor && menuHref(locale, { ...chosen, cursor: page.nextCursor })}
        startWithMyBar={query.mybar === "1"}
        dict={{ gallery: t, options: dict.options, vocab: dict.vocab, bar: dict.bar, surprise: dict.surprise }}
      />
      {cursor && (
        <p className="mt-6 flex gap-6">
          {page.prevCursor && <Button variant="link" size="inline" render={<Link href={menuHref(locale, { ...chosen, cursor: page.prevCursor })} />}>{t.prev}</Button>}
          <Button variant="link" size="inline" render={<Link href={menuHref(locale, chosen)} />}>{t.first}</Button>
        </p>
      )}
    </MenuRoom>
  );
}
