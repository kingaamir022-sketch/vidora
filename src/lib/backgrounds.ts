import backgroundsJson from '../data/backgrounds.json';
import { loadBackgroundsCatalog } from './catalog';

/**
 * Procedural backgrounds (Phase 5, SPEC N — N-BACKGROUNDS).
 * 30 original full-frame SVG backgrounds: gradients, patterns, grain &
 * dust, and frames. Rendered as sticker clips (category 'Backgrounds')
 * that fill the canvas — see `src/lib/compositor.ts` background branch.
 * All artwork is generated here; no stock images or copied designs.
 *
 * The catalog lives in src/data/backgrounds.json (Phase 3) as final
 * SVG strings (viewBox 320x180) — the old gradient/pattern builder
 * helpers are gone; the migration stored the exact SVG each builder
 * produced, verified byte-identical against the pre-Phase-3 catalog.
 */

export type BackgroundCategory = 'Gradients' | 'Patterns' | 'Grain & Dust' | 'Frames';

export const BACKGROUND_CATEGORIES: BackgroundCategory[] = ['Gradients', 'Patterns', 'Grain & Dust', 'Frames'];

export interface BackgroundDef {
  category: BackgroundCategory;
  description: string;
  id: string;
  name: string;
  /** Full-frame SVG (viewBox 320x180). */
  svg: string;
}

export const BACKGROUND_CATALOG: BackgroundDef[] = loadBackgroundsCatalog(backgroundsJson).map((e) => ({
  category: e.category as BackgroundCategory,
  description: e.description,
  id: e.id,
  name: e.name,
  svg: e.svg,
}));

export function backgroundDef(id: string): BackgroundDef | undefined {
  return BACKGROUND_CATALOG.find((b) => b.id === id);
}

export function backgroundsByCategory(category: BackgroundCategory): BackgroundDef[] {
  return BACKGROUND_CATALOG.filter((b) => b.category === category);
}

export function searchBackgrounds(query: string): BackgroundDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return BACKGROUND_CATALOG;
  return BACKGROUND_CATALOG.filter((b) => b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q) || b.description.toLowerCase().includes(q));
}

/** Small preview thumbnail (data URL) for a background. */
export function backgroundThumbnail(def: BackgroundDef): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(def.svg)}`;
}
