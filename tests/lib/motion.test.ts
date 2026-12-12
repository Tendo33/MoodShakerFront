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

test("the two CSS states added for leaving and waiting run on the clock", () => {
  // The withdraw dialog is the one entrance CSS owns, and the pending hint is
  // the one looping pulse CSS owns; both must name a token, not a one-off time.
  assert.match(css, /dialog \{[^}]*var\(--dur-exit\)/, "the dialog should leave on --dur-exit");
  assert.match(css, /dialog\[open\] \{[^}]*var\(--dur-feedback\)/, "the dialog should arrive on --dur-feedback");
  assert.match(
    css,
    /\.link-hint\[data-pending\] \{[^}]*var\(--dur-ambient\)/,
    "the pending hint should pulse on --dur-ambient",
  );
});

test("neither CSS state moves when motion is reduced", () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*dialog,/, "the dialog must not animate");
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\) \{\s*dialog,[\s\S]*?\.link-hint\[data-pending\]/,
    "the pending hint must not pulse",
  );
});

test("every drawn check uses the feedback clock", () => {
  // One tick, one clock: the wait screen, the answer photographs and the
  // ingredient list draw the same path at the same speed, never on `turn` and
  // never on a duration invented at the call site.
  for (const file of [
    "questionnaire/Controls.tsx",
    "questionnaire/ShakingStage.tsx",
    "IngredientChecklist.tsx",
    "DrinkClient.tsx",
  ]) {
    const source = readFileSync(new URL(`../../components/${file}`, import.meta.url), "utf8");
    const lines = source.split("\n").filter((line) => line.includes("stroke-dashoffset") || line.includes("pathLength"));
    assert.ok(lines.length > 0, `${file} should still draw a check`);
    for (const line of lines) {
      assert.ok(!line.includes("--dur-turn"), `${file} draws a check on the turn clock: ${line.trim()}`);
      assert.ok(!/duration:\s*0\.2\b/.test(line), `${file} draws a check on a one-off duration: ${line.trim()}`);
    }
  }
});
