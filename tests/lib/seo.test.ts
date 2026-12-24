import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  absoluteUrl,
  pageMetadata,
  recipeJsonLd,
  serializeJsonLd,
  toIsoDuration,
} from "@/lib/seo";
import { localize } from "@/lib/domain/recipe-view";
import { sampleRecipe } from "../fixtures/recipe";

describe("seo", () => {
  it("builds canonical localized URLs and page metadata", () => {
    assert.ok(absoluteUrl("/gallery", "en").endsWith("/en/gallery"));
    const meta = pageMetadata({
      locale: "cn",
      path: "/gallery",
      title: "酒单画廊",
      description: "探索鸡尾酒",
      noIndex: true,
      absoluteTitle: true,
    });
    assert.deepEqual(meta.title, { absolute: "酒单画廊" });
    assert.deepEqual(meta.robots, { index: false, follow: false });
    assert.equal(meta.openGraph?.siteName, "MoodShaker");
  });

  it("parses ISO 8601 durations in Chinese and English", () => {
    assert.equal(toIsoDuration("5 分钟"), "PT5M");
    assert.equal(toIsoDuration("3 min"), "PT3M");
    assert.equal(toIsoDuration("2 hours"), "PT2H");
    assert.equal(toIsoDuration("1 小时"), "PT1H");
    assert.equal(toIsoDuration("quick"), null);
  });

  it("generates Recipe JSON-LD and escapes script-closing sequences", () => {
    const view = localize(sampleRecipe, "en");
    const ld = recipeJsonLd(view, "velvet-sour", "en", "https://example.com/img.png");
    assert.equal(ld["@type"], "Recipe");
    assert.equal(ld.name, view.name);
    assert.ok(Array.isArray(ld.recipeIngredient) && ld.recipeIngredient.length > 0);
    assert.ok(Array.isArray(ld.recipeInstructions) && ld.recipeInstructions.length > 0);

    const safe = serializeJsonLd({ danger: "</script><script>alert(1)&" });
    assert.ok(!safe.includes("</script>"));
    assert.ok(safe.includes("\\u003c/script\\u003e"));
    assert.ok(safe.includes("\\u0026"));
  });
});
