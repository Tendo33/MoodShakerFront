// Same pages, same states, same viewports before and after. __OUT__, __ID__ and __TOKEN__ are filled in by the shell.
const NAME = "ms-baseline-load";
const task = await useTaskSpace(NAME);
const pages = await task.pages();
const page = pages.find((p) => p.label !== "p1") ?? (await task.newPage());
const OUT = "__OUT__", BASE = "http://127.0.0.1:3900";
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
await page.cdp("Network.enable", {});
await page.cdp("Emulation.setCPUThrottlingRate", { rate: 1 });
await page.cdp("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
const notes = [];
for (const [vp, w, h, mobile] of [["desktop", 1440, 900, false], ["mobile", 390, 844, true]]) {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile });
  const shot = async (name, full = false) => {
    await pause(700);
    const { data } = await page.cdp("Page.captureScreenshot", { format: "webp", quality: 82, captureBeyondViewport: full, ...(full && { clip: { x: 0, y: 0, width: w, height: Math.min(6000, await page.evaluate(() => document.documentElement.scrollHeight)), scale: 1 } }) });
    await (await import("node:fs/promises")).writeFile(`${OUT}/${vp}-${name}.webp`, Buffer.from(data, "base64"));
  };
  const step = async (name, fn) => { try { await fn(); await shot(name); } catch (e) { notes.push(`${vp} ${name}: ${String(e.message).slice(0, 160)}`); } };
  const go = (p) => page.goto(BASE + p);
  await step("home", () => go("/cn")); await shot("home-full", true);
  await step("home-mood-blue", async () => { await page.evaluate(() => [...document.querySelectorAll(".mood-word")][2].click()); });
  await step("home-en", () => go("/en"));
  await step("search", async () => { await go("/cn"); await page.evaluate(() => document.querySelector('nav button[aria-label*="搜"]').click()); });
  await step("my-bar", async () => { await go("/cn"); await page.evaluate(() => document.querySelectorAll("header nav button")[0].click()); });
  await step("order", () => go("/cn/questions?mood=unwind"));
  await step("gallery", () => go("/cn/gallery")); await shot("gallery-full", true);
  await step("cocktail", () => go("/cn/cocktail/gin-tonic")); await shot("cocktail-full", true);
  await step("missing", () => go("/cn/drink/doesnotexist"));
  await step("private-drink", async () => {
    await page.evaluate(({ id, editToken }) => localStorage.setItem("moodshaker:drinks", JSON.stringify([{ id, editToken, name: { cn: "金汤力", en: "Gin & Tonic" }, createdAt: "2026-12-24T00:00:00.000Z" }])), { id: "__ID__", editToken: "__TOKEN__" });
    await go("/cn/drink/__ID__"); await page.waitForSelector("h1[tabindex]", { timeout: 8000 });
  });
  await shot("private-drink-full", true);
  await step("pouring-6s", async () => { await go("/cn/questions?mood=unwind"); await page.click('button[type="submit"]'); await page.waitForURL(/\/drink\//, { timeout: 8000 }); await pause(6000); });
  await page.evaluate(() => localStorage.clear());
}
// Retained heap after a forced collection, over repeated visits: a leak would climb.
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto(BASE + "/cn"); const heap = [];
for (let i = 0; i < 6; i++) {
  await page.evaluate(() => [...document.querySelectorAll(".mood-word")].forEach((b) => b.click())); await pause(400);
  await page.cdp("HeapProfiler.collectGarbage", {}); heap.push(+((await page.cdp("Runtime.getHeapUsage", {})).usedSize / 2 ** 20).toFixed(1));
}
console.log(JSON.stringify({ notes, heapAfterGcMB: heap }));
