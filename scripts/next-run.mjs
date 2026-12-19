import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const mode = process.argv[2] || "dev";
const extraArgs = process.argv.slice(3);

const env = { ...process.env };
const args = [mode];

// On Windows machines where Application Control blocks native .node binaries,
// fall back cleanly to the installed @next/swc-wasm-nodejs + webpack mode.
if (process.platform === "win32") {
  let nativeBlocked = false;
  try {
    require("@next/swc-win32-x64-msvc");
  } catch {
    nativeBlocked = true;
  }

  if (nativeBlocked) {
    env.NEXT_TEST_WASM_DIR = path.resolve("node_modules/@next/swc-wasm-nodejs");
    if ((mode === "dev" || mode === "build") && !extraArgs.includes("--webpack")) {
      args.push("--webpack");
    }
  }
}

args.push(...extraArgs);

const nextBin = require.resolve("next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, ...args], {
  stdio: "inherit",
  env,
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
