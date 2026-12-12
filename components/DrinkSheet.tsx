import Link from "next/link";
import * as motion from "motion/react-client";
import { MakeWorkbench } from "@/components/MakeWorkbench";
import { PantryStatusBar } from "@/components/PantryStatusBar";
import { Specimen } from "@/components/Specimen";
import { SpecimenLightbox } from "@/components/SpecimenLightbox";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { AlcoholLevel, Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_DOTS } from "@/lib/moods";
import { enter } from "@/lib/motion";

type Labels = Pick<Dictionary, "recipe" | "vocab" | "guided" | "bar" | "detail">;

const STRENGTH_BARS: Record<AlcoholLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

/**
 * COSMOS BAR Detail Specimen Sheet:
 * Sticky 24px luminous optical specimen stage on the left (with frosted pills and
 * archival specimen footer), crisp neo-grotesque recipe typography, soft metadata
 * tags, and synchronized Make Workbench on the right.
 */
export function DrinkSheet({
  locale,
  recipe,
  mood,
  imageUrl,
  dict,
  breadcrumb,
  actions,
  photoFallback,
  develop,
  more,
  moodLabel,
  ticketKey,
  note,
  cornerAction,
}: {
  locale: Locale;
  recipe: RecipeView;
  mood: Mood | null;
  imageUrl: string | null;
  dict: Labels;
  breadcrumb?: React.ReactNode;
  actions?: React.ReactNode;
  stamp?: string;
  moodLabel?: string | null;
  ticketKey: string;
  photoFallback?: React.ReactNode;
  develop?: boolean;
  more?: React.ReactNode;
  note?: string;
  cornerAction?: React.ReactNode;
}) {
  const { vocab } = dict;
  const spirit =
    recipe.baseSpirit === "other" ? recipe.ingredients[0]?.name : vocab.spirits[recipe.baseSpirit];
  const strengthLevel = STRENGTH_BARS[recipe.alcoholLevel];
  const moodDotHex = mood ? MOOD_DOTS[mood] : MOOD_DOTS.reflect;

  return (
    <article className="bg-canvas">
      <section className={breadcrumb ? "sheet pt-6 sm:pt-9" : "sheet pt-9 sm:pt-12"}>
        {breadcrumb && <div data-no-print className="mb-6 sm:mb-8">{breadcrumb}</div>}
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="mx-auto w-full max-w-[30rem] lg:sticky lg:top-24 lg:col-span-5 lg:max-w-none">
            <Specimen
              src={imageUrl}
              alt={recipe.name}
              mood={mood}
              priority
              develop={develop}
              transitionName={`drink-${ticketKey}`}
              sizes="(min-width: 1024px) 38vw, 94vw"
              entrance={enter(0)}
              className="aspect-[4/4.7] w-full rounded-[24px] lg:aspect-[4/4.9]"
              badge={
                moodLabel ? (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-ink/[0.06] bg-white/92 px-3 py-1.5 text-xs font-medium text-ink shadow-xs backdrop-blur-md">
                    <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: moodDotHex }} />
                    <span>{moodLabel}</span>
                  </span>
                ) : null
              }
              action={cornerAction}
              overlay={
                <>
                  {imageUrl && (
                    <SpecimenLightbox
                      src={imageUrl}
                      alt={recipe.name}
                      subtitle={[spirit, vocab.alcohol[recipe.alcoholLevel], recipe.servingGlass].filter(Boolean).join(" · ")}
                      mood={mood}
                      zoomLabel={format(dict.detail.inspectPhoto, { name: recipe.name })}
                      closeLabel={dict.bar.close}
                    />
                  )}
                  <div className="pointer-events-none absolute inset-x-5 bottom-4 flex items-center justify-between font-mono text-[10px] tracking-[0.12em] uppercase text-ink/40">
                    <span className="truncate">{recipe.servingGlass || "SPECIMEN"}</span>
                    <span className="shrink-0 pr-10 num">{recipe.timeRequired || ""}</span>
                  </div>
                  {photoFallback}
                </>
              }
            />
          </div>

          <div className="lg:col-span-7">
            <motion.p {...enter(0)} className="eyebrow-mono text-note/75">
              {locale === "cn" ? "COCKTAIL SPECIMEN · 配方档案" : "COCKTAIL SPECIMEN"}
            </motion.p>

            <motion.h1 {...enter(1)} tabIndex={-1} className="drink-name mt-2 text-ink focus:outline-none">
              {recipe.name}
            </motion.h1>

            {recipe.altName && recipe.altName !== recipe.name && (
              <motion.p {...enter(1)} className="mt-1.5 font-editorial text-[1.25rem] italic text-note/85">
                {recipe.altName}
              </motion.p>
            )}

            <motion.p {...enter(2)} className="measure mt-5 text-body leading-relaxed text-ink/75 sm:text-[1.0625rem]">
              {recipe.description}
            </motion.p>

            {/* Architectural Spec Ledger — replaces pill soup with crisp hairline-ruled specs */}
            <motion.dl
              {...enter(2)}
              className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-ink/[0.09] py-5 sm:grid-cols-4"
            >
              {moodLabel && mood && (
                <div>
                  <dt className="eyebrow-mono text-note/70">{dict.recipe.mood}</dt>
                  <dd className="mt-1.5 flex items-center text-small font-medium text-ink">
                    <Link
                      href={`${localizePath("/gallery", locale)}?mood=${mood}`}
                      className="group inline-flex items-center gap-1.5 transition-opacity hover:opacity-70"
                    >
                      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: moodDotHex }} />
                      <span className="group-hover:underline underline-offset-4">{moodLabel}</span>
                    </Link>
                  </dd>
                </div>
              )}

              {spirit && (
                <div>
                  <dt className="eyebrow-mono text-note/70">{dict.recipe.spirit}</dt>
                  <dd className="mt-1.5 flex items-center text-small font-medium text-ink">
                    {recipe.baseSpirit !== "other" ? (
                      <Link
                        href={`${localizePath("/gallery", locale)}?spirit=${recipe.baseSpirit}`}
                        className="transition-opacity hover:underline hover:opacity-70 underline-offset-4"
                      >
                        {spirit}
                      </Link>
                    ) : (
                      spirit
                    )}
                  </dd>
                </div>
              )}

              <div>
                <dt className="eyebrow-mono text-note/70">{dict.recipe.strength}</dt>
                <dd className="mt-1.5 flex items-center gap-2 text-small font-medium text-ink">
                  <span>{vocab.alcohol[recipe.alcoholLevel]}</span>
                  <span aria-hidden className="flex items-center gap-0.5">
                    {[1, 2, 3].map((bar) => (
                      <span
                        key={bar}
                        className={`h-[3px] w-2.5 rounded-full ${bar <= strengthLevel ? "bg-ink" : "bg-ink/15"}`}
                      />
                    ))}
                  </span>
                </dd>
              </div>

              {(recipe.servingGlass || recipe.timeRequired) && (
                <div>
                  <dt className="eyebrow-mono text-note/70">
                    {locale === "cn" ? "杯具 · 耗时" : "SERVE"}
                  </dt>
                  <dd className="mt-1.5 flex items-center text-small font-medium text-ink num">
                    {[recipe.servingGlass, recipe.timeRequired].filter(Boolean).join(" · ")}
                  </dd>
                </div>
              )}
            </motion.dl>

            {/* Quiet Typographic Flavor Notes — zero badge clutter */}
            {recipe.flavorProfiles.length > 0 && (
              <motion.div {...enter(3)} className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-small">
                <span className="eyebrow-mono mr-2 text-note/70">{dict.recipe.flavor}</span>
                {recipe.flavorProfiles.map((flavor, idx) => (
                  <span key={flavor} className="inline-flex items-baseline gap-2">
                    {idx > 0 && <span aria-hidden className="text-ink/25">·</span>}
                    <Link
                      href={`${localizePath("/gallery", locale)}?flavor=${flavor}`}
                      className="text-ink/85 transition-colors hover:text-ink hover:underline underline-offset-4"
                    >
                      {vocab.flavors[flavor]}
                    </Link>
                  </span>
                ))}
              </motion.div>
            )}

            <motion.div {...enter(3)}>
              <PantryStatusBar
                baseSpirit={recipe.baseSpirit}
                spiritLabel={spirit ?? vocab.spirits[recipe.baseSpirit]}
                ingredientNames={recipe.ingredients.map((item) => item.name)}
                spiritLabels={vocab.spirits}
                locale={locale}
                labels={dict.bar}
              />
            </motion.div>

            {/* Signed Editorial Bartender Note — open hairline quote instead of SaaS gray callout */}
            {(note || recipe.matchReason) && (
              <motion.blockquote
                {...enter(4)}
                className="relative mt-7 pl-5"
              >
                <span
                  aria-hidden
                  className="absolute inset-y-0.5 left-0 w-[2px]"
                  style={{ backgroundColor: moodDotHex }}
                />
                <p className="eyebrow-mono text-note/70">
                  {locale === "cn" ? "BARTENDER'S NOTE · 调酒师手记" : "BARTENDER'S NOTE"}
                </p>
                <div className="mt-2 space-y-1.5">
                  {note ? <p className="font-editorial text-[1.0625rem] font-medium text-ink">{note}</p> : null}
                  {recipe.matchReason ? (
                    <p className="text-pretty font-editorial text-[1.0625rem] leading-relaxed text-ink/75">
                      “{recipe.matchReason}”
                    </p>
                  ) : null}
                </div>
              </motion.blockquote>
            )}

            {actions && <motion.div {...enter(5)} data-no-print className="mt-8">{actions}</motion.div>}
          </div>
        </div>
      </section>

      <MakeWorkbench
        ticketKey={ticketKey}
        recipe={recipe}
        mood={mood}
        dict={{ recipe: dict.recipe, guided: dict.guided, bar: dict.bar }}
      />

      {more}
    </article>
  );
}
