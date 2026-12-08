import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listMicrophones, startVoiceoverRecording, VoiceoverError } from '../lib/audio';

/**
 * v1.0.24 (Phase 9, P9-VOICEOVER) — voiceover recording: microphone
 * picker + echo/noise constraints. The browser APIs are mocked here
 * (vitest runs in node with no mediaDevices); the real countdown →
 * recording → clip flow is proven in audit/capcut-fix/v124/verify.mjs
 * with the fake media stream flags.
 */

type MediaDevicesMock = {
  getUserMedia: ReturnType<typeof vi.fn>;
  enumerateDevices: ReturnType<typeof vi.fn>;
};

let mediaDevices: MediaDevicesMock;
let origNavigator: PropertyDescriptor | undefined;
let origWindow: PropertyDescriptor | undefined;
let origMediaRecorder: PropertyDescriptor | undefined;

function setGlobal(name: string, value: unknown) {
  Object.defineProperty(globalThis, name, {
    value,
    configurable: true,
    enumerable: true,
    writable: true,
  });
}

function restoreGlobal(name: string, desc: PropertyDescriptor | undefined) {
  if (desc) {
    Object.defineProperty(globalThis, name, desc);
  } else {
    delete (globalThis as Record<string, unknown>)[name];
  }
}

class MockMediaRecorder {
  static isTypeSupported = () => true;
  ondataavailable: ((ev: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  state = 'recording';
  mimeType = 'audio/webm';
  constructor(
    public stream: unknown,
    public options?: unknown,
  ) {}
  start() {}
  stop() {
    this.state = 'inactive';
    this.onstop?.();
  }
}

function mockStream() {
  return { getTracks: () => [{ stop: vi.fn() }] };
}

beforeEach(() => {
  origNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  origWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  origMediaRecorder = Object.getOwnPropertyDescriptor(globalThis, 'MediaRecorder');
  mediaDevices = {
    getUserMedia: vi.fn().mockResolvedValue(mockStream()),
    enumerateDevices: vi.fn().mockResolvedValue([]),
  };
  setGlobal('navigator', { mediaDevices });
  setGlobal('window', { isSecureContext: true });
  setGlobal('MediaRecorder', MockMediaRecorder);
});

afterEach(() => {
  restoreGlobal('navigator', origNavigator);
  restoreGlobal('window', origWindow);
  restoreGlobal('MediaRecorder', origMediaRecorder);
  vi.restoreAllMocks();
});

describe('startVoiceoverRecording — device + constraints (Phase 9)', () => {
  it('passes echo cancellation + noise suppression with no device chosen', async () => {
    const rec = await startVoiceoverRecording();
    expect(mediaDevices.getUserMedia).toHaveBeenCalledWith({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
    const blob = await rec.stop();
    expect(blob).toBeInstanceOf(Blob);
  });

  it('passes the chosen microphone as an exact deviceId', async () => {
    await startVoiceoverRecording('mic-1');
    expect(mediaDevices.getUserMedia).toHaveBeenCalledWith({
      audio: { deviceId: { exact: 'mic-1' }, echoCancellation: true, noiseSuppression: true },
    });
  });

  it('denied microphone → VoiceoverError "denied"', async () => {
    const err = new Error('Permission denied');
    err.name = 'NotAllowedError';
    mediaDevices.getUserMedia.mockRejectedValueOnce(err);
    const p = startVoiceoverRecording();
    await expect(p).rejects.toMatchObject({ kind: 'denied' });
    await expect(p).rejects.toBeInstanceOf(VoiceoverError);
  });

  it('no mediaDevices at all → VoiceoverError "unavailable"', async () => {
    setGlobal('navigator', {});
    await expect(startVoiceoverRecording()).rejects.toMatchObject({ kind: 'unavailable' });
  });
});

describe('listMicrophones (Phase 9)', () => {
  it('returns audioinput devices with labels, falling back to "Microphone N"', async () => {
    mediaDevices.enumerateDevices.mockResolvedValue([
      { deviceId: 'a', kind: 'audioinput', label: 'USB Mic' },
      { deviceId: 'b', kind: 'audioinput', label: '' },
      { deviceId: 'c', kind: 'videoinput', label: 'Webcam' },
      { deviceId: 'd', kind: 'audiooutput', label: 'Speakers' },
    ]);
    await expect(listMicrophones()).resolves.toEqual([
      { deviceId: 'a', label: 'USB Mic' },
      { deviceId: 'b', label: 'Microphone 2' },
    ]);
  });

  it('no mediaDevices → empty list', async () => {
    setGlobal('navigator', {});
    await expect(listMicrophones()).resolves.toEqual([]);
  });
});
