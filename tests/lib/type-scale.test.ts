import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const gallery = readFileSync(new URL("../../app/[lang]/gallery/page.tsx", import.meta.url), "utf8");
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

describe("the printed scale", () => {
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
    assert.match(gallery, /aspect-\[4\/5\]/);
    assert.doesNotMatch(gallery, /md:col-span-2/);
    assert.doesNotMatch(gallery, /md:aspect-\[3\/2\]/);
  });

  it("loads the private slip on the ticket's own inset", () => {
    const padding = /\.ticket\s*\{[^}]*padding:\s*([^;]+);/.exec(css);
    assert.ok(padding, ".ticket has no padding");
    assert.match(padding[1], /1\.625rem 1\.375rem 0/);
    const loading = /className="ticket mt-5 pb-6">([\s\S]*?)<\/div>\s*<\/div>/.exec(drinkClient);
    assert.ok(loading, "the loading slip is not a ticket");
    assert.match(loading[1], /border-b/);
    assert.doesNotMatch(loading[1], /px-4|py-4/);
    const printed = /className="ticket">([\s\S]*?)<\/motion\.div>/.exec(drinkSheet);
    assert.ok(printed, "the printed slip is missing");
    assert.doesNotMatch(printed[1].split("<dl")[0], /px-4|py-4/);
  });
});
