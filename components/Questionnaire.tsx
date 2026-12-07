"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, RotateCcw, Wine } from "lucide-react";
import { Button } from "@/components/action-button";
import { MotionImage } from "@/components/MotionImage";
import { PourProgress } from "@/components/PourProgress";
import { setPantrySpirits, usePantry } from "@/lib/bar-store";
import { callApi, parseLastOrder, readLastOrderRaw, saveDrink, saveLastOrder } from "@/lib/client";
import type { DrinkView } from "@/lib/db/drinks";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MAX_NOTES_LENGTH, type Order } from "@/lib/domain/order";
import { MOODS, SKILL_LEVELS, STOCKABLE_SPIRITS, STRENGTHS, STYLES, type Mood, type StockableSpirit } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS } from "@/lib/moods";
import { BEAT, DUR, EASE_IN, EASE_IN_OUT, EASE_OUT, NUDGE, SHAKER, SHAKER_REST, SHAKER_TRANSITION, STEP_SHIFT, enter, notice, stepEnter, swap } from "@/lib/motion";

type Labels = Pick<Dictionary, "questions" | "options" | "vocab" | "home" | "bar">;
type Draft = Partial<Omit<Order, "locale" | "spirits" | "notes">> & { spirits: StockableSpirit[]; notes: string };
export type MoodImages = Partial<Record<Mood, string[]>>;
type Direction = "forward" | "back";
interface SavedDraft { step: number; draft: Draft }
interface BriefRow { step: number; term: string; value: string | null }
interface Printed { name: string; lines: string[] }

const DRAFT_KEY = "moodshaker:draft";
const STEPS = ["mood", "strength", "bar", "style"] as const;
const EMPTY_DRAFT: Draft = { spirits: [], notes: "" };
const LEAVE_MS = DUR.exit * 1000;
const ADVANCE_MS = 240;
const POURED_MS = 1800;
const LINE_STARTS = [0, 6, 16, 30];
const art = (name: string) => `/questions/${name}.webp`;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const noSubscription = () => () => {};

function readDraft(): string | null {
  try { return sessionStorage.getItem(DRAFT_KEY); } catch { return null; }
}

function parseDraft(raw: string | null): SavedDraft | null {
  try {
    const saved = JSON.parse(raw ?? "null");
    if (!saved?.draft) return null;
    return {
      draft: { ...EMPTY_DRAFT, ...saved.draft },
      step: Math.min(Math.max(Number(saved.step) || 0, 0), STEPS.length - 1),
    };
  } catch { return null; }
}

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
  const reduce = useReducedMotion();
  const [step, setStep] = useState(initial?.step ?? 0);
  const [draft, setDraft] = useState<Draft>(initial?.draft ?? EMPTY_DRAFT);
  const [pouring, setPouring] = useState(false);
  const [poured, setPoured] = useState(false);
  const [printed, setPrinted] = useState<Printed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [direction, setDirection] = useState<Direction | null>(null);
  const [leaving, setLeaving] = useState<Direction | null>(null);
  const [pantrySavedFlash, setPantrySavedFlash] = useState(false);

  const turning = useRef<number | null>(null);
  const target = useRef<number | null>(null);
  const advance = useRef<number | null>(null);
  const pouredTimer = useRef<number | null>(null);
  const submitting = useRef(false);
  const firstStep = useRef(step);
  const persisted = useRef({ step, draft });
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    window.clearTimeout(turning.current ?? undefined);
    window.clearTimeout(advance.current ?? undefined);
    window.clearTimeout(pouredTimer.current ?? undefined);
  }, []);

  useEffect(() => {
    if (step === firstStep.current) return;
    firstStep.current = -1;
    const title = document.getElementById("question-title");
    title?.focus({ preventScroll: true });
    (document.getElementById("question-top") ?? title)?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [step]);

  useEffect(() => {
    if (persisted.current.step === step && persisted.current.draft === draft) return;
    persisted.current = { step, draft };
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ step, draft })); } catch { /* noop */ }
  }, [step, draft]);

  useEffect(() => { if (pouring) window.scrollTo({ top: 0, behavior: "instant" }); }, [pouring]);
  useEffect(() => {
    if (!error) return;
    errorRef.current?.focus({ preventScroll: true });
    errorRef.current?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [error]);
  useEffect(() => {
    if (!pantrySavedFlash) return;
    const id = window.setTimeout(() => setPantrySavedFlash(false), 1800);
    return () => window.clearTimeout(id);
  }, [pantrySavedFlash]);

  const current = STEPS[step];
  const canContinue =
    (current === "mood" && Boolean(draft.mood)) ||
    (current === "strength" && Boolean(draft.strength)) ||
    (current === "bar" && Boolean(draft.skill)) ||
    (current === "style" && Boolean(draft.style));

  function update(patch: Partial<Draft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
    setError(null);
  }

  function go(next: number) {
    if (next === step && turning.current === null) return;
    window.clearTimeout(advance.current ?? undefined);
    advance.current = null;
    window.clearTimeout(turning.current ?? undefined);
    target.current = next;
    const way: Direction = next > step ? "forward" : "back";
    if (reduce) {
      setDirection(way);
      setLeaving(null);
      setStep(next);
      return;
    }
    setLeaving(way);
    turning.current = window.setTimeout(() => {
      turning.current = null;
      setDirection(way);
      setLeaving(null);
      setStep(target.current ?? next);
    }, LEAVE_MS);
  }

  function advanceOnPointer(event: React.MouseEvent) {
    if (event.detail === 0) return;
    const next = Math.min(step + 1, STEPS.length - 1);
    window.clearTimeout(advance.current ?? undefined);
    advance.current = window.setTimeout(() => go(next), ADVANCE_MS);
  }

  useEffect(() => {
    if (pouring) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT") return;
      const num = Number.parseInt(e.key, 10);
      if (!Number.isInteger(num) || num < 1) return;
      if (current === "mood" && num <= MOODS.length) update({ mood: MOODS[num - 1] });
      else if (current === "strength" && num <= STRENGTHS.length) update({ strength: STRENGTHS[num - 1] });
      else if (current === "style" && num <= STYLES.length) update({ style: STYLES[num - 1] });
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, pouring]);

  async function submit() {
    if (submitting.current || !draft.mood || !draft.strength || !draft.skill || !draft.style) return;
    submitting.current = true;
    setError(null);
    setLeaving("forward");
    turning.current = window.setTimeout(() => {
      turning.current = null;
      setLeaving(null);
      setDirection(null);
      setPouring(true);
    }, LEAVE_MS);

    const spirits = draft.strength === "none" ? [] : draft.spirits;
    const result = await callApi<{ drink: DrinkView; editToken: string }>("/api/drinks", {
      locale,
      mood: draft.mood,
      strength: draft.strength,
      spirits,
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
    saveDrink({ id: drink.id, editToken, name: drink.recipe.name, createdAt: new Date().toISOString(), mood: drink.mood });
    saveLastOrder({ mood: draft.mood, strength: draft.strength, spirits, skill: draft.skill, style: draft.style, notes: draft.notes });
    try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* noop */ }
    setPrinted({
      name: drink.recipe.name?.[locale] ?? "",
      lines: (drink.recipe.ingredients ?? []).slice(0, 5).map((i) => [i.name[locale], i.amount?.[locale], i.unit?.[locale]].filter(Boolean).join(" ")),
    });
    setPoured(true);
    pouredTimer.current = window.setTimeout(() => router.push(localizePath(`/drink/${drink.id}`, locale)), POURED_MS);
  }

  function toggleQuickNote(chip: string) {
    const sep = locale === "cn" ? "、" : ", ";
    const cur = draft.notes.trim();
    if (cur.includes(chip)) {
      update({ notes: cur.split(/[、,]\s*/).filter((p) => p.trim() && p.trim() !== chip).join(sep) });
      return;
    }
    const next = cur ? `${cur}${sep}${chip}` : chip;
    if (next.length <= MAX_NOTES_LENGTH) update({ notes: next });
  }

  const answered = (
    [
      [0, draft.mood ? dict.options.moods[draft.mood].label : null],
      [1, draft.strength ? dict.options.strengths[draft.strength].label : null],
      [
        2,
        draft.skill
          ? [...(draft.strength === "none" ? [] : draft.spirits.map((s) => dict.vocab.spirits[s])), dict.options.skills[draft.skill].label].join(" · ")
          : null,
      ],
    ] as [number, string | null][]
  ).filter((entry): entry is [number, string] => entry[0] < step && entry[1] !== null);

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
            ? draft.spirits.map((s) => dict.vocab.spirits[s]).join(locale === "cn" ? "、" : ", ")
            : null,
    },
    { step: 2, term: dict.home.ticket.skill, value: draft.skill ? dict.options.skills[draft.skill].label : null },
    { step: 3, term: dict.home.ticket.style, value: draft.style ? dict.options.styles[draft.style].label : null },
  ];

  const progressText = format(t.progress, { n: step + 1, total: STEPS.length });

  return (
    <div data-bleed-end className="relative min-h-[calc(100svh-3rem)] bg-surface">
      {pouring && draft.mood ? (
        <Shaking
          mood={draft.mood}
          dict={t.shaking}
          done={poured}
          printed={printed}
          order={{ title: t.order, rows: briefRows, step, total: STEPS.length, progress: progressText, mood: draft.mood }}
        />
      ) : (
        <div className="frame grid grid-cols-1 gap-x-12 pt-8 pb-20 sm:pt-12 lg:grid-cols-12">
          <div className="flex flex-col lg:col-span-8">
            <motion.form
              key={current}
              id="questionnaire"
              initial={false}
              animate={!reduce && leaving ? { opacity: 0, x: leaving === "forward" ? -STEP_SHIFT : STEP_SHIFT } : { opacity: 1, x: 0 }}
              transition={{ duration: reduce ? 0 : LEAVE_MS / 1000, ease: EASE_IN }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!canContinue) return;
                if (current === "style") void submit();
                else go(step + 1);
              }}
            >
              {current === "mood" && (
                <Question direction={direction} progressLabel={progressText} title={t.mood.title} hint={t.mood.hint}>
                  <div role="radiogroup" aria-labelledby="question-title" className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5">
                    {MOODS.map((mood, index) => (
                      <motion.label
                        key={mood}
                        {...stepEnter(direction, index)}
                        onClick={advanceOnPointer}
                        className="group relative flex cursor-pointer flex-col overflow-hidden rounded-[24px] bg-white p-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] transition-[transform,box-shadow,ring-color] duration-[var(--dur-feedback)] ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.12)] active:scale-[0.98] active:duration-[var(--dur-press)] has-checked:ring-2 has-checked:ring-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-brand sm:p-4"
                      >
                        <input type="radio" name="mood" className="sr-only" checked={draft.mood === mood} onChange={() => update({ mood })} />
                        <span
                          className="relative block aspect-[4/3.6] overflow-hidden rounded-[16px]"
                          style={{ background: `radial-gradient(ellipse 68% 32% at 50% 94%, color-mix(in srgb, ${MOOD_COLORS[mood]} 22%, transparent) 0%, transparent 74%)` }}
                        >
                          {moodImages[mood]?.[0] && (
                            <>
                              <span aria-hidden className="glass-shadow absolute inset-x-[22%] bottom-[6.5%] h-[6%]" />
                              <Image
                                src={moodImages[mood][0]}
                                alt=""
                                fill
                                quality={90}
                                sizes="(min-width: 1024px) 20vw, (min-width: 640px) 30vw, 45vw"
                                className="specimen scale-[1.09] p-0 transition-[transform,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1 group-hover:scale-[1.14]"
                              />
                            </>
                          )}
                        </span>
                        <Picked />
                        <span className="mt-3 flex flex-col gap-0.5 px-0.5">
                          <span className="flex items-center gap-2 font-display text-[1rem] font-semibold tracking-[-0.014em] text-ink">
                            <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: MOOD_COLORS[mood] }} />
                            {dict.options.moods[mood].label}
                          </span>
                          <span className="block text-xs leading-relaxed text-note">{dict.options.moods[mood].note}</span>
                        </span>
                      </motion.label>
                    ))}
                  </div>
                </Question>
              )}

              {current === "strength" && (
                <Question direction={direction} progressLabel={progressText} title={t.strength.title} hint={t.strength.hint}>
                  <div role="radiogroup" aria-labelledby="question-title" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    {STRENGTHS.map((strength, index) => (
                      <Choice
                        key={strength}
                        direction={direction}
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
                  direction={direction}
                  progressLabel={progressText}
                  title={t.bar.title}
                  hint={draft.strength === "none" ? t.bar.hintNoAlcohol : t.bar.hint}
                >
                  {draft.strength !== "none" && (
                    <fieldset className="border-0 p-0">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <legend className="text-[0.9375rem] font-semibold text-ink">{t.bar.spirits}</legend>
                        <div className="flex items-center gap-2.5">
                          {pantry.length > 0 && (
                            <button
                              type="button"
                              onClick={() => update({ spirits: [...pantry] })}
                              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-medium text-ink shadow-[0_1px_3px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.06] transition-colors hover:bg-desk"
                            >
                              <Wine className="size-3.5 text-note" strokeWidth={1.65} aria-hidden />
                              {format(dict.bar.loadPantry, { n: pantry.length })}
                            </button>
                          )}
                          {draft.spirits.length > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => { setPantrySpirits(draft.spirits); setPantrySavedFlash(true); }}
                                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-ink shadow-[0_1px_3px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.06] transition-colors hover:bg-desk"
                              >
                                {pantrySavedFlash && <Check className="size-3 text-success" strokeWidth={2.2} aria-hidden />}
                                <span>{pantrySavedFlash ? dict.bar.pantryLoaded : locale === "cn" ? "同步到我的酒柜" : "Save to My Bar"}</span>
                              </button>
                              <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-white num">{draft.spirits.length}</span>
                              <button type="button" onClick={() => update({ spirits: [] })} className="link text-xs font-medium">
                                {t.bar.clearSpirits}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-7">
                        {STOCKABLE_SPIRITS.map((spirit, index) => (
                          <SpiritToggle
                            key={spirit}
                            direction={direction}
                            index={index}
                            image={art(`spirit-${spirit}`)}
                            label={dict.vocab.spirits[spirit]}
                            pressed={draft.spirits.includes(spirit)}
                            onPressedChange={(pressed) =>
                              update({ spirits: pressed ? [...draft.spirits, spirit] : draft.spirits.filter((item) => item !== spirit) })
                            }
                          />
                        ))}
                      </div>
                    </fieldset>
                  )}

                  <fieldset className={`border-0 p-0 ${draft.strength === "none" ? "" : "mt-10"}`}>
                    <legend className="text-[0.9375rem] font-semibold text-ink">{t.bar.skill}</legend>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                      {SKILL_LEVELS.map((skill, index) => (
                        <Choice
                          key={skill}
                          direction={direction}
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
                  </fieldset>
                </Question>
              )}

              {current === "style" && (
                <Question direction={direction} progressLabel={progressText} title={t.style.title} hint={t.style.hint}>
                  <div role="radiogroup" aria-labelledby="question-title" className="grid gap-4 sm:grid-cols-2">
                    {STYLES.map((style, index) => (
                      <Choice
                        key={style}
                        direction={direction}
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

                  <div className="mt-10 border-t border-black/[0.08] pt-8">
                    <div className="flex items-baseline justify-between gap-4">
                      <label htmlFor="notes" className="font-display text-[1.0625rem] font-semibold text-ink">{t.style.notes}</label>
                      <span className="text-xs text-note num">{format(t.style.notesCount, { n: draft.notes.length, max: MAX_NOTES_LENGTH })}</span>
                    </div>
                    <div className="mt-3.5 flex flex-wrap items-center gap-2" role="group" aria-label={t.style.quickNotesLabel}>
                      {t.style.quickNotes.map((chip) => {
                        const active = draft.notes.includes(chip);
                        return (
                          <button
                            key={chip}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleQuickNote(chip)}
                            className={`inline-flex h-8.5 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,scale] duration-[var(--dur-feedback)] ease-out active:scale-[0.96] active:duration-[var(--dur-press)] ${
                              active ? "bg-ink text-white" : "bg-white text-ink shadow-[0_1px_3px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.05] hover:bg-desk/60"
                            }`}
                          >
                            {active && <Check className="size-3" strokeWidth={2.2} aria-hidden />}
                            {chip}
                          </button>
                        );
                      })}
                    </div>
                    <textarea
                      id="notes"
                      rows={3}
                      maxLength={MAX_NOTES_LENGTH}
                      value={draft.notes}
                      onChange={(e) => update({ notes: e.target.value })}
                      placeholder={t.style.notesPlaceholder}
                      className="mt-4 w-full resize-y rounded-[18px] border border-black/[0.08] bg-white px-4 py-3 text-body text-ink shadow-[0_1px_4px_rgba(0,0,0,0.03)] transition-[border-color,box-shadow] duration-[var(--dur-feedback)] placeholder:text-note/70 focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
                    />
                  </div>
                </Question>
              )}

              <AnimatePresence initial={false}>
                {error && (
                  <motion.div
                    key="error"
                    ref={errorRef}
                    tabIndex={-1}
                    role="alert"
                    {...notice()}
                    className="mt-8 rounded-[18px] border border-destructive/20 bg-destructive/5 px-4 py-3 text-small text-ink focus:outline-none"
                  >
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.form>

            <div className="pt-10">
              <ul className="mb-5 flex min-h-9 flex-wrap items-center gap-2 lg:hidden" aria-label={t.order}>
                <li className={`mr-1 text-xs font-medium text-note ${answered.length === 0 ? "invisible" : ""}`}>{t.order}</li>
                <AnimatePresence initial={false}>
                  {answered.map(([index, label]) => (
                    <motion.li
                      key={index}
                      initial={{ opacity: 0, y: NUDGE }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                      transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                    >
                      <Button size="sm" variant="secondary" className="h-8 px-3.5 text-xs" onClick={() => go(index)}>
                        {label}
                      </Button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>

              <div role="progressbar" aria-valuenow={Math.round(((step + 1) / STEPS.length) * 100)} aria-valuemin={0} aria-valuemax={100} className="h-1 w-full overflow-hidden rounded-full bg-black/[0.08] lg:hidden">
                <div className="h-full w-full origin-left rounded-full bg-brand transition-transform duration-[var(--dur-turn)] ease-out" style={{ transform: `scaleX(${(step + 1) / STEPS.length})` }} />
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 lg:mt-0 lg:border-t lg:border-black/[0.08] lg:pt-6">
                <div className="flex items-center gap-3 sm:gap-4">
                  <Button variant="secondary" size="lg" className={step === 0 ? "invisible" : undefined} onClick={() => go(step - 1)}>
                    ‹ {t.back}
                  </Button>
                  <span className="sr-only">{progressText}</span>
                  <AnimatePresence initial={false} mode="wait">
                    <motion.p key={step} {...swap()} className="flex items-baseline gap-1 text-small whitespace-nowrap text-note num lg:hidden">
                      <span aria-hidden className="font-semibold text-ink">{step + 1}</span>
                      <span aria-hidden>/ {STEPS.length}</span>
                    </motion.p>
                  </AnimatePresence>
                  <button
                    type="button"
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-small text-note transition-colors duration-[var(--dur-feedback)] hover:bg-surface hover:text-ink ${step === 0 ? "invisible" : ""}`}
                    onClick={() => { setDraft(EMPTY_DRAFT); go(0); }}
                  >
                    <RotateCcw className="size-3.5" strokeWidth={1.65} aria-hidden />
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
                  <Button type="submit" form="questionnaire" className="h-11 px-7 max-sm:w-full" disabled={!canContinue} aria-describedby={canContinue ? undefined : "next-hint"}>
                    <motion.span key={current} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: DUR.feedback, ease: EASE_OUT }} className="inline-flex items-center gap-1.5">
                      {current === "style" ? t.submit : t.next}
                    </motion.span>
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-20">
              <TastingBrief
                title={t.order}
                rows={briefRows}
                step={step}
                total={STEPS.length}
                progress={progressText}
                mood={draft.mood ?? null}
                previewImage={draft.mood ? moodImages[draft.mood]?.[0] : undefined}
                onJump={go}
              />
              <p className="mt-4 px-2 text-xs leading-relaxed text-note">{t.liveHint}</p>
              <p className="mt-1 px-2 text-xs text-note/70">{t.keyboardHint}</p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function TastingBrief({
  title, rows, step, total, progress, mood, previewImage, inverted = false, onJump,
}: {
  title: string; rows: BriefRow[]; step: number; total: number; progress: string;
  mood: Mood | null; previewImage?: string; inverted?: boolean; onJump?: (step: number) => void;
}) {
  const swatch = mood ? MOOD_COLORS[mood] : "#c4c5cb";
  return (
    <div className={inverted ? "rounded-[24px] border border-white/12 bg-white/[0.06] p-6 text-white backdrop-blur-md" : "rounded-[26px] bg-white p-6 text-ink shadow-[0_4px_24px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.04]"}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="size-2.5 rounded-full transition-colors duration-[var(--dur-field)]" style={{ backgroundColor: swatch }} />
          <span className="text-[0.9375rem] font-semibold tracking-[-0.014em]">{title}</span>
        </div>
        <span className="sr-only">{progress}</span>
        <span aria-hidden className={`rounded-full px-2.5 py-0.5 text-xs font-medium num ${inverted ? "bg-white/12 text-white/80" : "bg-surface text-note"}`}>
          {step + 1} / {total}
        </span>
      </div>

      {!inverted && previewImage && (
        <div
          className="relative mx-auto mt-4 h-32 w-full overflow-hidden rounded-[18px] ring-1 ring-black/[0.04]"
          style={{ background: `radial-gradient(ellipse 64% 32% at 50% 94%, color-mix(in srgb, ${swatch} 22%, transparent) 0%, transparent 74%), #ffffff` }}
        >
          <span aria-hidden className="glass-shadow absolute inset-x-[30%] bottom-[7%] h-[7%]" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={previewImage} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: DUR.feedback, ease: EASE_OUT }} className="relative size-full">
              <Image src={previewImage} alt="" fill quality={90} sizes="200px" className="specimen scale-[1.08] p-1" />
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      <div className="mt-4 grid grid-cols-4 gap-1.5" aria-hidden>
        {Array.from({ length: total }).map((_, idx) => (
          <span key={idx} className={`h-1 rounded-full transition-colors duration-[var(--dur-turn)] ${idx <= step ? (inverted ? "bg-white" : "bg-brand") : (inverted ? "bg-white/15" : "bg-black/[0.08]")}`} />
        ))}
      </div>

      <dl className={`mt-5 divide-y ${inverted ? "divide-white/10" : "divide-black/[0.07]"}`}>
        {rows.map((row) => {
          const isCurrent = row.step === step && !inverted;
          return (
            <div key={row.term} className="flex items-baseline justify-between gap-4 py-3 text-small">
              <dt className={`flex items-center gap-2 transition-colors duration-[var(--dur-feedback)] ${isCurrent ? (inverted ? "font-medium text-white" : "font-semibold text-ink") : (inverted ? "text-white/55" : "text-note")}`}>
                {isCurrent && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-brand" />}
                <span>{row.term}</span>
              </dt>
              <dd className={`text-end font-medium transition-colors duration-[var(--dur-feedback)] ${row.value ? (inverted ? "text-white" : "text-ink") : (inverted ? "text-white/25" : "text-ink/25")}`}>
                {row.value !== null && onJump && row.step < step ? (
                  <button type="button" onClick={() => onJump(row.step)} className="link text-end font-medium">{row.value}</button>
                ) : (
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span key={row.value ?? "empty"} {...swap()} className="inline-block">
                      {row.value ?? "—"}
                    </motion.span>
                  </AnimatePresence>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function Question({ direction, progressLabel, title, hint, children }: { direction: Direction | null; progressLabel: string; title: string; hint: string; children: React.ReactNode }) {
  return (
    <div id="question-top" className="scroll-mt-24">
      <motion.p {...stepEnter(direction, 0)} className="text-xs font-semibold text-brand">{progressLabel}</motion.p>
      <motion.h1 {...stepEnter(direction)} id="question-title" tabIndex={-1} className="title mt-2 text-ink focus:outline-none">{title}</motion.h1>
      <motion.p {...stepEnter(direction, 1)} className="measure question-hint mt-3 text-lead text-note">{hint}</motion.p>
      <div className="question-options mt-8">{children}</div>
    </div>
  );
}

function Picked() {
  return (
    <span aria-hidden className="pointer-events-none absolute top-3 right-3 grid size-6 place-items-center rounded-full bg-brand text-white opacity-0 shadow-sm transition-opacity duration-[var(--dur-feedback)] ease-out group-has-checked:opacity-100 group-data-pressed:opacity-100">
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
  direction, name, index, label, note, checked, onChange, onClick, image, wide,
}: {
  direction: Direction | null; name: string; index: number; label: string; note: string;
  checked: boolean; onChange: () => void; onClick?: (e: React.MouseEvent) => void; image: string; wide?: "skill" | "style";
}) {
  return (
    <motion.label
      {...stepEnter(direction, index)}
      onClick={onClick}
      className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-[24px] bg-white p-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.04] transition-[transform,box-shadow,ring-color] duration-[var(--dur-feedback)] ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.12)] active:scale-[0.98] active:duration-[var(--dur-press)] has-checked:ring-2 has-checked:ring-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-brand sm:p-4 ${
        wide === "skill" ? "max-sm:flex-row max-sm:items-center max-sm:gap-4" : ""
      }`}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onChange} />
      <span className={`relative block overflow-hidden rounded-[16px] ${wide === "skill" ? "aspect-[4/3] max-sm:aspect-square max-sm:w-[32%] max-sm:shrink-0" : "aspect-[4/3.2]"}`}>
        <MotionImage
          src={image}
          alt=""
          fill
          quality={90}
          sizes={wide ? "(min-width: 640px) 30vw, 100vw" : "(min-width: 1024px) 22vw, 48vw"}
          className="specimen scale-[1.06] p-1 transition-[transform,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.11]"
          data-motion=""
          initial={{ opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: DUR.develop, delay: Math.min(index, 3) * 0.04 + 0.08, ease: EASE_OUT }}
        />
      </span>
      <Picked />
      <span className={`block px-0.5 pt-3 ${wide === "skill" ? "max-sm:pt-0" : ""}`}>
        <span className="block font-display text-[1rem] font-semibold leading-snug tracking-[-0.014em] text-ink">{label}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-note">{note}</span>
      </span>
    </motion.label>
  );
}

function SpiritToggle({ direction, index, image, label, pressed, onPressedChange }: { direction: Direction | null; index: number; image: string; label: string; pressed: boolean; onPressedChange: (pressed: boolean) => void }) {
  return (
    <motion.div {...stepEnter(direction, index)}>
      <button
        type="button"
        aria-pressed={pressed}
        data-pressed={pressed ? "" : undefined}
        onClick={() => onPressedChange(!pressed)}
        className="studio-tile group relative flex h-auto w-full min-w-0 cursor-pointer flex-col items-center gap-2 rounded-[18px] border-0 p-2 pb-3 text-[0.8125rem] font-medium text-ink whitespace-normal ring-1 ring-black/[0.04] transition-[box-shadow,transform] duration-[var(--dur-feedback)] ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-12px_rgba(0,0,0,0.1)] active:scale-[0.97] active:duration-[var(--dur-press)] data-pressed:bg-white data-pressed:ring-2 data-pressed:ring-brand"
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
      </button>
    </motion.div>
  );
}

function Shaking({ mood, dict, done, printed, order }: { mood: Mood; dict: Labels["questions"]["shaking"]; done: boolean; printed: Printed | null; order: { title: string; rows: BriefRow[]; step: number; total: number; progress: string; mood: Mood } }) {
  const reduce = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (done) return;
    const timer = window.setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => window.clearInterval(timer);
  }, [done]);

  const active = done ? dict.lines.length : LINE_STARTS.filter((s) => s <= elapsed).length - 1;
  const moodHex = MOOD_COLORS[mood];

  return (
    <div className="bg-night text-white" style={{ background: `radial-gradient(circle at 72% 45%, color-mix(in srgb, ${moodHex} 18%, transparent) 0%, transparent 52%), #000000` }}>
      <div className="frame grid min-h-[calc(100svh-3.25rem)] content-center gap-10 py-14 lg:grid-cols-12 lg:items-center" role="status">
        <div className="lg:col-span-5">
          <motion.h1 key={done ? "done" : "working"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: DUR.feedback, ease: EASE_OUT }} className="title text-white">
            {done ? dict.done : dict.title}
          </motion.h1>

          {done && printed ? (
            <div className="mt-8 rounded-[24px] border border-white/12 bg-white/[0.06] p-6 backdrop-blur-md" role="group" aria-label={printed.name}>
              <motion.p {...enter(0)} className="font-display text-[1.5rem] font-semibold leading-snug text-white">{printed.name}</motion.p>
              <ul className="mt-4 space-y-2">
                {printed.lines.map((line, i) => (
                  <motion.li key={`${line}-${i}`} {...enter(i + 1)} className="text-small text-white/75">{line}</motion.li>
                ))}
              </ul>
            </div>
          ) : (
            <motion.ul {...enter(1)} className="mt-8 space-y-3.5 text-lead">
              {dict.lines.map((line, i) => {
                const state = i < active ? "done" : i === active ? "active" : "waiting";
                return (
                  <li key={line} className={`flex items-center gap-3.5 transition-opacity duration-[var(--dur-feedback)] ease-out ${state === "waiting" ? "opacity-35" : ""}`}>
                    <span aria-hidden className={`relative grid size-5 shrink-0 place-items-center rounded-full border transition-[background-color,border-color] duration-[var(--dur-feedback)] ease-out ${state === "waiting" ? "border-white/30" : state === "done" ? "border-brand bg-brand" : "border-white"}`}>
                      {state === "active" && !reduce && (
                        <motion.span className="size-2 rounded-full" style={{ backgroundColor: moodHex }} animate={{ opacity: [1, 0.25, 1] }} transition={{ duration: DUR.ambient, ease: EASE_IN_OUT, repeat: Infinity }} />
                      )}
                      {state === "done" && (
                        <svg viewBox="0 0 10 10" className="size-3 text-white">
                          <motion.path
                            d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            initial={{ pathLength: 0 }}
                            animate={{ pathLength: 1 }}
                            transition={{ duration: reduce ? 0 : DUR.feedback, delay: reduce ? 0 : i * BEAT, ease: EASE_OUT }}
                          />
                        </svg>
                      )}
                    </span>
                    <span className="text-white">{line}</span>
                  </li>
                );
              })}
            </motion.ul>
          )}

          <motion.div {...enter(2)} className="mt-8 flex items-center gap-4" aria-hidden>
            <PourProgress done={done} seconds={40} elapsed={elapsed} inverted className="flex-1" />
            <span className="font-mono text-small num w-11 text-right text-white/70">{clock(elapsed)}</span>
          </motion.div>
          {!done && <motion.p {...enter(3)} className="mt-4 text-small text-[#a1a1a6]">{dict.note}</motion.p>}
          <motion.div {...enter(4)} className="mt-8 max-w-[24rem]"><TastingBrief {...order} inverted /></motion.div>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[26rem] max-lg:max-w-[220px] lg:col-span-6 lg:col-start-7">
          <MotionImage
            src="/stages/shaker.webp"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 36vw, 240px"
            className="specimen drop-shadow-[0_32px_48px_rgba(0,0,0,0.8)]"
            animate={done || reduce ? SHAKER_REST : SHAKER}
            transition={done || reduce ? { duration: DUR.feedback } : SHAKER_TRANSITION}
          />
        </div>
      </div>
    </div>
  );
}
