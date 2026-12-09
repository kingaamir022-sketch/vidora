import glslJson from '../data/glsl-effects.json';
import { loadGlslCatalog } from './catalog';

/**
 * GLSL effect catalog (Phase 5, SPEC N — E-FX).
 * 138 effects (62 original + 76 Phase 4, v1.0.19), each a real WebGL2
 * fragment shader body.
 * Every body is GLSL that assigns `vec3 o` from `vec3 c` (source colour),
 * `vec2 uv`, `u_time`, `u_p1`, `u_p2`, `u_res`, and the shared helpers
 * `vhash` / `vnoise` / `vblur4` (see `src/lib/glsl.ts` PRELUDE).
 * Names are Vexora originals — no reference effect names are copied.
 * `p1`/`p2` are the effect's sliders (defaults in `params`).
 *
 * The catalog lives in src/data/glsl-effects.json (Phase 3) — the
 * bodies are already plain strings, so they move verbatim. `rows`
 * is the CapCut row assignment per effect (`video` = the Effects
 * panel's Video tab, `body` = the Body tab); `pro` is the ◆ Pro
 * badge (the 12 Stylize effects, the Body "Pro" row).
 */

export type GlslCategory = 'Colour' | 'Light' | 'Distort' | 'Stylize' | 'Retro' | 'Motion';

export const GLSL_CATEGORIES: GlslCategory[] = ['Colour', 'Light', 'Distort', 'Stylize', 'Retro', 'Motion'];

export interface GlslParamDef {
  default: number;
  label: string;
  max: number;
  min: number;
  step: number;
}

export interface GlslEffectDef {
  body: string;
  category: GlslCategory;
  description: string;
  id: string;
  name: string;
  p1?: GlslParamDef;
  p2?: GlslParamDef;
  /** CapCut ◆ Pro badge on the tile (the Stylize / Body "Pro" row). */
  pro: boolean;
  /** CapCut row assignment: `video` = Video tab rows, `body` = Body tab rows. */
  rows: { body: string[]; video: string[] };
}

const loaded = loadGlslCatalog(glslJson);

export const GLSL_EFFECT_CATALOG: GlslEffectDef[] = loaded.entries.map((e) => ({
  body: e.body,
  category: e.category as GlslCategory,
  description: e.description,
  id: e.id,
  name: e.name,
  ...(e.p1 !== undefined ? { p1: e.p1 } : {}),
  ...(e.p2 !== undefined ? { p2: e.p2 } : {}),
  pro: e.pro,
  rows: e.rows,
}));

/** Nav rows that carry a ◆ Pro diamond (data-driven, from the JSON). */
export const GLSL_PRO_ROWS: readonly string[] = loaded.proRows;

export function glslEffectDef(id: string): GlslEffectDef | undefined {
  return GLSL_EFFECT_CATALOG.find((d) => d.id === id);
}

export function glslEffectsByCategory(category: GlslCategory): GlslEffectDef[] {
  return GLSL_EFFECT_CATALOG.filter((d) => d.category === category);
}

/** Search GLSL effects by name/category (case-insensitive substring). */
export function searchGlslEffects(query: string): GlslEffectDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return GLSL_EFFECT_CATALOG;
  return GLSL_EFFECT_CATALOG.filter((d) => d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q) || d.description.toLowerCase().includes(q));
}

/** Default params for a GLSL effect (p1/p2). */
export function defaultGlslParams(def: GlslEffectDef): Record<string, number> {
  const out: Record<string, number> = {};
  if (def.p1) out.p1 = def.p1.default;
  if (def.p2) out.p2 = def.p2.default;
  return out;
}
