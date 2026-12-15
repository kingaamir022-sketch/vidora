/**
 * v1.0.34 — A-Z CapCut completeness (P16). Pins: 73 distinct text
 * animations, multi-stem separation, speed curves rendering math,
 * compound tabs data model, new shortcuts, per-tile Pro rule, GLSL
 * body-row cleanup + mask dilation, colour match/correction/deflicker,
 * audio buffer mapping, template count 4,407, version 1.0.34, and the
 * HelpCenter accounts copy.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import { APP_VERSION } from '../lib/updater';
import { animationKindSchema, SAMPLE_PROJECT, type Clip, type VidoraProject } from '../schema/project';
import { ANIM_BY_CATEGORY } from '../components/PropertiesPanel';
import { animationState } from '../lib/keyframes';
import { PER_LETTER_KINDS, isPerLetterKind, letterAnimationState } from '../lib/textAnim';
import { STEM_KINDS, separateStems, stemRms } from '../lib/stems';
import { tileIsPro } from '../lib/tileLibrary';
import { speedCurveMultiplier, speedCurveSourceOffset, type SpeedCurveKind } from '../lib/speedCurve';
import { breakApartCompound, compoundInnerTracks, findClip, flattenSoundingClips, makeCompound } from '../lib/timeline';
import { useProjectStore } from '../store/projectStore';
import { DEFAULT_SHORTCUTS, SHORTCUT_ORDER, actionForCombo, eventToCombo } from '../lib/shortcuts';
import { TEXT_PRESET_PRO_CATEGORIES, TEXT_STYLE_PRESETS, isProTextPreset } from '../lib/text';
import { proContentUsed } from '../lib/proContent';
import { GLSL_EFFECT_CATALOG } from '../lib/glslEffects';
import { applyColorCorrectionPixels, applyColorMatchPixels, deflickerPixels } from '../lib/color';
import { AUDIO_BUFFER_SIZES, latencyHintForBufferSize } from '../lib/audioEngine';
import { allTemplates } from '../lib/templates';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');
const fakeProject = (): VidoraProject => JSON.parse(JSON.stringify(SAMPLE_PROJECT)) as VidoraProject;

function clipPatch(project: VidoraProject, patch: Partial<Clip>): VidoraProject {
  const p = fakeProject();
  void project;
  p.tracks[0].clips[0] = { ...p.tracks[0].clips[0], ...patch };
  return p;
}

describe('v1.0.34 text animations — 73 named kinds, each distinct', () => {
  const kinds = animationKindSchema.options.filter((k) => k !== 'none');

  it('exactly 73 kinds and categories cover all of them', () => {
    expect(kinds).toHaveLength(73);
    const covered = new Set(Object.values(ANIM_BY_CATEGORY).flat());
    for (const k of kinds) expect(covered.has(k), `${k} missing from ANIM_BY_CATEGORY`).toBe(true);
  });

  it('every whole-clip kind has a distinct motion signature', () => {
    const whole = kinds.filter((k) => !isPerLetterKind(k));
    const sigs = new Map<string, string>();
    for (const k of whole) {
      const sig = [0.15, 0.35, 0.55, 0.8]
        .map((t) => {
          const s = animationState(k, 1, t, 4, 'in');
          return [s.opacity, s.offsetX, s.offsetY, s.rotation, s.scaleX, s.scaleY, s.revealX, s.revealY, s.blur, s.revealFromRight ? 1 : 0]
            .map((v) => v.toFixed(3))
            .join(',');
        })
        .join('|');
      expect(sigs.has(sig), `${k} duplicates ${sigs.get(sig)}`).toBe(false);
      sigs.set(sig, k);
    }
    expect(sigs.size).toBe(whole.length);
  });

  it('every per-letter kind has a distinct letter signature; letters-blur blurs', () => {
    const sigs = new Set<string>();
    for (const k of PER_LETTER_KINDS) {
      const sig = [0.2, 0.45, 0.7]
        .map((t) => {
          const s = letterAnimationState(k, t, 1, 5);
          return [s.opacity, s.offsetX, s.offsetY, s.rotation, s.scaleX, s.scaleY, s.blur, s.sparkle, s.highlighted ? 1 : 0]
            .map((v) => v.toFixed(3))
            .join(',');
        })
        .join('|');
      expect(sigs.has(sig), `${k} duplicates another per-letter kind`).toBe(false);
      sigs.add(sig);
    }
    expect(letterAnimationState('letters-blur', 0.2, 0, 5).blur).toBeGreaterThan(0);
    expect(letterAnimationState('letters-blur', 1, 0, 5).blur).toBe(0);
  });
});

describe('v1.0.34 multi-stem separation (approximation, on-device)', () => {
  const sr = 44100;
  const tone = (freq: number, amp: number, secs = 0.5) => {
    const out = new Float32Array(Math.floor(sr * secs));
    for (let i = 0; i < out.length; i += 1) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / sr);
    return out;
  };
  const mix = (...parts: Float32Array[]) => {
    const out = new Float32Array(parts[0].length);
    for (const part of parts) for (let i = 0; i < out.length; i += 1) out[i] += part[i];
    return out;
  };

  it('bass stem captures a centred 60 Hz tone, vocals stem rejects it', () => {
    const signal = tone(60, 0.8);
    const stems = separateStems(signal, signal, sr);
    expect(stemRms(stems.bass)).toBeGreaterThan(stemRms(signal) * 0.5);
    expect(stemRms(stems.vocals)).toBeLessThan(stemRms(stems.bass) * 0.5);
  });

  it('vocals stem captures centred 800 Hz; instruments captures wide content', () => {
    const centre = tone(800, 0.6);
    const wide = tone(1200, 0.6);
    const left = mix(centre, wide);
    const right = mix(centre, wide.map((v) => -v) as Float32Array);
    const stems = separateStems(left, right, sr);
    expect(stemRms(stems.vocals)).toBeGreaterThan(0.15);
    expect(stemRms(stems.instruments)).toBeGreaterThan(0.15);
  });

  it('drums stem emphasises transients over a sustained tone; mono works', () => {
    const sustained = tone(400, 0.5);
    const hits = new Float32Array(sustained.length);
    for (let start = 0; start < hits.length; start += Math.floor(sr / 4)) {
      for (let i = 0; i < 600 && start + i < hits.length; i += 1) {
        hits[start + i] += 0.9 * Math.exp(-i / 90) * Math.sin((2 * Math.PI * 180 * i) / sr);
      }
    }
    const hitStems = separateStems(hits, null, sr);
    const toneStems = separateStems(sustained, null, sr);
    expect(stemRms(hitStems.drums)).toBeGreaterThan(stemRms(toneStems.drums));
    for (const kind of STEM_KINDS) expect(hitStems[kind].length).toBe(hits.length);
  });
});

describe('v1.0.34 speed curves render (pacing changes, length preserved)', () => {
  const curves: SpeedCurveKind[] = ['montage', 'hero', 'bullet', 'jump-cut', 'flash-in', 'flash-out', 'custom'];

  it('every curve consumes exactly duration × speed', () => {
    for (const kind of curves) {
      expect(speedCurveSourceOffset(kind, 4, 4, 2)).toBeCloseTo(8, 1);
      expect(speedCurveSourceOffset(kind, 0, 4, 2)).toBe(0);
    }
    expect(speedCurveSourceOffset('none', 2, 4, 2)).toBe(4);
  });

  it('midpoint pacing differs per preset and multiplier mean is ~1', () => {
    const quarters = curves.map((k) => speedCurveSourceOffset(k, 1, 4, 1));
    // custom intentionally plays the Hero shape, so 6 distinct of 7.
    expect(new Set(quarters.map((m) => m.toFixed(2))).size).toBeGreaterThanOrEqual(5);
    for (const kind of curves) {
      let sum = 0;
      for (let i = 0; i < 200; i += 1) sum += speedCurveMultiplier(kind, (i + 0.5) / 200);
      expect(sum / 200).toBeCloseTo(1, 1);
    }
    // Flash-in is ahead of linear at the quarter point; bullet lags mid-clip.
    expect(speedCurveSourceOffset('flash-in', 1, 4, 1)).toBeGreaterThan(1);
    expect(speedCurveMultiplier('bullet', 0.5)).toBeLessThan(0.5);
  });
});

describe('v1.0.34 compound tabs data model', () => {
  function twoClipProject(): { project: VidoraProject; ids: string[] } {
    const p = fakeProject();
    const base = p.tracks[0].clips[0];
    const a: Clip = { ...structuredClone(base), duration: 3, id: 'clip-a', name: 'A', start: 2, trackId: p.tracks[0].id, type: 'video' };
    const b: Clip = { ...structuredClone(base), duration: 2, id: 'clip-b', name: 'B', src: 'blob:b', start: 5, trackId: p.tracks[0].id, type: 'audio' };
    p.tracks[0].clips = [a, b];
    return { ids: ['clip-a', 'clip-b'], project: p };
  }

  it('makeCompound preserves inner clips normalised to compound start', () => {
    const { ids, project } = twoClipProject();
    const next = makeCompound(project, ids, 'Compound test');
    expect(next).not.toBeNull();
    const compound = next!.tracks[0].clips.find((c) => c.isCompound);
    expect(compound).toBeDefined();
    expect(compound!.start).toBe(2);
    expect(compound!.duration).toBe(5);
    const inner = compoundInnerTracks(compound!);
    const innerClips = inner.flatMap((t) => t.clips);
    expect(innerClips.map((c) => c.name).sort()).toEqual(['A', 'B']);
    expect(innerClips.find((c) => c.name === 'A')!.start).toBe(0);
    expect(innerClips.find((c) => c.name === 'B')!.start).toBe(3);
  });

  it('breakApartCompound restores inner clips at the compound offset; old compounds return null', () => {
    const { ids, project } = twoClipProject();
    const next = makeCompound(project, ids, 'Compound test')!;
    const compound = next.tracks[0].clips.find((c) => c.isCompound)!;
    const broken = breakApartCompound(next, compound.id);
    expect(broken).not.toBeNull();
    const restored = broken!.tracks.flatMap((t) => t.clips);
    expect(restored.some((c) => c.isCompound)).toBe(false);
    expect(restored.find((c) => c.name === 'A')!.start).toBe(2);
    expect(restored.find((c) => c.name === 'B')!.start).toBe(5);
    const old = clipPatch(project, { compoundTracks: undefined, isCompound: true });
    expect(breakApartCompound(old, old.tracks[0].clips[0].id)).toBeNull();
    expect(breakApartCompound(project, 'clip-a')).toBeNull();
  });

  it('flattenSoundingClips expands compound inner audio with offset, skips disabled', () => {
    const { ids, project } = twoClipProject();
    const next = makeCompound(project, ids, 'Compound test')!;
    const flat = flattenSoundingClips(next);
    const b = flat.find((f) => f.clip.name === 'B');
    expect(b).toBeDefined();
    expect(b!.clip.start).toBe(5);
    const disabled = structuredClone(next);
    const compound = disabled.tracks[0].clips.find((c) => c.isCompound)!;
    const inner = compoundInnerTracks(compound);
    inner[0].clips = inner[0].clips.map((c) => (c.name === 'B' ? { ...c, disabled: true } : c));
    compound.compoundTracks = inner as unknown as Record<string, unknown>[];
    expect(flattenSoundingClips(disabled).some((f) => f.clip.name === 'B')).toBe(false);
  });

  it('store open/edit/close reflects edits back and recomputes duration', () => {
    const { ids, project } = twoClipProject();
    const withCompound = makeCompound(project, ids, 'Compound test')!;
    const compound = withCompound.tracks[0].clips.find((c) => c.isCompound)!;
    const store = useProjectStore.getState();
    store.openProject(withCompound);
    useProjectStore.getState().openCompound(compound.id);
    expect(useProjectStore.getState().compoundStack).toHaveLength(1);
    const innerClip = useProjectStore.getState().project!.tracks[0].clips[0];
    useProjectStore.setState((s) => ({
      project: {
        ...s.project!,
        tracks: s.project!.tracks.map((t) => ({
          ...t,
          clips: t.clips.map((c) => (c.id === innerClip.id ? { ...c, duration: 9 } : c)),
        })),
      },
    }));
    useProjectStore.getState().closeCompound();
    const after = useProjectStore.getState();
    expect(after.compoundStack).toHaveLength(0);
    const closed = findClip(after.project!, compound.id)!.clip;
    expect(closed.duration).toBeGreaterThanOrEqual(9);
    expect(compoundInnerTracks(closed).flatMap((t) => t.clips).some((c) => c.duration === 9)).toBe(true);
  });
});

describe('v1.0.34 shortcuts', () => {
  it('CapCut bindings exist, are unique, and resolve from combos', () => {
    expect(DEFAULT_SHORTCUTS.shuttleLeft).toBe('j');
    expect(DEFAULT_SHORTCUTS.shuttleStop).toBe('k');
    expect(DEFAULT_SHORTCUTS.shuttleRight).toBe('l');
    expect(DEFAULT_SHORTCUTS.selectMode).toBe('a');
    expect(DEFAULT_SHORTCUTS.splitMode).toBe('b');
    expect(DEFAULT_SHORTCUTS.selectLeftward).toBe('[');
    expect(DEFAULT_SHORTCUTS.selectRightward).toBe(']');
    expect(DEFAULT_SHORTCUTS.toggleClipActive).toBe('v');
    expect(DEFAULT_SHORTCUTS.toggleKeyframePanel).toBe('alt+k');
    expect(DEFAULT_SHORTCUTS.makeCompound).toBe('alt+g');
    expect(DEFAULT_SHORTCUTS.breakCompound).toBe('alt+shift+g');
    expect(DEFAULT_SHORTCUTS.exportProject).toBe('ctrl+e');
    const combos = SHORTCUT_ORDER.map((a) => DEFAULT_SHORTCUTS[a]);
    expect(new Set(combos).size).toBe(combos.length);
    expect(actionForCombo(DEFAULT_SHORTCUTS, 'j')).toBe('shuttleLeft');
    expect(actionForCombo(DEFAULT_SHORTCUTS, 'alt+k')).toBe('toggleKeyframePanel');
    expect('moveTool' in DEFAULT_SHORTCUTS).toBe(false);
    // Alt+Shift+G must normalise to the stored 'alt+shift+g' order.
    const ev = { altKey: true, ctrlKey: false, key: 'G', metaKey: false, shiftKey: true } as KeyboardEvent;
    expect(eventToCombo(ev)).toBe('alt+shift+g');
    expect(actionForCombo(DEFAULT_SHORTCUTS, eventToCombo(ev))).toBe('breakCompound');
  });

  it('store shuttle accelerates, reverses, stops; adjacent select and V toggle work', () => {
    const { project } = (() => {
      const p = fakeProject();
      const base = p.tracks[0].clips[0];
      p.tracks[0].clips = [
        { ...structuredClone(base), duration: 2, id: 'c1', name: 'One', start: 0, trackId: p.tracks[0].id },
        { ...structuredClone(base), duration: 2, id: 'c2', name: 'Two', start: 2, trackId: p.tracks[0].id },
      ];
      return { project: p };
    })();
    useProjectStore.getState().openProject(project);
    const st = () => useProjectStore.getState();
    st().shuttle(1);
    expect(st().shuttleRate).toBe(1);
    st().shuttle(1);
    expect(st().shuttleRate).toBe(2);
    st().shuttle(-1);
    expect(st().shuttleRate).toBe(-1);
    st().shuttle(0);
    expect(st().shuttleRate).toBe(0);
    expect(st().playing).toBe(false);
    st().selectClip('c1');
    st().selectAdjacentClip(1);
    expect(st().selectedClipIds).toEqual(['c2']);
    st().selectAdjacentClip(-1);
    expect(st().selectedClipIds).toEqual(['c1']);
    st().toggleSelectedClipActive();
    expect(findClip(st().project!, 'c1')!.clip.disabled).toBe(true);
    st().toggleSelectedClipActive();
    expect(findClip(st().project!, 'c1')!.clip.disabled).toBe(false);
    const before = findClip(st().project!, 'c1')!.clip.volume;
    st().adjustSelectedVolume(6);
    expect(findClip(st().project!, 'c1')!.clip.volume).toBeGreaterThan(before);
    st().copyAttributes();
    st().selectClip('c2');
    st().pasteAttributes();
    expect(findClip(st().project!, 'c2')!.clip.volume).toBeCloseTo(findClip(st().project!, 'c1')!.clip.volume, 5);
  });
});

describe('v1.0.34 per-tile Pro rule (ASSUMED, consistent)', () => {
  it('text presets: decorative categories Pro, everyday free', () => {
    for (const preset of TEXT_STYLE_PRESETS) {
      expect(preset.pro).toBe(TEXT_PRESET_PRO_CATEGORIES.includes(preset.category));
      expect(isProTextPreset(preset)).toBe(preset.pro);
    }
    expect(TEXT_STYLE_PRESETS.some((p) => p.pro)).toBe(true);
    expect(TEXT_STYLE_PRESETS.some((p) => !p.pro)).toBe(true);
  });

  it('proContentUsed detects Pro text preset, incl. inside a compound; free preset ignored', () => {
    const pro = TEXT_STYLE_PRESETS.find((p) => p.pro)!;
    const free = TEXT_STYLE_PRESETS.find((p) => !p.pro && !tileIsPro(`text:${p.id}`, p.pro || undefined))!;
    expect(proContentUsed(clipPatch(fakeProject(), { textPresetId: pro.id }))).toContain(pro.name);
    expect(proContentUsed(clipPatch(fakeProject(), { textPresetId: free.id }))).not.toContain(free.name);
    const p = fakeProject();
    const base = p.tracks[0].clips[0];
    const innerTrack = { ...structuredClone(p.tracks[0]), clips: [{ ...structuredClone(base), id: 'inner-1', textPresetId: pro.id }] };
    p.tracks[0].clips = [{ ...structuredClone(base), compoundTracks: [innerTrack] as unknown as Record<string, unknown>[], id: 'comp-1', isCompound: true }];
    expect(proContentUsed(p)).toContain(pro.name);
  });
});

describe('v1.0.34 GLSL leftovers', () => {
  it('no pure Colour grade pads Body rows (warm-glow excepted); every effect reachable', () => {
    for (const def of GLSL_EFFECT_CATALOG) {
      expect(def.rows.body.length + def.rows.video.length, `${def.id} unreachable`).toBeGreaterThan(0);
      if (def.category === 'Colour' && def.id !== 'warm-glow') {
        expect(def.rows.body, `${def.id} still pads Body`).toEqual([]);
      }
    }
  });

  it('body mask is dilated in the shader so glow/stroke art is not clipped', () => {
    const src = read('src/lib/glsl.ts');
    expect(src).toContain('maskAmt = max(maskAmt, texture2D(u_mask');
    expect(src).toContain('dilated');
  });
});

describe('v1.0.34 colour match / correction / deflicker', () => {
  const frame = (r: number, g: number, b: number, n = 100) => {
    const px = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i += 1) {
      px[i * 4] = r; px[i * 4 + 1] = g; px[i * 4 + 2] = b; px[i * 4 + 3] = 255;
    }
    return px;
  };

  it('color match neutralises a red cast (grey-world)', () => {
    const px = frame(200, 100, 100);
    applyColorMatchPixels(px);
    expect(Math.abs(px[0] - px[1])).toBeLessThan(30);
    expect(Math.abs(px[0] - px[2])).toBeLessThan(30);
  });

  it('color correction stretches flat levels', () => {
    const px = new Uint8ClampedArray(200 * 4);
    for (let i = 0; i < 200; i += 1) {
      const v = i < 100 ? 90 : 160;
      px[i * 4] = v; px[i * 4 + 1] = v; px[i * 4 + 2] = v; px[i * 4 + 3] = 255;
    }
    applyColorCorrectionPixels(px);
    expect(px[0]).toBeLessThan(90);
    expect(px[199 * 4]).toBeGreaterThan(160);
  });

  it('deflicker pulls mean luminance toward mid-grey both ways', () => {
    const dark = frame(60, 60, 60);
    deflickerPixels(dark);
    expect(dark[0]).toBeGreaterThan(60);
    const bright = frame(210, 210, 210);
    deflickerPixels(bright);
    expect(bright[0]).toBeLessThan(210);
  });
});

describe('v1.0.34 audio buffer size has a real consumer', () => {
  it('mapping: small = interactive, mid = balanced, large = playback', () => {
    expect(latencyHintForBufferSize(256)).toBe('interactive');
    expect(latencyHintForBufferSize(512)).toBe('interactive');
    expect(latencyHintForBufferSize(1024)).toBe('balanced');
    expect(latencyHintForBufferSize(2048)).toBe('playback');
    expect(latencyHintForBufferSize(4096)).toBe('playback');
    expect([...AUDIO_BUFFER_SIZES]).toEqual([256, 512, 1024, 2048, 4096]);
    expect(read('src/lib/audioEngine.ts')).toContain('latencyHint: latencyHintForBufferSize(this.bufferSize)');
    // v1.0.36: the invented Audio buffer size UI was removed from
    // Settings; the engine keeps its stored default.
    expect(read('src/components/SettingsDialog.tsx')).not.toContain('Audio buffer size');
  });
});

describe('v1.0.34 version, templates, help copy', () => {
  it('version pins agree on 1.0.46', () => {
    expect(pkg.version).toBe('1.0.46');
    expect(APP_VERSION).toBe('1.0.46');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.46'");
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.46');
  });

  it('templates total 4,407 (73 text anims × 7 grew the generator)', () => {
    expect(allTemplates()).toHaveLength(4407);
  });

  it('HelpCenter: accounts described honestly, stale copy gone', () => {
    const src = read('src/components/HelpCenter.tsx');
    expect(src).toContain('What’s new in v1.0.46');
    expect(src).not.toContain('Vexora-Setup-');
    expect(src).not.toContain('There are no accounts');
    expect(src).toContain('accounts are local to this PC');
    expect(src).toContain('Muhammad Aamir');
    expect(src).toContain('Shift+Z');
    expect(src).not.toContain('Shift+F');
  });

  it('dead controls are wired (no not-built labels left in the fixed spots)', () => {
    expect(read('src/components/TimelineShell.tsx')).not.toContain('not built yet');
    expect(read('src/components/ColorPanel.tsx')).not.toContain('not available in this build');
    expect(read('src/components/AIToolsPanel.tsx')).not.toContain('Multi-stem separation (drums, bass…) is not in this build');
    expect(read('src/components/PropertiesPanel.tsx')).not.toContain('variable-speed playback is not rendered');
  });
});
