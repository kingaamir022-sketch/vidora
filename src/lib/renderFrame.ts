/**
 * Shared timeline frame renderer (Phase 8, Section L).
 *
 * The frame helpers (text / sticker / background / drawing / captions)
 * and the full timeline composition used to live inside PreviewArea;
 * they were moved here verbatim so the PREVIEW and the OFFLINE EXPORT
 * render through exactly the same code — an exported file can never
 * drift from what the preview shows. PreviewArea calls
 * renderTimelineFrame on every playhead change; the export engine
 * (src/lib/exportEngine.ts) calls it once per output frame.
 *
 * Two differences between preview and export, both explicit:
 * - Preview renders at WORKING_MAX_WIDTH (960 px) for speed; export
 *   passes its real resolution via opts.maxWidth.
 * - Preview draws the REVERSED / FREEZE / TRANSITION / MASK badges;
 *   export hides them (opts.showBadges = false).
 */

import { evaluateClipAt, fitRect, renderClipFrame, rectsForLayout } from './compositor';
import { applyAdjustmentLayers, activeSegmentEffects } from './timeline';
import { glslEffectInstances } from './effects';
import { ensurePersonMask, maskToCanvas } from './personMask';
import { drawTransition, transitionProgress } from './transitions';
import { layoutRects } from './masks';
import { canvasBlendMode } from './color';
import { canvasFontFor, evaluateLoopAnimation, wrapLines } from './text';
import { graphemesOf, isPerLetterKind, letterAnimationState } from './textAnim';
import { captionStyleById, cueAt, wordAt } from './captions';
import { speedCurveSourceOffset } from './speedCurve';
import { decodeGif, gifFrameAt, gifFrameCanvas, type DecodedGif } from './gifDecoder';
import type { CaptionCue, Clip, TrackPoint, VidoraProject } from '../schema/project';

/** Caption overlay with word-level highlight (Phase 3, I-CAPTION-AUTO).
 * Draws the active cue in the active caption style; the word under the
 * playhead is highlighted. */
export function drawCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  cues: CaptionCue[],
  playhead: number,
  captionStyleId: string | undefined,
  w: number,
  h: number,
  /** v1.0.33 (Captions rail — "Bilingual captions"): when set and the
   * active cue has a translation in this language, a second line is
   * drawn under the main caption. */
  bilingualLanguage?: string,
): void {
  const cue = cueAt(cues, playhead);
  if (!cue) return;
  const style = captionStyleById(cue.styleId ?? captionStyleId);
  const active = wordAt(cue, playhead);
  ctx.save();
  // v1.0.33 ("Generate AI font"): AI-generated styles carry their own
  // font family; built-ins keep the default sans.
  ctx.font = `700 ${style.fontSize}px ${style.fontFamily ?? 'sans-serif'}`;
  const maxWidth = w * 0.8;
  // Wrap words into lines.
  const lines: { index: number; word: import('../schema/project').CaptionWord }[][] = [[]];
  let lineWidth = 0;
  const space = ctx.measureText(' ').width;
  cue.words.forEach((word, i) => {
    const ww = ctx.measureText(word.text).width;
    if (lineWidth + ww > maxWidth && lines[lines.length - 1].length > 0) {
      lines.push([]);
      lineWidth = 0;
    }
    lines[lines.length - 1].push({ index: i, word });
    lineWidth += ww + space;
  });
  const lineHeight = style.fontSize * 1.35;
  const blockHeight = lines.length * lineHeight;
  const top =
    style.position === 'top' ? h * 0.08 : style.position === 'center' ? h / 2 - blockHeight / 2 : h * 0.92 - blockHeight;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, li) => {
    const widths = line.map(({ word }) => ctx.measureText(word.text).width);
    const total = widths.reduce((a, b) => a + b, 0) + space * (line.length - 1);
    let x = (w - total) / 2;
    const y = top + li * lineHeight + style.fontSize;
    if (style.background !== 'transparent') {
      ctx.fillStyle = style.background;
      const pad = 8;
      ctx.fillRect((w - total) / 2 - pad, top + li * lineHeight - pad, total + pad * 2, lineHeight + pad);
    }
    line.forEach(({ index, word }, wi) => {
      const isActive = active?.index === index;
      const isPast = active ? index < active.index : false;
      ctx.globalAlpha = isPast ? 1 : isActive ? 1 : 0.55;
      if (isActive) {
        ctx.fillStyle = style.highlightBackground ?? '#7C3AED';
        ctx.fillRect(x - 3, y - style.fontSize - 2, widths[wi] + 6, style.fontSize + 8);
      }
      ctx.fillStyle = isActive ? (style.highlight ?? '#FFFFFF') : style.color;
      ctx.fillText(word.text, x, y);
      x += widths[wi] + space;
    });
    ctx.globalAlpha = 1;
  });
  // v1.0.33 (Bilingual captions): the translation line, smaller and
  // dimmer, directly under the main block — only when this cue has
  // one in the project's second language.
  const second = bilingualLanguage ? cue.translations?.[bilingualLanguage] : undefined;
  if (second) {
    const subSize = Math.round(style.fontSize * 0.75);
    ctx.font = `400 ${subSize}px ${style.fontFamily ?? 'sans-serif'}`;
    ctx.textAlign = 'center';
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = style.color;
    const subY = top + blockHeight + subSize + 6;
    ctx.fillText(second, w / 2, subY);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** Interpolated tracking position (preview-normalised 0–1) at an
 * absolute time, from manually placed points. */
export function trackingPositionAt(points: TrackPoint[], time: number): { x: number; y: number } | null {
  if (points.length === 0) return null;
  const sorted = [...points].sort((a, b) => a.time - b.time);
  if (time <= sorted[0].time) return { x: sorted[0].x, y: sorted[0].y };
  const last = sorted[sorted.length - 1];
  if (time >= last.time) return { x: last.x, y: last.y };
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (time >= a.time && time <= b.time) {
      const t = (time - a.time) / (b.time - a.time || 1);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
  }
  return null;
}

function makeFrameCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Centre of a text/sticker overlay clip in frame pixels (tracking
 * points win over positionX/Y when the clip is attached). */
function overlayCenter(clip: Clip, ev: { positionX: number; positionY: number; animOffsetX: number; animOffsetY: number }, absTime: number, w: number, h: number): { x: number; y: number } {
  if (clip.tracking) {
    const tp = trackingPositionAt(clip.tracking.points, absTime);
    if (tp) return { x: tp.x * w, y: tp.y * h };
  }
  return {
    x: w / 2 + ((ev.positionX + ev.animOffsetX) / 100) * w,
    y: h / 2 + ((ev.positionY + ev.animOffsetY) / 100) * h,
  };
}

/** Render a text clip (full style: font, fill/gradient, stroke, shadow,
 * glow, background box, alignment, line spacing, word wrap) to a frame. */
export function renderTextFrame(clip: Clip, localTime: number, absTime: number, w: number, h: number): HTMLCanvasElement {
  const frame = makeFrameCanvas(w, h);
  const ctx = frame.getContext('2d');
  const style = clip.text?.style;
  if (!ctx || !style) return frame;
  const ev = evaluateClipAt(clip, localTime);
  const loop = evaluateLoopAnimation(clip.animationLoop?.kind ?? 'none', localTime, clip.animationLoop?.duration ?? 2);
  const center = overlayCenter(clip, ev, absTime, w, h);

  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, ev.opacity * ev.animOpacity * loop.opacity));
  ctx.translate(center.x, center.y + loop.offsetY);
  ctx.rotate(((ev.rotation + ev.animRotation + loop.rotation) * Math.PI) / 180);
  const sx = ev.scaleX * ev.animScaleX * loop.scale;
  const sy = ev.scaleY * ev.animScaleY * loop.scale;
  ctx.scale(sx, sy);

  ctx.font = canvasFontFor(style);
  const maxWidth = w * 0.85;
  const lines = wrapLines(style.content || ' ', maxWidth, (t) => ctx.measureText(t).width);
  const lineHeight = style.fontSize * style.lineSpacing;
  const blockHeight = lines.length * lineHeight;
  const widths = lines.map((l) => ctx.measureText(l).width);
  const blockWidth = Math.max(...widths, 0);
  const top = -blockHeight / 2;

  // v1.0.25 (P10-MATCH): wipe reveal clips the whole block (bg too);
  // blur kind blurs the glyphs. Per-letter kinds draw glyph by glyph
  // below (src/lib/textAnim.ts) — same path for preview and export.
  if (ev.animRevealX < 1 || ev.animRevealY < 1) {
    const pad = style.backgroundPadding + 4;
    const bw = blockWidth + pad * 2;
    const bh = blockHeight + pad * 2;
    ctx.beginPath();
    ctx.rect(
      ev.animRevealFromRight ? bw / 2 - bw * ev.animRevealX : -bw / 2,
      top - pad + bh * (1 - ev.animRevealY),
      bw * ev.animRevealX,
      bh * ev.animRevealY,
    );
    ctx.clip();
  }
  const animIn = clip.animationIn;
  const animOut = clip.animationOut;
  let letterKind: string | null = null;
  let letterProg = 1;
  if (isPerLetterKind(animIn.kind) && localTime < animIn.duration) {
    letterKind = animIn.kind;
    letterProg = animIn.duration > 0 ? localTime / animIn.duration : 1;
  } else if (isPerLetterKind(animOut.kind) && localTime > clip.duration - animOut.duration) {
    letterKind = animOut.kind;
    letterProg = animOut.duration > 0 ? (clip.duration - localTime) / animOut.duration : 0;
  } else if (animIn.kind === 'letters-karaoke') {
    letterKind = animIn.kind;
    letterProg = 1;
  }

  // Background box behind the whole block.
  if (style.backgroundColor !== 'transparent') {
    const pad = style.backgroundPadding;
    ctx.fillStyle = style.backgroundColor;
    ctx.fillRect(-blockWidth / 2 - pad, top - pad, blockWidth + pad * 2, blockHeight + pad * 2);
  }

  ctx.textAlign = style.align;
  ctx.textBaseline = 'alphabetic';
  const alignX = style.align === 'left' ? -blockWidth / 2 : style.align === 'right' ? blockWidth / 2 : 0;

  // Fill (solid or gradient across the block).
  let fillStyle: string | CanvasGradient = style.fill;
  if (style.fillGradient) {
    const stops = [...style.fillGradient.matchAll(/#[0-9A-Fa-f]{6}/g)].map((m) => m[0]);
    if (stops.length >= 2) {
      const grad = ctx.createLinearGradient(-blockWidth / 2, 0, blockWidth / 2, 0);
      grad.addColorStop(0, stops[0]);
      grad.addColorStop(1, stops[stops.length - 1]);
      fillStyle = grad;
    }
  }
  if (style.glow.enabled) {
    ctx.shadowColor = style.glow.color;
    ctx.shadowBlur = style.glow.blur;
  } else if (style.shadow.enabled) {
    ctx.shadowColor = style.shadow.color;
    ctx.shadowBlur = style.shadow.blur;
    ctx.shadowOffsetX = style.shadow.offsetX;
    ctx.shadowOffsetY = style.shadow.offsetY;
  }

  if (ev.animBlur > 0) ctx.filter = `blur(${ev.animBlur.toFixed(1)}px)`;
  const totalGlyphs = lines.reduce((n, l) => n + (graphemesOf(l)?.length ?? l.length), 0);
  let glyphIndex = 0;
  lines.forEach((line, i) => {
    const y = top + i * lineHeight + style.fontSize;
    const glyphs = letterKind ? graphemesOf(line) : null;
    if (letterKind && glyphs) {
      // Per-letter path: stagger each grapheme (textAnim engine).
      const k = style.fontSize / 48;
      let x = style.align === 'left' ? -blockWidth / 2 : style.align === 'right' ? blockWidth / 2 - widths[i] : -widths[i] / 2;
      const baseAlpha = ctx.globalAlpha;
      for (const g of glyphs) {
        const gw = ctx.measureText(g).width;
        const st = letterAnimationState(letterKind, letterProg, glyphIndex, Math.max(1, totalGlyphs));
        glyphIndex += 1;
        if (g.trim() !== '' && st.opacity > 0) {
          ctx.save();
          ctx.globalAlpha = baseAlpha * st.opacity;
          ctx.translate(x + gw / 2 + st.offsetX * k, y + st.offsetY * k);
          ctx.rotate((st.rotation * Math.PI) / 180);
          ctx.scale(st.scaleX, st.scaleY);
          ctx.textAlign = 'center';
          if (st.blur > 0) ctx.filter = `blur(${st.blur.toFixed(1)}px)`; // v1.0.34 letters-blur
          if (style.fill !== 'transparent') {
            ctx.fillStyle = st.highlighted ? '#00D9D9' : fillStyle;
            ctx.fillText(g, 0, 0);
            if (style.glow.enabled) ctx.fillText(g, 0, 0);
          }
          if (style.strokeWidth > 0) {
            ctx.lineWidth = style.strokeWidth;
            ctx.strokeStyle = style.strokeColor;
            ctx.strokeText(g, 0, 0);
          }
          if (st.sparkle > 0) {
            // Original 4-point sparkle (glitter family evocation).
            const r = style.fontSize * 0.22 * st.sparkle;
            ctx.globalAlpha = baseAlpha * st.sparkle;
            ctx.fillStyle = '#FFD34D';
            ctx.beginPath();
            ctx.moveTo(gw / 2, -style.fontSize * 0.8 - r);
            ctx.lineTo(gw / 2 + r * 0.28, -style.fontSize * 0.8 - r * 0.28);
            ctx.lineTo(gw / 2 + r, -style.fontSize * 0.8);
            ctx.lineTo(gw / 2 + r * 0.28, -style.fontSize * 0.8 + r * 0.28);
            ctx.lineTo(gw / 2, -style.fontSize * 0.8 + r);
            ctx.lineTo(gw / 2 - r * 0.28, -style.fontSize * 0.8 + r * 0.28);
            ctx.lineTo(gw / 2 - r, -style.fontSize * 0.8);
            ctx.lineTo(gw / 2 - r * 0.28, -style.fontSize * 0.8 - r * 0.28);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
        x += gw;
      }
      ctx.textAlign = style.align;
    } else {
      glyphIndex += graphemesOf(line)?.length ?? line.length;
      if (style.fill !== 'transparent') {
        ctx.fillStyle = fillStyle;
        ctx.fillText(line, alignX, y);
        // Second pass makes the glow read on video.
        if (style.glow.enabled) ctx.fillText(line, alignX, y);
      }
      if (style.strokeWidth > 0) {
        ctx.lineWidth = style.strokeWidth;
        ctx.strokeStyle = style.strokeColor;
        ctx.strokeText(line, alignX, y);
      }
    }
    if (style.underline) {
      const lw = ctx.measureText(line).width;
      const startX = style.align === 'left' ? alignX : style.align === 'right' ? alignX - lw : alignX - lw / 2;
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = style.fill === 'transparent' ? style.strokeColor : style.fill;
      ctx.lineWidth = Math.max(1, style.fontSize / 16);
      ctx.beginPath();
      ctx.moveTo(startX, y + 4);
      ctx.lineTo(startX + lw, y + 4);
      ctx.stroke();
      ctx.restore();
    }
  });
  ctx.filter = 'none';
  ctx.restore();
  return frame;
}

/** Render a sticker/shape clip (procedural SVG image) to a frame.
 * `img` is a CanvasImageSource so decoded GIF frames (canvases) can
 * ride the same transform path as SVG sticker images. */
export function renderStickerFrame(
  clip: Clip,
  localTime: number,
  absTime: number,
  w: number,
  h: number,
  img: CanvasImageSource | null,
): HTMLCanvasElement {
  const frame = makeFrameCanvas(w, h);
  const ctx = frame.getContext('2d');
  if (!ctx || !img) return frame;
  const ev = evaluateClipAt(clip, localTime);
  const loop = evaluateLoopAnimation(clip.animationLoop?.kind ?? 'none', localTime, clip.animationLoop?.duration ?? 2);
  const center = overlayCenter(clip, ev, absTime, w, h);
  const sizeX = Math.min(w, h) * 0.35 * ev.scaleX * ev.animScaleX * loop.scale;
  const sizeY = Math.min(w, h) * 0.35 * ev.scaleY * ev.animScaleY * loop.scale;
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, ev.opacity * ev.animOpacity * loop.opacity));
  ctx.translate(center.x, center.y + loop.offsetY);
  ctx.rotate(((ev.rotation + ev.animRotation + loop.rotation) * Math.PI) / 180);
  // v1.0.25 (P10-MATCH): wipe reveal + blur for sticker/GIF clips too.
  if (ev.animRevealX < 1 || ev.animRevealY < 1) {
    ctx.beginPath();
    ctx.rect(
      ev.animRevealFromRight ? sizeX / 2 - sizeX * ev.animRevealX : -sizeX / 2,
      sizeY / 2 - sizeY * ev.animRevealY,
      sizeX * ev.animRevealX,
      sizeY * ev.animRevealY,
    );
    ctx.clip();
  }
  if (ev.animBlur > 0) ctx.filter = `blur(${ev.animBlur.toFixed(1)}px)`;
  ctx.drawImage(img, -sizeX / 2, -sizeY / 2, sizeX, sizeY);
  ctx.restore();
  return frame;
}

/** Render one decoded frame of a GIF sticker clip (Phase 5, v1.0.20).
 * The frame is picked by clip-local time, so the preview and the
 * export show the same frame at the same time. Returns null when the
 * GIF has not decoded yet (caller falls back to the static image). */
export function renderGifStickerFrame(
  clip: Clip,
  localTime: number,
  absTime: number,
  w: number,
  h: number,
  gif: DecodedGif,
): HTMLCanvasElement | null {
  const { index } = gifFrameAt(gif, localTime * 1000);
  const canvas = gifFrameCanvas(gif, index);
  if (!canvas) return null;
  return renderStickerFrame(clip, localTime, absTime, w, h, canvas);
}

/** GIF source for an image clip: the clip's own `gifSrc` when set, or
 * (for projects saved before Phase 5) the media item's src when that
 * media is a GIF. Undefined for still images. */
export function gifSrcForClip(project: VidoraProject, clip: Clip): string | undefined {
  if (clip.gifSrc) return clip.gifSrc;
  if (clip.mediaId) {
    const media = project.media.find((m) => m.id === clip.mediaId);
    if (media?.kind === 'gif') return media.src;
  }
  return undefined;
}

/** Render a procedural background clip (Phase 5, N-BACKGROUNDS): the SVG
 * fills the whole frame (cover), unlike square stickers. */
export function renderBackgroundFrame(
  clip: Clip,
  localTime: number,
  w: number,
  h: number,
  img: HTMLImageElement | null,
): HTMLCanvasElement {
  const frame = makeFrameCanvas(w, h);
  const ctx = frame.getContext('2d');
  if (!ctx || !img || img.naturalWidth === 0) return frame;
  const ev = evaluateClipAt(clip, localTime);
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, ev.opacity * ev.animOpacity));
  const cover = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * cover * ev.scaleX * ev.animScaleX;
  const dh = img.naturalHeight * cover * ev.scaleY * ev.animScaleY;
  ctx.translate(w / 2 + (ev.positionX / 100) * w, h / 2 + (ev.positionY / 100) * h);
  ctx.rotate(((ev.rotation + ev.animRotation) * Math.PI) / 180);
  ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  return frame;
}

/** Render a drawing clip (freehand strokes) to a frame. */
export function renderDrawingFrame(clip: Clip, localTime: number, w: number, h: number): HTMLCanvasElement {
  const frame = makeFrameCanvas(w, h);
  const ctx = frame.getContext('2d');
  if (!ctx || !clip.drawing) return frame;
  const ev = evaluateClipAt(clip, localTime);
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, ev.opacity * ev.animOpacity));
  ctx.translate(w / 2 + (ev.positionX / 100) * w, h / 2 + (ev.positionY / 100) * h);
  ctx.rotate((ev.rotation * Math.PI) / 180);
  ctx.scale(ev.scaleX, ev.scaleY);
  ctx.translate(-w / 2, -h / 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const stroke of clip.drawing.strokes) {
    if (stroke.points.length < 2) continue;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width * (w / 960);
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x * w, stroke.points[0].y * h);
    for (const p of stroke.points.slice(1)) ctx.lineTo(p.x * w, p.y * h);
    ctx.stroke();
  }
  ctx.restore();
  return frame;
}

export function formatTimecode(t: number, fps: number): string {
  // v1.0.17 (CF-200): round to the nearest frame FIRST — flooring
  // (t % 1) * fps loses exact frame boundaries to float error
  // (10 + 1/30 shows frame 00 instead of 01: 0.9999… floors to 0),
  // which made a bare-arrow frame step look like it did nothing.
  const totalFrames = Math.round(t * fps);
  const f = totalFrames % fps;
  const totalSeconds = Math.floor(totalFrames / fps);
  const s = totalSeconds % 60;
  const m = Math.floor(totalSeconds / 60) % 60;
  const h = Math.floor(totalSeconds / 3600);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}:${pad(f)}`;
}

// ---------------------------------------------------------------------------
// Shared timeline composition
// ---------------------------------------------------------------------------

/** Element caches shared by preview + offline export. One pool per
 * render session (the preview keeps one for the app's lifetime; an
 * export creates one per job and disposes it at the end). */
export interface RenderPool {
  bgImage: HTMLImageElement | null;
  images: Map<string, HTMLImageElement>;
  stickers: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
}

export function createRenderPool(): RenderPool {
  return { bgImage: null, images: new Map(), stickers: new Map(), videos: new Map() };
}

export function disposeRenderPool(pool: RenderPool): void {
  for (const el of pool.videos.values()) {
    el.pause();
    el.removeAttribute('src');
    el.load();
  }
  pool.videos.clear();
  pool.images.clear();
  pool.stickers.clear();
  pool.bgImage = null;
}

/** Source time inside a clip's media for an absolute timeline time. */
export function sourceTimeFor(clip: Clip, absTime: number): number {
  const local = Math.max(0, absTime - clip.start);
  if (clip.frozen) return clip.sourceStart;
  // v1.0.34 (C-SPEED): curve presets render — source offset is the
  // integral of the normalised multiplier (total consumption is
  // still duration × speed, only the pacing changes).
  const offset = speedCurveSourceOffset(clip.speedCurve ?? 'none', local, clip.duration, clip.speed);
  if (clip.reversed) {
    return clip.sourceStart + Math.max(0, (clip.sourceDuration ?? clip.duration) - offset);
  }
  return clip.sourceStart + offset;
}

function waitForEvent(el: HTMLVideoElement | HTMLImageElement, event: string, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      el.removeEventListener(event, onOk);
      resolve(ok);
    };
    const onOk = () => finish(true);
    const timer = window.setTimeout(() => finish(false), timeoutMs);
    el.addEventListener(event, onOk);
  });
}

/** Get (or create) the hidden video element for a clip, seeking it to
 * the exact source time for `absTime`. Resolves false when the video
 * has no usable frame yet (export counts it as a skipped clip). */
export async function seekVideoForFrame(pool: RenderPool, clip: Clip, absTime: number): Promise<boolean> {
  if (clip.type !== 'video' || !clip.src) return false;
  let el = pool.videos.get(clip.id);
  if (!el) {
    el = document.createElement('video');
    el.muted = true;
    el.playsInline = true;
    el.preload = 'auto';
    pool.videos.set(clip.id, el);
  }
  if (el.getAttribute('data-clip') !== clip.id || el.src !== clip.src) {
    el.setAttribute('data-clip', clip.id);
    el.src = clip.src;
    el.load();
  }
  const target = sourceTimeFor(clip, absTime);
  if (el.readyState < 1) {
    await waitForEvent(el, 'loadedmetadata', 5000);
  }
  // The first frame must actually be decoded before we report ready.
  // When the target equals the element's current time (frame 0), no
  // seek is issued below, so without this wait the first frame renders
  // black even though the media is fine (BUG-P8-004).
  if (el.readyState < 2) {
    await waitForEvent(el, 'loadeddata', 5000);
  }
  if (Math.abs(el.currentTime - target) > 0.05) {
    el.currentTime = Math.min(Math.max(0, target), Math.max(0, (el.duration || target) - 0.05));
    if (el.readyState >= 2 && Math.abs(el.currentTime - target) <= 0.05) return el.videoWidth > 0;
    const ok = await waitForEvent(el, 'seeked', 5000);
    if (!ok) return false;
  }
  return el.videoWidth > 0 && el.readyState >= 2;
}

export function videoElementFor(pool: RenderPool, clip: Clip): HTMLVideoElement | null {
  if (clip.type !== 'video' || !clip.src) return null;
  const el = pool.videos.get(clip.id);
  return el && el.videoWidth > 0 ? el : null;
}

/** Get (or load) the image element for an image/sticker clip. Resolves
 * null while the image is still loading or has failed. */
export async function imageElementFor(pool: RenderPool, clip: Clip): Promise<HTMLImageElement | null> {
  if ((clip.type !== 'image' && clip.type !== 'sticker') || !clip.src) return null;
  let img = pool.images.get(clip.id);
  if (!img) {
    img = new Image();
    img.src = clip.src;
    pool.images.set(clip.id, img);
  }
  if (img.complete && img.naturalWidth > 0) return img;
  if (img.complete) return null;
  const ok = await waitForEvent(img, 'load', 5000);
  return ok && img.naturalWidth > 0 ? img : null;
}

/** Image element for a procedural sticker SVG (cached by SVG string). */
export function stickerElementFor(pool: RenderPool, svg: string): HTMLImageElement | null {
  let img = pool.stickers.get(svg);
  if (!img) {
    img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    pool.stickers.set(svg, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Load an arbitrary image URL (used for a clip background image). */
export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export interface RenderFrameOptions {
  /** Abort predicate for async draws (preview: a newer playhead wins). */
  isCurrent?: () => boolean;
  /** v1.0.34 (compound tabs): recursion depth for compound clips
   * rendering their inner timeline (guard against nested loops). */
  compoundDepth?: number;
  /** Draw the REVERSED / FREEZE / TRANSITION / MASK badges (preview only). */
  maskEditing?: boolean;
  /** Full-resolution render cap for renderClipFrame (preview: 960). */
  maxWidth?: number;
  /** Draw the status badges (preview: true; export: false). */
  showBadges?: boolean;
  /** v1.0.33 (Settings → Performance): skip the WebGL2 GLSL pass in
   * the preview when hardware decoding is OFF. Export never sets it. */
  disableGlsl?: boolean;
}

export interface RenderFrameReport {
  /** Clips that were visible but had no playable frame (no media loaded). */
  skippedClips: string[];
}

/**
 * Composite one timeline frame into `ctx` at absolute time `time`.
 * This is the exact composition the preview used before Phase 8 —
 * backgrounds, base video/image clip (with transition-in), overlays
 * bottom-to-top, caption overlay, layout modes (full / PiP / split).
 * Returns the names of visible clips that could not be drawn (no
 * media in this session) so the export can warn instead of failing.
 */
export async function renderTimelineFrame(
  ctx: CanvasRenderingContext2D,
  project: VidoraProject,
  time: number,
  W: number,
  H: number,
  fps: number,
  pool: RenderPool,
  opts: RenderFrameOptions = {},
): Promise<RenderFrameReport> {
  const showBadges = opts.showBadges ?? false;
  const maxWidth = opts.maxWidth;
  const frameIndex = Math.floor(time * fps);
  const skipped: string[] = [];
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  const visibleClips: Clip[] = [];
  for (const track of project.tracks) {
    if (track.hidden || track.kind === 'audio') continue;
    for (const clip of track.clips) {
      // v1.0.34 (V activate/deactivate): deactivated clips are invisible.
      if (clip.disabled) continue;
      if (time >= clip.start && time < clip.start + clip.duration) visibleClips.push(clip);
    }
  }
  const primaryClip = visibleClips.length > 0 ? visibleClips[visibleClips.length - 1] : null;
  const secondaryClips = visibleClips.filter((c) => c.id !== primaryClip?.id);

  if (!primaryClip) {
    // v1.0.2 (D2): CapCut's empty preview is a plain dark canvas — no
    // project-name / import-hint text drawn here. Files arrive via
    // drag-drop or Media → Import; the canvas stays empty until then.
    drawCaptionOverlay(ctx, project.captions ?? [], time, project.captionStyleId, W, H, project.bilingualLanguage);
    return { skippedClips: skipped };
  }

  // Seek every visible video clip to this frame's time first.
  for (const clip of visibleClips) {
    if (clip.type === 'video') {
      const ok = await seekVideoForFrame(pool, clip, time);
      if (!ok) skipped.push(clip.name);
    }
  }
  if (opts.isCurrent && !opts.isCurrent()) return { skippedClips: skipped };

  // Base media clip (BUG-P5-001): the last visible video/image clip,
  // not the last clip of any type, so text/sticker overlays sit ON the
  // video instead of replacing it in the preview.
  const baseClip = [...visibleClips].reverse().find((c) => c.type === 'video' || c.type === 'image') ?? null;

  const frameFor = async (clip: Clip): Promise<HTMLCanvasElement | null> => {
    const local = Math.max(0, time - clip.start);
    // v1.0.16 (GAP-02/03): effect segments apply ONLY within their span.
    // The clip's whole-clip effects stay as they are (old projects keep
    // rendering exactly as before); active segment effects are appended
    // for THIS frame only. This gates preview AND export, because the
    // export engine renders through renderTimelineFrame.
    const active = activeSegmentEffects(project, clip, time);
    const layered = applyAdjustmentLayers(project, clip, time);
    const gated: Clip = active.length > 0 ? { ...layered, effects: [...layered.effects, ...active] } : layered;
    // Phase 7: the ML person mask (MediaPipe) — only when the gated clip
    // has a body-only effect or ML background removal. The mask is
    // computed from the SOURCE frame (before effects) at the compositor's
    // working size, throttled + cached in personMask.ts; null = the
    // whole-frame fallback (segmentation unavailable or no person).
    const maskFor = async (
      source: CanvasImageSource,
      sourceW: number,
      sourceH: number,
    ): Promise<HTMLCanvasElement | null> => {
      const hasBody = glslEffectInstances(gated.effects).some((e) => e.isBody);
      const needsMlBg = gated.aiBgRemove && gated.aiBgMode === 'ml';
      if (!hasBody && !needsMlBg) return null;
      const scale = Math.min(1, (maxWidth ?? 960) / Math.max(1, W));
      const w = Math.max(1, Math.round(W * scale));
      const h = Math.max(1, Math.round(H * scale));
      const mask = await ensurePersonMask(source, sourceW, sourceH, clip.id, time, w, h);
      return mask ? maskToCanvas(mask) : null;
    };
    // v1.0.34 (compound tabs): a compound clip renders its INNER
    // timeline at clip-local time, recursively — preview and export
    // show the real composite, and inner edits reflect immediately.
    if (clip.isCompound && clip.compoundTracks && clip.compoundTracks.length > 0 && (opts.compoundDepth ?? 0) < 4) {
      const innerCanvas = makeFrameCanvas(W, H);
      const innerCtx = innerCanvas.getContext('2d');
      if (innerCtx) {
        const innerProject: VidoraProject = {
          ...project,
          captions: [],
          tracks: clip.compoundTracks as unknown as VidoraProject['tracks'],
        };
        await renderTimelineFrame(innerCtx, innerProject, local, W, H, fps, pool, {
          ...opts,
          compoundDepth: (opts.compoundDepth ?? 0) + 1,
          showBadges: false,
        });
        return innerCanvas;
      }
    }
    if (clip.type === 'video') {
      const el = videoElementFor(pool, clip);
      if (!el || el.videoWidth === 0) return null;
      return renderClipFrame(el, el.videoWidth, el.videoHeight, gated, local, frameIndex, W, H, maxWidth, {
        disableGlsl: opts.disableGlsl,
        personMask: await maskFor(el, el.videoWidth, el.videoHeight),
      });
    }
    if (clip.type === 'image') {
      // Phase 5 (v1.0.20, GIF engine): imported GIFs play through the
      // decoder — the frame is picked by clip-local time, so preview
      // and export agree. A decode failure falls through to the
      // browser's static image (the old behaviour).
      const gifSrc = gifSrcForClip(project, clip);
      if (gifSrc) {
        const gif = await decodeGif(gifSrc);
        if (gif) {
          const { index } = gifFrameAt(gif, local * 1000);
          const frameCanvas = gifFrameCanvas(gif, index);
          if (frameCanvas) {
            return renderClipFrame(frameCanvas, gif.width, gif.height, gated, local, frameIndex, W, H, maxWidth, {
              disableGlsl: opts.disableGlsl,
              personMask: await maskFor(frameCanvas, gif.width, gif.height),
            });
          }
        }
      }
      const img = await imageElementFor(pool, clip);
      if (!img) return null;
      return renderClipFrame(img, img.naturalWidth, img.naturalHeight, gated, local, frameIndex, W, H, maxWidth, {
        disableGlsl: opts.disableGlsl,
        personMask: await maskFor(img, img.naturalWidth, img.naturalHeight),
      });
    }
    if (clip.type === 'sticker') {
      if (clip.drawing) return renderDrawingFrame(clip, local, W, H);
      // Phase 5 (v1.0.20, GIF engine): bundled GIF sticker clips —
      // decoded frame by clip-local time; decode failure falls back
      // to the browser image (clip.src = the same .gif file).
      if (clip.gifSrc) {
        const gif = await decodeGif(clip.gifSrc);
        if (gif) {
          const gifFrame = renderGifStickerFrame(clip, local, time, W, H, gif);
          if (gifFrame) return gifFrame;
        }
      }
      if (clip.sticker?.category === 'Backgrounds') return renderBackgroundFrame(clip, local, W, H, stickerElementFor(pool, clip.sticker.svg));
      if (clip.sticker) return renderStickerFrame(clip, local, time, W, H, stickerElementFor(pool, clip.sticker.svg));
      const img = await imageElementFor(pool, clip);
      if (!img) return null;
      return renderClipFrame(img, img.naturalWidth, img.naturalHeight, gated, local, frameIndex, W, H, maxWidth, {
        disableGlsl: opts.disableGlsl,
        personMask: await maskFor(img, img.naturalWidth, img.naturalHeight),
      });
    }
    if (clip.type === 'text') {
      return renderTextFrame(clip, local, time, W, H);
    }
    return null;
  };

  const primaryFrame = await frameFor(primaryClip);
  if (opts.isCurrent && !opts.isCurrent()) return { skippedClips: skipped };

  // Base frame up front (v1.0.15, BUG-CF-179): the blurred background
  // below needs the base clip's rendered frame. Same frame the normal
  // branch draws — computed once, reused there.
  const baseFrame = baseClip ? (baseClip === primaryClip ? primaryFrame : await frameFor(baseClip)) : null;
  if (opts.isCurrent && !opts.isCurrent()) return { skippedClips: skipped };

  // Draw a rendered clip frame with the clip's blend mode applied live
  // (CapCut Blend dropdown: Normal, Overlay, Screen, ...). The frame
  // already carries the clip's opacity from the compositor.
  const drawBlended = (frame: HTMLCanvasElement, clip: Clip, x: number, y: number, w: number, h: number) => {
    ctx.save();
    ctx.globalCompositeOperation = canvasBlendMode(clip.adjustment.blendMode);
    ctx.drawImage(frame, x, y, w, h);
    ctx.restore();
  };

  // Source pixel size of a video/image clip's media (for the blur
  // background's cover math). Null when the media is not loaded yet.
  const baseSourceSize = (clip: Clip): { w: number; h: number } | null => {
    if (clip.type === 'video') {
      const el = videoElementFor(pool, clip);
      return el && el.videoWidth > 0 ? { h: el.videoHeight, w: el.videoWidth } : null;
    }
    if (clip.type === 'image' || clip.type === 'sticker') {
      const img = clip.src ? pool.images.get(clip.src) : undefined;
      return img && img.naturalWidth > 0 ? { h: img.naturalHeight, w: img.naturalWidth } : null;
    }
    return null;
  };

  // Background behind the primary frame (from the base media clip).
  const bg = (baseClip ?? primaryClip).background;
  if (bg.type === 'color') {
    ctx.fillStyle = bg.color;
    ctx.fillRect(0, 0, W, H);
  } else if (bg.type === 'gradient') {
    const stops = [...bg.gradient.matchAll(/#[0-9A-Fa-f]{6}/g)].map((m) => m[0]);
    const grad = ctx.createLinearGradient(0, 0, W, H);
    if (stops.length >= 2) {
      grad.addColorStop(0, stops[0]);
      grad.addColorStop(1, stops[1]);
    } else {
      grad.addColorStop(0, '#7C3AED');
      grad.addColorStop(1, '#06B6D4');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  } else if (bg.type === 'image' && pool.bgImage) {
    ctx.drawImage(pool.bgImage, 0, 0, W, H);
  } else if (baseFrame && baseClip) {
    // v1.0.15 (BUG-CF-179): blurred COVER background, exactly like
    // CapCut — the base clip's frame scaled to COVER the whole preview,
    // so a square video fills the side bars with blurred video instead
    // of leaving them pure black. The old code stretched the contain
    // frame (mostly transparent) over the canvas: the blur only softened
    // the edges and the bars stayed black. The cover rect uses the
    // clip's cropped source aspect; the clip's own position/scale are
    // intentionally NOT applied here (CapCut's background is the raw
    // video, blurred) — for the default clip (scale 1, centred) the
    // content rect is exact by construction (shared fitRect).
    const src = baseSourceSize(baseClip);
    ctx.save();
    ctx.filter = 'blur(24px) brightness(0.6)';
    if (src) {
      const crop = baseClip.crop ?? { height: 1, width: 1, x: 0, y: 0 };
      const sW = Math.max(1, src.w * crop.width);
      const sH = Math.max(1, src.h * crop.height);
      const r = fitRect(sW, sH, baseClip.fit, baseFrame.width, baseFrame.height);
      const a = sW / sH;
      const A = W / H;
      let dw: number;
      let dh: number;
      if (a > A) {
        dh = H;
        dw = H * a;
      } else {
        dw = W;
        dh = W / a;
      }
      ctx.drawImage(baseFrame, r.x, r.y, r.w, r.h, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else {
      ctx.drawImage(baseFrame, 0, 0, W, H);
    }
    ctx.restore();
  } else if (primaryFrame) {
    // No base media clip (text/sticker only): keep the old stretch-blur
    // of the primary frame so the background is never empty.
    ctx.save();
    ctx.filter = 'blur(24px) brightness(0.6)';
    ctx.drawImage(primaryFrame, 0, 0, W, H);
    ctx.restore();
  }

  const mode = primaryClip.layoutMode;
  const isSplit = mode === 'split2' || mode === 'split3' || mode === 'split4';
  const isPip = mode === 'pip';

  if (isSplit) {
    const all = [primaryClip, ...secondaryClips];
    const rects = layoutRects(mode, W, H);
    for (let i = 0; i < Math.min(all.length, rects.length); i += 1) {
      const clip = all[i];
      const f = clip === primaryClip ? primaryFrame : await frameFor(clip);
      if (!f) continue;
      const r = rects[i];
      drawBlended(f, clip, r.x, r.y, r.width, r.height);
    }
  } else if (isPip) {
    if (primaryFrame) drawBlended(primaryFrame, primaryClip, 0, 0, W, H);
    const rects = rectsForLayout('pip', W, H);
    const pipClip = secondaryClips[0];
    if (pipClip) {
      const f = await frameFor(pipClip);
      if (f) {
        const r = rects[0];
        drawBlended(f, pipClip, r.x, r.y, r.width, r.height);
      }
    }
  } else {
    // Normal mode (BUG-P5-001 fix): composite ALL visible clips
    // bottom-to-top — backgrounds, then the base video/image clip
    // (with its transition-in), then text/sticker overlays.
    const isBg = (c: Clip) => c.sticker?.category === 'Backgrounds';
    for (const clip of visibleClips.filter(isBg)) {
      const f = clip === primaryClip ? primaryFrame : await frameFor(clip);
      if (f) drawBlended(f, clip, 0, 0, W, H);
    }
    if (baseClip) {
      const baseLocal = Math.max(0, time - baseClip.start);
      // v1.0.15: baseFrame was already rendered up front for the blur
      // background — reuse it instead of rendering the clip twice.
      if (baseFrame) {
        const tr = baseClip.transitionIn;
        if (tr && baseLocal < tr.duration) {
          const prev = project.tracks
            .find((t) => t.id === baseClip.trackId)
            ?.clips.filter((c) => c.id !== baseClip.id && c.start + c.duration <= baseClip.start + 0.01)
            .sort((a, b) => b.start + b.duration - (a.start + a.duration))[0];
          if (prev) {
            const prevFrame = await frameFor({ ...prev, start: prev.start, duration: prev.duration });
            drawTransition(ctx, prevFrame, baseFrame, tr.type, transitionProgress(baseLocal, tr.duration), tr.direction, W, H);
          } else {
            drawBlended(baseFrame, baseClip, 0, 0, W, H);
          }
        } else {
          drawBlended(baseFrame, baseClip, 0, 0, W, H);
        }
      } else {
        ctx.fillStyle = '#71717a';
        ctx.font = '15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(baseClip.name, W / 2, H / 2);
      }
    }
    for (const clip of visibleClips) {
      if (isBg(clip) || clip === baseClip) continue;
      const f = clip === primaryClip ? primaryFrame : await frameFor(clip);
      if (f) drawBlended(f, clip, 0, 0, W, H);
    }
  }

  // Caption overlay (word-level highlight) on top of everything.
  drawCaptionOverlay(ctx, project.captions ?? [], time, project.captionStyleId, W, H, project.bilingualLanguage);
  if (opts.isCurrent && !opts.isCurrent()) return { skippedClips: skipped };

  if (showBadges) {
    if (primaryClip.reversed) {
      ctx.fillStyle = 'rgba(124,58,237,0.85)';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('REVERSED', 10, 20);
    }
    if (primaryClip.frozen) {
      ctx.fillStyle = 'rgba(6,182,212,0.9)';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('FREEZE FRAME', 10, 38);
    }
    if (primaryClip.transitionIn && Math.max(0, time - primaryClip.start) < primaryClip.transitionIn.duration) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`TRANSITION: ${primaryClip.transitionIn.type.toUpperCase()}`, 10, 56);
    }
    if (primaryClip.mask) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`MASK: ${primaryClip.mask.shape.toUpperCase()}${opts.maskEditing ? ' — click to add pen points' : ''}`, 10, 74);
    }
  }

  return { skippedClips: skipped };
}
