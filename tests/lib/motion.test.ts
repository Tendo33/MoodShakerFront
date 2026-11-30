import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DUR } from "../../lib/motion";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

/** Reads one `--dur-*` value out of the stylesheet, in milliseconds. */
function cssMs(name: string): number {
  const match = css.match(new RegExp(`--dur-${name}:\\s*(\\d+)ms`));
  assert.ok(match, `--dur-${name} is missing from app/globals.css`);
  return Number(match[1]);
}

test("the CSS clock and the motion clock are the same clock", () => {
  for (const [name, seconds] of Object.entries(DUR)) {
    assert.equal(
      cssMs(name),
      Math.round(seconds * 1000),
      `--dur-${name} in globals.css disagrees with DUR.${name} in lib/motion.ts`,
    );
  }
});

test("each duration belongs to one class of change", () => {
  // The shape of the language, not just its numbers: press is the shortest,
  // leaving is shorter than feedback, entrances sit in DESIGN.md's 500–620ms
  // band, and the plinth crossfade stays the longest move on the site.
  assert.equal(DUR.press, 0.1);
  assert.ok(DUR.exit < DUR.feedback);
  assert.ok(DUR.feedback < DUR.turn);
  assert.ok(DUR.turn < DUR.enter);
  assert.ok(DUR.enter >= 0.5 && DUR.enter <= 0.62);
  assert.equal(DUR.ambient, 1.6);
});
