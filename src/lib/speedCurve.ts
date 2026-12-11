/**
 * Speed-curve presets (v1.0.34, P16 A-Z — C-SPEED).
 *
 * CapCut's Speed panel offers curve presets (Montage / Hero / Bullet /
 * Jump cut / Flash in / Flash out — Shift+B opens Curve speed). Until
 * v1.0.33 Vexora only STORED the preset and played constant speed.
 * Now the curve renders: source time is the integral of a normalised
 * speed multiplier, so a clip still consumes exactly
 * duration × speed of source — only the pacing inside changes.
 * Pure functions, shared by preview (renderFrame sourceTimeFor),
 * preview audio (audioEngine playbackRate) and export audio
 * (offline rate automation).
 */

export type SpeedCurveKind = 'none' | 'custom' | 'montage' | 'hero' | 'bullet' | 'jump-cut' | 'flash-in' | 'flash-out';

/**
 * Unnormalised speed multiplier at clip fraction u (0..1).
 * 'custom' has no point editor in evidence, so it plays the Hero
 * shape (documented ASSUMED) rather than doing nothing.
 */
function rawMultiplier(kind: SpeedCurveKind, u: number): number {
  const t = Math.min(1, Math.max(0, u));
  switch (kind) {
    case 'montage':
      // Fast – slow – fast.
      return 1.7 - 1.25 * Math.exp(-Math.pow((t - 0.5) / 0.22, 2));
    case 'hero':
    case 'custom':
      // Normal, dip to slow-motion in the middle, back to normal.
      return 1.35 - 1.05 * Math.exp(-Math.pow((t - 0.5) / 0.16, 2));
    case 'bullet':
      // Very slow centre (bullet time), fast edges.
      return 1.8 - 1.68 * Math.exp(-Math.pow((t - 0.5) / 0.11, 2));
    case 'jump-cut': {
      // Stepped: alternate fast bursts and near-holds.
      const step = Math.floor(t * 6) % 2;
      return step === 0 ? 2.1 : 0.25;
    }
    case 'flash-in':
      // Starts very fast, settles to normal.
      return 0.75 + 2.4 * Math.exp(-t / 0.14);
    case 'flash-out':
      // Normal, then flashes out fast at the end.
      return 0.75 + 2.4 * Math.exp(-(1 - t) / 0.14);
    default:
      return 1;
  }
}

const NORMALISERS = new Map<SpeedCurveKind, number>();

/** Mean of the raw multiplier over the clip (numeric, cached). */
export function speedCurveMean(kind: SpeedCurveKind): number {
  const cached = NORMALISERS.get(kind);
  if (cached !== undefined) return cached;
  const steps = 200;
  let sum = 0;
  for (let i = 0; i < steps; i += 1) sum += rawMultiplier(kind, (i + 0.5) / steps);
  const mean = sum / steps;
  NORMALISERS.set(kind, mean);
  return mean;
}

/** Normalised multiplier (mean 1 over the clip) at fraction u. */
export function speedCurveMultiplier(kind: SpeedCurveKind, u: number): number {
  if (kind === 'none') return 1;
  return rawMultiplier(kind, u) / speedCurveMean(kind);
}

/**
 * Source seconds consumed after `local` timeline seconds of a clip
 * with the given duration, constant speed and curve. At local =
 * duration this equals duration × speed for every curve.
 */
export function speedCurveSourceOffset(
  kind: SpeedCurveKind,
  local: number,
  duration: number,
  speed: number,
): number {
  if (duration <= 0) return 0;
  const clamped = Math.min(duration, Math.max(0, local));
  if (kind === 'none') return clamped * speed;
  // Numeric integral of the normalised multiplier (64 slices is far
  // below one frame of error at any clip length).
  const slices = 64;
  const u = clamped / duration;
  let sum = 0;
  for (let i = 0; i < slices; i += 1) {
    sum += speedCurveMultiplier(kind, ((i + 0.5) / slices) * u);
  }
  return (sum / slices) * u * duration * speed;
}
