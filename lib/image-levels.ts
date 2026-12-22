import sharp, { type OverlayOptions } from "sharp";

/**
 * Preparing a studio photograph of a drink for the site.
 *
 * The provider shoots every drink on seamless white. A stored drink keeps that
 * white: a hard cut would also delete anything white on the drink, the head on
 * an amaretto sour or a bright rim. `whitenBackground` is what gets stored.
 *
 * `cutForField` makes the second file kept beside it, the glass on its own for
 * standing on a mood colour (lib/cutout.ts).
 */

/** How much of each side is faded out, as a share of that side. */
const EDGE = 0.06;

/**
 * A white frame, opaque at the rim and clear a little way in. A cast shadow or
 * a reflection that runs off the photograph would otherwise end in a straight
 * line where the picture stops, visible once it is laid on a coloured field.
 */
function edgeFade(width: number, height: number): Buffer {
  const side = (id: string, x1: number, y1: number, x2: number, y2: number, rect: string) =>
    `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` +
    `<stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `<rect ${rect} fill="url(#${id})"/>`;
  const w = Math.round(width * EDGE);
  const h = Math.round(height * EDGE);

  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      side("l", 0, 0, 1, 0, `x="0" y="0" width="${w}" height="${height}"`) +
      side("r", 1, 0, 0, 0, `x="${width - w}" y="0" width="${w}" height="${height}"`) +
      side("t", 0, 0, 0, 1, `x="0" y="0" width="${width}" height="${h}"`) +
      side("b", 0, 1, 0, 0, `x="0" y="${height - h}" width="${width}" height="${h}"`) +
      `</svg>`,
  );
}

/**
 * What a new drink photograph is stored as, in raw pixels. Lifts near-white to
 * white, sets the glass at the house size, then fades the rim. One pass over raw
 * buffers, with no PNG in between: this runs for every picture the site makes.
 */
export async function whitenBackgroundRaw(
  source: Buffer,
): Promise<{ data: Buffer; width: number; height: number }> {
  const { data, info } = await sharp(source).flatten({ background: "#ffffff" }).linear(1.12, 0).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  // Luminance-approx ink scan directly on RGB buffer (no second greyscale decode).
  const rows = new Uint32Array(height);
  const columns = new Uint32Array(width);
  for (let y = 0; y < height; y += 1) {
    const rowOff = y * width * 3;
    for (let x = 0; x < width; x += 1) {
      const p = rowOff + x * 3;
      const lum = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
      if (lum < INK) {
        rows[y] += 1;
        columns[x] += 1;
      }
    }
  }
  const span = (counts: Uint32Array, least: number): [number, number] => {
    let first = 0;
    let last = counts.length - 1;
    while (first < last && counts[first] < least) first += 1;
    while (last > first && counts[last] < least) last -= 1;
    return [first, last];
  };
  const [top, bottom] = span(rows, Math.max(3, Math.round(width * 0.006)));
  const [left, right] = span(columns, Math.max(3, Math.round(height * 0.006)));
  const boxWidth = right - left + 1;
  const boxHeight = bottom - top + 1;
  const skipFrame =
    boxWidth < width * 0.05 ||
    boxHeight < height * 0.05 ||
    (boxWidth > width * 0.97 && boxHeight > height * 0.97);

  if (skipFrame) {
    const faded = await sharp(data, { raw: { width, height, channels: 3 } })
      .composite([{ input: edgeFade(width, height) }])
      .removeAlpha()
      .raw()
      .toBuffer();
    return { data: faded, width, height };
  }

  const scale = Math.min((SUBJECT_HEIGHT * height) / boxHeight, (SUBJECT_WIDTH * width) / boxWidth, MAX_ENLARGE);
  const subjectWidth = Math.min(Math.round(boxWidth * scale), width);
  const subjectHeight = Math.min(Math.round(boxHeight * scale), height);

  const subject = await sharp(data, { raw: { width, height, channels: 3 } })
    .extract({ left, top, width: boxWidth, height: boxHeight })
    .resize(subjectWidth, subjectHeight, { fit: "fill" })
    .raw()
    .toBuffer();

  const layers: OverlayOptions[] = [
    {
      input: subject,
      raw: { width: subjectWidth, height: subjectHeight, channels: 3 },
      left: Math.round((width - subjectWidth) / 2),
      top: Math.round((height - subjectHeight) / 2),
    },
    { input: edgeFade(width, height) },
  ];

  const framed = await sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
    .composite(layers)
    .removeAlpha()
    .raw()
    .toBuffer();
  return { data: framed, width, height };
}

/** `whitenBackgroundRaw` as a PNG, for scripts and tests. */
export async function whitenBackground(source: Buffer): Promise<Buffer> {
  const { data, width, height } = await whitenBackgroundRaw(source);
  return sharp(data, { raw: { width, height, channels: 3 } }).png({ compressionLevel: 1 }).toBuffer();
}

/** The tallest a subject stands in the frame, and the widest it spreads, as shares of the side. */
const SUBJECT_HEIGHT = 0.78;
const SUBJECT_WIDTH = 0.6;
/** Darker than this counts as subject, for framing only. */
const INK = 236;
/** A cut-out is never enlarged past this: a small glass blown up goes soft. */
const MAX_ENLARGE = 1.5;

/** Whiter than this in every channel, and reachable from the border, is the page and not the drink. */
const PAGE_WHITE = 243;
/** An enclosed patch of page white is a gap, a mug's handle, when it is this large as a share of the picture... */
const GAP_AREA = 0.006;
/**
 * ...and its outline is this smooth (outline² / area; a disc is about 10, the
 * seeds' two handles 15 and 16). Overexposed ice and thick glass reach the
 * same size and the same white, but their edges are ragged: 31 and up.
 */
const GAP_OUTLINE = 23;
/** How solid pure white stays inside the drink. Foam and highlights keep a body; clear glass still lets the colour through. */
const INNER_WHITE = 0.6;
const CUTOUT_SIDE = 1000;
/** Half the widest break in a pale rim, in pixels of a cut-out, that still counts as glass. */
const RIM_GAP = 5;

/** Every marked pixel, and everything within `radius` of one. */
function grow(mask: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const spans = Array.from({ length: radius * 2 + 1 }, (_, k) => Math.floor(Math.sqrt(radius ** 2 - (k - radius) ** 2)));
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i += 1) {
    if (!mask[i]) continue;
    const x = i % width;
    const y = (i / width) | 0;
    // Surrounded: its neighbours cover the same ground.
    if (x > 0 && x < width - 1 && mask[i - 1] && mask[i + 1] && mask[i - width] && mask[i + width]) {
      out[i] = 1;
      continue;
    }
    for (let k = 0; k < spans.length; k += 1) {
      const row = y + k - radius;
      if (row < 0 || row >= height) continue;
      out.fill(1, row * width + Math.max(0, x - spans[k]), row * width + Math.min(width - 1, x + spans[k]) + 1);
    }
  }
  return out;
}

/** Page white reachable from the border, plus enclosed gaps. 1 is outside the drink. */
function pageMask(white: (i: number) => boolean, width: number, height: number): Uint8Array {
  const total = width * height;
  const outside = new Uint8Array(total);
  const seen = new Uint8Array(total);

  const flood = (seeds: number[]): number[] => {
    const region: number[] = [];
    const add = (i: number) => {
      if (seen[i] || !white(i)) return;
      seen[i] = 1;
      region.push(i);
    };
    seeds.forEach(add);
    for (let at = 0; at < region.length; at += 1) {
      const i = region[at];
      const x = i % width;
      if (x > 0) add(i - 1);
      if (x < width - 1) add(i + 1);
      if (i >= width) add(i - width);
      if (i < total - width) add(i + width);
    }
    return region;
  };

  // The page only comes in through openings wider than a break in a pale rim, or it would pour into the glass
  // and leave its foam in scraps: walk where a disc of RIM_GAP fits, then give that disc's reach back.
  const drink = Uint8Array.from({ length: total }, (_, i) => (white(i) ? 0 : 1));
  const near = grow(drink, width, height, RIM_GAP);
  const walked = new Uint8Array(total);
  const path: number[] = [];
  const step = (i: number) => {
    if (walked[i] || near[i]) return;
    walked[i] = 1;
    path.push(i);
  };
  for (let x = 0; x < width; x += 1) [x, total - width + x].forEach(step);
  for (let y = 0; y < height; y += 1) [y * width, y * width + width - 1].forEach(step);
  for (let at = 0; at < path.length; at += 1) {
    const i = path[at];
    const x = i % width;
    if (x > 0) step(i - 1);
    if (x < width - 1) step(i + 1);
    if (i >= width) step(i - width);
    if (i < total - width) step(i + width);
  }
  const reach = grow(walked, width, height, RIM_GAP + 1);
  for (let i = 0; i < total; i += 1) if (reach[i] && white(i)) outside[i] = seen[i] = 1;

  for (let i = 0; i < total; i += 1) {
    if (seen[i] || !white(i)) continue;
    const patch = flood([i]);
    if (patch.length < total * GAP_AREA) continue;
    // Enclosed, so never on the border: all four neighbours exist.
    const outline = patch.filter((j) => !white(j - 1) || !white(j + 1) || !white(j - width) || !white(j + width)).length;
    if (outline ** 2 / patch.length < GAP_OUTLINE) for (const j of patch) outside[j] = 1;
  }
  return outside;
}

/**
 * Cuts a drink out for standing on a mood colour, as WebP. It
 * turns whiteness itself into transparency (the reverse of `multiply`), so
 * clear glass takes the colour behind it, while white inside the drink keeps
 * enough body to read as foam or a highlight. Cropped to the glass, which is
 * what lets a row of drinks stand on one line.
 */
export async function cutForField(source: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(source)
    .flatten({ background: "#ffffff" })
    .resize(CUTOUT_SIDE, CUTOUT_SIDE, { fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const total = width * height;
  const least = (i: number) => Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]);

  const outside = pageMask((i) => least(i) > PAGE_WHITE, width, height);
  // Softened, so the added body fades in from the glass's edge instead of drawing a white outline.
  const inside = await sharp(Buffer.from(outside.map((value) => (value ? 0 : 255))), {
    raw: { width, height, channels: 1 },
  })
    .blur(2.2)
    .extractChannel(0)
    .raw()
    .toBuffer();

  const out = Buffer.alloc(total * 4);
  let [left, right, top, bottom] = [width, 0, height, 0];
  for (let i = 0; i < total; i += 1) {
    const tint = 1 - least(i) / 255;
    const body = outside[i] ? 0 : Math.max(0, (inside[i] / 255 - 0.5) * 2) * INNER_WHITE;
    const alpha = tint + (1 - tint) * body;
    for (let c = 0; c < 3; c += 1) {
      const value = alpha > 0.004 ? (data[i * 3 + c] - 255 * (1 - alpha)) / alpha : 255;
      out[i * 4 + c] = Math.max(0, Math.min(255, Math.round(value)));
    }
    out[i * 4 + 3] = Math.round(alpha * 255);
    if (alpha > 0.12) {
      const x = i % width;
      const y = (i / width) | 0;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }

  let picture = sharp(out, { raw: { width, height, channels: 4 } });
  if (right > left && bottom > top) {
    picture = picture.extract({ left, top, width: right - left + 1, height: bottom - top + 1 });
  }
  return picture.webp({ quality: 88, alphaQuality: 95 }).toBuffer();
}
