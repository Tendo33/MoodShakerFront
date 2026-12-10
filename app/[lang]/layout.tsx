import { notFound } from "next/navigation";
import type { SearchDrink } from "@/components/HeaderSearchPill";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { listPublishedDrinks } from "@/lib/db/drinks";
import { getDictionary } from "@/lib/dictionaries";
import { isLocale } from "@/lib/i18n";
import { orEmpty, summarize } from "@/lib/summaries";

export default async function LocaleLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = getDictionary(lang);

  const rows = await orEmpty(
    listPublishedDrinks({ limit: 48 }).then((page) => page.drinks),
    "layout",
  );
  const searchDrinks: SearchDrink[] = rows.map((row) => {
    const s = summarize(row, lang);
    return {
      slug: s.slug,
      name: s.name,
      altName: s.altName,
      imageUrl: s.thumbnailUrl ?? s.imageUrl,
      mood: s.mood,
      baseSpirit: s.baseSpirit,
      alcoholLevel: s.alcoholLevel,
      flavorProfiles: s.flavorProfiles,
      ingredients: s.ingredients.map((item) => item.name),
    };
  });

  return (
    <>
      <SiteHeader locale={lang} dict={dict} drinks={searchDrinks} />
      <main id="main">{children}</main>
      <SiteFooter locale={lang} dict={dict} />
    </>
  );
}
