import fontsJson from '../data/fonts.json';
import { loadFontsCatalog } from './catalog';

/**
 * Open-license font catalog (Phase 5, SPEC N — N-FONTS).
 * 40 families, all SIL OFL 1.1 except JetBrains Mono (Apache-2.0).
 * `file` is the woff2 (latin subset, Regular 400) that `npm run build:assets`
 * downloads from the Google Fonts CSS API into `public/fonts/`.
 * The app loads them through `public/fonts/fonts.css` (@font-face rules)
 * and falls back to the system stack when a file is missing.
 * Family names are the fonts' own names; no third-party branding is used.
 *
 * The catalog lives in src/data/fonts.json (Phase 3) — `file`,
 * `source` and `stack` are stored as plain fields now (the old
 * `font()` builder derived them from id / family / fallback).
 */

export type FontCategory = 'Sans' | 'Serif' | 'Mono' | 'Display' | 'Handwriting';

export interface FontDef {
  category: FontCategory;
  family: string;
  fallback: string;
  file: string;
  id: string;
  license: string;
  source: string;
  /** CSS font-family stack used in the editor. */
  stack: string;
}

export const FONT_CATALOG: FontDef[] = loadFontsCatalog(fontsJson).map((f) => ({
  category: f.category as FontCategory,
  family: f.family,
  fallback: f.fallback,
  file: f.file,
  id: f.id,
  license: f.license,
  source: f.source,
  stack: f.stack,
}));

export const FONT_CATEGORIES: FontCategory[] = ['Sans', 'Serif', 'Mono', 'Display', 'Handwriting'];

export function fontDef(id: string): FontDef | undefined {
  return FONT_CATALOG.find((f) => f.id === id);
}

export function fontsByCategory(category: FontCategory): FontDef[] {
  return FONT_CATALOG.filter((f) => f.category === category);
}

export function searchFonts(query: string): FontDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return FONT_CATALOG;
  return FONT_CATALOG.filter((f) => f.family.toLowerCase().includes(q) || f.category.toLowerCase().includes(q));
}

/** The Google Fonts CSS API URL for one family (latin subset, weight 400). */
export function fontCssUrl(def: FontDef): string {
  return def.source;
}
