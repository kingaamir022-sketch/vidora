import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION } from '../lib/updater';
import {
  downloadTile,
  isTileDownloaded,
  resetTileLibraryForTests,
  tileIsPro,
  tilePreviewSeed,
} from '../lib/tileLibrary';
import { activeAdjustmentLayers, applyAdjustmentLayers, mergeAdjustmentLayer } from '../lib/timeline';
import { defaultAdjustment, type Clip, type VidoraProject } from '../schema/project';
import { BASE_DESIGNS, STICKER_CATALOG } from '../lib/stickers';
import { CAPTION_STYLE_PRESETS } from '../lib/captions';
import { TRANSITION_TYPES } from '../lib/transitions';
import { BUILTIN_LUTS } from '../lib/lut';
import { EFFECT_CATALOG } from '../lib/effects';
import { GLSL_EFFECT_CATALOG } from '../lib/glslEffects';
import { TEXT_STYLE_PRESETS } from '../lib/text';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');

describe('v1.0.47 tiles exact 2 (P27) — look + behavior, all panels', () => {
  it('version pins agree on 1.0.47', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    expect(pkg.version).toBe('1.0.47');
    expect(APP_VERSION).toBe('1.0.47');
    expect(read('src/components/HelpCenter.tsx')).toContain('What’s new in v1.0.47');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.47'");
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.47');
    expect(read('.github/workflows/build-apk.yml')).toContain('Vexora-Mobile-1.0.47');
    expect(read('android/app/build.gradle')).toContain('versionCode 147');
    expect(read('android/app/build.gradle')).toContain('versionName "1.0.47"');
  });

  it('shared CapCutTile anatomy: square, name below, diamond TL, download BR, hover-only +, heart', () => {
    const tile = read('src/components/CapCutTile.tsx');
    expect(tile).toContain('aspect-square');
    expect(tile).toContain('data-tile-pro');
    expect(tile).toContain('data-tile-download');
    expect(tile).toContain('data-tile-apply');
    expect(tile).toContain('group-hover:opacity-100');
    expect(tile).toContain('♥');
    // Name is rendered after (below) the preview square.
    expect(tile.indexOf('data-tile-preview')).toBeLessThan(tile.indexOf('{name &&'));
    // Download never auto-applies: download handler only downloads.
    expect(tile).toContain('void downloadTile(downloadKey)');
  });

  it('every panel uses the shared tile (sab panels)', () => {
    for (const f of [
      'EffectsPanel', 'TransitionsPanel', 'FiltersPanel', 'StickersPanel',
      'TextPanel', 'CaptionsPanel', 'MediaBrowser', 'AIAvatarPanel', 'AdjustmentPanel',
    ]) {
      expect(read(`src/components/${f}.tsx`), f).toContain('CapCutTile');
    }
    // Audio rows + Animation inspector use library download state.
    expect(read('src/components/AudioPanel.tsx')).toContain('downloadTile');
    expect(read('src/components/PropertiesPanel.tsx')).toContain('downloadTile');
  });

  it('download = into library, then apply; no file downloads from tiles', () => {
    for (const f of ['EffectsPanel', 'TransitionsPanel', 'FiltersPanel', 'StickersPanel', 'CaptionsPanel']) {
      const src = read(`src/components/${f}.tsx`);
      expect(src, f).not.toContain('downloadDataUrlFile');
      expect(src, f).not.toContain('downloadTextFile');
    }
  });

  it('tileLibrary download state persists and is idempotent', async () => {
    resetTileLibraryForTests();
    expect(isTileDownloaded('effect:test-1')).toBe(false);
    await downloadTile('effect:test-1');
    expect(isTileDownloaded('effect:test-1')).toBe(true);
    await downloadTile('effect:test-1');
    expect(isTileDownloaded('effect:test-1')).toBe(true);
    resetTileLibraryForTests();
    expect(isTileDownloaded('effect:test-1')).toBe(false);
  });

  it('Pro diamond proportion like CapCut (nearly every tile), explicit flag wins', () => {
    const frac = (keys: string[]) => keys.filter((k) => tileIsPro(k)).length / keys.length;
    expect(frac(TRANSITION_TYPES.map((t) => `transition:${t.id}`))).toBeGreaterThan(0.65);
    expect(frac(BUILTIN_LUTS.map((l) => `filter:${l.id}`))).toBeGreaterThan(0.65);
    expect(frac(TEXT_STYLE_PRESETS.map((p) => `text:${p.id}`))).toBeGreaterThan(0.65);
    expect(frac([...EFFECT_CATALOG, ...GLSL_EFFECT_CATALOG].map((d) => `effect:${d.id}`))).toBeGreaterThan(0.65);
    expect(tileIsPro('anything', true)).toBe(true);
    expect(tileIsPro('anything', false)).toBe(false);
  });

  it('distinct preview seed per tile; neighbours differ in scene kind', () => {
    const seeds = TRANSITION_TYPES.slice(0, 24).map((t, i) => tilePreviewSeed('transition', t.id, i));
    expect(new Set(seeds).size).toBe(seeds.length);
    const kinds = seeds.map((s) => s.match(/kind:([a-zA-Z]+)/)?.[1]);
    for (let i = 1; i < kinds.length; i += 1) expect(kinds[i]).not.toBe(kinds[i - 1]);
  });

  it('stickers: 352 distinct bases, every rail row 10+ distinct artworks', () => {
    expect(BASE_DESIGNS.length).toBe(352);
    expect(STICKER_CATALOG.length).toBe(2816);
    const templates = new Set(BASE_DESIGNS.map((b) => b.svgTemplate));
    expect(templates.size).toBe(352);
    const rows = new Map<string, number>();
    for (const b of BASE_DESIGNS) for (const r of b.rows) rows.set(r, (rows.get(r) ?? 0) + 1);
    for (const [row, n] of rows) expect(n, row).toBeGreaterThanOrEqual(10);
  });

  it('captions: 81 styles, Trending filled beyond 5', () => {
    expect(CAPTION_STYLE_PRESETS.length).toBe(81);
    expect(CAPTION_STYLE_PRESETS.filter((s) => s.category === 'Trending').length).toBeGreaterThanOrEqual(9);
    const src = read('src/components/CaptionsPanel.tsx');
    expect(src).toContain('Apply to all');
    expect(src).not.toContain('bottom · ');
  });

  it('click semantics: library preview-only, inspector apply (source contract)', () => {
    // Transitions click must not apply anymore.
    const tr = read('src/components/TransitionsPanel.tsx');
    expect(tr).toContain('preview');
    // Captions + Animation click applies.
    expect(read('src/components/CaptionsPanel.tsx')).toContain('Apply to all');
    // Filters + creates a layer; drag on clip = clip LUT (TimelineShell).
    expect(read('src/components/FiltersPanel.tsx')).toContain('addFilterLayer');
    const shell = read('src/components/TimelineShell.tsx');
    expect(shell).toContain('addFilterLayer(lutName, time)');
    expect(shell).toContain('setBuiltinLut(payload.id, clipId)');
    // Adjustment preset/LUT drag resolves its look onto the layer.
    expect(shell).toContain("payload.id.startsWith('preset:')");
    expect(shell).toContain("payload.id.startsWith('lut:')");
  });

  it('adjustment/filter layers grade clips below, top layer wins for LUT', () => {
    const base = {
      adjustment: defaultAdjustment(),
      duration: 10,
      id: 'v1',
      start: 0,
      type: 'video',
    } as unknown as Clip;
    const layer = {
      adjustment: { ...defaultAdjustment(), brightness: 0.4 },
      duration: 5,
      id: 'adj1',
      lut: { data: [], intensity: 1, name: 'Warm', size: 2, source: 'builtin' },
      start: 2,
      type: 'adjustment',
    } as unknown as Clip;
    const project = {
      tracks: [
        { clips: [layer], hidden: false, id: 't-adj', kind: 'adjustment' },
        { clips: [base], hidden: false, id: 't-v', kind: 'video' },
      ],
    } as unknown as VidoraProject;
    expect(activeAdjustmentLayers(project, 3).length).toBe(1);
    expect(activeAdjustmentLayers(project, 8).length).toBe(0);
    const graded = applyAdjustmentLayers(project, base, 3);
    expect(graded.adjustment.brightness).toBe(0.4);
    expect(graded.lut?.name).toBe('Warm');
    const outside = applyAdjustmentLayers(project, base, 8);
    expect(outside.adjustment.brightness).toBe(0);
    expect(outside.lut).toBeUndefined();
    // Merge keeps base fields the layer leaves at default.
    const merged = mergeAdjustmentLayer(
      { ...defaultAdjustment(), saturation: 0.5 },
      { ...defaultAdjustment(), brightness: 0.2 },
    );
    expect(merged.saturation).toBe(0.5);
    expect(merged.brightness).toBe(0.2);
  });

  it('no hint boxes / explanatory paragraphs in tile panels', () => {
    for (const f of ['EffectsPanel', 'TransitionsPanel', 'FiltersPanel']) {
      expect(read(`src/components/${f}.tsx`), f).not.toContain('Select a video or image clip on the timeline to apply');
    }
    expect(read('src/components/FiltersPanel.tsx')).not.toContain('local approximation');
  });
});
