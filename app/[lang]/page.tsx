import * as motion from "motion/react-client";
import { reveal, revealPicture } from "@/lib/motion";
import Image from "next/image";
import Link from "next/link";
import { MoodPlinth, type PlinthDrink } from "@/components/MoodPlinth";
import { HomeMenuGrid } from "@/components/HomeMenuGrid";
import { RecentDrinks } from "@/components/RecentDrinks";
import { listPublishedDrinks } from "@/lib/db/drinks";
import { getDictionary } from "@/lib/dictionaries";
import { isLocale, localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS } from "@/lib/moods";
import { pageMetadata } from "@/lib/seo";
import { orEmpty, summarize } from "@/lib/summaries";
import { Button } from "@/components/action-button";

export async function generateMetadata({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : "cn";
  const dict = getDictionary(locale);
  return pageMetadata({
    locale,
    path: "/",
    title: dict.meta.homeTitle,
    description: dict.meta.homeDescription,
  });
}

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const locale = lang as Locale;
  const dict = getDictionary(locale);

  const rows = await orEmpty(
    listPublishedDrinks({ limit: 24 }).then((page) => page.drinks),
    "home",
  );
  const drinks = rows.map((row) => summarize(row, locale));
  const picturedRows = rows.filter((row) => row.order && row.imageUrl && row.slug);
  const example =
    picturedRows.find((row) => row.order?.locale === locale && row.order.spirits.length > 0) ??
    picturedRows.find((row) => row.order?.locale === locale) ??
    picturedRows[0];
  const exampleOrder = example?.order ?? null;
  const exampleDrink = example ? summarize(example, locale) : null;
  const pictured = drinks.filter((drink) => drink.imageUrl);
  const plinth: PlinthDrink[] = pictured.map((drink) => ({
    slug: drink.slug,
    name: drink.name,
    altName: drink.altName,
    imageUrl: drink.imageUrl!,
    thumbnailUrl: drink.thumbnailUrl,
    mood: drink.mood,
    baseSpirit: drink.baseSpirit,
    alcoholLevel: drink.alcoholLevel,
  }));
  const pick = (index: number) => pictured[index % Math.max(pictured.length, 1)];
  const finale = pick(4);

  return (
    <>
      {/* 1. Full-Bleed Architectural Split Hero */}
      {plinth.length > 0 ? (
        <MoodPlinth
          locale={locale}
          drinks={plinth}
          allDrinks={pictured}
          dict={{
            home: dict.home,
            options: dict.options,
            vocab: dict.vocab,
            bar: dict.bar,
            surprise: dict.surprise,
          }}
        />
      ) : (
        <section className="border-b border-ink/[0.12] bg-canvas text-ink" aria-labelledby="home-title">
          <div className="frame py-24">
            <h1 id="home-title" className="headline text-ink">
              {dict.home.headline[0]}
              <br />
              {dict.home.headline[1]}
            </h1>
            <p className="measure mt-5 text-lead text-note">{dict.home.lede}</p>
            <Button render={<Link href={localizePath("/questions", locale)} />} className="mt-8">
              {dict.home.cta} →
            </Button>
          </div>
        </section>
      )}

      {/* 2. Curated Menu — Unframed Mineral Pigment Plates */}
      {pictured.length > 0 && (
        <section className="bg-canvas py-20 sm:py-28" aria-labelledby="menu-title">
          <div className="frame">
            <div className="flex flex-col gap-5 border-b border-ink/[0.12] pb-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="eyebrow-mono text-note">
                  {locale === "cn" ? "馆藏酒单" : "CURATED ARCHIVE"}
                </p>
                <motion.h2 {...reveal(0)} id="menu-title" className="text-head mt-2 text-ink">
                  {dict.home.menuTitle}
                </motion.h2>
                <p className="mt-3 text-small leading-relaxed text-note sm:text-body">
                  {dict.home.menuStatement}
                </p>
              </div>
              <motion.div {...reveal(1)} className="shrink-0">
                <Link
                  href={localizePath("/gallery", locale)}
                  className="link group/link inline-flex items-center gap-1.5 text-small font-medium"
                >
                  <span>{dict.home.viewMenu}</span>
                  <span aria-hidden className="arrow">→</span>
                </Link>
              </motion.div>
            </div>

            <HomeMenuGrid
              locale={locale}
              drinks={pictured}
              dict={{ home: dict.home, options: dict.options, vocab: dict.vocab, bar: dict.bar }}
            />
          </div>
        </section>
      )}

      {/* 3. Nocturnal Obsidian Chapter — Asymmetric Process + Real Tasting Diptych */}
      <section className="bg-night py-20 text-ivory sm:py-28" aria-labelledby="steps-title">
        <div className="frame grid items-stretch gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <p className="eyebrow-mono text-ivory/55">
              {locale === "cn" ? `调制方法 · ${dict.home.ctaNote}` : `THE METHOD · ${dict.home.ctaNote}`}
            </p>
            <motion.h2 {...reveal(0)} id="steps-title" className="text-head mt-3 text-ivory">
              {dict.home.stepsTitle}
            </motion.h2>

            <ol className="mt-10 divide-y divide-ivory/[0.14] border-y border-ivory/[0.14]">
              {dict.home.steps.map((item, idx) => (
                <li key={item.title} className="grid grid-cols-[2.5rem_1fr] gap-4 py-5">
                  <span className="eyebrow-mono pt-1.5 text-ivory/45 num">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="font-display text-[1.375rem] font-normal text-ivory">{item.title}</h3>
                    <p className="mt-1.5 text-small leading-relaxed text-ivory/65">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            {exampleOrder && (
              <div className="mt-8 border border-ivory/[0.14] bg-night-surface p-5">
                <div className="flex items-center justify-between gap-2 pb-3 text-xs text-ivory/60">
                  <span className="eyebrow-mono">{dict.home.ticket.title}</span>
                  <span
                    aria-hidden
                    className="size-2.5 rounded-[1px]"
                    style={{ backgroundColor: MOOD_COLORS[exampleOrder.mood] }}
                  />
                </div>
                <dl className="divide-y divide-ivory/[0.1] border-t border-ivory/[0.1]">
                  {(
                    [
                      [dict.home.ticket.mood, dict.options.moods[exampleOrder.mood].label],
                      [dict.home.ticket.strength, dict.options.strengths[exampleOrder.strength].label],
                      [
                        dict.home.ticket.spirits,
                        exampleOrder.spirits
                          .map((spirit) => dict.vocab.spirits[spirit])
                          .join(locale === "cn" ? "、" : ", ") || dict.home.ticket.anySpirit,
                      ],
                      [dict.home.ticket.skill, dict.options.skills[exampleOrder.skill].label],
                      [dict.home.ticket.style, dict.options.styles[exampleOrder.style].label],
                    ] as const
                  ).map(([term, value]) => (
                    <div key={term} className="flex items-baseline justify-between gap-4 py-2 text-xs">
                      <dt className="text-ivory/50">{term}</dt>
                      <dd className="text-end font-medium text-ivory">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
            {/* Shaker Studio Object */}
            <div
              className="group flex h-full min-h-[26rem] flex-col justify-between border border-ivory/[0.12] p-7"
              style={{
                background:
                  "radial-gradient(circle at 50% 52%, rgba(244, 241, 234, 0.09) 0%, rgba(24, 24, 22, 0) 64%), #181816",
              }}
            >
              <span className="eyebrow-mono text-ivory/50">
                {locale === "cn" ? "摇酒壶 · 现调" : "ATELIER SHAKER"}
              </span>
              <div className="relative mx-auto my-6 h-[17rem] w-full max-w-[16rem] transition-[translate,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.02]">
                <Image
                  src="/stages/shaker.webp"
                  alt=""
                  fill
                  quality={92}
                  sizes="(min-width: 1024px) 260px, 60vw"
                  className="specimen drop-shadow-[0_28px_40px_rgba(0,0,0,0.88)]"
                />
              </div>
              <div className="flex items-center justify-between border-t border-ivory/[0.1] pt-3 text-[11px] font-mono tracking-[0.08em] text-ivory/50">
                <span>BILINGUAL RECIPE</span>
                <span>CN · EN</span>
              </div>
            </div>

            {/* Resulting Cocktail Specimen Plate */}
            {exampleDrink && (
              <Link
                href={localizePath(`/cocktail/${exampleDrink.slug}`, locale)}
                className="group flex h-full flex-col border border-ivory/[0.12] bg-night-surface transition-colors duration-[var(--dur-feedback)] hover:border-ivory/[0.3]"
              >
                <div
                  className="studio-plinth relative aspect-[4/4.2] w-full flex-1 overflow-hidden"
                  style={
                    {
                      "--plinth-mood": MOOD_COLORS[exampleDrink.mood ?? "reflect"],
                    } as React.CSSProperties
                  }
                >
                  <span aria-hidden className="glass-shadow absolute inset-x-[24%] bottom-[11%] h-[4.5%]" />
                  <motion.div {...revealPicture(1)} className="relative size-full">
                    <Image
                      src={exampleDrink.imageUrl!}
                      alt={exampleDrink.name}
                      fill
                      quality={92}
                      sizes="(min-width: 1024px) 28vw, 88vw"
                      className="specimen scale-[0.9] p-4 transition-[translate,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1.5 group-hover:scale-[0.94]"
                    />
                  </motion.div>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-ivory/[0.1] p-5">
                  <div className="min-w-0">
                    <p className="truncate font-display text-[1.25rem] font-normal text-ivory">
                      {exampleDrink.name}
                    </p>
                    {exampleDrink.altName && exampleDrink.altName !== exampleDrink.name && (
                      <p className="mt-0.5 truncate text-xs text-ivory/55">{exampleDrink.altName}</p>
                    )}
                  </div>
                  <span className="shrink-0 border-b border-ivory/35 pb-0.5 text-xs font-medium text-ivory transition-colors group-hover:border-ivory">
                    {dict.home.ticket.read} <span aria-hidden className="arrow">→</span>
                  </span>
                </div>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* 4. Personal Browser Cellar */}
      <RecentDrinks
        locale={locale}
        title={dict.home.yoursTitle}
        hint={dict.home.yoursHint}
        more={dict.home.yoursMore}
        less={dict.home.yoursLess}
        backup={dict.backup}
      />

      {/* 5. Architectural Closing Invitation Split */}
      {finale && (
        <section
          data-bleed-end
          className="border-t border-ink/[0.12] bg-elevated text-ink"
          aria-labelledby="close-title"
        >
          <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 lg:grid-cols-12">
            <div className="flex flex-col justify-between px-5 py-16 sm:px-[clamp(24px,4vw,52px)] sm:py-20 lg:col-span-6 lg:border-r lg:border-ink/[0.12] lg:py-24">
              <div>
                <p className="eyebrow-mono text-note">{dict.home.closeEyebrow}</p>
                <motion.h2 {...reveal(0)} id="close-title" className="headline mt-4 text-ink">
                  {dict.home.closeTitle}
                </motion.h2>
                <motion.p {...reveal(1)} className="measure mt-5 text-lead text-note">
                  {dict.home.closeBody}
                </motion.p>
                <motion.div {...reveal(2)} className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <Button
                    render={<Link href={localizePath("/questions", locale)} />}
                    className="min-h-12 px-8 max-sm:w-full"
                  >
                    <span>{dict.home.cta}</span>
                    <span aria-hidden className="arrow">→</span>
                  </Button>
                  <Link
                    href={localizePath("/gallery", locale)}
                    className="link group/link inline-flex min-h-11 items-center gap-1.5 text-small font-medium max-sm:w-full max-sm:justify-center"
                  >
                    <span>{dict.home.closeSecondary}</span>
                    <span aria-hidden className="arrow">→</span>
                  </Link>
                </motion.div>
              </div>

              <p className="eyebrow-mono mt-12 border-t border-ink/[0.1] pt-4 text-note">
                {dict.home.closeFact}
              </p>
            </div>

            <div
              className="studio-plinth flex flex-col justify-between overflow-hidden p-8 sm:p-12 lg:col-span-6"
              style={
                {
                  "--plinth-mood": MOOD_COLORS[finale.mood ?? "romantic"],
                } as React.CSSProperties
              }
            >
              <div className="eyebrow-mono flex items-center justify-between text-ink/70">
                <span>{locale === "cn" ? "今晚推荐" : "TONIGHT'S POUR"}</span>
                <span>{finale.mood ? dict.options.moods[finale.mood].label : ""}</span>
              </div>
              <Link
                href={localizePath(`/cocktail/${finale.slug}`, locale)}
                className="group relative mx-auto my-6 block aspect-square w-full max-w-[23rem]"
              >
                <span aria-hidden className="glass-shadow absolute inset-x-[26%] bottom-[13%] h-[4%]" />
                <motion.div {...revealPicture(0)} className="relative size-full">
                  <Image
                    src={finale.imageUrl!}
                    alt={finale.name}
                    fill
                    quality={92}
                    sizes="(min-width: 1024px) 380px, 84vw"
                    className="specimen scale-[0.92] p-2 transition-[translate,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1.5 group-hover:scale-[0.96]"
                  />
                </motion.div>
              </Link>
              <div className="flex items-baseline justify-between border-t border-ink/[0.14] pt-4">
                <Link
                  href={localizePath(`/cocktail/${finale.slug}`, locale)}
                  className="font-display text-xl font-medium text-ink"
                >
                  {finale.name}
                </Link>
                <Link
                  href={localizePath(`/cocktail/${finale.slug}`, locale)}
                  className="link group/link text-small font-medium"
                >
                  {dict.home.viewRecipe} <span aria-hidden className="arrow">→</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
