import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CopyLink } from "@/components/CopyLink";
import { FavoriteButton } from "@/components/FavoriteButton";
import { RecipeSheet } from "@/components/RecipeSheet";
import { ShareCard } from "@/components/ShareCard";
import { ShelfGlass } from "@/components/ShelfGlass";
import { Button } from "@/components/ui/button";
import { findSimilarPublishedDrinks, getPublishedDrink } from "@/lib/db/drinks";
import { format, getDictionary } from "@/lib/dictionaries";
import { closestStrongGlass } from "@/lib/domain/order";
import { localize } from "@/lib/domain/recipe";
import { drinkLine } from "@/lib/drink-line";
import { isLocale, localizePath, type Locale } from "@/lib/i18n";
import { pageMetadata, recipeJsonLd, serializeJsonLd } from "@/lib/seo";
import { orEmpty, summarize } from "@/lib/summaries";

const loadDrink = cache((slug: string) => getPublishedDrink(slug));
/** From this score on, two drinks are alike enough to say so (lib/domain/similarity.ts). */
const ALIKE = 5;

export async function generateMetadata({ params }: PageProps<"/[lang]/cocktail/[slug]">) {
  const { lang, slug } = await params;
  const locale: Locale = isLocale(lang) ? lang : "cn";
  const row = await loadDrink(slug);
  if (!row) return {};
  const recipe = localize(row.recipe, locale);
  return pageMetadata({
    locale,
    path: `/cocktail/${slug}`,
    title: `${recipe.name} · ${recipe.altName}`,
    description: recipe.description,
    image: row.imageUrl,
  });
}

export default async function CocktailPage({ params }: PageProps<"/[lang]/cocktail/[slug]">) {
  const { lang, slug } = await params;
  const locale = lang as Locale;
  const row = await loadDrink(slug);
  if (!row) notFound();

  const dict = getDictionary(locale);
  const recipe = localize(row.recipe, locale);
  const mood = row.order?.mood ?? null;
  const gallery = localizePath("/gallery", locale);
  const similar = await orEmpty(findSimilarPublishedDrinks(row, 6), "cocktail");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(recipeJsonLd(recipe, slug, locale, row.imageUrl)) }}
      />
      <RecipeSheet
        locale={locale}
        recipe={recipe}
        mood={mood}
        imageUrl={row.imageUrl}
        drinkKey={slug}
        dict={{ recipe: dict.recipe, vocab: dict.vocab, guided: dict.guided, bar: dict.bar, pour: dict.pour }}
        note={closestStrongGlass(row.order) ? dict.drink.closestStrong : undefined}
        before={<Button data-no-print variant="link" size="inline" className="mb-3 -mt-2" render={<Link href={gallery} />}>{dict.detail.back}</Button>}
        actions={
          <FavoriteButton
            t={{ saveDrink: dict.bar.saveDrink, savedDrink: dict.bar.savedDrink }}
            drink={{
              slug,
              name: recipe.name,
              altName: recipe.altName,
              mood,
              baseSpirit: recipe.baseSpirit,
              alcoholLevel: recipe.alcoholLevel,
              imageUrl: row.thumbnailUrl ?? row.imageUrl,
            }}
          />
        }
        manage={
          <div data-no-print className="mt-10 flex flex-wrap gap-3 border-t border-rule pt-8">
            <Button size="sm" variant="quiet" render={<Link href={`${localizePath("/questions", locale)}?remix=${encodeURIComponent(slug)}`} />}>
              {dict.detail.makeYours}
            </Button>
            <ShareCard
              recipe={recipe}
              imageUrl={row.imageUrl}
              mood={mood}
              name={slug}
              publicPath={localizePath(`/cocktail/${slug}`, locale)}
              dict={{ vocab: dict.vocab, drink: dict.drink, bar: dict.bar }}
            />
            <CopyLink t={dict.detail} />
          </div>
        }
      />
      {similar.length > 0 && (
        <section data-no-print aria-labelledby="similar-heading" className="paper px-(--pad) pt-16 pb-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h2 id="similar-heading" className="text-shelf">
              {similar.some((match) => match.score >= ALIKE) ? dict.detail.moreSimilar : dict.home.menuTitle}
            </h2>
            {mood && (
              <Button variant="link" size="inline" render={<Link href={`${gallery}?mood=${mood}`} />}>
                {format(dict.detail.moreForMood, { mood: dict.options.moods[mood].label })}
              </Button>
            )}
          </div>
          <ul className="shelf shelf-even mt-4">
            {similar.map((match) => {
              const drink = summarize(match.row, locale);
              return (
                <ShelfGlass
                  key={drink.slug}
                  href={localizePath(`/cocktail/${drink.slug}`, locale)}
                  name={drink.name}
                  line={drinkLine(drink, dict, locale)}
                  glass={drink.servingGlass}
                  imageUrl={drink.imageUrl}
                  mood={drink.mood}
                />
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
