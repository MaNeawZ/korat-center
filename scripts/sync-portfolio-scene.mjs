import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const packageRoot = path.dirname(require.resolve("@designcodeio/threeui/package.json"));
const manifest = JSON.parse(await readFile(new URL("./portfolio-scene-assets.json", import.meta.url), "utf8"));
const installed = JSON.parse(await readFile(path.join(packageRoot, "package.json"), "utf8"));
if (installed.version !== manifest.version) throw new Error("Review the ThreeUI source revision before updating its assets.");

// Verify every byte before copying anything into the app's public directory.
for (const file of manifest.files) {
  const source = path.join(packageRoot, "lib-dist/assets", file.path.slice("public/".length));
  const bytes = await readFile(source);
  if (bytes.length !== file.bytes || createHash("sha256").update(bytes).digest("hex") !== file.sha256) {
    throw new Error(`ThreeUI source mismatch: ${file.path}`);
  }
}
for (const file of manifest.files) {
  const destination = path.join(root, file.path);
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(path.join(packageRoot, "lib-dist/assets", file.path.slice("public/".length)), destination);
}
const notices = path.join(root, "public/landing-pages/threeui-notices");
await mkdir(notices, { recursive: true });
for (const file of ["LICENSE", "ASSET-LICENSES.md", "FONT-LICENSES.md", "THIRD_PARTY_NOTICES.md"]) {
  await copyFile(path.join(packageRoot, file), path.join(notices, file));
}
console.log(`Verified and copied ${manifest.files.length} original ThreeUI files, plus their license notices.`);
