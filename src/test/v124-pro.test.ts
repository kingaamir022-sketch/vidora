import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import glslJson from '../data/glsl-effects.json';
import templatesJson from '../data/templates.json';
import { loadGlslCatalog, loadTemplatesCatalog } from '../lib/catalog';

/**
 * v1.0.24 (Phase 9, P9-AUDIT) — exact Pro sets + Promo durations + the
 * Node 20 actions bump. CapCut evidence is the named-tile lists in
 * audit/capcut-fix/v119/WEB-CHECK-2026-12-05.md (Video 38 Pro of 197,
 * Body 9 Pro of 153) and the Promo durations in
 * audit/capcut-fix/v120/WEB-CHECK-2026-12-05.md (first 6: 10, 39, 28,
 * 39, 34, 34 s — floor 10 s). Pixel proof lives in
 * audit/capcut-fix/v124/verify.mjs (Playwright, 5 sizes).
 */

const glsl = loadGlslCatalog(glslJson);
const glslById = new Map(glsl.entries.map((e) => [e.id, e]));
const templates = loadTemplatesCatalog(templatesJson);
const tplById = new Map(templates.map((t) => [t.id, t]));

describe('GLSL Pro flags — corrected against CapCut (Phase 9)', () => {
  it('the 7 effects whose CapCut analogue is Pro are pro=true', () => {
    // star-burst ← Gold Star Bloom (New Year, Pro); disco-lights ← Disco
    // Ball Hang (Party, Pro); ripple-pond ← Ripples Clear (Distortion,
    // Pro); smear ← Horizontal Smudge (Distortion, Pro); clone-trail ←
    // Fragment Clone (Pro row, Pro); twin-frame ← Glowing Doubles
    // (Favorites, Pro); neon-silhouette ← Flame Outline 2 (Pro row, Pro).
    for (const id of ['star-burst', 'disco-lights', 'ripple-pond', 'smear', 'clone-trail', 'twin-frame', 'neon-silhouette']) {
      expect(glslById.get(id)?.pro, id).toBe(true);
    }
  });

  it('the 7 effects whose CapCut analogue is FREE are pro=false', () => {
    // sketch-pencil ← B&W Sketch (Comics, FREE); film-grain ← Noise 1/2
    // (Retro, FREE); crt-screen + vhs-tape ← Old DV/Betamax/VCR (Screen
    // row, all FREE); halftone-dots ← Dot Silkscreen (Texture, FREE);
    // comic-ink ← B&W Comic 2 (Comics, FREE); oil-canvas ← Painting
    // (Texture, FREE).
    for (const id of ['sketch-pencil', 'film-grain', 'crt-screen', 'vhs-tape', 'halftone-dots', 'comic-ink', 'oil-canvas']) {
      expect(glslById.get(id)?.pro, id).toBe(false);
    }
  });

  it('the 7 freed effects are out of the Body "Pro" row (sketch-pencil keeps its Stroke row)', () => {
    expect(glslById.get('sketch-pencil')?.rows.body).toEqual(['Stroke']);
    for (const id of ['film-grain', 'crt-screen', 'vhs-tape', 'halftone-dots', 'comic-ink', 'oil-canvas']) {
      expect(glslById.get(id)?.rows.body, id).not.toContain('Pro');
    }
  });

  it('net GLSL pro count stays 19 and the Body "Pro" row holds 5 tiles', () => {
    expect(glsl.entries.filter((e) => e.pro).length).toBe(19);
    const bodyPro = glsl.entries.filter((e) => e.rows.body.includes('Pro')).map((e) => e.id).sort();
    expect(bodyPro).toEqual(['chroma-shift', 'edge-ink', 'emboss', 'scanlines', 'tilt-shift']);
  });

  it('the kept Pro effects stay pro=true (no CapCut evidence either way)', () => {
    for (const id of ['edge-ink', 'emboss', 'tilt-shift', 'scanlines', 'chroma-shift']) {
      expect(glslById.get(id)?.pro, id).toBe(true);
    }
  });
});

describe('Promo template durations — CapCut 10 s floor (Phase 9)', () => {
  it('the 4 below-floor templates are now exactly 10 s', () => {
    for (const id of ['flash-sale', 'event-invite', 'launch-teaser', 'coupon-promo']) {
      expect(tplById.get(id)?.duration, id).toBe(10);
    }
  });

  it('flash-sale items are scaled ×1.25 (half-up rounding)', () => {
    const items = tplById.get('flash-sale')!.items as Array<{ start: number; duration: number }>;
    expect(items.map((i) => [i.start, i.duration])).toEqual([[0, 10], [0.5, 9], [1, 8.13], [4.38, 5]]);
  });

  it('event-invite items are scaled ×1.25 (half-up rounding)', () => {
    const items = tplById.get('event-invite')!.items as Array<{ start: number; duration: number }>;
    expect(items.map((i) => [i.start, i.duration])).toEqual([[0, 10], [0.63, 8.75], [3.75, 5.63]]);
  });

  it('launch-teaser items and its product slot are scaled ×1.25', () => {
    const t = tplById.get('launch-teaser')!;
    const items = t.items as Array<{ start: number; duration: number }>;
    expect(items.map((i) => [i.start, i.duration])).toEqual([[0.38, 3.75], [5, 4.38]]);
    expect(t.slots).toEqual([{ duration: 10, id: 'product', label: 'Product clip', start: 0 }]);
  });

  it('coupon-promo items are scaled ×(10/6)', () => {
    const items = tplById.get('coupon-promo')!.items as Array<{ start: number; duration: number }>;
    expect(items.map((i) => [i.start, i.duration])).toEqual([[0, 10], [0.83, 8.33]]);
  });

  it('every Promo template is ≥ 10 s and every item/slot ends within its template', () => {
    for (const t of templates) {
      if (t.category !== 'Promo') continue;
      expect(t.duration).toBeGreaterThanOrEqual(10);
      for (const i of t.items as Array<{ start: number; duration: number }>) {
        expect(i.start + i.duration).toBeLessThanOrEqual(t.duration + 1e-9);
      }
      for (const s of (t.slots ?? []) as Array<{ start: number; duration: number }>) {
        expect(s.start + s.duration).toBeLessThanOrEqual(t.duration + 1e-9);
      }
    }
  });
});

describe('GitHub Actions — Node 20 deprecation bump to v5 (Phase 9)', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');

  it('the EXE workflow uses v5 actions and the 1.0.26 artifact name', () => {
    const yml = read('.github/workflows/build-exe.yml');
    expect(yml).toContain('actions/checkout@v5');
    expect(yml).toContain('actions/setup-node@v5');
    expect(yml).toContain('actions/upload-artifact@v5');
    expect(yml).toContain('name: Vidora-Setup-1.0.26');
    expect(yml).not.toMatch(/actions\/(checkout|setup-node|upload-artifact)@v4/);
  });

  it('CI and Pages workflows use v5 checkout/setup-node', () => {
    for (const rel of ['.github/workflows/ci.yml', '.github/workflows/pages.yml']) {
      const yml = read(rel);
      expect(yml, rel).toContain('actions/checkout@v5');
      expect(yml, rel).toContain('actions/setup-node@v5');
      expect(yml, rel).not.toMatch(/actions\/(checkout|setup-node)@v4/);
    }
  });
});
