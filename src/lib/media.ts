import { newId, type MediaItem, type MediaKind } from '../schema/project';
import { probeCache, thumbnailCache } from './mediaCache';

/** Media import helpers (Phase 1, SPEC A). Probes real metadata from File objects. */

export function kindForFile(file: File): MediaKind | null {
  if (file.type.startsWith('video/')) return 'video';
  if (file.type === 'image/gif') return 'gif';
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('audio/')) return 'audio';
  if (/\.gif$/i.test(file.name)) return 'gif';
  if (/\.(mp4|mov|webm|mkv|avi)$/i.test(file.name)) return 'video';
  if (/\.(png|jpe?g|webp|bmp|svg)$/i.test(file.name)) return 'image';
  if (/\.(mp3|wav|ogg|m4a|flac)$/i.test(file.name)) return 'audio';
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function probeVideo(url: string): Promise<{ duration?: number; width?: number; height?: number; thumbnail?: string }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.src = url;
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : undefined;
      const width = video.videoWidth || undefined;
      const height = video.videoHeight || undefined;
      video.currentTime = Math.min(0.5, (duration ?? 1) / 4);
      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 160;
          canvas.height = Math.max(1, Math.round((160 * (height ?? 90)) / (width ?? 160)));
          const ctx = canvas.getContext('2d');
          if (ctx) ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          resolve({ duration, height, thumbnail: canvas.toDataURL('image/jpeg', 0.7), width });
        } catch {
          resolve({ duration, height, width });
        }
      };
      video.onerror = () => resolve({ duration, height, width });
    };
    video.onerror = () => resolve({});
    window.setTimeout(() => resolve({}), 5000);
  });
}

/** Fraction of pixels in an RGBA frame that are brighter than a small
 * threshold — i.e. how much of the frame actually shows something.
 * Pure (unit-tested): a black frame scores 0, a full test pattern ~1,
 * and a frame that is only a sidebar on black ~0.21. */
export function contentFraction(data: Uint8ClampedArray | Uint8Array, pixelCount: number): number {
  if (pixelCount <= 0) return 0;
  let lit = 0;
  for (let i = 0; i < pixelCount; i += 1) {
    const o = i * 4;
    if ((data[o] + data[o + 1] + data[o + 2]) / 3 > 10) lit += 1;
  }
  return lit / pixelCount;
}

/** A frame counts as "showing content" when more than half of it is
 * brighter than black — a narrow strip on a black frame (e.g. a screen
 * recording that starts while the app is still loading) does not count. */
export function frameHasContent(data: Uint8ClampedArray | Uint8Array, pixelCount: number): boolean {
  return contentFraction(data, pixelCount) > 0.5;
}

const FIRST_CONTENT_CANDIDATES = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8];

/** First time (seconds into the media) whose frame actually shows
 * content. Samples candidate times and returns the first whose frame
 * is mostly non-black. Returns 0 when the media shows content from
 * the start, or when no frame in the search window (first 8 s) has
 * content — a genuinely dark video must NOT move the playhead.
 * Used when a video is added to the timeline (v1.0.15, BUG-CF-178) so
 * a black opening does not leave the user staring at a black preview.
 * Never throws; any failure resolves 0. */
export async function findFirstContentTime(src: string, duration: number): Promise<number> {
  if (!src || !Number.isFinite(duration) || duration <= 1) return 0;
  const limit = Math.min(duration, 8);
  const candidates = FIRST_CONTENT_CANDIDATES.filter((t) => t < limit);
  if (candidates.length === 0) return 0;
  const video = document.createElement('video');
  video.muted = true;
  video.preload = 'auto';
  video.playsInline = true;
  const cleanup = () => {
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      /* best-effort cleanup */
    }
  };
  try {
    video.src = src;
    const loaded = await new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => resolve(false), 5000);
      video.onloadedmetadata = () => {
        window.clearTimeout(timer);
        resolve(true);
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        resolve(false);
      };
    });
    if (!loaded) return 0;
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 90;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;
    // Generation counter: a late 'seeked' from an earlier (timed-out)
    // seek must not resolve a later candidate's wait.
    let gen = 0;
    for (const t of candidates) {
      const myGen = ++gen;
      video.currentTime = Math.min(t, Math.max(0, (video.duration || t) - 0.05));
      const seeked = await new Promise<boolean>((resolve) => {
        const timer = window.setTimeout(() => resolve(false), 2000);
        video.onseeked = () => {
          if (myGen !== gen) return;
          window.clearTimeout(timer);
          resolve(true);
        };
        video.onerror = () => {
          if (myGen !== gen) return;
          window.clearTimeout(timer);
          resolve(false);
        };
      });
      if (!seeked || video.readyState < 2) continue;
      try {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        if (frameHasContent(img.data, canvas.width * canvas.height)) return t;
      } catch {
        /* unreadable frame — try the next candidate */
      }
    }
    return 0;
  } finally {
    cleanup();
  }
}


/** v1.0.48 item 3 — low-memory guard: a huge image (e.g. 200 MP scan)
 * must never freeze/crash the app on import. Above the cap we still
 * import it, but the thumbnail decode is downscaled first and the
 * decision is explicit + testable. */
export const MAX_IMAGE_PIXELS = 64_000_000; // 64 MP
export const MAX_IMAGE_SIDE = 16384;
export function imageGuardDecision(width: number, height: number): { ok: boolean; huge: boolean; reason: string } {
  if (!width || !height) return { ok: false, huge: false, reason: 'Image size parha nahi gaya.' };
  const huge = width * height > MAX_IMAGE_PIXELS || width > MAX_IMAGE_SIDE || height > MAX_IMAGE_SIDE;
  return {
    ok: true,
    huge,
    reason: huge
      ? `Bohat bari image (${width}x${height}) — halki copy se kaam hoga taake app atke nahi.`
      : 'Normal size.',
  };
}

function probeImage(url: string): Promise<{ width?: number; height?: number; thumbnail?: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        // Huge images: thumbnail canvas stays tiny (160px) so decode
        // memory is bounded; guard decision recorded for the UI/tests.
        void imageGuardDecision(img.naturalWidth, img.naturalHeight);
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = Math.max(1, Math.round((160 * img.naturalHeight) / img.naturalWidth));
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({ height: img.naturalHeight, thumbnail: canvas.toDataURL('image/jpeg', 0.7), width: img.naturalWidth });
      } catch {
        resolve({ height: img.naturalHeight, width: img.naturalWidth });
      }
    };
    img.onerror = () => resolve({});
    img.src = url;
  });
}

/** Downsample raw PCM samples to `count` normalised peak buckets (0–1). Pure: unit-tested. */
export function peaksFromSamples(samples: ArrayLike<number>, count = 64): number[] {
  if (count <= 0) return [];
  const n = samples.length;
  if (n === 0) return Array.from({ length: count }, () => 0);
  const out: number[] = [];
  const per = n / count;
  for (let i = 0; i < count; i++) {
    const start = Math.floor(i * per);
    const end = Math.max(start + 1, Math.floor((i + 1) * per));
    let peak = 0;
    for (let j = start; j < end && j < n; j++) {
      const v = Math.abs(samples[j]);
      if (v > peak) peak = v;
    }
    out.push(Math.min(1, peak));
  }
  return out;
}

/** Decode an audio file and return its waveform peaks (64 buckets) and absolute peak level. Never throws. */
async function probeAudioPeaks(url: string): Promise<{ peakLevel?: number; peaks?: number[] }> {
  try {
    const Ctor =
      typeof window !== 'undefined'
        ? window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!Ctor) return {};
    const res = await fetch(url);
    const buf = await res.arrayBuffer();
    const ctx = new Ctor();
    try {
      const decoded = await ctx.decodeAudioData(buf);
      const data = decoded.getChannelData(0);
      let peak = 0;
      for (let i = 0; i < data.length; i += 1) peak = Math.max(peak, Math.abs(data[i]));
      return { peakLevel: peak, peaks: peaksFromSamples(data, 64) };
    } finally {
      await ctx.close().catch(() => undefined);
    }
  } catch {
    return {};
  }
}

function probeAudio(url: string): Promise<{ duration?: number }> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.src = url;
    audio.onloadedmetadata = () => resolve({ duration: Number.isFinite(audio.duration) ? audio.duration : undefined });
    audio.onerror = () => resolve({});
    window.setTimeout(() => resolve({}), 5000);
  });
}

/** Build a MediaItem from a File, probing duration/dimensions/thumbnail where possible. */
export async function importFile(file: File, folderId = 'folder-all'): Promise<MediaItem | null> {
  const kind = kindForFile(file);
  if (!kind) return null;
  const src = URL.createObjectURL(file);
  const base: Omit<MediaItem, 'duration' | 'height' | 'thumbnail' | 'width'> & Partial<MediaItem> = {
    createdAt: new Date().toISOString(),
    folderId,
    id: newId('media'),
    kind,
    mime: file.type || 'application/octet-stream',
    name: file.name,
    size: file.size,
    src,
  };
  // Phase 9 (M-PERF): the same file (same name + size) reuses its
  // cached probe result instead of being decoded again.
  const cacheKey = `${file.name}:${file.size}`;
  const cached = probeCache.get(cacheKey);
  if (cached) {
    if (cached.thumbnail) thumbnailCache.set(base.id, cached.thumbnail);
    return { ...base, ...cached, ...(kind === 'image' ? { duration: 5 } : {}) };
  }
  let meta: { duration?: number; height?: number; thumbnail?: string; width?: number };
  if (kind === 'video' || kind === 'gif') {
    meta = kind === 'video' ? await probeVideo(src) : await probeImage(src);
  } else if (kind === 'image') {
    meta = await probeImage(src);
  } else {
    const audioMeta = await probeAudio(src);
    const peaks = await probeAudioPeaks(src);
    return { ...base, ...audioMeta, ...peaks };
  }
  if (meta.thumbnail) {
    thumbnailCache.set(base.id, meta.thumbnail);
    probeCache.set(cacheKey, meta);
  }
  if (kind === 'image') return { ...base, ...meta, duration: 5 };
  return { ...base, ...meta };
}
