import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startVoiceoverRecording } from '../lib/audio';

/**
 * v1.0.25 (P10-MATCH) — voiceover Volume 0–200 gain path.
 * Volume 100 records the raw stream; any other value routes through
 * a GainNode with gain = volume/100, clamped to 0–2.
 */

let gainValues: number[] = [];
let recorderStreams: unknown[] = [];
let origNavigator: PropertyDescriptor | undefined;
let origWindow: PropertyDescriptor | undefined;
let origMediaRecorder: PropertyDescriptor | undefined;
let origAudioContext: PropertyDescriptor | undefined;

function setGlobal(name: string, value: unknown) {
  Object.defineProperty(globalThis, name, { configurable: true, enumerable: true, value, writable: true });
}
function restoreGlobal(name: string, desc: PropertyDescriptor | undefined) {
  if (desc) Object.defineProperty(globalThis, name, desc);
  else delete (globalThis as Record<string, unknown>)[name];
}

class MockMediaRecorder {
  static isTypeSupported = () => true;
  ondataavailable: ((ev: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  state = 'recording';
  mimeType = 'audio/webm';
  constructor(public stream: unknown) {
    recorderStreams.push(stream);
  }
  start() {}
  stop() {
    this.state = 'inactive';
    this.onstop?.();
  }
}

class MockAudioContext {
  createMediaStreamSource() {
    return { connect: vi.fn() };
  }
  createGain() {
    const node = { connect: vi.fn(), gain: { value: 1 } };
    gainValues.push(0);
    Object.defineProperty(node.gain, 'value', {
      get: () => gainValues[gainValues.length - 1],
      set: (v: number) => {
        gainValues[gainValues.length - 1] = v;
      },
    });
    return node;
  }
  createMediaStreamDestination() {
    return { stream: { getTracks: () => [], routed: true } };
  }
  close() {
    return Promise.resolve();
  }
}

const rawStream = { getTracks: () => [{ stop: vi.fn() }] };

beforeEach(() => {
  gainValues = [];
  recorderStreams = [];
  origNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  origWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  origMediaRecorder = Object.getOwnPropertyDescriptor(globalThis, 'MediaRecorder');
  origAudioContext = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
  setGlobal('navigator', {
    mediaDevices: { enumerateDevices: vi.fn().mockResolvedValue([]), getUserMedia: vi.fn().mockResolvedValue(rawStream) },
  });
  setGlobal('window', { isSecureContext: true });
  setGlobal('MediaRecorder', MockMediaRecorder);
  setGlobal('AudioContext', MockAudioContext);
});

afterEach(() => {
  restoreGlobal('navigator', origNavigator);
  restoreGlobal('window', origWindow);
  restoreGlobal('MediaRecorder', origMediaRecorder);
  restoreGlobal('AudioContext', origAudioContext);
  vi.restoreAllMocks();
});

describe('voiceover Volume 0–200 (v1.0.25)', () => {
  it('volume 100 records the raw stream (no gain node)', async () => {
    const rec = await startVoiceoverRecording(undefined, 100);
    expect(recorderStreams[0]).toBe(rawStream);
    expect(gainValues).toEqual([]);
    await rec.stop();
  });

  it('volume 200 routes through a gain of 2', async () => {
    const rec = await startVoiceoverRecording(undefined, 200);
    expect(recorderStreams[0]).not.toBe(rawStream);
    expect(gainValues).toEqual([2]);
    await rec.stop();
  });

  it('volume 50 routes through a gain of 0.5; out-of-range clamps', async () => {
    const rec = await startVoiceoverRecording(undefined, 50);
    expect(gainValues).toEqual([0.5]);
    await rec.stop();
    const rec2 = await startVoiceoverRecording(undefined, 999);
    expect(gainValues).toEqual([0.5, 2]);
    await rec2.stop();
  });
});
