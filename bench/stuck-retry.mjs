// Does a retry recover after one upload hung, and does a photograph survive a restart? node bench/stuck-retry.mjs <built checkout>
import { app, BASE, ctl, photograph, plant, sleep, sql, startServer, stats } from "./lib.mjs";
let s = await startServer({ metrics: false });
await ctl({ putHang: 1 });
const [a, b] = await plant(2);
const first = await photograph(a, { timeout: 5000 });
await ctl({}); // storage is healthy again
const retry = await photograph(a, { timeout: 20_000 });
const other = await photograph(b, { timeout: 20_000 });
console.log(JSON.stringify({ first, retryAfterStorageRecovered: retry, otherDrink: other, upstreamAfterRecovery: await stats() }));
// The pour's own photograph, with the process killed half-way.
await ctl({ imageMs: 3000 });
const order = { locale: "cn", mood: "unwind", strength: "light", spirits: ["gin"], skill: "beginner", style: "classic", notes: "" };
const r = await fetch(BASE + "/api/drinks", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9" }, body: JSON.stringify(order) });
const body = await r.json(); if (!r.ok) { console.log(r.status, JSON.stringify(body), s.log().slice(-900)); process.exit(1); }
const { data } = body;
await sleep(500); await s.stop(); await ctl({}); s = await startServer({ metrics: false }); const back = performance.now();
let row;
do { await sleep(500); [row] = await sql`select image_url from drinks where id = ${data.drink.id}`; } while (!row.image_url && performance.now() - back < 80_000);
console.log(JSON.stringify({ pourStatus: r.status, imageAfterRestart: row.image_url, secondsAfterRestart: Math.round((performance.now() - back) / 1000), upstream: await stats() }));
await s.stop(); await sql`delete from drinks where id not like 'seed-%'`; await sql`delete from rate_limits`; await sql.end();
