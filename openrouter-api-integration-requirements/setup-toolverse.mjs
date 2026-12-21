import {
  existsSync,
  statSync,
  readFileSync,
  mkdtempSync,
  copyFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
function run(command, ...args) {
  console.log("Checking:", command, args[0]);
  const r = spawnSync(command, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (r.error || r.status !== 0)
    throw Error(`${command} ${args[0]} failed. Review the output above.`);
}
try {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 19))
    throw Error("Use Node.js 22.19 or newer.");
  run("npm", "--version");
  const files = [
    "README.md",
    "TEST-REPORT.md",
    ".env.example",
    ".gitignore",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "eslint.config.mjs",
    "next.config.ts",
    "postcss.config.mjs",
    "drizzle.config.ts",
    "vercel.json",
    "src/db/index.ts",
    "src/db/schema.ts",
    "src/app/page.tsx",
    "src/app/layout.tsx",
    "src/app/process.ts",
    "src/app/globals.css",
    "src/app/workspace.tsx",
    "src/app/catalog.ts",
    "src/app/api/health/route.ts",
    "src/app/api/ai/route.ts",
    "src/app/api/ai/providers.ts",
    "public/cube.webp",
    "public/ring.webp",
    "public/model/model.json",
    "public/model/group1-shard1of1.bin",
    "public/model/tfjs-backend-wasm.wasm",
    "public/model/tfjs-backend-wasm-simd.wasm",
    "public/model/LICENSE.txt",
    "public/model/WASM-LICENSE.txt",
    "worker/index.mjs",
    "worker/wrangler.toml",
    "tests/core.test.mjs",
    "tests/browser.mjs",
  ];
  for (const file of files)
    if (!existsSync(file) || !statSync(file).size)
      throw Error("Missing or empty: " + file);
  for (const file of [
    "package.json",
    "package-lock.json",
    "vercel.json",
    "public/model/model.json",
  ])
    JSON.parse(readFileSync(file, "utf8"));
  console.log("Project files verified.");
  if (process.argv.includes("--browser")) {
    const temp = mkdtempSync(join(tmpdir(), "toolverse-tests-"));
    const script = join(temp, "browser.mjs");
    copyFileSync("tests/browser.mjs", script);
    run(
      "npm",
      "install",
      "--prefix",
      temp,
      "--no-save",
      "playwright-core@1.66.1",
      "@sparticuz/chromium@158.0.1",
    );
    run(process.execPath, script);
  } else {
    run("npm", "ci", "--include=dev");
    run("npm", "run", "lint");
    run("npm", "exec", "--", "next", "typegen");
    run("npm", "run", "typecheck");
    run(
      process.execPath,
      "--experimental-strip-types",
      "--test",
      "tests/core.test.mjs",
    );
    run("npm", "run", "build");
  }
  console.log(
    "Verification passed. Remote inference still requires server credentials.",
  );
} catch (e) {
  console.error("Setup stopped:", e.message);
  process.exitCode = 1;
}
