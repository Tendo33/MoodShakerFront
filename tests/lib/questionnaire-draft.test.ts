import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EMPTY_DRAFT, STEPS, formatShakingClock, parseDraft } from "@/components/questionnaire/draft";

describe("questionnaire draft helpers", () => {
  it("parses valid saved drafts and clamps step bounds", () => {
    const ok = parseDraft(JSON.stringify({ step: 2, draft: { mood: "unwind", spirits: ["gin", "not-a-spirit", 42], notes: "dry" } }));
    assert.deepEqual(ok, {
      step: 2,
      draft: { mood: "unwind", spirits: ["gin"], notes: "dry" },
    });

    const clampedHigh = parseDraft(JSON.stringify({ step: 99, draft: { mood: "reflect" } }));
    assert.equal(clampedHigh?.step, STEPS.length - 1);
    assert.deepEqual(clampedHigh?.draft.spirits, []);
    assert.equal(clampedHigh?.draft.notes, "");

    const clampedLow = parseDraft(JSON.stringify({ step: -5, draft: {} }));
    assert.equal(clampedLow?.step, 0);
    assert.deepEqual(clampedLow?.draft, EMPTY_DRAFT);
  });

  it("rejects malformed or missing draft payloads gracefully", () => {
    assert.equal(parseDraft(null), null);
    assert.equal(parseDraft("not json"), null);
    assert.equal(parseDraft(JSON.stringify({ step: 1 })), null);
    assert.equal(parseDraft(JSON.stringify({ step: 1, draft: "bad" })), null);
  });

  it("formats shaking clock readouts safely", () => {
    assert.equal(formatShakingClock(0), "0:00");
    assert.equal(formatShakingClock(8), "0:08");
    assert.equal(formatShakingClock(65), "1:05");
    assert.equal(formatShakingClock(-4), "0:00");
  });
});
