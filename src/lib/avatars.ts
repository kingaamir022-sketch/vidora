import avatarsJson from '../data/avatars.json';
import { loadAvatarsCatalog } from './catalog';

/**
 * Original avatar portraits for the AI avatar tab (CapCut-fix 2026-11-25).
 * CapCut's avatar library shows portrait photos; Vidora ships no photos,
 * so these are original stylised portrait tiles — a gradient backdrop plus
 * a simple person silhouette — generated as inline SVG data URIs (no files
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

function avatarTileSvg(c1: string, c2: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="520" viewBox="0 0 400 520">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>` +
    `</linearGradient></defs>` +
    `<rect width="400" height="520" fill="url(#g)"/>` +
    `<circle cx="330" cy="70" r="90" fill="#ffffff" opacity="0.08"/>` +
    `<circle cx="55" cy="445" r="110" fill="#ffffff" opacity="0.06"/>` +
    `<circle cx="200" cy="200" r="70" fill="rgba(255,255,255,0.92)"/>` +
    `<rect x="180" y="252" width="40" height="52" rx="16" fill="rgba(255,255,255,0.92)"/>` +
    `<path d="M200 292c-85 0-145 60-145 145v83h290v-83c0-85-60-145-145-145z" fill="rgba(255,255,255,0.92)"/>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const AVATAR_TILES: AvatarTile[] = loaded.map((a) => ({
  id: a.id,
  name: a.name,
  src: avatarTileSvg(a.colors[0], a.colors[1]),
}));
