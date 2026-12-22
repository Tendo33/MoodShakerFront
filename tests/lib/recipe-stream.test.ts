import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { generateRecipe, RecipeValidationError } from "@/lib/ai/generate";
import { createJsonReader, type JsonPath } from "@/lib/ai/json-stream";
import { chat, ProviderError, type ChatFn } from "@/lib/ai/provider";
import type { Order } from "@/lib/domain/order";
import { applyPartial, EMPTY_PARTIAL, type RecipePartial } from "@/lib/domain/partial";
import { sampleDraft } from "../fixtures/recipe";

const order: Order = {
  locale: "cn",
  mood: "unwind",
  strength: "light",
  spirits: ["gin"],
  skill: "beginner",
  style: "classic",
  notes: "",
};

/** Two languages, the guest's first, as the prompt asks for them. */
const reply = (draft: object = sampleDraft) => JSON.stringify(draft);

/** Plays each reply back in pieces of `size` characters. */
function streaming(replies: string[], size = 7): ChatFn {
  return async ({ onDelta }) => {
    const text = replies.shift();
    if (text === undefined) throw new Error("unexpected extra call");
    for (let at = 0; at < text.length; at += size) onDelta?.(text.slice(at, at + size));
    return text;
  };
}

async function partialsOf(replies: string[], from: Order = order, size?: number) {
  const partials: RecipePartial[] = [];
  const outcome = await generateRecipe(from, streaming(replies, size), null, {
    onPartial: (partial) => partials.push(partial),
  }).catch((error: unknown) => error);
  return { partials, outcome };
}

const labels = (partials: RecipePartial[]) =>
  partials.map((partial) => ("index" in partial ? `${partial.field}:${partial.index}` : partial.field));

describe("createJsonReader", () => {
  const read = (text: string, size: number) => {
    const seen: [JsonPath, unknown][] = [];
    const feed = createJsonReader((path, value) => seen.push([path, structuredClone(value)]));
    for (let at = 0; at < text.length; at += size) feed(text.slice(at, at + size));
    return seen;
  };
  const value = { a: 'say "hi" \\ {[,:\n', b: [1, { c: null }, [true]], 酒: "青柠", d: -1.5e2, e: {}, f: [] };

  it("reports the same values however the text is cut", () => {
    const whole = read(JSON.stringify(value), 10_000);
    assert.deepEqual(whole.find(([path]) => path.join(".") === "b.1.c"), [["b", 1, "c"], null]);
    assert.deepEqual(
      whole.filter(([path]) => path.length === 1).map(([path, item]) => [path[0], item]),
      Object.entries(value),
    );
    for (const size of [1, 2, 3, 5]) {
      assert.deepEqual(read(JSON.stringify(value), size), whole);
      assert.deepEqual(read(JSON.stringify(value, null, 2), size), whole);
    }
  });

  it("reads escapes split across chunks", () => {
    assert.deepEqual(read('{"a":"\\u9752\\u67e0\\n"}', 1), [[["a"], "青柠\n"]]);
  });

  it("starts at the object and stops after it, inside a code fence", () => {
    assert.deepEqual(read('```json\n{"a":1}\n``` {"b":2}', 4), [[["a"], 1]]);
  });

  it("goes quiet on malformed text and reports only what had closed", () => {
    assert.deepEqual(read('{"a":1,"b":oops,"c":2}', 3), [[["a"], 1]]);
    assert.deepEqual(read('{"a":1,"b":"never clo', 3), [[["a"], 1]]);
  });
});

describe("partials", () => {
  it("arrive in reading order, in the guest's language only", async () => {
    const { partials, outcome } = await partialsOf([reply()]);
    assert.deepEqual(labels(partials), [
      "name",
      "description",
      "servingGlass",
      "ingredient:0",
      "ingredient:1",
      "step:0",
      "step:1",
      "written",
    ]);
    assert.deepEqual(partials.find((partial) => partial.field === "ingredient"), {
      field: "ingredient",
      index: 0,
      value: { name: "金酒", amount: "30", unit: "ml", substitute: null },
    });
    assert.ok(!(outcome instanceof Error));
    assert.doesNotMatch(JSON.stringify(partials), /Gin/);
  });

  it("show what the stored recipe will say, ice and stray measures tidied", async () => {
    const draft = {
      ...sampleDraft,
      cn: {
        ...sampleDraft.cn,
        ingredients: [
          { name: "大冰块", amount: 1, unit: "块", substitute: null },
          { name: "金酒", amount: "30", unit: "ml", substitute: null },
          { name: "汤力水", amount: "to top", unit: "to top", substitute: null },
        ],
      },
      en: {
        ...sampleDraft.en,
        ingredients: [
          { name: "Large ice cube", amount: 1, unit: null, substitute: null },
          { name: "gin", amount: "30", unit: "ml", substitute: null },
          { name: "tonic water", amount: "to top", unit: null, substitute: null },
        ],
      },
    };
    for (const locale of ["cn", "en"] as const) {
      const { partials, outcome } = await partialsOf([reply(draft)], { ...order, locale });
      assert.ok(!(outcome instanceof Error), String(outcome));
      const shown = partials.reduce(applyPartial, EMPTY_PARTIAL).ingredients;
      const stored = (outcome as Awaited<ReturnType<typeof generateRecipe>>).ingredients.map((item) => ({
        name: item.name[locale],
        amount: item.amount[locale],
      }));
      assert.deepEqual(shown.map(({ name, amount }) => ({ name, amount })), stored);
    }
  });

  it("never carry a step that pours alcohol on a no-alcohol order", async () => {
    const zero = { ...order, strength: "none", spirits: [] } as Order;
    const slip = {
      ...sampleDraft,
      baseSpirit: "none",
      alcoholLevel: "none",
      cn: { ...sampleDraft.cn, name: "青柠汽水", ingredients: [{ name: "青柠汁", amount: 20, unit: "ml", substitute: null }, sampleDraft.cn.ingredients[1]] },
      en: { ...sampleDraft.en, name: "Lime Fizz", ingredients: [{ name: "Lime juice", amount: 20, unit: "ml", substitute: null }, sampleDraft.en.ingredients[1]] },
    };
    const { partials, outcome } = await partialsOf([reply(slip), reply(slip)], zero);
    assert.ok(outcome instanceof RecipeValidationError);
    assert.doesNotMatch(JSON.stringify(partials), /金酒/);
  });

  it("never carry an alcoholic ingredient, or anything after it, on a no-alcohol order", async () => {
    const zero = { ...order, strength: "none", spirits: [] } as Order;
    const mocktail = (cn: object[], en: object[]) => ({
      ...sampleDraft,
      baseSpirit: "none",
      alcoholLevel: "none",
      cn: {
        ...sampleDraft.cn,
        name: "青柠茶",
        description: "冰凉的茶，带一点青柠的酸。",
        ingredients: cn,
        steps: [{ description: "杯中加冰，倒入茶和青柠汁。", tips: null }, { description: "搅拌 10 秒。", tips: null }],
      },
      en: {
        ...sampleDraft.en,
        name: "Lime Tea",
        ingredients: en,
        steps: [{ description: "Pour the tea and lime over ice.", tips: null }, { description: "Stir for 10 seconds.", tips: null }],
      },
    });
    const line = (name: string, substitute: string | null = null) => ({ name, amount: 20, unit: "ml", substitute });
    const clean = mocktail([line("冷泡茶"), line("青柠汁")], [line("Iced tea"), line("Lime juice")]);
    const leaks: [string, object][] = [
      ["ingredient", mocktail([line("青柠汁"), line("朗姆酒"), line("冷泡茶")], [line("Lime juice"), line("Rum"), line("Iced tea")])],
      ["substitute", mocktail([line("青柠汁"), line("橙汁", "君度"), line("冷泡茶")], [line("Lime juice"), line("Orange juice", "Cointreau"), line("Iced tea")])],
    ];
    for (const [where, leaky] of leaks) {
      const { partials, outcome } = await partialsOf([reply(leaky), reply(clean)], zero);
      const reset = labels(partials).indexOf("reset");
      assert.deepEqual(partials.slice(0, reset).filter((partial) => partial.field === "ingredient").length, 1, where);
      assert.doesNotMatch(JSON.stringify(partials), /朗姆|君度|Rum|Cointreau/);
      assert.ok(!(outcome instanceof Error));
      assert.deepEqual(partials.reduce(applyPartial, EMPTY_PARTIAL).ingredients.map((item) => item.name), ["冷泡茶", "青柠汁"]);
    }

    // A drink coded as alcoholic is not shown at all: its name alone would be wrong.
    const { partials } = await partialsOf([reply(), reply(clean)], zero);
    assert.equal(labels(partials)[0], "name");
    assert.ok(!labels(partials).includes("reset"), "nothing was shown, so there is nothing to take back");
    assert.doesNotMatch(JSON.stringify(partials), /金酒|黄昏/);
  });

  it("hold back a drink built on a bottle the guest does not have", async () => {
    const { partials } = await partialsOf([reply(), reply()], { ...order, spirits: ["rum"] });
    assert.deepEqual(partials, []);
  });

  it("are taken back explicitly when a draft is repaired, then written again", async () => {
    // Valid until the very end: the English version is one step short.
    const broken = { ...sampleDraft, en: { ...sampleDraft.en, steps: sampleDraft.en.steps.slice(0, 1) } };
    const fixed = { ...sampleDraft, cn: { ...sampleDraft.cn, name: "晚风金汤力" } };
    const { partials, outcome } = await partialsOf([reply(broken), reply(fixed)]);
    const reset = labels(partials).indexOf("reset");
    assert.ok(reset > 0);
    assert.equal(labels(partials)[reset + 1], "name");
    const final = partials.reduce(applyPartial, EMPTY_PARTIAL);
    assert.equal(final.name, "晚风金汤力");
    assert.equal(final.rewritten, true);
    assert.ok(!(outcome instanceof Error));
  });

  it("do not turn an invalid recipe into a drink", async () => {
    const cut = reply().slice(0, 400);
    const { outcome } = await partialsOf([cut, cut]);
    assert.ok(outcome instanceof RecipeValidationError);
  });
});

describe("streamed chat", () => {
  const realFetch = globalThis.fetch;
  const saved = { ...process.env };
  afterEach(() => {
    globalThis.fetch = realFetch;
    process.env = { ...saved };
  });

  function answer(chunks: (string | Uint8Array)[], contentType = "text/event-stream") {
    process.env.OPENAI_BASE_URL = "https://model.test/v1";
    process.env.OPENAI_API_KEY = "test";
    process.env.OPENAI_MODEL = "test";
    const bodies: Record<string, unknown>[] = [];
    globalThis.fetch = (async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          for (const chunk of chunks) controller.enqueue(typeof chunk === "string" ? new TextEncoder().encode(chunk) : chunk);
          controller.close();
        },
      });
      return new Response(body, { status: 200, headers: { "content-type": contentType } });
    }) as typeof fetch;
    return bodies;
  }
  const frame = (content: string, finish: string | null = null) =>
    `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: finish }] })}\n\n`;
  const messages = [{ role: "user" as const, content: "hi" }];

  it("puts text back together when a frame, or a character, is split between chunks", async () => {
    const bytes = new TextEncoder().encode(`${frame("金汤")}: ping\n\n${frame("力", "stop")}data: [DONE]\n\n`);
    const bodies = answer(Array.from(bytes, (byte) => Uint8Array.of(byte)));
    const deltas: string[] = [];
    assert.equal(await chat({ messages, onDelta: (text) => deltas.push(text) }), "金汤力");
    assert.deepEqual(deltas, ["金汤", "力"]);
    assert.equal(bodies[0].stream, true);
  });

  it("does not ask for a stream nobody reads", async () => {
    const bodies = answer([JSON.stringify({ choices: [{ message: { content: "{}" } }] })], "application/json");
    assert.equal(await chat({ messages }), "{}");
    assert.equal("stream" in bodies[0], false);
  });

  it("accepts a gateway that ignores `stream`", async () => {
    answer([JSON.stringify({ choices: [{ message: { content: "{}" } }] })], "application/json");
    const deltas: string[] = [];
    assert.equal(await chat({ messages, onDelta: (text) => deltas.push(text) }), "{}");
    assert.deepEqual(deltas, ["{}"]);
  });

  it("fails as a provider error when the stream reports one or is cut off", async () => {
    answer([frame("{"), `data: ${JSON.stringify({ error: { message: "overloaded" } })}\n\n`]);
    await assert.rejects(chat({ messages, onDelta: () => undefined }), ProviderError);
    answer([frame("{")]);
    await assert.rejects(chat({ messages, onDelta: () => undefined }), ProviderError);
  });
});
