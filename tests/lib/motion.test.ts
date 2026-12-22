import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DUR } from "../../lib/motion";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

test("the CSS clock and the motion clock are the same clock", () => {
  for (const [name, seconds] of Object.entries(DUR)) {
    const declared = new RegExp(`--dur-${name}:\\s*(\\d+)ms`).exec(css)?.[1];
    assert.equal(Number(declared), Math.round(seconds * 1000), `--dur-${name} in globals.css disagrees with DUR.${name}`);
  }
});

test("anything leaving is quicker than anything arriving", () => {
  assert.ok(DUR.press < DUR.exit && DUR.exit < DUR.feedback && DUR.feedback < DUR.print);
});

test("every animation class is declared only when motion is welcome", () => {
  const welcome = css.indexOf("@media (prefers-reduced-motion: no-preference)");
  const uses = [...css.matchAll(/^\s*\.[\w-]+ \{ animation:/gm)];
  assert.ok(uses.length >= 5);
  for (const use of uses) assert.ok(use.index > welcome, `${use[0].trim()} runs for guests who asked for less motion`);
});
