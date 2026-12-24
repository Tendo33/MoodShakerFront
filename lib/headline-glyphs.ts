import type { Dictionary } from "@/lib/dictionaries";

/**
 * The Chinese characters the site's own headings are set in, a few dozen.
 * `pnpm font:headlines` puts just these in `app/fonts/headline-sc.woff2`, so
 * a heading has its face on the first paint. Drink names can hold any character and
 * wait for the whole font (components/ChineseFonts.tsx).
 */
export function headlineGlyphs(dict: Dictionary): string {
  const found = new Set<string>();
  const visit = (value: unknown, key: string) => {
    if (typeof value === "string") {
      if (/title$|^word$|^(ingredients|method|tools|diary|similar)$/i.test(key)) {
        for (const letter of value) if (/[\p{Script=Han}，。？！、：；「」（）]/u.test(letter)) found.add(letter);
      }
    } else if (value && typeof value === "object") {
      for (const [name, child] of Object.entries(value)) visit(child, name);
    }
  };
  visit(dict, "");
  return [...found].sort().join("");
}
