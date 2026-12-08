import Link from "next/link";
import * as motion from "motion/react-client";
import type { CSSProperties } from "react";
import { enter } from "@/lib/motion";
import { format, type Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { AlcoholLevel, Mood } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS } from "@/lib/moods";
import { MakeWorkbench } from "@/components/MakeWorkbench";
import { Specimen } from "@/components/Specimen";
import { SpecimenLightbox } from "@/components/SpecimenLightbox";

type Labels = Pick<Dictionary, "recipe" | "vocab" | "guided" | "bar" | "detail">;

const STRENGTH_BARS: Record<AlcoholLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

/**
 * Architectural Tasting Monograph Sheet: sticky mineral pigment specimen bay,
 * editorial serif masthead, hairline spec ledger, left-ruled tasting note, and
 * synchronized Home-Bar Make Workbench.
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
    <article className="bg-canvas">
      <section className={breadcrumb ? "sheet pt-7 sm:pt-10" : "sheet pt-10 sm:pt-14"}>
        {breadcrumb && <div data-no-print className="mb-7 sm:mb-9">{breadcrumb}</div>}
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="mx-auto w-full max-w-[30rem] lg:sticky lg:top-20 lg:col-span-5 lg:max-w-none">
            <Specimen
              src={imageUrl}
              alt={recipe.name}
              mood={mood}
              priority
              develop={develop}
              transitionName={`drink-${ticketKey}`}
              sizes="(min-width: 1024px) 38vw, 94vw"
              entrance={enter(0)}
              className="aspect-[4/4.7] w-full lg:aspect-[4/4.9]"
              badge={
                moodLabel ? (
                  <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-[2px] border border-ink/15 bg-elevated/88 px-2.5 py-1 text-[11px] font-medium tracking-[0.04em] text-ink backdrop-blur-sm">
                    <span aria-hidden className="size-2 rounded-[1px] ring-1 ring-ink/10" style={{ backgroundColor: moodHex }} />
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
                  {photoFallback}
                </>
              }
            />
          </div>

          <div className="lg:col-span-7">
            {recipe.altName && recipe.altName !== recipe.name && (
              <motion.p {...enter(1)} className="eyebrow-mono text-note">
                {recipe.altName}
              </motion.p>
            )}
            <motion.h1 {...enter(1)} tabIndex={-1} className="drink-name mt-2 text-ink focus:outline-none">
              {recipe.name}
            </motion.h1>

            <motion.p {...enter(2)} className="measure mt-5 text-lead text-note">
              {recipe.description}
            </motion.p>

            {/* Flavor Tags: crisp 1px architectural chips */}
            {recipe.flavorProfiles.length > 0 && (
              <motion.div {...enter(2)} className="mt-6 flex flex-wrap gap-2">
                {recipe.flavorProfiles.map((flavor) => (
                  <Link
                    key={flavor}
                    href={`${localizePath("/gallery", locale)}?flavor=${flavor}`}
                    className="inline-flex items-center rounded-[2px] border border-ink/18 bg-elevated px-3 py-1 text-xs font-medium text-ink transition-colors duration-[var(--dur-feedback)] hover:border-ink/45 hover:bg-surface"
                  >
                    {vocab.flavors[flavor]}
                  </Link>
                ))}
              </motion.div>
            )}

            {/* Architectural Spec Ledger */}
            <motion.dl
              {...enter(3)}
              className="mt-8 grid grid-cols-2 gap-y-5 border-y border-ink/[0.14] py-5 sm:grid-cols-4 sm:gap-x-6 sm:gap-y-0"
            >
              {spirit && (
                <div>
                  <dt className="eyebrow-mono text-note">{t.spirit}</dt>
                  <dd className="mt-2 text-[0.9375rem] font-medium text-ink">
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
                <dt className="eyebrow-mono text-note">{t.strength}</dt>
                <dd className="mt-2 flex items-center gap-2 text-[0.9375rem] font-medium text-ink">
                  <span>{vocab.alcohol[recipe.alcoholLevel]}</span>
                  <span aria-hidden className="flex items-center gap-1">
                    {[1, 2, 3].map((bar) => (
                      <span
                        key={bar}
                        className={`h-1.5 w-2.5 rounded-[1px] ${bar <= strengthLevel ? "bg-ink" : "bg-ink/[0.14]"}`}
                      />
                    ))}
                  </span>
                </dd>
              </div>
              {recipe.servingGlass && (
                <div>
                  <dt className="eyebrow-mono text-note">{t.glass}</dt>
                  <dd className="mt-2 text-[0.9375rem] font-medium text-ink">{recipe.servingGlass}</dd>
                </div>
              )}
              {recipe.timeRequired && (
                <div>
                  <dt className="eyebrow-mono text-note">{t.time}</dt>
                  <dd className="mt-2 text-[0.9375rem] font-medium text-ink num">{recipe.timeRequired}</dd>
                </div>
              )}
            </motion.dl>

            {/* Editorial Left-Rule Bartender Note */}
            {(note || recipe.matchReason) && (
              <motion.blockquote
                {...enter(4)}
                className="mt-7 border-l-2 py-0.5 pl-4 text-small leading-relaxed text-ink/85 sm:pl-5"
                style={{ borderColor: moodHex } as CSSProperties}
              >
                <div className="space-y-1.5">
                  {note ? <p className="font-medium text-ink">{note}</p> : null}
                  {recipe.matchReason ? <p className="text-pretty">{recipe.matchReason}</p> : null}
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
