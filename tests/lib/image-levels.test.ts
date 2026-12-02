import assert from "node:assert/strict";
import { describe, it } from "node:test";
import sharp from "sharp";
import { cutOut, frameSubject, preparePhotograph } from "@/lib/image-levels";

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

async function alphaAt(buffer: Buffer, x: number, y: number) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return data[(y * info.width + x) * 4 + 3];
}

describe("cutOut", () => {
  it("clears the backdrop reachable from the border and keeps the subject opaque", async () => {
    const cut = await cutOut(await page({ left: 60, top: 60, width: 80, height: 80 }));
    assert.equal(await alphaAt(cut, 2, 2), 0, "the corner is clear");
    assert.equal(await alphaAt(cut, 100, 100), 255, "the subject stays solid");
    assert.equal(await alphaAt(cut, 100, 62), 255, "right up to its edge");
  });

  it("keeps a bright highlight that is enclosed by the subject", async () => {
    // A white reflection inside a ring of ink: it must not be punched out.
    const ring = await sharp({ create: { width: 200, height: 200, channels: 3, background: "#ffffff" } })
      .composite([
        { input: { create: { width: 90, height: 90, channels: 3, background: "#203040" } }, left: 55, top: 55 },
        { input: { create: { width: 30, height: 30, channels: 3, background: "#ffffff" } }, left: 85, top: 85 },
      ])
      .png()
      .toBuffer();
    const cut = await cutOut(ring);
    assert.equal(await alphaAt(cut, 100, 100), 255, "the enclosed highlight stays part of the glass");
  });

  it("leaves a picture with no white backdrop opaque", async () => {
    const full = await sharp({ create: { width: 120, height: 120, channels: 3, background: "#404040" } })
      .png()
      .toBuffer();
    assert.equal(await alphaAt(await cutOut(full), 60, 60), 255);
  });
});

describe("frameSubject", () => {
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
    const framed = await box(await frameSubject(await on({ left: 10, top: 15, width: 30, height: 80 })));
    near(framed.height, 200 * 0.6, "height (held by the enlargement limit of 1.5)");
    near(framed.left + framed.width / 2, 100, "centre x");
    near(framed.top + framed.height / 2, 100, "centre y");
  });

  it("brings a glass that fills the frame back inside it", async () => {
    const framed = await box(await frameSubject(await on({ left: 50, top: 2, width: 90, height: 195 })));
    near(framed.height, 200 * 0.78, "height");
    near(framed.top + framed.height / 2, 100, "centre y");
  });

  it("holds a low wide glass to the width limit instead of the height", async () => {
    const framed = await box(await frameSubject(await on({ left: 5, top: 75, width: 190, height: 100 })));
    near(framed.width, 200 * 0.6, "width");
    assert.ok(framed.height < 200 * 0.4);
  });

  it("leaves a picture with no white backdrop alone", async () => {
    const full = await sharp({ create: { width: 200, height: 200, channels: 3, background: "#404040" } })
      .png()
      .toBuffer();
    assert.equal(await frameSubject(full), full);
  });
});

describe("preparePhotograph", () => {
  it("returns a framed cut-out: transparent at the rim, solid in the middle", async () => {
    const cut = await preparePhotograph(await page({ left: 70, top: 40, width: 60, height: 120 }));
    assert.equal(await alphaAt(cut, 0, 0), 0, "the page is gone");
    assert.equal(await alphaAt(cut, 100, 100), 255, "the glass is there");
  });
});
