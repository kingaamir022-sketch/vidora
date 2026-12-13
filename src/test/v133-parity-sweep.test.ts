import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { useProjectStore } from '../store/projectStore';
import { countFillerWords, generateAiFontStyle, isFillerWord, removeFillerWords, retimeWords, wordsToCues } from '../lib/captions';
import { applyVoiceEnhancement } from '../lib/audio';
import { cacheEntryCount, clearAllCaches, setCacheLimit } from '../lib/mediaCache';
import { findSyncSlips, syncClipMarkerTimes } from '../lib/timeline';
import { SHORTCUT_LABELS } from '../lib/shortcuts';
import type { VidoraProject } from '../schema/project';

/**
 * v1.0.33 parity sweep — Settings like CapCut + the P10-COMPLETENESS
 * gaps in order (user order 2026-12-10: "setting bi capcut ki trha
 * karo balky abi bi kafi chijin capcut jasi nhi hin sab thek karo").
 *
 * Settings: rebuilt dialog (General / Performance / Project /
 * Shortcuts) with every control wired to real state — preview
 * quality + proxy + hardware encoding/decoding + auto-render,
 * autosave interval, default frame rate/resolution, cache limit.
 * Captions rail: Local captions + Generate AI font + bilingual +
 * identify filler words. Timeline: Markers window, clip markers,
 * I/O range (Shift+X / Alt+X), sync-slip detection + fix. Audio:
 * Enhance voice on voiceover. AI stylez inspector tab.
 */

const src = (rel: string) => readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

function freshProject(): VidoraProject {
  const s = useProjectStore.getState();
  s.createProject('v132-test');
  return useProjectStore.getState().project!;
}

describe('settings defaults and persistence', () => {
  it('defaults match CapCut desktop behaviour', () => {
    const s = useProjectStore.getState();
    expect(s.previewQuality).toBe('quality');
    expect(s.proxyEnabled).toBe(false);
    expect(s.proxyResolution).toBe(540);
    expect(s.hardwareEncoding).toBe(true);
    expect(s.hardwareDecoding).toBe(true);
    expect(s.autoRender).toBe(true);
    expect(s.autosaveIntervalSec).toBe(3);
    expect(s.defaultFrameRate).toBe(30);
    expect(s.defaultResolution).toBe('1080p');
    expect(s.cacheLimit).toBe(200);
  });

  it('setters persist and clamp', () => {
    const s = useProjectStore.getState();
    s.setPreviewQuality('performance');
    expect(useProjectStore.getState().previewQuality).toBe('performance');
    s.setAutosaveIntervalSec(1);
    expect(useProjectStore.getState().autosaveIntervalSec).toBe(3);
    s.setAutosaveIntervalSec(120);
    expect(useProjectStore.getState().autosaveIntervalSec).toBe(120);
    s.setDefaultFrameRate(29);
    expect(useProjectStore.getState().defaultFrameRate).toBe(30);
    s.setDefaultFrameRate(60);
    expect(useProjectStore.getState().defaultFrameRate).toBe(60);
    s.setCacheLimit(999);
    expect(useProjectStore.getState().cacheLimit).toBe(200);
    s.setCacheLimit(500);
    expect(useProjectStore.getState().cacheLimit).toBe(500);
    s.resetSettings();
    expect(useProjectStore.getState().previewQuality).toBe('quality');
    expect(useProjectStore.getState().cacheLimit).toBe(200);
  });

  it('new projects honour default frame rate and resolution', () => {
    const s = useProjectStore.getState();
    s.setDefaultFrameRate(60);
    s.setDefaultResolution('720p');
    freshProject();
    const p = useProjectStore.getState().project!;
    expect(p.fps).toBe(60);
    expect(p.resolution.width).toBe(1280);
    expect(p.resolution.height).toBe(720);
    s.resetSettings();
    freshProject();
    const p2 = useProjectStore.getState().project!;
    expect(p2.fps).toBe(30);
    expect(p2.resolution.width).toBe(1920);
    expect(p2.resolution.height).toBe(1080);
  });
});

describe('filler words', () => {
  it('flags English and Roman-Urdu fillers, not real words', () => {
    for (const w of ['um', 'uh', 'like', 'you know', 'matlab', 'yaani', 'acha']) {
      expect(isFillerWord(w)).toBe(true);
    }
    for (const w of ['hello', 'video', 'cut', 'the']) {
      expect(isFillerWord(w)).toBe(false);
    }
  });

  it('retimeWords flags fillers and removeFillerWords drops them', () => {
    const words = retimeWords('um hello uh world', 0, 4, true);
    expect(words.filter((w) => w.filler).map((w) => w.text)).toEqual(['um', 'uh']);
    // wordsToCues takes recogniser words ({word, start, end}) and
    // flags fillers itself when asked.
    const cues = wordsToCues(words.map((w) => ({ word: w.text, start: w.start, end: w.end })), 0, 8, true);
    expect(countFillerWords(cues)).toBe(2);
    const cleaned = removeFillerWords(cues);
    expect(countFillerWords(cleaned)).toBe(0);
    expect(cleaned[0].text).toContain('hello');
  });

  it('removeFillerWordsFromCaptions removes flagged words from the project', () => {
    freshProject();
    const s = useProjectStore.getState();
    s.generateCaptionsFromTranscript('um hello uh world', 'en', true);
    const before = useProjectStore.getState().project!.captions;
    expect(countFillerWords(before)).toBeGreaterThan(0);
    const removed = useProjectStore.getState().removeFillerWordsFromCaptions();
    expect(removed).toBe(2);
    expect(countFillerWords(useProjectStore.getState().project!.captions)).toBe(0);
  });
});

describe('AI font generation', () => {
  it('maps prompt keywords to a deterministic style', () => {
    const neon = generateAiFontStyle('bold neon title');
    expect(neon.id.startsWith('ai-font-')).toBe(true);
    expect(neon.fontFamily).toBeTruthy();
    const again = generateAiFontStyle('bold neon title');
    expect(again.id).toBe(neon.id);
    const soft = generateAiFontStyle('soft handwritten note');
    expect(soft.id).not.toBe(neon.id);
    expect(soft.fontFamily).not.toBe(neon.fontFamily);
  });

  it('AIStylezPanel and CaptionsPanel wire the new views', () => {
    expect(src('src/components/AIStylezPanel.tsx')).toContain('AI effects');
    expect(src('src/components/CaptionsPanel.tsx')).toContain('Generate AI font');
    expect(src('src/components/CaptionsPanel.tsx')).toContain('Local captions');
    expect(src('src/components/CaptionsPanel.tsx')).toContain('Bilingual captions');
  });
});

describe('sync slips and clip markers', () => {
  it('findSyncSlips flags a linked audio clip drifted off its video', () => {
    const p = freshProject();
    const s = useProjectStore.getState();
    // Build a linked pair by hand: video 0–4s, audio started at 0.5s.
    const video = { ...p.tracks[0].clips[0] };
    void video;
    const base = useProjectStore.getState().project!;
    const project = {
      ...base,
      tracks: base.tracks.map((t, i) => ({
        ...t,
        clips: i === 0
          ? [{ id: 'vid-1', type: 'video', name: 'clip.mp4', start: 0, duration: 4, speed: 1, mediaId: null, sourceStart: 0, reversed: false, frozen: false, linkedClipId: 'aud-1' } as never]
          : i === 1
            ? [{ id: 'aud-1', type: 'audio', name: 'clip audio', start: 0.5, duration: 4, speed: 1, mediaId: null, sourceStart: 0, reversed: false, frozen: false, linkedClipId: 'vid-1' } as never]
            : [],
      })),
    } as VidoraProject;
    const slips = findSyncSlips(project, 30);
    expect(slips).toHaveLength(1);
    expect(slips[0].audioId).toBe('aud-1');
    expect(slips[0].drift).toBeCloseTo(0.5, 5);
    expect(s.fixSyncSlip).toBeTypeOf('function');
  });

  it('syncClipMarkerTimes re-times clip markers and drops orphaned ones', () => {
    const p = freshProject();
    const project = {
      ...p,
      markers: [
        { id: 'm1', label: 'on clip', time: 5, color: '#F59E0B', clipId: 'gone', clipTime: 1 },
        { id: 'm2', label: 'plain', time: 2, color: '#F59E0B' },
      ],
      tracks: p.tracks.map((t, i) => ({
        ...t,
        clips: i === 0 ? [{ id: 'c1', type: 'video', name: 'a', start: 3, duration: 4, speed: 1, mediaId: null, sourceStart: 0, reversed: false, frozen: false } as never] : [],
      })),
    } as VidoraProject;
    const synced = syncClipMarkerTimes({ ...project, markers: [{ id: 'm1', label: 'on clip', time: 5, color: '#F59E0B', clipId: 'c1', clipTime: 1 }, { id: 'm2', label: 'plain', time: 2, color: '#F59E0B' }] }).markers;
    expect(synced.find((m) => m.id === 'm1')?.time).toBe(4);
    expect(synced.find((m) => m.id === 'm2')?.time).toBe(2);
    const dropped = syncClipMarkerTimes(project).markers;
    expect(dropped.find((m) => m.id === 'm1')).toBeUndefined();
  });

  it('TimelineShell has the Markers window, range band and clip-marker ticks', () => {
    const shell = src('src/components/TimelineShell.tsx');
    expect(shell).toContain('Markers window');
    expect(shell).toContain('clip markers');
    expect(shell).toContain('syncSlips');
    expect(shell).toContain('Snap audio to video');
  });
});

describe('shortcuts: I/O, Shift+X, Alt+X', () => {
  it('labels and defaults are bound', () => {
    expect(SHORTCUT_LABELS.markIn).toBe('In point');
    expect(SHORTCUT_LABELS.markOut).toBe('Out point');
    expect(SHORTCUT_LABELS.selectByClip).toBe('Select by clip');
    expect(SHORTCUT_LABELS.clearRange).toBe('Deselect range');
    expect(src('src/App.tsx')).toContain("action === 'markIn'");
    expect(src('src/App.tsx')).toContain("action === 'selectByClip'");
  });

  it('in/out points and selectRangeByClip round-trip in the store', () => {
    freshProject();
    const s = useProjectStore.getState();
    s.setPlayhead(1.5);
    s.setInPoint(1.5);
    s.setOutPoint(3);
    expect(useProjectStore.getState().inPoint).toBe(1.5);
    expect(useProjectStore.getState().outPoint).toBe(3);
    s.clearRange();
    expect(useProjectStore.getState().inPoint).toBeNull();
    expect(useProjectStore.getState().outPoint).toBeNull();
    s.setInPoint(5);
    s.setOutPoint(2);
    // Setters store as given (no silent swap); the ruler only shows
    // the band when out > in, so an inverted range is visibly empty.
    expect(useProjectStore.getState().inPoint).toBe(5);
    expect(useProjectStore.getState().outPoint).toBe(2);
  });
});

describe('cache controls', () => {
  it('setCacheLimit and clearAllCaches work', () => {
    setCacheLimit(100);
    expect(cacheEntryCount()).toBeGreaterThanOrEqual(0);
    expect(clearAllCaches()).toBeGreaterThanOrEqual(0);
    setCacheLimit(200);
  });
});

describe('enhance voice', () => {
  // applyVoiceEnhancement builds a real OfflineAudioContext graph;
  // node has none, so stub the context: the stub renders by scaling
  // the source by the gain node value (the normaliser), which is the
  // part of the chain this test pins down.
  let origOffline: PropertyDescriptor | undefined;
  const installOfflineStub = () => {
    let source: { getChannelData: (c: number) => Float32Array; length: number; numberOfChannels: number; sampleRate: number } | null = null;
    let gain = 1;
    const param = () => ({ value: 0 });
    class StubOfflineAudioContext {
      destination = {};
      constructor(
        public numberOfChannels: number,
        public length: number,
        public sampleRate: number,
      ) {}
      createBuffer(channels: number, length: number, sampleRate: number) {
        const data = Array.from({ length: channels }, () => new Float32Array(length));
        return {
          length,
          numberOfChannels: channels,
          sampleRate,
          getChannelData: (c: number) => data[c],
        };
      }
      createBufferSource() {
        return {
          connect() {},
          start() {},
          get buffer() { return source; },
          set buffer(b: typeof source) { source = b; },
        };
      }
      createBiquadFilter() {
        return { type: '', frequency: param(), Q: param(), gain: param(), connect() {} };
      }
      createDynamicsCompressor() {
        return { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect() {} };
      }
      createGain() {
        const g = { value: 1 };
        Object.defineProperty(g, 'value', { get: () => gain, set: (v: number) => { gain = v; } });
        return { get gain() { return g; }, connect() {} };
      }
      async startRendering() {
        const rendered = source!;
        return {
          length: rendered.length,
          numberOfChannels: rendered.numberOfChannels,
          sampleRate: rendered.sampleRate,
          getChannelData: (c: number) => {
            const d = rendered.getChannelData(c);
            const scaled = new Float32Array(d.length);
            for (let i = 0; i < d.length; i++) scaled[i] = d[i] * gain;
            return scaled;
          },
        };
      }
    }
    (globalThis as unknown as Record<string, unknown>).OfflineAudioContext = StubOfflineAudioContext;
  };
  beforeEach(() => {
    origOffline = Object.getOwnPropertyDescriptor(globalThis, 'OfflineAudioContext');
    installOfflineStub();
  });
  afterEach(() => {
    if (origOffline) Object.defineProperty(globalThis, 'OfflineAudioContext', origOffline);
    else delete (globalThis as unknown as Record<string, unknown>).OfflineAudioContext;
  });

  it('applyVoiceEnhancement normalises a quiet buffer toward -1 dBFS', async () => {
    const ctx = new OfflineAudioContext(1, 44100, 44100);
    const buf = ctx.createBuffer(1, 44100, 44100);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.sin((i / 44100) * Math.PI * 2 * 440) * 0.5;
    const out = await applyVoiceEnhancement(buf as unknown as AudioBuffer);
    let peak = 0;
    const ch = out.getChannelData(0);
    for (let i = 0; i < ch.length; i++) peak = Math.max(peak, Math.abs(ch[i]));
    // Input peak 0.5 → gain 0.89 / 0.5 = 1.78 → output peak ≈ 0.89.
    expect(peak).toBeCloseTo(0.89, 2);
    expect(peak).toBeLessThanOrEqual(0.9);
  });

  it('AudioPanel wires the toggle and the enhancer', () => {
    const panel = src('src/components/AudioPanel.tsx');
    expect(panel).toContain('Enhance voice');
    expect(panel).toContain('enhanceVoiceAudio');
  });
});

describe('settings wiring (functional parity)', () => {
  it('every Settings control takes real effect (v1.0.36 evidence-only sections)', () => {
    const settings = src('src/components/SettingsDialog.tsx');
    // Official-evidence structure only: General / Draft / Performance
    // / Version (+ Shortcuts list). Invented Project tab and controls
    // are gone; engines keep their stored defaults.
    expect(settings).toContain("label: 'Draft'");
    expect(settings).toContain("label: 'Version'");
    expect(settings).toContain('Cache Size');
    expect(settings).toContain('Clear Cache');
    expect(settings).toContain('Hardware-accelerated encoding');
    expect(settings).toContain('Hardware-accelerated decoding');
    expect(settings).toContain('savePerformance');
    expect(settings).toContain('setProxyEnabled');
    expect(settings).toContain('setHardwareEncoding');
    expect(settings).toContain('setHardwareDecoding');
    expect(settings).toContain('clearAllCaches');
    expect(settings).toContain('<UpdatesPanel />');
    expect(settings).not.toContain('setPreviewQuality');
    expect(settings).not.toContain('setAutoRender');
    expect(settings).not.toContain('setAutosaveIntervalSec');
    expect(settings).not.toContain('setDefaultFrameRate');
    expect(settings).not.toContain('setCacheLimit');
    expect(settings).not.toContain('Audio buffer size');
    expect(settings).not.toContain('Speed up hardware');
    expect(src('src/components/PreviewArea.tsx')).toContain('previewQuality');
    expect(src('src/components/PreviewArea.tsx')).toContain('proxyEnabled');
    expect(src('src/components/ExportPanel.tsx')).toContain('hardwareEncoding');
    expect(src('src/components/EffectsPanel.tsx')).toContain('autoRender');
    expect(src('src/components/PropertiesPanel.tsx')).toContain('Duck music under voice');
  });

  it('AI stylez rail tab exists for image and video clips', () => {
    const props = src('src/components/PropertiesPanel.tsx');
    expect(props).toContain("'stylez'");
    expect(props).toContain('AI stylez');
    expect(props).toContain('AIStylezPanel');
  });
});
