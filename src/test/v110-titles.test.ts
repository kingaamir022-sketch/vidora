import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { HOVER_POPUP_RATIO, neighbourTitleOverlap } from '../lib/templateHover';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');

describe('v1.0.10 neighbour titles stay readable under the hover popup (BUG-CF-045)', () => {
  it('ratio is still 1.25x (CapCut #06 measures ~1.27x)', () => {
    expect(HOVER_POPUP_RATIO).toBe(1.25);
  });

  it('v1.0.9 geometry covered 21.5px of the next title at 1920 (the bug)', () => {
    // Card 300.4px, gap 16px, title inset 0: overhang 37.55 - 16 - 0 = +21.55.
    // Live check: hovering Retro hid "Su" of "Sunset Intro".
    expect(neighbourTitleOverlap(300.4, 16, 0)).toBeCloseTo(21.55, 1);
  });

  it('v1.0.10 geometry clears the next title at 1920 (gap 28 + inset 12)', () => {
    // Grid 1566px wide, xl gap 28px -> card (1566 - 4*28)/5 = 290.8px,
    // overhang 36.35px, clearance 36.35 - 28 - 12 = -3.65px (margin).
    expect(neighbourTitleOverlap(290.8, 28, 12)).toBeLessThanOrEqual(0);
    expect(neighbourTitleOverlap(290.8, 28, 12)).toBeCloseTo(-3.65, 1);
  });

  it('v1.0.10 geometry clears the next title at every other size', () => {
    // 150% zoom (CSS 1280x720, xl gap 28): card (934.4 - 112)/5 = 164.5px.
    expect(neighbourTitleOverlap(164.5, 28, 12)).toBeLessThanOrEqual(0);
    // 1366x768 (xl gap 28): card ~183.6px.
    expect(neighbourTitleOverlap(183.6, 28, 12)).toBeLessThanOrEqual(0);
    // 1024x768 (lg, gap stays 16): card 178px, overhang 22.25px.
    expect(neighbourTitleOverlap(178, 16, 12)).toBeLessThanOrEqual(0);
  });

  it('TemplatesPage code shape: xl grid gap 28px and title inset 12px', () => {
    const src = read('src/components/home/TemplatesPage.tsx');
    expect(src).toContain('BUG-CF-045');
    expect(src).toContain('xl:gap-x-7');
    expect(src).toContain('truncate pl-3 text-sm');
  });
});
