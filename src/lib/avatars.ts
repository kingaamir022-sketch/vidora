import avatarsJson from '../data/avatars.json';
import { loadAvatarsCatalog } from './catalog';

/**
 * Original avatar portraits for the AI avatar tab (CapCut-fix 2026-11-25).
 * CapCut's avatar library shows portrait photos; Vexora ships no photos,
 * so these are original stylised portrait tiles — a studio backdrop plus
 * a detailed illustrated person (v1.0.26; was a white silhouette) —
 * generated as inline SVG data URIs (no files
 * to download, nothing copied). 24 tiles: Trending takes the first 12,
 * Marketing the last 12, Fashion model the middle 12.
 *
 * The tiles live in src/data/avatars.json (Phase 3) as name + gradient
 * pair; the SVG generator below is unchanged code.
 */
export interface AvatarTile {
  id: string;
  name: string;
  src: string;
}

const loaded = loadAvatarsCatalog(avatarsJson);

/** Tile names, in catalog order (kept exported for the migration
 *  script's reference — see scripts/migrate-catalogs-to-json.mts). */
export const NAMES: string[] = loaded.map((a) => a.name);

/** Gradient pairs — one per avatar, all distinct. */
export const PALETTES: [string, string][] = loaded.map((a) => a.colors as [string, string]);

// v1.0.26: detailed original portrait illustration per avatar (hair,
// face, clothing, studio backdrop) instead of a white silhouette on a
// flat gradient — CapCut's avatar library shows portrait photos.
const SKIN = ['#F2C29B', '#E8B08A', '#C68642', '#8D5524', '#FFDBAC'];
const HAIR = ['#2B2118', '#5B3427', '#92400E', '#171717', '#78350F', '#3B0764'];
const CLOTHING = ['#FFFFFF', '#FACC15', '#DB2777', '#0F766E', '#1E3A8A', '#DC2626'];

function avatarTileSvg(c1: string, c2: string, index: number): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(avatarTileSvgMarkup(c1, c2, index))}`;
}

/**
 * v1.0.30: the raw portrait SVG markup (no data-URI wrapper) — a
 * generated avatar template applies its avatar as a sticker clip, and
 * the renderer (`stickerElementFor`) expects raw SVG markup.
 */
export function avatarTileSvgMarkup(c1: string, c2: string, index: number): string {
  const skin = SKIN[index % SKIN.length];
  const hair = HAIR[index % HAIR.length];
  const clothing = CLOTHING[index % CLOTHING.length];
  const longHair = index % 3 !== 1;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="520" viewBox="0 0 400 520">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>` +
    `</linearGradient></defs>` +
    `<rect width="400" height="520" fill="url(#g)"/>` +
    `<circle cx="330" cy="70" r="90" fill="#ffffff" opacity="0.14"/>` +
    `<circle cx="55" cy="445" r="110" fill="#ffffff" opacity="0.1"/>` +
    `<path d="M78 520V210a122 122 0 0 1 244 0v310z" fill="#ffffff" opacity="0.22"/>` +
    (longHair
      ? `<ellipse cx="200" cy="268" rx="96" ry="150" fill="${hair}"/><rect x="104" y="268" width="192" height="190" fill="${hair}"/>`
      : `<ellipse cx="200" cy="196" rx="88" ry="96" fill="${hair}"/>`) +
    `<path d="M200 356c-92 0-152 62-152 164h304c0-102-60-164-152-164z" fill="${clothing}"/>` +
    `<rect x="178" y="292" width="44" height="74" rx="18" fill="${skin}"/>` +
    `<ellipse cx="200" cy="222" rx="64" ry="80" fill="${skin}"/>` +
    `<path d="M132 206a68 68 0 0 1 136 0c-22-34-44-46-68-46s-46 12-68 46z" fill="${hair}"/>` +
    `<path d="M158 224q14-9 28 0M214 224q14-9 28 0" stroke="rgba(40,24,16,0.85)" stroke-width="5" fill="none" stroke-linecap="round"/>` +
    `<ellipse cx="172" cy="240" rx="6" ry="8" fill="#2B2118"/><ellipse cx="228" cy="240" rx="6" ry="8" fill="#2B2118"/>` +
    `<path d="M200 246q7 16 0 24" stroke="rgba(120,72,40,0.7)" stroke-width="4" fill="none" stroke-linecap="round"/>` +
    `<ellipse cx="200" cy="288" rx="17" ry="8" fill="#E11D48"/>` +
    `<ellipse cx="152" cy="268" rx="15" ry="9" fill="#F472B6" opacity="0.4"/><ellipse cx="248" cy="268" rx="15" ry="9" fill="#F472B6" opacity="0.4"/>` +
    `<circle cx="134" cy="262" r="6" fill="#FACC15"/><circle cx="266" cy="262" r="6" fill="#FACC15"/>` +
    `</svg>`;
  return svg;
}

export const AVATAR_TILES: AvatarTile[] = loaded.map((a, i) => ({
  id: a.id,
  name: a.name,
  src: avatarTileSvg(a.colors[0], a.colors[1], i),
}));

/** v1.0.30: one avatar tile with its palette + index (for the raw-SVG
 *  markup a generated avatar template applies as a sticker clip). */
export function avatarTileById(id: string): { colors: [string, string]; id: string; index: number; name: string; src: string } | undefined {
  const index = loaded.findIndex((a) => a.id === id);
  if (index < 0) return undefined;
  const tile = AVATAR_TILES[index];
  const colors = loaded[index].colors as [string, string];
  return { colors, id: tile.id, index, name: tile.name, src: tile.src };
}
