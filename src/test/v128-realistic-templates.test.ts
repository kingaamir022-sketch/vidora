/**
 * v1.0.28 — realistic template videos (user order 2026-12-10:
 * "realistic videos lagin us hisab sy bnao"). The v1.0.27 cartoon
 * scenes with illustrated faces were rejected; CapCut template
 * cards (#05/#06/#29) show real camera footage.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../lib/updater';
import pkg from '../../package.json';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('v1.0.28 realistic template videos', () => {
  it('realScene keeps the original 7 photorealistic-style environment kinds (v1.0.30 adds 18 more)', () => {
    const src = read('lib/realScene.ts');
    for (const kind of ['valley', 'cityNight', 'ocean', 'mist', 'neon', 'desert', 'forest']) {
      expect(src).toContain(`'${kind}'`);
    }
    // Camera/footage cues, not illustration cues.
    for (const cue of ['softDisc', 'fogBand', 'bokehField', 'grain', 'parallax', 'handheld sway', 'lens-flare', 'wetStreet', 'ridgePoints']) {
      expect(src).toContain(cue);
    }
  });

  it('no cartoon faces in the scene; sticker/shape marks only as the featured item', () => {
    const thumb = read('components/TemplateThumb.tsx');
    // The scene still comes from drawRealSceneFrame — via
    // realSceneCanvas, baked once per shot (v1.0.30 perf fix: the
    // per-frame path must NOT re-render the scene, see below).
    expect(thumb).toContain('realSceneCanvas');
    expect(thumb).toContain('bakeShots');
    expect(thumb).not.toContain('drawRealSceneFrame');
    expect(thumb).toContain('data-realistic-preview="true"');
    // v1.0.30: a sticker / shape / avatar is drawn ONLY when it is
    // the template's featured item (def.feature) — never as the
    // scene itself, and never a cartoon face.
    expect(thumb).toContain('def.feature');
    expect(thumb).not.toContain('tileSceneCanvas');
    expect(thumb).not.toContain('function portrait');
    const tile = read('lib/tileScene.ts');
    expect(tile).toContain('realSceneCanvas');
    expect(tile).not.toContain('function portrait');
    expect(read('lib/realScene.ts')).not.toContain('faceRx');
  });

  it('preview keeps on-screen-only animation, reduced motion, owner credit', () => {
    const thumb = read('components/TemplateThumb.tsx');
    expect(thumb).toContain('IntersectionObserver');
    expect(thumb).toContain('prefers-reduced-motion');
    expect(thumb).toContain('ownerName');
    expect(thumb).toContain('BUG-CF-033');
    expect(thumb).not.toMatch(/className=\{`relative overflow-hidden/);
  });

  it('version pins agree on 1.0.35', () => {
    expect(pkg.version).toBe('1.0.35');
    expect(APP_VERSION).toBe('1.0.35');
    expect(read('components/HelpCenter.tsx')).toContain('What’s new in v1.0.35');
    expect(read('components/HelpCenter.tsx')).toContain('Vexora-Setup-1.0.35.exe');
  });
});
