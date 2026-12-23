import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { MOODS } from "@/lib/domain/vocabulary";
import { DARK, PAPER, ROOMS } from "@/lib/moods";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const declared = (name: string) => new RegExp(`--${name}:\\s*(#[0-9a-f]{6});`).exec(css)?.[1];

const channels = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255);
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe("the mood rooms", () => {
  it("are the same in the stylesheet and on the share card", () => {
    assert.equal(declared("paper"), PAPER);
    assert.equal(declared("dark"), DARK);
    for (const mood of MOODS) {
      assert.equal(declared(mood), ROOMS[mood].field, `${mood} drifted between lib/moods.ts and globals.css`);
      assert.equal(declared(`${mood}-ink`), ROOMS[mood].ink, `${mood} ink drifted between lib/moods.ts and globals.css`);
    }
  });

  it("keep their ink readable on their colour, and paper readable on their ink", () => {
    for (const mood of MOODS) {
      // 7:1 rather than AA's 4.5: notes and rules are mixed from the same pair and need the room.
      assert.ok(contrast(ROOMS[mood].field, ROOMS[mood].ink) >= 7, `${mood} text is too faint on its field`);
      assert.ok(contrast(ROOMS[mood].ink, declared("paper")!) >= 7, `${mood} button label is too faint`);
    }
  });
});
