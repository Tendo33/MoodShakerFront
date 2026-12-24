import Link from "next/link";
import { LinkPending } from "@/components/LinkPending";
import { MoodRoom, type RoomDrink } from "@/components/MoodRoom";
import { RecentDrinks } from "@/components/RecentDrinks";
import { ShelfGlass } from "@/components/ShelfGlass";
import { Button } from "@/components/ui/button";
import { listPublishedDrinks } from "@/lib/db/drinks";
import { getDictionary } from "@/lib/dictionaries";
import type { Mood } from "@/lib/domain/vocabulary";
import { drinkLine } from "@/lib/drink-line";
import { isLocale, localizePath, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { orEmpty, roomDrinks, summarize } from "@/lib/summaries";

const ON_THE_BAR = 12;

export async function generateMetadata({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : "cn";
  const dict = getDictionary(locale);
  return pageMetadata({
    locale,
    path: "/",
    title: dict.meta.homeTitle,
    description: dict.meta.homeDescription,
    absoluteTitle: true,
  });
}

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const locale = lang as Locale;
  const dict = getDictionary(locale);
  const rows = await orEmpty(listPublishedDrinks({ limit: 48 }).then((page) => page.drinks), "home");
  const rooms: Partial<Record<Mood, RoomDrink>> = {};
  for (const [mood, row] of roomDrinks(rows)) {
    const { slug, name, imageUrl } = summarize(row, locale);
    rooms[mood] = { slug, name, imageUrl: imageUrl! };
  }
  const drinks = rows.filter((row) => row.imageUrl).slice(0, ON_THE_BAR).map((row) => summarize(row, locale));
  const gallery = localizePath("/gallery", locale);

  return (
    <>
      <MoodRoom locale={locale} drinks={rooms} dict={{ home: dict.home, options: dict.options }} />
      <RecentDrinks locale={locale} t={dict.home} />
      {drinks.length > 0 && (
        <section aria-labelledby="menu-heading" className="paper px-(--pad) pt-24 pb-16 max-[760px]:pt-16">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h2 id="menu-heading" className="text-page">{dict.home.menuTitle}</h2>
            <Button variant="link" size="inline" render={<Link href={gallery} />}>{dict.home.viewMenu}<LinkPending /></Button>
          </div>
          <ul className="shelf shelf-even mt-8">
            {drinks.map((drink) => (
              <ShelfGlass
                key={drink.slug}
                href={localizePath(`/cocktail/${drink.slug}`, locale)}
                name={drink.name}
                line={drinkLine(drink, dict, locale)}
                glass={drink.servingGlass}
                imageUrl={drink.imageUrl}
                mood={drink.mood}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
