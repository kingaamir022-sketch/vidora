// Native FFmpeg export client (Phase 6, v1.0.21).
//
// The desktop app (Electron) encodes with a bundled FFmpeg binary;
// the web build has no bridge and keeps the mediabunny engine. This
// module is the renderer side: it renders frames through the SAME
// compositor the preview and the web export use, mixes audio through
// the SAME buildAudioMix, and hands both to the main process over the
// narrow vidoraDesktop.nativeExport bridge (electron/preload.cjs).
// Frames stream to ffmpeg's stdin (never a temp file — 1 min of
// 1080p30 RGBA is ~11 GB); audio goes as one temp WAV (small).
// Backpressure: sendFrame is fire-and-forget, but every Nth frame the
// renderer awaits checkpoint() — the main process resolves it only
// when ffmpeg's stdin has drained, so the renderer can never outrun
// the encoder. In-flight frames are capped at ~64 MB.

import {
  exportAudioWav,
  exportRangeFor,
  exportSizeFor,
  renderExportFrame,
  skipWarnings,
  type ExportKind,
  type ExportOptions,
  type ExportProgressFn,
} from './exportEngine';
import { createRenderPool, disposeRenderPool } from './renderFrame';
import type { VidoraProject } from '../schema/project';

export interface NativeExportProbe {
  available: boolean;
  path: string | null;
  version: string | null;
}

export interface NativeExportStartSpec {
  duration: number;
  fileName: string;
  format: 'mp4' | 'mov';
  fps: number;
  height: number;
  includeAudio: boolean;
  quality: ExportOptions['quality'];
  width: number;
}

export interface NativeExportStartResult {
  cancelled?: boolean;
  error?: string;
  filePath?: string;
  jobId?: string;
  ok?: boolean;
}

export interface NativeExportBridge {
  begin(jobId: string): Promise<{ error?: string; ok?: boolean }>;
  cancel(jobId: string): Promise<boolean>;
  checkpoint(jobId: string): Promise<{ error?: string; framesReceived?: number; ok?: boolean }>;
  finish(jobId: string): Promise<{ error?: string; filePath?: string; ok?: boolean; size?: number }>;
  onProgress(cb: (p: { jobId: string; percent: number; type: string }) => void): () => void;
  probe(): Promise<NativeExportProbe>;
  reveal(filePath: string): Promise<boolean>;
  sendAudio(jobId: string, wavBytes: ArrayBuffer): Promise<{ error?: string; ok?: boolean }>;
  sendFrame(jobId: string, rgba: ArrayBuffer): void;
  start(spec: NativeExportStartSpec): Promise<NativeExportStartResult>;
  transcodeAudio(spec: {
    fileName: string;
    format: 'mp3' | 'wav';
    wavBytes: ArrayBuffer;
  }): Promise<{ cancelled?: boolean; error?: string; filePath?: string; ok?: boolean; size?: number }>;
}

export function getNativeExportBridge(): NativeExportBridge | null {
  if (typeof window === 'undefined') return null;
  return window.vidoraDesktop?.nativeExport ?? null;
}

let probeCache: Promise<NativeExportProbe | null> | null = null;

/** Probe once per session (the main process caches the binary probe too). */
export function probeNativeExport(): Promise<NativeExportProbe | null> {
  if (!probeCache) {
    const bridge = getNativeExportBridge();
    probeCache = bridge ? bridge.probe().catch(() => null) : Promise.resolve(null);
  }
  return probeCache;
}

/** Which jobs the native engine handles. WebM video, GIF, frames and
 * cover always use the web engine — even on desktop. */
export function shouldUseNative(kind: ExportKind, options: ExportOptions, probe: NativeExportProbe | null): boolean {
  if (!probe?.available) return false;
  if (kind === 'video') return options.format === 'mp4' || options.format === 'mov';
  if (kind === 'audio') return true;
  return false;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    const e = new Error('Export cancelled.');
    e.name = 'AbortError';
    throw e;
  }
}

function abortError(): Error {
  const e = new Error('Export cancelled.');
  e.name = 'AbortError';
  return e;
}

export interface NativeExportVideoResult {
  filePath: string;
  frameCount: number;
  size: number;
  warnings: string[];
}

/**
 * Full video export through the desktop FFmpeg binary. Same frames and
 * same audio mix as the web export — only the encoder differs. Throws
 * AbortError when the user cancels (Save dialog, or the queue Cancel).
 */
export async function exportVideoNative(
  project: VidoraProject,
  options: ExportOptions,
  onProgress?: ExportProgressFn,
  signal?: AbortSignal,
): Promise<NativeExportVideoResult> {
  const bridge = getNativeExportBridge();
  if (!bridge) throw new Error('Native export is only available in the desktop app.');
  // v1.0.35: honour the selected export range natively too.
  const range = exportRangeFor(project, options);
  const duration = range.duration;
  if (duration <= 0) throw new Error('Project is empty and cannot be exported.');
  const size = exportSizeFor(project, options.resolution, { height: options.customHeight, width: options.customWidth });
  const probe = await probeNativeExport();
  if (!probe?.available) throw new Error('FFmpeg is not available in this app.');
  const fileName = options.fileName ?? project.name;
  const started = await bridge.start({
    duration,
    fileName,
    format: options.format === 'mov' ? 'mov' : 'mp4',
    fps: options.fps,
    height: size.height,
    includeAudio: options.includeAudio,
    quality: options.quality,
    width: size.width,
  });
  if (started.cancelled || !started.jobId) throw abortError();
  const jobId = started.jobId;
  const unsubscribe = bridge.onProgress((p) => {
    if (p.jobId === jobId && p.type === 'progress') onProgress?.({ done: p.percent, step: 'muxing', total: 100 });
  });
  const onAbort = () => {
    void bridge.cancel(jobId);
  };
  signal?.addEventListener('abort', onAbort, { once: true });
  const warnings: string[] = [];
  try {
    // Audio first: the mix is a temp WAV the main process feeds to ffmpeg.
    if (options.includeAudio) {
      onProgress?.({ done: 0, step: 'audio', total: 1 });
      try {
        const audio = await exportAudioWav(project, undefined, options);
        const buf = await audio.blob.arrayBuffer();
        const sent = await bridge.sendAudio(jobId, buf);
        if (!sent?.ok) warnings.push('The audio mix could not be sent — this file has no audio track.');
      } catch {
        warnings.push('No audio in this project — the file has no audio track.');
      }
      onProgress?.({ done: 1, step: 'audio', total: 1 });
    }
    throwIfAborted(signal);
    const begun = await bridge.begin(jobId);
    if (!begun?.ok) throw new Error(begun?.error ?? 'FFmpeg could not start.');
    // Render frames (same compositor as the web export) and stream them.
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const pool = createRenderPool();
    const total = Math.max(1, Math.ceil(duration * options.fps));
    // Cap in-flight frames at ~64 MB (a 4K RGBA frame alone is 33 MB).
    const frameBytes = size.width * size.height * 4;
    const checkpointEvery = Math.max(1, Math.min(16, Math.floor((64 * 1024 * 1024) / frameBytes)));
    const skipped = new Map<string, number>();
    try {
      for (let i = 0; i < total; i += 1) {
        throwIfAborted(signal);
        const t = range.start + Math.min(i / options.fps, duration - 0.001);
        const names = await renderExportFrame(canvas, project, t, options.fps, pool);
        for (const n of names) skipped.set(n, (skipped.get(n) ?? 0) + 1);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Export canvas has no 2D context.');
        const data = ctx.getImageData(0, 0, size.width, size.height).data;
        bridge.sendFrame(jobId, data.buffer);
        if (i % checkpointEvery === checkpointEvery - 1 || i === total - 1) await bridge.checkpoint(jobId);
        if (i % 5 === 0 || i === total - 1) onProgress?.({ done: i + 1, step: 'frames', total });
      }
    } finally {
      disposeRenderPool(pool);
    }
    warnings.push(...skipWarnings(skipped, total, ''));
    const done = await bridge.finish(jobId);
    if (!done?.ok) throw new Error(done?.error ?? 'FFmpeg failed.');
    onProgress?.({ done: total, step: 'muxing', total });
    return { filePath: done.filePath ?? '', frameCount: total, size: done.size ?? 0, warnings };
  } catch (e) {
    // Best effort: make sure a half-finished ffmpeg is killed.
    try {
      await bridge.cancel(jobId);
    } catch {
      // Already gone — nothing more to do.
    }
    throw e;
  } finally {
    unsubscribe();
    signal?.removeEventListener('abort', onAbort);
  }
}

export interface NativeExportAudioResult {
  filePath: string;
  size: number;
}

/** Audio-only export through the desktop app: WAV (copy) or MP3 (libmp3lame 192k). */
export async function exportAudioNative(
  project: VidoraProject,
  audioFormat: 'wav' | 'mp3',
  options: ExportOptions,
  onProgress?: ExportProgressFn,
  signal?: AbortSignal,
): Promise<NativeExportAudioResult> {
  const bridge = getNativeExportBridge();
  if (!bridge) throw new Error('Native export is only available in the desktop app.');
  const duration = exportRangeFor(project, options).duration;
  if (duration <= 0) throw new Error('Project is empty and cannot be exported.');
  onProgress?.({ done: 0, step: 'audio', total: 1 });
  const audio = await exportAudioWav(project, onProgress, options);
  const buf = await audio.blob.arrayBuffer();
  throwIfAborted(signal);
  const res = await bridge.transcodeAudio({ fileName: options.fileName ?? project.name, format: audioFormat, wavBytes: buf });
  if (res.cancelled) throw abortError();
  if (!res.ok) throw new Error(res.error ?? 'Audio export failed.');
  onProgress?.({ done: 1, step: 'audio', total: 1 });
  return { filePath: res.filePath ?? '', size: res.size ?? 0 };
}

/** Open the file's folder with the file selected (native done jobs). */
export async function revealNativeFile(filePath: string): Promise<boolean> {
  const bridge = getNativeExportBridge();
  if (!bridge) return false;
  try {
    return await bridge.reveal(filePath);
  } catch {
    return false;
  }
}
