// Offline AI engines client (Phase 7, v1.0.22) — Vosk STT + Piper TTS.
//
// The desktop main process owns the engines (see electron/main.cjs and
// electron/aiEngines.cjs). The renderer only decodes audio and carries
// bytes: it decodes the clip's audio to 16 kHz mono PCM (Vosk's input)
// and sends the bytes to main; narration comes back as WAV bytes that
// the panel imports as a File through the normal media import path.
// On the web (no desktop bridge) every function reports unavailable —
// the panels say so honestly instead of pretending.

import type { RecognisedWord } from './captions';

export interface AiEngineStatus {
  available: boolean;
  reason: string | null;
}

export interface AiProbe {
  piper: AiEngineStatus & { binary: string | null; voice: string | null; voiceLabel: string | null };
  vosk: AiEngineStatus & { model: string | null };
}

export interface AiBridge {
  narrate: (spec: { text: string }) => Promise<{ durationSeconds?: number; error?: string; ok: boolean; wavBytes?: unknown }>;
  probe: () => Promise<AiProbe>;
  transcribe: (spec: { pcmBytes: unknown }) => Promise<{ error?: string; ok: boolean; words?: RecognisedWord[] }>;
}

export const VOSK_SAMPLE_RATE = 16000;

export function getAiBridge(): AiBridge | null {
  const w = window as unknown as { vidoraDesktop?: { ai?: AiBridge } };
  return w.vidoraDesktop?.ai ?? null;
}

export function isDesktopAiAvailable(): boolean {
  return getAiBridge() !== null;
}

export async function probeAi(): Promise<AiProbe | null> {
  const bridge = getAiBridge();
  if (!bridge) return null;
  try {
    return await bridge.probe();
  } catch {
    return null;
  }
}

/**
 * Decode any audio/video blob to 16 kHz mono PCM (Vosk's input).
 * Uses OfflineAudioContext so the resample is browser-quality; the
 * decoded buffer is sliced to [startSeconds, startSeconds+duration]
 * before sending, so only the clip's range crosses IPC.
 */
export async function decodeTo16kMono(blob: Blob, startSeconds = 0, durationSeconds?: number): Promise<Int16Array> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) throw new Error('This browser cannot decode audio.');
  const ctx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(arrayBuffer);
  } finally {
    await ctx.close().catch(() => {});
  }
  const totalSeconds = decoded.duration;
  const start = Math.max(0, Math.min(startSeconds, totalSeconds));
  const end = durationSeconds === undefined ? totalSeconds : Math.min(totalSeconds, start + durationSeconds);
  const frames = Math.max(0, Math.floor((end - start) * VOSK_SAMPLE_RATE));
  if (frames === 0) return new Int16Array(0);
  const offline = new OfflineAudioContext(1, frames, VOSK_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  // Negative offset plays from `start` into the 16 kHz render.
  source.start(0, start, end - start);
  const rendered = await offline.startRendering();
  const pcm = rendered.getChannelData(0);
  const out = new Int16Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

/** Transcribe one clip's audio range. Returns recogniser words (timeline-relative times are added by the caller). */
export async function transcribeAudio(blob: Blob, startSeconds: number, durationSeconds: number): Promise<RecognisedWord[]> {
  const bridge = getAiBridge();
  if (!bridge) throw new Error('Speech-to-text needs the desktop app.');
  const pcm = await decodeTo16kMono(blob, startSeconds, durationSeconds);
  if (pcm.length === 0) return [];
  const res = await bridge.transcribe({ pcmBytes: pcm.buffer });
  if (!res.ok) throw new Error(res.error || 'Transcription failed.');
  return res.words ?? [];
}

/** Render narration text to a WAV File (imported through the normal media path). */
export async function renderNarration(text: string): Promise<{ durationSeconds: number; file: File }> {
  const bridge = getAiBridge();
  if (!bridge) throw new Error('Narration needs the desktop app.');
  const res = await bridge.narrate({ text });
  if (!res.ok || !res.wavBytes) throw new Error(res.error || 'Narration failed.');
  const raw = res.wavBytes as ArrayBuffer | Uint8Array;
  // Copy into a fresh ArrayBuffer-backed Uint8Array: IPC may hand back
  // a view over a shared buffer, which Blob rejects as a BlobPart.
  const bytes = raw instanceof ArrayBuffer ? new Uint8Array(raw) : Uint8Array.from(raw);
  const blob = new Blob([bytes], { type: 'audio/wav' });
  return {
    durationSeconds: res.durationSeconds ?? 0,
    file: new File([blob], `Narration ${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.wav`, { type: 'audio/wav' }),
  };
}
