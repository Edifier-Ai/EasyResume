#!/usr/bin/env node
import { createRequire } from "node:module";
import { cp, mkdir, readdir } from "node:fs/promises";
import { dirname, resolve, join } from "node:path";

// Copy from lockfile-pinned packages, never fetch executable code at runtime.
const require = createRequire(import.meta.url);
const tesseractRoot = dirname(require.resolve("tesseract.js/package.json"));
const tesseractRequire = createRequire(join(tesseractRoot, "package.json"));
const coreRoot = dirname(tesseractRequire.resolve("tesseract.js-core/package.json"));
const output = resolve("public/ocr");
await mkdir(join(output, "core"), { recursive: true });
await mkdir(join(output, "lang"), { recursive: true });
await cp(join(tesseractRoot, "dist/worker.min.js"), join(output, "worker.min.js"));
await cp(join(tesseractRoot, "dist/worker.min.js.LICENSE.txt"), join(output, "worker.min.js.LICENSE.txt"));
for (const file of await readdir(coreRoot)) {
  if (/^tesseract-core(?:-(?:simd|relaxedsimd))?-lstm\.wasm(?:\.js)?$/.test(file)) {
    await cp(join(coreRoot, file), join(output, "core", file));
  }
}
await cp(join(coreRoot, "LICENSE"), join(output, "core/LICENSE"));
for (const language of ["chi_sim", "eng"]) {
  const root = dirname(require.resolve(`@tesseract.js-data/${language}/package.json`));
  await cp(join(root, `4.0.0_best_int/${language}.traineddata.gz`), join(output, "lang", `${language}.traineddata.gz`));
  await cp(join(root, "README.md"), join(output, "lang", `${language}.README.md`));
  await cp(join(root, "package.json"), join(output, "lang", `${language}.package.json`));
}
console.log("Prepared same-origin OCR worker, WebAssembly and Chinese/English language assets");
