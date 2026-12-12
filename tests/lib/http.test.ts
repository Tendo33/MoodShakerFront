import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fail, getClientIp, isSameOrigin, ok, readJson } from "@/lib/http";
import { localeFromAcceptLanguage, localizePath } from "@/lib/i18n";
import { serializeJsonLd, toIsoDuration } from "@/lib/seo";

const request = (headers: Record<string, string>) => ({
  headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
});

describe("i18n", () => {
  it("picks the highest-quality supported language", () => {
    assert.equal(localeFromAcceptLanguage("en-US,en;q=0.9,zh-CN;q=0.8"), "en");
    assert.equal(localeFromAcceptLanguage("fr;q=1,zh-TW;q=0.5"), "cn");
    assert.equal(localeFromAcceptLanguage("fr"), null);
    assert.equal(localeFromAcceptLanguage(null), null);
  });

  it("swaps or adds the locale segment", () => {
    assert.equal(localizePath("/", "en"), "/en");
    assert.equal(localizePath("/cn", "en"), "/en");
    assert.equal(localizePath("/cn/gallery", "en"), "/en/gallery");
    assert.equal(localizePath("/cocktail/x", "cn"), "/cn/cocktail/x");
  });
});

describe("getClientIp", () => {
  it("believes cf-connecting-ip only when Cloudflare is trusted", () => {
    const headers = request({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2" });
    assert.equal(getClientIp(headers, 1, true), "1.1.1.1");
    assert.equal(getClientIp(headers, 1, false), "2.2.2.2");
  });

  it("reads x-forwarded-for from the right, ignoring a spoofed first hop", () => {
    const headers = request({ "x-forwarded-for": "6.6.6.6, 9.9.9.9, 10.0.0.1" });
    assert.equal(getClientIp(headers, 1, false), "10.0.0.1");
    assert.equal(getClientIp(headers, 2, false), "9.9.9.9");
  });

  it("puts every caller in one bucket when no proxy is trusted", () => {
    const forged = request({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "6.6.6.6", "x-real-ip": "7.7.7.7" });
    assert.equal(getClientIp(forged, 0, false), "direct");
    assert.equal(getClientIp(request({}), 0, false), "direct");
  });
});

describe("isSameOrigin", () => {
  it("allows same-host and origin-less requests, rejects others", () => {
    assert.equal(isSameOrigin(request({ host: "moodshaker.de", origin: "https://moodshaker.de" })), true);
    assert.equal(
      isSameOrigin(request({ "x-forwarded-host": "moodshaker.de, internal.local", origin: "https://moodshaker.de" })),
      true,
    );
    assert.equal(isSameOrigin(request({ host: "moodshaker.de" })), true);
    assert.equal(isSameOrigin(request({ host: "moodshaker.de", origin: "https://evil.example" })), false);
    assert.equal(isSameOrigin(request({ host: "moodshaker.de", origin: "null" })), false);
  });
});

describe("seo", () => {
  it("keeps model text from closing the JSON-LD script tag", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script>", sep: "a\u2028b" });
    assert.doesNotMatch(out, /<\/script>/i);
    assert.doesNotMatch(out, /\u2028/);
    assert.deepEqual(JSON.parse(out), { name: "</script><script>alert(1)</script>", sep: "a\u2028b" });
  });

  it("converts recipe times to ISO 8601 durations", () => {
    assert.equal(toIsoDuration("5 分钟"), "PT5M");
    assert.equal(toIsoDuration("1 hour"), "PT1H");
    assert.equal(toIsoDuration("quick"), null);
  });
});

describe("readJson", () => {
  it("parses valid small JSON and rejects oversized or malformed bodies", async () => {
    const good = new Request("https://moodshaker.de/api/test", {
      method: "POST",
      body: JSON.stringify({ ok: true }),
    });
    assert.deepEqual(await readJson(good), { ok: true });

    const huge = new Request("https://moodshaker.de/api/test", {
      method: "POST",
      body: JSON.stringify({ pad: "x".repeat(40_000) }),
    });
    assert.equal(await readJson(huge), null);

    const broken = new Request("https://moodshaker.de/api/test", {
      method: "POST",
      body: "{bad",
    });
    assert.equal(await readJson(broken), null);

    // Chunked stream exceeding MAX_JSON_BYTES without Content-Length is aborted early.
    const streamedHuge = new Request("https://moodshaker.de/api/test", {
      method: "POST",
      duplex: "half",
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(`{"a":"${"z".repeat(20_000)}`));
          controller.enqueue(new TextEncoder().encode(`${"z".repeat(20_000)}"}`));
          controller.close();
        },
      }),
    } as RequestInit);
    assert.equal(await readJson(streamedHuge), null);
  });

  it("attaches X-Request-Id and Cache-Control: no-store headers on API responses", () => {
    const errRes = fail("RATE_LIMITED", 429, "req12345");
    assert.equal(errRes.headers.get("x-request-id"), "req12345");
    assert.equal(errRes.headers.get("cache-control"), "no-store");

    const okRes = ok({ ready: true }, { requestId: "req67890" });
    assert.equal(okRes.headers.get("x-request-id"), "req67890");
    assert.equal(okRes.headers.get("cache-control"), "no-store");
  });
});
