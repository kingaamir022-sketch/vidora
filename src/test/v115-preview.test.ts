import { describe, expect, it } from 'vitest';
import { fitRect } from '../lib/compositor';
import { contentFraction, frameHasContent } from '../lib/media';

/**
 * v1.0.15 — Issue 2 (user's v19 recording: a dragged-in video showed
 * only a strip in the preview).
 *
 * Root cause, proved by audit/capcut-fix/v115/investigate-v19.mjs:
 * the renderer is FAITHFUL — a synthetic video whose first 2 s are
 * "left 21% content + black" draws exactly that strip at t=0 and the
 * full square at t=3, and a red/blue-halves video shows BOTH halves
 * (no crop is applied; only PropertiesPanel ever sets clip.crop).
 * The video's opening frames genuinely are sidebar + black (CapCut
 * loading in the recording), and the preview's side bars were pure
 * black because the blur background stretched a mostly-transparent
 * contain frame instead of covering the frame like CapCut.
 *
 * Fixes: (1) fitRect — one shared fit formula for renderClipFrame and
 * the blurred-cover background, so they can never disagree;
 * (2) frameHasContent/contentFraction — the "does this frame show
 * anything" test behind the first-content auto-seek (the playhead
 * jumps to the first frame that is mostly non-black when a video is
 * added); (3) the background itself is covered by the Playwright
 * verify (blurred bars are no longer pure black).
 */

function frame(pixels: Array<[number, number, number]>, w: number, h: number): { data: Uint8ClampedArray; n: number } {
  const data = new Uint8ClampedArray(w * h * 4);
  pixels.forEach(([r, g, b], i) => {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  });
  return { data, n: w * h };
}

describe('fitRect (v1.0.15, BUG-CF-179)', () => {
  it('square source, fit=contain, in a 16:9 frame: centred square', () => {
    const r = fitRect(1080, 1080, 'fit', 960, 540);
    expect(r).toEqual({ h: 540, w: 540, x: 210, y: 0 });
  });

  it('square source, fit=fill, in a 16:9 frame: covers (width-limited, cropped top/bottom)', () => {
    const r = fitRect(1080, 1080, 'fill', 960, 540);
    expect(r).toEqual({ h: 960, w: 960, x: 0, y: -210 });
  });

  it('16:9 source, fit=contain, in a square frame: centred, letterboxed', () => {
    const r = fitRect(1920, 1080, 'fit', 540, 540);
    expect(r).toEqual({ h: 303.75, w: 540, x: 0, y: 118.125 });
  });

  it('16:9 source, fit=fill, in a square frame: covers (height-limited)', () => {
    const r = fitRect(1920, 1080, 'fill', 540, 540);
    expect(r).toEqual({ h: 540, w: 960, x: -210, y: 0 });
  });

  it('same-aspect source fills exactly, either fit', () => {
    expect(fitRect(1920, 1080, 'fit', 960, 540)).toEqual({ h: 540, w: 960, x: 0, y: 0 });
    expect(fitRect(1920, 1080, 'fill', 960, 540)).toEqual({ h: 540, w: 960, x: 0, y: 0 });
  });
});

describe('contentFraction / frameHasContent (v1.0.15, BUG-CF-178)', () => {
  it('all-black frame scores 0 and has no content', () => {
    const { data, n } = frame(Array.from({ length: 100 }, () => [0, 0, 0] as [number, number, number]), 10, 10);
    expect(contentFraction(data, n)).toBe(0);
    expect(frameHasContent(data, n)).toBe(false);
  });

  it('full bright frame scores 1 and has content', () => {
    const { data, n } = frame(Array.from({ length: 100 }, () => [200, 100, 50] as [number, number, number]), 10, 10);
    expect(contentFraction(data, n)).toBe(1);
    expect(frameHasContent(data, n)).toBe(true);
  });

  it('a 21% strip on black scores ~0.21 and does NOT count as content', () => {
    const px: Array<[number, number, number]> = [];
    for (let y = 0; y < 10; y += 1) {
      for (let x = 0; x < 10; x += 1) px.push(x < 2 ? [255, 0, 0] : [0, 0, 0]);
    }
    // 2 of 10 columns lit = 0.2 (the v19 strip was ~21% of the frame).
    const { data, n } = frame(px, 10, 10);
    expect(contentFraction(data, n)).toBeCloseTo(0.2, 5);
    expect(frameHasContent(data, n)).toBe(false);
  });

  it('a mostly-lit frame (60%) counts as content', () => {
    const px: Array<[number, number, number]> = [];
    for (let y = 0; y < 10; y += 1) {
      for (let x = 0; x < 10; x += 1) px.push(x < 6 ? [80, 80, 80] : [0, 0, 0]);
    }
    const { data, n } = frame(px, 10, 10);
    expect(contentFraction(data, n)).toBeCloseTo(0.6, 5);
    expect(frameHasContent(data, n)).toBe(true);
  });

  it('near-black noise (mean <= 10) does not count', () => {
    const { data, n } = frame(Array.from({ length: 100 }, () => [10, 10, 10] as [number, number, number]), 10, 10);
    expect(contentFraction(data, n)).toBe(0);
    expect(frameHasContent(data, n)).toBe(false);
  });

  it('empty frame scores 0', () => {
    expect(contentFraction(new Uint8ClampedArray(0), 0)).toBe(0);
  });
});
