import * as motion from "motion/react-client";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/action-button";
import { HomeMenuGrid } from "@/components/HomeMenuGrid";
import { MoodPlinth, type PlinthDrink } from "@/components/MoodPlinth";
import { RecentDrinks } from "@/components/RecentDrinks";
import { listPublishedDrinks } from "@/lib/db/drinks";
import { getDictionary } from "@/lib/dictionaries";
import { isLocale, localizePath, type Locale } from "@/lib/i18n";
import { reveal } from "@/lib/motion";
import { pageMetadata } from "@/lib/seo";
import { orEmpty, summarize } from "@/lib/summaries";

export async function generateMetadata({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : "cn";
  const dict = getDictionary(locale);
  return pageMetadata({
    locale,
    path: "/",
    title: dict.meta.homeTitle,
    description: dict.meta.homeDescription,
    absoluteTitle: true,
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

  const [stepOne, stepTwo, stepThree] = dict.home.steps;

  return (
    <>
      {/* 1. COSMOS BAR 3-Depth Spatial Floating Cocktail Hero */}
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
        <section className="bg-white text-ink" aria-labelledby="home-title">
          <div className="frame py-24 text-center">
            <h1 id="home-title" className="headline text-ink">
              {dict.home.headline[0]}
              <br />
              {dict.home.headline[1]}
            </h1>
            <p className="mx-auto mt-5 max-w-[44ch] text-lead text-note">{dict.home.lede}</p>
            <Button render={<Link href={localizePath("/questions", locale)} />} className="mt-8">
              <span>{dict.home.cta}</span>
              <ArrowRight className="size-4 arrow" strokeWidth={1.75} aria-hidden />
            </Button>
          </div>
        </section>
      )}

      {/* 2. Cosmos 3-Panel Mood Triptychs & Curated Menu */}
      {pictured.length > 0 && (
        <section id="home-clusters" className="bg-white py-16 sm:py-22" aria-labelledby="menu-title">
          <div className="frame">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <motion.h2 {...reveal(0)} id="menu-title" className="text-section text-ink">
                {locale === "cn" ? "按今晚的心情" : dict.home.menuTitle}
              </motion.h2>
              <Link
                href={localizePath("/gallery", locale)}
                className="group/link inline-flex items-center gap-1.5 text-small font-medium text-note transition-colors hover:text-ink"
              >
                <span>{dict.home.viewMenu}</span>
                <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
              </Link>
            </div>

            <HomeMenuGrid
              locale={locale}
              drinks={pictured}
              dict={{ home: dict.home, options: dict.options, vocab: dict.vocab, bar: dict.bar }}
            />
          </div>
        </section>
      )}

      {/* 3. Asymmetric 1-Lead Nocturnal + 2-Side Optical Method Bento */}
      <section className="bg-white py-10 sm:py-16" aria-labelledby="steps-title">
        <div className="frame">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <motion.h2 {...reveal(0)} id="steps-title" className="text-section text-ink">
              {dict.home.stepsTitle}
            </motion.h2>
            <Link
              href={localizePath("/questions", locale)}
              className="group/link inline-flex items-center gap-1.5 text-small font-medium text-note transition-colors hover:text-ink"
            >
              <span>{dict.home.cta}</span>
              <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Lead Nocturnal Studio Card (7 cols, 2 rows) */}
            <div
              className="group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[24px] bg-night p-8 text-white sm:p-10 lg:col-span-7 lg:row-span-2"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 78% 58%, rgba(46, 160, 114, 0.16), transparent 54%)",
              }}
            >
              <div className="relative z-10 max-w-[360px]">
                <p className="eyebrow-mono text-white/55">{dict.home.methodEyebrow}</p>
                <h3 className="mt-3 font-sans text-[1.75rem] font-bold leading-[1.22] text-white sm:text-[2rem]">
                  {stepOne?.title ?? dict.home.closeTitle}
                </h3>
                <p className="mt-3.5 text-small leading-relaxed text-white/65 sm:text-[0.9375rem]">
                  {stepOne?.body ?? dict.home.closeBody}
                </p>
              </div>

              <div className="relative z-10 mt-8">
                <Button
                  render={<Link href={localizePath("/questions", locale)} />}
                  className="bg-white text-ink hover:bg-white/90"
                >
                  <span>{dict.home.cta}</span>
                  <ArrowRight className="size-4 arrow" strokeWidth={2} aria-hidden />
                </Button>
              </div>

              <div className="pointer-events-none absolute right-4 bottom-2 h-[220px] w-[160px] opacity-40 transition-transform duration-500 ease-out group-hover:-translate-y-1.5 sm:right-8 sm:bottom-5 sm:h-[290px] sm:w-[210px] sm:opacity-95">
                <Image
                  src="/stages/shaker.webp"
                  alt=""
                  fill
                  quality={92}
                  sizes="220px"
                  className="specimen drop-shadow-[0_28px_40px_rgba(0,0,0,0.88)]"
                />
              </div>
            </div>

            {/* Side Card 02 */}
            {stepTwo && (
              <div className="flex min-h-[184px] flex-col justify-end rounded-[24px] bg-surface p-7 sm:p-8 lg:col-span-5">
                <p className="eyebrow-mono text-note">02</p>
                <h3 className="mt-2 font-sans text-[1.25rem] font-semibold leading-snug text-ink">
                  {stepTwo.title}
                </h3>
                <p className="mt-2 text-small leading-relaxed text-note">{stepTwo.body}</p>
              </div>
            )}

            {/* Side Card 03 */}
            {stepThree && (
              <div className="flex min-h-[184px] flex-col justify-end rounded-[24px] bg-surface p-7 sm:p-8 lg:col-span-5">
                <p className="eyebrow-mono text-note">03</p>
                <h3 className="mt-2 font-sans text-[1.25rem] font-semibold leading-snug text-ink">
                  {stepThree.title}
                </h3>
                <p className="mt-2 text-small leading-relaxed text-note">{stepThree.body}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Personal Browser Cellar (renders only when the user holds saved private drinks) */}
      <RecentDrinks
        locale={locale}
        title={dict.home.yoursTitle}
        hint={dict.home.yoursHint}
        more={dict.home.yoursMore}
        less={dict.home.yoursLess}
        backup={dict.backup}
      />
    </>
  );
}
