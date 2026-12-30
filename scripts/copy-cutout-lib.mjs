// Puts the libraries of the background remover next to its model (public/cutout). Runs before dev and build.
import fs from "node:fs";

const from = "node_modules/onnxruntime-web/dist/";
const to = "public/cutout/lib/";
fs.mkdirSync(to, { recursive: true });
for (const name of ["ort-wasm-simd-threaded", "ort-wasm-simd-threaded.asyncify"]) {
  for (const type of ["mjs", "wasm"]) fs.copyFileSync(`${from}${name}.${type}`, `${to}${name}.${type}`);
}
fs.copyFileSync("node_modules/@techstark/opencv-js/dist/opencv.js", `${to}opencv.js`);
