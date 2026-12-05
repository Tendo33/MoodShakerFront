import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const galleryGrid = readFileSync(new URL("../../components/GalleryGrid.tsx", import.meta.url), "utf8");
const drinkClient = readFileSync(new URL("../../components/DrinkClient.tsx", import.meta.url), "utf8");
const drinkSheet = readFileSync(new URL("../../components/DrinkSheet.tsx", import.meta.url), "utf8");

/** The font-size clamp inside one component rule, in rem. */
function fontClamp(selector: string): { min: number; max: number } {
  const block = new RegExp(`${selector}\\s*\\{[^}]*font-size:\\s*clamp\\(([^)]+)\\)`).exec(css);
  assert.ok(block, `${selector} has no font-size clamp`);
  const parts = block[1].split(",").map((part) => part.trim());
  const rem = (value: string) => {
    const match = /^([\d.]+)rem$/.exec(value);
    assert.ok(match, `${selector} clamp bound is not rem: ${value}`);
    return Number(match[1]);
  };
  return { min: rem(parts[0]), max: rem(parts[parts.length - 1]) };
}

describe("the architectural type and layout scale", () => {
  it("keeps the caption strictly under the section heading", () => {
    const caption = fontClamp("\\.caption");
    const section = fontClamp("\\.text-section");
    assert.ok(
      caption.max < section.min,
      `caption max ${caption.max}rem is not under the section floor ${section.min}rem`,
    );
  });

  it("caps the footer wordmark at 5.5rem", () => {
    const wordmark = fontClamp("\\.wordmark");
    assert.equal(wordmark.max, 5.5);
  });

  it("keeps the gallery one four-by-five grid", () => {
    assert.match(galleryGrid, /aspect-\[4\/5\]/);
    assert.doesNotMatch(galleryGrid, /md:col-span-2/);
    assert.doesNotMatch(galleryGrid, /md:aspect-\[3\/2\]/);
  });

  it("aligns the private loading skeleton with the cocktail sheet grid", () => {
    assert.match(drinkClient, /studio-plinth[\s\S]*lg:col-span-5/);
    assert.match(drinkClient, /grid-cols-2 gap-3/);
    assert.match(drinkSheet, /lg:col-span-5[\s\S]*lg:col-span-7/);
  });
});
