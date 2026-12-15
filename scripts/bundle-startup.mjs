import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const esbuild = createRequire(require.resolve("tsx"))("esbuild");

await esbuild.build({
  entryPoints: ["scripts/migrate.ts", "scripts/seed.ts"],
  outdir: "dist-scripts",
  outExtension: { ".js": ".cjs" },
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
});
