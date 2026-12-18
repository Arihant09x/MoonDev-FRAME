import { spawn } from "node:child_process";
import { resolve } from "node:path";

const root = process.cwd();
const api = spawn(process.execPath, [resolve(root, "scripts/dev-api.mjs")], { cwd: root, stdio: "inherit", env: process.env });
const web = spawn(process.execPath, [resolve(root, "node_modules/vite/bin/vite.js"), "--config", "app/vite.config.ts", "--host", "0.0.0.0"], { cwd: root, stdio: "inherit", env: process.env });
const children = [api, web];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill("SIGTERM");
  process.exitCode = code;
  setTimeout(() => process.exit(code), 500);
}

for (const child of children) {
  child.on("error", (error) => { console.error("Could not start a FRAME development service:", error.message); stop(1); });
  child.on("exit", (code) => { if (!stopping) stop(code || 0); });
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
