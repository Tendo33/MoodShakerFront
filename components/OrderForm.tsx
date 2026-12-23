"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, ViewTransition } from "react";
import { Glass } from "@/components/Glass";
import { Button } from "@/components/ui/button";
import { orderNotes } from "@/components/ui/field";
import { toastManager } from "@/components/ui/toast";
import { setPantrySpirits, usePantry } from "@/lib/bar-store";
import { parseLastOrder, readLastOrderRaw, type LastOrder } from "@/lib/client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { MAX_NOTES_LENGTH } from "@/lib/domain/order";
import { MOODS, SKILL_LEVELS, STOCKABLE_SPIRITS, STRENGTHS, STYLES, type Mood, type StockableSpirit } from "@/lib/domain/vocabulary";
import { localizePath, type Locale } from "@/lib/i18n";
import { startLivePour } from "@/lib/live-pour";
import { DRAFT_KEY, startingOrder, toggleNote, USUAL, type Remix } from "@/lib/order-draft";

const noSubscription = () => () => {};
const readDraft = () => {
  try {
    return sessionStorage.getItem(DRAFT_KEY);
  } catch {
    return null;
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

  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);

  function change(patch: Partial<typeof USUAL>) {
    const next = { ...edits, ...patch };
    setEdits(next);
    setError(null);
    // The address keeps the mood it was opened with; once changed here, a reload should not bring that one back.
    // Passing Next's own state back keeps the router out of it: otherwise it starts a view transition,
    // and React drops whatever is typed while that one is starting.
    if (patch.mood && mood) window.history.replaceState(window.history.state, "", window.location.pathname);
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...base.order, ...next }));
    } catch {
      // The form still works; it just will not survive a reload.
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError(null);
    const request: LastOrder = {
      ...order,
      spirits: order.strength === "none" ? [] : order.spirits,
      ...(remix ? { remixFromSlug: remix.slug } : {}),
    };
    const result = await startLivePour(locale, request);
    if (result.ok) {
      router.push(localizePath(`/drink/${result.id}`, locale));
      return;
    }
    setSending(false);
    setError(
      result.code === "RATE_LIMITED"
        ? t.errors.rateLimited
        : result.code === "PROVIDER_FAILED" || result.code === "SERVICE_UNAVAILABLE"
          ? t.errors.unavailable
          : t.errors.generic,
    );
  }

  const image = moodImages[order.mood];
  const sameAsPantry = order.spirits.length === pantry.length && order.spirits.every((spirit) => pantry.includes(spirit));
  const toggleSpirit = (spirit: StockableSpirit) =>
    change({ spirits: order.spirits.includes(spirit) ? order.spirits.filter((item) => item !== spirit) : [...order.spirits, spirit] });
  const separator = locale === "cn" ? "、" : ", ";
  const quickNotes = remix ? t.remixQuickNotes : t.quickNotes;

  return (
    <section data-room={order.mood} className="split">
      {/* The form is barely longer than the screen, so the two scroll as one page. */}
      <div className="side static max-[760px]:hidden">
        {image && (
          <ViewTransition name="glass">
            <div className="size-full">
              <Glass key={image} src={image} alt="" sizes="40vw" priority className="drop-in" />
            </div>
          </ViewTransition>
        )}
      </div>

      <form onSubmit={submit} className="min-w-0" aria-describedby="order-intro">
        <h1 tabIndex={-1} className="text-[clamp(31px,3.1vw,46px)] outline-none">
          {t.title}
        </h1>
        <p id="order-intro" className="mt-2.5">
          {remix ? format(t.remix, { name: remix.name }) : base.source === "carried" ? t.carried : t.ready}
        </p>

        <Row label={t.mood}>
          <div className="-ms-(--mood-pad) flex flex-wrap">
            {MOODS.map((code) => (
              <label key={code} className="mood-word relative">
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
            <div className="-mb-2.5 flex min-h-11 flex-wrap items-center gap-x-5 text-[15px]">
              <p role="status" className="empty:-me-5">
                {order.spirits.length === 0 ? t.spiritsHint : sameAsPantry ? t.pantrySynced : ""}
              </p>
              {pantry.length > 0 && !sameAsPantry && (
                <Button variant="link" size="inline" className="text-[15px]" onClick={() => change({ spirits: [...pantry] })}>
                  {format(t.loadPantry, { n: pantry.length })}
                </Button>
              )}
              {order.spirits.length > 0 && !sameAsPantry && (
                <Button
                  variant="link"
                  size="inline"
                  className="text-[15px]"
                  onClick={() => {
                    setPantrySpirits(order.spirits);
                    // Pinned, so the form does not start following the shelf it was just copied to.
                    change({ spirits: order.spirits });
                    toastManager.add({ title: t.pantrySynced, type: "success" });
                  }}
                >
                  {t.savePantry}
                </Button>
              )}
              {order.spirits.length > 0 && (
                <Button variant="link" size="inline" className="text-[15px]" onClick={() => change({ spirits: [] })}>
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
            className={orderNotes}
          />
          <div role="group" aria-label={t.quickNotesLabel} className="flex flex-wrap items-center gap-x-5 text-[15px]">
            {quickNotes.map((note) => (
              <QuickNote key={note} note={note} taken={order.notes.includes(note)} onClick={() => change({ notes: toggleNote(order.notes, note, separator) })} />
            ))}
            {order.notes.length > MAX_NOTES_LENGTH * 0.8 && (
              <span className="num">{format(t.notesCount, { n: order.notes.length, max: MAX_NOTES_LENGTH })}</span>
            )}
          </div>
        </Row>

        <div className="mt-3 pt-3 max-[760px]:sticky max-[760px]:bottom-0 max-[760px]:z-2 max-[760px]:-mx-2 max-[760px]:bg-field max-[760px]:px-2 max-[760px]:before:pointer-events-none max-[760px]:before:absolute max-[760px]:before:inset-x-0 max-[760px]:before:bottom-full max-[760px]:before:h-7 max-[760px]:before:bg-linear-to-t max-[760px]:before:from-field max-[760px]:before:to-transparent max-[760px]:pb-[max(20px,env(safe-area-inset-bottom))]">
          {error && (
            <p ref={alert} role="alert" tabIndex={-1} className="mb-3 font-semibold outline-none">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Button type="submit" loading={sending} className="max-[760px]:flex-1">
              {sending ? t.submitting : t.submit}
            </Button>
            <Button
              variant="link"
              size="inline"
              disabled={sending}
              onClick={() => change({ ...USUAL, mood: order.mood, spirits: [...pantry] })}
            >
              {t.reset}
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}

/** A ready-made note, put into the box or taken out again. */
export function QuickNote({ note, taken, onClick }: { note: string; taken: boolean; onClick?: () => void }) {
  return (
    <button type="button" aria-pressed={taken} onClick={onClick} className="underlined inline-flex min-h-11 items-center aria-pressed:font-semibold aria-pressed:no-underline">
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
      <Label htmlFor={htmlFor} className="pt-2.5 font-semibold max-[760px]:pt-0 max-[760px]:pb-2">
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
      <div className="flex flex-wrap items-center gap-2">
        {codes.map((code) => (
          <label key={code} className="choice">
            <input type="radio" name={name} value={code} checked={value === code} onChange={() => onChange(code)} />
            <span>{options[code].label}</span>
          </label>
        ))}
        {options[value].note && <p className="ms-2 max-[760px]:ms-0 max-[760px]:w-full">{options[value].note}</p>}
      </div>
    </Row>
  );
}
