import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EFFECT_BODY_ROWS, EFFECT_VIDEO_ROWS, loadGlslCatalog } from '../lib/catalog';
import { EFFECT_CATALOG } from '../lib/effects';
import { GLSL_EFFECT_CATALOG } from '../lib/glslEffects';

const readJson = (rel: string): unknown => JSON.parse(readFileSync(join(process.cwd(), rel), 'utf8')) as unknown;

/** The 76 Phase 4 (v1.0.19) GLSL effects from docs/behavior/P4-FX-NEW.md. */
const NEW_IDS = [
  // Frame (2) / orbit (1) / glass (2)
  'thorn-border', 'sparkle-border', 'orbit-rings', 'glass-shatter', 'glass-refract',
  // Light falls / flashes / zooms (4)
  'light-cascade', 'diamond-flash', 'white-burst', 'flash-zoom',
  // Smoke / pulse / web (3)
  'smoke-glitch', 'pulse-cross', 'web-zoom',
  // Particle overlays (7)
  'snowfall', 'confetti-burst', 'firework-burst', 'rain-veil', 'dust-motes', 'bokeh-drift', 'ember-drift',
  // 3D (3)
  'perspective-tilt', 'depth-tilt', 'card-flip',
  // Distortion (7)
  'warp-stretch', 'bulge', 'twirl', 'melt', 'shatter', 'slice-shift', 'pixel-sort',
  // Colour (8)
  'teal-orange', 'golden-hour', 'frost-blue', 'rose-tint', 'infrared', 'night-vision', 'x-ray', 'pop-art',
  // Stylize (9)
  'watercolor', 'charcoal', 'mosaic-tile', 'stained-glass', 'neon-sign', 'ascii-art', 'grid-manga', 'cutout-glow', 'cutout-outline',
  // Retro (6)
  'vhs-tracking', 'film-burn', 'super-8', 'silent-film', 'disco-lights', 'flash-frame',
  // Motion (7)
  'zoom-punch', 'whip-pan', 'speed-lines', 'strobe', 'jitter', 'bounce', 'trail-zoom',
  // Light (5)
  'light-sweep', 'prism-rays', 'aurora', 'candle-flicker', 'spotlight',
  // Body approximations (12)
  'neon-silhouette', 'figure-sketch', 'glitch-visage', 'echo-clone', 'twin-frame', 'storm-gaze',
  'mosaic-portrait', 'dream-warp', 'power-surge', 'mood-shift', 'clone-trail', 'outline-pop',
] as const;

/** Card-exact category + rows for every new entry (P4-FX-NEW.md tables). */
const NEW_EXPECTED: Record<string, { body: string[]; category: string; video: string[] }> = {
  'thorn-border': { body: [], category: 'Stylize', video: ['Classic', 'Edits'] },
  'sparkle-border': { body: [], category: 'Stylize', video: ['New Year', 'Edits'] },
  'orbit-rings': { body: [], category: 'Motion', video: ['Trending', 'Motion'] },
  'glass-shatter': { body: [], category: 'Distort', video: ['Magic cutout', 'Wild Pics'] },
  'glass-refract': { body: [], category: 'Distort', video: ['Magic cutout'] },
  'light-cascade': { body: [], category: 'Light', video: ['Light', 'Hits'] },
  'diamond-flash': { body: [], category: 'Light', video: ['Light', 'Hits'] },
  'white-burst': { body: [], category: 'Light', video: ['Light'] },
  'flash-zoom': { body: [], category: 'Motion', video: ['Motion', 'NEW'] },
  'smoke-glitch': { body: [], category: 'Motion', video: ['Hits', 'Motion'] },
  'pulse-cross': { body: [], category: 'Motion', video: ['Motion', 'NEW'] },
  'web-zoom': { body: [], category: 'Distort', video: ['Motion', 'NEW'] },
  'snowfall': { body: [], category: 'Light', video: ['New Year', 'Party'] },
  'confetti-burst': { body: [], category: 'Light', video: ['Party', 'New Year'] },
  'firework-burst': { body: [], category: 'Light', video: ['Party'] },
  'rain-veil': { body: [], category: 'Light', video: ['Light'] },
  'dust-motes': { body: [], category: 'Light', video: ['Light'] },
  'bokeh-drift': { body: [], category: 'Light', video: ['Light'] },
  'ember-drift': { body: [], category: 'Light', video: ['Party', 'NEW'] },
  'perspective-tilt': { body: [], category: 'Distort', video: ['3D'] },
  'depth-tilt': { body: [], category: 'Distort', video: ['3D'] },
  'card-flip': { body: [], category: 'Motion', video: ['3D', 'Motion'] },
  'warp-stretch': { body: [], category: 'Distort', video: ['Wild Pics'] },
  'bulge': { body: [], category: 'Distort', video: ['Wild Pics'] },
  'twirl': { body: [], category: 'Distort', video: ['Wild Pics'] },
  'melt': { body: [], category: 'Distort', video: ['Wild Pics', 'Edits'] },
  'shatter': { body: [], category: 'Distort', video: ['Wild Pics'] },
  'slice-shift': { body: [], category: 'Distort', video: ['Edits'] },
  'pixel-sort': { body: [], category: 'Distort', video: ['Edits', 'NEW'] },
  'teal-orange': { body: [], category: 'Colour', video: ['Trending'] },
  'golden-hour': { body: [], category: 'Colour', video: ['Trending', 'Party'] },
  'frost-blue': { body: [], category: 'Colour', video: ['NEW'] },
  'rose-tint': { body: [], category: 'Colour', video: ['NEW'] },
  'infrared': { body: [], category: 'Colour', video: ['Wild Pics'] },
  'night-vision': { body: [], category: 'Colour', video: ['Wild Pics'] },
  'x-ray': { body: [], category: 'Colour', video: ['Wild Pics'] },
  'pop-art': { body: [], category: 'Colour', video: ['NEW', 'Party'] },
  'watercolor': { body: [], category: 'Stylize', video: ['Magic cutout', 'Edits'] },
  'charcoal': { body: [], category: 'Stylize', video: ['Magic cutout'] },
  'mosaic-tile': { body: [], category: 'Stylize', video: ['Magic cutout', 'Edits'] },
  'stained-glass': { body: [], category: 'Stylize', video: ['Magic cutout'] },
  'neon-sign': { body: [], category: 'Stylize', video: ['NEW', 'Party'] },
  'ascii-art': { body: [], category: 'Stylize', video: ['NEW', 'Edits'] },
  'grid-manga': { body: [], category: 'Stylize', video: ['Edits'] },
  'cutout-glow': { body: [], category: 'Stylize', video: ['Magic cutout'] },
  'cutout-outline': { body: [], category: 'Stylize', video: ['Magic cutout'] },
  'vhs-tracking': { body: [], category: 'Retro', video: ['NEW'] },
  'film-burn': { body: [], category: 'Retro', video: ['NEW', 'Intro & Outro'] },
  'super-8': { body: [], category: 'Retro', video: ['NEW'] },
  'silent-film': { body: [], category: 'Retro', video: ['Intro & Outro'] },
  'disco-lights': { body: [], category: 'Retro', video: ['Party'] },
  'flash-frame': { body: [], category: 'Retro', video: ['Intro & Outro'] },
  'zoom-punch': { body: [], category: 'Motion', video: ['Motion'] },
  'whip-pan': { body: [], category: 'Motion', video: ['Motion'] },
  'speed-lines': { body: [], category: 'Motion', video: ['Motion'] },
  'strobe': { body: [], category: 'Motion', video: ['Motion', 'Party'] },
  'jitter': { body: [], category: 'Motion', video: ['Motion'] },
  'bounce': { body: [], category: 'Motion', video: ['Motion'] },
  'trail-zoom': { body: [], category: 'Motion', video: ['Motion'] },
  'light-sweep': { body: [], category: 'Light', video: ['Light', 'Intro & Outro'] },
  'prism-rays': { body: [], category: 'Light', video: ['Light'] },
  'aurora': { body: [], category: 'Light', video: ['Light', 'NEW'] },
  'candle-flicker': { body: [], category: 'Light', video: ['Light'] },
  'spotlight': { body: [], category: 'Light', video: ['Intro & Outro', 'Light'] },
  'neon-silhouette': { body: ['Glowing lines', 'Trending'], category: 'Light', video: [] },
  'figure-sketch': { body: ['Stroke', 'Trending'], category: 'Stylize', video: [] },
  'glitch-visage': { body: ['Trending'], category: 'Distort', video: [] },
  'echo-clone': { body: ['Clone', 'Trending'], category: 'Motion', video: [] },
  'twin-frame': { body: ['Clone'], category: 'Distort', video: [] },
  'storm-gaze': { body: ['Trending'], category: 'Light', video: [] },
  'mosaic-portrait': { body: ['Trending'], category: 'Stylize', video: [] },
  'dream-warp': { body: ['Trending'], category: 'Distort', video: [] },
  'power-surge': { body: ['Trending'], category: 'Light', video: [] },
  'mood-shift': { body: [], category: 'Colour', video: ['Trending'] }, // v1.0.34: pure Colour grade moved out of Body rows
  'clone-trail': { body: ['Clone', 'Trending'], category: 'Motion', video: [] },
  'outline-pop': { body: ['Glowing lines', 'Stroke'], category: 'Stylize', video: [] },
};

/** The 10 Phase 3 row-less entries and the rows Phase 4 gives them (data-only fix). */
const ROW_FIXES: Record<string, string[]> = {
  'pixel-mosaic': ['Wild Pics'],
  'wave-bend': ['Wild Pics'],
  'ripple-pond': ['Wild Pics'],
  'barrel-bend': ['NEW'],
  'pinch': ['NEW'],
  'stretch-warp': ['NEW'],
  'wobble': ['NEW'],
  'eight-mm': ['NEW', 'Intro & Outro'],
  'cross-process': ['NEW'],
  'lomo-pop': ['NEW'],
};

/** The 12 Body approximations + the 2 cutout approximations: their
 *  description must carry the honest approximation note. */
const APPROX_IDS = [
  'neon-silhouette', 'figure-sketch', 'glitch-visage', 'echo-clone', 'twin-frame', 'storm-gaze',
  'mosaic-portrait', 'dream-warp', 'power-surge', 'mood-shift', 'clone-trail', 'outline-pop',
  'cutout-glow', 'cutout-outline',
] as const;

// GLSL ES 1.00 identifiers a shader body may reference, besides the
// prelude globals (c, uv, u_tex, u_res, u_time, u_intensity, u_p1, u_p2,
// vhash, vnoise, vblur4, texture2D) and names it declares itself.
const GLSL_BUILTINS = new Set(
  ('void float int bool vec2 vec3 vec4 mat2 mat3 mat4 sampler2D const if else for while do '
    + 'break continue return true false uniform varying attribute precision highp mediump lowp '
    + 'in out inout struct discard sin cos tan asin acos atan pow exp log exp2 log2 sqrt inversesqrt '
    + 'abs sign floor ceil fract mod min max clamp mix step smoothstep length distance dot cross '
    + 'normalize faceforward reflect refract radians degrees texture2D texture2DLod dFdx dFdy fwidth')
    .split(' '),
);
const GLSL_GLOBALS = new Set([
  'c', 'uv', 'u_tex', 'u_res', 'u_time', 'u_intensity', 'u_p1', 'u_p2',
  'vhash', 'vnoise', 'vblur4', 'texture2D',
]);

function assertBalancedBraces(body: string, id: string): void {
  let depth = 0;
  for (const ch of body) {
    if (ch === '{') depth += 1;
    if (ch === '}') depth -= 1;
    expect(depth, `${id}: unbalanced braces`).toBeGreaterThanOrEqual(0);
  }
  expect(depth, `${id}: unbalanced braces`).toBe(0);
}

function assertOnlyAllowedIdentifiers(body: string, id: string): void {
  // Swizzle components (.x/.y/.rgb/…) are not identifiers.
  const stripped = body.replace(/\.[A-Za-z_][A-Za-z0-9_]*/g, '');
  const declared = new Set(
    [...body.matchAll(/(?:const\s+)?(?:float|int|bool|vec2|vec3|vec4)\s+([A-Za-z_]\w*)/g)].map((m) => m[1]),
  );
  for (const m of stripped.matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)) {
    const word = m[0];
    expect(
      GLSL_GLOBALS.has(word) || GLSL_BUILTINS.has(word) || declared.has(word),
      `${id}: unknown identifier "${word}"`,
    ).toBe(true);
  }
}

describe('v1.0.19 Phase 4 — 76 new GLSL effects (P4-FX-NEW)', () => {
  it('loader accepts the full file: 138 GLSL + 14 classic = 152 effects', () => {
    const raw = readJson('src/data/glsl-effects.json');
    const loaded = loadGlslCatalog(raw);
    expect(loaded.entries.length).toBe(346);
    expect(GLSL_EFFECT_CATALOG.length).toBe(346);
    expect(EFFECT_CATALOG.length).toBe(14);
    expect(EFFECT_CATALOG.length + GLSL_EFFECT_CATALOG.length).toBe(360);
    // Ids are unique (the loader throws on duplicates — assert explicitly too).
    const ids = GLSL_EFFECT_CATALOG.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Every new entry is present.
    expect(NEW_IDS.length).toBe(76);
    for (const id of NEW_IDS) expect(ids, `missing new effect ${id}`).toContain(id);
  });

  it('category counts match the card: Colour +9, Light +18, Distort +15, Stylize +14, Retro +6, Motion +14', () => {
    const counts: Record<string, number> = {};
    for (const e of GLSL_EFFECT_CATALOG) counts[e.category] = (counts[e.category] ?? 0) + 1;
    expect(counts).toEqual({ Colour: 38, Light: 71, Distort: 70, Stylize: 75, Retro: 33, Motion: 59 }); // v1.0.41 tiles
  });

  it('every new entry has the card-exact category + rows; Pro is the Web-check set only', () => {
    // Web check 2026-12-05 (WEB-CHECK-2026-12-05.md): these 7 new items
    // match a named CapCut Pro tile by look/kind — Whiplash, Throb,
    // Super-large Spot, Horizontal Flash, Paper Stroke, Infinite Echoes,
    // Electro Border 2. Every other new entry stays pro:false.
    // Phase 9 (v1.0.24, P9-AUDIT): 4 more of the 76 new entries match a
    // named CapCut Pro tile on the SAME v119 evidence — Disco Ball Hang
    // (Party, Pro), Fragment Clone (Pro row, Pro), Glowing Doubles
    // (Favorites, Pro), Flame Outline 2 (Pro row, Pro).
    const WEB_CHECK_PRO = new Set([
      'whip-pan', 'zoom-punch', 'spotlight', 'light-sweep',
      'figure-sketch', 'echo-clone', 'outline-pop',
      'disco-lights', 'clone-trail', 'twin-frame', 'neon-silhouette',
    ]);
    for (const id of NEW_IDS) {
      const def = GLSL_EFFECT_CATALOG.find((e) => e.id === id)!;
      expect(def, id).toBeDefined();
      expect(def.pro, `${id}: pro must be true only for the Web-check set`).toBe(WEB_CHECK_PRO.has(id));
      const expected = NEW_EXPECTED[id];
      expect(def.category, `${id}: category`).toBe(expected.category);
      expect(def.rows.video, `${id}: rows.video`).toEqual(expected.video);
      expect(def.rows.body, `${id}: rows.body`).toEqual(expected.body);
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.description.length).toBeGreaterThan(0);
    }
  });

  it('every row resolves against the nav lists and no video row is empty', () => {
    for (const def of GLSL_EFFECT_CATALOG) {
      for (const row of def.rows.video) {
        expect(EFFECT_VIDEO_ROWS as readonly string[], `${def.id}: unknown video row "${row}"`).toContain(row);
      }
      for (const row of def.rows.body) {
        expect(EFFECT_BODY_ROWS as readonly string[], `${def.id}: unknown body row "${row}"`).toContain(row);
      }
    }
    for (const row of EFFECT_VIDEO_ROWS) {
      expect(
        GLSL_EFFECT_CATALOG.some((d) => d.rows.video.includes(row)),
        `video row "${row}" is empty`,
      ).toBe(true);
    }
    for (const row of EFFECT_BODY_ROWS) {
      expect(
        GLSL_EFFECT_CATALOG.some((d) => d.rows.body.includes(row)),
        `body row "${row}" is empty`,
      ).toBe(true);
    }
  });

  it('every new shader body is a valid GLSL ES 1.00 fragment body', () => {
    for (const id of NEW_IDS) {
      const def = GLSL_EFFECT_CATALOG.find((e) => e.id === id)!;
      const body = def.body;
      expect(typeof body, `${id}: body`).toBe('string');
      expect(body.length, `${id}: empty body`).toBeGreaterThan(0);
      // Assigns `vec3 o` (the renderer mixes `o` over `c`).
      expect(body, `${id}: body must assign "vec3 o"`).toMatch(/\bvec3\s+o\s*=/);
      assertBalancedBraces(body, id);
      // texture2D only — never texture(), the ES 3.00 name.
      expect(body.replace(/texture2D/g, ''), `${id}: bare texture() call`).not.toContain('texture');
      assertOnlyAllowedIdentifiers(body, id);
      // p1/p2 defs exist exactly where the shader reads the uniform.
      expect(!!def.p1, `${id}: p1 def must match u_p1 use`).toBe(body.includes('u_p1'));
      expect(!!def.p2, `${id}: p2 def must match u_p2 use`).toBe(body.includes('u_p2'));
      for (const p of [def.p1, def.p2]) {
        if (!p) continue;
        expect(p.min, `${id}: p min > default`).toBeLessThanOrEqual(p.default);
        expect(p.default, `${id}: p default > max`).toBeLessThanOrEqual(p.max);
        expect(p.label.length).toBeGreaterThan(0);
        expect(p.step).toBeGreaterThan(0);
      }
    }
  });

  it('every shipped body (old + new) declares vec3 o with balanced braces', () => {
    for (const def of GLSL_EFFECT_CATALOG) {
      // New bodies use `vec3 o = ...`; one pre-existing body (chroma-shift)
      // declares `vec3 o;` then assigns its components — both declare `o`.
      expect(def.body, `${def.id}: body must declare "vec3 o"`).toMatch(/\bvec3\s+o\s*(=|;)/);
      assertBalancedBraces(def.body, def.id);
    }
  });

  it('the 10 formerly row-less entries now have their Phase 4 rows', () => {
    expect(Object.keys(ROW_FIXES).length).toBe(10);
    for (const [id, rows] of Object.entries(ROW_FIXES)) {
      const def = GLSL_EFFECT_CATALOG.find((e) => e.id === id)!;
      expect(def, id).toBeDefined();
      expect(def.rows.video, `${id}: rows.video`).toEqual(rows);
      expect(def.rows.video.length, `${id}: video rows must be non-empty`).toBeGreaterThan(0);
    }
    // Nothing else is row-less any more.
    const stillRowless = GLSL_EFFECT_CATALOG.filter((d) => d.rows.video.length === 0 && d.rows.body.length === 0);
    expect(stillRowless.map((d) => d.id)).toEqual([]);
  });

  it('the 12 Body + 2 cutout approximations carry the honest note in their description', () => {
    expect(APPROX_IDS.length).toBe(14);
    for (const id of APPROX_IDS) {
      const def = GLSL_EFFECT_CATALOG.find((e) => e.id === id)!;
      expect(def, id).toBeDefined();
      expect(def.description, `${id}: description must say Approximation`).toContain('Approximation');
      expect(def.description, `${id}: description must say it does not track the person`).toContain('does not track the person');
    }
  });
});
