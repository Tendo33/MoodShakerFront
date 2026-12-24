import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import sharp from "sharp";
import { generateImage, ProviderError } from "@/lib/ai/provider";
import { Slots } from "@/lib/slots";
import { download, prepareImage, uploadImage } from "@/lib/storage";

const storeImage = async (id: string, url: string) => uploadImage(id, await prepareImage(await download(url)));

const ENV: Record<string, string> = {
  IMAGE_PROVIDER: "openai",
  IMAGE_API_URL: "https://images.example.test/v1/images/generations",
  IMAGE_API_KEY: "test-image-key",
  R2_ACCOUNT_ID: "test-account",
  R2_ACCESS_KEY_ID: "test-key",
  R2_SECRET_ACCESS_KEY: "test-secret",
  R2_BUCKET: "test-bucket",
  R2_PUBLIC_BASE_URL: "https://img.example.test",
};
const originalEnv = new Map(Object.keys(ENV).map((key) => [key, process.env[key]]));
const originalFetch = globalThis.fetch;

beforeEach(() => Object.assign(process.env, ENV));
afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const [key, value] of originalEnv) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

const json = (status: number, body: unknown, headers?: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

async function drinkDataUrl() {
  const picture = await sharp({ create: { width: 200, height: 200, channels: 3, background: "#ffffff" } })
    .composite([{ input: { create: { width: 60, height: 120, channels: 3, background: "#203040" } }, left: 70, top: 40 }])
    .png()
    .toBuffer();
  return `data:image/png;base64,${picture.toString("base64")}`;
}

describe("when the image provider limits how many run at once", () => {
  // First: the limit it is about is shared by the whole file.
  it("one refusal on a quiet site does not hold up the pictures that follow", { timeout: 10_000 }, async () => {
    let calls = 0;
    let now = 0;
    let peak = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      if (calls === 1) return json(429, { error: "busy" }, { "retry-after": "0" });
      peak = Math.max(peak, (now += 1));
      await new Promise((resolve) => setTimeout(resolve, 50));
      now -= 1;
      return json(200, { data: [{ url: "https://images.example.test/out.png" }] });
    }) as typeof fetch;
    await generateImage("a drink");
    await Promise.all(Array.from({ length: 12 }, () => generateImage("a drink")));
    assert.equal(peak, 12);
  });

  it("finishes every picture by asking for fewer at a time", { timeout: 60_000 }, async () => {
    let now = 0;
    globalThis.fetch = (async () => {
      now += 1;
      const allowed = now <= 4;
      if (allowed) await new Promise((resolve) => setTimeout(resolve, 30));
      now -= 1;
      return allowed
        ? json(200, { data: [{ url: "https://images.example.test/out.png" }] })
        : json(429, { error: "busy" }, { "retry-after": "0" });
    }) as typeof fetch;

    const results = await Promise.allSettled(Array.from({ length: 32 }, () => generateImage("a drink")));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 32);
  });

  it("settles on a provider that takes only one at a time, without asking it over and over", { timeout: 60_000 }, async () => {
    let now = 0;
    let refused = 0;
    globalThis.fetch = (async () => {
      if (now >= 1) {
        refused += 1;
        return json(429, { error: "busy" }, { "retry-after": "0" });
      }
      now += 1;
      await new Promise((resolve) => setTimeout(resolve, 600));
      now -= 1;
      return json(200, { data: [{ url: "https://images.example.test/out.png" }] });
    }) as typeof fetch;
    await Promise.all(Array.from({ length: 12 }, () => generateImage("a drink")));
    assert.ok(refused <= 24, `${refused} refusals for 12 pictures`);
  });

  it("gives up at once when the account has no quota left", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return json(429, { error: { code: "insufficient_quota" } }, { "retry-after": "0" });
    }) as typeof fetch;
    await assert.rejects(generateImage("a drink"), (error: unknown) => error instanceof ProviderError && error.status === 429);
    assert.equal(calls, 1);
  });
});

describe("when storage stops answering", () => {
  it("drops an upload that hangs and sends it again", { timeout: 30_000 }, async () => {
    let puts = 0;
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      puts += 1;
      if (puts > 1) return Promise.resolve(new Response(null, { status: 200 }));
      const signal = init?.signal ?? (input instanceof Request ? input.signal : null);
      return new Promise((_, reject) => signal?.addEventListener("abort", () => reject(signal.reason)));
    }) as typeof fetch;

    const stored = await storeImage("hang-test", await drinkDataUrl());
    assert.match(stored.imageUrl, /^https:\/\/img\.example\.test\/drinks\/hang-test\/.+-full\.webp$/);
    assert.equal(puts, 4);
  });

  it("does not repeat an upload that storage refuses", async () => {
    let puts = 0;
    globalThis.fetch = (async () => {
      puts += 1;
      return new Response(null, { status: 403 });
    }) as typeof fetch;
    await assert.rejects(storeImage("refused-test", await drinkDataUrl()), /upload failed: 403/);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(puts, 3, "one for each file");
  });
});

describe("Slots", () => {
  const busy = async (slots: Slots, count: number) => Promise.all(Array.from({ length: count }, () => slots.take()));
  /** How many get in without waiting. */
  const room = async (slots: Slots, tries: number) => {
    let inside = 0;
    for (let i = 0; i < tries; i += 1) void slots.take().then(() => (inside += 1));
    await new Promise((resolve) => setImmediate(resolve));
    return inside;
  };

  it("goes down when many are refused, and comes back when the refusals stop", async () => {
    mock.timers.enable({ apis: ["Date"] });
    try {
      const slots = new Slots(100);
      for (let round = 0; round < 8; round += 1) {
        const taken = await busy(slots, round === 0 ? 30 : 4);
        for (const slot of taken) slot.slower();
        for (const slot of taken) slot.release();
      }
      mock.timers.tick(60_000);
      const held = await room(slots, 100);
      assert.ok(held >= 40, `${held} at once a minute later`);
    } finally {
      mock.timers.reset();
    }
  });
});
