/**
 * v1.0.35 — overnight A-Z round (P17). Pins the finishing-wave fixes:
 * owner grant validation (B4), template chip categories (B5), Adjust
 * whites/blacks/brilliance render (G3), adjustment keyframes on ALL
 * fields in preview AND export (G14), freeze-frame insert (D5),
 * range clamping (D4), export range/bitrate options (G11), desktop
 * Text rail + AI text FX variants (G5/G6), panel Filter menu logic,
 * Electron window controls (B9), captions timeline lane, version.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import { APP_VERSION } from '../lib/updater';
import { SAMPLE_PROJECT, defaultAdjustment, type Keyframe, type VidoraProject } from '../schema/project';
import { OWNER_EMAIL, generateAccessKey, isValidEmail, parseAccessKey, setRegistryUrl } from '../lib/auth';
import { CATEGORY_CHIPS, chipMatches } from '../components/home/TemplatesPage';
import { allTemplates } from '../lib/templates';
import { applyAdjustmentToPixels, isAdjustmentIdentity } from '../lib/color';
import { ADJUSTMENT_KEYFRAME_FIELDS, adjustmentAtKeyframes } from '../lib/keyframes';
import { useProjectStore } from '../store/projectStore';
import { defaultExportOptions, estimateFileSizeBytes, exportRangeFor, exportSizeFor } from '../lib/exportEngine';
import { aiTextFxVariants } from '../lib/text';
import { PANEL_FILTER_OPTIONS, panelFilterMatches } from '../components/PanelShell';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');
const cloneSample = (): VidoraProject => JSON.parse(JSON.stringify(SAMPLE_PROJECT)) as VidoraProject;

describe('v1.0.35 owner grant validation (B4)', () => {
  it('rejects empty/invalid grant emails and bad day counts; no key is minted', async () => {
    await expect(generateAccessKey(OWNER_EMAIL, '', 'ultra', null)).rejects.toThrow('valid email');
    await expect(generateAccessKey(OWNER_EMAIL, '   ', 'ultra', null)).rejects.toThrow('valid email');
    await expect(generateAccessKey(OWNER_EMAIL, 'not-an-email', 'pro', 30)).rejects.toThrow('valid email');
    await expect(generateAccessKey(OWNER_EMAIL, 'a@b', 'pro', 30)).rejects.toThrow('valid email');
    await expect(generateAccessKey(OWNER_EMAIL, 'friend@example.com', 'pro', 0)).rejects.toThrow('whole number');
    await expect(generateAccessKey(OWNER_EMAIL, 'friend@example.com', 'pro', -3)).rejects.toThrow('whole number');
    await expect(generateAccessKey(OWNER_EMAIL, 'friend@example.com', 'pro', 1.5)).rejects.toThrow('whole number');
    await expect(generateAccessKey('friend@example.com', 'other@example.com', 'pro', null)).rejects.toThrow('Only the owner');
  });

  it('a valid grant still mints an email-bound key; email rule is shared', async () => {
    expect(isValidEmail(' Friend@Example.com ')).toBe(true);
    expect(isValidEmail('')).toBe(false);
    expect(isValidEmail('a b@example.com')).toBe(false);
    const key = await generateAccessKey(OWNER_EMAIL, 'Friend@Example.com', 'ultra', null);
    expect(key.startsWith('VIDORA-')).toBe(true);
    const payload = await parseAccessKey(key);
    expect(payload.e).toBe('friend@example.com');
    expect(payload.p).toBe('ultra');
    expect(payload.d).toBeNull();
  });

  it('registry URL must be a real http(s) URL or empty (B4)', () => {
    expect(() => setRegistryUrl('not-a-url')).toThrow('valid registry URL');
    expect(() => setRegistryUrl('ftp://example.com/grants.json')).toThrow('https://');
    expect(() => setRegistryUrl('https://drive.google.com/file/d/example/view')).not.toThrow();
    expect(() => setRegistryUrl('')).not.toThrow();
  });
});

describe('v1.0.35 template chip categories (B5)', () => {
  it('every chip returns a non-empty, distinct set of templates', () => {
    const all = allTemplates();
    expect(all.length).toBeGreaterThan(4000);
    const sets = new Map<string, string>();
    for (const chip of CATEGORY_CHIPS) {
      const matched = all.filter((t) => chipMatches(t, chip));
      expect(matched.length, `chip "${chip}" is empty`).toBeGreaterThan(0);
      const signature = matched.map((t) => t.id).sort().join('|');
      for (const [other, sig] of sets) {
        expect(signature, `chip "${chip}" duplicates "${other}"`).not.toBe(sig);
      }
      sets.set(chip, signature);
    }
    // The three chips that shipped empty in v1.0.34 now have content,
    // and Velocity is not just "For you" again.
    for (const chip of ['Relationship', 'Friendship', 'Family', 'Velocity']) {
      expect(sets.has(chip)).toBe(true);
    }
    expect(sets.get('Velocity')).not.toBe(sets.get('For you'));
  });
});

describe('v1.0.35 Adjust whites/blacks/brilliance render (G3)', () => {
  const gradient = () => new Uint8ClampedArray([
    16, 16, 16, 255, // near-black
    128, 96, 64, 255, // mid colour
    240, 240, 240, 255, // near-white
  ]);

  it('identity adjustment changes nothing; each new field breaks identity', () => {
    const base = defaultAdjustment();
    expect(isAdjustmentIdentity(base)).toBe(true);
    for (const field of ['whites', 'blacks', 'brilliance', 'contrast', 'highlights', 'shadows'] as const) {
      expect(isAdjustmentIdentity({ ...base, [field]: 0.5 }), field).toBe(false);
    }
    const px = gradient();
    applyAdjustmentToPixels(px, base, 3);
    expect([...px]).toEqual([...gradient()]);
  });

  it('whites lifts bright pixels most; blacks lifts dark pixels most', () => {
    const base = defaultAdjustment();
    const w = gradient();
    applyAdjustmentToPixels(w, { ...base, whites: 1 }, 3);
    expect(w[8]).toBeGreaterThan(240); // near-white brightened
    expect(w[8] - 240).toBeGreaterThan(w[0] - 16); // dark barely moves

    const b = gradient();
    applyAdjustmentToPixels(b, { ...base, blacks: 1 }, 3);
    expect(b[0]).toBeGreaterThan(16); // near-black lifted
    expect(b[0] - 16).toBeGreaterThan(b[8] - 240); // white barely moves

    const crush = gradient();
    applyAdjustmentToPixels(crush, { ...base, blacks: -1 }, 3);
    expect(crush[0]).toBeLessThan(16); // negative blacks crushes
  });

  it('brilliance lifts and saturates a mid colour pixel', () => {
    const base = defaultAdjustment();
    const px = gradient();
    applyAdjustmentToPixels(px, { ...base, brilliance: 1 }, 3);
    // Mid pixel (128,96,64): brighter overall and wider channel spread.
    expect(px[4] + px[5] + px[6]).toBeGreaterThan(128 + 96 + 64);
    expect(px[4] - px[6]).toBeGreaterThan(128 - 64);
  });
});

describe('v1.0.35 adjustment keyframes — all fields, preview and export (G14)', () => {
  it('adjustmentAtKeyframes interpolates EVERY adjustment field', () => {
    const base = defaultAdjustment();
    const keyframes: Keyframe[] = ADJUSTMENT_KEYFRAME_FIELDS.flatMap((field, i) => [
      { easing: 'linear' as const, id: `kf-${field}-a`, property: field, time: 0, value: 0 },
      { easing: 'linear' as const, id: `kf-${field}-b`, property: field, time: 2, value: (i + 1) / 100 },
    ]);
    const mid = adjustmentAtKeyframes(base, keyframes, 1) as unknown as Record<string, number>;
    ADJUSTMENT_KEYFRAME_FIELDS.forEach((field, i) => {
      expect(mid[field], field).toBeCloseTo((i + 1) / 200, 6);
    });
    // Before the first / after the last keyframe the end values hold.
    const end = adjustmentAtKeyframes(base, keyframes, 99) as unknown as Record<string, number>;
    expect(end.contrast).toBeCloseTo(0.01, 6);
    // Nothing keyframed -> the same object back (cheap skip for callers).
    expect(adjustmentAtKeyframes(base, [], 1)).toBe(base);
  });

  it('the compositor (shared by preview and export) evaluates all fields, not only brightness', () => {
    const src = read('src/lib/compositor.ts');
    expect(src).toContain('adjustmentAtKeyframes(clip.adjustment, clip.keyframes, localTime)');
    expect(src).toContain('cssFilterForAdjustment(adj)');
    expect(src).toContain('applyAdjustmentToPixels(img.data, adj, w)');
    expect(src).not.toContain('{ ...clip.adjustment, brightness: ev.brightness }');
  });
});

describe('v1.0.35 freeze-frame insert (D5)', () => {
  it('inserts a 3s frozen clip at the playhead and pushes the rest later', () => {
    const project = cloneSample(); // one 10s video clip at 0
    const store = useProjectStore.getState();
    store.openProject(project);
    useProjectStore.setState({ playhead: 4, selectedClipIds: ['clip-sample-1'] });
    useProjectStore.getState().freezeSelected();
    const clips = [...useProjectStore.getState().project!.tracks[0].clips].sort((a, b) => a.start - b.start);
    expect(clips).toHaveLength(3);
    expect(clips[0]).toMatchObject({ duration: 4, start: 0 });
    expect(clips[1].frozen).toBe(true);
    expect(clips[1]).toMatchObject({ duration: 3, start: 4 });
    expect(clips[1].name).toContain('(freeze frame)');
    expect(clips[2]).toMatchObject({ duration: 6, start: 7 });
    expect(useProjectStore.getState().selectedClipIds).toEqual([clips[1].id]);
  });

  it('freeze is video-only: a text clip is left untouched', () => {
    const project = cloneSample();
    project.tracks[0].clips[0].type = 'text';
    useProjectStore.getState().openProject(project);
    useProjectStore.setState({ playhead: 4, selectedClipIds: ['clip-sample-1'] });
    useProjectStore.getState().freezeSelected();
    expect(useProjectStore.getState().project!.tracks[0].clips).toHaveLength(1);
  });
});

describe('v1.0.35 range clamping (D4)', () => {
  it('in/out points and export range clamp to the project', () => {
    useProjectStore.getState().openProject(cloneSample()); // 10s
    const st = () => useProjectStore.getState();
    st().setInPoint(999);
    expect(st().inPoint).toBe(10);
    st().setOutPoint(60.67);
    expect(st().outPoint).toBe(10);
    st().setInPoint(-5);
    expect(st().inPoint).toBe(0);
    st().setExportRange({ end: 999, label: 'Clip', start: -2 });
    expect(st().exportRange).toMatchObject({ end: 10, start: 0 });
    st().setExportRange(null);
    expect(st().exportRange).toBeNull();
  });

  it('exportRangeFor clamps and never returns a negative span', () => {
    const project = cloneSample();
    const opts = defaultExportOptions();
    expect(exportRangeFor(project, opts)).toEqual({ duration: 10, end: 10, start: 0 });
    expect(exportRangeFor(project, { ...opts, rangeEnd: 999, rangeStart: -5 })).toEqual({ duration: 10, end: 10, start: 0 });
    expect(exportRangeFor(project, { ...opts, rangeEnd: 6, rangeStart: 2 })).toEqual({ duration: 4, end: 6, start: 2 });
    expect(exportRangeFor(project, { ...opts, rangeEnd: 3, rangeStart: 8 }).duration).toBe(0);
  });
});

describe('v1.0.35 export range/bitrate options (G11)', () => {
  it('defaults carry an audio bitrate; size estimate honours bitrate and span', () => {
    const opts = defaultExportOptions();
    expect(opts.audioBitrate).toBe(128_000);
    const low = estimateFileSizeBytes(10, { ...opts, audioBitrate: 64_000 });
    const high = estimateFileSizeBytes(10, { ...opts, audioBitrate: 320_000 });
    expect(high).toBeGreaterThan(low);
    // A 4s range estimates smaller than the full 10s at the same settings.
    expect(estimateFileSizeBytes(4, opts)).toBeLessThan(estimateFileSizeBytes(10, opts));
    // No audio -> bitrate makes no difference.
    expect(estimateFileSizeBytes(10, { ...opts, audioBitrate: 320_000, includeAudio: false }))
      .toBe(estimateFileSizeBytes(10, { ...opts, audioBitrate: 64_000, includeAudio: false }));
  });

  it('custom export size is evened and clamped', () => {
    const project = cloneSample();
    expect(exportSizeFor(project, 720, { height: 721, width: 1281 })).toEqual({ height: 722, width: 1282 });
    const huge = exportSizeFor(project, 720, { height: 99_999, width: 99_999 });
    expect(huge.width).toBeLessThanOrEqual(7680);
    expect(huge.height).toBeLessThanOrEqual(7680);
  });

  it('queue and native audio paths pass options through (WAV range export)', () => {
    expect(read('src/lib/exportQueue.ts')).toContain('exportAudioWav(project, onProgress, opts)');
    const native = read('src/lib/nativeExport.ts');
    expect(native).toContain('exportAudioWav(project, onProgress, options)');
    expect(native).toContain('exportRangeFor(project, options)');
  });
});

describe('v1.0.35 Text rail + AI text FX (G5/G6)', () => {
  it('desktop rail order is pinned in TextPanel', () => {
    const src = read('src/components/TextPanel.tsx');
    const labels = ['Add text', 'Yours', 'Text effects', 'Text template', 'Trending', 'Black Friday', 'Christmas', 'Classic'];
    let at = -1;
    for (const label of labels) {
      const next = src.indexOf(`label: '${label}'`);
      expect(next, label).toBeGreaterThan(at);
      at = next;
    }
    expect(src).toContain('Auto captions');
    expect(src).toContain('AI text FX');
  });

  it('AI text FX variants keep the words, are distinct and deterministic', () => {
    const variants = aiTextFxVariants('Hello Vexora');
    expect(variants).toHaveLength(8);
    expect(new Set(variants.map((v) => v.id)).size).toBe(8);
    for (const v of variants) {
      expect(v.style.content).toBe('Hello Vexora');
      expect(v.description).toContain('Hello Vexora');
    }
    expect(aiTextFxVariants('Hello Vexora')).toEqual(variants);
    // The current preset is never offered back as a "new" variant.
    const current = variants[0].id.replace('ai-fx-', '');
    expect(aiTextFxVariants('Hello Vexora', current).some((v) => v.id === variants[0].id)).toBe(false);
    // Empty text falls back to placeholder words instead of breaking.
    expect(aiTextFxVariants('  ')[0].style.content).toBe('Your text');
  });
});

describe('v1.0.35 panel Filter menu logic', () => {
  it('panelFilterMatches truth table + option list', () => {
    expect(PANEL_FILTER_OPTIONS.map((o) => o.id)).toEqual(['all', 'free', 'pro', 'favorites']);
    expect(panelFilterMatches('all', {})).toBe(true);
    expect(panelFilterMatches('all', { pro: true })).toBe(true);
    expect(panelFilterMatches('pro', { pro: true })).toBe(true);
    expect(panelFilterMatches('pro', { pro: false })).toBe(false);
    expect(panelFilterMatches('pro', {})).toBe(false);
    expect(panelFilterMatches('free', {})).toBe(true);
    expect(panelFilterMatches('free', { pro: true })).toBe(false);
    expect(panelFilterMatches('favorites', { favorite: true })).toBe(true);
    expect(panelFilterMatches('favorites', { favorite: false })).toBe(false);
  });
});

describe('v1.0.35 window controls + captions lane', () => {
  it('preload bridge, main-process handlers and Dashboard buttons agree', () => {
    const preload = read('electron/preload.cjs');
    expect(preload).toContain('window: {');
    expect(preload).toContain("minimise: () => ipcRenderer.send('vidora:window-minimise')");
    expect(preload).toContain("maximise: () => ipcRenderer.send('vidora:window-maximise')");
    expect(preload).toContain("close: () => ipcRenderer.send('vidora:window-close')");
    const main = read('electron/main.cjs');
    expect(main).toContain("ipcMain.on('vidora:window-minimise'");
    expect(main).toContain('win.minimize()');
    expect(main).toContain('win.isMaximized()');
    expect(main).toContain('win.unmaximize()');
    expect(main).toContain('win.maximize()');
    expect(main).toContain("ipcMain.on('vidora:window-close'");
    expect(main).toContain('setupWindowControls();');
    const dash = read('src/components/Dashboard.tsx');
    expect(dash).toContain('vidoraDesktop?.window');
    expect(dash).toContain('win.minimise?.()');
    expect(dash).toContain('win.maximise?.()');
    expect(dash).toContain('win.close?.()');
  });

  it('caption cues render as a timeline lane that seeks + opens Captions', () => {
    const src = read('src/components/TimelineShell.tsx');
    expect(src).toContain('data-testid="captions-lane"');
    expect(src).toContain('data-testid="caption-cue"');
    expect(src).toContain("setPlayhead(cue.start); setActiveTab('Captions')");
  });
});

describe('v1.0.35 version', () => {
  it('version pins agree on 1.0.35 and What’s new carries no rival brand name', () => {
    expect(pkg.version).toBe('1.0.35');
    expect(APP_VERSION).toBe('1.0.35');
    const help = read('src/components/HelpCenter.tsx');
    expect(help).toContain('What’s new in v1.0.35');
    expect(help).toContain('Vexora-Setup-1.0.35.exe');
    const block = help.slice(help.indexOf('const WHATS_NEW'), help.indexOf('];', help.indexOf('const WHATS_NEW')));
    expect(block).not.toContain('CapCut');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.35'");
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.35');
  });
});
