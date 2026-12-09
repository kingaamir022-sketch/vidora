'use strict';
// Pure AI helpers for Vexora's offline AI engines (Phase 7, v1.0.22).
//
// No Electron imports here on purpose: electron/main.cjs requires this
// file, and the unit tests require it too (vitest, node env, via
// createRequire). Every function is pure and side-effect free, except
// the resolve*Candidates functions which only build ordered candidate
// lists — the caller probes each candidate.
//
// Engines (all offline, all optional — a missing engine degrades
// honestly, never breaks the build or the app):
// - Vosk (Apache-2.0) — speech-to-text. The `vosk` npm package bundles
//   libvosk for win/linux/mac in its tarball (no download at install);
//   only its ffi-napi dependency needs a prebuilt binary / rebuild.
//   The model (vosk-model-small-en-us-0.15) is downloaded at build time
//   on the EXE runner and shipped via extraResources.
// - Piper (MIT) — text-to-speech. No npm package: the standalone piper
//   binary is downloaded at build time on the EXE runner, with the
//   voice ONNX + JSON from rhasspy/piper-voices.
// - MediaPipe Selfie Segmentation (Apache-2.0) — person mask. Runs in
//   the renderer (see src/lib/personMask.ts); nothing about it lives
//   here.
//
// Audio flow (no file paths anywhere): the renderer decodes the clip's
// audio and resamples it to 16 kHz mono PCM (see src/lib/aiEngines.ts),
// then sends the PCM bytes to main, which feeds them to the recogniser.
// Narration comes back as WAV bytes the renderer imports as a File.

const PIPER_VOICE_ID = 'en_US-lessac-medium';
const PIPER_VOICE_LABEL = 'Lessac (US English)';
const PIPER_SAMPLE_RATE = 22050;
const VOSK_SAMPLE_RATE = 16000;
const MAX_CHUNK = 800;

/** Split text into sentences, then into <= MAX_CHUNK pieces (port of tools/narrate.py split_sentences). */
function splitSentences(text, maxChunk = MAX_CHUNK) {
  const parts = text.split(/(?<=[.!?])\s+/);
  const chunks = [];
  for (let p of parts) {
    p = (p || '').trim();
    if (!p) continue;
    while (p.length > maxChunk) {
      let cut = p.lastIndexOf(' ', maxChunk);
      if (cut <= 100) cut = maxChunk;
      chunks.push(p.slice(0, cut).trim());
      p = p.slice(cut).trim();
    }
    if (p) chunks.push(p);
  }
  return chunks;
}

/** argv for one Piper render: piper --model voice --output_file out (text on stdin). */
function buildPiperArgs({ piperPath, voicePath, outPath }) {
  return [piperPath, '--model', voicePath, '--output_file', outPath];
}

/**
 * Parse one Vosk recogniser JSON object (Result or FinalResult) into
 * words. Unknown shapes return [] — never throws.
 */
function parseVoskWords(obj) {
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.result)) return [];
  const words = [];
  for (const w of obj.result) {
    if (!w || typeof w.word !== 'string' || w.word.trim().length === 0) continue;
    const start = Number(w.start);
    const end = Number(w.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    words.push({ end, start, word: w.word });
  }
  return words;
}

/**
 * Concatenate 16-bit PCM WAVs (same format) into one WAV buffer.
 * Each chunk must be a valid WAV; returns a Buffer with a fresh header.
 * Pure JS — no ffmpeg needed for narration assembly.
 */
function concatWavs(buffers) {
  const chunks = [];
  let totalSamples = 0;
  let sampleRate = PIPER_SAMPLE_RATE;
  let channels = 1;
  let bitsPerSample = 16;
  for (const buf of buffers) {
    if (!buf || buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') continue;
    const sr = buf.readUInt32LE(24);
    const ch = buf.readUInt16LE(22);
    const bits = buf.readUInt16LE(34);
    if (chunks.length === 0) {
      sampleRate = sr;
      channels = ch;
      bitsPerSample = bits;
    }
    // Find the data chunk (skip any extra chunks before it).
    let offset = 12;
    let data = null;
    while (offset + 8 <= buf.length) {
      const id = buf.toString('ascii', offset, offset + 4);
      const size = buf.readUInt32LE(offset + 4);
      if (id === 'data') {
        data = buf.subarray(offset + 8, offset + 8 + size);
        break;
      }
      offset += 8 + size + (size % 2);
    }
    if (!data) continue;
    chunks.push(data);
    totalSamples += data.length / (bits / 8) / ch;
  }
  const dataBytes = chunks.reduce((n, c) => n + c.length, 0);
  const out = Buffer.alloc(44 + dataBytes);
  out.write('RIFF', 0, 'ascii');
  out.writeUInt32LE(36 + dataBytes, 4);
  out.write('WAVE', 8, 'ascii');
  out.write('fmt ', 12, 'ascii');
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); // PCM
  out.writeUInt16LE(channels, 22);
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE((sampleRate * channels * bitsPerSample) / 8, 28);
  out.writeUInt16LE((channels * bitsPerSample) / 8, 32);
  out.writeUInt16LE(bitsPerSample, 34);
  out.write('data', 36, 'ascii');
  out.writeUInt32LE(dataBytes, 40);
  let at = 44;
  for (const c of chunks) {
    c.copy(out, at);
    at += c.length;
  }
  return { buffer: out, durationSeconds: totalSamples / sampleRate, sampleRate };
}

function joinSep(platform) {
  const sep = platform === 'win32' ? '\\' : '/';
  return (...parts) =>
    parts
      .filter((p) => p !== undefined && p !== null && p !== '')
      .join(sep)
      .replace(/[/\\]+/g, sep);
}

/** Ordered Vosk model candidates (first existing dir wins). */
function resolveVoskModelCandidates({ envPath, resourcesPath, appRoot, platform }) {
  const join = joinSep(platform);
  const out = [];
  if (envPath) out.push(envPath);
  // Packaged app: the workflow downloads the model to ai-models/vosk-en-small/
  // and extraResources ships ai-models/ -> resources/ai-models/.
  if (resourcesPath) out.push(join(resourcesPath, 'ai-models', 'vosk-en-small'));
  if (appRoot) out.push(join(appRoot, 'tools', 'models', 'vosk-en-small'));
  return out;
}

/** Ordered Piper binary candidates (first working wins — the caller probes each). */
function resolvePiperCandidates({ envPath, resourcesPath, appRoot, platform }) {
  const join = joinSep(platform);
  const exe = platform === 'win32' ? 'piper.exe' : 'piper';
  const out = [];
  if (envPath) out.push(envPath);
  // Packaged app: the workflow extracts piper to ai-models/piper/.
  if (resourcesPath) out.push(join(resourcesPath, 'ai-models', 'piper', exe));
  if (appRoot) out.push(join(appRoot, 'tools', '.venv', 'bin', 'piper'));
  out.push('piper'); // PATH fallback
  return out;
}

/** Ordered Piper voice candidates (first existing file wins). */
function resolvePiperVoiceCandidates({ envPath, resourcesPath, appRoot, platform }) {
  const join = joinSep(platform);
  const file = `${PIPER_VOICE_ID}.onnx`;
  const out = [];
  if (envPath) out.push(envPath);
  // Packaged app: the workflow downloads the voice to ai-models/piper/.
  if (resourcesPath) out.push(join(resourcesPath, 'ai-models', 'piper', file));
  if (appRoot) out.push(join(appRoot, 'tools', 'models', file));
  return out;
}

module.exports = {
  PIPER_SAMPLE_RATE,
  PIPER_VOICE_ID,
  PIPER_VOICE_LABEL,
  VOSK_SAMPLE_RATE,
  buildPiperArgs,
  concatWavs,
  parseVoskWords,
  resolvePiperCandidates,
  resolvePiperVoiceCandidates,
  resolveVoskModelCandidates,
  splitSentences,
};
