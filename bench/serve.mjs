// Keeps the server under test running for the browser steps, with one private drink planted. node bench/serve.mjs <built checkout>
import { ctl, plant, sql, startServer } from "./lib.mjs";
await ctl({ chatMs: 12_000, imageMs: 4000 });
await sql`delete from drinks where id not like 'seed-%'`; await sql`delete from rate_limits`;
const s = await startServer(); const [d] = await plant(1);
await sql`update drinks set image_url = seed.image_url, thumbnail_url = seed.thumbnail_url from drinks seed where seed.id = 'seed-gin-tonic' and drinks.id = ${d.id}`;
console.log(JSON.stringify({ pid: s.child.pid, ...d }));
setInterval(() => {}, 1e6);
for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => s.stop().then(() => process.exit()));
