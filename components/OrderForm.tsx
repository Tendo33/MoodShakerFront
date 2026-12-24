"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore, ViewTransition } from "react";
import { Glass, preloadGlass } from "@/components/Glass";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/toast";
import { cutoutUrl, fullSizeUrl } from "@/lib/cutout";
import { setPantrySpirits, usePantry } from "@/lib/bar-store";
import { parseLastOrder, readLastOrderRaw, type LastOrder } from "@/lib/client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MAX_NOTES_LENGTH } from "@/lib/domain/order";
import { MOODS, SKILL_LEVELS, STOCKABLE_SPIRITS, STRENGTHS, STYLES, type Mood, type StockableSpirit } from "@/lib/domain/vocabulary";
import { keepFocusIn } from "@/lib/focus";
import { localizePath, type Locale } from "@/lib/i18n";
import { orderOnItsWay, startLivePour } from "@/lib/live-pour";
import { DRAFT_KEY, startingOrder, toggleNote, USUAL, type Remix } from "@/lib/order-draft";
import { cn } from "@/lib/utils";

const noSubscription = () => () => {};
const readDraft = () => {
  try {
    return sessionStorage.getItem(DRAFT_KEY);
  } catch {
    return null;
  }
};
const keepDraft = (order: typeof USUAL) => {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(order));
  } catch {
    // The form still works; it just will not survive a reload.
  }
};
const nothing = () => null;

/** The whole order on one screen, with the usual answers already picked. */
export function OrderForm({
  locale,
  dict,
  moodImages,
  mood,
  again,
  remix,
}: {
  locale: Locale;
  dict: Pick<Dictionary, "questions" | "options" | "vocab" | "bar">;
  moodImages: Partial<Record<Mood, string>>;
  /** From the address: the mood picked on the home page. */
  mood: Mood | null;
  again: boolean;
  remix: Remix | null;
}) {
  const t = dict.questions;
  const router = useRouter();
  const pantry = usePantry();
  const draft = useSyncExternalStore(noSubscription, readDraft, nothing);
  const last = useSyncExternalStore(noSubscription, readLastOrderRaw, nothing);
  const base = useMemo(
    () => startingOrder({ remix, draft, last: again ? parseLastOrder(last) : null, mood, pantry }),
    [remix, draft, last, again, mood, pantry],
  );
  const [edits, setEdits] = useState<Partial<typeof USUAL>>({});
  const order = { ...base.order, ...edits };

  /** The drink this is made after: the one in the address, unless an order sent before is shown. */
  const [resumed, setResumed] = useState<{ from?: string } | null>(null);
  const from = resumed ? resumed.from : remix?.slug;

  const [sending, setSending] = useState(false);
  /** The answers a reset took away, until the next change. */
  const [before, setBefore] = useState<typeof USUAL | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const here = useRef(true);
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);

  function change(patch: Partial<typeof USUAL>) {
    const next = { ...edits, ...patch };
    setEdits(next);
    setError(null);
    setBefore(null);
    // The address keeps the mood it was opened with; once changed here, a reload should not bring that one back.
    // Passing Next's own state back keeps the router out of it: otherwise it starts a view transition,
    // and React drops whatever is typed while that one is starting.
    if (patch.mood && mood) window.history.replaceState(window.history.state, "", window.location.pathname);
    keepDraft({ ...base.order, ...next });
  }

  /** Waits for the server to take an order, sent just now or before the guest looked elsewhere and came back. */
  async function follow(order: LastOrder, answer: ReturnType<typeof startLivePour>) {
    setSending(true);
    setError(null);
    const result = await answer;
    const failure = result.ok
      ? null
      : result.code === "RATE_LIMITED"
        ? t.errors.rateLimited
        : result.code === "PROVIDER_FAILED" || result.code === "SERVICE_UNAVAILABLE"
          ? t.errors.unavailable
          : t.errors.generic;
    if (!here.current) {
      if (failure) keepDraft(order);
      // Gone to another page: nobody is dragged back, but nor is a failure kept from them.
      if (failure && window.location.pathname !== localizePath("/questions", locale)) toastManager.add({ id: "order-failed", title: failure, type: "error" });
      return;
    }
    if (result.ok) router.push(localizePath(`/drink/${result.id}`, locale));
    else {
      setSending(false);
      setError(failure);
    }
  }
  const resume = useEffectEvent(() => {
    const sent = orderOnItsWay();
    if (!sent) return;
    // What was sent, whatever this page was opened with.
    const { mood, strength, spirits, skill, style, notes } = sent.order;
    setEdits({ mood, strength, spirits, skill, style, notes });
    setResumed({ from: sent.order.remixFromSlug });
    void follow(sent.order, sent.answer);
  });
  useEffect(() => {
    here.current = true;
    resume();
    return () => {
      here.current = false;
    };
  }, []);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    const request: LastOrder = {
      ...order,
      spirits: order.strength === "none" ? [] : order.spirits,
      ...(from ? { remixFromSlug: from } : {}),
    };
    void follow(request, startLivePour(locale, request));
  }

  const image = moodImages[order.mood];
  const preloadMood = (code: Mood) => {
    if (moodImages[code] && window.matchMedia("(min-width: 761px)").matches) preloadGlass(moodImages[code]);
  };
  const sameAsPantry = order.spirits.length === pantry.length && order.spirits.every((spirit) => pantry.includes(spirit));
  const toggleSpirit = (spirit: StockableSpirit) =>
    change({ spirits: order.spirits.includes(spirit) ? order.spirits.filter((item) => item !== spirit) : [...order.spirits, spirit] });
  // The usual answers show as picked; only where other ones came from needs saying.
  const intro = remix && from === remix.slug ? format(t.remix, { name: remix.name }) : base.source === "carried" ? t.carried : null;
  const separator = locale === "cn" ? "、" : ", ";
  const quickNotes = remix ? t.remixQuickNotes : t.quickNotes;

  return (
    <section data-room={order.mood} className="split">
      {/* The glass is not shown on a phone, so it is not fetched there either. */}
      {image && <link rel="preload" as="image" href={fullSizeUrl(cutoutUrl(image))} media="(min-width: 761px)" />}
      {/* The form is barely longer than the screen, so the two scroll as one page. */}
      <div className="side static max-[760px]:hidden">
        {image && (
          <ViewTransition name="glass">
            <div className="size-full">
              <Glass key={image} src={image} alt="" className="drop-in" />
            </div>
          </ViewTransition>
        )}
      </div>

      <form onSubmit={submit} className="min-w-0" aria-describedby={intro ? "order-intro" : undefined}>
        <h1 tabIndex={-1} className="text-shelf outline-none">
          {t.title}
        </h1>
        {intro && <p id="order-intro" className="mt-2.5">{intro}</p>}

        {/* What has been sent can no longer be changed. */}
        <div inert={sending}>
        <Row label={t.mood}>
          <div className="moods">
            {MOODS.map((code) => (
              <label key={code} className="mood-word relative" onPointerEnter={() => preloadMood(code)}>
                <input
                  type="radio"
                  name="mood"
                  value={code}
                  checked={order.mood === code}
                  onChange={() => change({ mood: code })}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
                {dict.options.moods[code].label}
              </label>
            ))}
          </div>
        </Row>
        <Choices label={t.strength} name="strength" codes={STRENGTHS} options={dict.options.strengths} value={order.strength} onChange={(strength) => change({ strength })} />

        {order.strength !== "none" && (
          <Row label={t.spirits}>
            <div className="flex flex-wrap gap-2">
              {STOCKABLE_SPIRITS.map((spirit) => (
                <label key={spirit} className="choice">
                  <input type="checkbox" name="spirits" value={spirit} checked={order.spirits.includes(spirit)} onChange={() => toggleSpirit(spirit)} />
                  <span>{dict.vocab.spirits[spirit]}</span>
                </label>
              ))}
            </div>
            <div ref={shelf} tabIndex={-1} className="-mb-2.5 flex min-h-11 flex-wrap items-center gap-x-5">
              <p role="status" className="empty:-me-5">
                {order.spirits.length === 0 ? t.spiritsHint : sameAsPantry ? t.pantrySynced : ""}
              </p>
              {pantry.length > 0 && !sameAsPantry && (
                <Button variant="link" size="inline" onClick={() => {
                  change({ spirits: [...pantry] });
                  keepFocusIn(shelf.current);
                }}>
                  {format(t.loadPantry, { n: pantry.length })}
                </Button>
              )}
              {order.spirits.length > 0 && !sameAsPantry && (
                <Button
                  variant="link"
                  size="inline"
                  onClick={() => {
                    setPantrySpirits(order.spirits);
                    // Pinned, so the form does not start following the shelf it was just copied to.
                    change({ spirits: order.spirits });
                    keepFocusIn(shelf.current);
                  }}
                >
                  {t.savePantry}
                </Button>
              )}
              {order.spirits.length > 0 && (
                <Button variant="link" size="inline" onClick={() => {
                  change({ spirits: [] });
                  keepFocusIn(shelf.current);
                }}>
                  {t.clearSpirits}
                </Button>
              )}
            </div>
          </Row>
        )}

        <Choices label={t.skill} name="skill" codes={SKILL_LEVELS} options={dict.options.skills} value={order.skill} onChange={(skill) => change({ skill })} />
        <Choices label={t.style} name="style" codes={STYLES} options={dict.options.styles} value={order.style} onChange={(style) => change({ style })} />

        <Row label={t.notes} htmlFor="notes">
          <textarea
            id="notes"
            rows={1}
            maxLength={MAX_NOTES_LENGTH}
            value={order.notes}
            onChange={(event) => change({ notes: event.target.value })}
            placeholder={t.notesPlaceholder}
            className="field"
          />
          <div role="group" aria-label={t.quickNotesLabel} className="-mx-3 mt-1 flex flex-wrap items-center">
            {quickNotes.map((note) => (
              <QuickNote key={note} note={note} taken={order.notes.includes(note)} onClick={() => change({ notes: toggleNote(order.notes, note, separator) })} />
            ))}
            {order.notes.length > MAX_NOTES_LENGTH * 0.8 && (
              <span className="num ms-3">{format(t.notesCount, { n: order.notes.length, max: MAX_NOTES_LENGTH })}</span>
            )}
          </div>
        </Row>

        </div>

        <div className="order-bar mt-3 pt-3">
          {error && (
            <p ref={alert} role="alert" tabIndex={-1} className="mb-3 font-semibold outline-none">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Button type="submit" loading={sending} className="max-[760px]:flex-1">
              {t.submit}
            </Button>
            <Button
              variant="link"
              size="inline"
              disabled={sending}
              onClick={() => {
                if (before) return change(before);
                change({ ...USUAL, mood: mood ?? USUAL.mood, spirits: [...pantry] });
                setBefore(order);
              }}
            >
              {before ? t.resetUndo : t.reset}
            </Button>
            <span role="status" className="sr-only">{sending ? t.submitting : before && t.resetDone}</span>
          </div>
        </div>
      </form>
    </section>
  );
}

/** A ready-made note, put into the box or taken out again. */
export function QuickNote({ note, taken, onClick }: { note: string; taken: boolean; onClick?: () => void }) {
  return (
    <button type="button" aria-pressed={taken} onClick={onClick} className="option underlined">
      {note}
    </button>
  );
}

function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  const Label = htmlFor ? "label" : "div";
  return (
    <div
      role={htmlFor ? undefined : "group"}
      aria-label={htmlFor ? undefined : label}
      className="mt-4 max-[760px]:mt-5 grid grid-cols-[8.5em_minmax(0,1fr)] items-start gap-x-5 max-[760px]:grid-cols-1"
    >
      <Label htmlFor={htmlFor} className={cn("font-semibold max-[760px]:pt-0 max-[760px]:pb-2", htmlFor ? "pt-3.5" : "pt-2.5")}>
        {label}
      </Label>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Choices<T extends string>({
  label,
  name,
  codes,
  options,
  value,
  onChange,
}: {
  label: string;
  name: string;
  codes: readonly T[];
  options: Record<T, { label: string; note?: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <Row label={label}>
      {/* Each part brings its own room on the left and the line takes it back, so a note that wraps starts at the edge. */}
      <div className="-ms-4 flex flex-wrap items-center gap-y-2">
        <div className="ms-4 flex flex-wrap gap-2">
          {codes.map((code) => (
            <label key={code} className="choice">
              <input type="radio" name={name} value={code} checked={value === code} onChange={() => onChange(code)} />
              <span>{options[code].label}</span>
            </label>
          ))}
        </div>
        {options[value].note && <p className="ms-4">{options[value].note}</p>}
      </div>
    </Row>
  );
}
