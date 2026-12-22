import { cn } from "@/lib/dictionaries/cn";
import { en } from "@/lib/dictionaries/en";
import type { Locale } from "@/lib/i18n";

/** Every string the interface shows. A key missing from either language fails the type check. */
export type Dictionary = typeof cn;

const dictionaries: Record<Locale, Dictionary> = { cn, en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

/** Replaces `{name}` placeholders. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
