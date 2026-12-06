import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { execFileSync, execSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defaultExportOptions, type ExportOptions } from '../lib/exportEngine';
import { pickEngine } from '../lib/exportQueue';
import { shouldUseNative, type NativeExportProbe } from '../lib/nativeExport';

// electron/ffmpegArgs.cjs is plain CommonJS (no Electron imports) so the
// unit tests require it directly — the same code main.cjs runs.
const require = createRequire(import.meta.url);
const ffmpegArgs = require('../../electron/ffmpegArgs.cjs') as {
  buildAudioArgs: (spec: { audioPath: string; outputPath: string }) => string[];
  buildVideoArgs: (spec: {
    audioPath: string | null;
    format: 'mp4' | 'mov';
    fps: number;
    hasAudio: boolean;
    height: number;
    outputPath: string;
    quality: string;
    width: number;
  }) => string[];
  parseFfmpegTime: (text: string) => number | null;
  progressPercent: (text: string, durationSeconds: number) => number | null;
  qualityToPresetCrf: (quality: string) => { crf: number; preset: string };
  resolveFfmpegCandidates: (opts: { appRoot: string; envPath: string; platform: string; resourcesPath: string }) => string[];
  saveFiltersFor: (format: string) => { extensions: string[]; name: string }[];
};

const AVAILABLE: NativeExportProbe = { available: true, path: '/usr/bin/ffmpeg', version: '8.1.2' };
const UNAVAILABLE: NativeExportProbe = { available: false, path: null, version: null };

function baseOptions(over: Partial<ExportOptions> = {}): ExportOptions {
  return { ...defaultExportOptions(), ...over };
}

describe('v1.0.21 native FFmpeg export — arg builders (pure)', () => {
  it('quality tiers map to libx264 preset + CRF', () => {
    expect(ffmpegArgs.qualityToPresetCrf('fast')).toEqual({ crf: 28, preset: 'veryfast' });
    expect(ffmpegArgs.qualityToPresetCrf('recommended')).toEqual({ crf: 23, preset: 'medium' });
    expect(ffmpegArgs.qualityToPresetCrf('high')).toEqual({ crf: 18, preset: 'slow' });
    expect(ffmpegArgs.qualityToPresetCrf('nonsense')).toEqual({ crf: 23, preset: 'medium' });
  });

  it('MP4 with audio: rawvideo stdin + AAC, +faststart, output last', () => {
    const args = ffmpegArgs.buildVideoArgs({
      audioPath: '/tmp/mix.wav',
      format: 'mp4',
      fps: 30,
      hasAudio: true,
      height: 1080,
      outputPath: '/tmp/out.mp4',
      quality: 'recommended',
      width: 1920,
    });
    expect(args[0]).toBe('-y');
    expect(args).toContain('pipe:0');
    expect(args).toContain('/tmp/mix.wav');
    expect(args).toContain('libx264');
    expect(args).toContain('medium');
    expect(args).toContain('23');
    expect(args).toContain('yuv420p');
    expect(args).toContain('aac');
    expect(args).toContain('128k');
    expect(args).toContain('-shortest');
    expect(args).toContain('+faststart');
    expect(args[args.length - 1]).toBe('/tmp/out.mp4');
    expect(args.indexOf('0:v:0')).toBeLessThan(args.indexOf('1:a:0'));
  });

  it('MOV without audio: no audio map/codec, no +faststart', () => {
    const args = ffmpegArgs.buildVideoArgs({
      audioPath: null,
      format: 'mov',
      fps: 25,
      hasAudio: false,
      height: 1920,
      outputPath: '/tmp/out.mov',
      quality: 'high',
      width: 1080,
    });
    expect(args).toContain('slow');
    expect(args).toContain('18');
    expect(args).not.toContain('aac');
    expect(args).not.toContain('1:a:0');
    expect(args).not.toContain('+faststart');
    expect(args).toContain('1080x1920');
    expect(args[args.length - 1]).toBe('/tmp/out.mov');
  });

  it('MP3 audio: libmp3lame 192k from the temp WAV', () => {
    const args = ffmpegArgs.buildAudioArgs({ audioPath: '/tmp/mix.wav', outputPath: '/tmp/out.mp3' });
    expect(args).toEqual(['-y', '-i', '/tmp/mix.wav', '-c:a', 'libmp3lame', '-b:a', '192k', '/tmp/out.mp3']);
  });

  it('progress: parses the LAST time= in a chunk, clamps to 100', () => {
    expect(ffmpegArgs.parseFfmpegTime('frame=  12 fps=30 time=00:00:04.10 bitrate=123.4kbits/s')).toBeCloseTo(4.1);
    expect(ffmpegArgs.parseFfmpegTime('time=00:01:02.50 time=00:01:03.00')).toBeCloseTo(63);
    expect(ffmpegArgs.parseFfmpegTime('frame=  12 fps=30 q=28.0')).toBeNull();
    expect(ffmpegArgs.parseFfmpegTime('time=banana')).toBeNull();
    expect(ffmpegArgs.parseFfmpegTime('')).toBeNull();
    expect(ffmpegArgs.progressPercent('time=00:00:04.10', 10)).toBeCloseTo(41);
    expect(ffmpegArgs.progressPercent('time=00:00:12.00', 10)).toBe(100);
    expect(ffmpegArgs.progressPercent('time=00:00:01.00', 0)).toBeNull();
    expect(ffmpegArgs.progressPercent('no time here', 10)).toBeNull();
  });

  it('save filters map each format to its extension', () => {
    expect(ffmpegArgs.saveFiltersFor('mp4')[0].extensions).toEqual(['mp4']);
    expect(ffmpegArgs.saveFiltersFor('mov')[0].extensions).toEqual(['mov']);
    expect(ffmpegArgs.saveFiltersFor('wav')[0].extensions).toEqual(['wav']);
    expect(ffmpegArgs.saveFiltersFor('mp3')[0].extensions).toEqual(['mp3']);
  });

  it('ffmpeg candidates are ordered env → packaged → node_modules → PATH', () => {
    const cands = ffmpegArgs.resolveFfmpegCandidates({
      appRoot: '/app',
      envPath: '/custom/ffmpeg',
      platform: 'linux',
      resourcesPath: '/app/resources',
    });
    expect(cands[0]).toBe('/custom/ffmpeg');
    expect(cands[1]).toBe('/app/resources/ffmpeg/ffmpeg');
    expect(cands[2]).toBe('/app/node_modules/ffmpeg-static/ffmpeg');
    expect(cands[cands.length - 1]).toBe('ffmpeg');
    const win = ffmpegArgs.resolveFfmpegCandidates({
      appRoot: 'C:\\app',
      envPath: '',
      platform: 'win32',
      resourcesPath: 'C:\\app\\resources',
    });
    expect(win[0]).toBe('C:\\app\\resources\\ffmpeg\\ffmpeg.exe');
    expect(win[1]).toBe('C:\\app\\node_modules\\ffmpeg-static\\ffmpeg.exe');
  });
});

describe('v1.0.21 native FFmpeg export — engine selection', () => {
  it('default audio format is WAV', () => {
    expect(defaultExportOptions().audioFormat).toBe('wav');
  });

  it('native handles MP4/MOV video and audio; never WebM/GIF/frames/cover', () => {
    expect(shouldUseNative('video', baseOptions({ format: 'mp4' }), AVAILABLE)).toBe(true);
    expect(shouldUseNative('video', baseOptions({ format: 'mov' }), AVAILABLE)).toBe(true);
    expect(shouldUseNative('video', baseOptions({ format: 'webm' }), AVAILABLE)).toBe(false);
    expect(shouldUseNative('audio', baseOptions(), AVAILABLE)).toBe(true);
    expect(shouldUseNative('gif', baseOptions(), AVAILABLE)).toBe(false);
    expect(shouldUseNative('frames', baseOptions(), AVAILABLE)).toBe(false);
    expect(shouldUseNative('cover', baseOptions(), AVAILABLE)).toBe(false);
  });

  it('native is off without a probe or without FFmpeg', () => {
    expect(shouldUseNative('video', baseOptions(), null)).toBe(false);
    expect(shouldUseNative('video', baseOptions(), UNAVAILABLE)).toBe(false);
    expect(shouldUseNative('audio', baseOptions(), UNAVAILABLE)).toBe(false);
  });

  it('pickEngine matches shouldUseNative (queue routing)', () => {
    expect(pickEngine('video', baseOptions({ format: 'mp4' }), AVAILABLE)).toBe('native');
    expect(pickEngine('video', baseOptions({ format: 'webm' }), AVAILABLE)).toBe('web');
    expect(pickEngine('audio', baseOptions(), AVAILABLE)).toBe('native');
    expect(pickEngine('video', baseOptions(), null)).toBe('web');
  });
});

// --- Integration: real ffmpeg runs (skipped when no ffmpeg on PATH) ---

function findTool(name: string): string | null {
  if (process.env[`VIDORA_${name.toUpperCase()}_PATH`]) return process.env[`VIDORA_${name.toUpperCase()}_PATH`]!;
  try {
    const p = execSync(`which ${name}`, { encoding: 'utf8' }).trim();
    return p || null;
  } catch {
    return null;
  }
}

const FFMPEG = findTool('ffmpeg');
const FFPROBE = findTool('ffprobe');
const HAS_FFMPEG = Boolean(FFMPEG && FFPROBE);

function makeWav(dir: string): string {
  const out = path.join(dir, 'mix.wav');
  execFileSync(FFMPEG!, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-ar', '48000', '-ac', '2', out]);
  return out;
}

/** Deterministic noisy RGBA frames (seeded LCG) — CRF differences show up in file size. */
function noisyFrames(width: number, height: number, count: number): Buffer {
  const buf = Buffer.alloc(width * height * 4 * count);
  let seed = 123456789;
  for (let i = 0; i < buf.length; i += 1) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    buf[i] = (seed >> 16) & 0xff;
    if (i % 4 === 3) buf[i] = 255;
  }
  return buf;
}

function runFfmpeg(args: string[], stdinData: Buffer | null): Promise<{ code: number | null; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(FFMPEG!, args, { stdio: ['pipe', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (d) => {
      stderr += d.toString();
    });
    child.on('error', (e) => resolve({ code: -1, stderr: String(e) }));
    child.on('close', (code) => resolve({ code, stderr }));
    if (stdinData) child.stdin.write(stdinData);
    child.stdin.end();
  });
}

function probe(file: string): { format: { duration?: string; format_name?: string }; streams: { codec_name?: string; codec_type?: string; height?: number; r_frame_rate?: string; sample_rate?: string; width?: number }[] } {
  const out = execFileSync(FFPROBE!, ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file], { encoding: 'utf8' });
  return JSON.parse(out) as never;
}

describe.skipIf(!HAS_FFMPEG)('v1.0.21 native FFmpeg export — real ffmpeg integration', () => {
  it('MP4 with audio: H.264 + AAC, right size/fps/duration', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'vidora-p6-mp4-'));
    try {
      const wav = makeWav(dir);
      const out = path.join(dir, 'out.mp4');
      const args = ffmpegArgs.buildVideoArgs({
        audioPath: wav,
        format: 'mp4',
        fps: 30,
        hasAudio: true,
        height: 64,
        outputPath: out,
        quality: 'recommended',
        width: 64,
      });
      const res = await runFfmpeg(args, noisyFrames(64, 64, 30));
      expect(res.code).toBe(0);
      expect(existsSync(out)).toBe(true);
      const info = probe(out);
      const video = info.streams.find((s) => s.codec_type === 'video');
      const audio = info.streams.find((s) => s.codec_type === 'audio');
      expect(video?.codec_name).toBe('h264');
      expect(video?.width).toBe(64);
      expect(video?.height).toBe(64);
      expect(video?.r_frame_rate).toBe('30/1');
      expect(audio?.codec_name).toBe('aac');
      expect(Number(info.format.duration)).toBeGreaterThan(0.9);
      expect(Number(info.format.duration)).toBeLessThan(1.2);
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it('MP4 video-only: no audio stream', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'vidora-p6-mp4v-'));
    try {
      const out = path.join(dir, 'out.mp4');
      const args = ffmpegArgs.buildVideoArgs({
        audioPath: null,
        format: 'mp4',
        fps: 25,
        hasAudio: false,
        height: 64,
        outputPath: out,
        quality: 'recommended',
        width: 64,
      });
      const res = await runFfmpeg(args, noisyFrames(64, 64, 25));
      expect(res.code).toBe(0);
      const info = probe(out);
      expect(info.streams.find((s) => s.codec_type === 'video')?.codec_name).toBe('h264');
      expect(info.streams.find((s) => s.codec_type === 'audio')).toBeUndefined();
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it('MOV with audio: QuickTime container, H.264 + AAC', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'vidora-p6-mov-'));
    try {
      const wav = makeWav(dir);
      const out = path.join(dir, 'out.mov');
      const args = ffmpegArgs.buildVideoArgs({
        audioPath: wav,
        format: 'mov',
        fps: 30,
        hasAudio: true,
        height: 64,
        outputPath: out,
        quality: 'recommended',
        width: 64,
      });
      const res = await runFfmpeg(args, noisyFrames(64, 64, 30));
      expect(res.code).toBe(0);
      const info = probe(out);
      expect(info.format.format_name).toContain('mov');
      expect(info.streams.find((s) => s.codec_type === 'video')?.codec_name).toBe('h264');
      expect(info.streams.find((s) => s.codec_type === 'audio')?.codec_name).toBe('aac');
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it('MP3 audio: libmp3lame 192k, 48 kHz', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'vidora-p6-mp3-'));
    try {
      const wav = makeWav(dir);
      const out = path.join(dir, 'out.mp3');
      const args = ffmpegArgs.buildAudioArgs({ audioPath: wav, outputPath: out });
      const res = await runFfmpeg(args, null);
      expect(res.code).toBe(0);
      const info = probe(out);
      const audio = info.streams.find((s) => s.codec_type === 'audio');
      expect(audio?.codec_name).toBe('mp3');
      expect(audio?.sample_rate).toBe('48000');
      expect(Number(info.format.duration)).toBeGreaterThan(0.9);
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it('quality tiers order file size: fast < recommended < high (noisy input)', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'vidora-p6-q-'));
    try {
      const frames = noisyFrames(96, 96, 30);
      const sizes: Record<string, number> = {};
      for (const q of ['fast', 'recommended', 'high'] as const) {
        const out = path.join(dir, `${q}.mp4`);
        const args = ffmpegArgs.buildVideoArgs({
          audioPath: null,
          format: 'mp4',
          fps: 30,
          hasAudio: false,
          height: 96,
          outputPath: out,
          quality: q,
          width: 96,
        });
        const res = await runFfmpeg(args, frames);
        expect(res.code).toBe(0);
        sizes[q] = statSync(out).size;
      }
      expect(sizes.fast).toBeLessThan(sizes.high);
      expect(sizes.recommended).toBeLessThanOrEqual(sizes.high);
      expect(sizes.fast).toBeLessThanOrEqual(sizes.recommended);
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it('progress lines parse from real ffmpeg stderr', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'vidora-p6-prog-'));
    try {
      const out = path.join(dir, 'out.mp4');
      const args = ffmpegArgs.buildVideoArgs({
        audioPath: null,
        format: 'mp4',
        fps: 30,
        hasAudio: false,
        height: 64,
        outputPath: out,
        quality: 'recommended',
        width: 64,
      });
      const res = await runFfmpeg(args, noisyFrames(64, 64, 30));
      expect(res.code).toBe(0);
      const t = ffmpegArgs.parseFfmpegTime(res.stderr);
      expect(t).not.toBeNull();
      expect(t!).toBeGreaterThan(0.5);
      const pct = ffmpegArgs.progressPercent(res.stderr, 1);
      expect(pct).not.toBeNull();
      expect(pct!).toBeGreaterThan(50);
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  });
});

describe.skipIf(HAS_FFMPEG)('v1.0.21 native FFmpeg export — no ffmpeg here', () => {
  it('integration tests need ffmpeg + ffprobe on PATH (skipped here)', () => {
    expect(HAS_FFMPEG).toBe(false);
  });
});
