import { mkdirSync, readdirSync, copyFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { execSync } from "node:child_process";

const root = resolve(import.meta.dirname, "..");
const releaseDir = join(root, "release");
mkdirSync(releaseDir, { recursive: true });

let targetDir = process.env.CARGO_TARGET_DIR;
if (!targetDir) {
  try {
    const out = execSync("cargo metadata --format-version 1 --no-deps", {
      cwd: join(root, "src-tauri"),
      encoding: "utf8",
    });
    targetDir = JSON.parse(out).target_directory;
  } catch {
    targetDir = join(root, "src-tauri", "target");
  }
}

const bundleDir = join(targetDir, "release", "bundle");
for (const sub of ["nsis", "msi"]) {
  const dir = join(bundleDir, sub);
  if (!existsSync(dir)) continue;
  for (const file of readdirSync(dir)) {
    if (file.startsWith("Timely") && (file.endsWith(".exe") || file.endsWith(".msi"))) {
      const src = join(dir, file);
      const dest = join(releaseDir, file);
      copyFileSync(src, dest);
      console.log(`Copied ${file} -> ${dest}`);
    }
  }
}
