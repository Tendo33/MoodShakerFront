import Link from "next/link";
import * as motion from "motion/react-client";
import type { CSSProperties } from "react";
import { enter } from "@/lib/motion";
import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { AlcoholLevel, Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS } from "@/lib/moods";
import { MakeWorkbench } from "@/components/MakeWorkbench";
import { Specimen } from "@/components/Specimen";
import { SpecimenLightbox } from "@/components/SpecimenLightbox";

type Labels = Pick<Dictionary, "recipe" | "vocab" | "guided" | "bar">;

const STRENGTH_BARS: Record<AlcoholLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

/**
 * Apple Product Detail Tasting Sheet: sticky pure studio gallery bay, crisp SF
 * display hierarchy, clean tech-spec strip, and unified Make Mode workbench.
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
  const { recipe: t, vocab } = dict;
  const spirit =
    recipe.baseSpirit === "other" ? recipe.ingredients[0]?.name : vocab.spirits[recipe.baseSpirit];
  const strengthLevel = STRENGTH_BARS[recipe.alcoholLevel];
  const moodHex = mood ? MOOD_COLORS[mood] : MOOD_COLORS.reflect;

  return (
    <article className="bg-surface">
      {/* Product Detail Hero: Studio Showcase + Tech Spec Sheet */}
      <section className={breadcrumb ? "sheet pt-6 sm:pt-8" : "sheet pt-10 sm:pt-14"}>
        {breadcrumb && <div data-no-print className="mb-6 sm:mb-8">{breadcrumb}</div>}
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="mx-auto w-full max-w-[28rem] lg:sticky lg:top-20 lg:col-span-5 lg:max-w-none">
            <Specimen
              src={imageUrl}
              alt={recipe.name}
              mood={mood}
              priority
              develop={develop}
              arched
              transitionName={`drink-${ticketKey}`}
              sizes="(min-width: 1024px) 36vw, 94vw"
              entrance={enter(0)}
              className="aspect-[4/4.5] w-full lg:aspect-[4/4.7]"
              badge={
                moodLabel ? (
                  <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-surface/95 px-3 py-1 text-xs font-medium text-ink ring-1 ring-black/[0.05]">
                    <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: moodHex }} />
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
                      zoomLabel={locale === "cn" ? `放大查看 ${recipe.name}` : `Inspect ${recipe.name}`}
                      closeLabel={dict.bar.close}
                    />
                  )}
                  {photoFallback}
                </>
              }
            />
          </div>

          <div className="lg:col-span-7">
            {recipe.altName && recipe.altName !== recipe.name && (
              <motion.p {...enter(1)} className="text-small font-medium text-note">
                {recipe.altName}
              </motion.p>
            )}
            <motion.h1 {...enter(1)} tabIndex={-1} className="drink-name mt-1.5 text-ink focus:outline-none">
              {recipe.name}
            </motion.h1>

            <motion.p {...enter(2)} className="measure mt-4 text-lead text-note">
              {recipe.description}
            </motion.p>

            {/* Flavor Tags */}
            {recipe.flavorProfiles.length > 0 && (
              <motion.div {...enter(2)} className="mt-5 flex flex-wrap gap-2">
                {recipe.flavorProfiles.map((flavor) => (
                  <Link
                    key={flavor}
                    href={`${localizePath("/gallery", locale)}?flavor=${flavor}`}
                    className="inline-flex items-center rounded-full bg-white px-3.5 py-1 text-xs font-medium text-ink shadow-[0_1px_3px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.05] transition-colors duration-[var(--dur-feedback)] hover:bg-desk/60"
                  >
                    {vocab.flavors[flavor]}
                  </Link>
                ))}
              </motion.div>
            )}

            {/* Apple Tech-Specs Grid */}
            <motion.dl
              {...enter(3)}
              className="mt-7 grid grid-cols-2 gap-y-5 border-y border-black/[0.08] py-5 sm:grid-cols-4 sm:gap-x-6 sm:gap-y-0"
            >
              {spirit && (
                <div>
                  <dt className="text-xs font-medium text-note">{t.spirit}</dt>
                  <dd className="mt-1.5 text-[0.9375rem] font-semibold text-ink">
                    {recipe.baseSpirit !== "other" ? (
                      <Link
                        href={`${localizePath("/gallery", locale)}?spirit=${recipe.baseSpirit}`}
                        className="link"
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
                <dt className="text-xs font-medium text-note">{t.strength}</dt>
                <dd className="mt-1.5 flex items-center gap-2 text-[0.9375rem] font-semibold text-ink">
                  <span>{vocab.alcohol[recipe.alcoholLevel]}</span>
                  <span aria-hidden className="flex items-center gap-1">
                    {[1, 2, 3].map((dot) => (
                      <span
                        key={dot}
                        className={`h-1.5 w-2.5 rounded-full ${dot <= strengthLevel ? "bg-ink" : "bg-black/[0.12]"}`}
                      />
                    ))}
                  </span>
                </dd>
              </div>
              {recipe.servingGlass && (
                <div>
                  <dt className="text-xs font-medium text-note">{t.glass}</dt>
                  <dd className="mt-1.5 text-[0.9375rem] font-semibold text-ink">{recipe.servingGlass}</dd>
                </div>
              )}
              {recipe.timeRequired && (
                <div>
                  <dt className="text-xs font-medium text-note">{t.time}</dt>
                  <dd className="mt-1.5 text-[0.9375rem] font-semibold text-ink num">{recipe.timeRequired}</dd>
                </div>
              )}
            </motion.dl>

            {/* Bartender Tasting Note Callout */}
            {(note || recipe.matchReason) && (
              <motion.blockquote
                {...enter(4)}
                className="mt-6 flex gap-3.5 rounded-[22px] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] sm:p-5"
              >
                <span
                  aria-hidden
                  className="w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: moodHex } as CSSProperties}
                />
                <div className="space-y-1.5 text-small leading-relaxed text-ink/85">
                  {note ? <p className="font-semibold text-ink">{note}</p> : null}
                  {recipe.matchReason ? <p className="text-pretty">{recipe.matchReason}</p> : null}
                </div>
              </motion.blockquote>
            )}

            {actions && <motion.div {...enter(5)} data-no-print className="mt-7">{actions}</motion.div>}
          </div>
        </div>
      </section>

      {/* Unified Home-Bar Make Workbench + Full-Screen Guided Mode + Bar Diary */}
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
