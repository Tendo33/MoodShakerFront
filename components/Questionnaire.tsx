"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { DrinkView } from "@/lib/db/drinks";
import type { Dictionary } from "@/lib/dictionaries";
import { format } from "@/lib/dictionaries";
import { MAX_NOTES_LENGTH, type Order } from "@/lib/domain/order";
import {
  MOODS,
  SKILL_LEVELS,
  STOCKABLE_SPIRITS,
  STRENGTHS,
  STYLES,
  type Mood,
  type StockableSpirit,
} from "@/lib/domain/vocabulary";
import { callApi, parseLastOrder, readLastOrderRaw, saveDrink, saveLastOrder } from "@/lib/client";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS } from "@/lib/moods";
import { Button } from "@/components/action-button";
import { Alert, AlertDescription } from "@/components/coss/alert";
import { Fieldset, FieldsetLegend } from "@/components/coss/fieldset";
import { Textarea } from "@/components/coss/textarea";
import { Label } from "@/components/coss/label";
import { PourProgress } from "@/components/PourProgress";
import { Progress, ProgressIndicator, ProgressTrack } from "@/components/coss/progress";
import { Toggle } from "@/components/coss/toggle";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MotionImage } from "@/components/MotionImage";
import {
  DUR,
  EASE_IN,
  EASE_IN_OUT,
  EASE_OUT,
  SHAKER,
  SHAKER_REST,
  SHAKER_TRANSITION,
  BEAT,
  NUDGE,
  STEP_SHIFT,
  enter,
  notice,
  stepEnter,
  swap,
  ticketFeed,
} from "@/lib/motion";

type Labels = Pick<Dictionary, "questions" | "options" | "vocab" | "home">;
type Draft = Partial<Omit<Order, "locale" | "spirits" | "notes">> & { spirits: StockableSpirit[]; notes: string };
/** Photographs of drinks already poured for each mood, used as the mood tiles. */
export type MoodImages = Partial<Record<Mood, string[]>>;

const DRAFT_KEY = "moodshaker:draft";
const STEPS = ["mood", "strength", "bar", "style"] as const;
const EMPTY_DRAFT: Draft = { spirits: [], notes: "" };
type Direction = "forward" | "back";
/** Which way the guest is moving, so every part of a question arrives from that side. */
const DirectionContext = createContext<Direction | null>(null);
/** How long a step takes to leave: the form's exit animation runs for this long. */
const LEAVE_MS = DUR.exit * 1000;
/** The beat after a pointer picks an answer, so the choice and ticket print visibly. */
const ADVANCE_MS = 260;
/** The finished wait is shown for a moment before the drink's page opens. */
const POURED_MS = 1800;
/** The still lifes on the answers, shot by scripts/build-question-art.ts. */
const art = (name: string) => `/questions/${name}.webp`;

interface SavedDraft {
  step: number;
  draft: Draft;
}

function readDraft(): string | null {
  try {
    return sessionStorage.getItem(DRAFT_KEY);
  } catch {
    return null;
  }
}

function parseDraft(raw: string | null): SavedDraft | null {
  try {
    const saved = JSON.parse(raw ?? "null");
    if (!saved?.draft) return null;
    return {
      draft: { ...EMPTY_DRAFT, ...saved.draft },
      step: Math.min(Math.max(Number(saved.step) || 0, 0), STEPS.length - 1),
    };
  } catch {
    return null;
  }
}

const noSubscription = () => () => {};

interface Props {
  locale: Locale;
  dict: Labels;
  moodImages: MoodImages;
  /** A mood chosen on the home page or a drink page, carried in as ?mood=. */
  initialMood: Mood | null;
  /** Arrived from "shake another": start from the last order this browser sent. */
  again?: boolean;
}

/**
 * Resumes an unfinished questionnaire after a refresh. The server renders a
 * fresh form; once hydrated, a saved draft remounts it with that state. A mood
 * handed over in the URL skips the first question and replaces a draft begun
 * for another mood; a draft already continuing from that mood is kept, so a
 * refresh part-way does not lose the answers.
 */
export function Questionnaire(props: Props) {
  const raw = useSyncExternalStore(noSubscription, readDraft, () => null);
  const [initial] = useState(() => parseDraft(raw));
  const { initialMood } = props;
  const saved = useMemo(() => {
    const draft = initial ?? parseDraft(raw);
    if (!initialMood) return draft;
    return draft?.draft.mood === initialMood ? { ...draft, step: Math.max(draft.step, 1) } : null;
  }, [initial, raw, initialMood]);
  const handed = useMemo(
    () => (initialMood ? { step: 1, draft: { ...EMPTY_DRAFT, mood: initialMood } } : null),
    [initialMood],
  );
  // "Shake another" brings the last order back whole, parked on its final question:
  // one press repeats it, and the answers above lead back to change any of them.
  // A draft in progress, or a mood handed over in the URL, takes precedence.
  const lastRaw = useSyncExternalStore(noSubscription, readLastOrderRaw, () => null);
  const carried = useMemo(() => {
    if (!props.again || initialMood) return null;
    const last = parseLastOrder(lastRaw);
    return last ? { step: STEPS.length - 1, draft: { ...EMPTY_DRAFT, ...last } } : null;
  }, [props.again, initialMood, lastRaw]);
  return (
    <QuestionnaireForm
      key={saved ? "restored" : carried ? "carried" : "fresh"}
      initial={saved ?? handed ?? carried}
      {...props}
    />
  );
}

function QuestionnaireForm({ locale, dict, moodImages, initial }: Props & { initial: SavedDraft | null }) {
  const router = useRouter();
  const t = dict.questions;
  const [step, setStep] = useState(initial?.step ?? 0);
  const [draft, setDraft] = useState<Draft>(initial?.draft ?? EMPTY_DRAFT);
  const [pouring, setPouring] = useState(false);
  const [poured, setPoured] = useState(false);
  // The drink as it is first read off the bartender's pad, printed on the ticket while the page opens.
  const [printed, setPrinted] = useState<Printed | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Which way the guest is moving through the questions; the step leaves and arrives that way.
  const [direction, setDirection] = useState<Direction | null>(null);
  const [leaving, setLeaving] = useState<Direction | null>(null);
  const turning = useRef<number | null>(null);
  /** The step the guest is heading to; a second press mid-turn retargets instead of being dropped. */
  const target = useRef<number | null>(null);
  /** The beat between picking an answer and moving on, cancellable if they press Back first. */
  const advance = useRef<number | null>(null);
  useEffect(
    () => () => {
      window.clearTimeout(turning.current ?? undefined);
      window.clearTimeout(advance.current ?? undefined);
    },
    [],
  );

  // On a new question, move focus to its heading so keyboard and screen-reader
  // users start there instead of back at the top of the page. Not on first load.
  const firstStep = useRef(step);
  useEffect(() => {
    if (step === firstStep.current) return;
    firstStep.current = -1;
    // Chrome the heading instantly: a smooth scroll under a turn reads as the
    // page drifting while the question moves.
    const title = document.getElementById("question-title");
    title?.focus({ preventScroll: true });
    title?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [step]);

  // Saved on change only: writing on mount would replace the stored draft with
  // an empty one before the refreshed page has had the chance to restore it.
  const persisted = useRef({ step, draft });
  useEffect(() => {
    if (persisted.current.step === step && persisted.current.draft === draft) return;
    persisted.current = { step, draft };
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ step, draft }));
    } catch {
      // Not being able to resume after a refresh is acceptable.
    }
  }, [step, draft]);

  // The form and the waiting screen swap in place, so the page is brought back
  // to the top for the wait, and a refused order is brought into view.
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (pouring) window.scrollTo({ top: 0, behavior: "instant" });
  }, [pouring]);
  useEffect(() => {
    if (!error) return;
    // Focus as well: the button that was pressed is gone, and keyboard users would restart at the top.
    errorRef.current?.focus({ preventScroll: true });
    errorRef.current?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [error]);

  const current = STEPS[step];
  const canContinue =
    (current === "mood" && Boolean(draft.mood)) ||
    (current === "strength" && Boolean(draft.strength)) ||
    (current === "bar" && Boolean(draft.skill)) ||
    (current === "style" && Boolean(draft.style));

  function update(patch: Partial<Draft>) {
    // The step is not left here: the pending advance is cleared by `go()` only,
    // because a label click fires its onChange after the click that scheduled it.
    setDraft((previous) => ({ ...previous, ...patch }));
    setError(null);
  }

  // The current step fades out the way it is leaving, then the next one is
  // mounted. A second request mid-turn retargets it rather than being dropped,
  // so a quick Back after Next lands where the guest last pressed.
  function go(next: number) {
    if (next === step && turning.current === null) return;
    window.clearTimeout(advance.current ?? undefined);
    advance.current = null;
    window.clearTimeout(turning.current ?? undefined);
    target.current = next;
    const way: Direction = next > step ? "forward" : "back";
    setLeaving(way);
    turning.current = window.setTimeout(() => {
      turning.current = null;
      const to = target.current ?? next;
      setDirection(way);
      setLeaving(null);
      setStep(to);
    }, LEAVE_MS);
  }

  // Pointer users move on as soon as they pick, after a beat in which the choice
  // is seen to take; keyboard users (event.detail === 0, including arrow keys
  // inside a radio group) stay put and press Next. A label click arrives twice
  // (label, then input), so the target step is fixed rather than incremented.
  function advanceOnPointer(event: React.MouseEvent) {
    const next = Math.min(step + 1, STEPS.length - 1);
    if (event.detail === 0) return;
    window.clearTimeout(advance.current ?? undefined);
    advance.current = window.setTimeout(() => go(next), ADVANCE_MS);
  }

  const pouredTimer = useRef<number | null>(null);
  useEffect(() => () => window.clearTimeout(pouredTimer.current ?? undefined), []);
  // The form stays clickable through the 140ms leave, so the lock has to be a
  // ref: a second press must not send a second order before the wait screen.
  const submitting = useRef(false);

  async function submit() {
    if (submitting.current) return;
    if (!draft.mood || !draft.strength || !draft.skill || !draft.style) return;
    submitting.current = true;
    setError(null);
    // The form leaves the way a question does, then the wait screen arrives:
    // the two screens are one movement, not a cut.
    setLeaving("forward");
    turning.current = window.setTimeout(() => {
      turning.current = null;
      setLeaving(null);
      setDirection(null);
      setPouring(true);
    }, LEAVE_MS);

    const result = await callApi<{ drink: DrinkView; editToken: string }>("/api/drinks", {
      locale,
      mood: draft.mood,
      strength: draft.strength,
      spirits: draft.strength === "none" ? [] : draft.spirits,
      skill: draft.skill,
      style: draft.style,
      notes: draft.notes,
    });

    if (!result.ok) {
      window.clearTimeout(turning.current ?? undefined);
      turning.current = null;
      submitting.current = false;
      setLeaving(null);
      // The form comes back in place: no direction, so the step rises where it is
      // instead of sliding in as if the guest had advanced.
      setDirection(null);
      setPouring(false);
      setError(
        result.code === "RATE_LIMITED"
          ? t.errors.rateLimited
          : result.code === "PROVIDER_FAILED" || result.code === "SERVICE_UNAVAILABLE"
            ? t.errors.unavailable
            : t.errors.generic,
      );
      return;
    }

    const { drink, editToken } = result.data;
    saveDrink({
      id: drink.id,
      editToken,
      name: drink.recipe.name,
      createdAt: new Date().toISOString(),
      mood: drink.mood,
    });
    saveLastOrder({
      mood: draft.mood,
      strength: draft.strength,
      spirits: draft.strength === "none" ? [] : draft.spirits,
      skill: draft.skill,
      style: draft.style,
      notes: draft.notes,
    });
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      // The drink is poured either way; a stale draft only pre-fills the next order.
    }
    // The recipe is already in hand: print its name and first lines on the ticket
    // for the beat before the drink's page opens. Read defensively, a partial recipe prints less.
    setPrinted({
      name: drink.recipe.name?.[locale] ?? "",
      lines: (drink.recipe.ingredients ?? []).slice(0, 5).map((item) =>
        [item.name[locale], item.amount?.[locale], item.unit?.[locale]].filter(Boolean).join(" "),
      ),
    });
    setPoured(true);
    pouredTimer.current = window.setTimeout(() => router.push(localizePath(`/drink/${drink.id}`, locale)), POURED_MS);
  }

  // The order so far, for the questions already passed: each answer leads back to its question.
  const answers: [number, string | null][] = [
    [0, draft.mood ? dict.options.moods[draft.mood].label : null],
    [1, draft.strength ? dict.options.strengths[draft.strength].label : null],
    [
      2,
      draft.skill
        ? [
            ...(draft.strength === "none" ? [] : draft.spirits.map((spirit) => dict.vocab.spirits[spirit])),
            dict.options.skills[draft.skill].label,
          ].join(" · ")
        : null,
    ],
  ];
  const answered = answers.filter((entry): entry is [number, string] => entry[0] < step && entry[1] !== null);

  // What the live ticket prints: every line of the order, filled or still blank.
  const ticketRows: TicketRow[] = [
    { step: 0, term: dict.home.ticket.mood, value: draft.mood ? dict.options.moods[draft.mood].label : null },
    { step: 1, term: dict.home.ticket.strength, value: draft.strength ? dict.options.strengths[draft.strength].label : null },
    {
      step: 2,
      term: dict.home.ticket.spirits,
      value:
        draft.strength === "none"
          ? dict.vocab.spirits.none
          : draft.spirits.length
            ? draft.spirits.map((spirit) => dict.vocab.spirits[spirit]).join(locale === "cn" ? "、" : ", ")
            : null,
    },
    { step: 2, term: dict.home.ticket.skill, value: draft.skill ? dict.options.skills[draft.skill].label : null },
    { step: 3, term: dict.home.ticket.style, value: draft.style ? dict.options.styles[draft.style].label : null },
  ];

  // Once a mood is chosen the whole page takes its colour.
  const field = draft.mood ? MOOD_COLORS[draft.mood] : undefined;

  return (
    <div data-bleed-end className="transition-colors duration-[var(--dur-field)] ease-out" style={{ backgroundColor: field }}>
      {pouring && draft.mood ? (
        <Shaking dict={t.shaking} done={poured} printed={printed} order={{ title: t.order, rows: ticketRows, step, total: STEPS.length, progress: format(t.progress, { n: step + 1, total: STEPS.length }) }} />
      ) : (
        // A full screen for every question, with the bar and the controls at its foot:
        // they hold their place while the questions above them change length.
        <div className="frame grid grid-cols-1 gap-x-10 pt-8 pb-16 lg:grid-cols-12">
          {/* The order as it is taken: a receipt that prints beside the questions
              on a wide screen. On a phone the chips at the foot carry it. */}
          <aside className="hidden lg:col-span-4 lg:row-span-2 lg:block lg:pt-8">
            <div className="sticky top-24">
              <OrderTicket
                title={t.order}
                rows={ticketRows}
                step={step}
                total={STEPS.length}
                progress={format(t.progress, { n: step + 1, total: STEPS.length })}
                onJump={go}
              />
              <p className="mt-4 text-small text-ink/60">{t.liveHint}</p>
            </div>
          </aside>
          <div className="flex flex-col lg:col-span-8">
          <DirectionContext.Provider value={direction}>
          <motion.form
            key={current}
            id="questionnaire"
            className="mt-4 lg:mt-8"
            initial={false}
            animate={leaving ? { opacity: 0, x: leaving === "forward" ? -STEP_SHIFT : STEP_SHIFT } : { opacity: 1, x: 0 }}
            transition={{ duration: LEAVE_MS / 1000, ease: EASE_IN }}
            onSubmit={(event) => {
              event.preventDefault();
              if (!canContinue) return;
              if (current === "style") void submit();
              else go(step + 1);
            }}
          >
            {current === "mood" && (
              <Question title={t.mood.title} hint={t.mood.hint}>
                <div role="radiogroup" aria-labelledby="question-title" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {MOODS.map((mood, index) => (
                    <motion.label
                      key={mood}
                      {...stepEnter(direction, index)}
                      onClick={advanceOnPointer}
                      className="group block cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink"
                    >
                      <input
                        type="radio"
                        name="mood"
                        className="sr-only"
                        checked={draft.mood === mood}
                        onChange={() => update({ mood })}
                      />
                      {/* The chosen tile is pressed in: the glass holds still, the field
                          takes an ink edge, and its name is underlined — three quiet
                          signals instead of a moving dot. */}
                      <span
                        className="relative block aspect-square overflow-hidden transition-[scale,box-shadow] duration-[var(--dur-feedback)] ease-out group-has-checked:scale-[0.97] group-has-checked:ring-2 group-has-checked:ring-ink group-has-checked:ring-inset"
                        style={{ backgroundColor: MOOD_COLORS[mood] }}
                      >
                        {moodImages[mood]?.[0] && (
                          <span className="absolute inset-[2%]">
                            <Image src={moodImages[mood][0]} alt="" fill sizes="(min-width: 1024px) 16vw, (min-width: 640px) 33vw, 50vw" className="specimen transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.04]" />
                          </span>
                        )}
                        <Picked />
                      </span>
                      <span className="mt-3 flex flex-col gap-0.5">
                        <span className="w-fit font-display text-[clamp(1.125rem,1.05rem+0.25vw,1.375rem)] leading-snug font-semibold underline-offset-[6px] group-has-checked:underline group-has-checked:decoration-2">
                          {dict.options.moods[mood].label}
                        </span>
                        <span className="block text-small text-ink/70">{dict.options.moods[mood].note}</span>
                      </span>
                    </motion.label>
                  ))}
                </div>
              </Question>
            )}

            {current === "strength" && (
              <Question title={t.strength.title} hint={t.strength.hint}>
                <div role="radiogroup" aria-labelledby="question-title" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                  {STRENGTHS.map((strength, index) => (
                    <Choice
                      key={strength}
                      name="strength"
                      index={index}
                      checked={draft.strength === strength}
                      onChange={() => update({ strength })}
                      onClick={advanceOnPointer}
                      image={art(`strength-${strength}`)}
                      {...dict.options.strengths[strength]}
                    />
                  ))}
                </div>
              </Question>
            )}

            {current === "bar" && (
              <Question
                title={t.bar.title}
                hint={draft.strength === "none" ? t.bar.hintNoAlcohol : t.bar.hint}
              >
                {draft.strength !== "none" && (
                  <Fieldset>
                    <FieldsetLegend className="text-lead font-medium">{t.bar.spirits}</FieldsetLegend>
                    <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">
                      {STOCKABLE_SPIRITS.map((spirit, index) => (
                        <SpiritToggle
                          key={spirit}
                          index={index}
                          image={art(`spirit-${spirit}`)}
                          label={dict.vocab.spirits[spirit]}
                          pressed={draft.spirits.includes(spirit)}
                          onPressedChange={(pressed) =>
                            update({
                              spirits: pressed
                                ? [...draft.spirits, spirit]
                                : draft.spirits.filter((item) => item !== spirit),
                            })
                          }
                        />
                      ))}
                    </div>
                  </Fieldset>
                )}
                <Fieldset className={draft.strength === "none" ? "" : "mt-12"}>
                  <FieldsetLegend className="text-lead font-medium">{t.bar.skill}</FieldsetLegend>
                  <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {SKILL_LEVELS.map((skill, index) => (
                      <Choice
                        key={skill}
                        name="skill"
                        index={index}
                        checked={draft.skill === skill}
                        onChange={() => update({ skill })}
                        image={art(`skill-${skill}`)}
                        wide="skill"
                        {...dict.options.skills[skill]}
                      />
                    ))}
                  </div>
                </Fieldset>
              </Question>
            )}

            {current === "style" && (
              <Question title={t.style.title} hint={t.style.hint}>
                <div role="radiogroup" aria-labelledby="question-title" className="grid gap-2 sm:grid-cols-2">
                  {STYLES.map((style, index) => (
                    <Choice
                      key={style}
                      name="style"
                      index={index}
                      checked={draft.style === style}
                      onChange={() => update({ style })}
                      image={art(`style-${style}`)}
                      wide="style"
                      {...dict.options.styles[style]}
                    />
                  ))}
                </div>
                <div className="mt-14">
                  <div className="flex items-baseline justify-between gap-4">
                    <Label htmlFor="notes" className="text-[length:var(--text-lead)] sm:text-[length:var(--text-lead)]">
                      {t.style.notes}
                    </Label>
                    <span className="num text-small text-ink/70">
                      {format(t.style.notesCount, { n: draft.notes.length, max: MAX_NOTES_LENGTH })}
                    </span>
                  </div>
                  <Textarea
                    id="notes"
                    rows={3}
                    maxLength={MAX_NOTES_LENGTH}
                    value={draft.notes}
                    onChange={(event) => update({ notes: event.target.value })}
                    placeholder={t.style.notesPlaceholder}
                    className="mt-4 w-full resize-y"
                  />
                </div>
              </Question>
            )}

            {/* A refused order arrives like any other note: a small rise and a fade,
                and it leaves the same way when the guest changes an answer. The
                margin sits on the wrapper so the exit takes it along. */}
            <AnimatePresence initial={false}>
              {error && (
                <motion.div key="error" {...notice()} className="mt-10">
                  <Alert ref={errorRef} tabIndex={-1} variant="error" className="rounded-none bg-bone/80 focus:outline-none">
                    <AlertDescription className="text-ink">{error}</AlertDescription>
                  </Alert>
                </motion.div>
              )}
            </AnimatePresence>

          </motion.form>
          </DirectionContext.Provider>

          {/* Outside the keyed form, so the bar and the controls stay put while the question turns. */}
          <div className="pt-12">
            {/* The order so far. The slot keeps a chip row's height whether or not
                there is one, so nothing above or below it moves when it appears. */}
            <ul className="mb-5 flex min-h-9 flex-wrap items-center gap-x-2 gap-y-2 lg:hidden" aria-label={t.order}>
              <li className={`mr-1 text-ink/70 ${answered.length === 0 ? "invisible" : ""}`}>{t.order}</li>
              <AnimatePresence initial={false}>
                {answered.map(([index, label]) => (
                  <motion.li
                    key={index}
                    initial={{ opacity: 0, y: NUDGE }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                    transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                  >
                    <Button
                      size="sm"
                      variant="secondary"
                      className="bg-bone/80 hover:bg-bone data-pressed:bg-bone"
                      onClick={() => go(index)}
                    >
                      {label}
                    </Button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {/* One rule that fills as the questions go, not four blocks: the bar is
                the counter of the whole order, and the step counter beside it says
                which question is on the desk. */}
            <Progress value={((step + 1) / STEPS.length) * 100} className="gap-0">
              <ProgressTrack className="h-[3px] rounded-none bg-ink/15">
                <ProgressIndicator className="rounded-none bg-ink transition-[width] duration-[var(--dur-turn)] ease-out" />
              </ProgressTrack>
            </Progress>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4 sm:gap-6">
                {/* Back and Restart keep their places from the first question on:
                    showing them would otherwise shift the counter sideways. */}
                <Button
                  variant="link"
                  className={step === 0 ? "invisible" : undefined}
                  onClick={() => go(step - 1)}
                >
                  ← {t.back}
                </Button>
                <span className="sr-only">{format(t.progress, { n: step + 1, total: STEPS.length })}</span>
                <AnimatePresence initial={false} mode="wait">
                  <motion.p
                    key={step}
                    {...swap()}
                    className="flex items-baseline gap-1 whitespace-nowrap text-ink/70 lg:hidden"
                  >
                    <span aria-hidden className="flourish text-[2.25rem] leading-none font-semibold text-ink">{step + 1}</span>
                    <span aria-hidden className="num">/ {STEPS.length}</span>
                  </motion.p>
                </AnimatePresence>
                <Button
                  variant="link"
                  className={`opacity-70 ${step === 0 ? "invisible" : ""}`}
                  onClick={() => {
                    setDraft(EMPTY_DRAFT);
                    go(0);
                  }}
                >
                  {t.restart}
                </Button>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-3 max-sm:order-first max-sm:w-full">
                {/* The hint holds its line and fades out instead of being removed:
                    on a phone it is a whole row, and dropping it shifted the bar. */}
                <p
                  id="next-hint"
                  aria-hidden={canContinue}
                  className={`edge text-ink/70 transition-opacity duration-[var(--dur-exit)] ease-in motion-reduce:transition-none max-sm:order-last max-sm:w-full ${canContinue ? "opacity-0" : ""}`}
                >
                  {current === "bar" ? t.bar.choose : t.choose}
                </p>
                <Button
                  type="submit"
                  form="questionnaire"
                  className="max-sm:w-full disabled:border-ink/10 disabled:bg-ink/[0.08] disabled:text-ink/40 disabled:opacity-100 disabled:shadow-none"
                  disabled={!canContinue}
                  aria-describedby={canContinue ? undefined : "next-hint"}
                >
                  {/* The label changes in place as the question turns: it crosses on
                      opacity, so the button never flickers empty. */}
                  <motion.span
                    key={current}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                    className="inline-flex items-center gap-2"
                  >
                    {current === "style" ? t.submit : t.next} <span aria-hidden>→</span>
                  </motion.span>
                </Button>
              </div>
            </div>
          </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface TicketRow {
  /** The question this line answers, so a passed line can lead back to it. */
  step: number;
  term: string;
  value: string | null;
}

/** The finished drink's name and first ingredient lines, as printed under the order. */
interface Printed {
  name: string;
  lines: string[];
}

/**
 * The order as the guest gives it: one receipt, printing a line as each
 * question is answered and leaving the rest as a blank rule. It is the same
 * paper as the home page's ticket, so the funnel speaks the site's language
 * instead of asking the guest to fill in a form.
 */
function OrderTicket({
  title,
  rows,
  step,
  total,
  progress,
  onJump,
}: {
  title: string;
  rows: TicketRow[];
  step: number;
  total: number;
  progress: string;
  /** Leads back to the question a printed line answers. Absent on the wait screen. */
  onJump?: (step: number) => void;
}) {
  return (
    <motion.div {...ticketFeed()} className="ticket">
      <div className="flex items-baseline justify-between gap-4 border-b border-ink/75 pb-2.5">
        <span className="edge text-note">{title}</span>
        <span className="edge num">No. 0001</span>
      </div>
      <dl className="mt-5 space-y-3.5">
        {rows.map((row) => {
          const printed = row.value !== null;
          return (
            <div key={row.term} className="flex items-baseline gap-2">
              <dt className="edge shrink-0 text-note">{row.term}</dt>
              <span aria-hidden className="leader" />
              <dd
                className={`shrink-0 text-end text-[0.9375rem] font-medium transition-[color,opacity] duration-[var(--dur-feedback)] ease-out ${
                  printed ? "" : "text-ink/25"
                }`}
              >
                {row.value !== null && onJump && row.step < step ? (
                  <button type="button" onClick={() => onJump(row.step)} className="link">
                    {row.value}
                  </button>
                ) : (
                  (row.value ?? "—")
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="mt-8 flex items-baseline justify-between gap-4 border-t border-ink/15 pt-3">
        <span className="sr-only">{progress}</span>
        <span aria-hidden className="flex items-baseline gap-1 text-ink/70">
          <span className="flourish text-[1.75rem] leading-none font-semibold text-ink">{step + 1}</span>
          <span className="num">/ {total}</span>
        </span>
      </div>
      <div className="ticket-tear -mb-px mt-6" aria-hidden="true" />
    </motion.div>
  );
}

function Question({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  const direction = useContext(DirectionContext);
  return (
    <>
      <motion.h1
        {...stepEnter(direction)}
        id="question-title"
        tabIndex={-1}
        className="title focus:outline-none"
      >
        {title}
      </motion.h1>
      <motion.p {...stepEnter(direction, 1)} className="measure question-hint mt-5 text-balance text-lead">
        {hint}
      </motion.p>
      <div className="question-options mt-10">{children}</div>
    </>
  );
}

/**
 * The mark on a chosen answer: an ink box with the check drawn into it, the
 * same box the wait screen ticks off. CSS only, so it follows `:checked` and
 * `data-pressed` without a render.
 */
function Picked() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-2.5 right-2.5 grid size-6 place-items-center bg-ink text-bone opacity-0 transition-opacity duration-[var(--dur-feedback)] ease-out group-has-checked:opacity-100 group-data-pressed:opacity-100"
    >
      <svg viewBox="0 0 10 10" className="size-3">
        <path
          d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="square"
          className="[stroke-dasharray:10] [stroke-dashoffset:10] transition-[stroke-dashoffset] duration-[var(--dur-feedback)] ease-out group-has-checked:[stroke-dashoffset:0] group-data-pressed:[stroke-dashoffset:0]"
        />
      </svg>
    </span>
  );
}

/**
 * An answer photographed: the still life sits on the paper of the card under
 * multiply, the name is set in the list's serif and the note in the sans. The
 * photograph settles in once as the question arrives and leans in on hover.
 */
function Answer({ image, wide, index }: { image: string; wide?: "skill" | "style"; index: number }) {
  return (
    <span
      className={`relative block overflow-hidden ${
        wide === "skill"
          ? "aspect-[4/3] max-sm:aspect-square max-sm:w-[38%] max-sm:shrink-0"
          : "aspect-[4/3]"
      }`}
    >
      <MotionImage
        src={image}
        alt=""
        fill
        sizes={wide ? "(min-width: 640px) 33vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
        className="specimen transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.04]"
        data-motion=""
        initial={{ opacity: 0, scale: 1.02 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: DUR.develop, delay: Math.min(index, 3) * 0.04 + 0.08, ease: EASE_OUT }}
      />
    </span>
  );
}

function Choice({
  name,
  index,
  label,
  note,
  checked,
  onChange,
  onClick,
  image,
  wide,
}: {
  name: string;
  index: number;
  label: string;
  note: string;
  checked: boolean;
  onChange: () => void;
  onClick?: (event: React.MouseEvent) => void;
  image: string;
  wide?: "skill" | "style";
}) {
  const direction = useContext(DirectionContext);
  return (
    <motion.label
      {...stepEnter(direction, index)}
      onClick={onClick}
      className={`group relative flex cursor-pointer flex-col ${wide === "skill" ? "max-sm:flex-row max-sm:items-center" : ""} bg-bone/85 transition-[background-color,box-shadow,scale] duration-[var(--dur-feedback)] ease-out hover:bg-bone active:scale-[0.98] active:duration-[var(--dur-press)] has-checked:bg-bone has-checked:ring-2 has-checked:ring-ink has-checked:ring-inset has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink`}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onChange} />
      <Answer image={image} wide={wide} index={index} />
      <Picked />
      <span className={`block px-5 pt-1 pb-5 ${wide === "skill" ? "max-sm:py-4 max-sm:pl-1" : ""}`}>
        <span className="block font-display text-[clamp(1.125rem,1.05rem+0.25vw,1.375rem)] leading-snug font-semibold">
          {label}
        </span>
        <span className="mt-1.5 block text-ink/70">{note}</span>
      </span>
    </motion.label>
  );
}

/** A bottle on the shelf: pressed in when the guest has it at home. */
function SpiritToggle({
  index,
  image,
  label,
  pressed,
  onPressedChange,
}: {
  index: number;
  image: string;
  label: string;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
}) {
  const direction = useContext(DirectionContext);
  return (
    <motion.div {...stepEnter(direction, index)}>
      <Toggle
        pressed={pressed}
        onPressedChange={onPressedChange}
        className="group h-auto min-w-0 w-full flex-col gap-0 whitespace-normal rounded-none border-0 bg-bone/85 p-0 pb-3 sm:h-auto sm:min-w-0 text-[0.9375rem] font-medium transition-[background-color,box-shadow] duration-[var(--dur-feedback)] ease-out hover:bg-bone data-pressed:bg-bone data-pressed:ring-2 data-pressed:ring-ink data-pressed:ring-inset sm:text-[0.9375rem]"
      >
        <span className="relative block aspect-[3/4] w-full overflow-hidden">
          <MotionImage
            src={image}
            alt=""
            fill
            sizes="(min-width: 640px) 14vw, 25vw"
            className="specimen object-cover transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.04]"
            data-motion=""
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: DUR.develop, delay: Math.min(index, 3) * 0.04 + 0.08, ease: EASE_OUT }}
          />
          <Picked />
        </span>
        {label}
      </Toggle>
    </motion.div>
  );
}

/** Seconds into the wait at which each line of the work begins, spread over the minute a pour takes. */
const LINE_STARTS = [0, 6, 16, 30];

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * While the bartender works: the shaker shakes, the work is ticked off line by
 * line, and a bar and a clock show the wait is alive. The bar slows as it goes
 * and only closes when the drink is really there.
 */
function Shaking({
  dict,
  done,
  printed,
  order,
}: {
  dict: Labels["questions"]["shaking"];
  done: boolean;
  printed: Printed | null;
  order: { title: string; rows: TicketRow[]; step: number; total: number; progress: string };
}) {
  const reduce = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (done) return;
    // One clock for the bar and the counter, so they never disagree.
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [done]);

  const active = done ? dict.lines.length : LINE_STARTS.filter((start) => start <= elapsed).length - 1;

  return (
    <div
      className="frame grid min-h-[calc(100svh-4.5rem)] content-center gap-10 pt-12 pb-24 sm:min-h-[calc(100svh-5rem)] lg:grid-cols-12 lg:items-center"
      role="status"
    >
      <div className="lg:col-span-5">
        {/* The title changes in place: a cross-in on opacity, so "Shaking…"
            becoming "Poured" does not restart the whole screen. */}
        <motion.h1
          key={done ? "done" : "working"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: DUR.feedback, ease: EASE_OUT }}
          className="text-head"
        >
          {done ? dict.done : dict.title}
        </motion.h1>
        {/* Once the drink exists, the worked lines give way to the receipt: the
            name and the first ingredient lines, printed in the slot the guest is
            already reading. On a phone this is the only place the recipe shows. */}
        {done && printed ? (
          <div className="mt-10" role="group" aria-label={printed.name}>
            <motion.p {...enter(0)} className="font-display text-[1.75rem] leading-snug font-semibold">
              {printed.name}
            </motion.p>
            <ul className="mt-4 space-y-2">
              {printed.lines.map((line, index) => (
                <motion.li key={`${line}-${index}`} {...enter(index + 1)} className="edge text-note">
                  {line}
                </motion.li>
              ))}
            </ul>
          </div>
        ) : (
          <motion.ul {...enter(1)} className="mt-10 space-y-3 text-lead">
            {dict.lines.map((line, index) => {
              const state = index < active ? "done" : index === active ? "active" : "waiting";
              return (
                <li
                  key={line}
                  className={`flex items-center gap-4 transition-opacity duration-[var(--dur-feedback)] ease-out ${
                    state === "waiting" ? "opacity-35" : ""
                  }`}
                >
                  {/* A printed checklist: an empty box not yet reached, an outlined
                      box pulsing for the line being worked, a filled box with the
                      check drawn in it once the line is done. */}
                  <span
                    aria-hidden
                    className={`relative grid size-2.5 shrink-0 place-items-center border-[1.5px] transition-[background-color,border-color] duration-[var(--dur-feedback)] ease-out ${
                      state === "waiting"
                        ? "border-ink/35 bg-transparent"
                        : state === "done"
                          ? "border-ink bg-ink"
                          : "border-ink bg-transparent"
                    }`}
                  >
                    {state === "active" && !reduce && (
                      <motion.span
                        className="absolute -inset-px border-[1.5px] border-ink"
                        animate={{ opacity: [1, 0.25, 1] }}
                        transition={{ duration: DUR.ambient, ease: EASE_IN_OUT, repeat: Infinity }}
                      />
                    )}
                    {state === "done" && (
                      <svg viewBox="0 0 10 10" className="size-2.5 text-bone">
                        <motion.path
                          d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="square"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: reduce ? 0 : DUR.feedback, delay: reduce ? 0 : index * BEAT, ease: EASE_OUT }}
                        />
                      </svg>
                    )}
                  </span>
                  <span>{line}</span>
                </li>
              );
            })}
          </motion.ul>
        )}
        <motion.div {...enter(2)} className="mt-10 flex items-center gap-4" aria-hidden>
          <PourProgress done={done} seconds={40} elapsed={elapsed} className="flex-1" />
          <span className="num w-10 text-right text-ink/70">{clock(elapsed)}</span>
        </motion.div>
        {!done && <motion.p {...enter(3)} className="mt-6 text-ink/70">{dict.note}</motion.p>}
        {/* The order stays on the bar beside the work: full ticket on wider screens,
            compact slip on phones so the printed order motif carries all the way through. */}
        <motion.div {...enter(4)} className="mt-10 max-w-[24rem]">
          <OrderTicket {...order} />
        </motion.div>
      </div>
      <div className="relative mx-auto aspect-square w-full max-w-[32rem] max-lg:max-w-[240px] lg:col-span-6 lg:col-start-7">
        {/* The animation sits on the photograph itself: a moving wrapper would be
            composited on its own, and the white backdrop would cross the field as a square. */}
        <MotionImage
          src="/stages/shaker.webp"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 40vw, 320px"
          className="specimen"
          animate={done || reduce ? SHAKER_REST : SHAKER}
          transition={done || reduce ? { duration: DUR.feedback } : SHAKER_TRANSITION}
        />
      </div>
    </div>
  );
}
