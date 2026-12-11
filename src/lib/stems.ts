/**
 * Multi-stem separation (v1.0.34, P16 A-Z — K-VOCAL).
 *
 * CapCut Desktop documents Separate audio with Vocals / Instruments /
 * Drums choices (capcut.com) on top of Vocal isolation Keep/Remove.
 * CapCut's engine is hosted ML. Vexora has no server and no ML model,
 * so this is the closest real on-device version: a deterministic
 * centre-channel + frequency-band + transient approximation.
 *
 * Method (all pure functions, no DOM):
 * - mid = (L+R)/2 (centred content), side = (L-R)/2 (wide content).
 * - Bass: low-passed mid below ~150 Hz (cascaded one-pole).
 * - Vocals: mid with bass removed, presence band emphasised
 *   (300 Hz–3.4 kHz band-pass blend).
 * - Drums: transient emphasis — high-passed signal gated by the
 *   short-term energy envelope's positive derivative, plus the
 *   low thump band. Percussive hits survive; sustained tones fade.
 * - Instruments: everything else — side content + mid residual
 *   (mid − vocals − bass), so vocals+instruments+bass ≈ mid.
 *
 * This is an approximation, NOT ML stem separation: centred
 * instruments leak into Vocals, wide vocals leak into Instruments,
 * and Drums keeps some transient instrument attack. The UI says so.
 */

export type StemKind = 'vocals' | 'instruments' | 'drums' | 'bass';

export const STEM_KINDS: StemKind[] = ['vocals', 'instruments', 'drums', 'bass'];

export const STEM_LABELS: Record<StemKind, string> = {
  bass: 'Bass',
  drums: 'Drums',
  instruments: 'Instruments',
  vocals: 'Vocals',
};

/** One-pole low-pass. alpha from cutoff: a = 1 - exp(-2πfc/fs). */
export function lowPass(input: Float32Array, cutoffHz: number, sampleRate: number, passes = 2): Float32Array {
  let cur = Float32Array.from(input);
  const a = 1 - Math.exp((-2 * Math.PI * cutoffHz) / Math.max(1, sampleRate));
  for (let pass = 0; pass < passes; pass += 1) {
    const out = new Float32Array(cur.length);
    let y = 0;
    for (let i = 0; i < cur.length; i += 1) {
      y += a * (cur[i] - y);
      out[i] = y;
    }
    cur = out;
  }
  return cur;
}

/** High-pass = input − low-pass(input). */
export function highPass(input: Float32Array, cutoffHz: number, sampleRate: number, passes = 2): Float32Array {
  // True cascade: each pass subtracts its own one-pole low-pass, so
  // rejection below cutoff multiplies per pass (a single subtraction
  // of a multi-pass low-pass leaks badly through phase shift).
  let cur = Float32Array.from(input);
  for (let pass = 0; pass < passes; pass += 1) {
    const low = lowPass(cur, cutoffHz, sampleRate, 1);
    const out = new Float32Array(cur.length);
    for (let i = 0; i < cur.length; i += 1) out[i] = cur[i] - low[i];
    cur = out;
  }
  return cur;
}

function addScaled(a: Float32Array, b: Float32Array, scale: number): Float32Array {
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i += 1) out[i] = a[i] + b[i] * scale;
  return out;
}

function subtract(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i += 1) out[i] = a[i] - b[i];
  return out;
}

/**
 * Transient gate 0..1 per sample: rises fast when short-term energy
 * jumps (a hit), decays over ~90 ms. Sustained tones settle low.
 */
export function transientGate(input: Float32Array, sampleRate: number): Float32Array {
  const n = input.length;
  const gate = new Float32Array(n);
  // Energy envelopes: fast (5 ms) vs slow (150 ms). A sustained tone
  // has fast/slow ratio ~1; a percussive hit spikes the ratio.
  const fastA = 1 - Math.exp(-1 / Math.max(1, sampleRate * 0.005));
  const slowA = 1 - Math.exp(-1 / Math.max(1, sampleRate * 0.15));
  const release = 1 - Math.exp(-1 / Math.max(1, sampleRate * 0.09));
  const warm = Math.min(n, Math.floor(sampleRate * 0.05));
  let warmEnergy = 0;
  for (let i = 0; i < warm; i += 1) warmEnergy += input[i] * input[i];
  warmEnergy = warm > 0 ? warmEnergy / warm : 0;
  let envFast = warmEnergy;
  let envSlow = warmEnergy;
  let g = 0;
  for (let i = 0; i < n; i += 1) {
    const energy = input[i] * input[i];
    envFast += fastA * (energy - envFast);
    envSlow += slowA * (energy - envSlow);
    const ratio = envFast / (envSlow + 1e-9);
    const target = Math.min(1, Math.max(0, (ratio - 1.8) / 3));
    g += (target > g ? Math.min(1, fastA * 6) : release) * (target - g);
    gate[i] = Math.min(1, Math.max(0, g));
  }
  return gate;
}

export interface StemSet {
  bass: Float32Array;
  drums: Float32Array;
  instruments: Float32Array;
  vocals: Float32Array;
}

/**
 * Separate stereo audio into four approximate stems (mono each,
 * same length as the shorter channel). Mono input (right omitted)
 * still works: side = 0, so Instruments is the mid residual only.
 */
export function separateStems(left: Float32Array, right: Float32Array | null, sampleRate: number): StemSet {
  const n = right ? Math.min(left.length, right.length) : left.length;
  const mid = new Float32Array(n);
  const side = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const r = right ? right[i] : left[i];
    mid[i] = (left[i] + r) / 2;
    side[i] = (left[i] - r) / 2;
  }

  // Bass: centred low end.
  const bass = lowPass(mid, 150, sampleRate, 3);

  // Vocals: centred presence band. Band-pass = HP 250 then LP 3.6k,
  // blended with the bass-free mid so the voice keeps body.
  const midNoBass = subtract(mid, bass);
  const presence = lowPass(highPass(mid, 250, sampleRate, 4), 3600, sampleRate, 2);
  const vocals = addScaled(presence, highPass(midNoBass, 200, sampleRate, 3), 0.3);

  // Drums: transient-gated broadband + low thump, from mid+side so
  // wide hats/shakers are kept too.
  const mono = addScaled(mid, side, 0.5);
  const gate = transientGate(mono, sampleRate);
  const drumBody = highPass(mono, 120, sampleRate, 1);
  const drums = new Float32Array(n);
  for (let i = 0; i < n; i += 1) drums[i] = drumBody[i] * gate[i] + bass[i] * gate[i] * 0.6;

  // Instruments: wide content + whatever centred content is neither
  // vocal nor bass, so the four stems roughly sum back to the mix.
  const residual = subtract(subtract(mid, vocals), bass);
  const instruments = addScaled(residual, side, 1);

  return { bass, drums, instruments, vocals };
}

/** RMS level of a stem (0 for empty) — used by tests and the UI note. */
export function stemRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}
