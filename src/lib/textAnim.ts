/**
 * Per-letter text animation engine (v1.0.25, P10-MATCH).
 *
 * CapCut's "In" list (73 names observed on Web, v120 check) is
 * dominated by animations that move letters one by one. Exact CapCut
 * motion per name was never observed (names only), so these are
 * Vexora-original kinds in the same slots with Vexora labels — family
 * behaviour (sequential letters), never claimed as a named CapCut
 * preset. Pure functions, no DOM: renderTextFrame (shared by preview
 * and export) draws each grapheme with the state computed here.
 */

export const PER_LETTER_KINDS = [
  'letters-rise',
  'letters-drop',
  'letters-fade',
  'letters-pop',
  'letters-wave',
  'letters-type',
  'letters-gather',
  'letters-flip',
  'letters-spin',
  'letters-zoom',
  'letters-slide',
  'letters-glitter',
  'letters-karaoke',
  // v1.0.34 (P16): eight more per-letter kinds (73 named kinds total).
  'letters-bounce',
  'letters-swing',
  'letters-elastic',
  'letters-blur',
  'letters-rotate',
  'letters-stretch',
  'letters-shake',
  'letters-spiral',
] as const;

export function isPerLetterKind(kind: string): boolean {
  return (PER_LETTER_KINDS as readonly string[]).includes(kind);
}

export interface LetterState {
  /** 0..1 glyph opacity. */
  opacity: number;
  /** Pixel offsets at the text's own font size scale (renderer
   * multiplies by fontSize/48 so motion tracks text size). */
  offsetX: number;
  offsetY: number;
  /** Degrees. */
  rotation: number;
  scaleX: number;
  scaleY: number;
  /** Karaoke highlight: glyph already swept by the highlight. */
  highlighted: boolean;
  /** Glitter sparkle strength 0..1 (0 = none). */
  sparkle: number;
  /** v1.0.34: per-glyph blur radius in px (letters-blur). */
  blur: number;
}

const BASE: LetterState = {
  blur: 0,
  highlighted: false,
  offsetX: 0,
  offsetY: 0,
  opacity: 1,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  sparkle: 0,
};

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Staggered per-letter progress: letter i of n starts after a delay
 * proportional to its position; at progress 1 every letter is settled. */
export function letterProgress(progress: number, index: number, count: number): number {
  const p = clamp01(progress);
  if (count <= 1) return p;
  const stagger = 0.6;
  const delay = (stagger * index) / (count - 1);
  return clamp01((p * (1 + stagger) - delay) / 1);
}

function easeOut(p: number): number {
  return 1 - (1 - p) * (1 - p);
}

/**
 * State of one letter. `progress` is the whole-animation progress
 * 0..1 (0 = start state, 1 = settled); for an Out animation the
 * renderer passes the remaining fraction, so letters leave in the
 * same order they arrived.
 */
export function letterAnimationState(
  kind: string,
  progress: number,
  index: number,
  count: number,
): LetterState {
  const raw = letterProgress(progress, index, count);
  const p = easeOut(raw);
  const q = 1 - p;
  switch (kind) {
    case 'letters-rise':
      return { ...BASE, offsetY: q * 42, opacity: p };
    case 'letters-drop': {
      const bounce = Math.abs(Math.sin(p * Math.PI)) * q * 14;
      return { ...BASE, offsetY: -q * 64 + bounce, opacity: Math.min(1, p * 1.6) };
    }
    case 'letters-fade':
      return { ...BASE, offsetY: q * 10, opacity: p };
    case 'letters-pop': {
      const over = p < 1 ? Math.sin(p * Math.PI) * 0.35 : 0;
      const s = 0.2 + 0.8 * p + over;
      return { ...BASE, opacity: Math.min(1, p * 1.8), scaleX: s, scaleY: s };
    }
    case 'letters-wave':
      return {
        ...BASE,
        offsetY: Math.sin(raw * Math.PI * 2 - index * 0.7) * 18 * q,
        opacity: Math.min(1, p * 1.5),
        rotation: Math.sin(raw * Math.PI * 2 - index * 0.7) * 10 * q,
      };
    case 'letters-type':
      // Typewriter: glyph appears whole once its slot is reached.
      return { ...BASE, opacity: raw > 0.02 ? 1 : 0 };
    case 'letters-gather': {
      // Letters converge from a deterministic scattered ring.
      const angle = ((index * 137.5) % 360) * (Math.PI / 180);
      const dist = 90 * q;
      return {
        ...BASE,
        offsetX: Math.cos(angle) * dist,
        offsetY: Math.sin(angle) * dist * 0.6,
        opacity: p,
        rotation: q * ((index % 5) - 2) * 24,
      };
    }
    case 'letters-flip':
      return {
        ...BASE,
        opacity: Math.min(1, p * 1.6),
        scaleX: Math.max(0.05, Math.abs(Math.cos(q * Math.PI * 0.5))),
      };
    case 'letters-spin':
      return { ...BASE, opacity: p, rotation: q * 200, scaleX: 0.4 + 0.6 * p, scaleY: 0.4 + 0.6 * p };
    case 'letters-zoom':
      return { ...BASE, opacity: p, scaleX: 0.1 + 0.9 * p, scaleY: 0.1 + 0.9 * p };
    case 'letters-slide':
      return { ...BASE, offsetX: -q * 70, opacity: 0.3 + 0.7 * p };
    case 'letters-glitter':
      return {
        ...BASE,
        offsetY: q * 16,
        opacity: p,
        sparkle: raw > 0 && raw < 1 ? Math.sin(raw * Math.PI) : 0,
      };
    case 'letters-bounce': {
      const b = Math.abs(Math.sin(p * Math.PI * 2)) * q * 30;
      return { ...BASE, offsetY: -b, opacity: Math.min(1, p * 1.7), scaleY: 1 - Math.abs(Math.sin(p * Math.PI * 2)) * q * 0.18 };
    }
    case 'letters-swing':
      return { ...BASE, opacity: p, offsetY: q * 26, rotation: Math.sin(raw * Math.PI * 2.5 - index * 0.5) * 22 * q };
    case 'letters-elastic': {
      const e = raw === 1 ? 1 : Math.pow(2, -9 * raw) * Math.sin((raw * 9 - 0.6) * ((2 * Math.PI) / 3)) + 1;
      const s = 0.25 + 0.75 * e;
      return { ...BASE, opacity: Math.min(1, p * 1.6), scaleX: s, scaleY: s };
    }
    case 'letters-blur':
      return { ...BASE, blur: q * 14, offsetY: q * 8, opacity: p };
    case 'letters-rotate':
      return { ...BASE, opacity: p, rotation: q * 90, offsetY: q * 18 };
    case 'letters-stretch':
      return { ...BASE, opacity: p, scaleX: 0.15 + 0.85 * p, scaleY: 1.5 - 0.5 * p };
    case 'letters-shake':
      return {
        ...BASE,
        offsetX: raw < 1 ? Math.sin(raw * 46 + index * 2.1) * 7 * q : 0,
        offsetY: raw < 1 ? Math.cos(raw * 39 + index * 1.7) * 5 * q : 0,
        opacity: Math.min(1, p * 1.8),
      };
    case 'letters-spiral': {
      const angle = q * Math.PI * 2.4 + index * 0.35;
      const dist = 64 * q;
      return {
        ...BASE,
        offsetX: Math.cos(angle) * dist,
        offsetY: Math.sin(angle) * dist * 0.7,
        opacity: p,
        rotation: q * 160,
        scaleX: 0.35 + 0.65 * p,
        scaleY: 0.35 + 0.65 * p,
      };
    }
    case 'letters-karaoke':
      // Highlight sweep: text is visible from the start; letters turn
      // highlighted one by one (renderer recolours highlighted glyphs).
      return { ...BASE, highlighted: raw > 0.5, opacity: 1 };
    default:
      return { ...BASE };
  }
}

/** Split into graphemes (Intl.Segmenter when available). Returns null
 * for text where per-grapheme splitting would break shaping (RTL
 * scripts, combining sequences) — caller falls back to whole-line. */
export function graphemesOf(text: string): string[] | null {
  if (/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(text)) return null;
  if (/[\u0300-\u036F]/.test(text)) return null;
  const Seg = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (Seg) {
    const seg = new Seg(undefined, { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}
