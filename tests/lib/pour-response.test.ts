import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { ProviderError } from "@/lib/ai/provider";
import { streamPourDrink } from "@/lib/client";
import type { DrinkRow } from "@/lib/db/schema";
import type { Order } from "@/lib/domain/order";
import type { RecipePartial } from "@/lib/domain/partial";
import type { PourDeps } from "@/lib/pour-job";
import { answerPour, streamPour } from "@/lib/pour-response";
import { sampleRecipe } from "../fixtures/recipe";

const order: Order = { locale: "cn", mood: "unwind", strength: "light", spirits: [], skill: "beginner", style: "classic", notes: "" };
const job = { id: "pour1", order, remix: null, requestId: "req1", clientIp: "203.0.113.7" };
const EDIT_TOKEN = "the-only-key";

function setup(overrides: Partial<PourDeps> = {}) {
  const stored: string[] = [];
  const deps: PourDeps = {
    async generate(_order, _remix, hooks) {
      hooks.onStage?.("drafting", 1);
      hooks.onPartial?.({ field: "name", value: "黄昏金汤力" });
      hooks.onPartial?.({ field: "ingredient", index: 0, value: { name: "金酒", amount: "45", unit: "ml", substitute: null } });
      hooks.onStage?.("validating", 1);
      return sampleRecipe;
    },
    async complete(id) {
      stored.push(id);
      return {
        id, editTokenHash: "hash", order, recipe: sampleRecipe, baseSpirit: "gin", mood: "unwind", alcoholLevel: "low",
        flavorProfiles: [], imageUrl: null, thumbnailUrl: null, slug: null, publishedAt: null, createdAt: new Date(),
      } as DrinkRow;
    },
    fail: async () => undefined,
    photograph: async () => undefined,
    beat: async () => undefined,
    deadlineMs: 60_000,
    heartbeatMs: 60_000,
    ...overrides,
  };
  const client = new AbortController();
  let settled: Promise<void> = Promise.resolve();
  let claimed = false;
  const delivery = {
    requestId: "req1",
    editToken: EDIT_TOKEN,
    headers: {},
    signal: client.signal,
    cancelUnclaimed: async () => !claimed,
    defer: (run: Promise<void>) => void (settled = run),
    claimGraceMs: 5,
    deps,
  };
  return { delivery, client, stored, settled: () => settled, claim: () => void (claimed = true) };
}

describe("streamPour", () => {
  it("frames the pour in order and sends the key once before the recipe", async () => {
    const { delivery } = setup();
    const text = await streamPour(job, delivery).text();
    const events = [...text.matchAll(/^event: (.+)$/gm)].map((match) => match[1]);
    assert.deepEqual(events, ["accepted", "stage", "stage", "partial", "partial", "stage", "stage", "complete"]);
    const partials = text.split("\n\n").filter((frame) => frame.startsWith("event: partial"));
    assert.ok(partials.every((frame) => !frame.includes(EDIT_TOKEN)));
  });

  it("finishes a claimed pour after the connection drops, and cancels one nobody can open", async () => {
    for (const claimed of [true, false]) {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      const { delivery, stored, settled, claim } = setup({
        generate: async (_order, _remix, { signal }) => {
          await Promise.race([gate, new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)))]);
          return sampleRecipe;
        },
      });
      const body = streamPour(job, delivery).body!;
      if (claimed) claim();
      await body.cancel();
      await new Promise((resolve) => setTimeout(resolve, 30));
      release();
      await settled();
      assert.deepEqual(stored, claimed ? ["pour1"] : []);
    }
  });
});

describe("answerPour", () => {
  it("still answers a JSON client in one piece, without streaming the model call", async () => {
    let asked: unknown;
    const { delivery } = setup({
      generate: async (_order, _remix, hooks) => {
        asked = hooks.onPartial;
        return sampleRecipe;
      },
    });
    const response = await answerPour(job, delivery);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type")!, /application\/json/);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.data.editToken, EDIT_TOKEN);
    assert.equal(body.data.drink.id, "pour1");
    assert.equal(asked, undefined);
  });

  it("answers a model failure with 502", async () => {
    const { delivery } = setup({ generate: async () => Promise.reject(new ProviderError("down")) });
    const response = await answerPour(job, delivery);
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error.code, "PROVIDER_FAILED");
  });
});

describe("streamPourDrink", () => {
  const realFetch = globalThis.fetch;
  before(() => {
    Object.assign(globalThis, { window: globalThis });
  });
  after(() => {
    globalThis.fetch = realFetch;
    Reflect.deleteProperty(globalThis, "window");
  });

  /** The browser's reader against the server's own response. */
  function serve(response: Response) {
    const reads: unknown[] = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      if (url === "/api/drinks") return response;
      reads.push([url, JSON.parse(String(init.body))]);
      return Response.json({ ok: false, error: { code: "POUR_PENDING" } }, { status: 409 });
    }) as typeof fetch;
    return reads;
  }

  it("passes partials on and ends with the drink", async () => {
    const { delivery } = setup();
    const reads = serve(streamPour(job, delivery));
    const partials: RecipePartial[] = [];
    const result = await streamPourDrink(order, { onPartial: (partial) => partials.push(partial) });
    assert.deepEqual(partials.map((partial) => partial.field), ["name", "ingredient"]);
    assert.ok(result.ok && result.data.drink.id === "pour1" && result.data.editToken === EDIT_TOKEN);
    // The claim that keeps the pour alive if the connection drops: key in the body, never the address.
    assert.deepEqual(reads, [["/api/drinks/pour1", { editToken: EDIT_TOKEN }]]);
  });

  it("reports a model failure after partials as a failure", async () => {
    const { delivery } = setup({
      generate: async (_order, _remix, hooks) => {
        hooks.onPartial?.({ field: "name", value: "黄昏金汤力" });
        throw new ProviderError("cut off");
      },
    });
    serve(streamPour(job, delivery));
    const result = await streamPourDrink(order);
    assert.deepEqual([result.ok, !result.ok && result.code], [false, "PROVIDER_FAILED"]);
  });

  it("hands back the key when the stream drops, so the drink's page can wait for it", async () => {
    const frame = `event: accepted\ndata: ${JSON.stringify({ id: "pour1", editToken: EDIT_TOKEN })}\n\nevent: partial\ndata: {"field":"name","value":"黄昏"}\n\n`;
    serve(new Response(frame, { headers: { "content-type": "text/event-stream" } }));
    const result = await streamPourDrink(order);
    assert.ok(!result.ok);
    assert.equal(result.code, "NETWORK");
    assert.deepEqual(result.accepted, { id: "pour1", editToken: EDIT_TOKEN });
  });
});
