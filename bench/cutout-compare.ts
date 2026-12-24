// Old and new cut-out side by side: bytes, time, and how long the thread is held. npx tsx bench/cutout-compare.ts
// bench/cutout-old.ts is `git show 01c17b6:lib/image-levels.ts`.
import { readdirSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { cutForField as before } from "./cutout-old";
import { cutForField as after, whitenBackgroundRaw } from "../lib/image-levels";
const med = (a: number[]) => +a.sort((x, y) => x - y)[a.length >> 1].toFixed(1);
void (async () => {
  let same = 0, all = 0;
  const t: Record<string, number[]> = { before: [], after: [], beforeHeld: [], afterHeld: [] };
  const held = async (work: () => Promise<Buffer>) => {
    let worst = 0, last = performance.now(), on = true;
    const tick = () => { const n = performance.now(); worst = Math.max(worst, n - last); last = n; if (on) setImmediate(tick); };
    setImmediate(tick);
    const s = performance.now(); const out = await work(); const ms = performance.now() - s; on = false;
    return { out, ms, worst };
  };
  for (const f of readdirSync("public/drinks").filter((f) => /-[0-9a-f]{8}\.webp$/.test(f))) {
    const src = await sharp(readFileSync("public/drinks/" + f)).png().toBuffer();
    const { data, width, height } = await whitenBackgroundRaw(src);
    const raw = { raw: { width, height, channels: 3 as const } };
    for (let k = 0; k < 5; k++) {
      const a = await held(async () => before(await sharp(data, raw).png({ compressionLevel: 1 }).toBuffer()));
      const b = await held(() => after(data, raw));
      t.before.push(a.ms); t.after.push(b.ms); t.beforeHeld.push(a.worst); t.afterHeld.push(b.worst);
      if (!k) { all++; if (a.out.equals(b.out)) same++; }
    }
  }
  console.log({ identical: `${same}/${all}`, ...Object.fromEntries(Object.entries(t).map(([k, v]) => [k, med(v)])) });
})();
