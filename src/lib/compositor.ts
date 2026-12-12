import type { Clip } from '../schema/project';
import { cssFilterForAdjustment, applyAdjustmentToPixels, deflickerPixels, isAdjustmentIdentity, sharpenPixels } from './color';
import { cssFilterForEffects, effectParams, glitchSlices, glslEffectInstances, pixelEffects } from './effects';
import { renderGlslFrame } from './glsl';
import { adjustmentAtKeyframes, combinedAnimationState, valueAtKeyframes } from './keyframes';
import { applyLutToPixels } from './lut';
import { lensGrid } from './lens';
import { applyChromaKey, layoutRects, maskPath } from './masks';
import {
  applyAlphaMask,
  applyLowLight,
  applyRelight,
  applyRetouch,
  reframeWindowAt,
  segmentBackground,
  smoothTrajectory,
  stabilizationAt,
  type ImageFrame,
} from './aiTools';

/** Canvas compositor (Phase 2). Renders one clip frame to an offscreen
 * canvas, applying keyframes, animations, CSS effects, pixel effects,
 * LUT, colour adjustment, masks and chroma key — in that order.
 * Pixel work runs on a working canvas capped at 960 px wide so live
 * preview stays smooth; the result is composited up to full size. */

export const WORKING_MAX_WIDTH = 960;

export interface EvaluatedClip {
  opacity: number;
  positionX: number;
  positionY: number;
  rotation: number;
  scale: number;
  /** Phase 8 (v1.0.23, GAP-08): per-axis evaluated scale — the
   * keyframed `scale` times the clip's stored X/Y ratio
   * (clip.scaleX / clip.scale, clip.scaleY / clip.scale). When
   * uniformScale is ON the ratios are 1, so scaleX == scaleY ==
   * scale and every render path behaves exactly as before. */
  scaleX: number;
  scaleY: number;
  brightness: number;
  maskFeather: number;
  animOffsetX: number;
  animOffsetY: number;
  animOpacity: number;
  animRotation: number;
  animScale: number;
  /** v1.0.25 (P10-MATCH): per-axis animation scale, wipe reveal
   * fractions and blur from AnimationState. */
  animScaleX: number;
  animScaleY: number;
  animRevealX: number;
  animRevealY: number;
  animRevealFromRight: boolean;
  animBlur: number;
}

/** Keyframe-evaluated transform values for a clip at a clip-local time. */
export function evaluateClipAt(clip: Clip, localTime: number): EvaluatedClip {
  const anim = combinedAnimationState(clip.animationIn, clip.animationOut, localTime, clip.duration);
  const scale = valueAtKeyframes(clip.keyframes, 'scale', localTime, clip.scale);
  // Per-axis ratio against the stored uniform scale (schema minimum
  // 0.05, so the divisor can never be 0; a missing field means the
  // clip predates per-axis scale, so it falls back to `scale` itself
  // and the ratio is 1 — old projects render exactly as before).
  const base = Math.max(0.05, clip.scale);
  const ratioX = (clip.scaleX ?? clip.scale) / base;
  const ratioY = (clip.scaleY ?? clip.scale) / base;
  return {
    opacity: valueAtKeyframes(clip.keyframes, 'opacity', localTime, clip.opacity),
    positionX: valueAtKeyframes(clip.keyframes, 'positionX', localTime, clip.positionX),
    positionY: valueAtKeyframes(clip.keyframes, 'positionY', localTime, clip.positionY),
    rotation: valueAtKeyframes(clip.keyframes, 'rotation', localTime, clip.rotation),
    scale,
    scaleX: scale * ratioX,
    scaleY: scale * ratioY,
    brightness: valueAtKeyframes(clip.keyframes, 'brightness', localTime, clip.adjustment.brightness),
    maskFeather: valueAtKeyframes(clip.keyframes, 'maskFeather', localTime, clip.mask?.feather ?? 0),
    animOffsetX: anim.offsetX,
    animOffsetY: anim.offsetY,
    animOpacity: anim.opacity,
    animRotation: anim.rotation,
    animScale: anim.scale,
    animScaleX: anim.scaleX,
    animScaleY: anim.scaleY,
    animRevealX: anim.revealX,
    animRevealY: anim.revealY,
    animRevealFromRight: anim.revealFromRight,
    animBlur: anim.blur,
  };
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  return c;
}

/**
 * Fit rect of a source (aspect sW:sH) inside an output (outW x outH),
 * honouring `fit` ('fit' = contain, 'fill' = cover). Centred, so the
 * rect's top-left is ((outW - w) / 2, (outH - h) / 2). Shared by
 * renderClipFrame and the blurred-cover background in renderFrame.ts —
 * one formula, so the background's content rect can never drift from
 * what the clip itself draws (v1.0.15, BUG-CF-179).
 */
export function fitRect(
  sW: number,
  sH: number,
  fit: 'fit' | 'fill',
  outW: number,
  outH: number,
): { x: number; y: number; w: number; h: number } {
  const sw = Math.max(1, sW);
  const sh = Math.max(1, sH);
  let w = outW;
  let h = (outW * sh) / sw;
  if (fit === 'fit' ? h > outH : h < outH) {
    h = outH;
    w = (outH * sw) / sh;
  }
  return { h, w, x: (outW - w) / 2, y: (outH - h) / 2 };
}

/** Render one clip's source frame (video/image) into a working canvas.
 * maxWidth caps the working width (preview: 960 for speed; export passes
 * the real output width for full-resolution frames — Phase 8). */
export function renderClipFrame(
  source: CanvasImageSource,
  sourceW: number,
  sourceH: number,
  clip: Clip,
  localTime: number,
  frameIndex: number,
  outWidth: number,
  outHeight: number,
  maxWidth: number = WORKING_MAX_WIDTH,
  /** Phase 7: the ML person-mask canvas at working size (w×h), or null.
   * Body effects and ML background removal read it; null = whole-frame
   * fallback (the honest behaviour when segmentation is unavailable).
   * v1.0.33 (Settings → Performance): `disableGlsl` skips the WebGL2
   * GLSL pass (hardware decoding OFF) — the 2D pixel effects still run. */
  options?: { disableGlsl?: boolean; personMask?: HTMLCanvasElement | null },
): HTMLCanvasElement {
  const scale = Math.min(1, maxWidth / Math.max(1, outWidth));
  const w = Math.max(1, Math.round(outWidth * scale));
  const h = Math.max(1, Math.round(outHeight * scale));
  const frame = makeCanvas(w, h);
  const ctx = frame.getContext('2d');
  if (!ctx) return frame;
  const ev = evaluateClipAt(clip, localTime);
  // v1.0.35: evaluate EVERY adjustment keyframe field (contrast,
  // whites, saturation, HSL, …), not only brightness — preview did
  // this via a PreviewArea project rewrite, export did not, so
  // keyframed colour silently flattened in exported files. Now both
  // paths share this one evaluation; brightness inside `adj` is the
  // same value ev.brightness carries.
  const adj = adjustmentAtKeyframes(clip.adjustment, clip.keyframes, localTime);

  // 1. Draw the source with transforms + CSS filters.
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  const cssParts = [cssFilterForEffects(clip.effects), cssFilterForAdjustment(adj)]
    .filter((f) => f !== 'none')
    .join(' ');
  if (cssParts) ctx.filter = cssParts;
  ctx.globalAlpha = Math.min(1, Math.max(0, ev.opacity * ev.animOpacity));
  const cx = w / 2 + ((ev.positionX + ev.animOffsetX) / 100) * w;
  const cy = h / 2 + ((ev.positionY + ev.animOffsetY) / 100) * h;
  ctx.translate(cx, cy);
  ctx.rotate(((ev.rotation + ev.animRotation) * Math.PI) / 180);
  ctx.scale((clip.flipH ? -1 : 1) * ev.scaleX * ev.animScaleX, (clip.flipV ? -1 : 1) * ev.scaleY * ev.animScaleY);
  const crop = clip.crop ?? { height: 1, width: 1, x: 0, y: 0 };
  const sx = sourceW * crop.x;
  const sy = sourceH * crop.y;
  const sW = Math.max(1, sourceW * crop.width);
  const sH = Math.max(1, sourceH * crop.height);
  // v1.0.15 (BUG-CF-179): shared fitRect — the same formula the blurred
  // background uses, so the two can never disagree about the content rect.
  const fr = fitRect(sW, sH, clip.fit, w, h);
  const dw = fr.w;
  const dh = fr.h;
  // v1.0.25 (P10-MATCH): wipe reveal — clip to the revealed part of
  // the frame rect (wipe-up reveals bottom→top).
  if (ev.animRevealX < 1 || ev.animRevealY < 1) {
    ctx.beginPath();
    const rw = dw * ev.animRevealX;
    const rh = dh * ev.animRevealY;
    ctx.rect(ev.animRevealFromRight ? dw / 2 - rw : -dw / 2, dh / 2 - rh, rw, rh);
    ctx.clip();
  }
  if (ev.animBlur > 0) ctx.filter = `${ctx.filter && ctx.filter !== 'none' ? `${ctx.filter} ` : ''}blur(${ev.animBlur.toFixed(1)}px)`;
  ctx.drawImage(source, sx, sy, sW, sH, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  ctx.filter = 'none';

  // 2. Pixel effects (pixelate / vignette / RGB split / glitch).
  for (const { def, effect } of pixelEffects(clip.effects)) {
    const params = effectParams(effect);
    const inten = effect.intensity;
    if (def.pixel === 'pixelate' && inten > 0) {
      const size = Math.max(2, Math.round((params.size ?? 12) * inten));
      const small = makeCanvas(Math.max(1, Math.round(w / size)), Math.max(1, Math.round(h / size)));
      const sctx = small.getContext('2d');
      if (sctx) {
        sctx.drawImage(frame, 0, 0, small.width, small.height);
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(small, 0, 0, w, h);
        ctx.imageSmoothingEnabled = true;
      }
    } else if (def.pixel === 'vignette' && inten > 0) {
      const strength = (params.strength ?? 0.6) * inten;
      const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${strength.toFixed(2)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else if (def.pixel === 'rgb-split' && inten > 0) {
      const off = Math.round((params.offset ?? 6) * inten);
      if (off > 0) {
        const copy = makeCanvas(w, h);
        const cctx = copy.getContext('2d');
        if (cctx) {
          cctx.drawImage(frame, 0, 0);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.6;
          ctx.drawImage(copy, off, 0);
          ctx.drawImage(copy, -off, 0);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }
      }
    } else if (def.pixel === 'glitch' && inten > 0) {
      for (const s of glitchSlices(frameIndex, h, inten)) {
        const strip = makeCanvas(w, s.h);
        const sctx = strip.getContext('2d');
        if (!sctx) continue;
        sctx.drawImage(frame, 0, -s.y, w, h);
        ctx.clearRect(0, s.dy, w, s.h);
        ctx.drawImage(strip, s.shift, s.dy);
      }
    }
  }

  // 2b. GLSL effects (WebGL2 chain, after the pixel pass). When WebGL2
  // is unavailable or every shader fails, the frame is kept as-is.
  // Phase 7: the person mask gates body effects (isBody) only.
  // v1.0.33: skipped entirely when the caller disabled hardware
  // decoding (Settings → Performance) — the frame keeps its 2D pass.
  const glsl = options?.disableGlsl ? [] : glslEffectInstances(clip.effects);
  if (glsl.length > 0) {
    const out = renderGlslFrame(frame, glsl, localTime, options?.personMask ?? null);
    if (out) {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(out, 0, 0, w, h);
    }
  }

  // 2c. Lens correction (Phase 9, M-LENS — closes BUG-D2): remap the
  // frame through a 12×12 tile mesh using the generic radial model.
  // Each tile is drawn with the affine map from its (distorted) source
  // quad to its output rect, clipped to that rect. k = 0 is identity.
  const lensK = clip.adjustment.lensCorrection ? clip.adjustment.lensStrength ?? 0 : 0;
  if (lensK !== 0) {
    const remapped = makeCanvas(w, h);
    const rctx = remapped.getContext('2d');
    if (rctx) {
      const grid = lensGrid(w, h, lensK, 12, 12);
      const cw = w / 12;
      const ch = h / 12;
      for (let row = 0; row < 12; row++) {
        for (let col = 0; col < 12; col++) {
          const p0 = grid[row][col];
          const p1 = grid[row][col + 1];
          const p2 = grid[row + 1][col];
          const q0 = { x: col * cw, y: row * ch };
          const q1 = { x: (col + 1) * cw, y: row * ch };
          const q2 = { x: col * cw, y: (row + 1) * ch };
          const ux = p1.sx - p0.sx;
          const uy = p1.sy - p0.sy;
          const vx = p2.sx - p0.sx;
          const vy = p2.sy - p0.sy;
          const det = ux * vy - vx * uy;
          if (det === 0) continue;
          const Ux = q1.x - q0.x;
          const Uy = q1.y - q0.y;
          const Vx = q2.x - q0.x;
          const Vy = q2.y - q0.y;
          const a = (Ux * vy - Vx * uy) / det;
          const b = (Uy * vy - Vy * uy) / det;
          const c = (Vx * ux - Ux * vx) / det;
          const d = (Vy * ux - Uy * vx) / det;
          const e = q0.x - a * p0.sx - c * p0.sy;
          const f = q0.y - b * p0.sx - d * p0.sy;
          rctx.save();
          rctx.beginPath();
          rctx.rect(q0.x, q0.y, cw + 1, ch + 1);
          rctx.clip();
          rctx.setTransform(a, b, c, d, e, f);
          rctx.drawImage(frame, 0, 0);
          rctx.restore();
        }
      }
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(remapped, 0, 0);
    }
  }

  // 3. Mask (shape / pen / linear / mirror).
  if (clip.mask) {
    const mask = clip.mask;
    const feather = Math.max(mask.feather, ev.maskFeather);
    if (mask.shape === 'linear') {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      const masked = makeCanvas(w, h);
      const mctx = masked.getContext('2d');
      if (mctx) {
        mctx.drawImage(frame, 0, 0);
        mctx.globalCompositeOperation = 'destination-in';
        mctx.fillStyle = mask.invert ? 'rgba(0,0,0,0)' : grad;
        mctx.fillRect(0, 0, w, h);
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(masked, 0, 0);
      }
    } else if (mask.shape === 'mirror') {
      const masked = makeCanvas(w, h);
      const mctx = masked.getContext('2d');
      if (mctx) {
        mctx.drawImage(frame, 0, 0);
        mctx.globalCompositeOperation = 'destination-in';
        mctx.fillStyle = '#000';
        mctx.fillRect(0, 0, mask.invert ? w : w / 2, h);
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(masked, 0, 0);
      }
    } else {
      const path = maskPath(mask.shape, mask.points, w, h);
      if (path) {
        const masked = makeCanvas(w, h);
        const mctx = masked.getContext('2d');
        if (mctx) {
          if (feather > 0) mctx.filter = `blur(${(feather * 24).toFixed(1)}px)`;
          mctx.fillStyle = '#000';
          mctx.fill(path);
          mctx.filter = 'none';
          mctx.globalCompositeOperation = 'source-in';
          mctx.drawImage(frame, 0, 0);
          ctx.clearRect(0, 0, w, h);
          if (mask.invert) {
            ctx.drawImage(frame, 0, 0);
            ctx.globalCompositeOperation = 'destination-out';
            ctx.drawImage(masked, 0, 0);
            ctx.globalCompositeOperation = 'source-over';
          } else {
            ctx.drawImage(masked, 0, 0);
          }
        }
      }
    }
  }

  // 4. Per-pixel passes: chroma key, LUT, full adjustment, sharpen.
  const needsPixels =
    (clip.chromaKey.enabled && clip.chromaKey.tolerance > 0) ||
    Boolean(clip.lut && clip.lut.intensity > 0) ||
    !isAdjustmentIdentity(adj) ||
    clip.removeFlicker ||
    adj.sharpen > 0;
  if (needsPixels) {
    const img = ctx.getImageData(0, 0, w, h);
    if (clip.chromaKey.enabled) {
      applyChromaKey(img.data, clip.chromaKey.color, clip.chromaKey.tolerance, clip.chromaKey.smoothness);
    }
    if (clip.lut && clip.lut.intensity > 0) {
      applyLutToPixels(img.data, clip.lut.data, clip.lut.size, clip.lut.intensity);
    }
    if (!isAdjustmentIdentity(adj)) {
      applyAdjustmentToPixels(img.data, adj, w);
    }
    if (adj.sharpen > 0) {
      sharpenPixels(img.data, w, h, adj.sharpen);
    }
    // v1.0.34: Remove flicker renders (mean-luminance normalisation).
    if (clip.removeFlicker) deflickerPixels(img.data);
    ctx.putImageData(img, 0, 0);
  }

  // 5. AI tools (Phase 7, Section K): enhance pixel ops, background
  // removal, reframe crop, stabilisation translate.
  const needsAiPixels =
    clip.aiLowLight > 0 || clip.aiRetouch > 0 || clip.aiRelight > 0 || clip.aiBgRemove;
  if (needsAiPixels) {
    const img = ctx.getImageData(0, 0, w, h);
    const frameData: ImageFrame = { data: img.data, height: h, width: w };
    if (clip.aiLowLight > 0) applyLowLight(img.data, clip.aiLowLight);
    if (clip.aiRetouch > 0) applyRetouch(frameData, clip.aiRetouch);
    if (clip.aiRelight > 0) applyRelight(frameData, clip.aiRelight);
    if (clip.aiBgRemove) {
      // Phase 7: 'ml' uses the MediaPipe person mask (real subject
      // segmentation) when one was supplied; anything else — or a
      // missing mask — falls back to the edge flood-fill heuristic.
      const mlMask = clip.aiBgMode === 'ml' ? options?.personMask ?? null : null;
      if (mlMask && mlMask.width === w && mlMask.height === h) {
        const mctx = mlMask.getContext('2d');
        const mimg = mctx?.getImageData(0, 0, w, h);
        if (mimg) {
          const alpha = new Uint8ClampedArray(w * h);
          for (let i = 0; i < w * h; i++) alpha[i] = mimg.data[i * 4];
          applyAlphaMask(frameData, alpha);
        } else {
          const mask = segmentBackground(frameData, clip.aiBgThreshold, 3);
          applyAlphaMask(frameData, mask);
        }
      } else {
        const mask = segmentBackground(frameData, clip.aiBgThreshold, 3);
        applyAlphaMask(frameData, mask);
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const reframe = clip.aiReframe ? reframeWindowAt(clip.aiReframe.windows, localTime) : null;
  const stab =
    clip.aiStabilize && clip.aiStabilization.length > 0
      ? stabilizationAt(clip.aiStabilization, smoothTrajectory(clip.aiStabilization), localTime, clip.aiStabilizeSmooth)
      : null;
  if (reframe || stab) {
    const shifted = makeCanvas(w, h);
    const sctx = shifted.getContext('2d');
    if (sctx) {
      const zoom = stab ? clip.aiStabilizeZoom : 1;
      const sx = reframe ? reframe.x * w : 0;
      const sy = reframe ? reframe.y * h : 0;
      const sw = reframe ? reframe.width * w : w;
      const sh = reframe ? reframe.height * h : h;
      const dx = stab ? (stab.dx * w) / 128 : 0;
      const dy = stab ? (stab.dy * h) / 64 : 0;
      sctx.translate(w / 2, h / 2);
      sctx.scale(zoom, zoom);
      sctx.translate(-w / 2, -h / 2);
      // Correction = smoothed path minus raw path = how far the image
      // must move. Moving the image right by c means the source window
      // starts c to the LEFT, hence sx - dx / sy - dy.
      sctx.drawImage(frame, sx - dx, sy - dy, sw, sh, 0, 0, w, h);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(shifted, 0, 0);
    }
  }
  return frame;
}

/** Layout rects for PiP / split-screen, in preview-canvas pixels. */
export function rectsForLayout(mode: string, width: number, height: number) {
  return layoutRects(mode, width, height);
}
