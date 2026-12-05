import * as motion from "motion/react-client";
import { reveal } from "@/lib/motion";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DrinkSheet } from "@/components/DrinkSheet";
import { FavoriteButton } from "@/components/FavoriteButton";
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
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";
import { pageMetadata, recipeJsonLd, serializeJsonLd } from "@/lib/seo";
import { Button } from "@/components/action-button";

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
        locale={locale}
        recipe={recipe}
        mood={mood ?? null}
        imageUrl={row.imageUrl}
        dict={dict}
        stamp={dict.detail.stamp}
        moodLabel={mood ? dict.options.moods[mood].label : null}
        ticketKey={slug}
        note={closestStrongGlass(row.order) ? dict.drink.closestStrong : undefined}
        breadcrumb={
          <nav aria-label={dict.nav.menu} className="flex flex-wrap items-center gap-2 text-xs text-note">
            <Link
              href={localizePath("/gallery", locale)}
              className="inline-flex items-center gap-1.5 font-medium text-note transition-colors hover:text-ink"
            >
              <span aria-hidden>←</span>
              <span>{dict.nav.menu}</span>
            </Link>
            {mood && (
              <>
                <span aria-hidden className="text-ink/25">/</span>
                <Link
                  href={`${localizePath("/gallery", locale)}?mood=${mood}`}
                  className="inline-flex items-center gap-1.5 font-medium text-note transition-colors hover:text-ink"
                >
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: MOOD_COLORS[mood] }}
                  />
                  <span>{dict.options.moods[mood].label}</span>
                </Link>
              </>
            )}
          </nav>
        }
        cornerAction={
          <FavoriteButton
            drink={{
              slug,
              name: recipe.name,
              altName: recipe.altName,
              mood: mood ?? null,
              baseSpirit: recipe.baseSpirit,
              alcoholLevel: recipe.alcoholLevel,
              imageUrl: row.thumbnailUrl ?? row.imageUrl,
            }}
            saveLabel={dict.bar.saveDrink}
            savedLabel={dict.bar.savedDrink}
          />
        }
        actions={
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                render={<Link href={`${localizePath("/questions", locale)}${mood ? `?mood=${mood}` : ""}`} />}
                className="px-5 text-[0.9375rem]"
              >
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
            {mood && (
              <p className="text-small text-note">
                <Link
                  href={`${localizePath("/gallery", locale)}?mood=${mood}`}
                  className="link text-note hover:text-ink"
                >
                  {format(dict.detail.pouredFor, { mood: dict.options.moods[mood].label })}
                </Link>
              </p>
            )}
          </div>
        }
        more={
          <section className="sheet mt-16 border-t border-ink/10 pt-12 sm:mt-20 sm:pt-16" aria-labelledby="more-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-ink/10 pb-5">
              <motion.h2 {...reveal(0)} id="more-heading" className="text-section">
                {mood && onlySameMood
                  ? format(dict.detail.moreForMood, { mood: dict.options.moods[mood].label })
                  : dict.detail.more}
              </motion.h2>
              <Link href={localizePath("/gallery", locale)} className="link py-2 text-small font-medium">
                {dict.detail.back} →
              </Link>
            </div>
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
              {others.map((other, index) => {
                const meta = spiritAndStrengthLabels(
                  other.baseSpirit,
                  other.alcoholLevel,
                  dict.vocab.spirits,
                  dict.vocab.alcohol,
                ).join(" · ");
                return (
                  <motion.li key={other.slug} {...reveal(index)} className="min-w-0">
                    <Link href={localizePath(`/cocktail/${other.slug}`, locale)} className="group block h-full">
                      <Card className="h-full gap-0 overflow-visible rounded-none border-0 bg-transparent shadow-none before:hidden">
                        <Specimen
                          src={other.thumbnailUrl}
                          alt={other.name}
                          mood={other.mood}
                          sizes="(min-width: 1024px) 22vw, 48vw"
                          className="aspect-[4/5]"
                          action={
                            <FavoriteButton
                              drink={{
                                slug: other.slug,
                                name: other.name,
                                altName: other.altName,
                                mood: other.mood,
                                baseSpirit: other.baseSpirit,
                                alcoholLevel: other.alcoholLevel,
                                imageUrl: other.thumbnailUrl,
                              }}
                              saveLabel={dict.bar.saveDrink}
                              savedLabel={dict.bar.savedDrink}
                              quiet
                            />
                          }
                        />
                        <CardHeader className="mt-3.5 flex flex-1 flex-col gap-1 border-t border-ink/10 px-0 pt-3 pb-0">
                          <div className="flex items-start justify-between gap-2">
                            <CardTitle
                              className="caption w-fit text-balance text-ink underline-offset-4 group-hover:underline"
                              render={<h3 />}
                            >
                              {other.name}
                            </CardTitle>
                            {other.mood && (
                              <span
                                aria-hidden
                                className="mt-1.5 size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: MOOD_COLORS[other.mood] }}
                              />
                            )}
                          </div>
                          <CardDescription className="mt-auto text-xs text-note">{meta}</CardDescription>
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
