import * as motion from "motion/react-client";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/action-button";
import { CocktailCard } from "@/components/CocktailCard";
import { CopyLink } from "@/components/CopyLink";
import { DrinkSheet } from "@/components/DrinkSheet";
import { FavoriteButton } from "@/components/FavoriteButton";
import { ShareCardButton } from "@/components/ShareCardButton";
import { findSimilarPublishedDrinks, getPublishedDrink } from "@/lib/db/drinks";
import { format, getDictionary } from "@/lib/dictionaries";
import { closestStrongGlass } from "@/lib/domain/order";
import { localize } from "@/lib/domain/recipe";
import { isLocale, localizePath, type Locale } from "@/lib/i18n";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { MOOD_DOTS } from "@/lib/moods";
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

  const similarMatches = await orEmpty(findSimilarPublishedDrinks(row, 4), "cocktail");
  const hasStrongKinship = similarMatches.some((match) => match.score >= 5);
  const others = similarMatches.map((match) => ({
    summary: summarize(match.row, locale),
    sharedFlavors: match.sharedFlavors,
  }));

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
          <nav aria-label={dict.nav.menu} className="flex flex-wrap items-center gap-2.5 text-xs text-note">
            <Link
              href={localizePath("/gallery", locale)}
              className="group inline-flex items-center gap-1.5 font-medium text-ink/80 transition-colors hover:text-ink"
            >
              <ArrowLeft className="size-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" strokeWidth={1.6} aria-hidden />
              <span>{dict.nav.menu}</span>
            </Link>
            {mood && (
              <>
                <span aria-hidden className="text-ink/20">/</span>
                <Link
                  href={`${localizePath("/gallery", locale)}?mood=${mood}`}
                  className="inline-flex items-center gap-1.5 font-medium text-note transition-colors hover:text-ink"
                >
                  <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: MOOD_DOTS[mood] }} />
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
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                render={<Link href={`${localizePath("/questions", locale)}${mood ? `?mood=${mood}` : ""}`} />}
                size="lg"
              >
                <span>{dict.detail.shakeYours}</span>
                <ArrowRight className="size-3.5 arrow" strokeWidth={2} aria-hidden />
              </Button>
              <Button
                variant="secondary"
                size="lg"
                render={<Link href={`${localizePath("/questions", locale)}?remix=${encodeURIComponent(slug)}`} />}
              >
                <Sparkles className="size-3.5 text-note" strokeWidth={1.75} aria-hidden />
                <span>{dict.detail.riffOnThis}</span>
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
                <Link
                  href={`${localizePath("/gallery", locale)}?mood=${mood}`}
                  className="group/link inline-flex items-center gap-1 font-medium text-note transition-colors hover:text-ink"
                >
                  <span>{format(dict.detail.pouredFor, { mood: dict.options.moods[mood].label })}</span>
                  <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
                </Link>
              </p>
            )}
          </div>
        }
        more={
          <section className="sheet mt-16 border-t border-ink/[0.08] pt-12 sm:mt-20 sm:pt-14" aria-labelledby="more-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <motion.h2 {...reveal(0)} id="more-heading" className="text-section text-ink">
                {hasStrongKinship ? dict.detail.moreSimilar : dict.detail.more}
              </motion.h2>
              <Link
                href={localizePath("/gallery", locale)}
                className="group/link inline-flex items-center gap-1 py-2 text-small font-medium text-note transition-colors hover:text-ink"
              >
                <span>{dict.detail.back}</span>
                <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
              </Link>
            </div>
            <ul className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-5">
              {others.map(({ summary: other, sharedFlavors }, index) => {
                const kinshipMeta = Array.from(
                  new Set([
                    ...spiritAndStrengthLabels(other.baseSpirit, other.alcoholLevel, dict.vocab.spirits, dict.vocab.alcohol),
                    ...sharedFlavors.slice(0, 1).map((f) => dict.vocab.flavors[f]),
                  ]),
                ).join(" · ");
                return (
                  <motion.li key={other.slug} {...reveal(index)} className="min-w-0">
                    <CocktailCard
                      drink={other}
                      locale={locale}
                      meta={kinshipMeta}
                      moodLabel={other.mood ? dict.options.moods[other.mood].label : undefined}
                      saveLabel={dict.bar.saveDrink}
                      savedLabel={dict.bar.savedDrink}
                      titleAs="h3"
                      sizes="(min-width: 1024px) 24vw, 48vw"
                    />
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
