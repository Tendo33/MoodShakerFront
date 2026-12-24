import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { cn } from "@/lib/dictionaries/cn";
import { headlineGlyphs } from "@/lib/headline-glyphs";

it("has every character of the site's own headings in the font they are painted with first", () => {
  const inFont = new Set(readFileSync("app/fonts/headline-sc.txt", "utf8"));
  const missing = [...headlineGlyphs(cn)].filter((letter) => !inFont.has(letter));
  assert.deepEqual(missing, [], "run pnpm font:headlines");
});
