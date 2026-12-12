import type { Dictionary } from "@/lib/dictionaries";
import type { Order } from "@/lib/domain/order";
import { STOCKABLE_SPIRITS, type Mood, type StockableSpirit } from "@/lib/domain/vocabulary";

const VALID_SPIRITS = new Set<string>(STOCKABLE_SPIRITS);

export type Labels = Pick<Dictionary, "questions" | "options" | "vocab" | "home" | "bar">;
export type Draft = Partial<Omit<Order, "locale" | "spirits" | "notes">> & {
  spirits: StockableSpirit[];
  notes: string;
};
export type MoodImages = Partial<Record<Mood, string[]>>;
export type Direction = "forward" | "back";

export interface SavedDraft {
  step: number;
  draft: Draft;
}

export interface BriefRow {
  step: number;
  term: string;
  value: string | null;
}

export interface Printed {
  name: string;
  lines: string[];
}

export const DRAFT_KEY = "moodshaker:draft";
export const STEPS = ["mood", "strength", "bar", "style"] as const;
export const EMPTY_DRAFT: Draft = { spirits: [], notes: "" };

export function readDraft(): string | null {
  try {
    return sessionStorage.getItem(DRAFT_KEY);
  } catch {
    return null;
  }
}

export function parseDraft(raw: string | null): SavedDraft | null {
  try {
    const saved = JSON.parse(raw ?? "null");
    if (!saved?.draft || typeof saved.draft !== "object") return null;
    const rawStep = Number(saved.step);
    const step = Number.isFinite(rawStep)
      ? Math.min(Math.max(Math.trunc(rawStep), 0), STEPS.length - 1)
      : 0;
    return {
      draft: {
        ...EMPTY_DRAFT,
        ...saved.draft,
        spirits: Array.isArray(saved.draft.spirits)
          ? saved.draft.spirits.filter((s: unknown): s is StockableSpirit => typeof s === "string" && VALID_SPIRITS.has(s))
          : [],
        notes: typeof saved.draft.notes === "string" ? saved.draft.notes : "",
      },
      step,
    };
  } catch {
    return null;
  }
}

export function formatShakingClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}
