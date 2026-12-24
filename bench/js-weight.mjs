// Script and style bytes (gzip) each page asks for in its HTML. node bench/js-weight.mjs <built checkout>
import { gzipSync } from "node:zlib";
import { app, BASE, sql, startServer } from "./lib.mjs";
const s = await startServer({ metrics: false }); const out = {};
for (const p of ["/cn", "/cn/questions", "/cn/gallery", "/cn/cocktail/gin-tonic", "/cn/drink/none"]) {
  const html = await fetch(BASE + p).then((r) => r.text());
  const size = async (urls) => { let n = 0; for (const u of new Set(urls)) n += gzipSync(Buffer.from(await fetch(BASE + u).then((r) => r.arrayBuffer()))).length; return Math.round(n / 1024); };
  const tags = [...html.matchAll(/<script[^>]*src="([^"]+)"[^>]*>/g)].filter((m) => !/nomodule/i.test(m[0])).map((m) => m[1]);
  const css = [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)].map((m) => m[0].match(/href="([^"]+)"/)[1]);
  out[p] = { jsKB: await size(tags), cssKB: await size(css), htmlKB: Math.round(gzipSync(html).length / 1024) };
}
console.log(JSON.stringify({ app, pages: out }, null, 1)); await s.stop(); await sql.end();
