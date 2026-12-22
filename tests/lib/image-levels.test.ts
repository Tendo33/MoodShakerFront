import assert from "node:assert/strict";
import { describe, it } from "node:test";
import sharp from "sharp";
import { cutoutUrl } from "@/lib/cutout";
import { cutForField, whitenBackground } from "@/lib/image-levels";

/** A white 200×200 page with a dark square in the middle. */
async function page(inner: { left: number; top: number; width: number; height: number; background?: string }) {
  return sharp({ create: { width: 200, height: 200, channels: 3, background: "#ffffff" } })
    .composite([
      {
        input: {
          create: {
            width: inner.width,
            height: inner.height,
            channels: 3,
            background: inner.background ?? "#203040",
          },
        },
        left: inner.left,
        top: inner.top,
      },
    ])
    .png()
    .toBuffer();
}

describe("whitenBackground", () => {
  const on = (subject: { left: number; top: number; width: number; height: number }) => page(subject);

  async function box(buffer: Buffer) {
    const { data, info } = await sharp(buffer).flatten({ background: "#ffffff" }).greyscale().raw().toBuffer({ resolveWithObject: true });
    let [left, top, right, bottom] = [info.width, info.height, -1, -1];
    for (let y = 0; y < info.height; y += 1) {
      for (let x = 0; x < info.width; x += 1) {
        if (data[y * info.width + x] > 128) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    return { left, top, width: right - left + 1, height: bottom - top + 1 };
  }
  const near = (actual: number, expected: number, what: string) =>
    assert.ok(Math.abs(actual - expected) <= 3, `${what}: ${actual}, expected about ${expected}`);

  it("stands a small tall glass at the house height, in the middle", async () => {
    const framed = await box(await whitenBackground(await on({ left: 10, top: 15, width: 30, height: 80 })));
    near(framed.height, 200 * 0.6, "height (held by the enlargement limit of 1.5)");
    near(framed.left + framed.width / 2, 100, "centre x");
    near(framed.top + framed.height / 2, 100, "centre y");
  });

  it("brings a glass that fills the frame back inside it", async () => {
    const framed = await box(await whitenBackground(await on({ left: 50, top: 2, width: 90, height: 195 })));
    near(framed.height, 200 * 0.78, "height");
    near(framed.top + framed.height / 2, 100, "centre y");
  });

  it("holds a low wide glass to the width limit instead of the height", async () => {
    const framed = await box(await whitenBackground(await on({ left: 5, top: 75, width: 190, height: 100 })));
    near(framed.width, 200 * 0.6, "width");
    assert.ok(framed.height < 200 * 0.4);
  });
});

describe("cutForField", () => {
  /** An svg scene on the studio's white page, cut, with alpha readable in the scene's own coordinates. */
  async function cut(scene: string) {
    const source = await sharp(
      Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#fff"/>${scene}</svg>`),
    )
      .png()
      .toBuffer();
    const out = await sharp(await cutForField(source)).raw().toBuffer({ resolveWithObject: true });
    return {
      ...out.info,
      alpha: (x: number, y: number) => out.data[(y * out.info.width + x) * 4 + 3],
      red: (x: number, y: number) => out.data[(y * out.info.width + x) * 4],
    };
  }
  /** The body stands at x 100–300, y 60–340, so the crop starts at (100, 60). */
  const body = '<rect x="100" y="60" width="200" height="280" fill="#7a3d18"/>';

  it("crops to the glass and leaves the drink solid", async () => {
    const out = await cut(body);
    assert.deepEqual([out.width, out.height], [200, 280]);
    assert.ok(out.alpha(100, 140) > 220);
  });

  it("keeps white foam and small ice highlights as body, not as holes", async () => {
    const foam = '<rect x="110" y="70" width="180" height="60" fill="#fff"/>';
    const highlight = '<circle cx="200" cy="240" r="9" fill="#fff"/>';
    // The foam is bigger than a gap, but not pure page white to its edges as a gap is.
    const shaded = foam.replace('"#fff"', '"#f1ece4"');
    const out = await cut(body + shaded + highlight);
    assert.ok(out.alpha(100, 40) > 140, `foam alpha ${out.alpha(100, 40)}`);
    assert.ok(out.red(100, 40) > 225, "foam stays pale");
    assert.ok(out.alpha(100, 180) > 140, `highlight alpha ${out.alpha(100, 180)}`);
  });

  it("opens the gap inside a handle", async () => {
    const handle = '<circle cx="320" cy="200" r="50" fill="none" stroke="#7a3d18" stroke-width="14"/>';
    const out = await cut(body + handle);
    assert.equal(out.alpha(235, 140), 0, "the page shows through the handle");
    assert.ok(out.alpha(270, 140) > 200, "the handle itself stays");
  });

  it("keeps overexposed ice, as large and as white as a handle's gap but ragged, in one piece", async () => {
    const points = Array.from({ length: 48 }, (_, i) => {
      const angle = (i / 48) * Math.PI * 2;
      const reach = i % 2 ? 26 : 52;
      return `${200 + reach * Math.cos(angle)},${200 + reach * Math.sin(angle)}`;
    });
    const out = await cut(`${body}<polygon points="${points.join(" ")}" fill="#fff"/>`);
    assert.ok(out.alpha(100, 140) > 140, `ice alpha ${out.alpha(100, 140)}`);
  });

  it("lets a mood colour through clear glass", async () => {
    const out = await cut('<rect x="100" y="60" width="200" height="280" fill="#dfe8e6"/>');
    const alpha = out.alpha(100, 140);
    assert.ok(alpha > 120 && alpha < 235, `clear glass is see-through, alpha ${alpha}`);
  });
});

describe("cutoutUrl", () => {
  it("follows from the photograph's address at either size", () => {
    assert.equal(cutoutUrl("/drinks/gin-tonic-07d1d429.webp"), "/drinks/gin-tonic-07d1d429-cut.webp");
    assert.equal(cutoutUrl("/drinks/gin-tonic-07d1d429-thumb.webp"), "/drinks/gin-tonic-07d1d429-cut.webp");
    assert.equal(cutoutUrl("https://img.test/drinks/a1/ff-full.webp"), "https://img.test/drinks/a1/ff-cut.webp");
  });
});
