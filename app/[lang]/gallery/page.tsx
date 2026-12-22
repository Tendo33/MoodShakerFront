import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Menu } from "@/components/Menu";
import { listPublishedDrinks } from "@/lib/db/drinks";
import { getDictionary } from "@/lib/dictionaries";
import {
  ALCOHOL_LEVELS,
  BASE_SPIRITS,
  FLAVOR_PROFILES,
  isAlcoholLevel,
  isBaseSpirit,
  isFlavorProfile,
  isMood,
  MOODS,
} from "@/lib/domain/vocabulary";
import { isLocale, localizePath, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { summarize } from "@/lib/summaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/gallery">) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : "cn";
  const dict = getDictionary(locale);
  return pageMetadata({
    locale,
    path: "/gallery",
    title: dict.meta.galleryTitle,
    description: dict.meta.galleryDescription,
  });
}

export default async function GalleryPage({ params, searchParams }: PageProps<"/[lang]/gallery">) {
  const { lang } = await params;
  const query = await searchParams;
  const locale = lang as Locale;
  const dict = getDictionary(locale);
  const t = dict.gallery;

  const chosen = {
    mood: isMood(query.mood) ? query.mood : undefined,
    alcohol: isAlcoholLevel(query.alcohol) ? query.alcohol : undefined,
    spirit: isBaseSpirit(query.spirit) ? query.spirit : undefined,
    flavor: isFlavorProfile(query.flavor) ? query.flavor : undefined,
  };
  const cursor = typeof query.cursor === "string" ? query.cursor : undefined;
  const page = await listPublishedDrinks({ ...chosen, cursor });
  const filters: Record<string, string> = {};
  for (const [name, value] of Object.entries(chosen)) if (value) filters[name] = value;

  const href = (change: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    for (const [name, value] of Object.entries({ ...filters, ...change })) if (value) search.set(name, value);
    return localizePath("/gallery", locale) + (search.size ? `?${search}` : "");
  };
  const row = <T extends string>(name: keyof typeof chosen, codes: readonly T[], labels: Record<T, string>) => [
    { label: t.all, href: href({ [name]: undefined }), current: !chosen[name] },
    ...codes.map((code) => ({ label: labels[code], href: href({ [name]: code }), current: chosen[name] === code })),
  ];
  const finer = [
    { label: dict.recipe.strength, items: row("alcohol", ALCOHOL_LEVELS, dict.vocab.alcohol) },
    { label: dict.recipe.spirit, items: row("spirit", BASE_SPIRITS, dict.vocab.spirits) },
    { label: dict.recipe.flavor, items: row("flavor", FLAVOR_PROFILES, dict.vocab.flavors) },
  ];
  const finerChosen = [
    chosen.alcohol && dict.vocab.alcohol[chosen.alcohol],
    chosen.spirit && dict.vocab.spirits[chosen.spirit],
    chosen.flavor && dict.vocab.flavors[chosen.flavor],
  ].filter(Boolean);
  const moodLabels = Object.fromEntries(MOODS.map((mood) => [mood, dict.options.moods[mood].label])) as Record<(typeof MOODS)[number], string>;

  return (
    <div className="px-(--pad) pt-28 pb-20 max-[760px]:pt-20">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <h1 className="text-[clamp(44px,6vw,88px)]">{t.title}</h1>
        <nav aria-label={t.moods} className="-mx-3.5 flex flex-wrap max-[760px]:-mx-[7px]">
          {row("mood", MOODS, moodLabels).map((item) => (
            <Link key={item.href} href={item.href} aria-current={item.current || undefined} className="mood-word">{item.label}</Link>
          ))}
        </nav>
      </div>

      <details className="group mt-3" open={finerChosen.length > 0}>
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
          <ChevronDown className="size-5 transition-transform duration-(--dur-feedback) group-open:rotate-180" strokeWidth={1.75} aria-hidden />
          {t.more}
          {finerChosen.length > 0 && (locale === "cn" ? `：${finerChosen.join("、")}` : `: ${finerChosen.join(", ")}`)}
        </summary>
        {finer.map((axis) => (
          <nav key={axis.label} aria-label={axis.label} className="grid grid-cols-[6em_minmax(0,1fr)] items-start border-t border-rule py-1.5 max-[760px]:grid-cols-1">
            <span aria-hidden className="pt-2.5 font-semibold">{axis.label}</span>
            <div className="-mx-3 flex flex-wrap">
              {axis.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={item.current || undefined}
                  className="inline-flex min-h-11 items-center rounded-md px-3 transition-colors duration-(--dur-feedback) hover:bg-ink/10 aria-[current=true]:bg-ink aria-[current=true]:text-field"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </nav>
        ))}
      </details>
      {Object.keys(filters).length > 0 && (
        <Link href={localizePath("/gallery", locale)} className="underlined inline-flex min-h-11 items-center">{t.reset}</Link>
      )}

      <Menu
        // A different set of filters is a different menu; its search and pages start over.
        key={href({ cursor })}
        locale={locale}
        page={{ drinks: page.drinks.map((drink) => summarize(drink, locale)), nextCursor: page.nextCursor, total: page.total }}
        filters={filters}
        nextHref={page.nextCursor && href({ cursor: page.nextCursor })}
        startWithMyBar={query.mybar === "1"}
        dict={{ gallery: t, options: dict.options, vocab: dict.vocab, bar: dict.bar, surprise: dict.surprise }}
      />
      {cursor && (
        <p className="mt-6 flex gap-6">
          {page.prevCursor && <Link href={href({ cursor: page.prevCursor })} className="underlined py-2">{t.prev}</Link>}
          <Link href={href({})} className="underlined py-2">{t.first}</Link>
        </p>
      )}
    </div>
  );
}
