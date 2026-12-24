import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

/** Colours, letter sizes and spacing come from `app/globals.css`; a value of its own on one page is how they drift apart. */
const files = globSync("{app,components}/**/*.tsx").filter((path) => !path.includes("specimens"));
const RULES: [string, RegExp][] = [
  ["a colour", /(?<![&\w])#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i],
  ["a letter size", /\btext-\[|\bfontSize\b/],
  // Breakpoints (`max-[760px]:`) are not spacing, and a hairline is one pixel everywhere.
  ["pixels", /(?<!max|min)-\[[^\]\s]*(?<![\d.])(?!1px)\d*\.?\d+px/],
];

/** `color: #fff` in the body of the sheet, but not `--paper: #fffdf6`. */
function strayDeclarations(css: string): string[] {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media print \{(?:[^{}]|\{[^{}]*\})*\}/g, "");
  return [...body.matchAll(/(?<=[{;]\s*)([\w-]+)\s*:\s*([^;{}]+)/g)]
    .filter(([, property, value]) => {
      if (property.startsWith("--") || property === "initial-value") return false;
      if (/#[0-9a-f]{3,8}\b|\brgba?\(/i.test(value)) return true;
      if (property === "font" || property === "font-size") return /(?<![\w.])\d+(?:\.\d+)?px/.test(value);
      // On a two-pixel grid, as Tailwind's half steps are.
      if (/^(?:padding|margin|gap)/.test(property)) return [...value.matchAll(/(\d+(?:\.\d+)?)px/g)].some(([, px]) => Number(px) % 2 !== 0);
      return false;
    })
    .map(([text]) => text.trim());
}

describe("style tokens", () => {
  for (const [what, pattern] of RULES) {
    it(`no component writes ${what} of its own`, () => {
      const found = files.flatMap((path) =>
        readFileSync(path, "utf8").split("\n").flatMap((line, index) => (pattern.test(line) ? [`${path}:${index + 1} ${line.match(pattern)![0]}`] : [])),
      );
      assert.deepEqual(found, []);
    });
  }

  it("the sheet itself uses them outside the lists of tokens", () => {
    assert.deepEqual(strayDeclarations(readFileSync("app/globals.css", "utf8")), []);
  });

  it("catches what it is there to catch", () => {
    const caught = (line: string) => RULES.filter(([, pattern]) => pattern.test(line)).map(([what]) => what);
    assert.deepEqual(caught('className="text-[19px]"'), ["a letter size", "pixels"]);
    assert.deepEqual(caught('className="mt-[7px]"'), ["pixels"]);
    assert.deepEqual(caught('className="bg-[#fff]"'), ["a colour"]);
    assert.deepEqual(caught('className="max-[760px]:mt-3 h-[calc(100%+1px)]"'), []);
    assert.deepEqual(strayDeclarations("a { color: #fff; --ok: #fff; padding: 7px 4px; font-size: 13px }"), ["color: #fff", "padding: 7px 4px", "font-size: 13px"]);
    assert.deepEqual(strayDeclarations("@media print { a { color: #000 } } b { color: #fff }"), ["color: #fff"]);
  });
});
