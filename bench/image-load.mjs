// Concurrent photographs, with a page reader alongside.
// node bench/image-load.mjs <built checkout> [scenario name prefix]
import { app, BASE, ctl, metrics, pct, photograph, plant, pool, refused, sleep, sql, startServer, stats } from "./lib.mjs";

const out = [];
const only = process.argv[3];

async function run(name, { total, conc, cfg, timeout = 120_000 }) {
  if (only && !name.startsWith(only)) return;
  await ctl(cfg);
  const s = await startServer();
  await fetch(BASE + "/cn").then((r) => r.arrayBuffer());
  await sleep(1500);
  const idle = metrics().at(-1).rss;
  const rows = await plant(total);

  let on = true;
  const probe = [], probeFailed = [];
  const reader = (async () => {
    while (on) {
      const t = performance.now();
      try {
        await fetch(BASE + "/api/health", { signal: AbortSignal.timeout(30_000) }).then((r) => r.text());
        probe.push(performance.now() - t);
      } catch (e) {
        probeFailed.push(e.cause?.code ?? e.name);
      }
      await sleep(20);
    }
  })();

  refused.count = 0;
  const since = Date.now();
  const t = performance.now();
  const res = await pool(rows, conc, (r) => photograph(r, { timeout }));
  const wall = (performance.now() - t) / 1000;
  on = false;
  await reader;
  const m = metrics(since);
  const upstream = await stats();
  await sleep(5000);
  const settled = metrics().at(-1).rss;

  const good = res.filter((r) => r.ok);
  const ms = res.map((r) => r.ms);
  const codes = {};
  for (const r of res) codes[r.status] = (codes[r.status] ?? 0) + 1;
  const mb = (x) => Math.round(x / 2 ** 20);
  const row = {
    name, total, conc, refusedByKernel: refused.count, ok: good.length, successPct: +((100 * good.length) / total).toFixed(1), codes,
    wallS: +wall.toFixed(2), perSec: +(good.length / wall).toFixed(2),
    p50: pct(ms, 0.5), p95: pct(ms, 0.95), p99: pct(ms, 0.99),
    healthP50: pct(probe, 0.5), healthP99: pct(probe, 0.99), lagMaxMs: Math.round(Math.max(...m.map((x) => x.lagMax))),
    idleMB: mb(idle), peakMB: mb(Math.max(...m.map((x) => x.rss))), settledMB: mb(settled),
    healthFailed: probeFailed.length, serverAlive: s.child.exitCode === null && !s.child.signalCode, exit: s.child.exitCode ?? s.child.signalCode,
    cpuMsPerImage: Math.round((m.at(-1).cpu - m[0].cpu) / total), upstream,
  };
  const errors = s.log().split("\n").filter((l) => /"level":"error"|FATAL|Error/.test(l));
  row.logSample = errors.slice(0, 2).map((l) => l.slice(0, 400));
  out.push(row);
  console.error(JSON.stringify(row));
  await s.stop();
  await sql`delete from drinks where id like 'b%' and id not like 'seed-%'`;
  await sql`delete from rate_limits`;
}

await run("own-cost c1", { total: 30, conc: 1, cfg: {} });
for (const c of [4, 16, 64]) await run(`load c${c}`, { total: Math.max(32, c * 2), conc: c, cfg: { imageMs: 2000, putMs: 50 } });
await run("burst c200", { total: 200, conc: 200, cfg: { imageMs: 2000, putMs: 50 } });
await run("fault provider-503-30%", { total: 100, conc: 8, cfg: { imageMs: 200, imageFail: 0.3 } });
await run("fault r2-503-20%", { total: 100, conc: 8, cfg: { imageMs: 200, putFail: 0.2 } });
await run("fault provider-cap-4", { total: 64, conc: 32, cfg: { imageMs: 1000, imageCap: 4 } });
await run("fault r2-hang-5%", { total: 60, conc: 8, cfg: { imageMs: 200, putHang: 0.05 }, timeout: 45_000 });

console.log(JSON.stringify({ app, rows: out }, null, 1));
await sql.end();
