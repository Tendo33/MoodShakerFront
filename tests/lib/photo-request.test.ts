import assert from "node:assert/strict";
import { afterEach, beforeEach, it, mock } from "node:test";
import { ensureDrinkImageRequest, type ImageAsk } from "@/lib/client";

const originalFetch = globalThis.fetch;
beforeEach(() => mock.timers.enable({ apis: ["setTimeout", "Date"] }));
afterEach(() => {
  mock.timers.reset();
  globalThis.fetch = originalFetch;
});

const OLD = "https://img.example.test/old-full.webp";
const NEW = "https://img.example.test/new-full.webp";
const drink = (id: string, imageUrl: string | null, photoPending?: true) => Response.json({ ok: true, data: { id, imageUrl, photoPending } });
const refused = (status: number, code: string) => Response.json({ ok: false, error: { code } }, { status });
/** What a reverse proxy says while the app behind it restarts. */
const gateway = () => new Response("<html>Bad Gateway</html>", { status: 502 });
const lost = () => { throw new TypeError("fetch failed"); };

let serial = 0;
/** Plays the answers in order, the last one for ever, with the waiting skipped. */
async function ask(kind: ImageAsk, had: string | null, script: ((id: string) => Response)[]) {
  const id = `photo-request-${(serial += 1)}`;
  const asked: Record<string, unknown>[] = [];
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    asked.push(JSON.parse(String(init.body)));
    return script[Math.min(asked.length, script.length) - 1](id);
  }) as unknown as typeof fetch;
  const started = Date.now();
  let result: Awaited<ReturnType<typeof ensureDrinkImageRequest>> | undefined;
  void ensureDrinkImageRequest(id, "token", kind, had).then((value) => (result = value));
  for (let i = 0; i < 2_000 && !result; i += 1) {
    for (let turn = 0; turn < 10; turn += 1) await new Promise((resolve) => setImmediate(resolve));
    if (!result) mock.timers.tick(500);
  }
  assert.ok(result, "it never settled");
  return { result, asked, seconds: (Date.now() - started) / 1000 };
}

it("a photograph under way is waited for through a restart, a database that is away and a full rate limit", async () => {
  const { result, asked } = await ask("first", null, [
    gateway,
    gateway,
    lost,
    (id) => drink(id, null, true),
    () => refused(500, "INTERNAL"),
    () => refused(429, "RATE_LIMITED"),
    (id) => drink(id, NEW),
  ]);
  assert.equal(result.ok && result.data.imageUrl, NEW);
  assert.ok(asked.slice(1).every((body) => body.watch === true), "nothing but the first request may start a picture");
});

it("a photograph that failed is not waited for", async () => {
  for (const answer of [() => refused(502, "IMAGE_FAILED"), () => refused(404, "NOT_FOUND"), () => refused(503, "SERVICE_UNAVAILABLE")]) {
    const { result, asked } = await ask("first", null, [(id) => drink(id, null, true), answer]);
    assert.equal(result.ok, false);
    assert.equal(asked.length, 2);
  }
  const denied = await ask("retake", OLD, [() => refused(429, "RATE_LIMITED")]);
  assert.equal(denied.result.ok, false);
  assert.equal(denied.asked.length, 1);
});

it("a retake whose request was lost says so", async () => {
  const { result, asked } = await ask("retake", OLD, [lost, (id) => drink(id, OLD)]);
  assert.equal(result.ok, false);
  assert.equal(asked.length, 2);
});

it("a retake whose answer was lost shows its picture", async () => {
  const { result } = await ask("retake", OLD, [lost, (id) => drink(id, NEW)]);
  assert.equal(result.ok && result.data.imageUrl, NEW);
});

it("stops waiting for a server that stays away", async () => {
  const { result, seconds } = await ask("first", null, [gateway]);
  assert.equal(result.ok, false);
  assert.ok(seconds >= 110 && seconds <= 140, `${seconds} s`);
});
