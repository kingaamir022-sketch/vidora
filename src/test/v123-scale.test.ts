import { describe, expect, it } from 'vitest';
import { evaluateClipAt } from '../lib/compositor';
import { clipFrameRect } from '../lib/previewHitTest';
import { SAMPLE_PROJECT, type Clip } from '../schema/project';

/**
 * v1.0.23 (Phase 8, GAP-08) — non-uniform scale renders: evaluateClipAt
 * returns per-axis scaleX/scaleY (keyframed `scale` × the stored X/Y
 * ratio), and clipFrameRect's hit/selection geometry stretches with
 * them. Pixel proof lives in audit/capcut-fix/v123/verify.mjs
 * (Playwright, 5 sizes) — vitest runs in node with no DOM canvas.
 */

function makeClip(extra: Partial<Clip> = {}): Clip {
  const base = SAMPLE_PROJECT.tracks[0].clips[0];
  return { ...base, ...extra };
}

describe('evaluateClipAt — per-axis scale (Phase 8)', () => {
  it('uniform clip: scaleX == scaleY == scale', () => {
    const ev = evaluateClipAt(makeClip({ scale: 1, scaleX: 1, scaleY: 1 }), 0);
    expect(ev.scaleX).toBe(1);
    expect(ev.scaleY).toBe(1);
    expect(ev.scale).toBe(1);
  });

  it('uniform clip at scale 2: all three are 2 (v1.0.22 behaviour)', () => {
    const ev = evaluateClipAt(makeClip({ scale: 2, scaleX: 2, scaleY: 2 }), 0);
    expect(ev.scaleX).toBe(2);
    expect(ev.scaleY).toBe(2);
  });

  it('non-uniform clip: X follows scaleX, Y follows scaleY', () => {
    const ev = evaluateClipAt(makeClip({ scale: 2, scaleX: 2, scaleY: 0.5 }), 0);
    expect(ev.scaleX).toBe(2);
    expect(ev.scaleY).toBe(0.5);
  });

  it('non-uniform with base scale 1: X 2, Y 0.5', () => {
    const ev = evaluateClipAt(makeClip({ scale: 1, scaleX: 2, scaleY: 0.5 }), 0);
    expect(ev.scaleX).toBe(2);
    expect(ev.scaleY).toBe(0.5);
  });

  it('a scale keyframe animates the overall size while the X/Y ratio stays', () => {
    const clip = makeClip({
      duration: 4,
      keyframes: [
        { bezier: undefined, easing: 'linear', id: 'k1', property: 'scale', time: 0, value: 1 },
        { bezier: undefined, easing: 'linear', id: 'k2', property: 'scale', time: 2, value: 3 },
      ],
      scale: 1,
      scaleX: 2,
      scaleY: 1,
    });
    // Midpoint of a linear 1 → 3 keyframe ramp: scale 2, ratio X 2, Y 1.
    const ev = evaluateClipAt(clip, 1);
    expect(ev.scale).toBeCloseTo(2, 6);
    expect(ev.scaleX).toBeCloseTo(4, 6);
    expect(ev.scaleY).toBeCloseTo(2, 6);
    // Before the first keyframe the ramp holds its start value.
    const start = evaluateClipAt(clip, 0);
    expect(start.scaleX).toBeCloseTo(2, 6);
    expect(start.scaleY).toBeCloseTo(1, 6);
  });

  it('minimum scale never divides by zero and never yields NaN/Infinity', () => {
    const ev = evaluateClipAt(makeClip({ scale: 0.05, scaleX: 0.05, scaleY: 10 }), 0);
    expect(Number.isFinite(ev.scaleX)).toBe(true);
    expect(Number.isFinite(ev.scaleY)).toBe(true);
    expect(ev.scaleX).toBeCloseTo(0.05, 6);
    expect(ev.scaleY).toBeCloseTo(10, 6);
  });

  it('missing scaleX/scaleY fall back to scale (old projects render unchanged)', () => {
    const clip = makeClip({ scale: 2, scaleX: 2, scaleY: 2 });
    delete (clip as Partial<Clip>).scaleX;
    delete (clip as Partial<Clip>).scaleY;
    const ev = evaluateClipAt(clip, 0);
    expect(ev.scaleX).toBe(2);
    expect(ev.scaleY).toBe(2);
  });
});

describe('clipFrameRect — per-axis hit geometry (Phase 8)', () => {
  it('media clip: rect stretches X 2× and squashes Y 0.5×', () => {
    const clip = makeClip({ scale: 2, scaleX: 2, scaleY: 0.5, type: 'video' });
    const rect = clipFrameRect(clip, 0, 0, 1920, 1080, () => ({ h: 1080, w: 1920 }));
    expect(rect).not.toBeNull();
    expect(rect!.w).toBeCloseTo(3840, 6);
    expect(rect!.h).toBeCloseTo(540, 6);
    expect(rect!.cx).toBeCloseTo(960, 6);
    expect(rect!.cy).toBeCloseTo(540, 6);
  });

  it('media clip uniform: rect is unchanged from v1.0.22', () => {
    const clip = makeClip({ scale: 1, scaleX: 1, scaleY: 1, type: 'video' });
    const rect = clipFrameRect(clip, 0, 0, 1920, 1080, () => ({ h: 1080, w: 1920 }));
    expect(rect!.w).toBeCloseTo(1920, 6);
    expect(rect!.h).toBeCloseTo(1080, 6);
  });

  it('sticker clip: rect is wide, not square, when scaleX != scaleY', () => {
    const clip = makeClip({
      scale: 1,
      scaleX: 2,
      scaleY: 0.5,
      sticker: { category: 'Trending', id: 's1', kind: 'sticker', svg: '<svg viewBox="0 0 120 120"></svg>' },
      type: 'sticker',
    });
    const rect = clipFrameRect(clip, 0, 0, 1920, 1080);
    expect(rect).not.toBeNull();
    // base size = min(1920,1080) * 0.35 = 378; X 2× → 756, Y 0.5× → 189.
    expect(rect!.w).toBeCloseTo(756, 6);
    expect(rect!.h).toBeCloseTo(189, 6);
  });
});
