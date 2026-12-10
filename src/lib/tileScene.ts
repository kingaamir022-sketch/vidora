/**
 * Photo-style tile scenes. v1.0.26 introduced original procedural
 * scenes for Effects / Filters / Transitions / Adjustment tiles,
 * music covers and Home project cards (CapCut tiles show photos with
 * the effect applied, reference #23/#25/#27). v1.0.28 (owner order:
 * "realistic videos lagin us hisab sy bnao") upgrades the artwork to
 * the photorealistic-style environments in realScene.ts — valley,
 * cityNight, ocean, mist, neon, desert and forest — with haze,
 * depth of field, grain and a cinematic grade. No cartoon faces, no
 * flat shapes, no binary images; everything stays text-pushable.
 */
import { realSceneCanvas } from './realScene';

/** Draw the seeded realistic scene into a fresh canvas. */
export function tileSceneCanvas(seed: string, w = 260, h = 260): HTMLCanvasElement {
  return realSceneCanvas(seed, w, h);
}

const dataUrlCache = new Map<string, string>();

/** The seeded scene as a cached PNG data URL (audio covers, etc.). */
export function tileSceneDataUrl(seed: string, w = 128, h = 128): string {
  const key = `${seed}|${w}x${h}`;
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const url = tileSceneCanvas(seed, w, h).toDataURL('image/png');
  dataUrlCache.set(key, url);
  return url;
}
