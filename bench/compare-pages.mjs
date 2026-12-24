// Best of the runs per page, side by side. node bench/compare-pages.mjs head new …
import { existsSync, readFileSync } from "node:fs";
const versions = process.argv.slice(2); const at = {};
for (const v of versions) for (let r = 1; existsSync(new URL(`results/page-${v}-${r}.json`, import.meta.url)); r++)
  for (const row of JSON.parse(readFileSync(new URL(`results/page-${v}-${r}.json`, import.meta.url)))) ((at[`${row.profile} ${row.path}`] ??= {})[v] ??= []).push(row);
for (const [key, by] of Object.entries(at)) { console.log(key); for (const v of versions) if (by[v]) console.log("  ", v.padEnd(6), ...["ttfb", "fcp", "lcp", "load", "tbt", "cls", "jsKB", "imgKB", "fontKB", "requests"].map((k) => `${k} ${by[v].map((r) => r[k]).join("/")}`)); }
