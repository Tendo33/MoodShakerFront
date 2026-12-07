import * as motion from "motion/react-client";
import { reveal, revealPicture } from "@/lib/motion";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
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
      {/* 1. Flagship Apple Visual Mood Strip + Pure-White Launch Showcase */}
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
        <section className="bg-surface text-ink" aria-labelledby="home-title">
          <div className="frame py-20 text-center">
            <h1 id="home-title" className="headline text-ink">
              {dict.home.headline[0]}
              <br />
              {dict.home.headline[1]}
            </h1>
            <p className="mx-auto mt-5 max-w-[44ch] text-lead text-note">{dict.home.lede}</p>
            <Button render={<Link href={localizePath("/questions", locale)} />} className="mt-8">
              {dict.home.cta}
            </Button>
          </div>
        </section>
      )}

      {/* 2. Apple Store "Explore the lineup" — Pure White Elevated Cards on #f5f5f7 */}
      {pictured.length > 0 && (
        <section className="bg-surface pt-6 pb-20 sm:pt-10 sm:pb-28" aria-labelledby="menu-title">
          <div className="frame">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <motion.h2 {...reveal(0)} id="menu-title" className="text-head max-w-4xl text-ink">
                <span>
                  {dict.home.menuTitle}
                  {locale === "cn" ? "。" : "."}
                </span>{" "}
                <span className="text-note">{dict.home.menuStatement}</span>
              </motion.h2>
              <motion.div {...reveal(1)} className="shrink-0">
                <Link
                  href={localizePath("/gallery", locale)}
                  className="link group/link inline-flex items-center gap-1 text-[1.0625rem] font-medium"
                >
                  <span>{dict.home.viewMenu}</span>
                  <span aria-hidden className="arrow">›</span>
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

      {/* 3. Pure White Band — Apple Feature Trio ("From mood to glass.") */}
      <section className="bg-white py-20 sm:py-28" aria-labelledby="steps-title">
        <div className="frame">
          <motion.h2 {...reveal(0)} id="steps-title" className="text-head max-w-4xl text-ink">
            <span>
              {dict.home.stepsTitle}
              {locale === "cn" ? "。" : "."}
            </span>{" "}
            <span className="text-note">
              {dict.home.ctaNote}
              {locale === "cn" ? "。" : "."}
            </span>
          </motion.h2>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {/* Card 01: Interactive Guest Order Specimen */}
            <motion.div
              {...reveal(0)}
              className="group relative flex flex-col justify-between overflow-hidden rounded-[28px] bg-surface p-7 transition-transform duration-[var(--dur-turn)] hover:-translate-y-1 sm:p-8"
            >
              <div>
                <p className="text-xs font-semibold text-note">01</p>
                <h3 className="mt-1.5 font-display text-[1.625rem] font-semibold tracking-[-0.022em] text-ink">
                  {dict.home.steps[0].title}
                </h3>
                <p className="mt-2 text-small leading-relaxed text-note">{dict.home.steps[0].body}</p>
              </div>

              <div className="mt-7 rounded-[20px] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.035]">
                {exampleOrder ? (
                  <>
                    <div className="flex items-center justify-between gap-2 pb-3 text-xs font-semibold text-note">
                      <span>{dict.home.ticket.title}</span>
                      <span
                        aria-hidden
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: MOOD_COLORS[exampleOrder.mood] }}
                      />
                    </div>
                    <dl className="divide-y divide-black/[0.06]">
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
                        <div key={term} className="flex items-baseline justify-between gap-4 py-2 text-[0.8125rem]">
                          <dt className="text-note">{term}</dt>
                          <dd className="text-end font-semibold text-ink">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                ) : (
                  <div className="relative h-56">
                    <Image
                      src="/stages/ingredients.webp"
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 28vw, 90vw"
                      className="specimen p-4"
                    />
                  </div>
                )}
              </div>

              <div className="mt-5 flex justify-end">
                <Link
                  href={localizePath("/questions", locale)}
                  aria-label={dict.home.cta}
                  className="grid size-9 place-items-center rounded-full bg-[#e8e8ed] text-ink transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-ink hover:text-white active:scale-95"
                >
                  <ChevronRight className="size-4" strokeWidth={2} />
                </Link>
              </div>
            </motion.div>

            {/* Card 02: Pure Obsidian Apple "Pro" Shaker Spotlight */}
            <motion.div
              {...reveal(1)}
              className="group flex flex-col justify-between overflow-hidden rounded-[28px] bg-night p-7 text-white transition-transform duration-[var(--dur-turn)] hover:-translate-y-1 sm:p-8"
              style={{
                background:
                  "radial-gradient(circle at 50% 66%, rgba(255,255,255,0.16) 0%, rgba(0,0,0,0) 62%), #000000",
              }}
            >
              <div>
                <p className="text-xs font-semibold text-white/50">02</p>
                <h3 className="mt-1.5 font-display text-[1.625rem] font-semibold tracking-[-0.022em] text-white">
                  {dict.home.steps[1].title}
                </h3>
                <p className="mt-2 text-small leading-relaxed text-[#a1a1a6]">{dict.home.steps[1].body}</p>
              </div>

              <div className="relative mx-auto mt-6 flex h-[18rem] w-full items-center justify-center">
                <span
                  aria-hidden
                  className="pointer-events-none absolute size-[15rem] rounded-full ring-1 ring-white/[0.07]"
                />
                <div className="relative size-[17rem] transition-transform duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.04]">
                  <Image
                    src="/stages/shaker.webp"
                    alt=""
                    fill
                    quality={92}
                    sizes="(min-width: 1024px) 280px, 65vw"
                    className="specimen drop-shadow-[0_28px_42px_rgba(0,0,0,0.92)]"
                  />
                </div>
                <span className="absolute right-0 bottom-0 rounded-full bg-white/[0.12] px-3 py-1 text-[11px] font-medium tracking-[0.04em] text-white/85 backdrop-blur-md">
                  CN · EN
                </span>
              </div>
            </motion.div>

            {/* Card 03: Pure-White Resulting Cocktail Specimen */}
            <motion.div
              {...reveal(2)}
              className="group flex flex-col justify-between overflow-hidden rounded-[28px] bg-surface p-7 transition-transform duration-[var(--dur-turn)] hover:-translate-y-1 sm:p-8"
            >
              <div>
                <p className="text-xs font-semibold text-note">03</p>
                <h3 className="mt-1.5 font-display text-[1.625rem] font-semibold tracking-[-0.022em] text-ink">
                  {dict.home.steps[2].title}
                </h3>
                <p className="mt-2 text-small leading-relaxed text-note">{dict.home.steps[2].body}</p>
              </div>

              {exampleDrink ? (
                <>
                  <Link
                    href={localizePath(`/cocktail/${exampleDrink.slug}`, locale)}
                    className="relative mt-6 block h-[16.5rem] overflow-hidden rounded-[22px] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.035]"
                  >
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 opacity-70"
                      style={{
                        background: `radial-gradient(ellipse 68% 60% at 50% 100%, color-mix(in srgb, ${MOOD_COLORS[exampleDrink.mood ?? "unwind"]} 22%, transparent) 0%, transparent 75%)`,
                      }}
                    />
                    <span aria-hidden className="glass-shadow absolute inset-x-[24%] bottom-[7%] h-[6%]" />
                    <motion.div {...revealPicture(2)} className="relative size-full">
                      <Image
                        src={exampleDrink.imageUrl!}
                        alt={exampleDrink.name}
                        fill
                        quality={90}
                        sizes="(min-width: 1024px) 28vw, 88vw"
                        className="specimen scale-[1.08] p-0.5 transition-[transform,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1 group-hover:scale-[1.13]"
                      />
                    </motion.div>
                  </Link>
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <Link
                      href={localizePath(`/cocktail/${exampleDrink.slug}`, locale)}
                      className="link text-small font-medium"
                    >
                      {exampleDrink.name} · {dict.home.ticket.read}
                    </Link>
                    <Link
                      href={localizePath(`/cocktail/${exampleDrink.slug}`, locale)}
                      aria-label={exampleDrink.name}
                      className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e8e8ed] text-ink transition-[background-color,color,scale] duration-[var(--dur-feedback)] hover:bg-ink hover:text-white active:scale-95"
                    >
                      <ChevronRight className="size-4" strokeWidth={2} />
                    </Link>
                  </div>
                </>
              ) : null}
            </motion.div>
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

      {/* 5. Elevated Pure-White Apple Finale Card on #f5f5f7 */}
      {finale && (
        <section className="bg-surface pt-14 pb-4 sm:pt-20" aria-labelledby="close-title">
          <div className="frame">
            <div
              className="overflow-hidden rounded-[32px] bg-white text-ink shadow-[0_4px_28px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.04]"
              style={{
                background: `radial-gradient(circle at 76% 52%, color-mix(in srgb, ${MOOD_COLORS[finale.mood ?? "romantic"]} 14%, #ffffff) 0%, #ffffff 66%)`,
              }}
            >
              <div className="grid items-center gap-10 p-8 sm:p-12 lg:grid-cols-12 lg:gap-12 lg:p-16">
                <div className="lg:col-span-6">
                  <motion.h2 {...reveal(0)} id="close-title" className="title text-ink">
                    {dict.home.closeTitle}
                  </motion.h2>
                  <motion.p {...reveal(1)} className="measure mt-4 text-lead text-note">
                    {dict.home.closeBody}
                  </motion.p>
                  <motion.p {...reveal(2)} className="mt-3 text-small text-note/80">
                    {dict.home.closeFact}
                  </motion.p>
                  <motion.div {...reveal(3)} className="mt-8 flex flex-wrap items-center gap-5">
                    <Button
                      render={<Link href={localizePath("/questions", locale)} />}
                      className="h-11 px-7 max-sm:w-full"
                    >
                      {dict.home.cta}
                    </Button>
                    <Link
                      href={localizePath("/gallery", locale)}
                      className="link group/sec inline-flex h-11 items-center gap-1 text-[0.9375rem] font-medium max-sm:w-full max-sm:justify-center"
                    >
                      <span>{dict.home.closeSecondary}</span>
                      <span aria-hidden className="arrow">›</span>
                    </Link>
                  </motion.div>
                </div>

                <motion.div {...revealPicture(0)} className="lg:col-span-5 lg:col-start-8">
                  <Link href={localizePath(`/cocktail/${finale.slug}`, locale)} className="group block">
                    <div className="relative mx-auto aspect-square w-full max-w-[24rem]">
                      <span aria-hidden className="glass-shadow absolute inset-x-[24%] bottom-[6.5%] h-[5.5%]" />
                      <Image
                        src={finale.imageUrl!}
                        alt={finale.name}
                        fill
                        quality={92}
                        sizes="(min-width: 1024px) 400px, 84vw"
                        className="specimen scale-[1.08] p-0 transition-[transform,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.13]"
                      />
                    </div>
                    <p className="mt-1 text-center text-small font-medium text-link">
                      {finale.name} <span aria-hidden className="arrow">›</span>
                    </p>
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
