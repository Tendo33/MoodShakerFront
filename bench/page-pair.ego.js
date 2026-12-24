// Phone, cold cache, the two servers of serve-pair.mjs loaded in turn, so that whatever else the machine does hits both.
const task = await useTaskSpace("ms-baseline-load"); const page = task.page("p2");
const fs = await import("node:fs/promises"); const RUNS = 15;
await page.cdp("Network.enable", {}); await page.cdp("Network.setCacheDisabled", { cacheDisabled: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
await page.cdp("Emulation.setCPUThrottlingRate", { rate: 4 });
await page.cdp("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1e6, uploadThroughput: 1e5 });
await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: `window.__m={lcp:0,long:0};new PerformanceObserver(l=>{for(const e of l.getEntries())__m.lcp=e.startTime}).observe({type:"largest-contentful-paint",buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())__m.long+=Math.max(0,e.duration-50)}).observe({type:"longtask",buffered:true});` });
const out = [];
for (const path of __PATHS__) {
  const got = { 3900: [], 3901: [] };
  for (let i = 0; i <= RUNS; i++) for (const port of i % 2 ? [3901, 3900] : [3900, 3901]) {
    await page.goto(`http://127.0.0.1:${port}${path}`); await new Promise((r) => setTimeout(r, 900));
    const m = await page.evaluate(() => ({ fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0, lcp: __m.lcp, tbt: __m.long, load: performance.getEntriesByType("navigation")[0].loadEventEnd }));
    if (i) got[port].push(m);
  }
  const q = (port, k, p) => Math.round(got[port].map((m) => m[k]).sort((a, b) => a - b)[Math.floor((RUNS - 1) * p)]);
  const row = { path, n: RUNS }; for (const k of ["fcp", "lcp", "tbt", "load"]) row[k] = { before: [q(3900, k, 0.25), q(3900, k, 0.5), q(3900, k, 0.75)], after: [q(3901, k, 0.25), q(3901, k, 0.5), q(3901, k, 0.75)] };
  out.push(row); console.log(JSON.stringify(row));
}
await fs.writeFile("/Users/simonsun/github_project/MoodShakerFront/bench/results/__OUT__.json", JSON.stringify(out, null, 1));
