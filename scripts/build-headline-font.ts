/**
 * Writes app/fonts/headline-sc.woff2: Noto Serif SC 900 (SIL Open Font License), only the characters
 * the site's own headings use. Run it when `tests/lib/headline-font.test.ts` says a heading has a new one.
 */
import { writeFile } from "node:fs/promises";
import { cn } from "../lib/dictionaries/cn";
import { headlineGlyphs } from "../lib/headline-glyphs";

async function main() {
  const glyphs = headlineGlyphs(cn);
  const query = new URLSearchParams({ family: "Noto Serif SC:wght@900", text: glyphs });
  // Google picks the format by browser; without a modern one it answers with TrueType.
  const css = await fetch(`https://fonts.googleapis.com/css2?${query}`, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36" } });
  const url = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\) format\('woff2'\)/.exec(await css.text())?.[1];
  if (!url) throw new Error(`No font in the answer (${css.status}).`);
  const font = Buffer.from(await (await fetch(url)).arrayBuffer());
  await writeFile("app/fonts/headline-sc.woff2", font);
  await writeFile("app/fonts/headline-sc.txt", glyphs);
  console.log(`${glyphs.length} characters, ${(font.length / 1024).toFixed(1)} KB`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
