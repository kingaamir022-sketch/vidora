#!/usr/bin/env node
/**
 * Vidora — copy the vendored MediaPipe Selfie Segmentation runtime into
 * public/mediapipe/ at build time (Phase 7, P7-SEGMENT).
 *
 * The @mediapipe/selfie_segmentation npm package ships the JS loader, the
 * TFLite models and the WASM runtimes. Those files are binaries, so they
 * cannot ride the text-only GitHub push — but `npm ci` installs the
 * package on every builder (Pages, CI, EXE runner), so copying them here
 * at build time puts them in dist/ with no binary push needed. Same
 * pattern as scripts/unzip-media.mjs and scripts/build-gifs.mjs.
 *
 * NEVER fails the build: any problem only warns (the person-mask
 * feature then reports "segmentation files missing" at runtime and the
 * body effects fall back to the whole-frame approximation).
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'node_modules', '@mediapipe', 'selfie_segmentation');
const OUT = join(ROOT, 'public', 'mediapipe');
const WANTED = [
  'selfie_segmentation.js',
  'selfie_segmentation.tflite',
  'selfie_segmentation_landscape.tflite',
  'selfie_segmentation.binarypb',
  'selfie_segmentation_solution_wasm_bin.js',
  'selfie_segmentation_solution_wasm_bin.wasm',
  'selfie_segmentation_solution_simd_wasm_bin.js',
  'selfie_segmentation_solution_simd_wasm_bin.wasm',
  'selfie_segmentation_solution_simd_wasm_bin.data',
];

try {
  if (!existsSync(SRC)) {
    console.warn('[vidora] copy-mediapipe: @mediapipe/selfie_segmentation not installed — person segmentation files missing');
    process.exit(0);
  }
  mkdirSync(OUT, { recursive: true });
  let copied = 0;
  for (const name of WANTED) {
    const from = join(SRC, name);
    if (!existsSync(from)) {
      console.warn(`[vidora] copy-mediapipe: missing ${name} — skipping`);
      continue;
    }
    copyFileSync(from, join(OUT, name));
    copied += 1;
  }
  console.log(`[vidora] copy-mediapipe: ${copied}/${WANTED.length} files in public/mediapipe/`);
} catch (err) {
  console.warn(`[vidora] copy-mediapipe: ${err?.message ?? err} — continuing without person segmentation files`);
}
