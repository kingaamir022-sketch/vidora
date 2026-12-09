import stickersJson from '../data/stickers.json';
import { loadStickersCatalog, resolveStickerSvg } from './catalog';

/**
 * Procedural sticker library (Phase 3, SPEC H — H-STICKER, H-SHAPE).
 * Every sticker is ORIGINAL inline SVG generated deterministically from
 * a base design × a palette — no third-party artwork, no copied sticker
 * art. 49 base designs × 8 palettes = 392 stickers.
 * Shapes (H-SHAPE) are separate entries whose fill colour is picked
 * when the shape is added.
 *
 * The base designs live in src/data/stickers.json (Phase 3) as
 * `svgTemplate` strings — the FULL <svg>…</svg> string with
 * {c1}/{c2}/{c3} placeholders for the palette colours (the old
 * `draw` functions are gone — the template is the same SVG the
 * function produced, with the colours replaced by placeholders;
 * the migration verified all 232 expanded SVGs byte-identical to
 * the pre-Phase-3 catalog, so the expansion does NOT wrap again).
 */

export type StickerCategory = 'Faces' | 'Arrows' | 'Shapes' | 'Badges' | 'Speech' | 'Nature' | 'Celebration' | 'Symbols' | 'Food';

export const STICKER_CATEGORIES: StickerCategory[] = ['Faces', 'Arrows', 'Shapes', 'Badges', 'Speech', 'Nature', 'Celebration', 'Symbols', 'Food'];

export interface StickerDef {
  category: StickerCategory;
  id: string;
  name: string;
  /** ◆ Pro diamond on the tile (from the base design's `pro`).
   * v1.0.25 (P10-MATCH): this is Vidora-original Pro marking in
   * CapCut's slot — CapCut tiles are image-only with no name/artwork
   * correspondence to Vidora originals, so per-tile attribution to
   * CapCut is impossible in principle. Cosmetic only, no gating. */
  pro: boolean;
  /** The base design's CapCut row assignment (copied at expansion). */
  rows: string[];
  svg: string;
}

type Palette = [string, string, string]; // main, accent, dark

export interface StickerBaseDef {
  category: StickerCategory;
  id: string;
  name: string;
  /** ◆ Pro diamond (the base's rows land in Vision Board /
   *  Pumpkin Spice — row badges are desktop-proven; tile-level
   *  marking is Vidora's own, see P10-MATCH). */
  pro: boolean;
  /** CapCut row assignment. */
  rows: string[];
  /** Inner SVG with {c1}/{c2}/{c3} placeholders for the palette. */
  svgTemplate: string;
}

const loaded = loadStickersCatalog(stickersJson);

export const STICKER_PALETTES: { colors: Palette; id: string; name: string }[] = loaded.palettes.map((p) => ({
  colors: p.colors as Palette,
  id: p.id,
  name: p.name,
}));

export const BASE_DESIGNS: StickerBaseDef[] = loaded.bases.map((b) => ({
  category: b.category as StickerCategory,
  id: b.id,
  name: b.name,
  pro: b.pro,
  rows: b.rows,
  svgTemplate: b.svgTemplate,
}));

/** Nav rows that carry a ◆ Pro diamond (data-driven, from the JSON). */
export const STICKER_PRO_ROWS: readonly string[] = loaded.proRows;

function wrapSvg(inner: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${inner}</svg>`;
}

/** Full procedural catalog: every base design in every palette.
 *  The `svgTemplate` already carries the <svg> wrapper (the
 *  migration stored the full string), so no extra wrap here. */
export const STICKER_CATALOG: StickerDef[] = BASE_DESIGNS.flatMap((base) =>
  STICKER_PALETTES.map((palette) => ({
    category: base.category,
    id: `${base.id}-${palette.id}`,
    name: `${base.name} · ${palette.name}`,
    pro: base.pro,
    rows: base.rows,
    svg: resolveStickerSvg(base.svgTemplate, palette.colors),
  })),
);

export function stickerById(id: string): StickerDef | undefined {
  return STICKER_CATALOG.find((s) => s.id === id);
}

export function stickersByCategory(category: StickerCategory): StickerDef[] {
  return STICKER_CATALOG.filter((s) => s.category === category);
}

/** Case-insensitive search over sticker name + category. */
export function searchStickers(query: string): StickerDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return STICKER_CATALOG;
  return STICKER_CATALOG.filter((s) => s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q));
}

// ---- GIPHY (v1.0.14, BUG-CF-105) ----
// CapCut's Stickers tab ends with an expandable GIPHY group (GIFs /
// Stickers). Vidora has no GIPHY account, so the GIF tiles are
// Vidora's own AI-library posters (original stills, never CapCut's
// art) and the GIPHY Sticker tiles are cut-outs from the procedural
// catalog above. Clicking a GIF adds its poster to the media library.

export interface GiphyGifDef {
  id: string;
  name: string;
  src: string;
  /** Search tags (local substring search over name + tags). */
  tags: string[];
}

/** Local substring search over GIF name + tags (Phase 5, v1.0.20).
 * Operates on a passed list so callers/tests never depend on the
 * catalog data having landed. */
export function searchGifs(query: string, list: GiphyGifDef[]): GiphyGifDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (g) => g.name.toLowerCase().includes(q) || (g.tags ?? []).some((t) => t.toLowerCase().includes(q)),
  );
}

export const GIPHY_GIFS: GiphyGifDef[] = loaded.gifs;

export function stickerBaseById(id: string): StickerBaseDef | undefined {
  return BASE_DESIGNS.find((b) => b.id === id);
}

// ---- Shapes (H-SHAPE) ----

export interface ShapeDef {
  description: string;
  id: string;
  name: string;
}

export const SHAPE_DEFS: ShapeDef[] = loaded.shapes;

const HEX_OK = /^#[0-9A-Fa-f]{6}$/;

/** Render a shape as inline SVG with the given fill colour. */
export function shapeSvg(shapeId: string, fill: string): string {
  const safe = HEX_OK.test(fill) ? fill : '#7C3AED';
  const inner =
    shapeId === 'rectangle'
      ? `<rect x="18" y="30" width="84" height="60" rx="6" fill="${safe}"/>`
      : shapeId === 'circle'
        ? `<circle cx="60" cy="60" r="42" fill="${safe}"/>`
        : shapeId === 'triangle'
          ? `<path d="M60 16 L104 100 H16 Z" fill="${safe}"/>`
        : shapeId === 'star'
          ? `<path d="M60 14 L74 46 L108 48 L82 70 L90 104 L60 86 L30 104 L38 70 L12 48 L46 46 Z" fill="${safe}"/>`
          : shapeId === 'heart'
            ? `<path d="M60 100 C20 72 14 40 34 26 C46 18 58 26 60 36 C62 26 74 18 86 26 C106 40 100 72 60 100 Z" fill="${safe}"/>`
            : shapeId === 'arrow'
              ? `<path d="M14 54 H78 V38 L106 60 L78 82 V66 H14 Z" fill="${safe}"/>`
              : shapeId === 'line'
                ? `<rect x="14" y="54" width="92" height="12" rx="6" fill="${safe}"/>`
                : shapeId === 'speech-bubble'
                  ? `<path d="M18 22 H102 V74 H62 L40 98 V74 H18 Z" fill="${safe}"/>`
                  : shapeId === 'badge'
                    ? `<circle cx="60" cy="52" r="34" fill="${safe}"/><circle cx="60" cy="52" r="14" fill="#FFFFFF"/>`
                    : `<rect x="16" y="16" width="88" height="88" rx="12" fill="none" stroke="${safe}" stroke-width="10"/>`;
  return wrapSvg(inner);
}
