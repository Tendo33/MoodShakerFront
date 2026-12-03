import * as motion from "motion/react-client";
import { enter, reveal, stampPress, ticketFeed } from "@/lib/motion";
import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { IngredientChecklist } from "@/components/IngredientChecklist";
import { MethodSteps } from "@/components/MethodSteps";
import { Specimen } from "@/components/Specimen";

type Labels = Pick<Dictionary, "recipe" | "vocab">;

/**
 * One drink: the glass on its mood's field, the name and the ticket beside it,
 * then the note and the recipe on the paper. Used by both the private and the
 * public page.
 */
export function DrinkSheet({
  recipe,
  mood,
  imageUrl,
  dict,
  actions,
  photoFallback,
  develop,
  more,
  stamp,
  moodLabel,
  ticketKey,
  note,
}: {
  recipe: RecipeView;
  mood: Mood | null;
  imageUrl: string | null;
  dict: Labels;
  /** Under the facts in the hero: publish, share, or a call to shake one. */
  actions?: React.ReactNode;
  /** The stamp, printed once because this order became a drink. */
  stamp?: string;
  /** The mood in the page's language, when the order named one. */
  moodLabel?: string | null;
  /** Slug or id. Printed as the slip number on the ticket header. */
  ticketKey: string;
  /** Shown in the picture's place while there is no photograph. */
  photoFallback?: React.ReactNode;
  /** The photograph arrives after the page (a private drink): fade it in when it loads. */
  develop?: boolean;
  /** Closes the page, e.g. other drinks poured for the same mood. */
  more?: React.ReactNode;
  /** A fact about this order the recipe text must not have to remember. */
  note?: string;
}) {
  const { recipe: t, vocab } = dict;
  // `other` is the filter bucket for a liqueur, amaro, or vermouth. The
  // ticket names the drink's first ingredient instead of printing "其他".
  const spirit =
    recipe.baseSpirit === "other" ? recipe.ingredients[0]?.name : vocab.spirits[recipe.baseSpirit];
  const facts = [
    { term: t.spirit, value: spirit ?? "" },
    { term: t.strength, value: vocab.alcohol[recipe.alcoholLevel] },
    { term: t.glass, value: recipe.servingGlass },
    { term: t.time, value: recipe.timeRequired },
    {
      term: t.flavor,
      value: recipe.flavorProfiles.map((flavor) => vocab.flavors[flavor]).join(" · "),
    },
  ].filter((row): row is { term: string; value: string } => Boolean(row?.value));

  return (
    <article className="bg-bone">
      {/* The glass is a plate. The name and the ticket are a slip beside it,
          on the paper, in one column. The colour stays inside the plate. */}
      <section className="sheet pt-8 lg:pt-12">
        <div className="grid gap-x-12 gap-y-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <Specimen
            src={imageUrl}
            alt={recipe.name}
            mood={mood}
            priority
            develop={develop}
            transitionName={`drink-${ticketKey}`}
            sizes="(min-width: 1024px) 22rem, 16rem"
            entrance={enter(0)}
            className="aspect-[4/3] w-full lg:aspect-[4/5] lg:self-start"
            overlay={photoFallback}
          />
          <div>
            <motion.h1 {...enter(1)} tabIndex={-1} className="drink-name focus:outline-none">{recipe.name}</motion.h1>
            <motion.p {...enter(2)} className="edge mt-1.5 text-ink/75">{recipe.altName}</motion.p>
            <motion.p {...enter(3)} className="mt-3 text-pretty">{recipe.description}</motion.p>
            {/* The drink sheet's ticket is the home ticket: the same paper, the
                same header row, term, dotted run, value, and the stamp closing
                the foot. Not a table in a card — one ticket in two places. */}
            <motion.div {...enter(4)} className="mt-5">
              <motion.div {...ticketFeed(0.1)} className="ticket">
                <div className="flex items-baseline justify-between gap-4 border-b border-ink/75 pb-2">
                  <span className="edge shrink-0 text-note">{moodLabel ?? "MoodShaker"}</span>
                  <span className="edge num shrink-0">{ticketNumber(ticketKey)}</span>
                </div>
                <dl className="mt-3 space-y-2">
                  {facts.map((row) => (
                    <div key={row.term} className="flex items-baseline gap-2">
                      <dt className="edge shrink-0 text-note">{row.term}</dt>
                      <span aria-hidden className="leader" />
                      <dd className="min-w-0 max-w-[12em] text-end text-[0.9375rem] font-medium leading-snug text-pretty">{row.value}</dd>
                    </div>
                  ))}
                </dl>
                {/* The reason is a line on the slip. A labelled block above the
                    recipe was announcing the sentence instead of letting it sit
                    with the order. */}
                {note ? <p className="mt-4 text-pretty text-[0.875rem] leading-[1.6] text-ink/75">{note}</p> : null}
                {recipe.matchReason ? (
                  <p className="mt-3 text-pretty text-[0.875rem] leading-[1.6] break-keep text-ink/75">{recipe.matchReason}</p>
                ) : null}
                {stamp ? (
                  <div className="mt-4 flex justify-end">
                    <motion.span {...stampPress(0.4)} className="stamp">{stamp}</motion.span>
                  </div>
                ) : null}
                <div className="ticket-tear -mb-px mt-5" aria-hidden="true" />
              </motion.div>
            </motion.div>
            {actions && <motion.div {...enter(5)} className="mt-5">{actions}</motion.div>}
          </div>
        </div>
      </section>

      <div className="sheet section-gap grid gap-x-10 gap-y-10 lg:grid-cols-2">
        <div>
          <section aria-labelledby="ingredients-heading">
            <motion.h2 {...reveal(0)} id="ingredients-heading" className="text-section">
              {t.ingredients}
            </motion.h2>
            <IngredientChecklist
              items={recipe.ingredients}
              substituteLabel={t.substitute}
              measures={{
                label: t.measure,
                "as-written": t.measureAsWritten,
                oz: t.measureOz,
                tbsp: t.measureTbsp,
              }}
            />
          </section>

          {recipe.tools.length > 0 && (
            <section className="mt-8" aria-labelledby="tools-heading">
              <motion.h2 {...reveal(0)} id="tools-heading" className="label">
                {t.tools}
              </motion.h2>
              <ul className="mt-4 space-y-3 text-pretty">
                {recipe.tools.map((tool, index) => (
                  <motion.li {...reveal(index)} key={index}>
                    <p>
                      {tool.name}
                      {tool.alternative ? (
                        <span className="text-note">
                          {" "}
                          · {t.alternative} {tool.alternative}
                        </span>
                      ) : null}
                    </p>
                  </motion.li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section aria-labelledby="method-heading">
          <motion.h2 {...reveal(0)} id="method-heading" className="text-section">
            {t.method}
          </motion.h2>
          <MethodSteps steps={recipe.steps} />
        </section>
      </div>
      {more}
    </article>
  );
}

/** Stable slip number. The same key always prints the same four digits. */
function ticketNumber(key: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const n = (hash >>> 0) % 10000 || 1;
  return `No. ${String(n).padStart(4, "0")}`;
}
