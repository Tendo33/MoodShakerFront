import * as motion from "motion/react-client";
import { reveal } from "@/lib/motion";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DrinkSheet } from "@/components/DrinkSheet";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/coss/card";
import { CopyLink } from "@/components/CopyLink";
import { ShareCardButton } from "@/components/ShareCardButton";
import { Specimen } from "@/components/Specimen";
import { getPublishedDrink, listPublishedDrinks } from "@/lib/db/drinks";
import type { DrinkRow } from "@/lib/db/schema";
import { orEmpty, summarize } from "@/lib/summaries";
import { format, getDictionary } from "@/lib/dictionaries";
import { closestStrongGlass } from "@/lib/domain/order";
import { localize } from "@/lib/domain/recipe";
import { isLocale, localizePath, type Locale } from "@/lib/i18n";
import { pageMetadata, recipeJsonLd, serializeJsonLd } from "@/lib/seo";
import { Button } from "@/components/action-button";

// Metadata and the page both need the row; one query per request.
const loadDrink = cache((slug: string) => getPublishedDrink(slug));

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
  const mood = row.order?.mood;

  // The closing row is always full. With enough drinks poured for the same mood it
  // shows only those and says so; otherwise it is a mixed row under a plain title,
  // never drinks from other moods under this mood's name. The same-mood drinks are
  // asked for by mood, so an old one is found however many have been poured since.
  const summaries = (rows: DrinkRow[]) =>
    rows.filter((other) => other.id !== row.id).map((other) => summarize(other, locale));
  const sameMood = mood
    ? await orEmpty(listPublishedDrinks({ mood, limit: 5 }).then((page) => summaries(page.drinks)), "cocktail")
    : [];
  const onlySameMood = Boolean(mood) && sameMood.length >= 4;
  const filler = onlySameMood
    ? []
    : await orEmpty(listPublishedDrinks({ limit: 12 }).then((page) => summaries(page.drinks)), "cocktail");
  const sameMoodSlugs = new Set(sameMood.map((other) => other.slug));
  const others = (
    onlySameMood ? sameMood : [...sameMood, ...filler.filter((other) => !sameMoodSlugs.has(other.slug))]
  ).slice(0, 4);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(recipeJsonLd(recipe, slug, locale, row.imageUrl)) }}
      />
      <DrinkSheet
        recipe={recipe}
        mood={mood ?? null}
        imageUrl={row.imageUrl}
        dict={dict}
        stamp={dict.detail.stamp}
        moodLabel={mood ? dict.options.moods[mood].label : null}
        ticketKey={slug}
        note={closestStrongGlass(row.order) ? dict.drink.closestStrong : undefined}
        actions={
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
              <Button render={<Link href={`${localizePath("/questions", locale)}${mood ? `?mood=${mood}` : ""}`} />}>
                {dict.detail.shakeYours} <span aria-hidden>→</span>
              </Button>
              <ShareCardButton
                recipe={recipe}
                imageUrl={row.imageUrl}
                mood={mood ?? null}
                slug={slug}
                dict={{ vocab: dict.vocab, detail: dict.detail, drink: dict.drink }}
              />
              <CopyLink label={dict.detail.copyLink} done={dict.detail.copied} />
            </div>
            {mood && <p className="text-note">{format(dict.detail.pouredFor, { mood: dict.options.moods[mood].label })}</p>}
          </div>
        }
        more={
          <section className="sheet section-gap" aria-labelledby="more-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <motion.h2 {...reveal(0)} id="more-heading" className="text-section">
                {mood && onlySameMood
                  ? format(dict.detail.moreForMood, { mood: dict.options.moods[mood].label })
                  : dict.detail.more}
              </motion.h2>
              <Link href={localizePath("/gallery", locale)} className="link py-2">
                {dict.detail.back} →
              </Link>
            </div>
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-5">
              {others.map((other, index) => {
                const meta = [
                  dict.vocab.spirits[other.baseSpirit],
                  dict.vocab.alcohol[other.alcoholLevel],
                  other.mood ? dict.options.moods[other.mood].label : null,
                ]
                  .filter((part): part is string => Boolean(part))
                  .join(" · ");
                return (
                  <motion.li {...reveal(index)} key={other.slug} className="min-w-0">
                    <Link href={localizePath(`/cocktail/${other.slug}`, locale)} className="group block h-full">
                      <Card className="h-full gap-0 overflow-visible rounded-none border-0 bg-transparent shadow-none before:hidden">
                        <Specimen
                          src={other.thumbnailUrl}
                          alt={other.name}
                          mood={other.mood}
                          sizes="(min-width: 1024px) 25vw, 50vw"
                          className="aspect-[4/5]"
                        />
                        <CardHeader className="flex flex-1 flex-col gap-1 px-0 pt-3 pb-0">
                          <CardTitle className="caption w-fit text-balance underline-offset-4 group-hover:underline" render={<h3 />}>
                            {other.name}
                          </CardTitle>
                          <CardDescription className="edge mt-auto text-note">{meta}</CardDescription>
                        </CardHeader>
                      </Card>
                    </Link>
                  </motion.li>
                );
              })}
            </ul>
          </section>
        }
      />
    </>
  );
}
