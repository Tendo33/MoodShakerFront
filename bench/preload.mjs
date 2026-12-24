// Loaded into the server under test. Sends R2 traffic to the mock and records memory, CPU and event-loop delay.
import { appendFileSync } from "node:fs";
import { monitorEventLoopDelay } from "node:perf_hooks";
const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : (input.url ?? String(input));
  if (!/\.r2\.cloudflarestorage\.com\//.test(url)) return real(input, init);
  if (!(input instanceof Request)) return real(url.replace(/^https:\/\/[^/]+/, "http://127.0.0.1:56000"), init);
  const req = input;
  const body = req.method === "PUT" ? await req.arrayBuffer() : undefined;
  return real(url.replace(/^https:\/\/[^/]+/, "http://127.0.0.1:56000"), { method: req.method, body, signal: init?.signal ?? req.signal });
};
const file = process.env.METRICS_FILE;
if (file) {
  const h = monitorEventLoopDelay({ resolution: 5 }); h.enable();
  setInterval(() => {
    const m = process.memoryUsage(), c = process.cpuUsage();
    appendFileSync(file, JSON.stringify({ t: Date.now(), rss: m.rss, heap: m.heapUsed, ext: m.external, cpu: (c.user + c.system) / 1e3, lagMax: h.max / 1e6 }) + "\n");
    h.reset();
  }, 100).unref();
}
