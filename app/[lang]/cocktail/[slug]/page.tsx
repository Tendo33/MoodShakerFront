import * as motion from "motion/react-client";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Button } from "@/components/action-button";
import { CocktailCard } from "@/components/CocktailCard";
import { CopyLink } from "@/components/CopyLink";
import { DrinkSheet } from "@/components/DrinkSheet";
import { FavoriteButton } from "@/components/FavoriteButton";
import { ShareCardButton } from "@/components/ShareCardButton";
import { getPublishedDrink, listPublishedDrinks } from "@/lib/db/drinks";
import type { DrinkRow } from "@/lib/db/schema";
import { format, getDictionary } from "@/lib/dictionaries";
import { closestStrongGlass } from "@/lib/domain/order";
import { localize } from "@/lib/domain/recipe";
import { isLocale, localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_COLORS } from "@/lib/moods";
import { reveal } from "@/lib/motion";
import { pageMetadata, recipeJsonLd, serializeJsonLd } from "@/lib/seo";
import { orEmpty, summarize } from "@/lib/summaries";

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

  const toSummaries = (rows: DrinkRow[]) =>
    rows.filter((other) => other.id !== row.id).map((other) => summarize(other, locale));

  const [sameMood, allRecent] = await Promise.all([
    mood ? orEmpty(listPublishedDrinks({ mood, limit: 5 }).then((p) => toSummaries(p.drinks)), "cocktail") : Promise.resolve([]),
    orEmpty(listPublishedDrinks({ limit: 12 }).then((p) => toSummaries(p.drinks)), "cocktail"),
  ]);
  const onlySameMood = Boolean(mood) && sameMood.length >= 4;
  const sameMoodSlugs = new Set(sameMood.map((o) => o.slug));
  const others = (onlySameMood ? sameMood : [...sameMood, ...allRecent.filter((o) => !sameMoodSlugs.has(o.slug))]).slice(0, 4);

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
            <Link href={localizePath("/gallery", locale)} className="inline-flex items-center gap-1.5 font-medium text-note transition-colors hover:text-ink">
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
                  <span aria-hidden className="size-2 rounded-[1px] ring-1 ring-ink/10" style={{ backgroundColor: MOOD_COLORS[mood] }} />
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
          <div className="flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                render={<Link href={`${localizePath("/questions", locale)}${mood ? `?mood=${mood}` : ""}`} />}
                className="min-h-11 px-6 text-[0.9375rem]"
              >
                <span>{dict.detail.shakeYours}</span>
                <span aria-hidden className="arrow">→</span>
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
              <p className="text-small">
                <Link href={`${localizePath("/gallery", locale)}?mood=${mood}`} className="link font-medium">
                  {format(dict.detail.pouredFor, { mood: dict.options.moods[mood].label })} →
                </Link>
              </p>
            )}
          </div>
        }
        more={
          <section className="sheet mt-20 border-t border-ink/[0.12] pt-14 sm:mt-24 sm:pt-16" aria-labelledby="more-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <motion.h2 {...reveal(0)} id="more-heading" className="text-section text-ink">
                {mood && onlySameMood
                  ? format(dict.detail.moreForMood, { mood: dict.options.moods[mood].label })
                  : dict.detail.more}
              </motion.h2>
              <Link href={localizePath("/gallery", locale)} className="link group/link py-2 text-small font-medium">
                {dict.detail.back} <span aria-hidden className="arrow">→</span>
              </Link>
            </div>
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-4 lg:gap-x-6">
              {others.map((other, index) => (
                <motion.li key={other.slug} {...reveal(index)} className="min-w-0">
                  <CocktailCard
                    drink={other}
                    locale={locale}
                    meta={spiritAndStrengthLabels(other.baseSpirit, other.alcoholLevel, dict.vocab.spirits, dict.vocab.alcohol).join(" · ")}
                    moodLabel={other.mood ? dict.options.moods[other.mood].label : undefined}
                    saveLabel={dict.bar.saveDrink}
                    savedLabel={dict.bar.savedDrink}
                    titleAs="h3"
                    sizes="(min-width: 1024px) 24vw, 48vw"
                  />
                </motion.li>
              ))}
            </ul>
          </section>
        }
      />
    </>
  );
}
