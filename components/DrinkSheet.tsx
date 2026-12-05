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

type Labels = Pick<Dictionary, "recipe" | "vocab" | "guided" | "bar">;

const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;

const STRENGTH_BARS: Record<AlcoholLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

/**
 * Zero-Card-Soup Editorial Cocktail Tasting Sheet: arched back-lit gallery
 * alcove, hairline spec bar, open-air Make Mode ingredients ledger, sculptural
 * numbered steps, and one-tap Full-Screen Guided Mix Mode.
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
      {/* Hero Showcase: Arched Museum Alcove + Editorial Tasting Ledger */}
      <section className={breadcrumb ? "sheet pt-5 sm:pt-7 lg:pt-8" : "sheet pt-8 sm:pt-12 lg:pt-14"}>
        {breadcrumb && <div data-no-print className="mb-6 sm:mb-8">{breadcrumb}</div>}
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="mx-auto w-full max-w-[27rem] lg:col-span-5 lg:max-w-none">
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
                <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-elevated/84 px-3.5 py-1 text-xs font-medium text-ink/85 shadow-sm backdrop-blur-md">
                  <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: moodHex }} />
                  <span>{moodLabel ?? "MoodShaker"}</span>
                  <span aria-hidden className="text-ink/25">·</span>
                  <span className="font-mono text-[11px] text-note num">{ticketNumber(ticketKey)}</span>
                </span>
              }
              action={cornerAction}
              overlay={photoFallback}
            />
          </div>

          <div className="lg:col-span-7">
            {recipe.altName && recipe.altName !== recipe.name && (
              <motion.p
                {...enter(1)}
                className={
                  HAS_CJK.test(recipe.altName)
                    ? "text-small font-medium tracking-[0.06em] text-note"
                    : "flourish text-[1.4375rem] leading-none text-note sm:text-[1.625rem]"
                }
              >
                {recipe.altName}
              </motion.p>
            )}
            <motion.h1 {...enter(1)} tabIndex={-1} className="drink-name mt-2 focus:outline-none">
              {recipe.name}
            </motion.h1>

            <motion.p {...enter(2)} className="measure mt-4 text-lead text-note">
              {recipe.description}
            </motion.p>

            {/* Clickable Flavor Spectrum Pills */}
            {recipe.flavorProfiles.length > 0 && (
              <motion.div {...enter(2)} className="mt-5 flex flex-wrap gap-2">
                {recipe.flavorProfiles.map((flavor) => (
                  <Link
                    key={flavor}
                    href={`${localizePath("/gallery", locale)}?flavor=${flavor}`}
                    className="inline-flex items-center rounded-full border border-ink/12 px-3 py-1 text-xs font-medium text-ink/80 transition-[background-color,border-color,color] duration-[var(--dur-feedback)] hover:border-ink/35 hover:bg-surface hover:text-ink"
                  >
                    {vocab.flavors[flavor]}
                  </Link>
                ))}
              </motion.div>
            )}

            {/* Hairline Editorial Tasting Spec Strip — ZERO white card boxes */}
            <motion.dl
              {...enter(3)}
              className="mt-7 grid grid-cols-2 gap-y-4 border-y border-ink/12 py-5 sm:grid-cols-4 sm:gap-x-6 sm:gap-y-0"
            >
              {spirit && (
                <div>
                  <dt className="font-mono text-[11px] tracking-[0.08em] text-note uppercase">{t.spirit}</dt>
                  <dd className="mt-1.5 font-medium text-ink">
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
                <dt className="font-mono text-[11px] tracking-[0.08em] text-note uppercase">{t.strength}</dt>
                <dd className="mt-1.5 flex items-center gap-2.5 font-medium text-ink">
                  <span>{vocab.alcohol[recipe.alcoholLevel]}</span>
                  <span aria-hidden className="flex items-center gap-1">
                    {[1, 2, 3].map((dot) => (
                      <span
                        key={dot}
                        className={`h-1.5 w-2.5 rounded-full ${dot <= strengthLevel ? "bg-ink" : "bg-ink/14"}`}
                      />
                    ))}
                  </span>
                </dd>
              </div>
              {recipe.servingGlass && (
                <div>
                  <dt className="font-mono text-[11px] tracking-[0.08em] text-note uppercase">{t.glass}</dt>
                  <dd className="mt-1.5 font-medium text-ink">{recipe.servingGlass}</dd>
                </div>
              )}
              {recipe.timeRequired && (
                <div>
                  <dt className="font-mono text-[11px] tracking-[0.08em] text-note uppercase">{t.time}</dt>
                  <dd className="mt-1.5 font-medium text-ink num">{recipe.timeRequired}</dd>
                </div>
              )}
            </motion.dl>

            {/* Editorial Bartender Pairing Note */}
            {(note || recipe.matchReason) && (
              <motion.blockquote
                {...enter(4)}
                className="mt-6 border-l-2 pl-4 sm:pl-5"
                style={{ borderColor: moodHex } as CSSProperties}
              >
                <div className="space-y-1.5 text-small leading-relaxed text-ink/82">
                  {note ? <p className="font-medium text-ink">{note}</p> : null}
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

function ticketNumber(key: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const n = (hash >>> 0) % 10000 || 1;
  return `No. ${String(n).padStart(4, "0")}`;
}
