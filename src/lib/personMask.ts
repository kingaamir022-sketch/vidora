/**
 * Person segmentation (Phase 7, P7-SEGMENT) — MediaPipe Selfie
 * Segmentation, on-device, fully offline.
 *
 * The runtime files are vendored: `scripts/copy-mediapipe.mjs` copies
 * them from node_modules/@mediapipe/selfie_segmentation into
 * public/mediapipe/ at build time (binaries cannot ride the text-only
 * GitHub push). The loader fetches ONLY local files (no CDN) — if the
 * files are missing, everything here reports unavailable and the caller
 * falls back to the whole-frame behaviour. Nothing here throws.
 *
 * Masks are cached per (clip, throttled time): the model runs at 256 px
 * and costs ~10–20 ms on WASM, so preview recomputes at most every
 * 150 ms and still images compute once.
 */

export interface PersonMask {
  /** Mask values 0–255 at `width`×`height` (255 = person). */
  data: Uint8Array;
  height: number;
  width: number;
}

declare global {
  interface Window {
    SelfieSegmentation?: new (options: { locateFile: (file: string) => string }) => {
      setOptions: (options: { modelSelection: number }) => void;
      onResults: (cb: (results: { segmentationMask: ImageBitmap | HTMLCanvasElement }) => void) => void;
      initialize: () => Promise<void>;
      send: (input: { image: CanvasImageSource }) => Promise<void>;
      close: () => void;
    };
  }
}

const MODEL_WIDTH = 256;
const THROTTLE_MS = 150;

let scriptPromise: Promise<boolean> | null = null;
let segmenter: InstanceType<NonNullable<Window['SelfieSegmentation']>> | null = null;
let segmenterFailed = false;

function loadScript(): Promise<boolean> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return resolve(false);
    if (window.SelfieSegmentation) return resolve(true);
    const tag = document.createElement('script');
    tag.src = '/mediapipe/selfie_segmentation.js';
    tag.onload = () => resolve(typeof window.SelfieSegmentation === 'function');
    tag.onerror = () => resolve(false);
    document.head.appendChild(tag);
  });
  return scriptPromise;
}

async function getSegmenter(): Promise<typeof segmenter> {
  if (segmenter) return segmenter;
  if (segmenterFailed) return null;
  const ok = await loadScript();
  if (!ok || !window.SelfieSegmentation) {
    segmenterFailed = true;
    return null;
  }
  try {
    const seg = new window.SelfieSegmentation({
      locateFile: (file) => `/mediapipe/${file}`,
    });
    seg.setOptions({ modelSelection: 0 });
    await seg.initialize();
    segmenter = seg;
    return seg;
  } catch {
    segmenterFailed = true;
    return null;
  }
}

/** True when the vendored segmentation files are present and load. */
export async function isPersonSegmentationAvailable(): Promise<boolean> {
  const seg = await getSegmenter();
  return seg !== null;
}

/** Downscale `source` to `MODEL_WIDTH` wide (keeps aspect). */
function toModelCanvas(source: CanvasImageSource, sourceW: number, sourceH: number): HTMLCanvasElement {
  const scale = MODEL_WIDTH / Math.max(1, sourceW);
  const w = Math.max(1, Math.round(sourceW * scale));
  const h = Math.max(1, Math.round(sourceH * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) ctx.drawImage(source, 0, 0, w, h);
  return c;
}

/** Bilinear upscale of a grayscale mask to w×h. */
function upscaleMask(small: Uint8Array, sw: number, sh: number, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(sh - 1, (y / Math.max(1, h)) * sh);
    const y0 = Math.floor(sy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < w; x++) {
      const sx = Math.min(sw - 1, (x / Math.max(1, w)) * sw);
      const x0 = Math.floor(sx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const fx = sx - x0;
      const v =
        small[y0 * sw + x0] * (1 - fx) * (1 - fy) +
        small[y0 * sw + x1] * fx * (1 - fy) +
        small[y1 * sw + x0] * (1 - fx) * fy +
        small[y1 * sw + x1] * fx * fy;
      out[y * w + x] = Math.round(v);
    }
  }
  return out;
}

/**
 * Segment `source` and return a mask at `targetW`×`targetH`, or null
 * when the model is unavailable or the run fails. The mask is read
 * from the returned ImageBitmap via a correctly-sized canvas (an
 * unsized canvas reads only its 300×150 top-left corner — probe pitfall,
 * see RESEARCH.md §3a).
 */
export async function segmentPerson(
  source: CanvasImageSource,
  sourceW: number,
  sourceH: number,
  targetW: number,
  targetH: number,
): Promise<PersonMask | null> {
  const seg = await getSegmenter();
  if (!seg) return null;
  try {
    const modelCanvas = toModelCanvas(source, sourceW, sourceH);
    const result = await new Promise<{ segmentationMask: ImageBitmap | HTMLCanvasElement } | null>((resolve) => {
      const timer = setTimeout(() => resolve(null), 20000);
      seg.onResults((r) => {
        clearTimeout(timer);
        resolve(r);
      });
      seg.send({ image: modelCanvas }).catch(() => {
        clearTimeout(timer);
        resolve(null);
      });
    });
    if (!result || !result.segmentationMask) return null;
    const mask = result.segmentationMask;
    const mw = mask.width;
    const mh = mask.height;
    const c = document.createElement('canvas');
    c.width = mw;
    c.height = mh;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(mask, 0, 0);
    const px = ctx.getImageData(0, 0, mw, mh).data;
    const small = new Uint8Array(mw * mh);
    for (let i = 0; i < mw * mh; i++) small[i] = px[i * 4]; // mask lives in R
    return { data: upscaleMask(small, mw, mh, targetW, targetH), height: targetH, width: targetW };
  } catch {
    return null;
  }
}

/** Fraction of mask pixels > 128 (0–1). */
export function maskCoverage(mask: PersonMask): number {
  let n = 0;
  for (let i = 0; i < mask.data.length; i++) if (mask.data[i] > 128) n++;
  return mask.data.length === 0 ? 0 : n / mask.data.length;
}

/** Centre of the person region (mask > 128), in mask pixels, or null. */
export function maskCentroid(mask: PersonMask): { x: number; y: number } | null {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let y = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++) {
      if (mask.data[y * mask.width + x] > 128) {
        sx += x;
        sy += y;
        n++;
      }
    }
  }
  if (n === 0) return null;
  return { x: sx / n, y: sy / n };
}

/** True when the mask has a person worth tracking (≥5% coverage). */
export function maskHasPerson(mask: PersonMask): boolean {
  return maskCoverage(mask) >= 0.05;
}

/**
 * Draw a PersonMask onto a canvas (greyscale, value in R/G/B/A) so
 * the compositor and the GLSL engine can use it as a texture / alpha
 * source. The canvas is exactly mask-sized.
 */
export function maskToCanvas(mask: PersonMask): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = mask.width;
  c.height = mask.height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const img = ctx.createImageData(mask.width, mask.height);
  for (let i = 0; i < mask.data.length; i++) {
    const v = mask.data[i];
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ---- Throttled cache (preview + export share it) ----

interface CacheEntry {
  at: number;
  mask: PersonMask | null;
}

const cache = new Map<string, CacheEntry>();

export function cacheKey(clipId: string, time: number): string {
  return `${clipId}@${Math.floor(time * 1000 / THROTTLE_MS)}`;
}

/** Cached mask for (clip, throttled time), or null when not computed yet. */
export function getCachedMask(clipId: string, time: number): PersonMask | null {
  return cache.get(cacheKey(clipId, time))?.mask ?? null;
}

/**
 * Ensure a mask for (clip, time): returns the cached one when fresh,
 * otherwise segments `source` and caches it. Never throws; null means
 * "no person tracking for this frame" (caller falls back).
 */
export async function ensurePersonMask(
  source: CanvasImageSource,
  sourceW: number,
  sourceH: number,
  clipId: string,
  time: number,
  targetW: number,
  targetH: number,
): Promise<PersonMask | null> {
  const key = cacheKey(clipId, time);
  const hit = cache.get(key);
  if (hit) return hit.mask;
  const mask = await segmentPerson(source, sourceW, sourceH, targetW, targetH);
  cache.set(key, { at: Date.now(), mask });
  // Keep the cache small: drop entries older than ~5 s of wall time.
  if (cache.size > 64) {
    for (const [k, v] of cache) {
      if (Date.now() - v.at > 5000) cache.delete(k);
    }
  }
  return mask;
}
