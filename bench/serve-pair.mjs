// Two builds side by side, for page-pair.ego.js: <checkout a> on 3900, <checkout b> on 3901.
import { spawn } from "node:child_process";
import { env, postgres } from "./lib.mjs";
void postgres;
const kids = [process.argv[2], process.argv[3]].map((app, i) => spawn("node", ["--import", new URL("./preload.mjs", import.meta.url).pathname, "server.js"], { cwd: app + "/.next/standalone", env: { ...env, PORT: String(3900 + i), SITE_URL: `http://127.0.0.1:${3900 + i}` }, stdio: "ignore" }));
for (const signal of ["SIGTERM", "SIGINT", "exit"]) process.once(signal, () => { for (const kid of kids) kid.kill("SIGKILL"); process.exit(); });
console.log(kids.map((k) => k.pid).join(" "));
setInterval(() => {}, 1e6);
