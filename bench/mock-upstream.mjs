// Stand-in for the chat model, the image model and R2. No cost, no real data. Port 56000.
// Fault injection: POST /__ctl with any of the fields in `cfg`; GET /__stats reads and resets counters.
import http from "node:http";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const app = process.argv[2]; // built checkout, for sharp and a real drink photograph
const sharp = createRequire(app + "/package.json")("sharp");
const png = await sharp(readFileSync(app + "/public/drinks/gin-tonic-07d1d429.webp")).png().toBuffer();
const imageBody = Buffer.from(JSON.stringify({ data: [{ b64_json: png.toString("base64") }] }));
const b64 = (b) => JSON.stringify({ data: [{ b64_json: b.toString("base64") }] });
// Answers with status 200 that hold no usable picture.
const bad = { html: "<html>gateway</html>", empty: "{}", nodata: JSON.stringify({ data: [] }), text: b64(Buffer.from("not a picture")), truncated: b64(png.subarray(0, 4000)), offsite: JSON.stringify({ data: [{ url: "https://evil.example/x.png" }] }) };
const draft = JSON.stringify(JSON.parse(readFileSync(new URL("./draft.json", import.meta.url), "utf8")));
const defaults = { imageMs: 0, imageFail: 0, imageHang: 0, imageCap: Infinity, putMs: 0, putFail: 0, putHang: 0, chatMs: 0, imageBad: null };
let cfg = { ...defaults };
const fresh = () => ({ image: 0, imageNow: 0, imagePeak: 0, image429: 0, image5xx: 0, put: 0, put5xx: 0, del: 0, chat: 0, objects: 0 });
let st = fresh();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Deterministic failures, so a before/after pair sees the same sequence.
let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
http.createServer(async (req, res) => {
  const chunks = [];
  try { for await (const c of req) chunks.push(c); } catch { return; }
  const json = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  if (req.url === "/__ctl") { cfg = { ...defaults, ...JSON.parse(Buffer.concat(chunks)) }; if (cfg.imageCap === null) cfg.imageCap = Infinity; seed = 42; st = fresh(); return json(200, {}); }
  if (req.url === "/__stats") { return json(200, st); }
  if (req.url.endsWith("/images/generations")) {
    st.image++; st.imageNow++; st.imagePeak = Math.max(st.imagePeak, st.imageNow);
    let left = false; const leave = () => { if (!left) { left = true; st.imageNow--; } };
    res.on("close", leave);
    if (st.imageNow > cfg.imageCap) { st.image429++; return json(429, { error: "busy" }); }
    if (rnd() < cfg.imageHang) return;
    await wait(cfg.imageMs);
    if (rnd() < cfg.imageFail) { st.image5xx++; return json(503, { error: "down" }); }
    if (cfg.imageBad) { res.writeHead(200, { "content-type": "application/json" }); return res.end(bad[cfg.imageBad]); }
    res.writeHead(200, { "content-type": "application/json", "content-length": imageBody.length });
    return res.end(imageBody);
  }
  if (req.url.endsWith("/chat/completions")) {
    st.chat++;
    if (!JSON.parse(Buffer.concat(chunks)).stream) { await wait(cfg.chatMs); return json(200, { choices: [{ message: { content: draft }, finish_reason: "stop" }] }); }
    res.writeHead(200, { "content-type": "text/event-stream" });
    const parts = draft.match(/.{1,12}/gsu);
    for (const p of parts) { res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`); if (cfg.chatMs) await wait(cfg.chatMs / parts.length); }
    return res.end(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`);
  }
  if (req.method === "PUT") {
    st.put++;
    if (rnd() < cfg.putHang) return;
    await wait(cfg.putMs);
    if (rnd() < cfg.putFail) { st.put5xx++; res.writeHead(503); return res.end(); }
    st.objects++; res.writeHead(200); return res.end();
  }
  if (req.method === "DELETE") { st.del++; res.writeHead(204); return res.end(); }
  res.writeHead(404); res.end();
}).listen(56000, "127.0.0.1", () => console.log("mock ready", png.length));
