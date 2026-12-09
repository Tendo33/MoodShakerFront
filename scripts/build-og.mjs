/**
 * Draws public/og.png, the Contemporary Cocktail Gallery card shown when a page
 * without its own picture is shared: warm gallery limestone (#f6f4f0), razor-thin
 * architectural hairlines, calibrated mineral mood pigments, upright editorial
 * serif typography, and a multiply-blended seed cocktail inside its pigment bay.
 * Run with `node scripts/build-og.mjs` after changing the palette or seeds.
 */
import { readdirSync } from "node:fs";
import sharp from "sharp";

const WIDTH = 1200;
const HEIGHT = 630;
const SPLIT = 640;
const PAD = 68;
const CANVAS = "#f6f4f0";
const INK = "#121211";
const NOTE = "#5c5a55";
const RULE = "rgba(18, 18, 17, 0.14)";
// Calibrated mineral pigments matching lib/moods.ts and app/globals.css.
const MOODS = ["#b9d2c4", "#dfd2b5", "#b8c8db", "#ddbfc2", "#cfdba0", "#c9c7c0"];
// Seed photographs carry a content hash in their name, so the drink is found by its slug.
const SLUG = "dusk-berries";
const photo = readdirSync("public/drinks").find(
  (name) => name.startsWith(`${SLUG}-`) && !name.endsWith("-thumb.webp"),
);
if (!photo) throw new Error(`No photograph for ${SLUG} in public/drinks.`);
const DRINK = { file: `public/drinks/${photo}`, field: "#ddbfc2" };

const serif = 'font-family="Newsreader, Georgia, Times New Roman, serif"';
const sans = 'font-family="Inter, Helvetica Neue, Helvetica, Arial, sans-serif"';
const mono = 'font-family="JetBrains Mono, Menlo, monospace"';

const swatches = MOODS.map(
  (colour, index) =>
    `<rect x="${PAD + index * 48}" y="${HEIGHT - PAD - 38}" width="36" height="36" rx="2" fill="${colour}" stroke="rgba(18,18,17,0.12)" stroke-width="1"/>`,
).join("");

const bayX = SPLIT;
const bayW = WIDTH - SPLIT;

const card = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
  <defs>
    <radialGradient id="plinth-bloom" cx="50%" cy="46%" r="55%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- Warm gallery limestone backdrop -->
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${CANVAS}"/>

  <!-- Full-bleed right mineral pigment bay -->
  <rect x="${bayX}" y="0" width="${bayW}" height="${HEIGHT}" fill="${DRINK.field}"/>
  <rect x="${bayX}" y="0" width="${bayW}" height="${HEIGHT}" fill="url(#plinth-bloom)"/>
  <line x1="${bayX}" y1="0" x2="${bayX}" y2="${HEIGHT}" stroke="${RULE}" stroke-width="1"/>

  <!-- Fine-stroke geometric coupe monogram + architectural wordmark -->
  <g transform="translate(${PAD}, ${PAD - 4})" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M2 5h16l-1.3 4.2a6.8 6.8 0 0 1-13.4 0L2 5Z"/>
    <path d="M10 14.8v6.2"/>
    <path d="M5.5 21h9"/>
  </g>
  <text x="${PAD + 32}" y="${PAD + 14}" ${sans} font-size="16" font-weight="600" letter-spacing="3.2" fill="${INK}">MOODSHAKER</text>

  <!-- Eyebrow -->
  <text x="${PAD}" y="198" ${mono} font-size="14" letter-spacing="2.2" fill="${NOTE}">AI MIXOLOGY STUDIO · BILINGUAL</text>

  <!-- Upright editorial serif headline -->
  <text x="${PAD}" y="274" ${serif} font-size="56" font-weight="400" letter-spacing="-1.2" fill="${INK}">Tell us the mood.</text>
  <text x="${PAD}" y="340" ${serif} font-size="56" font-weight="400" letter-spacing="-1.2" fill="${INK}">We&#8217;ll pour the drink.</text>

  <!-- Subtle hairline divider -->
  <line x1="${PAD}" y1="400" x2="${SPLIT - PAD}" y2="400" stroke="${RULE}" stroke-width="1"/>

  <!-- Caption + mineral mood swatches -->
  <text x="${PAD}" y="444" ${sans} font-size="19" fill="${NOTE}">Four questions, one bespoke recipe &amp; tasting card.</text>
  ${swatches}
  <text x="${SPLIT - PAD}" y="${HEIGHT - PAD - 13}" ${mono} font-size="14" text-anchor="end" fill="${NOTE}">moodshaker.de</text>
</svg>`);

const inset = 64;
const drink = await sharp(DRINK.file)
  .resize(bayW - inset * 2, HEIGHT - inset * 2, { fit: "contain", background: "#ffffff" })
  .flatten({ background: "#ffffff" })
  .toBuffer();

await sharp(card)
  .composite([{ input: drink, left: bayX + inset, top: inset, blend: "multiply" }])
  .png({ compressionLevel: 9, palette: false })
  .toFile("public/og.png");

console.log("Wrote public/og.png");
