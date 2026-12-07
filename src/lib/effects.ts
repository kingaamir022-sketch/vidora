import type { Effect } from '../schema/project';
import { defaultGlslParams, glslEffectDef, type GlslEffectDef } from './glslEffects';
import type { GlslEffectInstance } from './glsl';
import effectsJson from '../data/effects.json';
import toolsJson from '../data/filter-tools.json';
import { loadEffectsCatalog, type EffectJsonEntry } from './catalog';

// NOTE: the classic effects and the Filters "Tools" catalogs live in
// data files now — src/data/effects.json and src/data/filter-tools.json
// (Phase 3). The CSS formulas stay in code as the engine registry
// below (JSON cannot hold functions): an entry's `engine` key names
// one of these engines. A new effect that reuses an existing formula
// sets `engine` to that effect's id; a genuinely new formula needs a
// new registry entry here (and the entry's `engine` set to it).
//
// The segment model (v1.0.16): an effect is not a clip-wide flag — it
// lives on a segment on the track above its clip (see
// docs/behavior/E-FX-SEGMENT.md). These defs only describe the
// effect; the store owns the segments.

export interface EffectParamDef {
  default: number;
  label: string;
  max: number;
  min: number;
  step: number;
}

export interface EffectDef {
  css?: (params: Record<string, number>, intensity: number) => string;
  description: string;
  id: string;
  name: string;
  params: Record<string, EffectParamDef>;
  /** Pixel pipeline used instead of a CSS filter (blur, glow, …). */
  pixel?: 'pixelate' | 'vignette' | 'rgb-split' | 'glitch';
  /** CapCut ◆ Pro badge on the tile (evidence-backed only — see
   *  docs/behavior/P3-PRO.md). */
  pro: boolean;
  /** Classic effects: `{ video: [...] }` (CapCut video rows).
   *  Filter tools: the flat `['Tools']` list. */
  rows: { video: string[] } | string[];
}

type CssEngine = (params: Record<string, number>, intensity: number) => string;

function num(p: Record<string, number>, key: string, fallback: number): number {
  const v = p[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/** CSS engine registry — the formulas below are copied verbatim from
 *  the pre-Phase-3 defs (v1.0.17); the loader throws on an unknown
 *  `engine` key, and the suite asserts the exact CSS strings through
 *  this registry (effects.test.ts, v103-tools.test.ts). */
export const CSS_EFFECT_ENGINES: Record<string, CssEngine> = {
  blur: (p, i) => `blur(${(num(p, 'radius', 8) * i).toFixed(1)}px)`,
  brightness: (p, i) => `brightness(${(1 + num(p, 'amount', 0.3) * i).toFixed(2)})`,
  contrast: (p, i) => `contrast(${(1 + num(p, 'amount', 0.4) * i).toFixed(2)})`,
  glow: (p, i) => `drop-shadow(0 0 ${(num(p, 'radius', 12) * i).toFixed(0)}px rgba(124,58,237,0.9))`,
  grayscale: (_p, i) => `grayscale(${(i * 100).toFixed(0)}%)`,
  'hue-rotate': (p, i) => `hue-rotate(${(num(p, 'degrees', 90) * i).toFixed(0)}deg)`,
  invert: (_p, i) => `invert(${(i * 100).toFixed(0)}%)`,
  saturate: (p, i) => `saturate(${(1 + num(p, 'amount', 0.8) * i).toFixed(2)})`,
  sepia: (_p, i) => `sepia(${(i * 100).toFixed(0)}%)`,
  'tool-4k': (_p, i) => `contrast(${(1 + 0.08 * i).toFixed(2)}) saturate(${(1 + 0.1 * i).toFixed(2)}) brightness(${(1 + 0.02 * i).toFixed(2)})`,
  'tool-enhance': (_p, i) => `brightness(${(1 + 0.18 * i).toFixed(2)}) contrast(${(1 + 0.12 * i).toFixed(2)}) saturate(${(1 + 0.15 * i).toFixed(2)})`,
  'tool-hd-cam-2': (_p, i) => `contrast(${(1 + 0.15 * i).toFixed(2)}) saturate(${(1 + 0.2 * i).toFixed(2)})`,
  'tool-hd-pet': (_p, i) => `saturate(${(1 + 0.25 * i).toFixed(2)}) contrast(${(1 + 0.05 * i).toFixed(2)}) brightness(${(1 + 0.03 * i).toFixed(2)})`,
  'tool-hd-upscale': (_p, i) => `contrast(${(1 + 0.06 * i).toFixed(2)}) saturate(${(1 + 0.08 * i).toFixed(2)})`,
  'tool-night-view': (_p, i) => `brightness(${(1 + 0.28 * i).toFixed(2)}) saturate(${(1 + 0.3 * i).toFixed(2)}) contrast(${(1 + 0.08 * i).toFixed(2)})`,
  'tool-quality-restoration': (_p, i) => `brightness(${(1 + 0.05 * i).toFixed(2)}) contrast(${(1 + 0.1 * i).toFixed(2)}) saturate(${(1 + 0.05 * i).toFixed(2)})`,
  vivid: (_p, i) => `saturate(${(1 + 0.6 * i).toFixed(2)}) contrast(${(1 + 0.25 * i).toFixed(2)}) brightness(${(1 + 0.08 * i).toFixed(2)})`,
};

function toEffectDef(entry: EffectJsonEntry): EffectDef {
  return {
    description: entry.description,
    id: entry.id,
    name: entry.name,
    params: entry.params,
    ...(entry.engine !== undefined ? { css: CSS_EFFECT_ENGINES[entry.engine] } : {}),
    ...(entry.pixel !== undefined ? { pixel: entry.pixel } : {}),
    pro: entry.pro,
    rows: entry.rows,
  };
}

export const EFFECT_CATALOG: EffectDef[] = loadEffectsCatalog(effectsJson, CSS_EFFECT_ENGINES).map(toEffectDef);

export const TOOL_EFFECT_DEFS: EffectDef[] = loadEffectsCatalog(toolsJson, CSS_EFFECT_ENGINES, 'flat', ['Tools']).map(toEffectDef);

export function effectDef(id: string): EffectDef | undefined {
  return EFFECT_CATALOG.find((d) => d.id === id);
}

export function toolEffectDef(id: string): EffectDef | undefined {
  return TOOL_EFFECT_DEFS.find((d) => d.id === id);
}

export function anyEffectDef(id: string): EffectDef | GlslEffectDef | undefined {
  return effectDef(id) ?? toolEffectDef(id) ?? glslEffectDef(id);
}

export function defaultEffectParams(def: EffectDef | GlslEffectDef): Record<string, number> {
  if ('body' in def) return defaultGlslParams(def);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(def.params)) out[k] = v.default;
  return out;
}

export function effectParams(effect: Effect): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(effect.params)) if (typeof v === 'number') out[k] = v;
  return out;
}

/** Combined CSS filter string for all CSS-based effects on a clip. */
export function cssFilterForEffects(effects: Effect[]): string {
  const parts: string[] = [];
  for (const effect of effects) {
    const def = anyEffectDef(effect.name);
    if (def && 'css' in def && def.css) parts.push(def.css(effectParams(effect), effect.intensity));
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

/** Pixel-pipeline effects on a clip (applied in compositor order). */
export function pixelEffects(effects: Effect[]): { def: EffectDef; effect: Effect }[] {
  const out: { def: EffectDef; effect: Effect }[] = [];
  for (const effect of effects) {
    const def = anyEffectDef(effect.name);
    if (def && 'pixel' in def && def.pixel) out.push({ def, effect });
  }
  return out;
}

/** GLSL effects on a clip, as WebGL instances (compositor order).
 * Phase 7: `isBody` is true only for BODY-ONLY effects (Body tab rows,
 * no Video tab rows — the 12 true body effects). Dual-row effects stay
 * whole-frame: the clip does not record which tab they came from, so
 * whole-frame is the safe default for them. */
export function glslEffectInstances(effects: Effect[]): GlslEffectInstance[] {
  const out: GlslEffectInstance[] = [];
  for (const effect of effects) {
    const def = glslEffectDef(effect.name);
    if (!def) continue;
    const params = effectParams(effect);
    out.push({
      body: def.body,
      intensity: effect.intensity,
      isBody: def.rows.body.length > 0 && def.rows.video.length === 0,
      p1: typeof params.p1 === 'number' ? params.p1 : (def.p1?.default ?? 0),
      p2: typeof params.p2 === 'number' ? params.p2 : (def.p2?.default ?? 0),
    });
  }
  return out;
}

/** Deterministic glitch slice offsets for a frame (seeded by frame index). */
export function glitchSlices(frameIndex: number, height: number, amount: number): { dy: number; h: number; shift: number; y: number }[] {
  if (amount <= 0) return [];
  const slices: { dy: number; h: number; shift: number; y: number }[] = [];
  let seed = (frameIndex + 1) * 2654435761;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const count = Math.round(2 + amount * 8);
  for (let i = 0; i < count; i += 1) {
    const h = Math.max(4, Math.round(height * (0.02 + rand() * 0.08)));
    const y = Math.floor(rand() * Math.max(1, height - h));
    slices.push({ dy: y, h, shift: Math.round((rand() - 0.5) * 60 * amount), y });
  }
  return slices;
}

export function glslDef(id: string): GlslEffectDef | undefined {
  return glslEffectDef(id);
}

export { defaultGlslParams };
export type { GlslEffectDef, GlslEffectInstance };
