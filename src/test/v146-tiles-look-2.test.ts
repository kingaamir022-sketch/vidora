import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../lib/updater';

const read = (p: string) => readFileSync(p, 'utf8');
const pkg = JSON.parse(read('package.json')) as { version: string };

describe('v1.0.47 tiles look 2 (P28) — text fits every tile, all categories', () => {
  it('version pins agree on 1.0.47', () => {
    expect(pkg.version).toBe('1.0.47');
    expect(APP_VERSION).toBe('1.0.47');
  });

  it('tile preview is a size container so cqw text scales with tile width', () => {
    const tile = read('src/components/CapCutTile.tsx');
    expect(tile).toContain("containerType: 'inline-size'");
  });

  it('caption preview font scales with tile (cqw), never fixed px', () => {
    const src = read('src/components/CaptionsPanel.tsx');
    expect(src).toContain('cqw');
    expect(src).not.toContain('style.fontSize * 0.62');
    // padding clears the download circle
    expect(src).toContain('pb-[18cqw]'); // v1.0.47 star+download pair padding
  });

  it('text sample preview font scales with tile (cqw)', () => {
    const src = read('src/components/TextPanel.tsx');
    expect(src).toContain("'14.5cqw'");
    expect(src).toContain("'13cqw'");
    expect(src).not.toContain('sampleTextStyle(preset.style, 19)');
  });

  it('sticker artwork is padded/contained, not full-bleed cropped', () => {
    const src = read('src/components/StickersPanel.tsx');
    expect(src).toContain('object-contain');
    expect(src).not.toContain('object-cover');
  });

  it('deferred tile preview placeholder is seeded colour, not blank dark', () => {
    const tile = read('src/components/CapCutTile.tsx');
    expect(tile).toContain('hsl(${hue}');
    expect(tile).toContain("rootMargin: '240px'");
  });

  it('tile preview canvases are 160px (fast generation, tile max 130 CSS px)', () => {
    for (const f of ['EffectsPanel', 'FiltersPanel', 'TransitionsPanel', 'MediaBrowser', 'AdjustmentPanel', 'AIAvatarPanel', 'TextPanel']) {
      const src = read(`src/components/${f}.tsx`);
      expect(src, f).not.toMatch(/, 256, 256\)|, 192, 192\)/);
    }
  });
});
