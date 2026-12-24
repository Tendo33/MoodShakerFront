// Browser load metrics, cold cache. Needs bench/serve.mjs running. Run: sed s/__OUT__/name/ bench/page-load.ego.js | ego-browser nodejs
const NAME = "ms-baseline-load";
const task = (await listTaskSpaces()).some((s) => s.name === NAME) ? await useTaskSpace(NAME) : await createTaskSpace(NAME);
const page = (await task.pages()).find((p) => p.label !== "p1") ?? (await task.newPage()); // p1 sits on chrome://newtab, which refuses CDP
const fs = await import("node:fs/promises");
const OUT = "/Users/simonsun/github_project/MoodShakerFront/bench/results/__OUT__.json";
const BASE = "http://127.0.0.1:3900";
const paths = ["/cn", "/en", "/cn/questions", "/cn/gallery", "/cn/cocktail/gin-tonic"];
const profiles = {
  desktop: { w: 1440, h: 900, mobile: false, cpu: 1, net: null },
  "mobile-4g-cpu4x": { w: 390, h: 844, mobile: true, cpu: 4, net: { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8 * 5, uploadThroughput: 750e3 / 8 } },
};
await page.cdp("Network.enable", {}); await page.cdp("Page.enable", {});
await page.cdp("Network.setCacheDisabled", { cacheDisabled: true });
await page.cdp("Page.addScriptToEvaluateOnNewDocument", { source: `window.__m={lcp:0,cls:0,long:0};new PerformanceObserver(l=>{for(const e of l.getEntries())__m.lcp=e.startTime}).observe({type:"largest-contentful-paint",buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)__m.cls+=e.value}).observe({type:"layout-shift",buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())__m.long+=Math.max(0,e.duration-50)}).observe({type:"longtask",buffered:true});` });
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const rows = [];
for (const [profile, p] of Object.entries(profiles)) {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: p.w, height: p.h, deviceScaleFactor: p.mobile ? 3 : 1, mobile: p.mobile });
  await page.cdp("Emulation.setCPUThrottlingRate", { rate: p.cpu });
  await page.cdp("Network.emulateNetworkConditions", p.net ?? { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  for (const path of paths) {
    const runs = [];
    for (let i = 0; i < 8; i++) {
      await page.goto(BASE + path);
      await new Promise((r) => setTimeout(r, 1200));
      const m = await page.evaluate(() => {
        const n = performance.getEntriesByType("navigation")[0];
        const by = {}; let count = 0;
        for (const r of performance.getEntriesByType("resource")) { count++; const k = /\.woff2/.test(r.name) ? "font" : /\.js/.test(r.name) ? "js" : /\.css/.test(r.name) ? "css" : /_next\/image|\.webp|\.png/.test(r.name) ? "img" : "other"; by[k] = (by[k] ?? 0) + r.transferSize; }
        return { ttfb: n.responseStart, fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0, lcp: __m.lcp, cls: __m.cls, tbt: __m.long, load: n.loadEventEnd, html: n.transferSize, count, by, heap: performance.memory?.usedJSHeapSize ?? 0 };
      });
      if (i) runs.push(m); // the first run warms the server's image cache
    }
    const g = (f) => Math.round(med(runs.map(f)) * 10) / 10;
    const kb = (k) => g((r) => (r.by[k] ?? 0) / 1024);
    const row = { profile, path, n: runs.length, ttfb: g((r) => r.ttfb), fcp: g((r) => r.fcp), lcp: g((r) => r.lcp), load: g((r) => r.load), tbt: g((r) => r.tbt), cls: Math.round(med(runs.map((r) => r.cls)) * 1e4) / 1e4, htmlKB: g((r) => r.html / 1024), jsKB: kb("js"), cssKB: kb("css"), fontKB: kb("font"), imgKB: kb("img"), requests: g((r) => r.count), heapMB: g((r) => r.heap / 2 ** 20) };
    rows.push(row); console.log(JSON.stringify(row));
  }
}
await fs.writeFile(OUT, JSON.stringify(rows, null, 1));
