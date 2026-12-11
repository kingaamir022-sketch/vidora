import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { wordsToCues, type RecognisedWord } from '../lib/captions';
import { glslEffectInstances } from '../lib/effects';
import { clipSchema } from '../schema/project';

// electron/aiEngines.cjs is plain CommonJS (no Electron imports) so the
// unit tests require it directly — the same code main.cjs runs.
const require = createRequire(import.meta.url);
const aiEngines = require('../../electron/aiEngines.cjs') as {
  PIPER_VOICE_ID: string;
  buildPiperArgs: (spec: { outPath: string; piperPath: string; voicePath: string }) => string[];
  concatWavs: (buffers: Buffer[]) => { buffer: Buffer; durationSeconds: number; sampleRate: number };
  parseVoskWords: (obj: unknown) => RecognisedWord[];
  resolvePiperCandidates: (opts: { appRoot: string; envPath: string; platform: string; resourcesPath: string }) => string[];
  resolvePiperVoiceCandidates: (opts: { appRoot: string; envPath: string; platform: string; resourcesPath: string }) => string[];
  resolveVoskModelCandidates: (opts: { appRoot: string; envPath: string; platform: string; resourcesPath: string }) => string[];
  splitSentences: (text: string, maxChunk?: number) => string[];
};

const ROOT = path.join(__dirname, '..', '..');

describe('v1.0.22 offline AI engines — pure helpers (electron/aiEngines.cjs)', () => {
  it('splitSentences splits on sentence ends and honours the max chunk', () => {
    expect(aiEngines.splitSentences('Hello world. This is a test! Is it working? Yes.')).toEqual([
      'Hello world.',
      'This is a test!',
      'Is it working?',
      'Yes.',
    ]);
    expect(aiEngines.splitSentences('')).toEqual([]);
    const long = `word `.repeat(300).trim() + '.';
    const chunks = aiEngines.splitSentences(long);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 800)).toBe(true);
    expect(chunks.join(' ')).toBe(long);
  });

  it('parseVoskWords keeps timed words and drops malformed ones', () => {
    expect(
      aiEngines.parseVoskWords({
        result: [
          { conf: 0.9, end: 1.2, start: 0.8, word: 'hello' },
          { conf: 0.8, end: 1.8, start: 1.3, word: 'world' },
        ],
      }),
    ).toEqual([
      { end: 1.2, start: 0.8, word: 'hello' },
      { end: 1.8, start: 1.3, word: 'world' },
    ]);
    expect(aiEngines.parseVoskWords({})).toEqual([]);
    expect(aiEngines.parseVoskWords(null)).toEqual([]);
    expect(aiEngines.parseVoskWords({ result: [{ end: 1, start: 2, word: 'bad' }, { word: '   ' }] })).toEqual([]);
  });

  it('buildPiperArgs is piper --model voice --output_file out', () => {
    expect(
      aiEngines.buildPiperArgs({ outPath: '/tmp/n.wav', piperPath: '/usr/bin/piper', voicePath: '/m/voice.onnx' }),
    ).toEqual(['/usr/bin/piper', '--model', '/m/voice.onnx', '--output_file', '/tmp/n.wav']);
  });

  it('concatWavs joins same-format WAVs into one valid WAV', () => {
    // Two minimal 16-bit mono 22050 Hz WAVs: 4 samples each.
    const wav = (samples: number[]): Buffer => {
      const data = Buffer.alloc(44 + samples.length * 2);
      data.write('RIFF', 0, 'ascii');
      data.writeUInt32LE(36 + samples.length * 2, 4);
      data.write('WAVE', 8, 'ascii');
      data.write('fmt ', 12, 'ascii');
      data.writeUInt32LE(16, 16);
      data.writeUInt16LE(1, 20);
      data.writeUInt16LE(1, 22);
      data.writeUInt32LE(22050, 24);
      data.writeUInt32LE(44100, 28);
      data.writeUInt16LE(2, 32);
      data.writeUInt16LE(16, 34);
      data.write('data', 36, 'ascii');
      data.writeUInt32LE(samples.length * 2, 40);
      samples.forEach((s, i) => data.writeInt16LE(s, 44 + i * 2));
      return data;
    };
    const { buffer, durationSeconds, sampleRate } = aiEngines.concatWavs([wav([100, 200, 300, 400]), wav([500, 600])]);
    expect(buffer.toString('ascii', 0, 4)).toBe('RIFF');
    expect(buffer.readUInt32LE(40)).toBe(12); // 6 samples * 2 bytes
    expect(buffer.readInt16LE(44)).toBe(100);
    expect(buffer.readInt16LE(44 + 10)).toBe(600);
    expect(sampleRate).toBe(22050);
    expect(durationSeconds).toBeCloseTo(6 / 22050, 6);
    expect(aiEngines.concatWavs([]).buffer.length).toBe(44);
  });

  it('candidate resolution: env override first, packaged resources second, dev tools/ last', () => {
    const opts = { appRoot: '/app', envPath: '', platform: 'win32', resourcesPath: 'C:\\res' };
    expect(aiEngines.resolveVoskModelCandidates(opts)[0]).toContain('ai-models');
    expect(aiEngines.resolveVoskModelCandidates({ ...opts, envPath: 'D:\\model' })[0]).toBe('D:\\model');
    expect(aiEngines.resolvePiperCandidates(opts)[0]).toContain('piper.exe');
    expect(aiEngines.resolvePiperVoiceCandidates(opts)[0]).toContain(aiEngines.PIPER_VOICE_ID);
    expect(aiEngines.resolveVoskModelCandidates({ ...opts, platform: 'linux' })[0]).toContain('ai-models/vosk-en-small');
  });
});

describe('v1.0.22 wordsToCues (src/lib/captions.ts)', () => {
  const words: RecognisedWord[] = [
    { end: 0.5, start: 0.1, word: 'hello' },
    { end: 1.0, start: 0.6, word: 'world' },
    { end: 1.5, start: 1.1, word: 'this' },
  ];

  it('keeps recogniser timings (no even spread) and shifts by the offset', () => {
    const cues = wordsToCues(words, 10);
    expect(cues).toHaveLength(1);
    expect(cues[0].start).toBeCloseTo(10.1, 6);
    expect(cues[0].end).toBeCloseTo(11.5, 6);
    expect(cues[0].text).toBe('hello world this');
    expect(cues[0].words?.[0]).toEqual({ end: 10.5, start: 10.1, text: 'hello' });
  });

  it('groups 8 words per cue and drops empty / inverted words', () => {
    const many: RecognisedWord[] = Array.from({ length: 20 }, (_, i) => ({
      end: i + 0.5,
      start: i,
      word: `w${i}`,
    }));
    const cues = wordsToCues([...many, { end: 1, start: 2, word: 'bad' }, { end: 3, start: 2.5, word: '   ' }]);
    expect(cues).toHaveLength(3);
    expect(cues[0].words).toHaveLength(8);
    expect(cues[2].words).toHaveLength(4);
    expect(wordsToCues([])).toEqual([]);
  });
});

describe('v1.0.22 body-effect mask gating (src/lib/effects.ts)', () => {
  it('exactly the 11 Body-only effects are mask-gated (mood-shift moved to Video in v1.0.34)', () => {
    const bodyOnly = [
      'neon-silhouette',
      'figure-sketch',
      'glitch-visage',
      'echo-clone',
      'twin-frame',
      'storm-gaze',
      'mosaic-portrait',
      'dream-warp',
      'power-surge',
      'clone-trail',
      'outline-pop',
    ];
    for (const name of bodyOnly) {
      const inst = glslEffectInstances([{ id: `e-${name}`, intensity: 1, name, params: {} }]);
      expect(inst).toHaveLength(1);
      expect(inst[0].isBody).toBe(true);
    }
  });

  it('dual-row and video-only effects stay whole-frame', () => {
    const inst = glslEffectInstances([
      { id: 'e1', intensity: 1, name: 'warm-glow', params: {} }, // Body + Video rows
      { id: 'e2', intensity: 1, name: 'zoom-punch', params: {} }, // Video only
    ]);
    expect(inst).toHaveLength(2);
    expect(inst[0].isBody).toBe(false);
    expect(inst[1].isBody).toBe(false);
  });
});

describe('v1.0.22 clip schema — aiBgMode defaults to heuristic', () => {
  it('the field default keeps old projects rendering exactly as before', () => {
    expect(clipSchema.shape.aiBgMode.parse(undefined)).toBe('heuristic');
    expect(clipSchema.shape.aiBgMode.parse('ml')).toBe('ml');
    expect(() => clipSchema.shape.aiBgMode.parse('magic')).toThrow();
  });
});

const HAS_VENV = existsSync(path.join(ROOT, 'tools', '.venv', 'bin', 'python'));

describe.skipIf(!HAS_VENV)('v1.0.22 Piper → Vosk loop (real engines, venv)', () => {
  it('Piper speaks a sentence and Vosk transcribes the key words back', () => {
    const out = execFileSync('bash', ['tools/test_pipeline.sh'], { cwd: ROOT, encoding: 'utf-8', timeout: 180000 });
    expect(out).toContain('PIPELINE LOOP OK');
  }, 180000);
});

describe.skipIf(HAS_VENV)('v1.0.22 Piper → Vosk loop — no venv here', () => {
  it('skips: tools/.venv is absent on this machine', () => {
    expect(HAS_VENV).toBe(false);
  });
});
