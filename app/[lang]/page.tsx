import * as motion from "motion/react-client";
import { reveal, revealPicture } from "@/lib/motion";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { MoodPlinth, type PlinthDrink } from "@/components/MoodPlinth";
import { HomeMenuGrid } from "@/components/HomeMenuGrid";
import { RecentDrinks } from "@/components/RecentDrinks";
import { Specimen } from "@/components/Specimen";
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
      {/* 1. Nocturnal Obsidian Lounge Hero */}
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
        <section className="bg-night text-ivory" aria-labelledby="home-title">
          <div className="frame py-16">
            <h1 id="home-title" className="headline text-ivory">
              {dict.home.headline[0]}
              <br />
              {dict.home.headline[1]}
            </h1>
            <p className="measure mt-6 text-lead text-ivory/72">{dict.home.lede}</p>
            <Button
              render={<Link href={localizePath("/questions", locale)} />}
              className="mt-8 border-ivory bg-ivory text-night hover:bg-surface hover:text-night"
            >
              {dict.home.cta} <span aria-hidden>→</span>
            </Button>
          </div>
        </section>
      )}

      {/* 2. Warm Travertine Editorial Craft Trio — ZERO Card Soup */}
      <section className="py-18 sm:py-24" aria-labelledby="steps-title">
        <div className="frame">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/11 pb-6">
            <motion.h2 {...reveal(0)} id="steps-title" className="text-head">
              {dict.home.stepsTitle}
            </motion.h2>
            <motion.p {...reveal(1)} className="text-small text-note">
              {dict.home.ctaNote}
            </motion.p>
          </div>

          <div className="mt-10 grid gap-10 lg:grid-cols-3 lg:gap-8">
            {/* Step 01: Open-air editorial tasting brief */}
            <motion.div {...reveal(0)} className="flex flex-col">
              <div className="flex h-[20.5rem] flex-col justify-between rounded-[22px] border border-ink/8 bg-elevated/80 p-6">
                {exampleOrder ? (
                  <>
                    <div className="flex items-center justify-between gap-3 border-b border-ink/12 pb-3.5">
                      <span className="text-small font-medium text-ink">{dict.home.ticket.title}</span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-note">
                        <span
                          aria-hidden
                          className="size-2 rounded-full"
                          style={{ backgroundColor: MOOD_COLORS[exampleOrder.mood] }}
                        />
                        01
                      </span>
                    </div>
                    <dl className="my-auto divide-y divide-ink/10">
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
                        <div key={term} className="flex items-baseline justify-between gap-4 py-2.5 text-small">
                          <dt className="text-note">{term}</dt>
                          <dd className="text-end font-medium text-ink">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                ) : (
                  <div className="relative flex-1">
                    <Image
                      src="/stages/ingredients.webp"
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 30vw, 100vw"
                      className="specimen p-4"
                    />
                  </div>
                )}
              </div>
              <div className="mt-5 border-t border-ink/10 pt-4">
                <h3 className="caption flex items-baseline gap-2.5">
                  <span aria-hidden className="font-mono text-xs text-note">01</span>
                  {dict.home.steps[0].title}
                </h3>
                <p className="mt-2 text-small leading-relaxed text-note">{dict.home.steps[0].body}</p>
              </div>
            </motion.div>

            {/* Step 02: Obsidian Mixology Chamber */}
            <motion.div {...reveal(1)} className="flex flex-col">
              <div
                className="relative flex h-[20.5rem] items-center justify-center overflow-hidden rounded-[22px] bg-night p-6 text-ivory"
                style={{
                  background:
                    "radial-gradient(circle at 50% 24%, rgba(245,241,232,0.12) 0%, rgba(14,13,11,0) 64%), var(--color-night)",
                }}
              >
                <div className="relative size-[13.5rem]">
                  <Image
                    src="/stages/shaker.webp"
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 24vw, 60vw"
                    className="specimen drop-shadow-[0_24px_32px_rgba(0,0,0,0.65)]"
                  />
                </div>
                <span className="absolute right-4 bottom-4 rounded-full border border-ivory/15 bg-ivory/[0.06] px-3 py-1 font-mono text-[11px] tracking-[0.12em] text-ivory/75 uppercase backdrop-blur-sm">
                  CN · EN
                </span>
              </div>
              <div className="mt-5 border-t border-ink/10 pt-4">
                <h3 className="caption flex items-baseline gap-2.5">
                  <span aria-hidden className="font-mono text-xs text-note">02</span>
                  {dict.home.steps[1].title}
                </h3>
                <p className="mt-2 text-small leading-relaxed text-note">{dict.home.steps[1].body}</p>
              </div>
            </motion.div>

            {/* Step 03: The Resulting Pour */}
            <motion.div {...reveal(2)} className="flex flex-col">
              {exampleDrink ? (
                <Link href={localizePath(`/cocktail/${exampleDrink.slug}`, locale)} className="group block">
                  <Specimen
                    src={exampleDrink.imageUrl}
                    alt={exampleDrink.name}
                    mood={exampleDrink.mood}
                    sizes="(min-width: 1024px) 32vw, 100vw"
                    entrance={revealPicture(2)}
                    className="h-[20.5rem]"
                  />
                </Link>
              ) : (
                <div
                  className="studio-plinth h-[20.5rem] rounded-[22px]"
                  style={{ "--plinth-mood": MOOD_COLORS.romantic } as CSSProperties}
                />
              )}
              <div className="mt-5 border-t border-ink/10 pt-4">
                <h3 className="caption flex items-baseline gap-2.5">
                  <span aria-hidden className="font-mono text-xs text-note">03</span>
                  {dict.home.steps[2].title}
                </h3>
                <p className="mt-2 text-small leading-relaxed text-note">{dict.home.steps[2].body}</p>
                {exampleDrink && (
                  <Link
                    href={localizePath(`/cocktail/${exampleDrink.slug}`, locale)}
                    className="link group/link mt-2 inline-flex min-h-10 items-center gap-1.5 text-small font-medium text-ink"
                  >
                    {exampleDrink.name} · {dict.home.ticket.read}
                    <span aria-hidden className="arrow">→</span>
                  </Link>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 3. Curated Cellar Menu Preview */}
      {pictured.length > 0 && (
        <section className="border-t border-ink/10 py-18 sm:py-24" aria-labelledby="menu-title">
          <div className="frame">
            <div className="flex flex-col gap-5 border-b border-ink/11 pb-6 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <motion.h2 {...reveal(0)} id="menu-title" className="text-head">
                  {dict.home.menuTitle}
                </motion.h2>
                <motion.p {...reveal(1)} className="measure mt-3 text-lead text-note">
                  {dict.home.menuStatement}
                </motion.p>
              </div>
              <motion.div {...reveal(1)}>
                <Button
                  variant="secondary"
                  size="lg"
                  render={<Link href={localizePath("/gallery", locale)} />}
                >
                  {dict.home.viewMenu} <span aria-hidden>→</span>
                </Button>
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

      {/* 4. Personal Browser Cellar */}
      <RecentDrinks
        locale={locale}
        title={dict.home.yoursTitle}
        hint={dict.home.yoursHint}
        more={dict.home.yoursMore}
        less={dict.home.yoursLess}
        backup={dict.backup}
      />

      {/* 5. Nocturnal Bar Closing Spotlight */}
      {finale && (
        <section className="frame pt-4 pb-2 sm:pt-8" aria-labelledby="close-title">
          <div
            className="obsidian-grain overflow-hidden rounded-[32px] border border-ivory/10 bg-night text-ivory shadow-[0_28px_72px_-32px_rgba(14,13,11,0.55)]"
            style={{
              background: `radial-gradient(circle at 22% 50%, color-mix(in srgb, ${MOOD_COLORS[finale.mood ?? "romantic"]} 18%, transparent) 0%, transparent 56%), var(--color-night)`,
            }}
          >
            <div className="grid items-center gap-8 p-7 sm:p-10 lg:grid-cols-12 lg:gap-14 lg:p-16">
              <motion.div {...revealPicture(0)} className="lg:col-span-5">
                <Link href={localizePath(`/cocktail/${finale.slug}`, locale)} className="group block">
                  <div
                    className="alcove-arch relative mx-auto aspect-[4/4.2] w-full max-w-[23rem] overflow-hidden"
                    style={{ "--plinth-mood": MOOD_COLORS[finale.mood ?? "romantic"] } as CSSProperties}
                  >
                    <Image
                      src={finale.imageUrl!}
                      alt={finale.name}
                      fill
                      sizes="(min-width: 1024px) 34vw, 90vw"
                      className="specimen p-7 transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.045]"
                    />
                    <span className="pointer-events-none absolute bottom-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-night/85 px-3.5 py-1.5 text-xs font-medium text-ivory backdrop-blur-md">
                      {finale.name}
                      <span aria-hidden className="text-ivory/60">→</span>
                    </span>
                  </div>
                </Link>
              </motion.div>
              <div className="lg:col-span-6 lg:col-start-7">
                <motion.p
                  {...reveal(0)}
                  className="mb-3 font-mono text-[11px] tracking-[0.16em] text-ivory/55 uppercase"
                >
                  {dict.home.closeEyebrow}
                </motion.p>
                <motion.h2 {...reveal(0)} id="close-title" className="title text-ivory">
                  {dict.home.closeTitle}
                </motion.h2>
                <motion.p {...reveal(1)} className="measure mt-5 text-lead text-ivory/78">
                  {dict.home.closeBody}
                </motion.p>
                <motion.p {...reveal(2)} className="mt-4 font-mono text-xs tracking-[0.14em] text-ivory/60 uppercase">
                  {dict.home.closeFact}
                </motion.p>
                <motion.div {...reveal(3)} className="mt-9 flex flex-wrap items-center gap-4">
                  <Button
                    render={<Link href={localizePath("/questions", locale)} />}
                    className="h-12 border-ivory bg-ivory px-8 font-semibold text-night shadow-none hover:border-surface hover:bg-surface hover:text-night max-sm:w-full"
                  >
                    {dict.home.cta} <span aria-hidden>→</span>
                  </Button>
                  <Link
                    href={localizePath("/gallery", locale)}
                    className="group/sec inline-flex h-12 items-center gap-1.5 px-2 text-small font-medium text-ivory/75 transition-colors hover:text-ivory max-sm:w-full max-sm:justify-center"
                  >
                    <span>{dict.home.closeSecondary}</span>
                    <span aria-hidden className="arrow">→</span>
                  </Link>
                </motion.div>
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
