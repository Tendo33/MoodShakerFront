import { z } from "zod";
import {
  MOODS,
  SKILL_LEVELS,
  STOCKABLE_SPIRITS,
  STRENGTHS,
  STYLES,
} from "@/lib/domain/vocabulary";
import { LOCALES } from "@/lib/i18n";

export const MAX_NOTES_LENGTH = 300;

/** What the questionnaire sends. Every field except `notes` is a closed code. */
export const orderSchema = z.object({
  locale: z.enum(LOCALES),
  mood: z.enum(MOODS),
  strength: z.enum(STRENGTHS),
  spirits: z
    .array(z.enum(STOCKABLE_SPIRITS))
    .max(STOCKABLE_SPIRITS.length)
    .default([])
    .transform((items) => Array.from(new Set(items))),
  skill: z.enum(SKILL_LEVELS),
  style: z.enum(STYLES),
  notes: z.string().trim().max(MAX_NOTES_LENGTH).default(""),
  /** Optional slug of a published house drink this order is remixing. */
  remixFromSlug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/i)
    .optional(),
});

export type Order = z.infer<typeof orderSchema>;

/** Sparkling wine has no spirit-forward classic. Strong, with only that bottle, is a fallback. */
export function closestStrongGlass(order: Pick<Order, "strength" | "spirits"> | null | undefined): boolean {
  return order?.strength === "strong" && order.spirits.length > 0 && order.spirits.every((spirit) => spirit === "sparkling");
}

/** Access to a private drink. The token only ever travels in a POST body. */
export const accessSchema = z.object({
  editToken: z.string().trim().min(1).max(256),
  /** Image route only: photograph the drink unless it already has a picture. */
  ifMissing: z.boolean().optional(),
});

export type Access = z.infer<typeof accessSchema>;
