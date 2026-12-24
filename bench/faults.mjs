// Faults and illegal input on the image route. node bench/faults.mjs <built checkout>
import net from "node:net";
import { app, BASE, ctl, DB, ip, photograph, plant, pct, sleep, sql, startServer, stats } from "./lib.mjs";
const out = { app };
const note = (k, v) => { out[k] = v; console.error(k, JSON.stringify(v)); };
const clean = async () => { await sql`delete from drinks where id not like 'seed-%'`; await sql`delete from rate_limits`; };
const codes = (rs) => rs.reduce((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {});
const picture = async (id) => (await sql`select image_url from drinks where id = ${id}`)[0]?.image_url ?? null;
async function until(check, ms) { const t = performance.now(); while (performance.now() - t < ms) { if (await check()) return Math.round(performance.now() - t); await sleep(100); } return null; }

let s = await startServer({ metrics: false });

// 1. Illegal input: refused with the same 4xx, nothing sent to the model.
await ctl({});
const [d] = await plant(1);
const send = async (body, { path = d.id, type = "application/json", origin } = {}) => {
  const r = await fetch(`${BASE}/api/drinks/${path}/image`, { method: "POST", headers: { ...(type && { "content-type": type }), "x-forwarded-for": ip(), ...(origin && { origin }) }, body });
  return r.status;
};
const j = JSON.stringify;
note("illegal", {
  notJson: await send("{"), empty: await send(""), array: await send("[]"), nul: await send("null"), noToken: await send("{}"), tokenNumber: await send(j({ editToken: 5 })),
  tokenLong: await send(j({ editToken: "x".repeat(5000) })), tokenWrong: await send(j({ editToken: "wrong" })), tokenNulByte: await send(j({ editToken: "a\u0000b" })),
  flagNotBoolean: await send(j({ editToken: d.token, ifMissing: "yes" })), huge: await send(j({ editToken: "x", pad: "x".repeat(3e6) })),
  otherOrigin: await send(j({ editToken: d.token }), { origin: "https://evil.example" }), idUnknown: await send(j({ editToken: d.token }), { path: "nope" }),
  idSql: await send(j({ editToken: d.token }), { path: encodeURIComponent("' or 1=1 --") }), idLong: await send(j({ editToken: d.token }), { path: "x".repeat(3000) }), idNulByte: await send(j({ editToken: d.token }), { path: "a%00b" }),
  modelCalls: (await stats()).image,
});

// 2. The model answers 200 with something that is no picture; the next try works.
const dirty = {};
for (const imageBad of ["html", "empty", "nodata", "text", "truncated", "offsite"]) {
  const [x] = await plant(1);
  await ctl({ imageBad }); const broken = await photograph(x);
  await ctl({}); const again = await photograph(x);
  dirty[imageBad] = [broken.status, again.status];
}
note("badPicture", dirty);

// 3. One request in ten to the model never answers.
await ctl({ imageMs: 200, imageHang: 0.1 });
let rows = await plant(60);
let t = performance.now();
const hung = await Promise.all(rows.map((r) => photograph(r, { timeout: 200_000 })));
const hangStats = await stats();
await ctl({});
const later = await Promise.all((await plant(20)).map((r) => photograph(r)));
let pictures = 0; for (const r of rows) if (await picture(r.id)) pictures++;
note("modelHangs10pct", { answers: codes(hung), pictures, of: 60, model: hangStats.image, wallS: Math.round((performance.now() - t) / 1000), healthyMs: Math.round(pct(hung.filter((r) => r.ok).map((r) => r.ms), 0.95) ?? 0), afterwards: codes(later) });

// 4. Every caller hangs up at once; the pictures are finished all the same.
await ctl({ imageMs: 1000 });
rows = await plant(20);
await Promise.all(rows.map((r) => photograph(r, { timeout: 300 })));
await sleep(8000);
pictures = 0; for (const r of rows) if (await picture(r.id)) pictures++;
note("callersHangUp", { pictures, of: 20, model: (await stats()).image });

// 5. A polite stop (SIGTERM, as a deployment does) in the middle of photographs.
await clean(); await ctl({ imageMs: 3000 });
rows = await plant(5);
const asked = rows.map((r) => photograph(r, { timeout: 20_000 }));
await sleep(700); s.child.kill("SIGTERM");
const stopped = await Promise.all(asked);
const gone = await until(() => s.child.exitCode !== null || s.child.signalCode, 20_000);
pictures = 0; for (const r of rows) if (await picture(r.id)) pictures++;
note("sigterm", { answers: codes(stopped), pictures, of: 5, exitAfterMs: gone });
await s.stop();

// 6. Two processes asked for the same drink at the same moment.
await clean();
s = await startServer({ metrics: false });
const second = await startServer({ metrics: false, extra: { PORT: "3901" } });
await until(async () => (await fetch("http://127.0.0.1:3901/api/health").catch(() => ({}))).ok, 10_000);
await ctl({ imageMs: 1000 });
rows = await plant(10);
await Promise.all(rows.flatMap((r) => [photograph(r), fetch(`http://127.0.0.1:3901/api/drinks/${r.id}/image`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip() }, body: j({ editToken: r.token }) }).then((x) => x.text())]));
await sleep(3000);
const two = await stats();
note("twoProcesses", { drinks: 10, modelCalls: two.image, filesWritten: two.objects, filesDeleted: two.del });
await second.stop(); await s.stop();

// 7. The database goes away for 5 s while pictures are being made.
await clean();
const target = new URL(DB); const live = new Set(); let down = false;
const proxy = net.createServer((c) => {
  if (down) return c.destroy();
  const u = net.connect(+target.port, target.hostname); live.add(c).add(u);
  for (const [a, b] of [[c, u], [u, c]]) { a.on("error", () => {}); a.on("close", () => { live.delete(a); b.destroy(); }); a.pipe(b); }
}).listen(55433, "127.0.0.1");
s = await startServer({ metrics: false, extra: { DATABASE_URL: DB.replace("55432", "55433") } });
await ctl({ imageMs: 2000 });
rows = await plant(10);
const during = rows.map((r) => photograph(r, { timeout: 60_000 }));
await sleep(800); down = true; for (const c of live) c.destroy();
await sleep(500);
const blind = await photograph(rows[0], { timeout: 4000 });
await sleep(4500); down = false;
const answers = await Promise.all(during);
await ctl({});
const [fresh] = await plant(1);
const recovered = await photograph(fresh, { timeout: 20_000 });
const retry = await Promise.all(rows.map((r) => photograph(r, { timeout: 60_000 })));
pictures = 0; for (const r of rows) if (await picture(r.id)) pictures++;
note("databaseGone5s", { answers: codes(answers), askedWhileGone: blind.status, firstAfterwards: recovered.status, retry: codes(retry), pictures, of: 10, serverAlive: s.child.exitCode === null });
await s.stop(); proxy.close(); for (const c of live) c.destroy();

await clean(); await ctl({});
console.log(JSON.stringify(out, null, 1));
await sql.end(); process.exit(0);
