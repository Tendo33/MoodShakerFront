import type { LastOrder } from "@/lib/client";
import { MAX_NOTES_LENGTH, orderSchema } from "@/lib/domain/order";
import type { Mood, StockableSpirit } from "@/lib/domain/vocabulary";
import { DEFAULT_MOOD } from "@/lib/moods";

/** The order form's answers: always complete, because the usual ones are already picked. */
export const DRAFT_KEY = "moodshaker:draft";

export const USUAL: Omit<LastOrder, "remixFromSlug"> = {
  mood: DEFAULT_MOOD,
  strength: "light",
  spirits: [],
  skill: "beginner",
  style: "classic",
  notes: "",
};

export interface Remix extends Pick<LastOrder, "mood" | "strength" | "spirits" | "skill"> {
  slug: string;
  name: string;
  /** The first line of the note, already in the guest's language. */
  starter: string;
}

/** Reads a saved draft answer by answer: one that no longer fits falls back to the usual, the rest stay. */
export function parseDraft(raw: string | null): typeof USUAL | null {
  if (!raw) return null;
  try {
    const saved: unknown = JSON.parse(raw);
    // Drafts saved by the step-by-step form were wrapped as `{ step, draft }`.
    const answers = (saved as { draft?: unknown } | null)?.draft ?? saved;
    if (!answers || typeof answers !== "object" || Array.isArray(answers)) return null;
    const { shape } = orderSchema;
    const read = <K extends keyof typeof USUAL>(key: K): (typeof USUAL)[K] => {
      const parsed = shape[key].safeParse((answers as Record<string, unknown>)[key]);
      return parsed.success ? (parsed.data as (typeof USUAL)[K]) : USUAL[key];
    };
    return {
      mood: read("mood"),
      strength: read("strength"),
      spirits: read("spirits"),
      skill: read("skill"),
      style: read("style"),
      notes: read("notes"),
    };
  } catch {
    return null;
  }
}

export type DraftSource = "remix" | "draft" | "carried" | "fresh";

/**
 * Where the form starts: a drink being remixed, then an unfinished draft, then
 * the last order when "shake another" asked for it, then the usual answers with
 * the bottles from the home shelf. A mood in the address always wins.
 */
export function startingOrder(from: {
  remix: Remix | null;
  draft: string | null;
  last: LastOrder | null;
  mood: Mood | null;
  pantry: readonly StockableSpirit[];
}): { order: typeof USUAL; source: DraftSource } {
  const { remix, last, mood, pantry } = from;
  if (remix) {
    const { strength, spirits, skill, starter } = remix;
    return {
      source: "remix",
      order: { mood: mood ?? remix.mood, strength, spirits, skill, style: "creative", notes: starter.slice(0, MAX_NOTES_LENGTH) },
    };
  }
  const draft = parseDraft(from.draft);
  if (draft) return { source: "draft", order: { ...draft, mood: mood ?? draft.mood } };
  if (last) {
    const { mood: lastMood, strength, spirits, skill, style, notes } = last;
    return { source: "carried", order: { mood: mood ?? lastMood, strength, spirits, skill, style, notes } };
  }
  return { source: "fresh", order: { ...USUAL, mood: mood ?? USUAL.mood, spirits: [...pantry] } };
}

/** Adds a ready-made note, or takes it out again when it is already there. */
export function toggleNote(notes: string, note: string, separator: string): string {
  const parts = notes.split(/[、,，]\s*/).map((part) => part.trim()).filter(Boolean);
  const next = parts.includes(note) ? parts.filter((part) => part !== note).join(separator) : [notes.trim(), note].filter(Boolean).join(separator);
  return next.length <= MAX_NOTES_LENGTH ? next : notes;
}
