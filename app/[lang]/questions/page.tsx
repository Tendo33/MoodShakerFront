import { Questionnaire, type MoodImages, type RemixSource } from "@/components/Questionnaire";
import { getPublishedDrink, listPublishedDrinks } from "@/lib/db/drinks";
import { getDictionary } from "@/lib/dictionaries";
import { localize } from "@/lib/domain/recipe";
import {
  MOODS,
  STOCKABLE_SPIRITS,
  type AlcoholLevel,
  type Mood,
  type StockableSpirit,
  type Strength,
} from "@/lib/domain/vocabulary";
import { isLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { orEmpty } from "@/lib/summaries";

const ALCOHOL_TO_STRENGTH: Record<AlcoholLevel, Strength> = {
  none: "none",
  low: "light",
  medium: "medium",
  high: "strong",
};

const STOCKABLE_SET = new Set<string>(STOCKABLE_SPIRITS);

export async function generateMetadata({ params }: PageProps<"/[lang]/questions">) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : "cn";
  const dict = getDictionary(locale);
  return pageMetadata({
    locale,
    path: "/questions",
    title: dict.meta.questionsTitle,
    description: dict.meta.questionsDescription,
  });
}

export default async function QuestionsPage({ params, searchParams }: PageProps<"/[lang]/questions">) {
  const { lang } = await params;
  const { mood, again, remix } = await searchParams;
  const locale = lang as Locale;
  const dict = getDictionary(locale);

  const remixSlug = typeof remix === "string" && remix.trim() ? remix.trim() : null;

  const [drinks, remixRow] = await Promise.all([
    orEmpty(listPublishedDrinks({ limit: 48 }).then((page) => page.drinks), "questions"),
    remixSlug ? getPublishedDrink(remixSlug).catch(() => null) : Promise.resolve(null),
  ]);

  const moodImages: MoodImages = {};
  for (const drink of drinks) {
    const code = drink.order?.mood;
    if (code && drink.imageUrl) (moodImages[code] ??= []).push(drink.imageUrl);
  }

  let remixSource: RemixSource | null = null;
  if (remixRow) {
    const view = localize(remixRow.recipe, locale);
    const derivedMood = remixRow.order?.mood ?? ((MOODS as readonly string[]).includes(remixRow.mood) ? (remixRow.mood as Mood) : "unwind");
    const derivedStrength =
      remixRow.order?.strength ?? ALCOHOL_TO_STRENGTH[remixRow.alcoholLevel as AlcoholLevel] ?? "medium";
    const derivedSpirits: StockableSpirit[] =
      derivedStrength === "none"
        ? []
        : STOCKABLE_SET.has(remixRow.baseSpirit)
          ? [remixRow.baseSpirit as StockableSpirit]
          : [];
    remixSource = {
      slug: remixRow.slug ?? remixRow.id,
      name: view.name,
      mood: derivedMood,
      strength: derivedStrength,
      spirits: derivedSpirits,
      skill: remixRow.order?.skill ?? "intermediate",
      imageUrl: remixRow.thumbnailUrl ?? remixRow.imageUrl,
    };
  }

  return (
    <Questionnaire
      locale={locale}
      dict={{ questions: dict.questions, options: dict.options, vocab: dict.vocab, home: dict.home, bar: dict.bar }}
      moodImages={moodImages}
      initialMood={(MOODS as readonly unknown[]).includes(mood) ? (mood as Mood) : null}
      again={again === "1"}
      remixSource={remixSource}
    />
  );
}
