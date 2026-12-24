import { OrderForm } from "@/components/OrderForm";
import { getPublishedDrink, listPublishedDrinks } from "@/lib/db/drinks";
import { format, getDictionary } from "@/lib/dictionaries";
import { localize } from "@/lib/domain/recipe-view";
import {
  isMood,
  STOCKABLE_SPIRITS,
  type AlcoholLevel,
  type Mood,
  type StockableSpirit,
  type Strength,
} from "@/lib/domain/vocabulary";
import { isLocale, type Locale } from "@/lib/i18n";
import type { Remix } from "@/lib/order-draft";
import { DEFAULT_MOOD } from "@/lib/moods";
import { pageMetadata } from "@/lib/seo";
import { orEmpty, roomDrinks } from "@/lib/summaries";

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

  const moodImages: Partial<Record<Mood, string>> = {};
  for (const [code, drink] of roomDrinks(drinks)) moodImages[code] = drink.imageUrl!;

  let source: Remix | null = null;
  if (remixRow) {
    const { name } = localize(remixRow.recipe, locale);
    const { order, baseSpirit, alcoholLevel } = remixRow;
    const strength = order?.strength ?? ALCOHOL_TO_STRENGTH[alcoholLevel as AlcoholLevel] ?? "medium";
    source = {
      slug: remixRow.slug ?? remixRow.id,
      name,
      mood: order?.mood ?? (isMood(remixRow.mood) ? remixRow.mood : DEFAULT_MOOD),
      strength,
      spirits: strength !== "none" && STOCKABLE_SET.has(baseSpirit) ? [baseSpirit as StockableSpirit] : [],
      skill: order?.skill ?? "intermediate",
      starter: format(dict.questions.remixStarter, { name }),
    };
  }

  return (
    <OrderForm
      locale={locale}
      dict={{ questions: dict.questions, options: dict.options, vocab: dict.vocab, bar: dict.bar }}
      moodImages={moodImages}
      mood={isMood(mood) ? mood : null}
      again={again === "1"}
      remix={source}
    />
  );
}
