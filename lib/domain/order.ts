// Read in the browser too, on pages that need no other schema: the small build of zod is a quarter of the size.
import * as z from "zod/mini";
import {
  MOODS,
  SKILL_LEVELS,
  STOCKABLE_SPIRITS,
  STRENGTHS,
  STYLES,
} from "@/lib/domain/vocabulary";
import { LOCALES } from "@/lib/i18n";

export const MAX_NOTES_LENGTH = 300;

/** Postgres takes neither a zero byte nor half a character, and a pasted note can hold both. */
const storable = (value: string) => value.replaceAll("\0", "").toWellFormed();

/** What the questionnaire sends. Every field except `notes` is a closed code. */
export const orderSchema = z.object({
  locale: z.enum(LOCALES),
  mood: z.enum(MOODS),
  strength: z.enum(STRENGTHS),
  spirits: z.pipe(
    z._default(z.array(z.enum(STOCKABLE_SPIRITS)).check(z.maxLength(STOCKABLE_SPIRITS.length)), []),
    z.transform((items) => Array.from(new Set(items))),
  ),
  skill: z.enum(SKILL_LEVELS),
  style: z.enum(STYLES),
  notes: z._default(z.string().check(z.overwrite(storable), z.trim(), z.maxLength(MAX_NOTES_LENGTH)), ""),
  /** Optional slug of a published house drink this order is remixing. */
  remixFromSlug: z.optional(z.string().check(z.trim(), z.minLength(1), z.maxLength(120), z.regex(/^[a-z0-9-]+$/i))),
});

/** An order as this browser keeps it: the language is the page's own. */
export const savedOrderSchema = z.omit(orderSchema, { locale: true });

export type Order = z.infer<typeof orderSchema>;

/** Sparkling wine has no spirit-forward classic. Strong, with only that bottle, is a fallback. */
export function closestStrongGlass(order: Pick<Order, "strength" | "spirits"> | null | undefined): boolean {
  return order?.strength === "strong" && order.spirits.length > 0 && order.spirits.every((spirit) => spirit === "sparkling");
}

/** Access to a private drink. The token only ever travels in a POST body. */
export const accessSchema = z.object({
  editToken: z.string().check(z.trim(), z.minLength(1), z.maxLength(256)),
  /** Image route only: photograph the drink unless it already has a picture. */
  ifMissing: z.optional(z.boolean()),
  /** Image route only: wait for the photograph in progress and never start one. */
  watch: z.optional(z.boolean()),
});

export type Access = z.infer<typeof accessSchema>;
