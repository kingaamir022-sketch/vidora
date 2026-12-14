/**
 * v1.0.30 — template SCALE (user order 2026-12-10: at least 7 videos
 * per effect and per feature, even if that means 1000+ templates).
 *
 * The generator (templateGenerator.ts) emits 7 variants per item of
 * every feature catalog: 621 items × 7 = 4,347 generated templates,
 * 4,407 total (v1.0.34: 73 text animations, was 46) with the 60 curated built-ins. These tests assert the
 * exact counts (not just ">= 1000"), the per-item 7× coverage, the
 * distinctness rules, that every generated def applies cleanly and
 * bakes its featured item into the project, and that search finds
 * one effect's 7 variants.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../lib/updater';
import pkg from '../../package.json';
import { EFFECT_CATALOG, TOOL_EFFECT_DEFS } from '../lib/effects';
import { GLSL_EFFECT_CATALOG } from '../lib/glslEffects';
import { TRANSITION_TYPES } from '../lib/transitions';
import { BUILTIN_LUTS } from '../lib/lut';
import { TEXT_STYLE_PRESETS } from '../lib/text';
import { animationKindSchema, SAMPLE_PROJECT, type VidoraProject } from '../schema/project';
import { BASE_DESIGNS, GIPHY_GIFS, SHAPE_DEFS } from '../lib/stickers';
import { AVATAR_TILES } from '../lib/avatars';
import { BACKGROUND_CATALOG } from '../lib/backgrounds';
import { FONT_CATALOG } from '../lib/fonts';
import {
  GENERATED_CATEGORIES,
  GENERATED_TEMPLATE_COUNT,
  GENERATED_VARIANTS_PER_ITEM,
  generatedGroups,
} from '../lib/templateGenerator';
import {
  TEMPLATE_CATALOG,
  TEMPLATE_CATEGORIES,
  allTemplates,
  applyTemplateDef,
  generatedTemplates,
  searchTemplates,
  templateDef,
  type TemplateDef,
} from '../lib/templates';
import { templateScene } from '../lib/templateScenes';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');

function fakeProject(): VidoraProject {
  return JSON.parse(JSON.stringify(SAMPLE_PROJECT)) as VidoraProject;
}

function titleOf(def: TemplateDef): string {
  return def.items.find((i) => i.kind === 'text' && i.content)?.content ?? def.name;
}

function applied(def: TemplateDef): VidoraProject {
  return applyTemplateDef(fakeProject(), def);
}

describe('v1.0.30 template scale — 7 videos per effect & feature', () => {
  it('exact per-group counts: 621 items × 7 = 4,347 generated, 4,407 total', () => {
    const expected = [
      { items: EFFECT_CATALOG.length + GLSL_EFFECT_CATALOG.filter((d) => !d.id.startsWith('vx-')).length, key: 'effect', label: 'Effects' },
      { items: TRANSITION_TYPES.filter((d) => !d.id.startsWith('vx-')).length, key: 'transition', label: 'Transitions' },
      { items: BUILTIN_LUTS.filter((d) => !d.id.startsWith('vx-')).length, key: 'lut', label: 'Filters' },
      { items: TOOL_EFFECT_DEFS.length, key: 'filter-tool', label: 'Filter tools' },
      { items: animationKindSchema.options.filter((k) => k !== 'none').length, key: 'text-anim', label: 'Text animations' },
      { items: TEXT_STYLE_PRESETS.filter((p) => !p.id.startsWith('vx-')).length, key: 'text-preset', label: 'Text presets' },
      { items: BASE_DESIGNS.filter((d) => !d.id.startsWith('vx-')).length + GIPHY_GIFS.length + SHAPE_DEFS.length, key: 'sticker', label: 'Stickers' },
      { items: AVATAR_TILES.length, key: 'avatar', label: 'AI avatars' },
      { items: BACKGROUND_CATALOG.length, key: 'background', label: 'Backgrounds' },
      { items: FONT_CATALOG.length, key: 'font', label: 'Fonts' },
    ];
    expect(EFFECT_CATALOG.length + GLSL_EFFECT_CATALOG.filter((d) => !d.id.startsWith('vx-')).length).toBe(152); // v1.0.41 vx tiles excluded from templates
    expect(TRANSITION_TYPES.filter((d) => !d.id.startsWith('vx-')).length).toBe(95);
    expect(BUILTIN_LUTS.filter((d) => !d.id.startsWith('vx-')).length).toBe(39);
    expect(TOOL_EFFECT_DEFS.length).toBe(7);
    expect(animationKindSchema.options.filter((k) => k !== 'none').length).toBe(73);
    expect(TEXT_STYLE_PRESETS.filter((p) => !p.id.startsWith('vx-')).length).toBe(78);
    expect(BASE_DESIGNS.filter((d) => !d.id.startsWith('vx-')).length + GIPHY_GIFS.length + SHAPE_DEFS.length).toBe(83);
    expect(AVATAR_TILES.length).toBe(24);
    expect(BACKGROUND_CATALOG.length).toBe(30);
    expect(FONT_CATALOG.length).toBe(40);
    for (const e of expected) {
      const g = generatedGroups().find((x) => x.key === e.key);
      expect(g?.items).toBe(e.items);
      expect(g?.templates).toBe(e.items * GENERATED_VARIANTS_PER_ITEM);
    }
    expect(GENERATED_TEMPLATE_COUNT).toBe(4347);
    expect(generatedTemplates()).toHaveLength(4347);
    expect(TEMPLATE_CATALOG).toHaveLength(60);
    expect(allTemplates()).toHaveLength(4407);
    expect(allTemplates().filter((t) => t.source === 'generated')).toHaveLength(4347);
  });

  it('every catalog item has exactly 7 variants', () => {
    const byFeature = new Map<string, number>();
    for (const def of generatedTemplates()) {
      expect(def.feature, `generated ${def.id} has no feature`).toBeDefined();
      const key = `${def.feature!.kind}:${def.feature!.id}`;
      byFeature.set(key, (byFeature.get(key) ?? 0) + 1);
    }
    expect(byFeature.size).toBe(621);
    for (const [key, count] of byFeature) {
      expect(count, `${key} has ${count} variants, want 7`).toBe(7);
    }
    // Spot-check the headline groups: every effect, transition, LUT.
    for (const d of [...EFFECT_CATALOG, ...GLSL_EFFECT_CATALOG.filter((x) => !x.id.startsWith('vx-'))]) {
      expect(byFeature.get(`effect:${d.id}`)).toBe(7);
    }
    for (const d of TRANSITION_TYPES.filter((x) => !x.id.startsWith('vx-'))) expect(byFeature.get(`transition:${d.id}`)).toBe(7);
    for (const d of BUILTIN_LUTS.filter((x) => !x.id.startsWith('vx-'))) expect(byFeature.get(`lut:${d.id}`)).toBe(7);
  });

  it('generated ids are unique and resolvable', () => {
    const ids = generatedTemplates().map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith('gen-'))).toBe(true);
    for (const def of generatedTemplates().slice(0, 50)) {
      expect(templateDef(def.id)?.id).toBe(def.id);
    }
    expect(templateDef('gen-effect-warm-glow-1')?.feature?.id).toBe('warm-glow');
    expect(templateDef('no-such-template')).toBeUndefined();
  });

  it('no two templates share a (sceneKind, grade, cameraMove, feature, title) tuple', () => {
    const seen = new Set<string>();
    for (const def of generatedTemplates()) {
      const s = def.scene;
      expect(s, `${def.id} has no scene spec`).toBeDefined();
      const tuple = `${s!.kind}|${s!.grade}|${s!.cam}|${def.feature!.kind}:${def.feature!.id}|${titleOf(def)}`;
      expect(seen.has(tuple), `duplicate tuple for ${def.id}: ${tuple}`).toBe(false);
      seen.add(tuple);
    }
    expect(seen.size).toBe(4347);
  });

  it('no adjacent cards share a scene kind in flat order (window 5)', () => {
    const kinds = [
      ...TEMPLATE_CATALOG.map((t) => templateScene(t.id).kind),
      ...generatedTemplates().map((t) => t.scene!.kind),
    ];
    expect(kinds).toHaveLength(4407);
    for (let i = 1; i < kinds.length; i += 1) {
      for (let back = 1; back <= 5 && i - back >= 0; back += 1) {
        expect(kinds[i], `cards ${i - back} and ${i} share kind ${kinds[i]}`).not.toBe(kinds[i - back]);
      }
    }
  });

  it('no adjacent cards share a scene kind inside any rows-filtered view (window 5)', () => {
    const defs = [...TEMPLATE_CATALOG, ...generatedTemplates()];
    const kindOf = (def: TemplateDef): string =>
      def.scene ? def.scene.kind : templateScene(def.id).kind;
    const rows = [...new Set(defs.flatMap((d) => d.rows))];
    expect(rows.length).toBeGreaterThan(10);
    for (const row of rows) {
      const seq = defs.filter((d) => d.rows.includes(row)).map(kindOf);
      for (let i = 1; i < seq.length; i += 1) {
        for (let back = 1; back <= 5 && i - back >= 0; back += 1) {
          expect(seq[i], `row "${row}": cards ${i - back} and ${i} share kind ${seq[i]}`).not.toBe(seq[i - back]);
        }
      }
    }
  });

  it('shot B is always a different kind from shot A', () => {
    for (const def of generatedTemplates()) {
      expect(def.scene!.kindB).not.toBe(def.scene!.kind);
    }
  });

  it('generated categories are the 14 template categories', () => {
    expect(GENERATED_CATEGORIES).toEqual(TEMPLATE_CATEGORIES);
    const used = new Set(generatedTemplates().map((d) => d.category));
    expect(used.size).toBe(14);
  });

  it('applyTemplateDef succeeds for all 4,347 generated defs', () => {
    for (const def of generatedTemplates()) {
      const project = applied(def);
      expect(project.tracks.length, `${def.id} has no tracks`).toBeGreaterThan(0);
      expect(project.tracks.flatMap((t) => t.clips).length, `${def.id} has no clips`).toBeGreaterThan(0);
    }
  });

  it('applyTemplateDef bakes the featured item into the project, per group', () => {
    const byId = (id: string) => generatedTemplates().find((d) => d.id === id)!;
    const trackOf = (p: VidoraProject, kind: string) => p.tracks.find((t) => t.kind === kind)!;

    // GLSL + classic effects land in the effect segment by id.
    let p = applied(byId('gen-effect-warm-glow-1'));
    let fx = trackOf(p, 'effect');
    expect(fx.segments[0].kind).toBe('effect');
    expect(fx.segments[0].effect.name).toBe('warm-glow');
    p = applied(byId('gen-effect-blur-1'));
    expect(trackOf(p, 'effect').segments[0].effect.name).toBe('blur');

    // Filter tools land as a 'tool' segment.
    const toolId = TOOL_EFFECT_DEFS[0].id;
    p = applied(byId(`gen-filter-tool-${toolId}-1`));
    fx = trackOf(p, 'effect');
    expect(fx.segments[0].kind).toBe('tool');
    expect(fx.segments[0].effect.name).toBe(toolId);

    // The transition lands on the slot clip.
    p = applied(byId('gen-transition-fade-1'));
    const slot = trackOf(p, 'video').clips.find((c) => c.type === 'video')!;
    expect((slot as unknown as { transitionIn?: { type?: string } }).transitionIn?.type).toBe('fade');

    // The LUT lands on the slot clip.
    p = applied(byId('gen-lut-vidora-warm-1'));
    const lutClip = trackOf(p, 'video').clips.find((c) => c.type === 'video')!;
    expect(lutClip.lut?.name).toBe('Vexora Warm');
    expect(lutClip.lut?.size).toBe(8);
    expect(lutClip.lut?.data.length).toBe(8 ** 3 * 3);

    // The text animation lands on the title clip.
    p = applied(byId('gen-text-anim-letters-pop-1'));
    const titleClip = trackOf(p, 'text').clips[0];
    expect(titleClip.animationIn.kind).toBe('letters-pop');
    expect(titleClip.text?.content).toBe('Letters Pop');

    // The text preset lands on the title clip.
    p = applied(byId('gen-text-preset-bold-title-1'));
    expect(trackOf(p, 'text').clips[0].text?.content).toBe('Bold Title');

    // Sticker base / GIF / shape land as sticker clips.
    p = applied(byId('gen-sticker-base-smile-1'));
    expect(trackOf(p, 'sticker').clips[0].sticker?.id.startsWith('smile-')).toBe(true);
    p = applied(byId('gen-sticker-gif-gif-confetti-rain-1'));
    expect(trackOf(p, 'sticker').clips[0].gifSrc).toContain('gif-confetti-rain');
    p = applied(byId('gen-sticker-shape-rectangle-1'));
    expect(trackOf(p, 'sticker').clips[0].sticker?.id).toBe('shape-rectangle');

    // The avatar lands as a sticker clip with raw SVG markup.
    p = applied(byId('gen-avatar-avatar-tile-1-1'));
    const avatarClip = trackOf(p, 'sticker').clips[0];
    expect(avatarClip.sticker?.id).toBe('avatar-avatar-tile-1');
    expect(avatarClip.sticker?.svg).toContain('<svg');

    // The background lands as a Backgrounds sticker clip.
    p = applied(byId('gen-background-violet-dusk-1'));
    const bgClip = trackOf(p, 'video').clips.find((c) => c.sticker?.category === 'Backgrounds');
    expect(bgClip?.sticker?.id).toBe('bg-violet-dusk');

    // The font lands on the title clip's style.
    const font = FONT_CATALOG.find((f) => f.id === 'inter')!;
    p = applied(byId('gen-font-inter-1'));
    expect(trackOf(p, 'text').clips[0].text?.style.fontFamily).toBe(font.stack);
  });

  it('search finds one effect’s 7 variants by name', () => {
    const found = searchTemplates('Warm Glow');
    expect(found).toHaveLength(7);
    expect(found.every((d) => d.feature?.id === 'warm-glow')).toBe(true);
    expect(new Set(found.map((d) => d.id)).size).toBe(7);
  });

  it('template previews bake shots instead of re-rendering the scene every frame (perf)', () => {
    // Regression guard for the 2026-12-10 probe: a 60-card page ran
    // at 2 fps with a 35 s page switch because every frame
    // re-rendered both shots (~130 canvas ops each). The thumb must
    // bake each shot once and move it with a cheap drawImage.
    const thumb = read('src/components/TemplateThumb.tsx');
    expect(thumb).toContain('bakeShots');
    expect(thumb).toContain('realSceneCanvas');
    expect(thumb).toContain('sceneCamera');
    expect(thumb).not.toContain('drawRealSceneFrame');
    const scene = read('src/lib/realScene.ts');
    expect(scene).toContain('export function sceneCamera');
    expect(scene).toContain('export function realSceneCanvas');
    // The bake is keyed so a resize / def change re-bakes, but a
    // plain frame never does; it is half-res and lazy (first tick).
    expect(thumb).toContain('bakedKey');
    expect(thumb).toContain('Math.round(w / 2)');
  });

  it('title rule line sits between title and subtitle, never through the subtitle', () => {
    // Regression: the expanding rule was drawn at the subtitle's
    // centre (verified 2026-12-10: a white line struck through
    // "FOREST LIGHT · COOL" on every subtitled card).
    const thumb = read('src/components/TemplateThumb.tsx');
    expect(thumb).toContain('titleBottom + fontPx * 0.12');
    expect(thumb).toContain('titleBottom + fontPx * 0.55');
    expect(thumb).not.toContain('fontPx * 1.05');
  });

  it('editor player redraws after a freshly applied template’s images load (no black preview)', () => {
    // Regression (verified 2026-12-10, same black frame in v129):
    // Use template opened the editor with the player at [0,0,0]
    // while paused. stickerElementFor returns null while an SVG
    // loads, so the v1.0.2 redraw workaround never attached its
    // listener for fresh SVGs; the background-image loader only set
    // a ref and never re-rendered either.
    const preview = read('src/components/PreviewArea.tsx');
    expect(preview).toContain('pool.stickers.get(svg)');
    expect(preview).toContain('bgImageRef.current = img;');
    // Both loaders must bump state so the draw effect re-runs.
    expect(preview.match(/setImgTick\(\(t\) => t \+ 1\)/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it('version pins agree on 1.0.42', () => {
    expect(pkg.version).toBe('1.0.42');
    expect(APP_VERSION).toBe('1.0.42');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.42'");
    expect(read('src/components/HelpCenter.tsx')).toContain('What’s new in v1.0.42');
    expect(read('src/components/HelpCenter.tsx')).not.toContain('Vexora-Setup-');
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.42');
  });
});
