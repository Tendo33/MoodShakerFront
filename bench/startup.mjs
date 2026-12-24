// Cold start to first healthy answer, idle memory, first and warm page time.
// node bench/startup.mjs <built checkout> [runs]
import { app, BASE, ctl, metrics, pct, sleep, sql, startServer } from "./lib.mjs";

const N = +(process.argv[3] ?? 10);
await ctl({});
const pages = ["/cn", "/cn/gallery", "/cn/cocktail/gin-tonic", "/cn/questions"];
const get = async (p) => {
  const t = performance.now();
  const r = await fetch(BASE + p);
  await r.arrayBuffer();
  if (!r.ok) throw new Error(p + r.status);
  return performance.now() - t;
};
const ready = [], idle = [], after = [], first = [];
const warm = Object.fromEntries(pages.map((p) => [p, []]));
for (let i = 0; i < N; i++) {
  const s = await startServer();
  ready.push(s.readyMs);
  await sleep(2500);
  idle.push(metrics().at(-1).rss / 2 ** 20);
  first.push(await get(pages[0]));
  for (const p of pages) {
    await get(p);
    for (let k = 0; k < 30; k++) warm[p].push(await get(p));
  }
  await sleep(500);
  after.push(metrics().at(-1).rss / 2 ** 20);
  await s.stop();
}
const q = (x) => ({ p50: pct(x, 0.5), p95: pct(x, 0.95), n: x.length });
console.log(JSON.stringify({ app, readyMs: q(ready), idleRssMB: q(idle), firstHomeMs: q(first), rssAfterPagesMB: q(after), warmMs: Object.fromEntries(pages.map((p) => [p, q(warm[p])])) }, null, 1));
await sql.end();
