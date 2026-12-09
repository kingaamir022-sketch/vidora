/**
 * Preview-canvas hit-testing + selection-box geometry (v1.0.12,
 * BUG-CF-046/047).
 *
 * CapCut behavior (user request 2026-12-03): clicking an element in the
 * preview selects its clip in the timeline below, and dragging the
 * element on the preview moves it on the video. Until now the preview
 * canvas did nothing on pointer-down with the default move tool — the
 * user could only select via the timeline.
 *
 * The preview is a single 2D canvas drawn by renderTimelineFrame, so
 * hit-testing must mirror the compositor's layout math exactly, or the
 * click would select a different element than the one drawn under the
 * cursor. This module reuses the same evaluators the renderer uses:
 * evaluateClipAt (keyframes + in/out animation), evaluateLoopAnimation
 * (loop/motion kinds), trackingPositionAt (motion-tracked clips), and
 * the same centre/size formulas as renderTextFrame / renderStickerFrame
 * / renderClipFrame. Where the renderer ignores a value, so do we:
 * loop.offsetX is never applied by the text/sticker renderers (only
 * loop.offsetY is), and video/image clips get no loop transform at all
 * (renderClipFrame never evaluates the loop) — the hit rect must match
 * what is actually drawn, not what the animation model intends.
 *
 * Coordinates are frame pixels (the canvas backing store, W x H). The
 * caller converts pointer events to frame pixels (normalized * size).
 * Draw order mirrors renderTimelineFrame's normal mode: backgrounds,
 * then the base video/image clip, then text/sticker overlays in track
 * order. Split/PiP layouts draw each clip's frame into a layout rect,
 * so the hit rect there is the layout rect itself.
 */

import { evaluateClipAt } from './compositor';
import { layoutRects } from './masks';
import { trackingPositionAt } from './renderFrame';
import { canvasFontFor, evaluateLoopAnimation, wrapLines } from './text';
import type { Clip, VidoraProject } from '../schema/project';

/** Centre + size + rotation (degrees) of one element in frame pixels. */
export interface FrameRect {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rotation: number;
}

export interface ClipHit {
  clip: Clip;
  trackId: string;
  rect: FrameRect;
}

/** Source pixel size of a video/image clip's media (for the drawn rect).
 *  When unknown (media not loaded yet) the frame aspect is used. */
export type SourceSizeFor = (clip: Clip) => { w: number; h: number } | undefined;

/** How far outside a rect a click still counts (thin text is hard to hit). */
const HIT_TOLERANCE_FRACTION = 0.01;
const HIT_TOLERANCE_MIN_PX = 4;

/** Offscreen 2D context for measuring text blocks (same font as the renderer). */
let measureCtx: CanvasRenderingContext2D | null = null;
function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCtx) {
    const c = document.createElement('canvas');
    measureCtx = c.getContext('2d');
  }
  return measureCtx;
}

function overlayCenter(
  clip: Clip,
  ev: { positionX: number; positionY: number; animOffsetX: number; animOffsetY: number },
  absTime: number,
  w: number,
  h: number,
): { x: number; y: number } {
  if (clip.tracking) {
    const tp = trackingPositionAt(clip.tracking.points, absTime);
    if (tp) return { x: tp.x * w, y: tp.y * h };
  }
  return {
    x: w / 2 + ((ev.positionX + ev.animOffsetX) / 100) * w,
    y: h / 2 + ((ev.positionY + ev.animOffsetY) / 100) * h,
  };
}

/**
 * The on-canvas rect of one clip at an absolute timeline time, or null
 * when the clip has no positioned visual (audio, freehand drawing).
 * localTime is the clip-local time (absTime - clip.start, clamped >= 0).
 */
export function clipFrameRect(
  clip: Clip,
  localTime: number,
  absTime: number,
  W: number,
  H: number,
  sourceSizeFor?: SourceSizeFor,
): FrameRect | null {
  const ev = evaluateClipAt(clip, localTime);
  const loop = evaluateLoopAnimation(clip.animationLoop?.kind ?? 'none', localTime, clip.animationLoop?.duration ?? 2);
  const center = overlayCenter(clip, ev, absTime, W, H);

  if (clip.type === 'sticker') {
    if (clip.drawing) return null;
    if (clip.sticker?.category === 'Backgrounds') {
      return { cx: W / 2, cy: H / 2, w: W, h: H, rotation: 0 };
    }
    if (clip.sticker) {
      const scaleEffX = ev.scaleX * ev.animScaleX * loop.scale;
      const scaleEffY = ev.scaleY * ev.animScaleY * loop.scale;
      const sizeX = Math.min(W, H) * 0.35 * scaleEffX;
      const sizeY = Math.min(W, H) * 0.35 * scaleEffY;
      return {
        cx: center.x,
        cy: center.y + loop.offsetY,
        w: sizeX,
        h: sizeY,
        rotation: ev.rotation + ev.animRotation + loop.rotation,
      };
    }
    // Image-backed sticker without sticker data: fall through to media.
  }

  if (clip.type === 'text') {
    const style = clip.text?.style;
    if (!style) return null;
    const ctx = getMeasureCtx();
    if (!ctx) return null;
    ctx.font = canvasFontFor(style);
    const maxWidth = W * 0.85;
    const lines = wrapLines(style.content || ' ', maxWidth, (t) => ctx.measureText(t).width);
    const lineHeight = style.fontSize * style.lineSpacing;
    const blockHeight = lines.length * lineHeight;
    const blockWidth = Math.max(...lines.map((l) => ctx.measureText(l).width), 0);
    const pad = style.backgroundColor !== 'transparent' ? style.backgroundPadding : 0;
    const scaleEffX = ev.scaleX * ev.animScaleX * loop.scale;
    const scaleEffY = ev.scaleY * ev.animScaleY * loop.scale;
    return {
      cx: center.x,
      cy: center.y + loop.offsetY,
      w: (blockWidth + pad * 2) * scaleEffX,
      h: (blockHeight + pad * 2) * scaleEffY,
      rotation: ev.rotation + ev.animRotation + loop.rotation,
    };
  }

  if (clip.type === 'video' || clip.type === 'image' || clip.type === 'sticker') {
    // Media clips — and image-backed stickers with no sticker data,
    // which fall through from the sticker branch above.
    // Mirror renderClipFrame: no loop transform for media clips.
    const src = sourceSizeFor?.(clip) ?? { w: W, h: H };
    const sW = Math.max(1, src.w);
    const sH = Math.max(1, src.h);
    let dw = W;
    let dh = (W * sH) / sW;
    if (clip.fit === 'fit' ? dh > H : dh < H) {
      dh = H;
      dw = (H * sW) / sH;
    }
    const scaleEffX = ev.scaleX * ev.animScaleX;
    const scaleEffY = ev.scaleY * ev.animScaleY;
    return {
      cx: center.x,
      cy: center.y,
      w: dw * scaleEffX,
      h: dh * scaleEffY,
      rotation: ev.rotation + ev.animRotation,
    };
  }

  return null;
}

function visibleClipsAt(project: VidoraProject, time: number): Clip[] {
  const out: Clip[] = [];
  for (const track of project.tracks) {
    if (track.hidden || track.kind === 'audio') continue;
    for (const clip of track.clips) {
      if (time >= clip.start && time < clip.start + clip.duration) out.push(clip);
    }
  }
  return out;
}

function trackIdOf(project: VidoraProject, clipId: string): string {
  return project.tracks.find((t) => t.clips.some((c) => c.id === clipId))?.id ?? '';
}

/**
 * Every visible clip's rect in DRAW order (bottom to top), mirroring
 * renderTimelineFrame. Split/PiP layouts use the layout rects instead.
 */
export function visibleClipRects(
  project: VidoraProject,
  time: number,
  W: number,
  H: number,
  sourceSizeFor?: SourceSizeFor,
): ClipHit[] {
  const visible = visibleClipsAt(project, time);
  if (visible.length === 0) return [];
  const primary = visible[visible.length - 1];
  const secondary = visible.filter((c) => c.id !== primary.id);
  const mode = primary.layoutMode;
  const out: ClipHit[] = [];
  const push = (clip: Clip, rect: FrameRect | null) => {
    if (rect) out.push({ clip, rect, trackId: trackIdOf(project, clip.id) });
  };

  if (mode === 'split2' || mode === 'split3' || mode === 'split4' || mode === 'pip') {
    const all = [primary, ...secondary];
    const rects = layoutRects(mode, W, H);
    for (let i = 0; i < Math.min(all.length, rects.length); i += 1) {
      const r = rects[i];
      push(all[i], { cx: r.x + r.width / 2, cy: r.y + r.height / 2, h: r.height, rotation: 0, w: r.width });
    }
    return out;
  }

  const isBg = (c: Clip) => c.sticker?.category === 'Backgrounds';
  const base = [...visible].reverse().find((c) => c.type === 'video' || c.type === 'image') ?? null;
  for (const clip of visible.filter(isBg)) {
    push(clip, clipFrameRect(clip, Math.max(0, time - clip.start), time, W, H, sourceSizeFor));
  }
  if (base) {
    push(base, clipFrameRect(base, Math.max(0, time - base.start), time, W, H, sourceSizeFor));
  }
  for (const clip of visible) {
    if (isBg(clip) || clip === base) continue;
    push(clip, clipFrameRect(clip, Math.max(0, time - clip.start), time, W, H, sourceSizeFor));
  }
  return out;
}

function pointInRect(x: number, y: number, rect: FrameRect, tol: number): boolean {
  const rad = (-rect.rotation * Math.PI) / 180;
  const dx = x - rect.cx;
  const dy = y - rect.cy;
  const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
  return Math.abs(lx) <= rect.w / 2 + tol && Math.abs(ly) <= rect.h / 2 + tol;
}

/**
 * Topmost visible clip under a frame-pixel point, or null for empty
 * canvas space. Checks in reverse draw order so overlays win over the
 * base video and backgrounds.
 */
export function hitTestPreview(
  project: VidoraProject,
  time: number,
  W: number,
  H: number,
  x: number,
  y: number,
  sourceSizeFor?: SourceSizeFor,
): ClipHit | null {
  const tol = Math.max(HIT_TOLERANCE_MIN_PX, Math.min(W, H) * HIT_TOLERANCE_FRACTION);
  const rects = visibleClipRects(project, time, W, H, sourceSizeFor);
  for (let i = rects.length - 1; i >= 0; i -= 1) {
    if (pointInRect(x, y, rects[i].rect, tol)) return rects[i];
  }
  return null;
}
