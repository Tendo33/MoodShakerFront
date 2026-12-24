import { Wall } from "@/components/specimens/Wall";
import { listPublishedDrinks } from "@/lib/db/drinks";
import { getDictionary } from "@/lib/dictionaries";
import { localize } from "@/lib/domain/recipe-view";
import { isLocale } from "@/lib/i18n";
import { summarize } from "@/lib/summaries";

/** Every element of the site in every state, on one wall. The `.dev` keeps it out of builds (next.config.mjs). */
export default async function SpecimensPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ only?: string }> }) {
  const { lang } = await params;
  const { only } = await searchParams;
  const locale = isLocale(lang) ? lang : "cn";
  const { drinks } = await listPublishedDrinks({ limit: 48 });
  const recipe = localize((drinks.find((drink) => drink.slug === "boulevardier") ?? drinks[0]).recipe, locale);
  return <Wall locale={locale} dict={getDictionary(locale)} drinks={drinks.map((drink) => summarize(drink, locale))} recipe={recipe} only={only?.split(",")} />;
}
