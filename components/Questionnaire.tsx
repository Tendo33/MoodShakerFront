"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { RotateCcw, Sparkles, Wine } from "lucide-react";
import { usePantry } from "@/lib/bar-store";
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
} from "@/lib/motion";

type Labels = Pick<Dictionary, "questions" | "options" | "vocab" | "home" | "bar">;
type Draft = Partial<Omit<Order, "locale" | "spirits" | "notes">> & { spirits: StockableSpirit[]; notes: string };
export type MoodImages = Partial<Record<Mood, string[]>>;

const DRAFT_KEY = "moodshaker:draft";
const STEPS = ["mood", "strength", "bar", "style"] as const;
const EMPTY_DRAFT: Draft = { spirits: [], notes: "" };
type Direction = "forward" | "back";
const DirectionContext = createContext<Direction | null>(null);
const LEAVE_MS = DUR.exit * 1000;
const ADVANCE_MS = 240;
const POURED_MS = 1800;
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
  initialMood: Mood | null;
  again?: boolean;
}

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
  const pantry = usePantry();
  const [step, setStep] = useState(initial?.step ?? 0);
  const [draft, setDraft] = useState<Draft>(initial?.draft ?? EMPTY_DRAFT);
  const [pouring, setPouring] = useState(false);
  const [poured, setPoured] = useState(false);
  const [printed, setPrinted] = useState<Printed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [direction, setDirection] = useState<Direction | null>(null);
  const [leaving, setLeaving] = useState<Direction | null>(null);
  const turning = useRef<number | null>(null);
  const target = useRef<number | null>(null);
  const advance = useRef<number | null>(null);

  useEffect(
    () => () => {
      window.clearTimeout(turning.current ?? undefined);
      window.clearTimeout(advance.current ?? undefined);
    },
    [],
  );

  const firstStep = useRef(step);
  useEffect(() => {
    if (step === firstStep.current) return;
    firstStep.current = -1;
    const title = document.getElementById("question-title");
    title?.focus({ preventScroll: true });
    const anchor = document.getElementById("question-top") ?? title;
    anchor?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [step]);

  const persisted = useRef({ step, draft });
  useEffect(() => {
    if (persisted.current.step === step && persisted.current.draft === draft) return;
    persisted.current = { step, draft };
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ step, draft }));
    } catch {
      // Acceptable when storage is unavailable.
    }
  }, [step, draft]);

  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (pouring) window.scrollTo({ top: 0, behavior: "instant" });
  }, [pouring]);
  useEffect(() => {
    if (!error) return;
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
    setDraft((previous) => ({ ...previous, ...patch }));
    setError(null);
  }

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

  function advanceOnPointer(event: React.MouseEvent) {
    const next = Math.min(step + 1, STEPS.length - 1);
    if (event.detail === 0) return;
    window.clearTimeout(advance.current ?? undefined);
    advance.current = window.setTimeout(() => go(next), ADVANCE_MS);
  }

  // Keyboard number shortcuts (1-6) on single-choice steps when not typing in an input.
  useEffect(() => {
    if (pouring) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT") return;
      const num = Number.parseInt(event.key, 10);
      if (!Number.isInteger(num) || num < 1) return;

      if (current === "mood" && num <= MOODS.length) {
        update({ mood: MOODS[num - 1] });
      } else if (current === "strength" && num <= STRENGTHS.length) {
        update({ strength: STRENGTHS[num - 1] });
      } else if (current === "style" && num <= STYLES.length) {
        update({ style: STYLES[num - 1] });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, pouring]);

  const pouredTimer = useRef<number | null>(null);
  useEffect(() => () => window.clearTimeout(pouredTimer.current ?? undefined), []);
  const submitting = useRef(false);

  async function submit() {
    if (submitting.current) return;
    if (!draft.mood || !draft.strength || !draft.skill || !draft.style) return;
    submitting.current = true;
    setError(null);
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
      // Safe to ignore.
    }
    setPrinted({
      name: drink.recipe.name?.[locale] ?? "",
      lines: (drink.recipe.ingredients ?? []).slice(0, 5).map((item) =>
        [item.name[locale], item.amount?.[locale], item.unit?.[locale]].filter(Boolean).join(" "),
      ),
    });
    setPoured(true);
    pouredTimer.current = window.setTimeout(() => router.push(localizePath(`/drink/${drink.id}`, locale)), POURED_MS);
  }

  function toggleQuickNote(chip: string) {
    const sep = locale === "cn" ? "、" : ", ";
    const currentNote = draft.notes.trim();
    if (currentNote.includes(chip)) {
      const next = currentNote
        .split(new RegExp(`[、,]\\s*`))
        .filter((part) => part.trim() && part.trim() !== chip)
        .join(sep);
      update({ notes: next });
      return;
    }
    const next = currentNote ? `${currentNote}${sep}${chip}` : chip;
    if (next.length <= MAX_NOTES_LENGTH) {
      update({ notes: next });
    }
  }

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

  const briefRows: BriefRow[] = [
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

  const activeMoodHex = draft.mood ? MOOD_COLORS[draft.mood] : undefined;

  return (
    <div
      data-bleed-end
      className="relative min-h-[calc(100svh-4.75rem)] transition-colors duration-[var(--dur-field)] ease-out"
      style={
        activeMoodHex && !pouring
          ? {
              background: `radial-gradient(ellipse 80% 42% at 50% -6%, color-mix(in srgb, ${activeMoodHex} 28%, transparent) 0%, transparent 72%), var(--color-canvas)`,
            }
          : undefined
      }
    >
      {pouring && draft.mood ? (
        <Shaking
          mood={draft.mood}
          dict={t.shaking}
          done={poured}
          printed={printed}
          order={{
            title: t.order,
            rows: briefRows,
            step,
            total: STEPS.length,
            progress: format(t.progress, { n: step + 1, total: STEPS.length }),
            mood: draft.mood,
          }}
        />
      ) : (
        <div className="frame grid grid-cols-1 gap-x-10 pt-6 pb-20 sm:pt-8 lg:grid-cols-12">
          {/* Desktop Live Tasting Brief Sidebar */}
          <aside className="hidden lg:col-span-4 lg:row-span-2 lg:block lg:pt-4">
            <div className="sticky top-24">
              <TastingBrief
                title={t.order}
                rows={briefRows}
                step={step}
                total={STEPS.length}
                progress={format(t.progress, { n: step + 1, total: STEPS.length })}
                mood={draft.mood ?? null}
                onJump={go}
              />
              <p className="mt-4 px-1 text-xs text-note">{t.liveHint}</p>
              <p className="mt-1.5 px-1 font-mono text-[11px] text-note/75">{t.keyboardHint}</p>
            </div>
          </aside>

          {/* Main Interactive Studio Column */}
          <div className="flex flex-col lg:col-span-8">
            <DirectionContext.Provider value={direction}>
              <motion.form
                key={current}
                id="questionnaire"
                className="mt-2 lg:mt-4"
                initial={false}
                animate={
                  leaving
                    ? { opacity: 0, x: leaving === "forward" ? -STEP_SHIFT : STEP_SHIFT }
                    : { opacity: 1, x: 0 }
                }
                transition={{ duration: LEAVE_MS / 1000, ease: EASE_IN }}
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!canContinue) return;
                  if (current === "style") void submit();
                  else go(step + 1);
                }}
              >
                {current === "mood" && (
                  <Question stepNumber={1} total={STEPS.length} title={t.mood.title} hint={t.mood.hint}>
                    <div
                      role="radiogroup"
                      aria-labelledby="question-title"
                      className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4"
                    >
                      {MOODS.map((mood, index) => (
                        <motion.label
                          key={mood}
                          {...stepEnter(direction, index)}
                          onClick={advanceOnPointer}
                          className="group flex cursor-pointer flex-col transition-transform duration-[var(--dur-feedback)] ease-out active:scale-[0.985] has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-brand"
                        >
                          <input
                            type="radio"
                            name="mood"
                            className="sr-only"
                            checked={draft.mood === mood}
                            onChange={() => update({ mood })}
                          />
                          <span
                            className="studio-plinth relative block aspect-[4/4.2] overflow-hidden rounded-[22px] transition-[box-shadow,transform] duration-[var(--dur-feedback)] group-hover:-translate-y-0.5 group-has-checked:ring-2 group-has-checked:ring-ink group-has-checked:ring-offset-2 group-has-checked:ring-offset-canvas lg:aspect-[4/3.9]"
                            style={{ "--plinth-mood": MOOD_COLORS[mood] } as CSSProperties}
                          >
                            {moodImages[mood]?.[0] && (
                              <Image
                                src={moodImages[mood][0]}
                                alt=""
                                fill
                                sizes="(min-width: 1024px) 18vw, (min-width: 640px) 30vw, 45vw"
                                className="specimen p-3 transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.05]"
                              />
                            )}
                            <span
                              aria-hidden
                              className="absolute top-3 left-3 grid size-6 place-items-center rounded-full bg-elevated/80 font-mono text-[11px] text-note backdrop-blur-sm"
                            >
                              {index + 1}
                            </span>
                            <Picked />
                          </span>
                          <span className="mt-3 flex flex-col gap-0.5 border-t border-ink/10 pt-2.5">
                            <span className="flex items-center gap-2 font-display text-[1.1875rem] font-medium text-ink">
                              <span
                                aria-hidden
                                className="size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: MOOD_COLORS[mood] }}
                              />
                              {dict.options.moods[mood].label}
                            </span>
                            <span className="block text-xs leading-relaxed text-note">
                              {dict.options.moods[mood].note}
                            </span>
                          </span>
                        </motion.label>
                      ))}
                    </div>
                  </Question>
                )}

                {current === "strength" && (
                  <Question stepNumber={2} total={STEPS.length} title={t.strength.title} hint={t.strength.hint}>
                    <div
                      role="radiogroup"
                      aria-labelledby="question-title"
                      className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
                    >
                      {STRENGTHS.map((strength, index) => (
                        <Choice
                          key={strength}
                          name="strength"
                          index={index}
                          shortcut={index + 1}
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
                    stepNumber={3}
                    total={STEPS.length}
                    title={t.bar.title}
                    hint={draft.strength === "none" ? t.bar.hintNoAlcohol : t.bar.hint}
                  >
                    {draft.strength !== "none" && (
                      <Fieldset>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <FieldsetLegend className="text-base font-medium text-ink">
                            {t.bar.spirits}
                          </FieldsetLegend>
                          <div className="flex items-center gap-2.5">
                            {pantry.length > 0 && (
                              <button
                                type="button"
                                onClick={() => update({ spirits: [...pantry] })}
                                className="inline-flex h-7 items-center gap-1.5 rounded-full border border-ink/15 bg-elevated px-3 text-xs font-medium text-ink transition-colors hover:border-ink/35"
                              >
                                <Wine className="size-3 text-note" strokeWidth={1.75} aria-hidden />
                                {format(dict.bar.loadPantry, { n: pantry.length })}
                              </button>
                            )}
                            {draft.spirits.length > 0 && (
                              <>
                                <span className="rounded-full bg-ink px-2.5 py-0.5 font-mono text-xs text-ivory num">
                                  {draft.spirits.length}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => update({ spirits: [] })}
                                  className="text-xs font-medium text-note transition-colors hover:text-ink"
                                >
                                  {t.bar.clearSpirits}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="mt-3.5 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-7">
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

                    <Fieldset className={draft.strength === "none" ? "" : "mt-10"}>
                      <FieldsetLegend className="text-base font-semibold text-ink">
                        {t.bar.skill}
                      </FieldsetLegend>
                      <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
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
                  <Question stepNumber={4} total={STEPS.length} title={t.style.title} hint={t.style.hint}>
                    <div role="radiogroup" aria-labelledby="question-title" className="grid gap-3.5 sm:grid-cols-2">
                      {STYLES.map((style, index) => (
                        <Choice
                          key={style}
                          name="style"
                          index={index}
                          shortcut={index + 1}
                          checked={draft.style === style}
                          onChange={() => update({ style })}
                          image={art(`style-${style}`)}
                          wide="style"
                          {...dict.options.styles[style]}
                        />
                      ))}
                    </div>

                    <div className="mt-10 border-t border-ink/11 pt-7">
                      <div className="flex items-baseline justify-between gap-4">
                        <Label htmlFor="notes" className="font-display text-[1.25rem] font-medium text-ink sm:text-[1.25rem]">
                          {t.style.notes}
                        </Label>
                        <span className="font-mono text-xs text-note num">
                          {format(t.style.notesCount, { n: draft.notes.length, max: MAX_NOTES_LENGTH })}
                        </span>
                      </div>

                      {/* One-click tactile flavor/vibe cue chips */}
                      <div className="mt-3.5 flex flex-wrap items-center gap-2" role="group" aria-label={t.style.quickNotesLabel}>
                        {t.style.quickNotes.map((chip) => {
                          const active = draft.notes.includes(chip);
                          return (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => toggleQuickNote(chip)}
                              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-[background-color,border-color,color] duration-[var(--dur-feedback)] ease-out ${
                                active
                                  ? "border-ink bg-ink text-ivory"
                                  : "border-ink/14 bg-transparent text-note hover:border-ink/35 hover:text-ink"
                              }`}
                            >
                              <Sparkles className="size-3 opacity-75" strokeWidth={1.75} aria-hidden />
                              {chip}
                            </button>
                          );
                        })}
                      </div>

                      <Textarea
                        id="notes"
                        rows={3}
                        maxLength={MAX_NOTES_LENGTH}
                        value={draft.notes}
                        onChange={(event) => update({ notes: event.target.value })}
                        placeholder={t.style.notesPlaceholder}
                        className="mt-4 w-full resize-y rounded-2xl bg-elevated/85"
                      />
                    </div>
                  </Question>
                )}

                <AnimatePresence initial={false}>
                  {error && (
                    <motion.div key="error" {...notice()} className="mt-8">
                      <Alert ref={errorRef} tabIndex={-1} variant="error" className="rounded-2xl bg-elevated focus:outline-none">
                        <AlertDescription className="text-ink">{error}</AlertDescription>
                      </Alert>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.form>
            </DirectionContext.Provider>

            {/* Persistent Studio Action & Progress Footer */}
            <div className="pt-10">
              {/* Mobile answered chips */}
              <ul
                className="mb-5 flex min-h-9 flex-wrap items-center gap-2 lg:hidden"
                aria-label={t.order}
              >
                <li className={`mr-1 text-small text-note ${answered.length === 0 ? "invisible" : ""}`}>
                  {t.order}
                </li>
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
                        className="h-8 px-3.5 text-xs"
                        onClick={() => go(index)}
                      >
                        {label}
                      </Button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>

              <Progress value={((step + 1) / STEPS.length) * 100} className="gap-0">
                <ProgressTrack className="h-1.5 rounded-full bg-ink/10">
                  <ProgressIndicator className="rounded-full bg-ink transition-[width] duration-[var(--dur-turn)] ease-out" />
                </ProgressTrack>
              </Progress>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 sm:gap-5">
                  <Button
                    variant="secondary"
                    size="lg"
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
                      className="flex items-baseline gap-1 font-mono text-small whitespace-nowrap text-note lg:hidden"
                    >
                      <span aria-hidden className="font-semibold text-ink">{step + 1}</span>
                      <span aria-hidden className="num">/ {STEPS.length}</span>
                    </motion.p>
                  </AnimatePresence>
                  <button
                    type="button"
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-small text-note transition-colors duration-[var(--dur-feedback)] hover:bg-surface hover:text-ink ${step === 0 ? "invisible" : ""}`}
                    onClick={() => {
                      setDraft(EMPTY_DRAFT);
                      go(0);
                    }}
                  >
                    <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden />
                    {t.restart}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-3 max-sm:order-first max-sm:w-full">
                  <p
                    id="next-hint"
                    aria-hidden={canContinue}
                    className={`text-small text-note transition-opacity duration-[var(--dur-exit)] ease-in motion-reduce:transition-none max-sm:order-last max-sm:w-full ${canContinue ? "opacity-0" : ""}`}
                  >
                    {current === "bar" ? t.bar.choose : t.choose}
                  </p>
                  <Button
                    type="submit"
                    form="questionnaire"
                    className="h-12 px-7 max-sm:w-full disabled:border-ink/10 disabled:bg-ink/[0.08] disabled:text-ink/40 disabled:opacity-100 disabled:shadow-none"
                    disabled={!canContinue}
                    aria-describedby={canContinue ? undefined : "next-hint"}
                  >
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

interface BriefRow {
  step: number;
  term: string;
  value: string | null;
}

interface Printed {
  name: string;
  lines: string[];
}

/**
 * Live Architectural Tasting Brief: replaces the thermal receipt paper with a
 * crisp, scannable studio dossier that updates as each step is answered.
 */
function TastingBrief({
  title,
  rows,
  step,
  total,
  progress,
  mood,
  inverted = false,
  onJump,
}: {
  title: string;
  rows: BriefRow[];
  step: number;
  total: number;
  progress: string;
  mood: Mood | null;
  inverted?: boolean;
  onJump?: (step: number) => void;
}) {
  const swatch = mood ? MOOD_COLORS[mood] : "#d5d3cc";

  return (
    <div
      className={
        inverted
          ? "rounded-3xl border border-ivory/12 bg-ivory/[0.04] p-6 text-ivory"
          : "border-t border-ink/14 pt-5"
      }
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="size-2.5 rounded-full transition-colors duration-[var(--dur-field)]"
            style={{ backgroundColor: swatch }}
          />
          <span className="text-small font-semibold">{title}</span>
        </div>
        <span className="sr-only">{progress}</span>
        <span
          aria-hidden
          className={`rounded-full px-2.5 py-0.5 font-mono text-xs num ${
            inverted ? "bg-bone/10 text-bone/80" : "bg-surface text-note"
          }`}
        >
          {step + 1} / {total}
        </span>
      </div>

      {/* Segmented step indicator */}
      <div className="mt-4 grid grid-cols-4 gap-1.5" aria-hidden>
        {Array.from({ length: total }).map((_, idx) => (
          <span
            key={idx}
            className={`h-1 rounded-full transition-colors duration-[var(--dur-turn)] ${
              idx <= step
                ? inverted
                  ? "bg-bone"
                  : "bg-ink"
                : inverted
                  ? "bg-bone/15"
                  : "bg-ink/10"
            }`}
          />
        ))}
      </div>

      <dl className={`mt-5 divide-y ${inverted ? "divide-bone/10" : "divide-ink/8"}`}>
        {rows.map((row) => {
          const filled = row.value !== null;
          const isCurrent = row.step === step && !inverted;
          return (
            <div key={row.term} className="flex items-baseline justify-between gap-4 py-3 text-small">
              <dt
                className={`flex items-center gap-2 transition-colors duration-[var(--dur-feedback)] ${
                  isCurrent
                    ? inverted
                      ? "font-medium text-ivory"
                      : "font-medium text-ink"
                    : inverted
                      ? "text-ivory/58"
                      : "text-note"
                }`}
              >
                {isCurrent && (
                  <span
                    aria-hidden
                    className="size-1.5 shrink-0 rounded-full bg-brand"
                  />
                )}
                <span>{row.term}</span>
              </dt>
              <dd
                className={`text-end font-medium transition-colors duration-[var(--dur-feedback)] ${
                  filled
                    ? inverted
                      ? "text-ivory"
                      : "text-ink"
                    : inverted
                      ? "text-ivory/28"
                      : "text-ink/25"
                }`}
              >
                {row.value !== null && onJump && row.step < step ? (
                  <button
                    type="button"
                    onClick={() => onJump(row.step)}
                    className="link text-end font-medium text-ink"
                  >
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
    </div>
  );
}

function Question({
  stepNumber,
  total,
  title,
  hint,
  children,
}: {
  stepNumber: number;
  total: number;
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  const direction = useContext(DirectionContext);
  return (
    <div id="question-top" className="scroll-mt-24">
      <motion.p {...stepEnter(direction, 0)} className="font-mono text-xs tracking-wider text-note uppercase">
        0{stepNumber} / 0{total}
      </motion.p>
      <motion.h1
        {...stepEnter(direction)}
        id="question-title"
        tabIndex={-1}
        className="title mt-2 focus:outline-none"
      >
        {title}
      </motion.h1>
      <motion.p {...stepEnter(direction, 1)} className="measure question-hint mt-3 text-lead text-note">
        {hint}
      </motion.p>
      <div className="question-options mt-8">{children}</div>
    </div>
  );
}

/**
 * Drawn selection mark on chosen cards (kept on --dur-feedback for motion clock parity).
 */
function Picked() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full bg-ink text-bone opacity-0 shadow-sm transition-opacity duration-[var(--dur-feedback)] ease-out group-has-checked:opacity-100 group-data-pressed:opacity-100"
    >
      <svg viewBox="0 0 10 10" className="size-3">
        <path
          d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="[stroke-dasharray:10] [stroke-dashoffset:10] transition-[stroke-dashoffset] duration-[var(--dur-feedback)] ease-out group-has-checked:[stroke-dashoffset:0] group-data-pressed:[stroke-dashoffset:0]"
        />
      </svg>
    </span>
  );
}

function Choice({
  name,
  index,
  shortcut,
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
  shortcut?: number;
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
      className={`group relative flex cursor-pointer flex-col transition-transform duration-[var(--dur-feedback)] ease-out active:scale-[0.985] has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-brand ${
        wide === "skill" ? "max-sm:flex-row max-sm:items-center max-sm:gap-4" : ""
      }`}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onChange} />
      <span
        className={`studio-tile relative block overflow-hidden rounded-[22px] border border-ink/[0.06] transition-[box-shadow,transform,border-color] duration-[var(--dur-feedback)] group-hover:-translate-y-0.5 group-hover:border-ink/18 group-has-checked:border-transparent group-has-checked:ring-2 group-has-checked:ring-ink group-has-checked:ring-offset-2 group-has-checked:ring-offset-canvas ${
          wide === "skill"
            ? "aspect-[4/3] max-sm:aspect-square max-sm:w-[34%] max-sm:shrink-0"
            : "aspect-[4/3]"
        }`}
      >
        <MotionImage
          src={image}
          alt=""
          fill
          sizes={wide ? "(min-width: 640px) 30vw, 100vw" : "(min-width: 1024px) 22vw, 48vw"}
          className="specimen p-3.5 transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.06]"
          data-motion=""
          initial={{ opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: DUR.develop, delay: Math.min(index, 3) * 0.04 + 0.08, ease: EASE_OUT }}
        />
        {shortcut !== undefined && (
          <span
            aria-hidden
            className="pointer-events-none absolute top-3 left-3 grid size-6 place-items-center rounded-full bg-elevated/85 font-mono text-[11px] text-note backdrop-blur-sm max-sm:hidden"
          >
            {shortcut}
          </span>
        )}
        <Picked />
      </span>
      <span className={`block pt-3 ${wide === "skill" ? "max-sm:pt-0" : "border-t border-ink/10 mt-3"}`}>
        <span className="block font-display text-[1.1875rem] font-medium leading-snug text-ink">
          {label}
        </span>
        <span className="mt-1 block text-xs leading-relaxed text-note">{note}</span>
      </span>
    </motion.label>
  );
}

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
        className="studio-tile group h-auto w-full min-w-0 flex-col gap-2 rounded-2xl border border-ink/[0.06] p-2 pb-3 text-[0.875rem] font-medium text-ink whitespace-normal transition-[border-color,box-shadow,transform] duration-[var(--dur-feedback)] ease-out hover:-translate-y-0.5 hover:border-ink/20 data-pressed:border-transparent data-pressed:ring-2 data-pressed:ring-ink sm:h-auto sm:min-w-0 sm:text-[0.875rem]"
      >
        <span className="relative block aspect-[3/4] w-full overflow-hidden rounded-xl">
          <MotionImage
            src={image}
            alt=""
            fill
            sizes="(min-width: 640px) 13vw, 30vw"
            className="specimen p-1.5 transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.05]"
            data-motion=""
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: DUR.develop, delay: Math.min(index, 3) * 0.04 + 0.08, ease: EASE_OUT }}
          />
          <Picked />
        </span>
        <span className="leading-tight">{label}</span>
      </Toggle>
    </motion.div>
  );
}

const LINE_STARTS = [0, 6, 16, 30];
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * Nocturnal Obsidian Mixology Wait Stage: while the AI bartender crafts the
 * bilingual recipe, the studio dims to obsidian with a soft mood halo behind
 * the shaking vessel, ticking off real stages and revealing the drink in place.
 */
function Shaking({
  mood,
  dict,
  done,
  printed,
  order,
}: {
  mood: Mood;
  dict: Labels["questions"]["shaking"];
  done: boolean;
  printed: Printed | null;
  order: { title: string; rows: BriefRow[]; step: number; total: number; progress: string; mood: Mood };
}) {
  const reduce = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (done) return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [done]);

  const active = done ? dict.lines.length : LINE_STARTS.filter((start) => start <= elapsed).length - 1;
  const moodHex = MOOD_COLORS[mood];

  return (
    <div
      className="obsidian-grain bg-night text-bone"
      style={{
        background: `radial-gradient(circle at 72% 45%, color-mix(in srgb, ${moodHex} 18%, transparent) 0%, transparent 56%), var(--color-night)`,
      }}
    >
      <div
        className="frame grid min-h-[calc(100svh-4.5rem)] content-center gap-10 py-14 sm:min-h-[calc(100svh-4.75rem)] lg:grid-cols-12 lg:items-center"
        role="status"
      >
        <div className="lg:col-span-5">
          <motion.h1
            key={done ? "done" : "working"}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: DUR.feedback, ease: EASE_OUT }}
            className="title text-bone"
          >
            {done ? dict.done : dict.title}
          </motion.h1>

          {done && printed ? (
            <div className="mt-8 rounded-3xl border border-bone/15 bg-bone/[0.06] p-6" role="group" aria-label={printed.name}>
              <motion.p {...enter(0)} className="font-display text-[1.625rem] font-semibold leading-snug text-bone">
                {printed.name}
              </motion.p>
              <ul className="mt-4 space-y-2">
                {printed.lines.map((line, index) => (
                  <motion.li key={`${line}-${index}`} {...enter(index + 1)} className="text-small text-bone/75">
                    {line}
                  </motion.li>
                ))}
              </ul>
            </div>
          ) : (
            <motion.ul {...enter(1)} className="mt-8 space-y-3.5 text-lead">
              {dict.lines.map((line, index) => {
                const state = index < active ? "done" : index === active ? "active" : "waiting";
                return (
                  <li
                    key={line}
                    className={`flex items-center gap-3.5 transition-opacity duration-[var(--dur-feedback)] ease-out ${
                      state === "waiting" ? "opacity-35" : ""
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`relative grid size-5 shrink-0 place-items-center rounded-full border transition-[background-color,border-color] duration-[var(--dur-feedback)] ease-out ${
                        state === "waiting"
                          ? "border-bone/30 bg-transparent"
                          : state === "done"
                            ? "border-bone bg-bone"
                            : "border-bone bg-transparent"
                      }`}
                    >
                      {state === "active" && !reduce && (
                        <motion.span
                          className="size-2 rounded-full"
                          style={{ backgroundColor: moodHex }}
                          animate={{ opacity: [1, 0.25, 1] }}
                          transition={{ duration: DUR.ambient, ease: EASE_IN_OUT, repeat: Infinity }}
                        />
                      )}
                      {state === "done" && (
                        <svg viewBox="0 0 10 10" className="size-3 text-night">
                          <motion.path
                            d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            initial={{ pathLength: 0 }}
                            animate={{ pathLength: 1 }}
                            transition={{
                              duration: reduce ? 0 : DUR.feedback,
                              delay: reduce ? 0 : index * BEAT,
                              ease: EASE_OUT,
                            }}
                          />
                        </svg>
                      )}
                    </span>
                    <span className="text-bone">{line}</span>
                  </li>
                );
              })}
            </motion.ul>
          )}

          <motion.div {...enter(2)} className="mt-8 flex items-center gap-4" aria-hidden>
            <PourProgress done={done} seconds={40} elapsed={elapsed} inverted className="flex-1" />
            <span className="font-mono text-small num w-11 text-right text-bone/70">{clock(elapsed)}</span>
          </motion.div>

          {!done && <motion.p {...enter(3)} className="mt-4 text-small text-bone/60">{dict.note}</motion.p>}

          <motion.div {...enter(4)} className="mt-8 max-w-[24rem]">
            <TastingBrief {...order} inverted />
          </motion.div>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[28rem] max-lg:max-w-[220px] lg:col-span-6 lg:col-start-7">
          <MotionImage
            src="/stages/shaker.webp"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 38vw, 240px"
            className="specimen drop-shadow-[0_32px_48px_rgba(0,0,0,0.6)]"
            animate={done || reduce ? SHAKER_REST : SHAKER}
            transition={done || reduce ? { duration: DUR.feedback } : SHAKER_TRANSITION}
          />
        </div>
      </div>
    </div>
  );
}
