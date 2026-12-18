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
        <section id="home-clusters" className="border-t border-ink/[0.075] bg-canvas py-16 sm:py-24" aria-labelledby="menu-title">
          <div className="frame">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow-mono text-note/75">
                  {locale === "cn" ? "CURATED ARCHIVE · 按情绪策展" : "CURATED BY MOOD"}
                </p>
                <motion.h2 {...reveal(0)} id="menu-title" className="text-section mt-2 text-ink">
                  {locale === "cn" ? "按今晚的心情" : dict.home.menuTitle}
                </motion.h2>
              </div>
              <Link
                href={localizePath("/gallery", locale)}
                className="group/link inline-flex items-center gap-1.5 border-b border-ink/20 pb-0.5 text-small font-medium text-ink transition-colors hover:border-ink"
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
      <section className="border-t border-ink/[0.075] bg-canvas py-14 sm:py-20" aria-labelledby="steps-title">
        <div className="frame">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow-mono text-note/75">
                {locale === "cn" ? "THE RITUAL · 定制流程" : "THE ATELIER METHOD"}
              </p>
              <motion.h2 {...reveal(0)} id="steps-title" className="text-section mt-2 text-ink">
                {dict.home.stepsTitle}
              </motion.h2>
            </div>
            <Link
              href={localizePath("/questions", locale)}
              className="group/link inline-flex items-center gap-1.5 border-b border-ink/20 pb-0.5 text-small font-medium text-ink transition-colors hover:border-ink"
            >
              <span>{dict.home.cta}</span>
              <ArrowRight className="size-3.5 arrow" strokeWidth={1.75} aria-hidden />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Lead Nocturnal Atelier Card (7 cols, 2 rows) */}
            <div
              className="group relative flex min-h-[430px] flex-col justify-between overflow-hidden rounded-[24px] border border-white/[0.08] bg-night p-8 text-white shadow-[0_24px_60px_-16px_rgba(18,18,16,0.28)] sm:p-11 lg:col-span-7 lg:row-span-2"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 82% 48%, rgba(204, 144, 32, 0.16), transparent 50%), radial-gradient(circle at 18% 92%, rgba(43, 148, 106, 0.12), transparent 46%)",
              }}
            >
              <div className="relative z-10 max-w-[400px]">
                <p className="eyebrow-mono text-white/50">{dict.home.methodEyebrow}</p>
                <h3 className="mt-3.5 font-editorial text-[2rem] font-medium leading-[1.16] text-white sm:text-[2.5rem]">
                  {dict.home.closeTitle}
                </h3>
                <p className="mt-4 text-small leading-relaxed text-white/65 sm:text-[0.9375rem]">
                  {dict.home.closeBody}
                </p>

                {stepOne && (
                  <div className="mt-6 border-t border-white/[0.1] pt-5">
                    <p className="eyebrow-mono text-white/45">
                      01 · {stepOne.title}
                    </p>
                    <p className="mt-1.5 text-small leading-relaxed text-white/75">
                      {stepOne.body}
                    </p>
                  </div>
                )}
              </div>

              <div className="relative z-10 mt-8 flex flex-wrap items-center gap-4">
                <Button
                  render={<Link href={localizePath("/questions", locale)} />}
                  className="bg-white text-ink hover:bg-white/90"
                >
                  <span>{dict.home.cta}</span>
                  <ArrowRight className="size-4 arrow" strokeWidth={1.75} aria-hidden />
                </Button>
                <span className="font-mono text-[11px] tracking-[0.08em] text-white/45">
                  {locale === "cn" ? "约 60 秒 · 免费定制" : "~60 SEC · NO SIGN-UP"}
                </span>
              </div>

              <div className="pointer-events-none absolute right-2 bottom-4 h-[230px] w-[170px] opacity-35 transition-transform duration-500 ease-out group-hover:-translate-y-1.5 sm:right-6 sm:bottom-6 sm:h-[310px] sm:w-[220px] sm:opacity-95">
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

            {/* Side Card 02 — Craft & Bilingual Recipe */}
            {stepTwo && (
              <div className="flex min-h-[205px] flex-col justify-between rounded-[24px] border border-ink/[0.08] bg-white p-7 shadow-[0_1px_2px_rgba(18,18,16,0.03)] sm:p-8 lg:col-span-5">
                <div className="flex items-center justify-between border-b border-ink/[0.06] pb-3.5">
                  <p className="eyebrow-mono text-note">02 · {stepTwo.title}</p>
                  <span className="font-mono text-[10.5px] tracking-[0.08em] text-note/70">CN / EN</span>
                </div>
                <div className="pt-5">
                  <h3 className="font-editorial text-[1.45rem] font-medium leading-snug text-ink">
                    {locale === "cn" ? "中英双语配方与定妆酒单卡" : "Bilingual recipe & studio card"}
                  </h3>
                  <p className="mt-2 text-small leading-relaxed text-note">{stepTwo.body}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10.5px] tracking-[0.06em] text-note/75">
                    <span>1× / 2× / 4×</span>
                    <span aria-hidden className="text-ink/20">·</span>
                    <span>ML / OZ / TBSP</span>
                    <span aria-hidden className="text-ink/20">·</span>
                    <span>1080×1350 PNG</span>
                  </div>
                </div>
              </div>
            )}

            {/* Side Card 03 — Home Pantry & Darkroom Guided Mix */}
            {stepThree && (
              <div className="flex min-h-[205px] flex-col justify-between rounded-[24px] border border-ink/[0.08] bg-white p-7 shadow-[0_1px_2px_rgba(18,18,16,0.03)] sm:p-8 lg:col-span-5">
                <div className="flex items-center justify-between border-b border-ink/[0.06] pb-3.5">
                  <p className="eyebrow-mono text-note">03 · {stepThree.title}</p>
                  <span className="font-mono text-[10.5px] tracking-[0.08em] text-note/70">
                    {locale === "cn" ? "暗房跟调" : "GUIDED MODE"}
                  </span>
                </div>
                <div className="pt-5">
                  <h3 className="font-editorial text-[1.45rem] font-medium leading-snug text-ink">
                    {locale === "cn" ? "家庭酒柜匹配，全屏步进跟调" : "Stock your pantry, pour step by step"}
                  </h3>
                  <p className="mt-2 text-small leading-relaxed text-note">{stepThree.body}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10.5px] tracking-[0.06em] text-note/75">
                    <span>{locale === "cn" ? "7 款常备基酒" : "7 PANTRY SPIRITS"}</span>
                    <span aria-hidden className="text-ink/20">·</span>
                    <span>{locale === "cn" ? "内置步骤计时" : "STEP TIMERS"}</span>
                    <span aria-hidden className="text-ink/20">·</span>
                    <span>{locale === "cn" ? "屏幕常亮" : "WAKE LOCK"}</span>
                  </div>
                </div>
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
        pendingName={dict.home.yoursPending}
        backup={dict.backup}
      />
    </>
  );
}
