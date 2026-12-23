import assert from "node:assert/strict";
import test from "node:test";
import { phrases } from "../../lib/phrases";
import { readVisit, writeVisit } from "../../lib/visit-state";

test("a visit crosses the language switch whole, its ticks included", () => {
  const visit: [string, unknown][] = [["a:servings", 4], ["a:ready", new Set([0, 2])], ["a:clocks", { 1: { left: 30, endAt: 99 } }]];
  assert.deepEqual(readVisit(writeVisit(visit)), visit);
});

test("large Chinese turns between words, never before a mark or after a figure", () => {
  const text = "用搅拌滤冰器搅拌约30秒，再倒入杯中（约两大勺）。";
  const pieces = phrases(text);
  assert.equal(pieces.join(""), text);
  assert.ok(pieces.some((piece) => piece.includes("滤冰器")));
  assert.ok(pieces.some((piece) => piece.includes("30秒，")));
  for (const piece of pieces) assert.doesNotMatch(piece, /^[，。、）]|[（]$/);
  assert.deepEqual(phrases("Stir for 30 seconds."), ["Stir for 30 seconds."]);
});
