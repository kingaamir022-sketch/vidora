#!/usr/bin/env node
/**
 * ONE-TIME migration (Phase 3, v1.0.18) — moves the 11 hard-coded
 * catalogs from TypeScript into JSON data files under `src/data/`.
 *
 * Run once: `npx vite-node scripts/migrate-catalogs-to-json.mts`
 * (vite-node is needed because this imports the TS catalog modules;
 * a plain .mjs cannot). After the migration lands, the JSON files are
 * the source of truth and this script is kept only as documentation
 * of how they were derived — it will NOT re-run against the
 * post-migration lib modules (they no longer export BASE_DESIGNS /
 * NAMES / PALETTES, and the catalogs load from JSON instead).
 *
 * What it does:
 *  1. Imports the current (pre-move) TS catalogs.
 *  2. Computes each entry's `rows` by running the CURRENT panel
 *     filters once (the exact regexes / slices / switches from
 *     EffectsPanel, TransitionsPanel, StickersPanel, FiltersPanel,
 *     TemplatesPanel — copied verbatim, cited below), then emits the
 *     row lists into the JSON. A wrong regex match must not be baked
 *     into the data silently: the snapshot report lists every row's
 *     members and every entry with an empty row list for hand-review.
 *  3. Expands sticker SVG templates (calls each base `draw` with
 *     '{c1}' / '{c2}' / '{c3}' placeholders) and converts LUT
 *     transforms to declarative `{ kind, scale, offset }` objects
 *     (hand-written table below — each one is VERIFIED against the
 *     original generated LUT data in step 5; the script fails loudly
 *     on any mismatch, never a silent approximation).
 *  4. Writes `src/data/*.json` (11 files).
 *  5. Verifies: loads the emitted JSON back through `src/lib/catalog.ts`
 *     and deep-compares it against the pre-move catalogs (ids, names,
 *     params, CSS outputs at sample inputs, all 232 sticker SVGs,
 *     all 39 LUT data arrays, template references). Any mismatch
 *     aborts with a non-zero exit BEFORE the lib modules are rewritten.
 *  6. Writes `audit/capcut-fix/v118/pre-move-snapshot.json` — the
 *     pre-move catalogs (ids, names, counts) + every row's member
 *     list + the verification result. The Playwright verify compares
 *     the shipped panels against this snapshot.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EFFECT_CATALOG, TOOL_EFFECT_DEFS } from '../src/lib/effects';
import { GLSL_EFFECT_CATALOG } from '../src/lib/glslEffects';
import { TRANSITION_TYPES } from '../src/lib/transitions';
import { BASE_DESIGNS, GIPHY_GIFS, SHAPE_DEFS, STICKER_CATALOG, STICKER_PALETTES } from '../src/lib/stickers';
import { FEATURED_TEMPLATE_IDS, TEMPLATE_CATALOG } from '../src/lib/templates';
import { BACKGROUND_CATALOG } from '../src/lib/backgrounds';
import { BUILTIN_LUTS, FEATURED_LUT_IDS, LANDSCAPE_LUT_IDS, LIFE_SUBCATEGORIES, PORTRAIT_LUT_IDS, generateLut } from '../src/lib/lut';
import { FONT_CATALOG } from '../src/lib/fonts';
import { TEXT_STYLE_PRESETS } from '../src/lib/text';
import { AVATAR_TILES, NAMES as AVATAR_NAMES, PALETTES as AVATAR_PALETTES } from '../src/lib/avatars';
import {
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
  type LutTransformJson,
} from '../src/lib/catalog';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'src', 'data');
const SNAPSHOT_PATH = path.join(ROOT, 'audit', 'capcut-fix', 'v118', 'pre-move-snapshot.json');

const failures: string[] = [];
const notes: string[] = [];
function fail(msg: string): void {
  failures.push(msg);
  console.error(`  FAIL ${msg}`);
}
function note(msg: string): void {
  notes.push(msg);
  console.log(`  note ${msg}`);
}
function writeJson(name: string, value: unknown): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, name), `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  console.log(`  wrote src/data/${name}`);
}

/* ================= row computation (current panel logic) =================
 * Each block below replicates one panel's filter, copied from the
 * panel source at migration time (v1.0.17). Do not "improve" these —
 * the migration must preserve exactly what the panels show today. */

// EffectsPanel.tsx — keywordFilter + the `results` switch.
function keywordFilterGlsl(re: RegExp, fallbackCategory: string) {
  const found = GLSL_EFFECT_CATALOG.filter((d) => re.test(`${d.name} ${d.description}`));
  return found.length > 0 ? found : GLSL_EFFECT_CATALOG.filter((d) => d.category === fallbackCategory);
}
const videoRows = new Map<string, Set<string>>();
const bodyRows = new Map<string, Set<string>>();
const addVideoRow = (id: string, row: string) => {
  if (!videoRows.has(id)) videoRows.set(id, new Set());
  videoRows.get(id)!.add(row);
};
const addBodyRow = (id: string, row: string) => {
  if (!bodyRows.has(id)) bodyRows.set(id, new Set());
  bodyRows.get(id)!.add(row);
};
// Video: Trending = first 12, NEW = last 12 (EffectsPanel default / NEW).
GLSL_EFFECT_CATALOG.slice(0, 12).forEach((d) => addVideoRow(d.id, 'Trending'));
GLSL_EFFECT_CATALOG.slice(-12).forEach((d) => addVideoRow(d.id, 'NEW'));
// Video: Hits = Light, Motion = Motion, Light = Light (category filters).
for (const d of GLSL_EFFECT_CATALOG) {
  if (d.category === 'Light') { addVideoRow(d.id, 'Hits'); addVideoRow(d.id, 'Light'); }
  if (d.category === 'Motion') addVideoRow(d.id, 'Motion');
}
// Video: keyword rows (with the panel's whole-catalog fallback).
const VIDEO_KEYWORD_ROWS: [string, RegExp, string][] = [
  ['New Year', /sparkle|star|burst|firework|celebrat|glow/i, 'Light'],
  ['Magic cutout', /key|mask|cutout|alpha/i, 'Stylize'],
  ['Intro & Outro', /zoom|spin|drift|pulse|fade|flash/i, 'Motion'],
  ['Wild Pics', /kaleido|swirl|fisheye|mirror|wild/i, 'Distort'],
  ['Party', /party|neon|glow|disco|sparkle|confetti/i, 'Light'],
  ['3D', /tilt|depth|perspect|cube|3d/i, 'Distort'],
  ['Edits', /edge|sketch|comic|mask|cut|emboss/i, 'Stylize'],
];
for (const [row, re, fallback] of VIDEO_KEYWORD_ROWS) {
  for (const d of keywordFilterGlsl(re, fallback)) addVideoRow(d.id, row);
}
// Body: Trending = first 12, Pro = Stylize, keyword rows with fallback.
GLSL_EFFECT_CATALOG.slice(0, 12).forEach((d) => addBodyRow(d.id, 'Trending'));
for (const d of GLSL_EFFECT_CATALOG) if (d.category === 'Stylize') addBodyRow(d.id, 'Pro');
const BODY_KEYWORD_ROWS: [string, RegExp, string][] = [
  ['Clone', /mirror|clone|duplic/i, 'Distort'],
  ['Glowing lines', /glow|neon|line/i, 'Light'],
  ['Stroke', /edge|outline|stroke/i, 'Stylize'],
];
for (const [row, re, fallback] of BODY_KEYWORD_ROWS) {
  for (const d of keywordFilterGlsl(re, fallback)) addBodyRow(d.id, row);
}

// TransitionsPanel.tsx — transitionNavFilter + Trending = first 12.
const TRANSITION_HOME: Record<string, string> = { Fade: 'Classic', Slide: 'Hits', Wipe: 'Overlay', Shape: 'B.Duck', Pixel: 'Light', Camera: 'NEW' };

// StickersPanel.tsx — stickerNavFilter (per base category).
const STICKER_ROW_MAP: Record<string, string[]> = {
  Faces: ['Trending', 'Vision Board', 'Classic', 'Plog'],
  Badges: ['Trending', 'Black Friday', 'Stylish', 'Pumpkin Spice'],
  Celebration: ['Black Friday', 'Christmas', 'NEW', 'Food', 'Pumpkin Spice'],
  Nature: ['Christmas', 'NEW', 'Plog', 'Food'],
  Symbols: ['Vision Board', 'Classic', 'Cyber'],
  Arrows: ['Cyber'],
  Speech: ['Stylish'],
  Shapes: ['Shapes'],
};

// TemplatesPanel.tsx — templateNavFilter. 'For you' is the panel's
// show-all default (default case returns () => true), so it is NOT a
// data row. Outro / Promo have no home row (no nav case matches them)
// — those templates keep rows: [] and stay reachable via 'For you'.
const TEMPLATE_HOME: Record<string, string> = {
  Intro: 'Velocity', Social: 'Selfie', Vlog: 'Daily life', AI: 'AI', Lyrics: 'Lyrics', Meme: 'Meme',
  School: 'School life', Travel: 'Travel', Anniversary: 'Anniversary', Fashion: 'Fashion', Sports: 'Sports', Motivation: 'Motivation',
};

// FiltersPanel.tsx — filterNavFilter + FEATURED_LUT_IDS + id sets.
const LIFE_SET = new Set<string>(LIFE_SUBCATEGORIES);
/** The 4 mono looks (CapCut's Mono row, added v1.0.18 — see P3-CATS). */
const MONO_LUT_IDS = new Set(['vidora-mono', 'graphite', 'silver-mono', 'charcoal']);
function lutRows(lut: { category: string; id: string }): string[] {
  const rows: string[] = [];
  if ((FEATURED_LUT_IDS as readonly string[]).includes(lut.id)) rows.push('Featured');
  if (lut.category === 'Christmas' || lut.category === 'NEW' || lut.category === 'Hits') rows.push(lut.category);
  if (LIFE_SET.has(lut.category)) rows.push('Life', lut.category);
  if (lut.category === 'Landscape' || LANDSCAPE_LUT_IDS.has(lut.id)) rows.push('Landscape');
  if (lut.category === 'Portrait' || PORTRAIT_LUT_IDS.has(lut.id)) rows.push('Portrait');
  if (MONO_LUT_IDS.has(lut.id)) rows.push('Mono');
  return rows;
}

/* ================= LUT transform table (hand-written from lut.ts) =======
 * Each entry's declarative transform, transcribed from the inline
 * `make()` transform fn in src/lib/lut.ts. Verified in step 5: the
 * generated 8x8x8 data must match the original `lut.data` exactly
 * (max abs diff < 1e-9) or the script aborts. Kinds: affine (most),
 * lum (pure luminance — Vidora Mono), lum-affine (luminance then a
 * per-channel affine — Sepia Soft, Graphite, Silver Mono, Charcoal).
 * No transform needs the 'contrast' kind the research card listed. */
const LUT_TRANSFORMS: Record<string, LutTransformJson> = {
  'vidora-warm': { kind: 'affine', offset: [0.04, 0, 0], scale: [1.08, 1, 0.92] },
  'vidora-cool-teal': { kind: 'affine', offset: [0, 0, 0.03], scale: [0.94, 1.02, 1.1] },
  'vidora-mono': { kind: 'lum' },
  'golden-hour': { kind: 'affine', offset: [0.05, 0, 0], scale: [1.12, 1.02, 0.85] },
  'amber-glow': { kind: 'affine', offset: [0.06, 0.02, 0], scale: [1.1, 1.05, 0.8] },
  'sunset-blush': { kind: 'affine', offset: [0.03, 0, 0.02], scale: [1.08, 0.97, 1.05] },
  'desert-sand': { kind: 'affine', offset: [0.05, 0.03, 0], scale: [1.06, 1.02, 0.82] },
  'honey-light': { kind: 'affine', offset: [0.04, 0.02, 0], scale: [1.09, 1.04, 0.88] },
  'frost-blue': { kind: 'affine', offset: [0, 0, 0.03], scale: [0.88, 1, 1.12] },
  'deep-ocean': { kind: 'affine', offset: [0, 0, 0.02], scale: [0.82, 1.06, 1.15] },
  'arctic-mist': { kind: 'affine', offset: [0.04, 0.03, 0.04], scale: [0.96, 1.02, 1.08] },
  moonlit: { kind: 'affine', offset: [0, 0, 0.02], scale: [0.9, 1.04, 1.14] },
  glacier: { kind: 'affine', offset: [0, 0.01, 0.02], scale: [0.92, 1.05, 1.1] },
  'retro-70s': { kind: 'affine', offset: [0.03, 0, 0], scale: [1.1, 0.95, 0.85] },
  'vintage-fade': { kind: 'affine', offset: [0.05, 0.04, 0.05], scale: [0.95, 0.95, 0.92] },
  'grainy-film': { kind: 'affine', offset: [0.02, 0.01, 0], scale: [1.04, 1.03, 0.96] },
  'cinema-scope': { kind: 'affine', offset: [0, 0, 0], scale: [1.05, 1.02, 0.94] },
  'old-reel': { kind: 'affine', offset: [0.06, 0.04, 0.02], scale: [1.02, 0.98, 0.88] },
  'sepia-soft': { kind: 'lum-affine', offset: [0.05, 0.02, 0], scale: [1.1, 0.95, 0.8] },
  graphite: { kind: 'lum-affine', offset: [-0.1, -0.1, -0.1], scale: [1.2, 1.2, 1.2] },
  'silver-mono': { kind: 'lum-affine', offset: [0.05, 0.0495, 0.049], scale: [1.05, 1.0395, 1.029] },
  charcoal: { kind: 'lum-affine', offset: [-0.03, -0.03, -0.0315], scale: [0.9, 0.9, 0.945] },
  'neon-pop': { kind: 'affine', offset: [0, 0, 0], scale: [1.25, 1.2, 1.25] },
  'candy-bright': { kind: 'affine', offset: [0.03, 0.03, 0.03], scale: [1.15, 1.12, 1.15] },
  'electric-day': { kind: 'affine', offset: [0, 0, 0], scale: [1.2, 1.15, 1.1] },
  tropical: { kind: 'affine', offset: [0.02, 0, 0.02], scale: [1.1, 1.18, 1.12] },
  'vivid-bloom': { kind: 'affine', offset: [0.01, 0.01, 0.01], scale: [1.18, 1.16, 1.18] },
  'soft-pastel': { kind: 'affine', offset: [0.08, 0.08, 0.08], scale: [0.9, 0.9, 0.92] },
  'morning-haze': { kind: 'affine', offset: [0.06, 0.05, 0.05], scale: [0.96, 0.98, 1] },
  'cotton-cloud': { kind: 'affine', offset: [0.06, 0.06, 0.06], scale: [0.93, 0.93, 0.94] },
  'blush-mist': { kind: 'affine', offset: [0.05, 0.04, 0.03], scale: [0.97, 0.95, 0.98] },
  'airy-light': { kind: 'affine', offset: [0.07, 0.06, 0.06], scale: [0.95, 0.96, 0.97] },
  'christmas-glow': { kind: 'affine', offset: [0.04, 0, 0], scale: [1.12, 0.98, 0.95] },
  'winter-pine': { kind: 'affine', offset: [0, 0.01, 0], scale: [0.9, 1.08, 0.98] },
  'candy-cane': { kind: 'affine', offset: [0.03, 0, 0.02], scale: [1.15, 0.95, 1.02] },
  'frosted-lights': { kind: 'affine', offset: [0.04, 0.03, 0.04], scale: [0.98, 1, 1.12] },
  'flash-white': { kind: 'affine', offset: [0.06, 0.06, 0.06], scale: [1.05, 1.05, 1.05] },
  'highland-mist': { kind: 'affine', offset: [0.03, 0.02, 0.03], scale: [0.94, 1.03, 1.06] },
  'portrait-glow': { kind: 'affine', offset: [0.03, 0.02, 0], scale: [1.07, 1.02, 0.96] },
};

/* ================= emit the 11 JSON files ================= */

console.log('migrating catalogs to src/data/ …');

// 1. effects.json — 14 classic (engine = own id for CSS effects;
//    pixel effects carry `pixel` instead). Video rows: Classic only.
const effectsJson = EFFECT_CATALOG.map((d) => ({
  description: d.description,
  ...(d.css ? { engine: d.id } : {}),
  id: d.id,
  name: d.name,
  params: d.params,
  ...(d.pixel ? { pixel: d.pixel } : {}),
  pro: false,
  rows: { video: ['Classic'] },
}));
writeJson('effects.json', effectsJson);

// 2. filter-tools.json — 7 tools; 4K is Pro (Web check §3 names it).
const toolsJson = TOOL_EFFECT_DEFS.map((d) => ({
  description: d.description,
  engine: d.id,
  id: d.id,
  name: d.name,
  params: d.params,
  pro: d.id === 'tool-4k',
  rows: ['Tools'],
}));
writeJson('filter-tools.json', toolsJson);

// 3. glsl-effects.json — 62; rows from the panel filters above.
//    Pro = the Body "Pro" row (category Stylize) — P3-PRO §3.
const glslJson = {
  entries: GLSL_EFFECT_CATALOG.map((d) => ({
    body: d.body,
    category: d.category,
    description: d.description,
    id: d.id,
    name: d.name,
    ...(d.p1 ? { p1: d.p1 } : {}),
    ...(d.p2 ? { p2: d.p2 } : {}),
    pro: d.category === 'Stylize',
    rows: { body: [...(bodyRows.get(d.id) ?? [])], video: [...(videoRows.get(d.id) ?? [])] },
  })),
  proRows: ['Pro'],
};
writeJson('glsl-effects.json', glslJson);

// 4. transitions.json — 32; home row by category + Trending (first 12).
//    pattern: fade/dissolve share 'fade'; dip-* keep their own pattern
//    (the draw case branches on it); everything else = its own id.
const transitionsJson = TRANSITION_TYPES.map((t, i) => ({
  category: t.category,
  description: t.description,
  id: t.id,
  name: t.name,
  pattern: t.id === 'fade' || t.id === 'dissolve' ? 'fade' : t.id,
  pro: false,
  rows: [...(i < 12 ? ['Trending'] : []), TRANSITION_HOME[t.category]],
}));
writeJson('transitions.json', transitionsJson);

// 5. stickers.json — 29 bases (svgTemplate with {c1}/{c2}/{c3}),
//    8 palettes, 12 GIPHY GIFs, 10 shapes, Pro nav rows.
const wrapSvg = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${inner}</svg>`;
const stickersJson = {
  bases: BASE_DESIGNS.map((b) => {
    const rows = STICKER_ROW_MAP[b.category] ?? [];
    return {
      category: b.category,
      giphySticker: b.category === 'Faces' || b.category === 'Shapes',
      id: b.id,
      name: b.name,
      pro: rows.includes('Vision Board') || rows.includes('Pumpkin Spice'),
      rows,
      svgTemplate: wrapSvg(b.draw('{c1}', '{c2}', '{c3}')),
    };
  }),
  gifs: GIPHY_GIFS.map((g) => ({ id: g.id, name: g.name, src: g.src })),
  palettes: STICKER_PALETTES.map((p) => ({ colors: p.colors, id: p.id, name: p.name })),
  proRows: ['Vision Board', 'Pumpkin Spice'],
  shapes: SHAPE_DEFS.map((s) => ({ description: s.description, id: s.id, name: s.name })),
};
writeJson('stickers.json', stickersJson);

// 6. templates.json — 46; rows from the editor nav map + 'Pro' when
//    featured. Pro = featured (the Home Pro chip = FEATURED_TEMPLATE_IDS).
const templatesJson = TEMPLATE_CATALOG.map((t) => {
  const featured = FEATURED_TEMPLATE_IDS.has(t.id);
  const rows = [...(TEMPLATE_HOME[t.category] ? [TEMPLATE_HOME[t.category]] : []), ...(featured ? ['Pro'] : [])];
  return {
    category: t.category,
    description: t.description,
    duration: t.duration,
    featured,
    id: t.id,
    items: t.items,
    name: t.name,
    pro: featured,
    ratio: t.ratio,
    rows,
    slots: t.slots,
  };
});
writeJson('templates.json', templatesJson);

// 7. backgrounds.json — 30; final SVG strings, verbatim.
writeJson(
  'backgrounds.json',
  BACKGROUND_CATALOG.map((b) => ({ category: b.category, description: b.description, id: b.id, name: b.name, svg: b.svg })),
);

// 8. luts.json — 39; declarative transforms + rows + flags.
const lutsJson = {
  entries: BUILTIN_LUTS.map((l) => {
    const transform = LUT_TRANSFORMS[l.id];
    if (!transform) fail(`no LUT transform transcribed for "${l.id}"`);
    return {
      category: l.category,
      featured: (FEATURED_LUT_IDS as readonly string[]).includes(l.id),
      id: l.id,
      landscape: LANDSCAPE_LUT_IDS.has(l.id),
      mono: MONO_LUT_IDS.has(l.id),
      name: l.name,
      portrait: PORTRAIT_LUT_IDS.has(l.id),
      pro: l.pro === true,
      rows: lutRows(l),
      transform,
    };
  }),
  featuredOrder: [...FEATURED_LUT_IDS],
  lifeSubcategories: [...LIFE_SUBCATEGORIES],
  proRows: ['Christmas'],
};
writeJson('luts.json', lutsJson);

// 9. fonts.json — 40; computed FontDef values, verbatim.
writeJson(
  'fonts.json',
  FONT_CATALOG.map((f) => ({
    category: f.category, family: f.family, fallback: f.fallback, file: f.file,
    id: f.id, license: f.license, source: f.source, stack: f.stack,
  })),
);

// 10. text-presets.json — 50 (14 + 36 Phase 5); computed styles verbatim.
writeJson(
  'text-presets.json',
  TEXT_STYLE_PRESETS.map((p) => ({ category: p.category, description: p.description, id: p.id, name: p.name, style: p.style })),
);

// 11. avatars.json — 24; name + gradient pair (SVG stays in code).
writeJson(
  'avatars.json',
  AVATAR_TILES.map((t, i) => ({ colors: AVATAR_PALETTES[i], id: t.id, name: AVATAR_NAMES[i] })),
);

console.log('emission done. verifying against the pre-move catalogs …');

/* ================= verification (JSON-loaded vs pre-move) =============== */

const readJson = (name: string): unknown => JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8')) as unknown;
const eq = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const rowCounts = (rowsList: string[][]): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const rows of rowsList) for (const r of rows) counts[r] = (counts[r] ?? 0) + 1;
  return counts;
};

// --- effects + tools: ids/names/params survive; engine key is the old id;
//     the registry function (copied from the old defs) reproduces the
//     old CSS output at sample inputs. (The NEW registry's verbatim
//     transcription is covered by the suite: effects.test.ts +
//     v103-tools.test.ts assert exact CSS strings through the new path.)
const registry: Record<string, (p: Record<string, number>, i: number) => string> = {};
for (const d of [...EFFECT_CATALOG, ...TOOL_EFFECT_DEFS]) if (d.css) registry[d.id] = d.css;
const loadedEffects = loadEffectsCatalog(readJson('effects.json'), registry);
const loadedTools = loadEffectsCatalog(readJson('filter-tools.json'), registry, 'flat', ['Tools']);
for (const [oldList, loadedList, label] of [
  [EFFECT_CATALOG, loadedEffects, 'effects'],
  [TOOL_EFFECT_DEFS, loadedTools, 'filter-tools'],
] as const) {
  if (oldList.length !== loadedList.length) fail(`${label}: count changed ${oldList.length} → ${loadedList.length}`);
  for (let i = 0; i < oldList.length; i++) {
    const old = oldList[i];
    const loaded = loadedList[i];
    if (old.id !== loaded.id || old.name !== loaded.name || old.description !== loaded.description) {
      fail(`${label} "${old.id}": id/name/description changed`);
    }
    if (!eq(old.params, loaded.params)) fail(`${label} "${old.id}": params changed`);
    if (old.pixel !== loaded.pixel) fail(`${label} "${old.id}": pixel changed ${String(old.pixel)} → ${String(loaded.pixel)}`);
    if (old.css && loaded.engine !== old.id) fail(`${label} "${old.id}": engine "${String(loaded.engine)}" is not the old id`);
    if (old.css && loaded.engine) {
      const fn = registry[loaded.engine];
      const defaults: Record<string, number> = {};
      const maxed: Record<string, number> = {};
      for (const [k, v] of Object.entries(old.params)) { defaults[k] = v.default; maxed[k] = v.max; }
      for (const [params, inten] of [[defaults, 0], [defaults, 0.5], [defaults, 1], [maxed, 1]] as const) {
        if (fn(params, inten) !== old.css(params, inten)) fail(`${label} "${old.id}": CSS output changed at intensity ${inten}`);
      }
    }
  }
}

// --- GLSL: every field survives verbatim.
const loadedGlsl = loadGlslCatalog(readJson('glsl-effects.json'));
if (loadedGlsl.entries.length !== GLSL_EFFECT_CATALOG.length) fail(`glsl: count changed ${GLSL_EFFECT_CATALOG.length} → ${loadedGlsl.entries.length}`);
for (let i = 0; i < GLSL_EFFECT_CATALOG.length; i++) {
  const old = GLSL_EFFECT_CATALOG[i];
  const loaded = loadedGlsl.entries[i];
  if (!loaded || old.id !== loaded.id || old.name !== loaded.name || old.description !== loaded.description || old.category !== loaded.category || old.body !== loaded.body || !eq(old.p1 ?? null, loaded.p1 ?? null) || !eq(old.p2 ?? null, loaded.p2 ?? null)) {
    fail(`glsl "${old.id}": fields changed`);
  }
  if (loaded && (old.category === 'Stylize') !== loaded.pro) fail(`glsl "${old.id}": pro flag wrong (Stylize ⟺ pro)`);
}
if (!eq(loadedGlsl.proRows, ['Pro'])) fail('glsl: proRows is not ["Pro"]');

// --- transitions: fields survive; pattern mapping is the intended one.
const loadedTransitions = loadTransitionsCatalog(readJson('transitions.json'));
for (let i = 0; i < TRANSITION_TYPES.length; i++) {
  const old = TRANSITION_TYPES[i];
  const loaded = loadedTransitions[i];
  if (!loaded || old.id !== loaded.id || old.name !== loaded.name || old.description !== loaded.description || old.category !== loaded.category) {
    fail(`transitions "${old.id}": fields changed`);
  }
  const wantPattern = old.id === 'fade' || old.id === 'dissolve' ? 'fade' : old.id;
  if (loaded && loaded.pattern !== wantPattern) fail(`transitions "${old.id}": pattern "${loaded.pattern}" (want "${wantPattern}")`);
  const wantHome = TRANSITION_HOME[old.category];
  if (loaded && !loaded.rows.includes(wantHome)) fail(`transitions "${old.id}": missing home row "${wantHome}"`);
  if (loaded && loaded.rows.includes('Trending') !== i < 12) fail(`transitions "${old.id}": Trending membership wrong (want ${i < 12})`);
}

// --- stickers: all 232 expanded SVGs must be byte-identical.
const loadedStickers = loadStickersCatalog(readJson('stickers.json'));
const expandedFromJson: { category: string; id: string; name: string; svg: string }[] = [];
for (const base of loadedStickers.bases) {
  for (const palette of loadedStickers.palettes) {
    expandedFromJson.push({
      category: base.category,
      id: `${base.id}-${palette.id}`,
      name: `${base.name} · ${palette.name}`,
      svg: resolveStickerSvg(base.svgTemplate, palette.colors),
    });
  }
}
if (expandedFromJson.length !== STICKER_CATALOG.length) fail(`stickers: expanded count ${expandedFromJson.length} ≠ ${STICKER_CATALOG.length}`);
for (let i = 0; i < STICKER_CATALOG.length; i++) {
  const old = STICKER_CATALOG[i];
  const loaded = expandedFromJson[i];
  if (!loaded || old.id !== loaded.id || old.name !== loaded.name || old.category !== loaded.category || old.svg !== loaded.svg) {
    fail(`stickers "${old.id}": expanded entry changed`);
    break;
  }
}
if (!eq(loadedStickers.palettes, STICKER_PALETTES.map((p) => ({ colors: p.colors, id: p.id, name: p.name })))) fail('stickers: palettes changed');
if (!eq(loadedStickers.gifs, GIPHY_GIFS)) fail('stickers: gifs changed');
if (!eq(loadedStickers.shapes, SHAPE_DEFS)) fail('stickers: shapes changed');
if (!eq(loadedStickers.proRows, ['Vision Board', 'Pumpkin Spice'])) fail('stickers: proRows wrong');

// --- templates: fields survive; every reference resolves.
const loadedTemplates = loadTemplatesCatalog(readJson('templates.json'));
const presetIds = new Set(TEXT_STYLE_PRESETS.map((p) => p.id));
const backgroundIds = new Set(BACKGROUND_CATALOG.map((b) => b.id));
const stickerBaseIds = new Set(BASE_DESIGNS.map((b) => b.id));
for (let i = 0; i < TEMPLATE_CATALOG.length; i++) {
  const old = TEMPLATE_CATALOG[i];
  const loaded = loadedTemplates[i];
  if (!loaded || old.id !== loaded.id || old.name !== loaded.name || old.description !== loaded.description || old.category !== loaded.category || old.duration !== loaded.duration || old.ratio !== loaded.ratio || !eq(old.items, loaded.items) || !eq(old.slots, loaded.slots)) {
    fail(`templates "${old.id}": fields changed`);
  }
  if (loaded && (FEATURED_TEMPLATE_IDS.has(old.id) !== loaded.featured)) fail(`templates "${old.id}": featured flag wrong`);
  if (loaded && (FEATURED_TEMPLATE_IDS.has(old.id) !== loaded.pro)) fail(`templates "${old.id}": pro flag wrong (featured ⟺ pro)`);
}
for (const t of TEMPLATE_CATALOG) {
  for (const item of t.items) {
    if (item.kind === 'text' && item.presetId && !presetIds.has(item.presetId)) fail(`templates "${t.id}": dangling presetId "${item.presetId}"`);
    if (item.kind === 'sticker' && item.stickerId && !stickerBaseIds.has(item.stickerId) && !STICKER_CATALOG.some((s) => s.id === item.stickerId)) {
      fail(`templates "${t.id}": dangling stickerId "${item.stickerId}"`);
    }
    if (item.kind === 'background' && item.backgroundId && !backgroundIds.has(item.backgroundId)) {
      fail(`templates "${t.id}": dangling backgroundId "${item.backgroundId}"`);
    }
  }
}

// --- backgrounds / fonts / text presets: verbatim.
const loadedBackgrounds = loadBackgroundsCatalog(readJson('backgrounds.json'));
for (let i = 0; i < BACKGROUND_CATALOG.length; i++) {
  const old = BACKGROUND_CATALOG[i];
  const loaded = loadedBackgrounds[i];
  if (!loaded || old.id !== loaded.id || old.name !== loaded.name || old.description !== loaded.description || old.category !== loaded.category || old.svg !== loaded.svg) {
    fail(`backgrounds "${old.id}": fields changed`);
  }
}
const loadedFonts = loadFontsCatalog(readJson('fonts.json'));
for (let i = 0; i < FONT_CATALOG.length; i++) {
  const old = FONT_CATALOG[i];
  const loaded = loadedFonts[i];
  if (!loaded || !eq(old, loaded)) fail(`fonts "${old.id}": fields changed`);
}
const loadedText = loadTextPresetsCatalog(readJson('text-presets.json'));
for (let i = 0; i < TEXT_STYLE_PRESETS.length; i++) {
  const old = TEXT_STYLE_PRESETS[i];
  const loaded = loadedText[i];
  if (!loaded || old.id !== loaded.id || old.name !== loaded.name || old.category !== loaded.category || old.description !== loaded.description || !eq(old.style, loaded.style)) {
    fail(`text-presets "${old.id}": fields changed`);
  }
}

// --- LUTs: the declarative transform must reproduce the original data.
const loadedLuts = loadLutsCatalog(readJson('luts.json'));
let lutMaxDiff = 0;
for (let i = 0; i < BUILTIN_LUTS.length; i++) {
  const old = BUILTIN_LUTS[i];
  const loaded = loadedLuts.entries[i];
  if (!loaded || old.id !== loaded.id || old.name !== loaded.name || old.category !== loaded.category || (old.pro === true) !== loaded.pro) {
    fail(`luts "${old.id}": fields changed`);
    continue;
  }
  const data = generateLut(8, interpretLutTransform(loaded.transform));
  if (data.length !== old.data.length) { fail(`luts "${old.id}": generated data length ${data.length} ≠ ${old.data.length}`); continue; }
  let max = 0;
  for (let j = 0; j < data.length; j++) max = Math.max(max, Math.abs(data[j] - old.data[j]));
  lutMaxDiff = Math.max(lutMaxDiff, max);
  if (max > 1e-9) fail(`luts "${old.id}": transform does not reproduce the original data (max diff ${max})`);
}
if (!eq(loadedLuts.featuredOrder, [...FEATURED_LUT_IDS])) fail('luts: featuredOrder changed');
if (!eq(loadedLuts.lifeSubcategories, [...LIFE_SUBCATEGORIES])) fail('luts: lifeSubcategories changed');
if (!eq(loadedLuts.proRows, ['Christmas'])) fail('luts: proRows wrong');

// --- avatars: name + gradient pair survive (the SVG generator is
//     unchanged code in avatars.ts; the suite checks the tiles).
const loadedAvatars = loadAvatarsCatalog(readJson('avatars.json'));
for (let i = 0; i < AVATAR_TILES.length; i++) {
  const old = AVATAR_TILES[i];
  const loaded = loadedAvatars[i];
  if (!loaded || old.id !== loaded.id || old.name !== loaded.name || !eq(AVATAR_PALETTES[i], loaded.colors)) {
    fail(`avatars "${old.id}": id/name/colors changed`);
  }
}

/* ================= snapshot + report ================= */

// Entries whose rows are empty — reachable only via Search / 'For you'.
// (GLSL video rows: 3 Retro effects no nav row reaches today. Templates:
//  Outro / Promo have no home row — 'For you' is the show-all view.)
const emptyVideoRows = loadedGlsl.entries.filter((e) => e.rows.video.length === 0).map((e) => e.id);
const emptyTemplateRows = loadedTemplates.filter((t) => t.rows.length === 0).map((t) => `${t.id} (${t.category})`);
if (emptyVideoRows.length > 0) note(`GLSL effects with NO video row (invisible in nav rows today, Search-only): ${emptyVideoRows.join(', ')} — Phase 5 content gap, not a migration error.`);
if (emptyTemplateRows.length > 0) note(`Templates with NO row (Outro/Promo — only 'For you' shows them): ${emptyTemplateRows.join(', ')}.`);
// Home-page regex extras that the rows move drops (editor + Home now agree).
const homeAiExtra = TEMPLATE_CATALOG.filter((t) => t.category !== 'AI' && /ai/i.test(t.description)).map((t) => t.id);
const homeTravelExtra = TEMPLATE_CATALOG.filter((t) => t.category === 'Vlog' && /travel|wander|road|diary/i.test(`${t.name} ${t.description}`)).map((t) => t.id);
if (homeAiExtra.length > 0) note(`Home 'AI' chip loses description-regex extras: ${homeAiExtra.join(', ')}`);
if (homeTravelExtra.length > 0) note(`Home 'Travel' chip loses Vlog regex extras: ${homeTravelExtra.join(', ')} (they stay in Daily life)`);

const membersOf = (pairs: [string, string[]][]): Record<string, string[]> => {
  const out: Record<string, string[]> = {};
  for (const [id, rows] of pairs) for (const r of rows) (out[r] ??= []).push(id);
  return out;
};

const snapshot = {
  counts: {
    avatars: loadedAvatars.length,
    backgrounds: loadedBackgrounds.length,
    effectsClassic: loadedEffects.length,
    filterTools: loadedTools.length,
    fonts: loadedFonts.length,
    glslEffects: loadedGlsl.entries.length,
    luts: loadedLuts.entries.length,
    stickerBases: loadedStickers.bases.length,
    stickerExpanded: expandedFromJson.length,
    templates: loadedTemplates.length,
    textPresets: loadedText.length,
    transitions: loadedTransitions.length,
  },
  emptyRows: { glslVideo: emptyVideoRows, templates: emptyTemplateRows },
  homeRegexExtrasDropped: { ai: homeAiExtra, travel: homeTravelExtra },
  lutTransformMaxDiff: lutMaxDiff,
  notes,
  rowCounts: {
    effectsVideo: rowCounts(loadedEffects.map((e) => e.rows.video)),
    glslBody: rowCounts(loadedGlsl.entries.map((e) => e.rows.body)),
    glslVideo: rowCounts(loadedGlsl.entries.map((e) => e.rows.video)),
    luts: rowCounts(loadedLuts.entries.map((e) => e.rows)),
    stickers: rowCounts(loadedStickers.bases.map((b) => b.rows)),
    templates: rowCounts(loadedTemplates.map((t) => t.rows)),
    transitions: rowCounts(loadedTransitions.map((t) => t.rows)),
  },
  // Per-row member id lists — the Playwright verify compares the
  // shipped panels' rendered rows against these (pre-move behaviour).
  rowMembers: {
    effectsVideo: membersOf(loadedEffects.map((e) => [e.id, e.rows.video] as [string, string[]])),
    glslBody: membersOf(loadedGlsl.entries.map((e) => [e.id, e.rows.body] as [string, string[]])),
    glslVideo: membersOf(loadedGlsl.entries.map((e) => [e.id, e.rows.video] as [string, string[]])),
    luts: membersOf(loadedLuts.entries.map((e) => [e.id, e.rows] as [string, string[]])),
    stickers: membersOf(loadedStickers.bases.map((b) => [b.id, b.rows] as [string, string[]])),
    templates: membersOf(loadedTemplates.map((t) => [t.id, t.rows] as [string, string[]])),
    transitions: membersOf(loadedTransitions.map((t) => [t.id, t.rows] as [string, string[]])),
  },
  verification: failures.length === 0 ? 'PASS' : `FAIL (${failures.length} failures)`,
};

fs.mkdirSync(path.dirname(SNAPSHOT_PATH), { recursive: true });
fs.writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
console.log(`snapshot written: audit/capcut-fix/v118/pre-move-snapshot.json`);

if (failures.length > 0) {
  console.error(`\nMIGRATION FAILED with ${failures.length} failure(s):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('\nMIGRATION OK — all 11 JSON files verified against the pre-move catalogs.');
console.log(`counts: effects ${loadedEffects.length} + tools ${loadedTools.length} + glsl ${loadedGlsl.entries.length} + transitions ${loadedTransitions.length} + sticker bases ${loadedStickers.bases.length} (${expandedFromJson.length} expanded) + templates ${loadedTemplates.length} + backgrounds ${loadedBackgrounds.length} + luts ${loadedLuts.entries.length} + fonts ${loadedFonts.length} + text ${loadedText.length} + avatars ${loadedAvatars.length}`);
console.log(`LUT transform max diff vs original data: ${lutMaxDiff}`);
