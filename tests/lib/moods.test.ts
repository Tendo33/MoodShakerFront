import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { MOOD_COLORS, MOOD_OKLCH } from "@/lib/moods";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

/** The `--color-<mood>` value declared in the stylesheet's @theme block. */
function declared(mood: string): string | undefined {
  return new RegExp(`--color-${mood}:\\s*([^;]+);`).exec(css)?.[1].trim();
}

describe("the mood palette", () => {
  it("is mirrored by app/globals.css, so the CSS and the canvas card agree", () => {
    for (const [mood, hex] of Object.entries(MOOD_COLORS)) {
      assert.equal(declared(mood), hex, `${mood} drifted between lib/moods.ts and globals.css`);
    }
  });

  it("gives every mood a field and a readable oklch twin", () => {
    assert.equal(Object.keys(MOOD_COLORS).length, 6);
    for (const mood of Object.keys(MOOD_COLORS)) {
      assert.match(MOOD_COLORS[mood as keyof typeof MOOD_COLORS], /^#[0-9a-f]{6}$/);
      assert.match(MOOD_OKLCH[mood as keyof typeof MOOD_OKLCH], /^oklch\(0\.\d+ 0\.\d+ \d+\)$/);
    }
  });

  it("keeps the six on one lightness plane, which is what makes them one ink set", () => {
    const lightness = Object.values(MOOD_OKLCH).map((value) => Number(/oklch\((0\.\d+)/.exec(value)![1]));
    assert.ok(Math.max(...lightness) - Math.min(...lightness) < 0.08, `spread too wide: ${lightness.join(", ")}`);
    const chroma = Object.values(MOOD_OKLCH).map((value) => Number(/oklch\(0\.\d+ (0\.\d+)/.exec(value)![1]));
    assert.ok(Math.max(...chroma) <= 0.12, "a field is more saturated than a printable spot ink");
  });
});
