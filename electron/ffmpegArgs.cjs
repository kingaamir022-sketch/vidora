'use strict';
// Pure ffmpeg helpers for Vexora's native export (Phase 6, v1.0.21).
//
// No Electron imports here on purpose: electron/main.cjs requires this
// file, and the unit tests require it too (vitest, node env, via
// createRequire). Every function is pure and side-effect free, except
// resolveFfmpegCandidates which only builds an ordered candidate list —
// the caller probes each candidate with `ffmpeg -version`.
//
// Encoder choices (honest, recorded — CapCut publishes no encoder
// settings, so these are standard libx264 practice):
// - Quality tiers map to CRF + preset (constant quality, not bitrate):
//   fast = veryfast/crf28, recommended = medium/crf23, high = slow/crf18.
// - Video: libx264 + yuv420p (plays everywhere) + AAC 128k audio.
// - MP4 gets +faststart (moov up front, streams fast); MOV does not
//   (QuickTime container — +faststart is MP4-only).
// - Audio-only MP3: libmp3lame 192k. WAV is a plain file copy, no ffmpeg.

/** Quality tier -> libx264 preset + CRF. Unknown tiers fall back to recommended. */
function qualityToPresetCrf(quality) {
  if (quality === 'fast') return { preset: 'veryfast', crf: 28 };
  if (quality === 'high') return { preset: 'slow', crf: 18 };
  return { preset: 'medium', crf: 23 };
}

/**
 * Build the ffmpeg argv for a video export.
 * Video arrives on stdin as raw RGBA frames (piped, never a temp file —
 * 1 min of 1080p30 RGBA is ~11 GB). Audio arrives as a temp WAV file
 * (small: 48 kHz stereo 16-bit is ~11.5 MB/min).
 * spec: { width, height, fps, format: 'mp4'|'mov', quality, hasAudio, audioPath|null, outputPath }
 */
function buildVideoArgs(spec) {
  const { preset, crf } = qualityToPresetCrf(spec.quality);
  const args = [
    '-y',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgba',
    '-s:v', `${spec.width}x${spec.height}`,
    '-framerate', String(spec.fps),
    '-i', 'pipe:0',
  ];
  if (spec.hasAudio && spec.audioPath) args.push('-i', spec.audioPath);
  args.push('-map', '0:v:0');
  if (spec.hasAudio && spec.audioPath) args.push('-map', '1:a:0');
  args.push(
    '-c:v', 'libx264',
    '-preset', preset,
    '-crf', String(crf),
    '-pix_fmt', 'yuv420p',
    '-r', String(spec.fps),
  );
  if (spec.hasAudio && spec.audioPath) args.push('-c:a', 'aac', '-b:a', '128k', '-shortest');
  if (spec.format === 'mp4') args.push('-movflags', '+faststart');
  args.push(spec.outputPath);
  return args;
}

/**
 * Build the ffmpeg argv for an audio-only MP3 export.
 * spec: { audioPath, outputPath } — input is the temp WAV from the mix.
 * WAV needs no ffmpeg at all (plain copy); this is MP3 only.
 */
function buildAudioArgs(spec) {
  return ['-y', '-i', spec.audioPath, '-c:a', 'libmp3lame', '-b:a', '192k', spec.outputPath];
}

/** Parse ffmpeg's `time=HH:MM:SS.cc` from a stderr chunk. Returns seconds, or null. */
function parseFfmpegTime(text) {
  if (!text) return null;
  const matches = [...text.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
  if (matches.length === 0) return null;
  const m = matches[matches.length - 1];
  const h = Number(m[1]);
  const min = Number(m[2]);
  const sec = Number(m[3]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || !Number.isFinite(sec)) return null;
  return h * 3600 + min * 60 + sec;
}

/** Progress percent (0–100) from a stderr chunk and the project duration. Null when unparseable. */
function progressPercent(text, durationSeconds) {
  const t = parseFfmpegTime(text);
  if (t === null || !(durationSeconds > 0)) return null;
  return Math.max(0, Math.min(100, (t / durationSeconds) * 100));
}

/** Native Save-dialog filters for an export format. */
function saveFiltersFor(format) {
  if (format === 'mov') return [{ name: 'QuickTime Movie', extensions: ['mov'] }];
  if (format === 'wav') return [{ name: 'WAV Audio', extensions: ['wav'] }];
  if (format === 'mp3') return [{ name: 'MP3 Audio', extensions: ['mp3'] }];
  return [{ name: 'MP4 Video', extensions: ['mp4'] }];
}

/** Ordered ffmpeg binary candidates (first working wins — the caller probes each).
 * envPath = VIDORA_FFMPEG_PATH, resourcesPath = process.resourcesPath (packaged app),
 * appRoot = the app directory (dev: node_modules/ffmpeg-static lives here). */
function resolveFfmpegCandidates({ envPath, resourcesPath, appRoot, platform }) {
  const exe = platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const sep = platform === 'win32' ? '\\' : '/';
  const join = (...parts) =>
    parts
      .filter((p) => p !== undefined && p !== null && p !== '')
      .join(sep)
      .replace(/[/\\]+/g, sep);
  const candidates = [];
  if (envPath) candidates.push(envPath);
  if (resourcesPath) candidates.push(join(resourcesPath, 'ffmpeg', exe));
  if (appRoot) candidates.push(join(appRoot, 'node_modules', 'ffmpeg-static', exe));
  candidates.push('ffmpeg'); // PATH fallback (dev machines with a system ffmpeg)
  return candidates;
}

module.exports = {
  buildAudioArgs,
  buildVideoArgs,
  parseFfmpegTime,
  progressPercent,
  qualityToPresetCrf,
  resolveFfmpegCandidates,
  saveFiltersFor,
};
