/**
 * GIF decoder (Phase 5, v1.0.20 — GIF engine).
 *
 * Decodes GIF89a files with `gifuct-js` (MIT) into composited RGBA
 * frames so the preview AND the export can pick the exact frame for
 * a clip-local time. The browser's own <img> GIF decoding is
 * deliberately NOT used for timeline clips: it shows whatever frame
 * the browser happens to be on, with no timing or loop control, so
 * the preview and an exported MP4 could never agree.
 *
 * Decoding is DOM-free (pure pixel buffers) except for
 * `gifFrameCanvas`, which turns a decoded frame into a canvas for
 * drawImage. Every public function here is failure-safe: a bad file
 * resolves to null, never throws into the render path.
 */
import { decompressFrames, parseGIF } from 'gifuct-js';

/** One composited frame: full-canvas RGBA, ready for putImageData. */
export interface GifFrame {
  /** Per-frame display time in ms (GIF delay x 10, clamped). */
  delayMs: number;
  height: number;
  /** Full-frame RGBA pixels (width x height x 4). */
  rgba: Uint8ClampedArray<ArrayBuffer>;
  width: number;
}

export interface DecodedGif {
  /** Total loop duration in ms (sum of frame delays). */
  durationMs: number;
  frames: GifFrame[];
  height: number;
  /** Netscape loop count: 0 = forever, -1 = unknown / play once. */
  loopCount: number;
  src: string;
  width: number;
}

/** gifuct-js reports delays in ms already; 0 means "unspecified",
 * which browsers render as ~100 ms, and sub-20 ms delays are clamped
 * to 20 ms by browsers too. Mirror that here. */
export function normaliseDelayMs(rawMs: number): number {
  if (!Number.isFinite(rawMs) || rawMs <= 0) return 100;
  return Math.max(20, Math.round(rawMs));
}

/** Composite gifuct-js patches into full frames, honouring disposal.
 * Disposal 0/1 = keep the frame on the canvas; 2 = clear the frame
 * rect to transparent after display; 3 = restore the canvas to how
 * it looked before this frame. Pure function (no DOM), so unit tests
 * can drive it with a decoded buffer. */
export function compositeGifFrames(
  parsed: ReturnType<typeof parseGIF>,
): { durationMs: number; frames: GifFrame[]; height: number; loopCount: number; width: number } {
  const width = parsed.lsd.width;
  const height = parsed.lsd.height;
  const raw = decompressFrames(parsed, true);
  // Netscape looping extension lives in an application frame.
  let loopCount = -1;
  for (const f of parsed.frames) {
    const app = f as unknown as { application?: { blocks?: number[]; id?: string } };
    if (app.application?.id === 'NETSCAPE2.0' && app.application.blocks) {
      const blocks = app.application.blocks;
      // blocks: [1, lo, hi] — loop count, 0 = forever.
      if (blocks.length >= 3) loopCount = blocks[1] | (blocks[2] << 8);
    }
  }
  const canvas = new Uint8ClampedArray(width * height * 4);
  const frames: GifFrame[] = [];
  let durationMs = 0;
  let prevSnapshot: Uint8ClampedArray | null = null;
  for (const fr of raw) {
    const delayMs = normaliseDelayMs(fr.delay);
    const { dims } = fr;
    const patch = fr.patch;
    // A truncated file can still "parse" (gifuct-js is lenient) with
    // a short/zero-filled patch — reject it rather than render
    // garbage. decodeGifBuffer turns this throw into null.
    if (!patch || patch.length < dims.width * dims.height * 4) {
      throw new Error('GIF frame patch is truncated');
    }
    if (dims.width <= 0 || dims.height <= 0 || dims.left < 0 || dims.top < 0) {
      throw new Error('GIF frame has invalid dimensions');
    }
    if (fr.disposalType === 3) prevSnapshot = canvas.slice();
    // Alpha-over composite of the patch rect onto the canvas.
    for (let y = 0; y < dims.height; y += 1) {
      const cy = dims.top + y;
      if (cy < 0 || cy >= height) continue;
      for (let x = 0; x < dims.width; x += 1) {
        const cx = dims.left + x;
        if (cx < 0 || cx >= width) continue;
        const po = (y * dims.width + x) * 4;
        const pa = patch[po + 3];
        if (pa === 0) continue;
        const co = (cy * width + cx) * 4;
        if (pa === 255) {
          canvas[co] = patch[po];
          canvas[co + 1] = patch[po + 1];
          canvas[co + 2] = patch[po + 2];
          canvas[co + 3] = 255;
        } else {
          const a = pa / 255;
          canvas[co] = Math.round(patch[po] * a + canvas[co] * (1 - a));
          canvas[co + 1] = Math.round(patch[po + 1] * a + canvas[co + 1] * (1 - a));
          canvas[co + 2] = Math.round(patch[po + 2] * a + canvas[co + 2] * (1 - a));
          canvas[co + 3] = Math.max(canvas[co + 3], pa);
        }
      }
    }
    frames.push({ delayMs, height, rgba: canvas.slice(), width });
    durationMs += delayMs;
    if (fr.disposalType === 2) {
      for (let y = 0; y < dims.height; y += 1) {
        const cy = dims.top + y;
        if (cy < 0 || cy >= height) continue;
        for (let x = 0; x < dims.width; x += 1) {
          const cx = dims.left + x;
          if (cx < 0 || cx >= width) continue;
          const co = (cy * width + cx) * 4;
          canvas[co] = 0;
          canvas[co + 1] = 0;
          canvas[co + 2] = 0;
          canvas[co + 3] = 0;
        }
      }
    } else if (fr.disposalType === 3 && prevSnapshot) {
      canvas.set(prevSnapshot);
    }
  }
  return { durationMs, frames, height, loopCount, width };
}

/** Decode a GIF from raw bytes. Returns null on any failure. */
export function decodeGifBuffer(buf: ArrayBuffer, src = ''): DecodedGif | null {
  try {
    if (!buf || buf.byteLength < 13) return null;
    // GIF trailer byte (0x3B): a file without it is truncated or
    // corrupt. gifuct-js parses truncated input leniently, so this
    // explicit check is what keeps a half-downloaded GIF from
    // rendering as a garbage frame.
    if (new Uint8Array(buf)[buf.byteLength - 1] !== 0x3b) return null;
    const parsed = parseGIF(buf);
    if (!parsed || !parsed.lsd || parsed.lsd.width <= 0 || parsed.lsd.height <= 0) return null;
    const { durationMs, frames, height, loopCount, width } = compositeGifFrames(parsed);
    if (frames.length === 0 || durationMs <= 0) return null;
    return { durationMs, frames, height, loopCount, src, width };
  } catch {
    return null;
  }
}

const MAX_CACHED_GIFS = 6;
/** Decoded-GIF cache, keyed by src (LRU-ish: oldest evicted past the cap). */
const gifCache = new Map<string, Promise<DecodedGif | null>>();

export function clearGifCache(): void {
  gifCache.clear();
}

/** Fetch + decode a GIF, cached by src. Never throws; null on failure. */
export async function decodeGif(src: string): Promise<DecodedGif | null> {
  const cached = gifCache.get(src);
  if (cached) return cached;
  const job = (async (): Promise<DecodedGif | null> => {
    try {
      const res = await fetch(src);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      return decodeGifBuffer(buf, src);
    } catch {
      return null;
    }
  })();
  gifCache.set(src, job);
  // Evict the oldest entries past the cap (the in-flight promise
  // itself stays usable for its caller).
  while (gifCache.size > MAX_CACHED_GIFS) {
    const oldest = gifCache.keys().next().value;
    if (oldest === undefined) break;
    gifCache.delete(oldest);
  }
  return job;
}

/** Frame index for a clip-local time (ms), looping forever. A
 * non-looping GIF (loopCount > 0) still loops visually on the
 * timeline — clips outlive one pass, and freezing on the last frame
 * would look broken. */
export function gifFrameIndexAt(gif: DecodedGif, localTimeMs: number): number {
  if (gif.frames.length === 0 || gif.durationMs <= 0) return 0;
  let t = localTimeMs % gif.durationMs;
  if (t < 0) t += gif.durationMs;
  let acc = 0;
  for (let i = 0; i < gif.frames.length; i += 1) {
    acc += gif.frames[i].delayMs;
    if (t < acc) return i;
  }
  return gif.frames.length - 1;
}

/** The decoded frame at a clip-local time (ms). Pure. */
export function gifFrameAt(gif: DecodedGif, localTimeMs: number): { frame: GifFrame; index: number } {
  const index = gifFrameIndexAt(gif, localTimeMs);
  return { frame: gif.frames[index], index };
}

/** Convenience for the renderer: decode (cached) then pick the frame
 * for a clip-local time. Null when the GIF cannot be decoded. */
export async function gifFrameAtTime(
  src: string,
  localTimeMs: number,
): Promise<{ frame: GifFrame; gif: DecodedGif; index: number } | null> {
  const gif = await decodeGif(src);
  if (!gif) return null;
  const { frame, index } = gifFrameAt(gif, localTimeMs);
  return { frame, gif, index };
}

/** Per-GIF lazily-built canvases (one per frame index) for drawImage. */
const frameCanvasCache = new WeakMap<DecodedGif, Map<number, HTMLCanvasElement>>();

/** Canvas holding one decoded frame, cached per (gif, index).
 * Browser-only (needs document); returns null outside a DOM. */
export function gifFrameCanvas(gif: DecodedGif, index: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const frame = gif.frames[index];
  if (!frame) return null;
  let byIndex = frameCanvasCache.get(gif);
  if (!byIndex) {
    byIndex = new Map();
    frameCanvasCache.set(gif, byIndex);
  }
  let canvas = byIndex.get(index);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = frame.width;
    canvas.height = frame.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.putImageData(new ImageData(frame.rgba, frame.width, frame.height), 0, 0);
    byIndex.set(index, canvas);
  }
  return canvas;
}
