import sharp from "sharp";

/**
 * Preparing a studio photograph of a drink for the site.
 *
 * The provider shoots every drink on seamless white. The old preparation kept
 * that white and leaned on `mix-blend-mode: multiply` to drop it into the mood
 * field, which also multiplied the drink itself: a clear gin & tonic took the
 * green of its field, and an amber toddy went grey on blue. This module now
 * cuts the subject out instead, so a glass sits on the colour as a real cut-out
 * with its own transparency, and the page draws a contact shadow beneath it.
 *
 * The cut is deliberately conservative. It floods only white that is reachable
 * from the border, so highlights inside the glass stay part of the subject, and
 * it keeps a matte a little wider than the ink so the rim is not a stamp's edge.
 */

/** A pixel this light and this neutral belongs to the backdrop. */
const BACKDROP = 242;
/** How far the backdrop may drift between channels and still read as neutral. */
const NEUTRAL = 14;
/** A hole inside the silhouette must be this flat to count as backdrop, not a highlight. */
const HOLE_LIGHT = 249;
const HOLE_FLAT = 7;
const HOLE_AREA = 180;
/** The matte is widened and softened by this much with the fill's blur. */
const FEATHER = 1.1;

/** The tallest a subject stands in the frame, and the widest it spreads, as shares of the side. */
const SUBJECT_HEIGHT = 0.78;
const SUBJECT_WIDTH = 0.6;
/** Darker than this counts as subject, for framing only. */
const INK = 236;
/** A cut-out is never enlarged past this: a small glass blown up goes soft. */
const MAX_ENLARGE = 1.5;

interface Pixels {
  data: Buffer;
  width: number;
  height: number;
}

async function pixels(source: Buffer): Promise<Pixels> {
  const { data, info } = await sharp(source)
    .flatten({ background: "#ffffff" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

const isBackdrop = (data: Buffer, i: number): boolean => {
  const o = i * 4;
  const r = data[o];
  const g = data[o + 1];
  const b = data[o + 2];
  return Math.min(r, g, b) >= BACKDROP && Math.max(r, g, b) - Math.min(r, g, b) < NEUTRAL;
};

/**
 * The alpha mask of a white-backdrop photograph: 0 where the backdrop is
 * reachable from the border, 255 inside the subject. Enclosed white — a
 * reflection, the gap inside a handle — is kept unless it is so large and so
 * flat that it can only be a hole in the backdrop.
 */
function matte({ data, width, height }: Pixels): Buffer {
  const total = width * height;
  const outside = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const visit = (i: number) => {
    if (outside[i] || !isBackdrop(data, i)) return;
    outside[i] = 1;
    queue[tail++] = i;
  };
  for (let x = 0; x < width; x += 1) {
    visit(x);
    visit((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  while (head < tail) {
    const i = queue[head++];
    const x = i % width;
    const y = (i / width) | 0;
    if (x > 0) visit(i - 1);
    if (x < width - 1) visit(i + 1);
    if (y > 0) visit(i - width);
    if (y < height - 1) visit(i + width);
  }

  // Enclosed flat white is the backdrop showing through a gap: open it too.
  const seen = new Uint8Array(total);
  const region = new Int32Array(total);
  for (let start = 0; start < total; start += 1) {
    if (outside[start] || seen[start]) continue;
    const o = start * 4;
    if (Math.min(data[o], data[o + 1], data[o + 2]) < HOLE_LIGHT) continue;

    let count = 0;
    let flat = true;
    let r0 = 0;
    let g0 = 0;
    let b0 = 0;
    const stack = [start];
    seen[start] = 1;
    while (stack.length > 0 && flat) {
      const i = stack.pop()!;
      const p = i * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      if (Math.min(r, g, b) < HOLE_LIGHT) {
        flat = false;
        break;
      }
      if (count === 0) {
        r0 = r;
        g0 = g;
        b0 = b;
      } else if (
        Math.max(Math.abs(r - r0), Math.abs(g - g0), Math.abs(b - b0)) > HOLE_FLAT
      ) {
        flat = false;
        break;
      }
      region[count++] = i;
      const x = i % width;
      const y = (i / width) | 0;
      if (x > 0 && !seen[i - 1]) { seen[i - 1] = 1; stack.push(i - 1); }
      if (x < width - 1 && !seen[i + 1]) { seen[i + 1] = 1; stack.push(i + 1); }
      if (y > 0 && !seen[i - width]) { seen[i - width] = 1; stack.push(i - width); }
      if (y < height - 1 && !seen[i + width]) { seen[i + width] = 1; stack.push(i + width); }
    }
    if (flat && count >= HOLE_AREA) {
      for (let k = 0; k < count; k += 1) outside[region[k]] = 1;
    }
  }

  const alpha = Buffer.alloc(total);
  for (let i = 0; i < total; i += 1) alpha[i] = outside[i] ? 0 : 255;
  return alpha;
}

/**
 * Cuts the subject of a white-backdrop photograph out on a real alpha channel.
 * The matte is softened once, then every semi-transparent pixel has the white
 * that the cut removed subtracted back out of it, so the glass has no pale
 * halo where it meets the colour behind it.
 */
export async function cutOut(source: Buffer): Promise<Buffer> {
  const image = await pixels(source);
  const { data, width, height } = image;
  const total = width * height;

  const soft = await sharp(matte(image), { raw: { width, height, channels: 1 } })
    .blur(FEATHER)
    .extractChannel(0)
    .raw()
    .toBuffer();

  const out = Buffer.alloc(total * 4);
  for (let i = 0; i < total; i += 1) {
    const p = i * 4;
    const a = soft[i] / 255;
    out[p + 3] = soft[i];
    if (a <= 0.004) continue; // fully clear: colour does not matter
    for (let c = 0; c < 3; c += 1) {
      const value = (data[p + c] - (1 - a) * 255) / a;
      out[p + c] = Math.max(0, Math.min(255, Math.round(value)));
    }
  }

  return sharp(out, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

/**
 * Sets the subject of a white-backdrop photograph at one size and in the
 * middle. The model is told how much of the frame the glass may take and does
 * not keep to it: one coupe touches the rim while a highball stands small, and
 * side by side on the menu they read as different shoots. Two limits rather
 * than one, so a low wide glass is not blown up to the height of a tall one.
 *
 * A picture with no white backdrop to speak of is returned as it came.
 */
export async function frameSubject(source: Buffer): Promise<Buffer> {
  const flat = sharp(source).flatten({ background: "#ffffff" });
  const { data, info } = await flat.clone().greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  // A row or a column belongs to the subject when enough of it is inked; a stray
  // speck, or the provider's small mark in a corner, does not move the frame.
  const rows = new Uint32Array(height);
  const columns = new Uint32Array(width);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[y * width + x] < INK) {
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
  if (boxWidth < width * 0.05 || boxHeight < height * 0.05) return source;
  if (boxWidth > width * 0.97 && boxHeight > height * 0.97) return source;

  const scale = Math.min((SUBJECT_HEIGHT * height) / boxHeight, (SUBJECT_WIDTH * width) / boxWidth, MAX_ENLARGE);
  const subjectWidth = Math.min(Math.round(boxWidth * scale), width);
  const subjectHeight = Math.min(Math.round(boxHeight * scale), height);
  const subject = await flat
    .extract({ left, top, width: boxWidth, height: boxHeight })
    .resize(subjectWidth, subjectHeight, { fit: "fill" })
    .png()
    .toBuffer();

  return sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
    .composite([
      { input: subject, left: Math.round((width - subjectWidth) / 2), top: Math.round((height - subjectHeight) / 2) },
    ])
    .png()
    .toBuffer();
}

/**
 * The whole preparation, in order: lift the near-white backdrop to white, set
 * the glass at the house size in the middle of the frame, then cut it out.
 */
export async function preparePhotograph(source: Buffer): Promise<Buffer> {
  const lifted = await sharp(source).linear(1.12, 0).png().toBuffer();
  return cutOut(await frameSubject(lifted));
}
