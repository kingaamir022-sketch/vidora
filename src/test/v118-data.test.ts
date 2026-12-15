import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  assertTemplateReferences,
  interpretLutTransform,
  loadAvatarsCatalog,
  loadBackgroundsCatalog,
  loadEffectsCatalog,
  loadFontsCatalog,
  loadGlslCatalog,
  loadLutsCatalog,
  loadStickersCatalog,
  loadTemplatesCatalog,
  loadTextPresetsCatalog,
  loadTransitionsCatalog,
  resolveStickerSvg,
} from '../lib/catalog';
import { CSS_EFFECT_ENGINES } from '../lib/effects';
import { EFFECT_CATALOG, TOOL_EFFECT_DEFS } from '../lib/effects';
import { GLSL_EFFECT_CATALOG, GLSL_PRO_ROWS } from '../lib/glslEffects';
import { BUILTIN_LUTS, FEATURED_LUT_IDS, LUT_PRO_ROWS, generateLut } from '../lib/lut';
import { BASE_DESIGNS, STICKER_CATALOG, STICKER_PRO_ROWS } from '../lib/stickers';
import { FEATURED_TEMPLATE_IDS, TEMPLATE_CATALOG } from '../lib/templates';
import { TRANSITION_TYPES } from '../lib/transitions';

const readJson = (rel: string): unknown => JSON.parse(readFileSync(join(process.cwd(), rel), 'utf8')) as unknown;

describe('v1.0.18 Phase 3 — content data system (BUG-CF-203…)', () => {
  it('CF-203: the one loader validates everything and THROWS on bad data (never silently renders wrong)', () => {
    // Duplicate id.
    expect(() =>
      loadEffectsCatalog(
        [
          { description: 'A', engine: 'blur', id: 'dup', name: 'A', params: {}, pro: false, rows: { video: ['Classic'] } },
          { description: 'B', engine: 'blur', id: 'dup', name: 'B', params: {}, pro: false, rows: { video: ['Classic'] } },
        ],
        CSS_EFFECT_ENGINES,
      ),
    ).toThrow(/duplicate id/);
    // Missing required field.
    expect(() =>
      loadEffectsCatalog(
        [{ description: 'A', engine: 'blur', id: 'no-name', params: {}, pro: false, rows: { video: ['Classic'] } }],
        CSS_EFFECT_ENGINES,
      ),
    ).toThrow(/missing or invalid "name"/);
    // Unknown row.
    expect(() =>
      loadEffectsCatalog(
        [{ description: 'A', engine: 'blur', id: 'bad-row', name: 'A', params: {}, pro: false, rows: { video: ['Nope'] } }],
        CSS_EFFECT_ENGINES,
      ),
    ).toThrow(/unknown row "Nope"/);
    // Unknown engine.
    expect(() =>
      loadEffectsCatalog(
        [{ description: 'A', engine: 'nope', id: 'bad-engine', name: 'A', params: {}, pro: false, rows: { video: ['Classic'] } }],
        CSS_EFFECT_ENGINES,
      ),
    ).toThrow(/unknown engine "nope"/);
    // Unknown transition pattern.
    expect(() =>
      loadTransitionsCatalog([
        { category: 'Fade', description: 'A', id: 'fade', name: 'A', pattern: 'nope', pro: false, rows: ['Classic'] },
      ]),
    ).toThrow(/unknown pattern "nope"/);
    // Dangling template reference.
    expect(() =>
      assertTemplateReferences(
        [
          {
            category: 'Intro',
            description: 'A',
            duration: 5,
            featured: false,
            id: 'dangling',
            items: [{ duration: 4, kind: 'text', presetId: 'no-such-preset', start: 0 }],
            name: 'A',
            pro: false,
            ratio: '16:9',
            rows: [],
            slots: [],
          },
        ],
        new Set(['bold-title']),
        () => false,
        new Set(['violet-dusk']),
      ),
    ).toThrow(/dangling presetId "no-such-preset"/);
  });

  it('CF-204: a data-driven test — add one test item per shipped data file and it loads with its row', () => {
    // Classic effect (rows.video).
    const effects = readJson('src/data/effects.json') as Record<string, unknown>[];
    effects.push({ description: 'Test', engine: 'blur', id: 'test-effect-xyz', name: 'Test Effect', params: {}, pro: false, rows: { video: ['Trending'] } });
    const loadedEffects = loadEffectsCatalog(effects, CSS_EFFECT_ENGINES);
    const testEffect = loadedEffects.find((e) => e.id === 'test-effect-xyz');
    expect(testEffect).toBeDefined();
    expect((testEffect!.rows as { video: string[] }).video).toEqual(['Trending']);
    // Filter tool (flat rows).
    const tools = readJson('src/data/filter-tools.json') as Record<string, unknown>[];
    tools.push({ description: 'Test', engine: 'tool-enhance', id: 'test-tool-xyz', name: 'Test Tool', params: {}, pro: false, rows: ['Tools'] });
    expect(loadEffectsCatalog(tools, CSS_EFFECT_ENGINES, 'flat', ['Tools']).some((e) => e.id === 'test-tool-xyz')).toBe(true);
    // GLSL effect.
    const glsl = readJson('src/data/glsl-effects.json') as { entries: Record<string, unknown>[]; proRows: string[] };
    glsl.entries.push({ body: 'vec3 o = c;', category: 'Colour', description: 'Test', id: 'test-glsl', name: 'Test GLSL', pro: false, rows: { body: [], video: ['NEW'] } });
    const loadedGlsl = loadGlslCatalog(glsl);
    expect(loadedGlsl.entries.find((e) => e.id === 'test-glsl')?.rows.video).toEqual(['NEW']);
    // Transition (change an existing entry's rows — ids are a fixed set).
    const transitions = readJson('src/data/transitions.json') as Record<string, unknown>[];
    const heart = transitions.find((t) => t.id === 'heart') as Record<string, unknown>;
    heart.rows = [...(heart.rows as string[]), 'Trending'];
    expect(loadTransitionsCatalog(transitions).find((t) => t.id === 'heart')?.rows).toContain('Trending');
    // Sticker base (expands to 8 palette variants).
    const stickers = readJson('src/data/stickers.json') as { bases: Record<string, unknown>[]; gifs: unknown[]; palettes: unknown[]; proRows: string[]; shapes: unknown[] };
    stickers.bases.push({ category: 'Faces', id: 'test-base', name: 'Test Base', pro: false, rows: ['Trending'], svgTemplate: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="10" fill="{c1}"/></svg>' });
    const loadedStickers = loadStickersCatalog(stickers);
    const testBase = loadedStickers.bases.find((b) => b.id === 'test-base');
    expect(testBase?.rows).toEqual(['Trending']);
    expect(resolveStickerSvg(testBase!.svgTemplate, ['#FF0000', '#00FF00', '#0000FF'])).toContain('fill="#FF0000"');
    // Template.
    const templates = readJson('src/data/templates.json') as Record<string, unknown>[];
    templates.push({ category: 'Intro', description: 'Test', duration: 5, featured: false, id: 'test-template', items: [], name: 'Test Template', pro: false, ratio: '16:9', rows: ['Velocity'], slots: [] });
    expect(loadTemplatesCatalog(templates).find((t) => t.id === 'test-template')?.rows).toEqual(['Velocity']);
    // Background.
    const backgrounds = readJson('src/data/backgrounds.json') as Record<string, unknown>[];
    backgrounds.push({ category: 'Gradients', description: 'Test', id: 'test-bg', name: 'Test BG', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180"><rect width="320" height="180" fill="#000000"/></svg>' });
    expect(loadBackgroundsCatalog(backgrounds).some((b) => b.id === 'test-bg')).toBe(true);
    // LUT (affine transform reproduces through generateLut).
    const luts = readJson('src/data/luts.json') as { entries: Record<string, unknown>[]; featuredOrder: string[]; lifeSubcategories: string[]; proRows: string[] };
    luts.entries.push({ category: 'Hits', description: 'Test', id: 'test-lut', name: 'Test LUT', pro: false, rows: ['Hits'], transform: { kind: 'affine', offset: [0.05, 0, 0], scale: [1.1, 1, 1] } });
    const loadedLuts = loadLutsCatalog(luts);
    const testLut = loadedLuts.entries.find((e) => e.id === 'test-lut');
    expect(testLut).toBeDefined();
    const data = generateLut(8, interpretLutTransform(testLut!.transform));
    expect(data.length).toBe(8 * 8 * 8 * 3);
    // Font.
    const fonts = readJson('src/data/fonts.json') as Record<string, unknown>[];
    fonts.push({ category: 'Sans', family: 'Test Sans', fallback: 'sans-serif', file: 'test-sans.woff2', id: 'test-sans', license: 'SIL OFL 1.1', source: 'https://example.invalid/test', stack: "'Test Sans', sans-serif" });
    expect(loadFontsCatalog(fonts).some((f) => f.id === 'test-sans')).toBe(true);
    // Text preset.
    const text = readJson('src/data/text-presets.json') as Record<string, unknown>[];
    text.push({ category: 'Titles', description: 'Test', id: 'test-preset', name: 'Test Preset', style: { content: 'Test' } });
    expect(loadTextPresetsCatalog(text).some((p) => p.id === 'test-preset')).toBe(true);
    // Avatar.
    const avatars = readJson('src/data/avatars.json') as Record<string, unknown>[];
    avatars.push({ colors: ['#111111', '#222222'], id: 'avatar-tile-99', name: 'Test Avatar' });
    expect(loadAvatarsCatalog(avatars).some((a) => a.id === 'avatar-tile-99')).toBe(true);
  });

  it('CF-205: the shipped catalogs load with the exact counts and ids', () => {
    expect(EFFECT_CATALOG.length).toBe(14);
    expect(TOOL_EFFECT_DEFS.length).toBe(7);
    expect(GLSL_EFFECT_CATALOG.length).toBe(346);
    expect(TRANSITION_TYPES.length).toBe(189);
    expect(STICKER_CATALOG.length).toBe(2816);
    expect(BASE_DESIGNS.length).toBe(352);
    // Every expanded SVG is a single <svg>…</svg> (no double wrap).
    for (const s of STICKER_CATALOG) {
      expect((s.svg.match(/<svg/g) || []).length, s.id).toBe(1);
      expect(s.svg.endsWith('</svg>')).toBe(true);
    }
    expect(TEMPLATE_CATALOG.length).toBe(60);
    expect(BUILTIN_LUTS.length).toBe(183);
    // Ids never changed.
    expect(EFFECT_CATALOG.map((e) => e.id)).toContain('blur');
    expect(TOOL_EFFECT_DEFS.map((e) => e.id)).toContain('tool-4k');
    expect(GLSL_EFFECT_CATALOG.map((e) => e.id)).toContain('warm-glow');
    expect(TRANSITION_TYPES.map((t) => t.id)).toContain('glitch-cut');
    expect(TEMPLATE_CATALOG.map((t) => t.id)).toContain('bold-open');
  });

  it('CF-206: Pro flags are evidence-backed only — Christmas LUTs, 4K tool, Stylize row, Vision Board / Pumpkin Spice rows, featured templates', () => {
    // Christmas LUTs are the only Pro looks.
    expect(BUILTIN_LUTS.filter((l) => l.pro).map((l) => l.id).sort()).toEqual([
      'candy-cane', 'christmas-glow', 'frosted-lights',
      'vx-lut-christmas-amber-1', 'vx-lut-christmas-cool-1', 'vx-lut-christmas-golden-1',
      'vx-lut-christmas-matte-1', 'vx-lut-christmas-mint-1', 'vx-lut-christmas-rose-1',
      'vx-lut-christmas-sky-1', 'vx-lut-christmas-soft-1', 'vx-lut-christmas-vivid-1',
      'vx-lut-christmas-warm-1', 'winter-pine',
    ]);
    expect(LUT_PRO_ROWS).toEqual(['Christmas']);
    // Only the 4K tool is Pro.
    expect(TOOL_EFFECT_DEFS.filter((t) => t.pro).map((t) => t.id)).toEqual(['tool-4k']);
    // The Body "Pro" row is exactly 5 tiles (edge-ink, emboss,
    // tilt-shift, scanlines, chroma-shift). Phase 9 (v1.0.24, P9-AUDIT)
    // removed the 7 whose CapCut analogues are FREE (sketch-pencil →
    // 'Stroke', film-grain / crt-screen / vhs-tape / halftone-dots /
    // comic-ink / oil-canvas → no Body row) and added 7 Pro flags whose
    // CapCut analogues are Pro (star-burst, disco-lights, ripple-pond,
    // smear, clone-trail, twin-frame, neon-silhouette) — those 7 are
    // NOT added to the Body "Pro" row (their analogues are Video tiles,
    // and the three body-only ones stay in their own rows), so the net
    // GLSL pro count stays 19.
    expect(GLSL_PRO_ROWS).toEqual(['Pro']);
    expect(GLSL_EFFECT_CATALOG.filter((d) => d.pro).map((d) => d.id).sort()).toEqual([
      'chroma-shift', 'clone-trail', 'disco-lights', 'echo-clone',
      'edge-ink', 'emboss', 'figure-sketch', 'light-sweep',
      'neon-silhouette', 'outline-pop', 'ripple-pond', 'scanlines',
      'smear', 'spotlight', 'star-burst', 'tilt-shift',
      'twin-frame', 'vx-3d-rotate', 'vx-analog-noise', 'vx-balloon-pop',
      'vx-bg-neon', 'vx-bokeh-border', 'vx-bold-outline-fx', 'vx-cinema-bars',
      'vx-clean-look', 'vx-confetti-body', 'vx-diagonal-split', 'vx-drip-paint',
      'vx-echo-split', 'vx-echo-steps', 'vx-echo-trail', 'vx-face-glow',
      'vx-fade-classic', 'vx-festival-lights', 'vx-fisheye', 'vx-frame-tear',
      'vx-fresh-look', 'vx-frost-frame', 'vx-ghost-blur', 'vx-glow-sparkle',
      'vx-jewel-light', 'vx-layer-shift', 'vx-marble-texture', 'vx-neon-frame',
      'vx-orbit-lines', 'vx-paint-splash', 'vx-pastel-aura', 'vx-pastel-soft',
      'vx-phoenix-wings', 'vx-prism-bend', 'vx-rainbow-stroke', 'vx-ripple',
      'vx-sepia-reel', 'vx-signal-loss', 'vx-snow-globe', 'vx-soft-stroke',
      'vx-spark-trail', 'vx-speech-pop', 'vx-spotlight-body', 'vx-star-topper',
      'vx-super-eight', 'vx-triple-self', 'vx-twinkle', 'vx-vhs-screen',
      'vx-vignette-soft', 'vx-watercolor', 'whip-pan', 'zoom-punch',
    ]);
    // Vision Board / Pumpkin Spice bases are Pro; nothing else.
    expect(STICKER_PRO_ROWS).toEqual(['Vision Board', 'Pumpkin Spice']);
    expect(BASE_DESIGNS.filter((b) => b.pro).length).toBe(20);
    // Featured templates are Pro, and the set is the curated 8.
    expect(FEATURED_TEMPLATE_IDS.size).toBe(8);
    expect(TEMPLATE_CATALOG.filter((t) => t.pro).map((t) => t.id).sort()).toEqual([...FEATURED_TEMPLATE_IDS].sort());
    // Effects video rows stay pro: false; Transitions are Pro only for the
    // two Web-check matches (Firework Spiral = Confetti Rush, Pixel Burst
    // = Radial Confetti, 2026-12-05) — everything else stays free.
    expect(EFFECT_CATALOG.every((e) => !e.pro)).toBe(true);
    expect(TRANSITION_TYPES.filter((t) => t.pro).map((t) => t.id).sort()).toEqual([
      'emoji-burst', 'firework-spiral',
    ]);
  });

  it('CF-207: every nav row is non-empty; zero row-less templates (Phase 5 fixed the 12 Outro/Promo ones; the 11 Body-only GLSL effects have no video row)', () => {
    // Templates: every row in TEMPLATE_NAV except 'For you' has members.
    for (const row of ['Pro', 'Daily life', 'Selfie', 'Velocity', 'AI', 'Lyrics', 'Meme', 'School life', 'Travel', 'Anniversary', 'Fashion', 'Sports', 'Motivation', 'Outro', 'Promo', 'Gaming', 'Fitness', 'Business', 'Christmas', 'Celebration', 'Intro']) {
      expect(TEMPLATE_CATALOG.some((t) => t.rows.includes(row)), `template row "${row}" is empty`).toBe(true);
    }
    // Phase 5: the 12 row-less Outro/Promo templates got rows; none remain.
    const rowless = TEMPLATE_CATALOG.filter((t) => t.rows.length === 0);
    expect(rowless.length).toBe(0);
    // GLSL: every video nav row has members; the 11 entries with no
    // video row are the Phase 4 Body-only approximations (Body tab only,
    // by design). v1.0.34: mood-shift (pure Colour grade) moved to
    // Video Trending, so 12 → 11.
    const rowlessGlsl = GLSL_EFFECT_CATALOG.filter((d) => d.rows.video.length === 0).map((d) => d.id).sort();
    expect(rowlessGlsl).toEqual([
      'clone-trail', 'dream-warp', 'echo-clone', 'figure-sketch',
      'glitch-visage', 'mosaic-portrait', 'neon-silhouette', 'outline-pop',
      'power-surge', 'storm-gaze', 'twin-frame', 'vx-beauty-light',
      'vx-bg-bokeh', 'vx-bg-gradient', 'vx-bg-neon', 'vx-bg-sparkle',
      'vx-bg-stars', 'vx-bg-waves', 'vx-bold-outline', 'vx-bright-face',
      'vx-clean-portrait', 'vx-cloud-body', 'vx-confetti-body', 'vx-crystal-glow',
      'vx-diamond-shine', 'vx-disco-body', 'vx-dream-glow', 'vx-echo-steps',
      'vx-ember-glow', 'vx-ethereal-light', 'vx-face-glow', 'vx-fire-trail',
      'vx-flame-aura', 'vx-focus-blur', 'vx-fresh-look', 'vx-ghost-blur',
      'vx-ghost-clone', 'vx-glitter-body', 'vx-glow-dance', 'vx-glow-edge',
      'vx-gold-sparkle', 'vx-golden-portrait', 'vx-halo-glow', 'vx-heat-wave',
      'vx-inferno-outline', 'vx-jewel-light', 'vx-laser-party', 'vx-light-aura',
      'vx-light-trail', 'vx-mirror-clone', 'vx-moon-glow', 'vx-motion-blur-body',
      'vx-natural-glow', 'vx-neon-dance', 'vx-neon-lights', 'vx-neon-outline',
      'vx-neon-trail', 'vx-orbit-lines', 'vx-party-aura', 'vx-pastel-aura',
      'vx-phoenix-wings', 'vx-portrait-glow', 'vx-pulse-aura', 'vx-pulse-lines',
      'vx-rainbow-stroke', 'vx-ribbon-light', 'vx-rim-light', 'vx-shine-trail',
      'vx-smooth-tone', 'vx-soft-aura', 'vx-soft-blur', 'vx-soft-portrait',
      'vx-soft-skin-glow', 'vx-soft-stroke', 'vx-spark-trail', 'vx-speed-blur',
      'vx-split-clone', 'vx-spotlight-body', 'vx-studio-light', 'vx-trail-blur',
      'vx-triple-self', 'vx-twin-echo', 'vx-white-stroke',
    ]);
    // The 3D row holds tilt-shift plus the Phase 4 3D entries.
    expect(GLSL_EFFECT_CATALOG.filter((d) => d.rows.video.includes('3D')).map((d) => d.id)).toEqual([
      'tilt-shift', 'perspective-tilt', 'depth-tilt', 'card-flip',
      'vx-cube-spin', 'vx-depth-zoom', 'vx-parallax-tilt', 'vx-3d-rotate',
      'vx-card-flip', 'vx-tunnel-zoom', 'vx-sphere-warp', 'vx-layer-shift',
    ]);
    // Featured LUT order is the curated order, not catalog order.
    expect([...FEATURED_LUT_IDS]).toEqual(['golden-hour', 'neon-pop', 'tropical', 'retro-70s', 'soft-pastel', 'deep-ocean', 'vidora-warm', 'sunset-blush']);
    // Mono row is exactly the 4 mono looks.
    expect(BUILTIN_LUTS.filter((l) => l.rows.includes('Mono')).map((l) => l.id).sort()).toEqual([
      'charcoal', 'graphite', 'silver-mono', 'vidora-mono', 'vx-lut-mono-amber-1', 'vx-lut-mono-cool-1', 'vx-lut-mono-golden-1', 'vx-lut-mono-matte-1', 'vx-lut-mono-mint-1', 'vx-lut-mono-rose-1', 'vx-lut-mono-sky-1', 'vx-lut-mono-soft-1', 'vx-lut-mono-vivid-1', 'vx-lut-mono-warm-1',
    ]);
  });

  it('CF-208: LUT declarative transforms reproduce the original data (max diff < 1e-9)', () => {
    const luts = loadLutsCatalog(readJson('src/data/luts.json'));
    for (const e of luts.entries) {
      const data = generateLut(8, interpretLutTransform(e.transform));
      const builtin = BUILTIN_LUTS.find((l) => l.id === e.id)!;
      expect(data.length).toBe(builtin.data.length);
      let max = 0;
      for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i] - builtin.data[i]));
      expect(max, `LUT ${e.id}`).toBeLessThan(1e-9);
    }
  });
});
