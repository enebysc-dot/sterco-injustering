import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const root = process.cwd();

async function copy(from, to) {
  await mkdir(path.dirname(to), { recursive: true });
  await copyFile(from, to);
}

const tessCore = path.dirname(require.resolve("tesseract.js-core/package.json"));
const tessDist = path.dirname(require.resolve("tesseract.js/package.json"));
const pdfBuild = path.join(path.dirname(require.resolve("pdfjs-dist/package.json")), "build");

const coreFiles = [
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-lstm.wasm",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm",
  "tesseract-core-relaxedsimd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm",
];

for (const file of coreFiles) {
  await copy(path.join(tessCore, file), path.join(root, "public/tesseract/core", file));
}
await copy(
  path.join(tessDist, "dist/worker.min.js"),
  path.join(root, "public/tesseract/worker.min.js"),
);
await copy(
  path.join(pdfBuild, "pdf.worker.min.mjs"),
  path.join(root, "public/pdfjs/pdf.worker.min.mjs"),
);

console.log("copy-ocr-assets: klart");
