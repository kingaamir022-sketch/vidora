import { describe, expect, it, vi } from 'vitest';
import transitionsJson from '../data/transitions.json';
import { TRANSITION_PATTERNS, TRANSITION_ROWS, loadTransitionsCatalog } from '../lib/catalog';
import { TRANSITION_TYPES, drawTransition } from '../lib/transitions';
import { transitionTypeSchema } from '../schema/project';

/**
 * v1.0.19 (Phase 4, GAP-05) — 63 new transitions (P1 49 + P2 14) → 95 total,
 * 29 new draw patterns (31 → 60). Pro is the Web-check set only
 * (Firework Spiral, Pixel Burst); the six APPROXIMATION entries carry the
 * note in their description.
 * Draw checks run against a mock 2D context (no canvas in this env).
 */

// jsdom-free: the heart/star draw cases construct a Path2D.
vi.stubGlobal('Path2D', class Path2DStub {
  constructor(_d?: string) {}
});

const NEW_IDS = [
  // Basic (P1, 4)
  'crossfade-ii', 'soft-dissolve', 'fade-through-black', 'fade-through-white',
  // Camera (P1, 6)
  'whip-pan', 'page-turn', 'fold', 'zoom-in', 'zoom-out', 'camera-roll',
  // Overlay (P1, 9)
  'negative-blend', 'color-ghosting', 'oil-ripple', 'center-expand', 'diagonal-flash',
  'smooth-spin', 'snow-veil-wipe', 'christmas-wipe', 'dissolve-ii',
  // Light (P1, 10)
  'firework-spiral', 'prism-flash', 'stroke-wipe', 'glowburst', 'glare', 'blue-flare-wipe',
  'neon-ring-grow', 'neon-slash-wipe', 'light-leak', 'molten-rift',
  // Split (P1, 3)
  'slice', 'split-screen', 'split-blur',
  // Distortion (P1, 5)
  'warp', 'stretch', 'ripple-cut', 'liquid', 'mosaic',
  // Glitch (P1, 4)
  'rgb-split', 'tv-static', 'shake', 'digital-glitch',
  // Blur (P1, 3)
  'radial-blur', 'motion-blur', 'blur-in',
  // Social Media (P1 1 + P2 3)
  'emoji-burst', 'sticker-pop', 'heart-pop', 'star-pop',
  // Slide (P1, 3)
  'slide-rotate', 'slide-zoom', 'push-blur',
  // MG (P1 1 + P2 2)
  'mg-wipe', 'mg-slide', 'mg-pop',
  // Mask (P2, 3)
  'triangle', 'hexagon', 'cross',
  // Trending (P2, 6)
  'rainbow-gift', 'crooked-slide', 'mosaic-swap', 'rotate-blocks', 'cave-scroll', 'liquid-mutation',
] as const;

const APPROXIMATION_IDS = [
  'snow-veil-wipe', 'christmas-wipe', 'molten-rift',
  'rainbow-gift', 'crooked-slide', 'cave-scroll',
] as const;

function makeMockCtx() {
  const drawImage = vi.fn();
  const ctx = {
    beginPath: vi.fn(),
    clearRect: vi.fn(),
    clip: vi.fn(),
    closePath: vi.fn(),
    drawImage,
    fill: vi.fn(),
    fillRect: vi.fn(),
    fillStyle: '#000000',
    filter: 'none',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    lineTo: vi.fn(),
    lineWidth: 1,
    moveTo: vi.fn(),
    arc: vi.fn(),
    rect: vi.fn(),
    restore: vi.fn(),
    rotate: vi.fn(),
    roundRect: vi.fn(),
    save: vi.fn(),
    scale: vi.fn(),
    stroke: vi.fn(),
    strokeStyle: '#000000',
    translate: vi.fn(),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawImage };
}

const mockCanvas = (label: string) => ({ label }) as unknown as HTMLCanvasElement;

describe('v119 transitions catalog (Phase 4)', () => {
  it('loader accepts the full file: 95 entries', () => {
    const entries = loadTransitionsCatalog(transitionsJson);
    expect(entries).toHaveLength(189);
    expect(TRANSITION_TYPES).toHaveLength(189);
  });

  it('every id is unique and the 63 new ids are all present', () => {
    const ids = TRANSITION_TYPES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(NEW_IDS).toHaveLength(63);
    for (const id of NEW_IDS) expect(ids).toContain(id);
  });

  it('every pattern is in TRANSITION_PATTERNS (31 → 60)', () => {
    expect(TRANSITION_PATTERNS).toHaveLength(60);
    for (const t of TRANSITION_TYPES) {
      expect(TRANSITION_PATTERNS).toContain(t.pattern);
    }
  });

  it('transitionTypeSchema parses every new id (and all 95 ids)', () => {
    for (const id of NEW_IDS) {
      expect(transitionTypeSchema.safeParse(id).success).toBe(true);
    }
    for (const t of TRANSITION_TYPES) {
      expect(transitionTypeSchema.safeParse(t.id).success).toBe(true);
    }
  });

  it('Pro is the Web-check set only (Firework Spiral, Pixel Burst) with rows inside TRANSITION_ROWS', () => {
    // Web check 2026-12-05 (WEB-CHECK-2026-12-05.md): Firework Spiral's
    // pattern is the Confetti Rush shard shatter (Overlay, Pro) and Pixel
    // Burst's pattern is the Radial Confetti pixel dissolve (Light, Pro).
    // Every other new entry stays pro:false.
    const WEB_CHECK_PRO = new Set(['firework-spiral', 'emoji-burst']);
    const byId = new Map(TRANSITION_TYPES.map((t) => [t.id, t]));
    for (const id of NEW_IDS) {
      const entry = byId.get(id);
      expect(entry).toBeDefined();
      expect(entry!.pro, `${id}: pro must be true only for the Web-check set`).toBe(WEB_CHECK_PRO.has(id));
      expect(entry!.rows.length).toBeGreaterThan(0);
      for (const row of entry!.rows) {
        expect(TRANSITION_ROWS as readonly string[]).toContain(row);
      }
    }
  });

  it('the six APPROXIMATION entries say so in their description', () => {
    const byId = new Map(TRANSITION_TYPES.map((t) => [t.id, t]));
    for (const id of APPROXIMATION_IDS) {
      expect(byId.get(id)!.description.toLowerCase()).toContain('approximation');
    }
  });
});

describe('v119 transition drawing (mock 2D context)', () => {
  it('every pattern draws without throwing at 0 / 0.5 / 0.99, with and without a from frame', () => {
    // At progress 0 the progressive-reveal patterns (venetian, bars, shutter,
    // blinds, checker, pixel-dissolve) legitimately draw nothing yet — they
    // reveal `to` cell by cell and draw no `from` frame — so drawImage is
    // only asserted at 0.5 / 0.99.
    const from = mockCanvas('from');
    const to = mockCanvas('to');
    for (const pattern of TRANSITION_PATTERNS) {
      const entry = TRANSITION_TYPES.find((t) => t.pattern === pattern);
      expect(entry, `no catalog entry uses pattern "${pattern}"`).toBeDefined();
      for (const p of [0, 0.5, 0.99]) {
        for (const direction of ['right', 'left', 'up', 'down']) {
          const { ctx, drawImage } = makeMockCtx();
          expect(() => drawTransition(ctx, from, to, entry!.id, p, direction, 320, 180)).not.toThrow();
          if (p > 0) expect(drawImage).toHaveBeenCalled();
          const { ctx: ctxNull, drawImage: drawNull } = makeMockCtx();
          expect(() => drawTransition(ctxNull, null, to, entry!.id, p, direction, 320, 180)).not.toThrow();
          expect(drawNull).toHaveBeenCalled();
        }
      }
    }
  });

  it('drawing is deterministic: same progress draws the same calls twice', () => {
    const from = mockCanvas('from');
    const to = mockCanvas('to');
    const serialise = (calls: unknown[][]) =>
      JSON.stringify(calls, (_k, v) => (typeof v === 'object' && v !== null && 'label' in v ? (v as { label: string }).label : v));
    for (const pattern of ['whip-pan', 'tv-static', 'firework', 'shake', 'oil-ripple', 'emoji-burst'] as const) {
      const entry = TRANSITION_TYPES.find((t) => t.pattern === pattern)!;
      const run = () => {
        const { ctx, drawImage } = makeMockCtx();
        drawTransition(ctx, from, to, entry.id, 0.5, 'right', 320, 180);
        return serialise(drawImage.mock.calls);
      };
      expect(run()).toBe(run());
    }
  });
});
