import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { LastOrder } from "@/lib/client";
import { MAX_NOTES_LENGTH } from "@/lib/domain/order";
import { parseDraft, startingOrder, toggleNote, USUAL, type Remix } from "@/lib/order-draft";

const last: LastOrder = { mood: "blue", strength: "strong", spirits: ["rum"], skill: "advanced", style: "creative", notes: "smoky" };
const remix: Remix = { slug: "gin-tonic", name: "Gin & Tonic", mood: "unwind", strength: "light", spirits: ["gin"], skill: "beginner", starter: "Like Gin & Tonic" };
const from = (change: Partial<Parameters<typeof startingOrder>[0]>) =>
  startingOrder({ remix: null, draft: null, last: null, mood: null, pantry: [], ...change });

describe("a saved draft", () => {
  it("comes back whole", () => {
    const saved = { ...USUAL, mood: "spark", notes: "less sweet" };
    assert.deepEqual(parseDraft(JSON.stringify(saved)), saved);
  });

  it("keeps the answers that still fit and replaces the ones that do not", () => {
    const draft = parseDraft(JSON.stringify({ mood: "reflect", strength: "lethal", spirits: "gin", notes: 7 }));
    assert.deepEqual(draft, { ...USUAL, mood: "reflect" });
  });

  it("is still read when the old step-by-step form saved it", () => {
    assert.equal(parseDraft(JSON.stringify({ step: 2, draft: { mood: "romantic" } }))?.mood, "romantic");
  });

  it("is ignored when it is not a draft", () => {
    for (const raw of [null, "", "not json", "[]", "3", "null"]) assert.equal(parseDraft(raw), null);
  });
});

describe("where the order starts", () => {
  it("has every answer picked, with the bottles from the shelf", () => {
    assert.deepEqual(from({ pantry: ["gin", "rum"] }), { source: "fresh", order: { ...USUAL, spirits: ["gin", "rum"] } });
  });

  it("carries the last order over when another drink is asked for", () => {
    assert.deepEqual(from({ last, pantry: ["gin"] }), { source: "carried", order: last });
  });

  it("puts an unfinished draft before the last order, and a remix before both", () => {
    const draft = JSON.stringify({ ...USUAL, notes: "unfinished" });
    assert.equal(from({ draft, last }).order.notes, "unfinished");
    const remixed = from({ draft, last, remix });
    assert.equal(remixed.source, "remix");
    assert.equal(remixed.order.notes, remix.starter);
    assert.equal(remixed.order.style, "creative");
  });

  it("lets the mood in the address win", () => {
    for (const start of [from({ mood: "spark" }), from({ mood: "spark", last }), from({ mood: "spark", remix }), from({ mood: "spark", draft: JSON.stringify(USUAL) })]) {
      assert.equal(start.order.mood, "spark");
    }
  });
});

describe("ready-made notes", () => {
  it("go in and come out again without touching what was typed", () => {
    const added = toggleNote("no nuts", "Smoky", ", ");
    assert.equal(added, "no nuts, Smoky");
    assert.equal(toggleNote(added, "Smoky", ", "), "no nuts");
  });

  it("never push the note over its limit", () => {
    const full = "x".repeat(MAX_NOTES_LENGTH - 2);
    assert.equal(toggleNote(full, "Smoky", ", "), full);
  });
});
