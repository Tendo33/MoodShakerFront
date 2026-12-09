import Link from "next/link";
import * as motion from "motion/react-client";
import { MakeWorkbench } from "@/components/MakeWorkbench";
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
    <article className="bg-white">
      <section className={breadcrumb ? "sheet pt-6 sm:pt-9" : "sheet pt-9 sm:pt-12"}>
        {breadcrumb && <div data-no-print className="mb-6 sm:mb-8">{breadcrumb}</div>}
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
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
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-ink shadow-xs backdrop-blur-md">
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
                  <div className="pointer-events-none absolute inset-x-5 bottom-4 flex items-center justify-between font-mono text-[10.5px] tracking-[0.08em] uppercase text-ink/35">
                    <span className="truncate">{recipe.servingGlass || "SPECIMEN"}</span>
                    <span className="shrink-0 pr-10 num">{recipe.timeRequired || ""}</span>
                  </div>
                  {photoFallback}
                </>
              }
            />
          </div>

          <div className="lg:col-span-7">
            <motion.h1 {...enter(1)} tabIndex={-1} className="drink-name text-ink focus:outline-none">
              {recipe.name}
            </motion.h1>

            {recipe.altName && recipe.altName !== recipe.name && (
              <motion.p {...enter(1)} className="mt-1.5 text-[0.9375rem] text-note">
                {recipe.altName}
              </motion.p>
            )}

            <motion.p {...enter(2)} className="measure mt-4 text-body leading-relaxed text-note sm:text-[1.0625rem]">
              {recipe.description}
            </motion.p>

            {/* Soft Cosmos Spec & Flavor Pills */}
            <motion.div {...enter(2)} className="mt-5 flex flex-wrap gap-2">
              {moodLabel && mood && (
                <Link
                  href={`${localizePath("/gallery", locale)}?mood=${mood}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-desk"
                >
                  <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: moodDotHex }} />
                  <span>{moodLabel}</span>
                </Link>
              )}
              {spirit &&
                (recipe.baseSpirit !== "other" ? (
                  <Link
                    href={`${localizePath("/gallery", locale)}?spirit=${recipe.baseSpirit}`}
                    className="inline-flex items-center rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-desk"
                  >
                    {spirit}
                  </Link>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-ink">
                    {spirit}
                  </span>
                ))}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-ink">
                <span>{vocab.alcohol[recipe.alcoholLevel]}</span>
                <span aria-hidden className="flex items-center gap-0.5">
                  {[1, 2, 3].map((bar) => (
                    <span
                      key={bar}
                      className={`h-1.5 w-2 rounded-full ${bar <= strengthLevel ? "bg-ink" : "bg-ink/15"}`}
                    />
                  ))}
                </span>
              </span>
              {recipe.servingGlass && (
                <span className="inline-flex items-center rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-note">
                  {recipe.servingGlass}
                </span>
              )}
              {recipe.timeRequired && (
                <span className="inline-flex items-center rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-note num">
                  {recipe.timeRequired}
                </span>
              )}
              {recipe.flavorProfiles.map((flavor) => (
                <Link
                  key={flavor}
                  href={`${localizePath("/gallery", locale)}?flavor=${flavor}`}
                  className="inline-flex items-center rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-note transition-colors hover:bg-desk hover:text-ink"
                >
                  {vocab.flavors[flavor]}
                </Link>
              ))}
            </motion.div>

            {/* Bartender Note — inset vertical accent bar, zero corner curvature artifact */}
            {(note || recipe.matchReason) && (
              <motion.blockquote
                {...enter(4)}
                className="relative mt-6 overflow-hidden rounded-[18px] bg-surface/80 py-4 pr-5 pl-6 text-small leading-relaxed text-ink/85"
              >
                <span
                  aria-hidden
                  className="absolute inset-y-3.5 left-3 w-[2.5px] rounded-full"
                  style={{ backgroundColor: moodDotHex }}
                />
                <div className="space-y-1">
                  {note ? <p className="font-semibold text-ink">{note}</p> : null}
                  {recipe.matchReason ? <p className="text-pretty text-note">{recipe.matchReason}</p> : null}
                </div>
              </motion.blockquote>
            )}

            {actions && <motion.div {...enter(5)} data-no-print className="mt-7">{actions}</motion.div>}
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
