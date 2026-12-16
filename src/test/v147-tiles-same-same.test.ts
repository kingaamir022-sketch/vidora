import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { brightSubjectForSeed } from '../lib/brightTile';
import { tilePreviewSeed } from '../lib/tileLibrary';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('v1.0.47 tiles same-same (bright photo-style previews)', () => {
  it('Effects/AI avatar previews are portraits like CapCut reference', () => {
    for (let i = 0; i < 12; i += 1) {
      expect(['portrait', 'sunglasses']).toContain(brightSubjectForSeed(tilePreviewSeed('effect', `fx-${i}`, i)));
      expect(['portrait', 'sunglasses']).toContain(brightSubjectForSeed(tilePreviewSeed('avatar', `av-${i}`, i)));
    }
  });

  it('Transitions/Filters vary bright daylight subjects, neighbours differ', () => {
    const tr = Array.from({ length: 10 }, (_, i) => brightSubjectForSeed(tilePreviewSeed('transition', `tr-${i}`, i)));
    const fi = Array.from({ length: 10 }, (_, i) => brightSubjectForSeed(tilePreviewSeed('filter', `fi-${i}`, i)));
    expect(new Set(tr).size).toBeGreaterThanOrEqual(5);
    expect(new Set(fi).size).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < tr.length; i += 1) expect(tr[i]).not.toBe(tr[i - 1]);
  });

  it('tile panels use the bright renderer, not dark procedural scenes', () => {
    for (const f of ['EffectsPanel', 'TransitionsPanel', 'FiltersPanel', 'MediaBrowser', 'AdjustmentPanel', 'AIAvatarPanel', 'AudioPanel', 'TextPanel']) {
      const src = read(`src/components/${f}.tsx`);
      expect(src, f).toContain('brightTile');
      expect(src, f).not.toContain('tileSceneCanvas');
      expect(src, f).not.toContain('tileSceneDataUrl');
    }
  });

  it('download circle is 20% of tile and heart is hover-only', () => {
    const src = read('src/components/CapCutTile.tsx');
    expect(src).toContain("width: '20cqw'");
    expect(src).not.toContain('h-6 w-6 items-center justify-center rounded-full bg-black/60');
    expect(src).toContain('opacity-0 group-hover:opacity-100');
    expect(src).toContain("favoriteStyle = 'heart'");
    expect(src).toContain("surface = 'photo'");
    expect(src).toContain('bg-[#2B2B2B]');
  });

  it('Captions: one glow word, star pair, filled tile, apply row below grid', () => {
    const src = read('src/components/CaptionsPanel.tsx');
    expect(src).toContain('favoriteStyle="star"');
    expect(src).toContain('surface="filled"');
    expect(src).not.toContain('Your{\' \'}');
    expect(src.lastIndexOf('Apply to all captions')).toBeGreaterThan(src.indexOf('templateStyles.map'));
  });

  it('Stickers filled tile, larger art, mixed-category first screen', () => {
    const src = read('src/components/StickersPanel.tsx');
    expect(src).toContain('surface="filled"');
    expect(src).toContain('p-[4%]');
    expect(src).toContain('byCategory');
  });

  it('explanatory paragraphs and bordered audio cards removed', () => {
    expect(read('src/components/MediaBrowser.tsx')).not.toContain('Generated original assets');
    expect(read('src/components/TextPanel.tsx')).not.toContain('Adds a 3-second text clip');
    const audio = read('src/components/AudioPanel.tsx');
    expect(audio).not.toContain('border border-zinc-800 bg-zinc-900');
    expect(audio).not.toContain('showCategories');
  });

  it('Adjustment rail Add adjustment + photo tile, no pill pair/teal plus', () => {
    const src = read('src/components/AdjustmentPanel.tsx');
    expect(src).toContain('Add adjustment');
    expect(src.indexOf('Add adjustment')).toBeLessThan(src.indexOf('Brand presets'));
    expect(src).not.toContain('bg-[#00D9D9] text-xl');
    expect(src).toContain('adjustment-custom');
  });

  it('version 1.0.47 everywhere', () => {
    expect(read('package.json')).toContain('"version": "1.0.47"');
    expect(read('src/lib/updater.ts')).toContain("APP_VERSION = '1.0.47'");
    expect(read('android/app/build.gradle')).toContain('versionCode 147');
    expect(read('android/app/build.gradle')).toContain('versionName "1.0.47"');
  });
});
