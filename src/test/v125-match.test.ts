import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SAMPLE_PROJECT, animationKindSchema, clipSchema, type Clip, type VidoraProject } from '../schema/project';
import { detectBeats } from '../lib/audio';
import { setClipSpeed, snapCandidates, splitClipAt, trimClip } from '../lib/timeline';
import { animationState, combinedAnimationState } from '../lib/keyframes';
import { graphemesOf, isPerLetterKind, letterAnimationState, letterProgress, PER_LETTER_KINDS } from '../lib/textAnim';
import { CAMERA_MOVES, cameraMoveKeyframes } from '../lib/aiTools';
import { BACKGROUND_CATALOG, BACKGROUND_CATEGORIES } from '../lib/backgrounds';
import { ANIM_BY_CATEGORY } from '../components/PropertiesPanel';
import glslJson from '../data/glsl-effects.json';
import { loadGlslCatalog } from '../lib/catalog';

/**
 * v1.0.25 (P10-MATCH) — match CapCut by checking, not guessing.
 * Beat markers, wipes + per-letter animations, AI movement
 * Dynamic/Soft/Zoom/Shake, backgrounds reachable, GLSL shader
 * improvements. Evidence: docs/behavior/P10-MATCH.md.
 */

function audioProject(beatMarkers: number[] = []): VidoraProject {
  const p = structuredClone(SAMPLE_PROJECT);
  const base = p.tracks[0].clips[0];
  const audio: Clip = {
    ...base,
    beatMarkers,
    duration: 10,
    id: 'clip-audio',
    name: 'Song',
    sourceDuration: 10,
    start: 2,
    type: 'audio',
  };
  p.tracks[0].clips = [audio];
  return p;
}

describe('J-BEAT — stored markers, Beats 1/2 density', () => {
  it('clip schema defaults beatMarkers to [] (old projects validate)', () => {
    const parsed = clipSchema.parse({ duration: 5, id: 'c1', name: 'A', start: 0, trackId: 't1', type: 'audio' });
    expect(parsed.beatMarkers).toEqual([]);
  });

  it('Beats 2 finds at least as many beats as Beats 1', () => {
    // Peaks with strong and weak onsets alternating.
    const peaks = Array.from({ length: 64 }, (_, i) => (i % 8 === 0 ? 1 : i % 4 === 0 ? 0.55 : 0.12));
    const b1 = detectBeats(peaks, 16, 1);
    const b2 = detectBeats(peaks, 16, 2);
    expect(b1.times.length).toBeGreaterThan(0);
    expect(b2.times.length).toBeGreaterThanOrEqual(b1.times.length);
    for (const t of b2.times) {
      expect(t).toBeGreaterThan(0.1);
      expect(t).toBeLessThan(15.9);
    }
  });

  it('split partitions beat markers and shifts the right half', () => {
    const next = splitClipAt(audioProject([1, 3, 5, 7]), 'clip-audio', 6); // offset 4
    const clips = next!.tracks[0].clips;
    expect(clips[0].beatMarkers).toEqual([1, 3]);
    expect(clips[1].beatMarkers).toEqual([1, 3]); // 5-4, 7-4
  });

  it('trim start shifts markers and drops out-of-span ones', () => {
    const next = trimClip(audioProject([0.5, 2, 5]), 'clip-audio', 'start', 1);
    expect(next!.tracks[0].clips[0].beatMarkers).toEqual([1, 4]);
  });

  it('trim end drops markers past the new end', () => {
    const next = trimClip(audioProject([1, 5, 9]), 'clip-audio', 'end', -3);
    expect(next!.tracks[0].clips[0].beatMarkers).toEqual([1, 5]);
  });

  it('speed change scales markers with the clip', () => {
    const next = setClipSpeed(audioProject([2, 4]), 'clip-audio', 2);
    const clip = next.tracks[0].clips[0];
    expect(clip.duration).toBe(5);
    expect(clip.beatMarkers).toEqual([1, 2]);
  });

  it('beat markers are snap candidates at absolute times', () => {
    const cands = snapCandidates(audioProject([1.5, 3]), 0);
    expect(cands).toContain(3.5); // start 2 + 1.5
    expect(cands).toContain(5);
  });
});

describe('text animations — wipes, per-axis, per-letter', () => {
  it('schema has 74 options (73 kinds + none) incl. 3 wipes and 21 per-letter kinds', () => {
    expect(animationKindSchema.options.length).toBe(74);
    expect(PER_LETTER_KINDS).toHaveLength(21);
    for (const k of ['wipe-left', 'wipe-right', 'wipe-up', ...PER_LETTER_KINDS]) {
      expect(animationKindSchema.options).toContain(k);
    }
  });

  it('every non-none kind sits in at least one Animation category', () => {
    const placed = new Set(Object.values(ANIM_BY_CATEGORY).flat());
    for (const k of animationKindSchema.options) {
      if (k === 'none') continue;
      expect(placed.has(k), k).toBe(true);
    }
  });

  it('slide direction is travel direction (slide-right starts left)', () => {
    expect(animationState('slide-right', 1, 0, 4, 'in').offsetX).toBeLessThan(0);
    expect(animationState('slide-left', 1, 0, 4, 'in').offsetX).toBeGreaterThan(0);
    expect(animationState('slide-up', 1, 0, 4, 'in').offsetY).toBeGreaterThan(0);
    expect(animationState('slide-down', 1, 0, 4, 'in').offsetY).toBeLessThan(0);
  });

  it('wipes reveal instead of sliding', () => {
    const mid = animationState('wipe-right', 1, 0.5, 4, 'in');
    expect(mid.revealX).toBeGreaterThan(0);
    expect(mid.revealX).toBeLessThan(1);
    expect(mid.offsetX).toBe(0);
    expect(animationState('wipe-left', 1, 0.5, 4, 'in').revealFromRight).toBe(true);
    expect(animationState('wipe-up', 1, 0.5, 4, 'in').revealY).toBeLessThan(1);
    expect(animationState('wipe-right', 1, 1, 4, 'in').revealX).toBe(1);
  });

  it('scale-x stretches only X; flip-y hinges only Y; blur blurs', () => {
    const sx = animationState('scale-x', 1, 0, 4, 'in');
    expect(sx.scaleX).toBeLessThan(0.2);
    expect(sx.scaleY).toBe(1);
    const fy = animationState('flip-y', 1, 0, 4, 'in');
    expect(fy.scaleY).toBeLessThan(0.2);
    expect(fy.scaleX).toBe(1);
    expect(fy.rotation).toBe(0);
    expect(animationState('blur', 1, 0, 4, 'in').blur).toBeGreaterThan(5);
    expect(animationState('blur', 1, 1, 4, 'in').blur).toBe(0);
  });

  it('combined state keeps the tighter reveal', () => {
    const s = combinedAnimationState({ duration: 1, kind: 'wipe-right' }, { duration: 1, kind: 'none' }, 0.5, 4);
    expect(s.revealX).toBeLessThan(1);
    expect(s.revealY).toBe(1);
  });

  it('per-letter progress staggers and settles for every letter', () => {
    expect(letterProgress(0, 0, 5)).toBe(0);
    expect(letterProgress(1, 4, 5)).toBe(1);
    expect(letterProgress(0.5, 0, 5)).toBeGreaterThan(letterProgress(0.5, 4, 5));
    for (const kind of PER_LETTER_KINDS) {
      expect(isPerLetterKind(kind)).toBe(true);
      const settled = letterAnimationState(kind, 1, 2, 5);
      expect(settled.opacity).toBe(1);
      expect(settled.offsetX).toBeCloseTo(0);
      expect(settled.offsetY).toBeCloseTo(0);
    }
  });

  it('typewriter reveals sequentially; karaoke highlights sequentially', () => {
    expect(letterAnimationState('letters-type', 0.1, 4, 5).opacity).toBe(0);
    expect(letterAnimationState('letters-type', 0.9, 0, 5).opacity).toBe(1);
    expect(letterAnimationState('letters-karaoke', 0.2, 4, 5).highlighted).toBe(false);
    expect(letterAnimationState('letters-karaoke', 1, 4, 5).highlighted).toBe(true);
    expect(letterAnimationState('letters-glitter', 0.5, 1, 5).sparkle).toBeGreaterThan(0);
  });

  it('graphemes split normally and refuse RTL/combining text', () => {
    expect(graphemesOf('Hello')).toEqual(['H', 'e', 'l', 'l', 'o']);
    expect(graphemesOf('مرحبا')).toBeNull();
    expect(graphemesOf('e\u0301')).toBeNull();
  });
});

describe('K-MOVEMENT — Dynamic/Soft/Zoom/Shake + scale/rotation/distance', () => {
  it('the four CapCut options exist in order', () => {
    expect(CAMERA_MOVES.map((m) => m.id)).toEqual(['dynamic', 'soft', 'zoom', 'shake']);
  });

  it('each move writes keyframes; amounts scale the result', () => {
    for (const m of CAMERA_MOVES) {
      const kfs = cameraMoveKeyframes(m.id, { distance: 0.5, rotation: 0.5, scale: 0.5 }, 4);
      expect(kfs.length, m.id).toBeGreaterThan(1);
    }
    const small = cameraMoveKeyframes('zoom', { scale: 0 }, 4);
    const big = cameraMoveKeyframes('zoom', { scale: 1 }, 4);
    const endScale = (kfs: typeof small) => kfs.filter((k) => k.property === 'scale').at(-1)!.value;
    expect(endScale(small)).toBe(1);
    expect(endScale(big)).toBeCloseTo(1.6);
    const shake = cameraMoveKeyframes('shake', { distance: 1, rotation: 1, scale: 0.5 }, 4);
    expect(shake.some((k) => k.property === 'rotation' && k.value !== 0)).toBe(true);
  });

  it('legacy move ids still work for old projects', () => {
    expect(cameraMoveKeyframes('zoom-in', 0.5, 4).length).toBe(2);
    expect(cameraMoveKeyframes('pan-left', 0.5, 4).length).toBe(2);
    expect(cameraMoveKeyframes('nope', 0.5, 4)).toEqual([]);
  });
});

describe('intentional-diff slots — backgrounds reachable, GLSL improved', () => {
  it('all 30 backgrounds sit in the 4 categories', () => {
    expect(BACKGROUND_CATALOG.length).toBe(30);
    for (const cat of BACKGROUND_CATEGORIES) {
      expect(BACKGROUND_CATALOG.filter((b) => b.category === cat).length).toBeGreaterThan(0);
    }
  });

  it('MediaBrowser no longer slices backgrounds to 8', () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
    const src = readFileSync(path.join(root, 'src/components/MediaBrowser.tsx'), 'utf8');
    expect(src).not.toContain('BACKGROUND_CATALOG.slice(0, 8)');
    expect(src).toContain('BACKGROUND_CATEGORIES.map');
  });

  it('improved shaders carry the new original code', () => {
    const glsl = loadGlslCatalog(glslJson);
    const byId = new Map(glsl.entries.map((e) => [e.id, e.body]));
    expect(byId.get('smear')).toContain('for (int i = -6');
    expect(byId.get('chroma-shift')).toContain('ghostR');
    expect(byId.get('sketch-pencil')).toContain('gy');
    expect(byId.get('comic-ink')).toContain('gy');
    expect(byId.get('crt-screen')).toContain('cuv');
    expect(byId.get('vhs-tape')).toContain('band');
    expect(byId.get('halftone-dots')).toContain('centre');
    expect(byId.get('star-burst')).toContain('spark');
    expect(byId.get('disco-lights')).toContain('ball');
    expect(byId.get('neon-silhouette')).toContain('flame');
  });
});
