// CPU and wall time of each step of one stored photograph, and of whole photographs at several widths. npx tsx bench/stages.ts
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { cutForField, whitenBackgroundRaw } from "../lib/image-levels";
sharp.cache(false);
void (async () => {
  const png = await sharp(readFileSync("public/drinks/gin-tonic-07d1d429.webp")).png().toBuffer();
  const b64 = JSON.stringify({ data: [{ b64_json: png.toString("base64") }] });
  const { data, width, height } = await whitenBackgroundRaw(png);
  const raw = { raw: { width, height, channels: 3 as const } };
  const measure = async (name: string, work: () => unknown, n = 25) => {
    const c = process.cpuUsage(), t = performance.now();
    for (let i = 0; i < n; i++) await work();
    const u = process.cpuUsage(c);
    console.log(name.padEnd(22), "wall", ((performance.now() - t) / n).toFixed(1), "cpu", ((u.user + u.system) / 1000 / n).toFixed(1));
  };
  for (const conc of [0, 1, 2]) {
    sharp.concurrency(conc);
    console.log("sharp.concurrency", sharp.concurrency());
    await measure("json+base64", () => Buffer.from((JSON.parse(b64) as { data: { b64_json: string }[] }).data[0].b64_json.replace(/\s+/g, ""), "base64"));
    await measure("whiten", () => whitenBackgroundRaw(png));
    await measure("full 1024 q80", () => sharp(data, raw).resize({ width: 1024, withoutEnlargement: true }).webp({ quality: 80, alphaQuality: 92 }).toBuffer());
    await measure("thumb 400 q65", () => sharp(data, raw).resize({ width: 400, withoutEnlargement: true }).webp({ quality: 65, alphaQuality: 92 }).toBuffer());
    await measure("cutout", () => cutForField(data, raw));
    const whole = async () => { const w = await whitenBackgroundRaw(png); const r = { raw: { width: w.width, height: w.height, channels: 3 as const } };
      await Promise.all([sharp(w.data, r).resize({ width: 1024 }).webp({ quality: 80 }).toBuffer(), sharp(w.data, r).resize({ width: 400 }).webp({ quality: 65 }).toBuffer(), cutForField(w.data, r)]); };
    for (const lanes of [1, 2, 3, 4, 6]) {
      const n = 60, t = performance.now(), c = process.cpuUsage(); let i = 0;
      await Promise.all(Array.from({ length: lanes }, async () => { while (i++ < n) await whole(); }));
      const u = process.cpuUsage(c);
      console.log("lanes", lanes, "per second", (n / ((performance.now() - t) / 1000)).toFixed(1), "cpu/img", ((u.user + u.system) / 1000 / n).toFixed(0), "rss", Math.round(process.memoryUsage.rss() / 2 ** 20));
    }
  }
})();
