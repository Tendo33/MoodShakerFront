import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import sharp from "sharp";
import { generateImage, ProviderError } from "@/lib/ai/provider";
import { prepareImage, uploadImage } from "@/lib/storage";

const storeImage = async (id: string, url: string) => uploadImage(id, await prepareImage(url));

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
