/**
 * Content catalog loader (Phase 3, P3-DATA) — the ONE typed loader for
 * every content catalog. Each catalog lives in a JSON data file under
 * `src/data/`; the lib modules call the loader once at module load and
 * attach behaviour (CSS engines, LUT data generation, SVG expansion)
 * on top of the loaded data.
 *
 * The loader validates everything and THROWS on any invalid entry —
 * in dev AND in production — naming the catalog, the entry id and the
 * problem. It never silently renders wrong content and never silently
 * drops a bad entry. A corrupt data file is a broken build, and a
 * broken build must fail loudly at load instead of showing wrong rows,
 * missing tiles or invented content.
 *
 * JSON cannot hold functions, so each entry that needs behaviour
 * carries a key and the code holds the registry:
 *  - classic effects + filter tools: `engine` → CSS_EFFECT_ENGINES
 *    (in `src/lib/effects.ts`; the loader takes the registry as an
 *    argument so this module stays free of the effect code).
 *  - GLSL effects: `body` IS the engine (a GLSL string, already data).
 *  - transitions: `pattern` → the `drawTransition` switch (keyed by
 *    pattern, not by id — a new transition reuses an existing pattern
 *    with no code change).
 *  - stickers: `svgTemplate` with `{c1}` / `{c2}` / `{c3}` placeholders
 *    for the palette colours (see `resolveStickerSvg`).
 *  - LUTs: `transform` is a small declarative object interpreted by
 *    `interpretLutTransform` (kinds: `affine`, `lum`, `lum-affine`).
 *  - backgrounds: final `svg` strings. avatars: `colors: [c1, c2]`.
 *  - templates / fonts / text presets: pure data, moved verbatim.
 *
 * Rows and Pro live in the data (see P3-CATS.md / P3-PRO.md): every
 * entry carries `rows` (its CapCut panel rows) and `pro` (boolean).
 * The loader validates every row name against the known nav list for
 * that catalog. An entry MAY have an empty `rows` array — that is how
 * the data records a genuinely row-less item (e.g. an Outro/Promo
 * template, whose only home is the panel's "For you" show-all view,
 * or a GLSL effect no nav row currently reaches — a Phase 5 content
 * gap, not a loader error). A row name that does not exist is always
 * an error.
 */

export class CatalogError extends Error {
  constructor(catalog: string, id: string, problem: string) {
    super(`Catalog "${catalog}" entry "${id}": ${problem}`);
    this.name = 'CatalogError';
  }
}

function fail(catalog: string, id: string, problem: string): never {
  throw new CatalogError(catalog, id, problem);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function entryId(entry: unknown, index: number): string {
  if (isRecord(entry) && typeof entry.id === 'string' && entry.id.length > 0) return entry.id;
  return `(index ${index})`;
}

function reqString(catalog: string, id: string, entry: Record<string, unknown>, key: string): string {
  const v = entry[key];
  if (typeof v !== 'string' || v.length === 0) fail(catalog, id, `missing or invalid "${key}" (expected a non-empty string)`);
  return v;
}

function optString(catalog: string, id: string, entry: Record<string, unknown>, key: string): string | undefined {
  const v = entry[key];
  if (v === undefined) return undefined;
  if (typeof v !== 'string') fail(catalog, id, `invalid "${key}" (expected a string)`);
  return v;
}

function reqNumber(catalog: string, id: string, entry: Record<string, unknown>, key: string): number {
  const v = entry[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(catalog, id, `missing or invalid "${key}" (expected a finite number)`);
  return v;
}

function optBool(catalog: string, id: string, entry: Record<string, unknown>, key: string): boolean {
  const v = entry[key];
  if (v === undefined) return false;
  if (typeof v !== 'boolean') fail(catalog, id, `invalid "${key}" (expected a boolean)`);
  return v;
}

function reqStringArray(catalog: string, id: string, entry: Record<string, unknown>, key: string): string[] {
  const v = entry[key];
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) {
    fail(catalog, id, `missing or invalid "${key}" (expected an array of strings)`);
  }
  return [...(v as string[])];
}

function reqNumberArray(catalog: string, id: string, entry: Record<string, unknown>, key: string, length: number): number[] {
  const v = entry[key];
  if (!Array.isArray(v) || v.length !== length || v.some((x) => typeof x !== 'number' || !Number.isFinite(x))) {
    fail(catalog, id, `missing or invalid "${key}" (expected an array of ${length} finite numbers)`);
  }
  return [...(v as number[])];
}

function reqParamMap(catalog: string, id: string, entry: Record<string, unknown>, key: string): Record<string, { default: number; label: string; max: number; min: number; step: number }> {
  const v = entry[key];
  if (!isRecord(v)) fail(catalog, id, `missing or invalid "${key}" (expected an object of param definitions)`);
  const out: Record<string, { default: number; label: string; max: number; min: number; step: number }> = {};
  for (const [name, p] of Object.entries(v)) {
    if (!isRecord(p)) fail(catalog, id, `invalid param "${name}" (expected an object)`);
    const param = {
      default: reqNumber(catalog, id, p, 'default'),
      label: reqString(catalog, id, p, 'label'),
      max: reqNumber(catalog, id, p, 'max'),
      min: reqNumber(catalog, id, p, 'min'),
      step: reqNumber(catalog, id, p, 'step'),
    };
    if (param.min > param.default || param.default > param.max) {
      fail(catalog, id, `param "${name}" has min > default or default > max`);
    }
    out[name] = param;
  }
  return out;
}

function checkRows(catalog: string, id: string, rows: string[], known: readonly string[]): void {
  for (const row of rows) {
    if (!known.includes(row)) fail(catalog, id, `unknown row "${row}" (not one of: ${known.join(', ')})`);
  }
}

/** Load + validate a flat JSON array of entries. Duplicate ids throw. */
export function loadCatalog<T extends { id: string }>(
  catalog: string,
  raw: unknown,
  validate: (entry: unknown, index: number) => T,
): T[] {
  if (!Array.isArray(raw)) fail(catalog, '(file)', 'expected a JSON array of entries');
  if (raw.length === 0) fail(catalog, '(file)', 'no entries');
  const out = raw.map((entry, i) => validate(entry, i));
  const seen = new Set<string>();
  for (const e of out) {
    if (seen.has(e.id)) fail(catalog, e.id, 'duplicate id');
    seen.add(e.id);
  }
  return out;
}

function asObjectFile(catalog: string, raw: unknown): Record<string, unknown> {
  if (!isRecord(raw)) fail(catalog, '(file)', 'expected a JSON object with an "entries" array');
  return raw;
}

// ---- Known nav rows (the panels keep the same lists in nav order;
//      the loader uses them only to reject unknown row names). ----

/** Effects — Video group (CapCut rows, v15). */
export const EFFECT_VIDEO_ROWS = [
  'Trending', 'New Year', 'Classic', 'Magic cutout', 'NEW', 'Hits', 'Intro & Outro', 'Wild Pics', 'Party', 'Motion', '3D', 'Light', 'Edits',
  // v1.0.41 (YouTube desktop evidence): further desktop rows after the
  // screenshot-evidenced order — Christmas/Retro/Glitch/Distortion/Decor.
  'Christmas', 'Retro', 'Glitch', 'Distortion', 'Decor', 'Screen', 'Sparkle', 'Texture', 'Comics', 'Split', 'Graffiti', 'Celebrate',
] as const;
/** Effects — Body group (CapCut rows, v15). */
export const EFFECT_BODY_ROWS = ['Trending', 'Pro', 'Clone', 'Glowing lines', 'Stroke', 'Basic', 'Bling', 'Fire', 'Party', 'Lights', 'Dreamy', 'Blur', 'Portrait', 'Background'] as const;
/** Transitions (CapCut desktop rail, 7 rows; desktop wins over Web's 14). */
export const TRANSITION_ROWS = ['Trending', 'Classic', 'NEW', 'Hits', 'Cartoon', 'Overlay', 'Light', 'Camera', 'Blur', 'Basic', 'Mask', 'Slide', 'Glitch', 'Distortion'] as const;
/** Stickers (v15 rows + Phase 5 Animal Meme). */
export const STICKER_ROWS = [
  'Featured', 'Trending', 'Black Friday', 'Christmas', 'Vision Board', 'Classic', 'NEW', 'Plog', 'Cyber', 'Stylish', 'Food', 'Pumpkin Spice', 'Shapes', 'Animal Meme',
  // v1.0.41 (desktop sticker catalog evidence): full category rail.
  'Basic', 'Love', 'Emoji', 'Reaction', 'Arrow', 'Comic Style', 'Speech Bubble', 'Countdown', 'Overlay',
  'Shape', 'Cute', 'Bling', 'Social', 'Decoration', 'Music', 'Sport', '3D', 'Cartoon', 'Animals',
  'Birthday', 'Weather', 'Travel', 'Retro', 'Neon', 'Frames', 'Interface', 'Gaming',
] as const;
/** Filters top-level nav. v1.0.45 (tiles audit vs CapCut ref rail):
 * Featured / NEW / Hits / Life / Landscape / Portrait / Mono first,
 * the extra rows (Christmas, Photo Booth, …) after them. */
export const FILTER_ROWS = ['Featured', 'NEW', 'Hits', 'Life', 'Landscape', 'Portrait', 'Mono', 'Christmas', 'Photo Booth', 'Pet', 'Movies', 'Retro', 'Night', 'Alternative', 'Food'] as const;
/** Templates editor nav (CapCut chips; 'For you' is the panel's
 *  show-all view, not a data row — it is never in `rows`). */
export const TEMPLATE_ROWS = [
  'Pro', 'Daily life', 'Selfie', 'Velocity', 'AI', 'Lyrics', 'Meme', 'School life', 'Travel', 'Anniversary', 'Fashion', 'Sports', 'Motivation',
  'Outro', 'Promo', 'Gaming', 'Fitness', 'Business', 'Christmas', 'Celebration', 'Intro',
] as const;

// ---- JSON entry types (the shapes the data files carry) ----

export interface EffectJsonEntry {
  description: string;
  engine?: string;
  id: string;
  name: string;
  params: Record<string, { default: number; label: string; max: number; min: number; step: number }>;
  pixel?: 'pixelate' | 'vignette' | 'rgb-split' | 'glitch';
  pro: boolean;
  /** Classic effects: `{ video: [...] }` (CapCut video rows). Filter
   *  tools: the flat `['Tools']` list (their group is not a video row). */
  rows: { video: string[] } | string[];
}

export interface GlslJsonEntry {
  body: string;
  category: string;
  description: string;
  id: string;
  name: string;
  p1?: { default: number; label: string; max: number; min: number; step: number };
  p2?: { default: number; label: string; max: number; min: number; step: number };
  pro: boolean;
  rows: { body: string[]; video: string[] };
}

export type TransitionPattern =
  | 'fade' | 'slide' | 'push' | 'zoom' | 'wipe' | 'blur' | 'spin' | 'dip-black' | 'dip-white' | 'flash'
  | 'slide-blur' | 'cube' | 'flip' | 'split' | 'diagonal' | 'venetian' | 'bars' | 'shutter' | 'circle'
  | 'diamond' | 'clock' | 'iris' | 'heart' | 'star' | 'checker' | 'pixel-dissolve' | 'blinds'
  | 'zoom-rotate' | 'ripple' | 'wave' | 'glitch-cut'
  | 'whip-pan' | 'page-turn' | 'fold' | 'zoom-out' | 'blend' | 'oil-ripple' | 'firework' | 'prism-flash'
  | 'stroke-wipe' | 'glowburst' | 'neon-ring' | 'light-leak' | 'slice' | 'split-screen' | 'warp' | 'stretch'
  | 'rgb-split' | 'tv-static' | 'shake' | 'radial-blur' | 'motion-blur' | 'emoji-burst' | 'slide-rotate'
  | 'slide-zoom' | 'push-blur' | 'mg-wipe' | 'triangle' | 'hexagon' | 'cross-wipe';

/** Every pattern the `drawTransition` switch knows. A new transition
 *  reuses one of these — an unknown pattern is a loader error. */
export const TRANSITION_PATTERNS: readonly TransitionPattern[] = [
  'fade', 'slide', 'push', 'zoom', 'wipe', 'blur', 'spin', 'dip-black', 'dip-white', 'flash',
  'slide-blur', 'cube', 'flip', 'split', 'diagonal', 'venetian', 'bars', 'shutter', 'circle',
  'diamond', 'clock', 'iris', 'heart', 'star', 'checker', 'pixel-dissolve', 'blinds',
  'zoom-rotate', 'ripple', 'wave', 'glitch-cut',
  'whip-pan', 'page-turn', 'fold', 'zoom-out', 'blend', 'oil-ripple', 'firework', 'prism-flash',
  'stroke-wipe', 'glowburst', 'neon-ring', 'light-leak', 'slice', 'split-screen', 'warp', 'stretch',
  'rgb-split', 'tv-static', 'shake', 'radial-blur', 'motion-blur', 'emoji-burst', 'slide-rotate',
  'slide-zoom', 'push-blur', 'mg-wipe', 'triangle', 'hexagon', 'cross-wipe',
];

export interface TransitionJsonEntry {
  category: string;
  description: string;
  id: string;
  name: string;
  pattern: TransitionPattern;
  pro: boolean;
  rows: string[];
}

export interface StickerBaseJsonEntry {
  category: string;
  id: string;
  name: string;
  pro: boolean;
  rows: string[];
  svgTemplate: string;
}

export interface TemplateJsonEntry {
  category: string;
  description: string;
  duration: number;
  featured: boolean;
  id: string;
  items: unknown[];
  name: string;
  pro: boolean;
  ratio: string;
  rows: string[];
  slots: unknown[];
}

export interface BackgroundJsonEntry {
  category: string;
  description: string;
  id: string;
  name: string;
  svg: string;
}

export type LutTransformJson =
  | { kind: 'affine'; offset: number[]; scale: number[] }
  | { kind: 'lum' }
  | { kind: 'lum-affine'; offset: number[]; scale: number[] };

export interface LutJsonEntry {
  category: string;
  featured: boolean;
  id: string;
  landscape: boolean;
  mono: boolean;
  name: string;
  portrait: boolean;
  pro: boolean;
  rows: string[];
  transform: LutTransformJson;
}

export interface FontJsonEntry {
  category: string;
  family: string;
  fallback: string;
  file: string;
  id: string;
  license: string;
  source: string;
  stack: string;
}

export interface TextPresetJsonEntry {
  category: string;
  description: string;
  id: string;
  name: string;
  style: Record<string, unknown>;
}

export interface AvatarJsonEntry {
  colors: [string, string];
  id: string;
  name: string;
}

// ---- Per-catalog loaders ----

/** Classic effects + filter tools. `engines` is the CSS engine
 *  registry (keys = engine names); an unknown engine throws. An entry
 *  needs an `engine` (CSS effect) or a `pixel` value (pixel pipeline),
 *  or both — never neither. `shape` is 'video' for the classic file
 *  (`rows: { video: [...] }`, validated against EFFECT_VIDEO_ROWS)
 *  and 'flat' for the tools file (`rows: ['Tools']`, validated against
 *  `knownRows`). */
export function loadEffectsCatalog(
  raw: unknown,
  engines: Record<string, unknown>,
  shape: 'video' | 'flat' = 'video',
  knownRows: readonly string[] = EFFECT_VIDEO_ROWS,
): EffectJsonEntry[] {
  return loadCatalog<EffectJsonEntry>('effects', raw, (entry, index) => {
    const id = entryId(entry, index);
    if (!isRecord(entry)) fail('effects', id, 'entry is not an object');
    const engine = optString('effects', id, entry, 'engine');
    const pixel = optString('effects', id, entry, 'pixel');
    if (engine !== undefined && !(engine in engines)) fail('effects', id, `unknown engine "${engine}"`);
    if (pixel !== undefined && !['pixelate', 'vignette', 'rgb-split', 'glitch'].includes(pixel)) {
      fail('effects', id, `unknown pixel pipeline "${pixel}"`);
    }
    if (engine === undefined && pixel === undefined) fail('effects', id, 'neither "engine" nor "pixel" is set');
    let rows: { video: string[] } | string[];
    if (shape === 'flat') {
      const flat = reqStringArray('effects', id, entry, 'rows');
      checkRows('effects', id, flat, knownRows);
      rows = flat;
    } else {
      const rowsRaw = entry.rows;
      if (!isRecord(rowsRaw)) fail('effects', id, 'missing "rows" object (expected { "video": [...] })');
      const video = reqStringArray('effects', id, rowsRaw, 'video');
      checkRows('effects', id, video, knownRows);
      rows = { video };
    }
    return {
      description: reqString('effects', id, entry, 'description'),
      ...(engine !== undefined ? { engine } : {}),
      id: reqString('effects', id, entry, 'id'),
      name: reqString('effects', id, entry, 'name'),
      params: reqParamMap('effects', id, entry, 'params'),
      ...(pixel !== undefined ? { pixel: pixel as EffectJsonEntry['pixel'] } : {}),
      pro: optBool('effects', id, entry, 'pro'),
      rows,
    };
  });
}

const GLSL_CATEGORIES = ['Colour', 'Light', 'Distort', 'Stylize', 'Retro', 'Motion'] as const;

function optParamDef(catalog: string, id: string, entry: Record<string, unknown>, key: string): GlslJsonEntry['p1'] {
  const v = entry[key];
  if (v === undefined) return undefined;
  if (!isRecord(v)) fail(catalog, id, `invalid "${key}" (expected an object)`);
  const param = {
    default: reqNumber(catalog, id, v, 'default'),
    label: reqString(catalog, id, v, 'label'),
    max: reqNumber(catalog, id, v, 'max'),
    min: reqNumber(catalog, id, v, 'min'),
    step: reqNumber(catalog, id, v, 'step'),
  };
  if (param.min > param.default || param.default > param.max) fail(catalog, id, `"${key}" has min > default or default > max`);
  return param;
}

/** GLSL effects. The file is an object: `{ entries, proRows }` —
 *  `proRows` names the Body nav rows CapCut marks Pro (the nav
 *  diamond); tile diamonds come from each entry's `pro`. */
export function loadGlslCatalog(raw: unknown): { entries: GlslJsonEntry[]; proRows: string[] } {
  const file = asObjectFile('glsl-effects', raw);
  const entries = loadCatalog<GlslJsonEntry>('glsl-effects', file.entries, (entry, index) => {
    const id = entryId(entry, index);
    if (!isRecord(entry)) fail('glsl-effects', id, 'entry is not an object');
    const category = reqString('glsl-effects', id, entry, 'category');
    if (!(GLSL_CATEGORIES as readonly string[]).includes(category)) fail('glsl-effects', id, `unknown category "${category}"`);
    const rowsRaw = entry.rows;
    if (!isRecord(rowsRaw)) fail('glsl-effects', id, 'missing "rows" object (expected { "video": [...], "body": [...] })');
    const video = reqStringArray('glsl-effects', id, rowsRaw, 'video');
    const body = reqStringArray('glsl-effects', id, rowsRaw, 'body');
    checkRows('glsl-effects', id, video, EFFECT_VIDEO_ROWS);
    checkRows('glsl-effects', id, body, EFFECT_BODY_ROWS);
    const p1 = optParamDef('glsl-effects', id, entry, 'p1');
    const p2 = optParamDef('glsl-effects', id, entry, 'p2');
    return {
      body: reqString('glsl-effects', id, entry, 'body'),
      category,
      description: reqString('glsl-effects', id, entry, 'description'),
      id: reqString('glsl-effects', id, entry, 'id'),
      name: reqString('glsl-effects', id, entry, 'name'),
      ...(p1 ? { p1 } : {}),
      ...(p2 ? { p2 } : {}),
      pro: optBool('glsl-effects', id, entry, 'pro'),
      rows: { body, video },
    };
  });
  const proRows = reqStringArray('glsl-effects', '(file)', file, 'proRows');
  checkRows('glsl-effects', '(file)', proRows, EFFECT_BODY_ROWS);
  return { entries, proRows };
}

/** Transitions. The file is a flat array; `pattern` must be one of
 *  TRANSITION_PATTERNS (the draw switch's keys). */
export function loadTransitionsCatalog(raw: unknown): TransitionJsonEntry[] {
  return loadCatalog<TransitionJsonEntry>('transitions', raw, (entry, index) => {
    const id = entryId(entry, index);
    if (!isRecord(entry)) fail('transitions', id, 'entry is not an object');
    const pattern = reqString('transitions', id, entry, 'pattern');
    if (!(TRANSITION_PATTERNS as readonly string[]).includes(pattern)) fail('transitions', id, `unknown pattern "${pattern}"`);
    const rows = reqStringArray('transitions', id, entry, 'rows');
    checkRows('transitions', id, rows, TRANSITION_ROWS);
    return {
      category: reqString('transitions', id, entry, 'category'),
      description: reqString('transitions', id, entry, 'description'),
      id: reqString('transitions', id, entry, 'id'),
      name: reqString('transitions', id, entry, 'name'),
      pattern: pattern as TransitionPattern,
      pro: optBool('transitions', id, entry, 'pro'),
      rows,
    };
  });
}

/** Stickers. The file is an object: `{ bases, palettes, gifs, shapes,
 *  proRows }`. `svgTemplate` must contain the `{c1}` placeholder
 *  (every base uses at least its main colour); `{c2}` / `{c3}` are
 *  optional. `gifs` are the real local animated GIFs (`id, name, tags,
 *  src` → `/gifs/<id>.gif`); the GIPHY Stickers row is a hard-coded
 *  Faces/Shapes filter in the panel, not a data field (the old
 *  `giphySticker` field was validated-but-unused and was removed in
 *  Phase 5). */
export function loadStickersCatalog(raw: unknown): {
  bases: StickerBaseJsonEntry[];
  gifs: { id: string; name: string; src: string; tags: string[] }[];
  palettes: { colors: [string, string, string]; id: string; name: string }[];
  proRows: string[];
  shapes: { description: string; id: string; name: string }[];
} {
  const file = asObjectFile('stickers', raw);
  const bases = loadCatalog<StickerBaseJsonEntry>('stickers', file.bases, (entry, index) => {
    const id = entryId(entry, index);
    if (!isRecord(entry)) fail('stickers', id, 'entry is not an object');
    const svgTemplate = reqString('stickers', id, entry, 'svgTemplate');
    if (!svgTemplate.includes('{c1}')) fail('stickers', id, '"svgTemplate" has no {c1} placeholder');
    if (!svgTemplate.startsWith('<svg ') || !svgTemplate.endsWith('</svg>')) fail('stickers', id, '"svgTemplate" is not a full <svg>…</svg> string');
    const rows = reqStringArray('stickers', id, entry, 'rows');
    checkRows('stickers', id, rows, STICKER_ROWS);
    return {
      category: reqString('stickers', id, entry, 'category'),
      id: reqString('stickers', id, entry, 'id'),
      name: reqString('stickers', id, entry, 'name'),
      pro: optBool('stickers', id, entry, 'pro'),
      rows,
      svgTemplate,
    };
  });
  const palettesRaw = file.palettes;
  if (!Array.isArray(palettesRaw) || palettesRaw.length === 0) fail('stickers', '(file)', 'missing "palettes" array');
  const palettes = palettesRaw.map((p, i) => {
    const id = entryId(p, i);
    if (!isRecord(p)) fail('stickers', id, 'palette is not an object');
    const colors = reqStringArray('stickers', id, p, 'colors');
    if (colors.length !== 3) fail('stickers', id, '"colors" must have exactly 3 entries');
    for (const c of colors) if (!/^#[0-9A-Fa-f]{6}$/.test(c)) fail('stickers', id, `"colors" entry "${c}" is not a #RRGGBB hex`);
    return { colors: colors as [string, string, string], id: reqString('stickers', id, p, 'id'), name: reqString('stickers', id, p, 'name') };
  });
  const seenPalette = new Set<string>();
  for (const p of palettes) {
    if (seenPalette.has(p.id)) fail('stickers', p.id, 'duplicate palette id');
    seenPalette.add(p.id);
  }
  const gifsRaw = file.gifs;
  if (!Array.isArray(gifsRaw)) fail('stickers', '(file)', 'missing "gifs" array');
  const gifs = gifsRaw.map((g, i) => {
    const id = entryId(g, i);
    if (!isRecord(g)) fail('stickers', id, 'gif is not an object');
    return { id: reqString('stickers', id, g, 'id'), name: reqString('stickers', id, g, 'name'), src: reqString('stickers', id, g, 'src'), tags: reqStringArray('stickers', id, g, 'tags') };
  });
  const shapesRaw = file.shapes;
  if (!Array.isArray(shapesRaw)) fail('stickers', '(file)', 'missing "shapes" array');
  const shapes = shapesRaw.map((s, i) => {
    const id = entryId(s, i);
    if (!isRecord(s)) fail('stickers', id, 'shape is not an object');
    return { description: reqString('stickers', id, s, 'description'), id: reqString('stickers', id, s, 'id'), name: reqString('stickers', id, s, 'name') };
  });
  const proRows = reqStringArray('stickers', '(file)', file, 'proRows');
  checkRows('stickers', '(file)', proRows, STICKER_ROWS);
  return { bases, gifs, palettes, proRows, shapes };
}

/** Templates. `items` / `slots` are validated for shape only here
 *  (each item needs kind/duration/start); the cross-catalog dangling
 *  reference check is `assertTemplateReferences` (below), run by the
 *  templates module once the other catalogs are loaded. */
export function loadTemplatesCatalog(raw: unknown): TemplateJsonEntry[] {
  return loadCatalog<TemplateJsonEntry>('templates', raw, (entry, index) => {
    const id = entryId(entry, index);
    if (!isRecord(entry)) fail('templates', id, 'entry is not an object');
    const items = entry.items;
    if (!Array.isArray(items)) fail('templates', id, 'missing "items" array');
    for (const item of items) {
      if (!isRecord(item)) fail('templates', id, 'template item is not an object');
      reqString('templates', id, item, 'kind');
      reqNumber('templates', id, item, 'duration');
      reqNumber('templates', id, item, 'start');
    }
    const slots = entry.slots;
    if (!Array.isArray(slots)) fail('templates', id, 'missing "slots" array');
    for (const slot of slots) {
      if (!isRecord(slot)) fail('templates', id, 'template slot is not an object');
      reqString('templates', id, slot, 'id');
      reqString('templates', id, slot, 'label');
      reqNumber('templates', id, slot, 'duration');
      reqNumber('templates', id, slot, 'start');
    }
    const rows = reqStringArray('templates', id, entry, 'rows');
    checkRows('templates', id, rows, TEMPLATE_ROWS);
    const ratio = reqString('templates', id, entry, 'ratio');
    if (!['16:9', '9:16', '1:1'].includes(ratio)) fail('templates', id, `unknown ratio "${ratio}"`);
    return {
      category: reqString('templates', id, entry, 'category'),
      description: reqString('templates', id, entry, 'description'),
      duration: reqNumber('templates', id, entry, 'duration'),
      featured: optBool('templates', id, entry, 'featured'),
      id: reqString('templates', id, entry, 'id'),
      items,
      name: reqString('templates', id, entry, 'name'),
      pro: optBool('templates', id, entry, 'pro'),
      ratio,
      rows,
      slots,
    };
  });
}

/** A template item that references a sticker / background / text
 *  preset id that does not exist is a broken template — throw naming
 *  the template and the dangling id. `resolveStickerId` resolves a
 *  base id (e.g. 'star') as well as a full catalog id. */
export function assertTemplateReferences(
  templates: TemplateJsonEntry[],
  presetIds: Set<string>,
  resolveStickerId: (id: string) => boolean,
  backgroundIds: Set<string>,
): void {
  for (const t of templates) {
    for (const rawItem of t.items) {
      const item = rawItem as Record<string, unknown>;
      if (item.kind === 'text' && typeof item.presetId === 'string' && !presetIds.has(item.presetId)) {
        fail('templates', t.id, `dangling presetId "${item.presetId}" (no such text preset)`);
      }
      if (item.kind === 'sticker' && typeof item.stickerId === 'string' && !resolveStickerId(item.stickerId)) {
        fail('templates', t.id, `dangling stickerId "${item.stickerId}" (no such sticker base)`);
      }
      if (item.kind === 'background' && typeof item.backgroundId === 'string' && !backgroundIds.has(item.backgroundId)) {
        fail('templates', t.id, `dangling backgroundId "${item.backgroundId}" (no such background)`);
      }
    }
  }
}

/** Backgrounds. The `svg` is the final full-frame string (the
 *  `grad` / `svgWrap` helpers were used once by the migration). */
export function loadBackgroundsCatalog(raw: unknown): BackgroundJsonEntry[] {
  return loadCatalog<BackgroundJsonEntry>('backgrounds', raw, (entry, index) => {
    const id = entryId(entry, index);
    if (!isRecord(entry)) fail('backgrounds', id, 'entry is not an object');
    const svg = reqString('backgrounds', id, entry, 'svg');
    if (!svg.startsWith('<svg ') || !svg.endsWith('</svg>')) fail('backgrounds', id, '"svg" is not a full <svg>…</svg> string');
    return {
      category: reqString('backgrounds', id, entry, 'category'),
      description: reqString('backgrounds', id, entry, 'description'),
      id: reqString('backgrounds', id, entry, 'id'),
      name: reqString('backgrounds', id, entry, 'name'),
      svg,
    };
  });
}

function validateLutTransform(catalog: string, id: string, raw: unknown): LutTransformJson {
  if (!isRecord(raw)) fail(catalog, id, 'missing or invalid "transform" (expected an object)');
  const kind = raw.kind;
  if (kind === 'affine' || kind === 'lum-affine') {
    return {
      kind,
      offset: reqNumberArray(catalog, id, raw, 'offset', 3),
      scale: reqNumberArray(catalog, id, raw, 'scale', 3),
    };
  }
  if (kind === 'lum') return { kind: 'lum' };
  fail(catalog, id, `unknown transform kind "${String(kind)}" (expected "affine", "lum" or "lum-affine")`);
}

/** LUTs. The file is an object: `{ entries, featuredOrder,
 *  lifeSubcategories, proRows }`. `featuredOrder` is the curated
 *  Featured-row order (NOT catalog order); it must list exactly the
 *  entries with `featured: true`. `lifeSubcategories` is the 11 Life
 *  sub-rows in CapCut order; every Life LUT's category must be one of
 *  them. `rows` must agree with the flags: `featured` ⟺ 'Featured' in
 *  rows, `landscape` ⟺ 'Landscape', `portrait` ⟺ 'Portrait',
 *  `mono` ⟺ 'Mono'. */
export function loadLutsCatalog(raw: unknown): {
  entries: LutJsonEntry[];
  featuredOrder: string[];
  lifeSubcategories: string[];
  proRows: string[];
} {
  const file = asObjectFile('luts', raw);
  const lifeSubcategories = reqStringArray('luts', '(file)', file, 'lifeSubcategories');
  if (lifeSubcategories.length === 0) fail('luts', '(file)', '"lifeSubcategories" is empty');
  const knownRows = [...FILTER_ROWS, ...lifeSubcategories];
  const entries = loadCatalog<LutJsonEntry>('luts', file.entries, (entry, index) => {
    const id = entryId(entry, index);
    if (!isRecord(entry)) fail('luts', id, 'entry is not an object');
    const rows = reqStringArray('luts', id, entry, 'rows');
    checkRows('luts', id, rows, knownRows);
    const featured = optBool('luts', id, entry, 'featured');
    const landscape = optBool('luts', id, entry, 'landscape');
    const portrait = optBool('luts', id, entry, 'portrait');
    const mono = optBool('luts', id, entry, 'mono');
    if (featured !== rows.includes('Featured')) fail('luts', id, '"featured" flag disagrees with rows (Featured)');
    if (landscape !== rows.includes('Landscape')) fail('luts', id, '"landscape" flag disagrees with rows (Landscape)');
    if (portrait !== rows.includes('Portrait')) fail('luts', id, '"portrait" flag disagrees with rows (Portrait)');
    if (mono !== rows.includes('Mono')) fail('luts', id, '"mono" flag disagrees with rows (Mono)');
    return {
      category: reqString('luts', id, entry, 'category'),
      featured,
      id: reqString('luts', id, entry, 'id'),
      landscape,
      mono,
      name: reqString('luts', id, entry, 'name'),
      portrait,
      pro: optBool('luts', id, entry, 'pro'),
      rows,
      transform: validateLutTransform('luts', id, entry.transform),
    };
  });
  const featuredOrder = reqStringArray('luts', '(file)', file, 'featuredOrder');
  const byId = new Map(entries.map((e) => [e.id, e]));
  const featuredIds = new Set(entries.filter((e) => e.featured).map((e) => e.id));
  if (featuredOrder.length !== featuredIds.size) {
    fail('luts', '(file)', `"featuredOrder" has ${featuredOrder.length} ids but ${featuredIds.size} entries are featured`);
  }
  for (const fid of featuredOrder) {
    if (!byId.has(fid)) fail('luts', '(file)', `"featuredOrder" names unknown id "${fid}"`);
    if (!featuredIds.has(fid)) fail('luts', '(file)', `"featuredOrder" names "${fid}" which is not featured`);
  }
  for (const e of entries) {
    if (lifeSubcategories.includes(e.category)) continue;
    if (['Christmas', 'NEW', 'Hits', 'Landscape', 'Portrait'].includes(e.category)) continue;
    fail('luts', e.id, `unknown category "${e.category}" (not a Life sub-category or a top-level row)`);
  }
  const proRows = reqStringArray('luts', '(file)', file, 'proRows');
  checkRows('luts', '(file)', proRows, knownRows);
  return { entries, featuredOrder, lifeSubcategories, proRows };
}

/** Fonts. `file` / `source` / `stack` are computed values carried
 *  verbatim from the old `font()` helper (see the migration script). */
export function loadFontsCatalog(raw: unknown): FontJsonEntry[] {
  return loadCatalog<FontJsonEntry>('fonts', raw, (entry, index) => {
    const id = entryId(entry, index);
    if (!isRecord(entry)) fail('fonts', id, 'entry is not an object');
    return {
      category: reqString('fonts', id, entry, 'category'),
      family: reqString('fonts', id, entry, 'family'),
      fallback: reqString('fonts', id, entry, 'fallback'),
      file: reqString('fonts', id, entry, 'file'),
      id: reqString('fonts', id, entry, 'id'),
      license: reqString('fonts', id, entry, 'license'),
      source: reqString('fonts', id, entry, 'source'),
      stack: reqString('fonts', id, entry, 'stack'),
    };
  });
}

/** Text presets. `style` is the full computed TextStyle object
 *  (merged from `defaultTextStyle` + the preset patch). */
export function loadTextPresetsCatalog(raw: unknown): TextPresetJsonEntry[] {
  return loadCatalog<TextPresetJsonEntry>('text-presets', raw, (entry, index) => {
    const id = entryId(entry, index);
    if (!isRecord(entry)) fail('text-presets', id, 'entry is not an object');
    const style = entry.style;
    if (!isRecord(style)) fail('text-presets', id, 'missing or invalid "style" (expected an object)');
    return {
      category: reqString('text-presets', id, entry, 'category'),
      description: reqString('text-presets', id, entry, 'description'),
      id: reqString('text-presets', id, entry, 'id'),
      name: reqString('text-presets', id, entry, 'name'),
      style,
    };
  });
}

/** Avatars. `colors` is the gradient pair; the SVG generator stays
 *  in code (`src/lib/avatars.ts`). */
export function loadAvatarsCatalog(raw: unknown): AvatarJsonEntry[] {
  return loadCatalog<AvatarJsonEntry>('avatars', raw, (entry, index) => {
    const id = entryId(entry, index);
    if (!isRecord(entry)) fail('avatars', id, 'entry is not an object');
    const colors = reqStringArray('avatars', id, entry, 'colors');
    if (colors.length !== 2) fail('avatars', id, '"colors" must have exactly 2 entries');
    for (const c of colors) if (!/^#[0-9A-Fa-f]{6}$/.test(c)) fail('avatars', id, `"colors" entry "${c}" is not a #RRGGBB hex`);
    return { colors: colors as [string, string], id: reqString('avatars', id, entry, 'id'), name: reqString('avatars', id, entry, 'name') };
  });
}

// ---- Behaviour interpreters (data → code) ----

/** Interpret a declarative LUT transform into the `(r, g, b) => [r, g, b]`
 *  function `generateLut` takes. Kinds:
 *  - `affine`: out[i] = in[i] * scale[i] + offset[i] (most looks).
 *  - `lum`: out = luminance grey (pure mono — Vexora Mono).
 *  - `lum-affine`: out[i] = luminance * scale[i] + offset[i] (mono
 *    with a tint/contrast — Sepia Soft, Graphite, Silver Mono,
 *    Charcoal). Luminance uses the Rec. 709 weights, exactly as the
 *    old inline `lum()` helper did. */
export function interpretLutTransform(transform: LutTransformJson): (r: number, g: number, b: number) => [number, number, number] {
  if (transform.kind === 'affine') {
    const [sr, sg, sb] = transform.scale;
    const [or, og, ob] = transform.offset;
    return (r, g, b) => [r * sr + or, g * sg + og, b * sb + ob];
  }
  if (transform.kind === 'lum') {
    return (r, g, b) => {
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      return [l, l, l];
    };
  }
  const [sr, sg, sb] = transform.scale;
  const [or, og, ob] = transform.offset;
  return (r, g, b) => {
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return [l * sr + or, l * sg + og, l * sb + ob];
  };
}

/** Fill a sticker SVG template with a palette: `{c1}` → main,
 *  `{c2}` → accent, `{c3}` → dark. (String replacement, not regex —
 *  the placeholders contain no special characters.) */
export function resolveStickerSvg(template: string, palette: [string, string, string]): string {
  return template.replaceAll('{c1}', palette[0]).replaceAll('{c2}', palette[1]).replaceAll('{c3}', palette[2]);
}
