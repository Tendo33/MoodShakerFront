import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RecipeValidationError } from "@/lib/ai/generate";
import { ProviderError } from "@/lib/ai/provider";
import type { DrinkRow } from "@/lib/db/schema";
import type { Order } from "@/lib/domain/order";
import { startPour, type PourDeps, type PourEvent } from "@/lib/pour-job";
import { sampleRecipe } from "../fixtures/recipe";

const order: Order = {
  locale: "cn",
  mood: "unwind",
  strength: "light",
  spirits: ["gin"],
  skill: "beginner",
  style: "creative",
  notes: "",
};

const input = { id: "pour1", order, remix: null, requestId: "req1", clientIp: "203.0.113.7" };

function rowFor(id: string): DrinkRow {
  return {
    id,
    editTokenHash: "hash",
    order,
    recipe: sampleRecipe,
    baseSpirit: sampleRecipe.baseSpirit,
    mood: order.mood,
    alcoholLevel: sampleRecipe.alcoholLevel,
    flavorProfiles: sampleRecipe.flavorProfiles,
    imageUrl: null,
    thumbnailUrl: null,
    slug: null,
    publishedAt: null,
    createdAt: new Date(),
  };
}

function fakeDeps(overrides: Partial<PourDeps> = {}) {
  const calls = { fail: [] as string[], photograph: 0, complete: 0, beat: 0 };
  const deps: PourDeps = {
    async generate(_order, _remix, hooks) {
      hooks.onStage?.("drafting", 1);
      hooks.onPartial?.({ field: "name", value: "黄昏金汤力" });
      hooks.onStage?.("validating", 1);
      return sampleRecipe;
    },
    async complete(id) {
      calls.complete += 1;
      return rowFor(id);
    },
    async fail(_id, code) {
      calls.fail.push(code);
    },
    async photograph() {
      calls.photograph += 1;
    },
    async beat() {
      calls.beat += 1;
    },
    deadlineMs: 60_000,
    heartbeatMs: 60_000,
    ...overrides,
  };
  return { deps, calls };
}

describe("startPour", () => {
  it("reports every stage, stores the drink and starts its photograph", async () => {
    const { deps, calls } = fakeDeps();
    const events: PourEvent[] = [];
    const run = startPour(input, (event) => events.push(event), deps);
    const outcome = await run.done;
    await run.settled;

    assert.equal(outcome.ok, true);
    assert.deepEqual(
      events.map((event) => (event.type === "stage" ? event.stage : event.type)),
      ["drafting", "partial", "validating", "saving", "complete"],
    );
    assert.equal(calls.complete, 1);
    assert.equal(calls.photograph, 1);
    assert.deepEqual(calls.fail, []);
  });

  it("charges the first photograph to the visitor who poured", async () => {
    const seen: string[] = [];
    const { deps } = fakeDeps({
      photograph: async (_row, clientIp) => {
        seen.push(clientIp);
      },
    });
    const run = startPour(input, undefined, deps);
    await run.done;
    await run.settled;
    assert.deepEqual(seen, [input.clientIp]);
  });

  it("keeps going when the listener throws, as a closed stream does", async () => {
    const { deps, calls } = fakeDeps();
    const run = startPour(
      input,
      () => {
        throw new Error("stream closed");
      },
      deps,
    );
    const outcome = await run.done;
    assert.equal(outcome.ok, true);
    assert.equal(calls.complete, 1);
  });

  it("does not fail the pour when the first photograph fails", async () => {
    const { deps } = fakeDeps({ photograph: async () => Promise.reject(new Error("image down")) });
    const run = startPour(input, undefined, deps);
    assert.equal((await run.done).ok, true);
    await run.settled;
  });

  for (const [error, code] of [
    [new ProviderError("down", 503), "PROVIDER_FAILED"],
    [new RecipeValidationError("- (root): bad"), "RECIPE_INVALID"],
    [new Error("boom"), "INTERNAL"],
  ] as const) {
    it(`marks the pour failed with ${code}`, async () => {
      const { deps, calls } = fakeDeps({ generate: async () => Promise.reject(error) });
      const events: PourEvent[] = [];
      const outcome = await startPour(input, (event) => events.push(event), deps).done;
      assert.deepEqual(outcome, { ok: false, code });
      assert.deepEqual(calls.fail, [code]);
      assert.equal(calls.photograph, 0);
      assert.deepEqual(events.at(-1), { type: "error", code });
    });
  }

  it("stores nothing and photographs nothing when the pour was deleted meanwhile", async () => {
    const { deps, calls } = fakeDeps({ complete: async () => null });
    const outcome = await startPour(input, undefined, deps).done;
    assert.deepEqual(outcome, { ok: false, code: "INTERNAL" });
    assert.equal(calls.photograph, 0);
  });

  /** A generate that only ends when its signal aborts, like a model call that hangs. */
  const hanging: PourDeps["generate"] = (_order, _remix, { signal }) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });

  it("aborts the model call at its deadline and marks the pour failed", async () => {
    const { deps, calls } = fakeDeps({ generate: hanging, deadlineMs: 20 });
    const events: PourEvent[] = [];
    const outcome = await startPour(input, (event) => events.push(event), deps).done;
    assert.deepEqual(outcome, { ok: false, code: "PROVIDER_FAILED" });
    assert.deepEqual(calls.fail, ["PROVIDER_FAILED"]);
    assert.equal(calls.complete, 0);
    assert.deepEqual(events.at(-1), { type: "error", code: "PROVIDER_FAILED" });
  });

  it("stops quietly when cancelled: nothing stored, nothing marked, nothing reported", async () => {
    const { deps, calls } = fakeDeps({ generate: hanging });
    const events: PourEvent[] = [];
    const run = startPour(input, (event) => events.push(event), deps);
    run.cancel();
    assert.deepEqual(await run.done, { ok: false, code: "CANCELLED" });
    assert.equal(calls.complete, 0);
    assert.deepEqual(calls.fail, []);
    assert.equal(events.length, 0);
  });

  it("beats while it works and stops beating when done", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const { deps, calls } = fakeDeps({
      heartbeatMs: 5,
      generate: async () => {
        await gate;
        return sampleRecipe;
      },
    });
    const run = startPour(input, undefined, deps);
    await new Promise((resolve) => setTimeout(resolve, 30));
    release();
    await run.done;
    const beats = calls.beat;
    assert.ok(beats >= 2, `expected beats while working, got ${beats}`);
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(calls.beat, beats);
  });
});
