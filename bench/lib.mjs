import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
export const PORT = 3900, BASE = `http://127.0.0.1:${PORT}`, MOCK = "http://127.0.0.1:56000";
export const DB = "postgresql://bench@127.0.0.1:55432/ms_base";
export const app = process.argv[2];
export const postgres = createRequire(app + "/package.json")("postgres");
export const sql = postgres(DB, { max: 4, prepare: false });
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? +s[Math.min(s.length - 1, Math.ceil(s.length * p) - 1)].toFixed(1) : null; };
export const METRICS = "/tmp/ms-bench/log/metrics.jsonl";
// Every variable the app reads is set here, so nothing can reach the real database, bucket or model.
export const env = {
  PATH: process.env.PATH, NODE_ENV: "production", PORT: String(PORT), HOSTNAME: "127.0.0.1", LC_ALL: "C", NEXT_TELEMETRY_DISABLED: "1",
  DATABASE_URL: DB, OPENAI_BASE_URL: MOCK + "/v1", OPENAI_API_KEY: "mock", OPENAI_MODEL: "mock",
  IMAGE_PROVIDER: "openai", IMAGE_API_URL: MOCK + "/v1/images/generations", IMAGE_API_KEY: "mock", IMAGE_MODEL: "mock",
  R2_ACCOUNT_ID: "mock", R2_ACCESS_KEY_ID: "mock", R2_SECRET_ACCESS_KEY: "mock", R2_BUCKET: "mock", R2_PUBLIC_BASE_URL: "https://img.mock.test",
  SITE_URL: BASE, TRUSTED_PROXY_HOPS: "1", TRUST_CLOUDFLARE: "false",
};
export async function startServer({ metrics = true, extra = {} } = {}) {
  if (metrics) rmSync(METRICS, { force: true });
  const cwd = app + "/.next/standalone";
  const t0 = performance.now();
  const child = spawn("node", [...(readFileSync(app + "/scripts/docker-entrypoint.sh", "utf8").match(/--max-semi-space-size=\d+/) ?? []), "--import", new URL("./preload.mjs", import.meta.url).pathname, "server.js"], { cwd, env: { ...env, ...JSON.parse(process.env.BENCH_ENV ?? "{}"), ...extra, ...(metrics && { METRICS_FILE: METRICS }) }, stdio: ["ignore", "pipe", "pipe"] });
  process.once("exit", () => child.kill("SIGKILL")); // never leave a server on the port
  let log = ""; child.stdout.on("data", (d) => (log += d)); child.stderr.on("data", (d) => (log += d));
  for (;;) { try { if ((await fetch(BASE + "/api/health")).ok) break; } catch {} if (child.exitCode !== null) throw new Error(log); await sleep(5); }
  return { child, readyMs: performance.now() - t0, log: () => log, stop: () => new Promise((r) => { if (child.exitCode !== null || child.signalCode) return r(); child.once("exit", r); child.kill("SIGKILL"); }) };
}
export const metrics = (since = 0) => existsSync(METRICS) ? readFileSync(METRICS, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((m) => m.t >= since) : [];
export const ctl = (c) => fetch(MOCK + "/__ctl", { method: "POST", body: JSON.stringify(c) });
export const stats = async () => (await fetch(MOCK + "/__stats")).json();
export const ip = () => Array.from(randomBytes(4)).join(".");
export async function plant(n) {
  const rows = [];
  for (let i = 0; i < n; i++) { const id = "b" + randomBytes(6).toString("hex"), token = randomBytes(12).toString("hex"); rows.push({ id, token }); }
  for (const { id, token } of rows) await sql`insert into drinks (id, edit_token_hash, "order", recipe, base_spirit, mood, alcohol_level, flavor_profiles)
    select ${id}, ${createHash("sha256").update(token).digest("hex")}, "order", recipe, base_spirit, mood, alcohol_level, flavor_profiles from drinks where id = 'seed-gin-tonic'`;
  return rows;
}
// Connections the kernel refused before the server saw them (macOS holds 128 in line); sent again and counted.
export const refused = { count: 0 };
export async function photograph({ id, token }, { timeout = 60_000, ifMissing = false } = {}) {
  const t = performance.now();
  let watch = false; // told "still being made": ask again every 3 s, as the page does
  for (let tries = 0; ; tries++) try {
    const r = await fetch(`${BASE}/api/drinks/${id}/image`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip() }, body: JSON.stringify({ editToken: token, ...(ifMissing && { ifMissing }), ...(watch && { watch }) }), signal: AbortSignal.timeout(timeout) });
    const j = await r.json();
    if (r.ok && j.data?.photoPending && performance.now() - t < timeout) { watch = true; await sleep(3000); continue; }
    return { ok: r.ok && !!j.data?.imageUrl, status: r.status, ms: performance.now() - t };
  } catch (e) {
    if (e.cause?.code === "ECONNRESET" && performance.now() - t < 1000 && tries < 5) { refused.count++; await sleep(50); continue; }
    return { ok: false, status: e.cause?.code ?? e.name, ms: performance.now() - t };
  }
}
export async function pool(items, n, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } })); return out; }
