/**
 * Build the standalone Agora Office Vite app and publish it inside the portal
 * at public/office-app. The portal then serves the suite from its own origin,
 * so the Office link works without a second dev server or deployment.
 *
 * Usage:
 *   npm run office:sync
 *
 * The office source defaults to the sibling checkout used in development:
 *   ../agora suite/agora-office
 * Override it with AGORA_OFFICE_DIR when the checkout lives elsewhere.
 */
import { cpSync, existsSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const portalRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const officeDir = process.env.AGORA_OFFICE_DIR
  ? path.resolve(process.env.AGORA_OFFICE_DIR)
  : path.resolve(portalRoot, "..", "agora suite", "agora-office");
const target = path.join(portalRoot, "public", "office-app");

if (!existsSync(path.join(officeDir, "package.json"))) {
  console.error(`Office source not found at:\n  ${officeDir}`);
  console.error("Set AGORA_OFFICE_DIR to the agora-office checkout and retry.");
  process.exit(1);
}

console.log(`Building Agora Office in ${officeDir}`);
const build = spawnSync("npm run build", {
  cwd: officeDir,
  stdio: "inherit",
  shell: true,
});

if (build.status !== 0) {
  console.error("Office build failed; public/office-app was left untouched.");
  process.exit(build.status ?? 1);
}

const dist = path.join(officeDir, "dist");
if (!existsSync(path.join(dist, "index.html"))) {
  console.error(`Expected a built index.html in ${dist}`);
  process.exit(1);
}

rmSync(target, { recursive: true, force: true });
cpSync(dist, target, { recursive: true });
console.log(`Published Office build to ${target}`);
