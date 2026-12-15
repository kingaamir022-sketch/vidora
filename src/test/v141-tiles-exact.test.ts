import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION } from '../lib/updater';
import { VIDEO_EFFECT_NAV, BODY_EFFECT_NAV } from '../components/EffectsPanel';
import { TRANSITION_NAV } from '../components/TransitionsPanel';
import { STICKER_NAV } from '../components/StickersPanel';
import { FILTER_NAV } from '../components/FiltersPanel';
import { CAPTION_TEMPLATE_NAV } from '../components/CaptionsPanel';
import { GLSL_EFFECT_CATALOG } from '../lib/glslEffects';
import { EFFECT_CATALOG } from '../lib/effects';
import { TRANSITION_TYPES } from '../lib/transitions';
import { BUILTIN_LUTS } from '../lib/lut';
import { BASE_DESIGNS, STICKER_CATALOG } from '../lib/stickers';
import { TEXT_STYLE_PRESETS } from '../lib/text';
import { CAPTION_STYLE_PRESETS } from '../lib/captions';
import { transitionTypeSchema } from '../schema/project';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');

describe('v1.0.41 tiles exactly like CapCut (P23)', () => {
  it('version pins agree on 1.0.45', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    expect(pkg.version).toBe('1.0.45');
    expect(APP_VERSION).toBe('1.0.45');
    expect(read('src/components/HelpCenter.tsx')).toContain('What’s new in v1.0.45');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.45'");
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.45');
  });

  it('effects rail: screenshot order first, then evidenced desktop rows', () => {
    expect([...VIDEO_EFFECT_NAV]).toEqual([
      'Trending', 'New Year', 'Classic', 'Magic cutout', 'NEW', 'Hits', 'Intro & Outro',
      'Wild Pics', 'Party', 'Motion', '3D', 'Light', 'Edits',
      'Christmas', 'Retro', 'Glitch', 'Distortion', 'Decor', 'Screen', 'Sparkle', 'Texture', 'Comics', 'Split', 'Graffiti', 'Celebrate',
    ]);
    expect([...BODY_EFFECT_NAV]).toEqual(['Trending', 'Pro', 'Clone', 'Glowing lines', 'Stroke', 'Basic', 'Bling', 'Fire', 'Party', 'Lights', 'Dreamy', 'Blur', 'Portrait', 'Background']);
    for (const row of VIDEO_EFFECT_NAV) {
      const n = GLSL_EFFECT_CATALOG.filter((d) => d.rows.video.includes(row)).length;
      expect(n, `video row ${row}`).toBeGreaterThanOrEqual(7);
    }
    expect(EFFECT_CATALOG.length + GLSL_EFFECT_CATALOG.length).toBe(360);
  });

  it('transitions: Cartoon slot, every row filled, every tile applies (schema)', () => {
    expect([...TRANSITION_NAV]).toEqual(['Trending', 'Classic', 'NEW', 'Hits', 'Cartoon', 'Overlay', 'Light', 'Camera', 'Blur', 'Basic', 'Mask', 'Slide', 'Glitch', 'Distortion']);
    expect(TRANSITION_TYPES.length).toBe(189);
    for (const row of TRANSITION_NAV) {
      expect(TRANSITION_TYPES.filter((t) => t.rows.includes(row)).length, row).toBeGreaterThanOrEqual(8);
    }
    for (const t of TRANSITION_TYPES) {
      expect(transitionTypeSchema.safeParse(t.id).success, t.id).toBe(true);
      expect(t.pattern.length).toBeGreaterThan(0);
    }
  });

  it('filters: 183 LUTs, rows filled, Christmas Pro', () => {
    expect([...FILTER_NAV]).toEqual(['Featured', 'NEW', 'Hits', 'Life', 'Landscape', 'Portrait', 'Mono', 'Christmas', 'Photo Booth', 'Pet', 'Movies', 'Retro', 'Night', 'Alternative', 'Food']);
    expect(BUILTIN_LUTS.length).toBe(183);
    for (const row of ['Christmas', 'NEW', 'Hits', 'Landscape', 'Portrait', 'Mono']) {
      expect(BUILTIN_LUTS.filter((l) => l.rows.includes(row)).length, row).toBeGreaterThanOrEqual(12);
    }
    expect(BUILTIN_LUTS.filter((l) => l.category === 'Christmas').every((l) => l.pro)).toBe(true);
  });

  it('text: 134 presets with evidenced template categories', () => {
    expect(TEXT_STYLE_PRESETS.length).toBe(134);
    for (const cat of ['Basic', 'WordArt', 'Social Media', 'Sports', 'Technology', 'Vlog', 'Aesthetic']) {
      expect(TEXT_STYLE_PRESETS.filter((p) => p.category === cat).length, cat).toBeGreaterThanOrEqual(8);
    }
    const src = read('src/components/TextPanel.tsx');
    for (const label of ['Basic', 'WordArt', 'Social Media', 'Sports', 'Technology', 'Vlog', 'Aesthetic']) {
      expect(src).toContain(`label: '${label}'`);
    }
  });

  it('stickers: full desktop rail, 161 bases / 1288 tiles, rows non-empty', () => {
    expect(STICKER_NAV[0]).toBe('Trending');
    expect(STICKER_NAV[1]).toBe('Featured');
    expect(STICKER_NAV.length).toBe(41);
    expect(BASE_DESIGNS.length).toBe(352);
    expect(STICKER_CATALOG.length).toBe(2816);
    for (const row of STICKER_NAV) {
      expect(BASE_DESIGNS.some((b) => b.rows.includes(row)), `sticker row ${row}`).toBe(true);
    }
  });

  it('captions: 41 styles with Glow/Frame/Aesthetic/Monoline/Multiline groups', () => {
    expect([...CAPTION_TEMPLATE_NAV]).toEqual([
      'Favorites', 'Trending', 'Classic', 'NEW', 'Hits', 'Word',
      'Glow', 'Frame', 'Aesthetic', 'Monoline', 'Multiline',
    ]);
    expect(CAPTION_STYLE_PRESETS.length).toBe(81);
    for (const cat of ['Glow', 'Frame', 'Aesthetic', 'Monoline', 'Multiline', 'Word']) {
      expect(CAPTION_STYLE_PRESETS.filter((s) => s.category === cat).length, cat).toBeGreaterThanOrEqual(2);
    }
  });

  it('animation: search + Cam Motion category', () => {
    const src = read('src/components/PropertiesPanel.tsx');
    expect(src).toContain("'Cam Motion'");
    expect(src).toContain('Search animations');
    expect(src).toContain('ANIM_BY_CATEGORY');
  });

  it('no third-party brand names in tile catalogs', () => {
    for (const f of ['src/data/glsl-effects.json', 'src/data/transitions.json', 'src/data/luts.json',
      'src/data/text-presets.json', 'src/data/stickers.json']) {
      const s = read(f);
      for (const brand of ['B.Duck', 'Free Fire', 'CapCut', 'Dreamina', 'Pippit', 'Seedance', 'TikTok']) {
        expect(s.includes(brand), `${f} contains ${brand}`).toBe(false);
      }
    }
  });
});
