"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { ArrowLeft, ArrowRight, Check, RotateCcw, Sparkles, Wine } from "lucide-react";
import { Button } from "@/components/action-button";
import { setPantrySpirits, usePantry } from "@/lib/bar-store";
import {
  parseLastOrder,
  readLastOrderRaw,
  rememberEditToken,
  removeSavedDrink,
  saveDrink,
  saveLastOrder,
  stashPouredDrink,
  streamPourDrink,
  type StreamPourStage,
} from "@/lib/client";
import { format } from "@/lib/dictionaries";
import { MAX_NOTES_LENGTH } from "@/lib/domain/order";
import {
  MOODS,
  SKILL_LEVELS,
  STOCKABLE_SPIRITS,
  STRENGTHS,
  STYLES,
  type Mood,
  type SkillLevel,
  type StockableSpirit,
  type Strength,
} from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { MOOD_COLORS, MOOD_DOTS } from "@/lib/moods";
import {
  DUR,
  EASE_IN,
  EASE_OUT,
  NUDGE,
  STEP_SHIFT,
  notice,
  stepEnter,
  swap,
} from "@/lib/motion";
import { Choice, Picked, Question, SpiritToggle } from "./questionnaire/Controls";
import {
  DRAFT_KEY,
  EMPTY_DRAFT,
  STEPS,
  parseDraft,
  readDraft,
  type BriefRow,
  type Direction,
  type Draft,
  type Labels,
  type MoodImages,
  type Printed,
  type SavedDraft,
} from "./questionnaire/draft";
import { ShakingStage } from "./questionnaire/ShakingStage";
import { TastingBrief } from "./questionnaire/TastingBrief";

export type { MoodImages };

const ADVANCE_MS = 220;
const CHECK_SETTLE_MS = 180;
const POURED_MS = 650;
const art = (name: string) => `/questions/${name}.webp`;
const noSubscription = () => () => {};

export interface RemixSource {
  slug: string;
  name: string;
  mood: Mood;
  strength: Strength;
  spirits: StockableSpirit[];
  skill: SkillLevel;
  imageUrl: string | null;
}

interface Props {
  locale: Locale;
  dict: Labels;
  moodImages: MoodImages;
  initialMood: Mood | null;
  again?: boolean;
  remixSource?: RemixSource | null;
}

export function Questionnaire(props: Props) {
  const raw = useSyncExternalStore(noSubscription, readDraft, () => null);
  const [initial] = useState(() => parseDraft(raw));
  const { initialMood, remixSource } = props;
  const remixed = useMemo(
    () =>
      remixSource
        ? {
            step: STEPS.length - 1,
            draft: {
              mood: remixSource.mood,
              strength: remixSource.strength,
              spirits: remixSource.spirits,
              skill: remixSource.skill,
              style: "creative" as const,
              notes: format(props.dict.questions.style.remixStarter, { name: remixSource.name }).slice(
                0,
                MAX_NOTES_LENGTH,
              ),
            },
          }
        : null,
    [remixSource, props.dict.questions.style.remixStarter],
  );
  const saved = useMemo(() => {
    if (remixed) return null;
    const draft = initial ?? parseDraft(raw);
    if (!initialMood) return draft;
    return draft?.draft.mood === initialMood ? { ...draft, step: Math.max(draft.step, 1) } : null;
  }, [initial, raw, initialMood, remixed]);
  const handed = useMemo(
    () => (initialMood && !remixed ? { step: 1, draft: { ...EMPTY_DRAFT, mood: initialMood } } : null),
    [initialMood, remixed],
  );
  const lastRaw = useSyncExternalStore(noSubscription, readLastOrderRaw, () => null);
  const carried = useMemo(() => {
    if (!props.again || initialMood || remixed) return null;
    const last = parseLastOrder(lastRaw);
    return last ? { step: STEPS.length - 1, draft: { ...EMPTY_DRAFT, ...last } } : null;
  }, [props.again, initialMood, lastRaw, remixed]);

  const formKey = remixed
    ? `remix-${remixSource?.slug}`
    : saved
      ? "restored"
      : carried
        ? "carried"
        : "fresh";

  return (
    <QuestionnaireForm
      key={formKey}
      initial={remixed ?? saved ?? handed ?? carried}
      allowPantryAutoSync={!remixed && !saved && !carried}
      {...props}
    />
  );
}

function QuestionnaireForm({
  locale,
  dict,
  moodImages,
  remixSource,
  initial,
  allowPantryAutoSync,
}: Props & { initial: SavedDraft | null; allowPantryAutoSync: boolean }) {
  const router = useRouter();
  const t = dict.questions;
  const pantry = usePantry();
  const reduce = useReducedMotion();
  const [step, setStep] = useState(initial?.step ?? 0);
  const [mountedStep, setMountedStep] = useState(initial?.step ?? 0);
  const [draft, setDraft] = useState<Draft>(initial?.draft ?? EMPTY_DRAFT);
  const [pouring, setPouring] = useState(false);
  const [liveStage, setLiveStage] = useState<StreamPourStage | null>(null);
  const [poured, setPoured] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [printed, setPrinted] = useState<Printed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [direction, setDirection] = useState<Direction | null>(null);
  const [pantrySavedFlash, setPantrySavedFlash] = useState(false);
  const [spiritsTouched, setSpiritsTouched] = useState(false);

  // Pure derivation: on a fresh order before the guest edits spirits, sync stocked Home Pantry spirits.
  const pantryAutoSynced =
    allowPantryAutoSync && !spiritsTouched && draft.spirits.length === 0 && pantry.length > 0;
  const activeSpirits = pantryAutoSynced ? pantry : draft.spirits;

  const advance = useRef<number | null>(null);
  const receiptTimer = useRef<number | null>(null);
  const pouredTimer = useRef<number | null>(null);
  const pourAbort = useRef<AbortController | null>(null);
  const submitting = useRef(false);
  const focusedStep = useRef(step);
  const focusedError = useRef<string | null>(null);
  const persisted = useRef({ step, draft });

  useEffect(() => () => {
    window.clearTimeout(advance.current ?? undefined);
    window.clearTimeout(receiptTimer.current ?? undefined);
    window.clearTimeout(pouredTimer.current ?? undefined);
    pourAbort.current?.abort();
  }, []);

  const handleStepMount = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      setMountedStep(step);
      if (focusedStep.current === step) return;
      focusedStep.current = step;
      const title = node.querySelector<HTMLElement>("#question-title");
      title?.focus({ preventScroll: true });
      (node.querySelector<HTMLElement>("#question-top") ?? title)?.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
    },
    [step],
  );

  const handleErrorMount = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || !error || focusedError.current === error) return;
      focusedError.current = error;
      node.focus({ preventScroll: true });
      node.scrollIntoView({ block: "center", behavior: "instant" });
    },
    [error],
  );

  useEffect(() => {
    if (persisted.current.step === step && persisted.current.draft === draft) return;
    persisted.current = { step, draft };
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ step, draft })); } catch { /* noop */ }
  }, [step, draft]);

  useEffect(() => { if (pouring) window.scrollTo({ top: 0, behavior: "instant" }); }, [pouring]);
  useEffect(() => {
    if (!pantrySavedFlash) return;
    const id = window.setTimeout(() => setPantrySavedFlash(false), 1800);
    return () => window.clearTimeout(id);
  }, [pantrySavedFlash]);

  const current = STEPS[step];
  const mountedCurrent = STEPS[mountedStep];
  const stepTransitioning = mountedStep !== step;
  const canContinue =
    (mountedCurrent === "mood" && Boolean(draft.mood)) ||
    (mountedCurrent === "strength" && Boolean(draft.strength)) ||
    (mountedCurrent === "bar" && Boolean(draft.skill)) ||
    (mountedCurrent === "style" && Boolean(draft.style));

  function update(patch: Partial<Draft>) {
    if ("spirits" in patch) setSpiritsTouched(true);
    setDraft((prev) => ({ ...prev, ...patch }));
    focusedError.current = null;
    setError(null);
  }

  function go(next: number) {
    if (next === step) return;
    window.clearTimeout(advance.current ?? undefined);
    advance.current = null;
    setDirection(next > step ? "forward" : "back");
    setStep(next);
  }

  function advanceOnPointer(event: React.MouseEvent) {
    if (event.detail === 0) return;
    const next = Math.min(step + 1, STEPS.length - 1);
    window.clearTimeout(advance.current ?? undefined);
    advance.current = window.setTimeout(() => go(next), ADVANCE_MS);
  }

  useEffect(() => {
    if (pouring || stepTransitioning) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT") return;
      const num = Number.parseInt(e.key, 10);
      if (!Number.isInteger(num) || num < 1) return;
      if (mountedCurrent === "mood" && num <= MOODS.length) update({ mood: MOODS[num - 1] });
      else if (mountedCurrent === "strength" && num <= STRENGTHS.length) update({ strength: STRENGTHS[num - 1] });
      else if (mountedCurrent === "bar" && num <= SKILL_LEVELS.length) update({ skill: SKILL_LEVELS[num - 1] });
      else if (mountedCurrent === "style" && num <= STYLES.length) update({ style: STYLES[num - 1] });
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mountedCurrent, pouring, stepTransitioning]);

  async function submit() {
    if (submitting.current || !draft.mood || !draft.strength || !draft.skill || !draft.style) return;
    submitting.current = true;
    focusedError.current = null;
    setError(null);
    setDirection(null);
    setShowReceipt(false);
    setLiveStage("preparing");
    setPouring(true);

    pourAbort.current?.abort();
    const abortController = new AbortController();
    pourAbort.current = abortController;

    const spirits = draft.strength === "none" ? [] : activeSpirits;
    const lastOrder = { mood: draft.mood, strength: draft.strength, spirits, skill: draft.skill, style: draft.style, notes: draft.notes };
    let acceptedId: string | null = null;
    const result = await streamPourDrink(
      {
        locale,
        mood: draft.mood,
        strength: draft.strength,
        spirits,
        skill: draft.skill,
        style: draft.style,
        notes: draft.notes,
        ...(remixSource?.slug ? { remixFromSlug: remixSource.slug } : {}),
      },
      {
        signal: abortController.signal,
        // The server holds the pour from here on. Keep its key at once, so a dropped
        // connection or a locked phone only delays the drink instead of losing it.
        onAccepted: ({ id, editToken }) => {
          acceptedId = id;
          rememberEditToken(id, editToken);
          saveDrink({ id, editToken, name: { cn: "", en: "" }, createdAt: new Date().toISOString(), mood: draft.mood });
          saveLastOrder(lastOrder);
        },
        onStage: (stage) => {
          if (!abortController.signal.aborted) setLiveStage(stage);
        },
      },
    );

    if (abortController.signal.aborted) {
      submitting.current = false;
      return;
    }

    if (!result.ok && result.accepted) {
      // The line went quiet, but the pour is still being made. Its page waits for it.
      try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* noop */ }
      router.push(localizePath(`/drink/${result.accepted.id}`, locale));
      return;
    }

    if (!result.ok) {
      // The server gave up on this pour; drop the placeholder it left in the list.
      if (acceptedId) removeSavedDrink(acceptedId);
      submitting.current = false;
      setDirection(null);
      setLiveStage(null);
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
    stashPouredDrink(drink, editToken);
    saveDrink({ id: drink.id, editToken, name: drink.recipe.name, createdAt: new Date().toISOString(), mood: drink.mood });
    saveLastOrder(lastOrder);
    try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* noop */ }
    // The server has already started the photograph; the drink page joins it.
    setPrinted({
      name: drink.recipe.name?.[locale] ?? "",
      lines: (drink.recipe.ingredients ?? []).slice(0, 5).map((i) => [i.name[locale], i.amount?.[locale], i.unit?.[locale]].filter(Boolean).join(" ")),
    });
    setPoured(true);
    receiptTimer.current = window.setTimeout(() => setShowReceipt(true), reduce ? 0 : CHECK_SETTLE_MS);
    pouredTimer.current = window.setTimeout(() => router.push(localizePath(`/drink/${drink.id}`, locale)), reduce ? 0 : POURED_MS);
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
          ? [...(draft.strength === "none" ? [] : activeSpirits.map((s) => dict.vocab.spirits[s])), dict.options.skills[draft.skill].label].join(" · ")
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
          : activeSpirits.length
            ? activeSpirits.map((s) => dict.vocab.spirits[s]).join(locale === "cn" ? "、" : ", ")
            : step > 2
              ? dict.home.ticket.anySpirit
              : null,
    },
    { step: 2, term: dict.home.ticket.skill, value: draft.skill ? dict.options.skills[draft.skill].label : null },
    { step: 3, term: dict.home.ticket.style, value: draft.style ? dict.options.styles[draft.style].label : null },
  ];

  const progressText = format(t.progress, { n: step + 1, total: STEPS.length });
  const notesRatio = draft.notes.length;

  return (
    <div data-bleed-end className="relative min-h-[calc(100svh-4.5rem)] bg-canvas">
      <AnimatePresence mode="wait" initial={false}>
        {pouring && draft.mood ? (
          <motion.div
            key="shaking"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
            transition={{ duration: DUR.turn, ease: EASE_OUT }}
          >
            <ShakingStage
              mood={draft.mood}
              dict={t.shaking}
              done={poured}
              liveStage={liveStage}
              showReceipt={showReceipt}
              printed={printed}
              order={{ title: t.order, rows: briefRows, step, total: STEPS.length, progress: progressText, mood: draft.mood }}
            />
          </motion.div>
        ) : (
          <motion.div
            key="form-stage"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
            transition={{ duration: DUR.feedback, ease: EASE_OUT }}
            className="frame grid grid-cols-1 gap-x-10 pt-7 pb-16 sm:pt-9 lg:grid-cols-12"
          >
            <div className="flex min-w-0 flex-col lg:col-span-8">
              <div className="mb-6 flex max-w-full flex-wrap items-center justify-between gap-3">
                <div className="no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-ink/[0.07] bg-white p-1 shadow-[0_1px_2px_rgba(18,18,16,0.03)]" role="list" aria-label={progressText}>
                  {STEPS.map((key, idx) => {
                    const active = idx === step;
                    const reachable = idx < step;
                    const label =
                      idx === 0
                        ? dict.home.ticket.mood
                        : idx === 1
                          ? dict.home.ticket.strength
                          : idx === 2
                            ? dict.home.ticket.spirits
                            : dict.home.ticket.style;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={!reachable}
                        onClick={() => reachable && go(idx)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-all duration-[var(--dur-feedback)] ${
                          active
                            ? "bg-ink font-medium text-white"
                            : reachable
                              ? "cursor-pointer text-ink/75 hover:bg-surface hover:text-ink"
                              : "cursor-default text-note/60"
                        }`}
                      >
                        <span className="font-mono text-[10px] opacity-70 num">0{idx + 1}</span>
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <form
                id="questionnaire"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (stepTransitioning || !canContinue) return;
                  if (mountedCurrent === "style") void submit();
                  else go(mountedStep + 1);
                }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={current}
                    ref={handleStepMount}
                    initial={false}
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      reduce
                        ? { opacity: 0, transition: { duration: 0.01 } }
                        : { opacity: 0, x: direction === "back" ? STEP_SHIFT : -STEP_SHIFT, transition: { duration: DUR.exit, ease: EASE_IN } }
                    }
                  >
                    {current === "mood" && (
                      <Question direction={direction} progressLabel={progressText} title={t.mood.title} hint={t.mood.hint}>
                        <div role="radiogroup" aria-labelledby="question-title" className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4">
                          {MOODS.map((mood, index) => (
                            <motion.label
                              key={mood}
                              {...stepEnter(direction, index)}
                              onClick={advanceOnPointer}
                              className="group relative flex cursor-pointer flex-col rounded-[18px] border-[1.5px] border-ink/[0.045] p-3.5 transition-[background-color,border-color,box-shadow,transform] duration-[var(--dur-feedback)] ease-out hover:-translate-y-0.5 hover:border-ink/15 active:scale-[0.985] has-checked:border-ink has-checked:bg-white! has-checked:shadow-[0_14px_34px_-8px_rgba(11,11,13,0.12)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink sm:p-4"
                              style={{ backgroundColor: MOOD_COLORS[mood] }}
                            >
                              <input type="radio" name="mood" className="sr-only" checked={draft.mood === mood} onChange={() => update({ mood })} />
                              <span
                                aria-hidden
                                className="absolute top-3.5 right-3.5 z-10 font-mono text-[10.5px] tracking-[0.08em] text-ink/35 num group-has-checked:hidden"
                              >
                                0{index + 1}
                              </span>
                              <Picked />
                              <span className="relative flex h-[132px] w-full items-center justify-center overflow-hidden p-1 sm:h-[144px]">
                                {moodImages[mood]?.[0] && (
                                  <Image
                                    src={moodImages[mood][0]}
                                    alt=""
                                    fill
                                    loading="eager"
                                    quality={90}
                                    sizes="(min-width: 1024px) 18vw, (min-width: 640px) 28vw, 44vw"
                                    className="specimen p-1.5 transition-[translate,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1 group-hover:scale-[1.05]"
                                  />
                                )}
                              </span>
                              <span className="mt-2.5 flex flex-col gap-0.5">
                                <span className="flex items-center gap-1.5 font-editorial text-[1.09375rem] font-medium text-ink">
                                  <span
                                    aria-hidden
                                    className="size-1.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: MOOD_DOTS[mood] }}
                                  />
                                  <span>{dict.options.moods[mood].label}</span>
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
                        <div role="radiogroup" aria-labelledby="question-title" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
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
                              <div className="flex flex-wrap items-center gap-2.5">
                                <legend className="eyebrow-mono text-note">{t.bar.spirits}</legend>
                                {pantryAutoSynced && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
                                    <Check className="size-3" strokeWidth={2.25} aria-hidden />
                                    {t.pantrySynced}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                {pantry.length > 0 && !pantryAutoSynced && (
                                  <button
                                    type="button"
                                    onClick={() => update({ spirits: [...pantry] })}
                                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-desk"
                                  >
                                    <Wine className="size-3.5 text-note" strokeWidth={1.75} aria-hidden />
                                    {format(dict.bar.loadPantry, { n: pantry.length })}
                                  </button>
                                )}
                                <AnimatePresence initial={false}>
                                  {activeSpirits.length > 0 && (
                                    <motion.div key="spirit-actions" {...notice()} className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => { setPantrySpirits(activeSpirits); setPantrySavedFlash(true); }}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-desk"
                                      >
                                        {pantrySavedFlash && <Check className="size-3 text-success" strokeWidth={2.2} aria-hidden />}
                                        <span>{pantrySavedFlash ? dict.bar.pantrySaved : dict.bar.saveToPantry}</span>
                                      </button>
                                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-ink px-2 font-mono text-xs font-semibold text-white num">
                                        <NumberFlow value={activeSpirits.length} />
                                      </span>
                                      <button type="button" onClick={() => update({ spirits: [] })} className="link text-xs font-medium">
                                        {t.bar.clearSpirits}
                                      </button>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            </div>
                            <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-7">
                              {STOCKABLE_SPIRITS.map((spirit, index) => (
                                <SpiritToggle
                                  key={spirit}
                                  direction={direction}
                                  index={index}
                                  image={art(`spirit-${spirit}`)}
                                  label={dict.vocab.spirits[spirit]}
                                  pressed={activeSpirits.includes(spirit)}
                                  onPressedChange={(pressed) =>
                                    update({ spirits: pressed ? [...activeSpirits, spirit] : activeSpirits.filter((item) => item !== spirit) })
                                  }
                                />
                              ))}
                            </div>
                          </fieldset>
                        )}

                        <div className={draft.strength === "none" ? "" : "mt-8 border-t border-ink/[0.08] pt-7"}>
                          <fieldset className="border-0 p-0">
                            <legend className="eyebrow-mono text-note">{t.bar.skill}</legend>
                            <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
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
                        </div>
                      </Question>
                    )}

                    {current === "style" && (
                      <Question direction={direction} progressLabel={progressText} title={t.style.title} hint={t.style.hint}>
                        {remixSource && (
                          <div className="mb-5 flex items-center gap-3.5 rounded-[18px] border border-ink/[0.08] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(18,18,16,0.03)]">
                            {remixSource.imageUrl && (
                              <span
                                className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-[10px]"
                                style={{ backgroundColor: MOOD_COLORS[remixSource.mood] }}
                              >
                                <Image
                                  src={remixSource.imageUrl}
                                  alt=""
                                  fill
                                  sizes="44px"
                                  className="specimen p-1"
                                />
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                                <Sparkles className="size-3.5 text-note" strokeWidth={1.75} aria-hidden />
                                <span className="truncate">{format(t.style.remixBanner, { name: remixSource.name })}</span>
                              </p>
                              <p className="mt-0.5 text-xs text-note">{t.liveHint}</p>
                            </div>
                          </div>
                        )}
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

                        <div className="mt-8 border-t border-ink/[0.08] pt-7">
                          <div className="flex items-baseline justify-between gap-4">
                            <label htmlFor="notes" className="font-sans text-[1rem] font-semibold text-ink">
                              {t.style.notes}
                            </label>
                            <span
                              className={`font-mono text-xs num transition-colors duration-[var(--dur-feedback)] ${
                                notesRatio >= MAX_NOTES_LENGTH
                                  ? "font-semibold text-destructive"
                                  : notesRatio >= Math.round(MAX_NOTES_LENGTH * 0.9)
                                    ? "font-semibold text-ink"
                                    : "text-note"
                              }`}
                            >
                              {format(t.style.notesCount, { n: notesRatio, max: MAX_NOTES_LENGTH })}
                            </span>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={t.style.quickNotesLabel}>
                            {(remixSource ? t.style.remixQuickNotes : t.style.quickNotes).map((chip) => {
                              const active = draft.notes.includes(chip);
                              return (
                                <button
                                  key={chip}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => toggleQuickNote(chip)}
                                  className={`inline-flex h-8.5 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-[background-color,border-color,color,scale] duration-[var(--dur-feedback)] active:scale-[0.97] ${
                                    active
                                      ? "border-ink bg-ink text-white"
                                      : "border-ink/[0.09] bg-white text-ink hover:border-ink/20 hover:bg-surface/60"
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
                            className="mt-3.5 w-full resize-y rounded-[16px] border border-ink/[0.1] bg-white px-4 py-3 text-body text-ink shadow-[0_1px_2px_rgba(18,18,16,0.025)] transition-[border-color,box-shadow] duration-[var(--dur-feedback)] placeholder:text-note/60 focus:border-ink/35 focus:shadow-sm focus:outline-none"
                          />
                        </div>
                      </Question>
                    )}
                  </motion.div>
                </AnimatePresence>

                <AnimatePresence initial={false}>
                  {error && (
                    <motion.div
                      key="error"
                      ref={handleErrorMount}
                      tabIndex={-1}
                      role="alert"
                      {...notice()}
                      className="mt-6 rounded-[16px] border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-small text-ink focus:outline-none"
                    >
                      {error}
                    </motion.div>
                  )}
                </AnimatePresence>
              </form>

              <div className="pt-7">
                <ul className="mb-4 flex min-h-9 flex-wrap items-center gap-2 lg:hidden" aria-label={t.order}>
                  <li className={`eyebrow-mono mr-1 text-note ${answered.length === 0 ? "invisible" : ""}`}>{t.order}</li>
                  <AnimatePresence initial={false}>
                    {answered.map(([index, label]) => (
                      <motion.li
                        key={index}
                        initial={{ opacity: 0, y: NUDGE }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } }}
                        transition={{ duration: DUR.feedback, ease: EASE_OUT }}
                      >
                        <Button size="sm" variant="secondary" onClick={() => go(index)}>
                          {label}
                        </Button>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>

                <div
                  role="progressbar"
                  aria-valuenow={Math.round(((step + 1) / STEPS.length) * 100)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-[3px] w-full overflow-hidden rounded-full bg-surface lg:hidden"
                >
                  <div
                    className="h-full w-full origin-left rounded-full bg-ink transition-transform duration-[var(--dur-turn)] ease-out"
                    style={{ transform: `scaleX(${(step + 1) / STEPS.length})` }}
                  />
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-ink/[0.08] pt-5 lg:mt-0">
                  <div className="flex items-center gap-3">
                    <Button variant="secondary" size="lg" className={step === 0 ? "invisible" : undefined} onClick={() => go(step - 1)}>
                      <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden />
                      <span>{t.back}</span>
                    </Button>
                    <span className="sr-only">{progressText}</span>
                    <span className="inline-flex items-baseline gap-1 font-mono text-xs whitespace-nowrap text-note num lg:hidden">
                      <span className="font-semibold text-ink">0{step + 1}</span>
                      <span aria-hidden>/ 0{STEPS.length}</span>
                    </span>
                    <button
                      type="button"
                      className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-small text-note transition-colors hover:bg-surface hover:text-ink ${step === 0 ? "invisible" : ""}`}
                      onClick={() => { setDraft(EMPTY_DRAFT); go(0); }}
                    >
                      <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden />
                      {t.restart}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2.5 max-sm:order-first max-sm:w-full">
                    <p
                      id="next-hint"
                      aria-hidden={canContinue}
                      className={`text-small text-note transition-opacity duration-[var(--dur-exit)] ease-in max-sm:order-last max-sm:w-full ${canContinue ? "opacity-0" : ""}`}
                    >
                      {mountedCurrent === "bar" ? t.bar.choose : t.choose}
                    </p>
                    <Button
                      type="submit"
                      form="questionnaire"
                      size="xl"
                      className="max-sm:w-full"
                      disabled={!canContinue || stepTransitioning}
                      aria-describedby={canContinue ? undefined : "next-hint"}
                    >
                      <AnimatePresence initial={false} mode="wait">
                        <motion.span
                          key={mountedCurrent === "style" ? "submit" : "next"}
                          {...swap()}
                          className="inline-flex items-center gap-2"
                        >
                          <span>{mountedCurrent === "style" ? t.submit : t.next}</span>
                          <ArrowRight className="size-3.5 arrow" strokeWidth={2} aria-hidden />
                        </motion.span>
                      </AnimatePresence>
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <aside className="hidden lg:col-span-4 lg:block">
              <div className="sticky top-24">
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
                <p className="mt-4 px-1 text-xs leading-relaxed text-note">{t.liveHint}</p>
                <p className="mt-1 px-1 font-mono text-[11px] text-note/70">{t.keyboardHint}</p>
              </div>
            </aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
