#!/usr/bin/env node
/**
 * build-gifs.mjs — Phase 5 (v1.0.20) GIF engine.
 *
 * Procedurally generates the 24 real animated GIFs for the GIPHY
 * section (docs/behavior/P5-STICKERS-NEW.md §3) under public/gifs/.
 * ORIGINAL content only: every frame is drawn mathematically into a
 * raw RGBA pixel buffer (circles, polygons, sine waves, a tiny 5x7
 * bitmap font) — no third-party GIFs, no downloads, no canvas
 * library (no node-canvas/sharp in devDependencies). Encoded with
 * `gifenc` (already a dependency) with 1-bit transparency so the
 * stickers overlay cleanly on the preview.
 *
 * Each GIF: 240x240 px, 20 frames x 100 ms = 2.000 s loop, repeats
 * forever. Deterministic: a seeded PRNG per GIF id, so re-running
 * the script regenerates byte-identical files.
 *
 * Usage: node scripts/build-gifs.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import gifencPkg from 'gifenc';

const { GIFEncoder, applyPalette, quantize } = gifencPkg;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'gifs');
const SIZE = 240;
const FRAMES = 20;
const DELAY_MS = 100;

/** Deterministic PRNG (mulberry32) seeded from a string. */
function rngFor(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (p) => 1 - (1 - p) ** 3;

/** One RGBA frame buffer with tiny raster helpers. */
class Frame {
  constructor(w = SIZE, h = SIZE) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
  }

  /** Set one pixel (opaque overwrite; `a` < 128 skips the pixel —
   * GIFs only carry 1-bit transparency, so partial alpha is a
   * threshold, never a blend). */
  set(x, y, r, g, b, a = 255) {
    if (a < 128) return;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const o = (iy * this.w + ix) * 4;
    this.data[o] = r;
    this.data[o + 1] = g;
    this.data[o + 2] = b;
    this.data[o + 3] = 255;
  }

  fillRect(x, y, w, h, c) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w, Math.ceil(x + w));
    const y1 = Math.min(this.h, Math.ceil(y + h));
    for (let py = y0; py < y1; py += 1) {
      for (let px = x0; px < x1; px += 1) this.set(px, py, c[0], c[1], c[2]);
    }
  }

  fillCircle(cx, cy, r, c) {
    if (r <= 0) return;
    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(this.w, Math.ceil(cx + r));
    const y1 = Math.min(this.h, Math.ceil(cy + r));
    for (let py = y0; py < y1; py += 1) {
      for (let px = x0; px < x1; px += 1) {
        const dx = px + 0.5 - cx;
        const dy = py + 0.5 - cy;
        if (dx * dx + dy * dy <= r * r) this.set(px, py, c[0], c[1], c[2]);
      }
    }
  }

  fillEllipse(cx, cy, rx, ry, c) {
    if (rx <= 0 || ry <= 0) return;
    const x0 = Math.max(0, Math.floor(cx - rx));
    const y0 = Math.max(0, Math.floor(cy - ry));
    const x1 = Math.min(this.w, Math.ceil(cx + rx));
    const y1 = Math.min(this.h, Math.ceil(cy + ry));
    for (let py = y0; py < y1; py += 1) {
      for (let px = x0; px < x1; px += 1) {
        const dx = (px + 0.5 - cx) / rx;
        const dy = (py + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(px, py, c[0], c[1], c[2]);
      }
    }
  }

  /** Filled polygon (even-odd scanline fill). */
  fillPolygon(points, c) {
    if (points.length < 3) return;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of points) {
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    for (let py = Math.max(0, Math.floor(minY)); py <= Math.min(this.h - 1, Math.ceil(maxY)); py += 1) {
      const y = py + 0.5;
      const xs = [];
      for (let i = 0; i < points.length; i += 1) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const x0 = Math.max(0, Math.ceil(xs[k]));
        const x1 = Math.min(this.w - 1, Math.floor(xs[k + 1]));
        for (let px = x0; px <= x1; px += 1) this.set(px, py, c[0], c[1], c[2]);
      }
    }
  }

  /** Thick line: stamp circles along the segment. */
  drawLine(x1, y1, x2, y2, thickness, c) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(len / Math.max(1, thickness / 2)));
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      this.fillCircle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, thickness / 2, c);
    }
  }

  /** Circle outline (parametric points). */
  strokeCircle(cx, cy, r, thickness, c) {
    if (r <= 0) return;
    const steps = Math.max(24, Math.floor(2 * Math.PI * r));
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      this.fillCircle(cx + Math.cos(a) * r, cy + Math.sin(a) * r, thickness / 2, c);
    }
  }

  /** Rounded-rect fill (rect + corner circles). */
  fillRoundRect(x, y, w, h, r, c) {
    this.fillRect(x + r, y, w - 2 * r, h, c);
    this.fillRect(x, y + r, w, h - 2 * r, c);
    this.fillCircle(x + r, y + r, r, c);
    this.fillCircle(x + w - r, y + r, r, c);
    this.fillCircle(x + r, y + h - r, r, c);
    this.fillCircle(x + w - r, y + h - r, r, c);
  }
}

/** 5x7 bitmap font — only the glyphs the text GIFs need. */
const FONT5X7 = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  W: ['#...#', '#...#', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
};

/** Draw text with the bitmap font, scaled `scale` px per font pixel. */
function drawText(frame, text, cx, cy, scale, color) {
  const gw = 5 * scale;
  const gap = scale;
  const totalW = text.length * gw + (text.length - 1) * gap;
  const totalH = 7 * scale;
  let x = cx - totalW / 2;
  const y0 = cy - totalH / 2;
  for (const ch of text) {
    const glyph = FONT5X7[ch];
    if (!glyph) {
      x += gw + gap;
      continue;
    }
    for (let row = 0; row < 7; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        if (glyph[row][col] === '#') frame.fillRect(x + col * scale, y0 + row * scale, scale, scale, color);
      }
    }
    x += gw + gap;
  }
}

/** 5-point star polygon centred at (cx, cy), rotated by `rot`. */
function starPoints(cx, cy, outer, inner, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / 5;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

/** 4-point sparkle (concave diamond). */
function sparklePoints(cx, cy, r, rot = 0) {
  const pts = [];
  for (let i = 0; i < 8; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.22;
    const a = rot + (i * Math.PI) / 4;
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
  }
  return pts;
}

/** Heart polygon from the classic parametric heart curve. */
function heartPoints(cx, cy, s) {
  const pts = [];
  for (let i = 0; i <= 48; i += 1) {
    const t = (i / 48) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push([cx + (x / 16) * s, cy - (y / 16) * s]);
  }
  return pts;
}

const PALETTE = {
  red: [239, 68, 68],
  pink: [236, 72, 153],
  orange: [249, 115, 22],
  yellow: [250, 204, 21],
  green: [34, 197, 94],
  teal: [20, 184, 166],
  blue: [59, 130, 246],
  violet: [139, 92, 246],
  purple: [168, 85, 247],
  white: [255, 255, 255],
  sky: [56, 189, 248],
  gold: [245, 158, 11],
  brown: [146, 64, 14],
  dark: [31, 41, 55],
};
const BRIGHT = [PALETTE.red, PALETTE.pink, PALETTE.orange, PALETTE.yellow, PALETTE.green, PALETTE.teal, PALETTE.blue, PALETTE.violet];

/** Each generator draws one frame: (frame, t) with t in [0, 1). */
const GENERATORS = {
  'gif-confetti-rain': (() => {
    const rng = rngFor('gif-confetti-rain');
    const pieces = Array.from({ length: 26 }, () => ({
      c: BRIGHT[Math.floor(rng() * BRIGHT.length)],
      drift: (rng() - 0.5) * 40,
      phase: rng() * Math.PI * 2,
      size: 5 + rng() * 7,
      speed: 0.7 + rng() * 0.6,
      x: rng() * SIZE,
      y0: rng() * SIZE,
    }));
    return (f, t) => {
      for (const p of pieces) {
        const y = ((p.y0 + t * 260 * p.speed) % (SIZE + 20)) - 10;
        const x = p.x + Math.sin(t * Math.PI * 4 + p.phase) * 14 + p.drift * t;
        const wob = 0.6 + 0.4 * Math.sin(t * Math.PI * 6 + p.phase);
        f.fillRect(x - p.size / 2, y - (p.size / 2) * wob, p.size, p.size * wob, p.c);
      }
    };
  })(),

  'gif-firework-pop': (() => {
    const rng = rngFor('gif-firework-pop');
    const parts = Array.from({ length: 42 }, (_, i) => ({
      angle: (i / 42) * Math.PI * 2 + rng() * 0.2,
      c: BRIGHT[Math.floor(rng() * BRIGHT.length)],
      dist: 55 + rng() * 55,
    }));
    return (f, t) => {
      const p = t; // one burst per loop
      const r = easeOutCubic(p) * 100;
      f.strokeCircle(120, 120, 12 + r * 0.9, Math.max(1, 5 * (1 - p)), PALETTE.gold);
      for (const pt of parts) {
        const d = pt.dist * easeOutCubic(p);
        const size = Math.max(1, 6 * (1 - p) + 1);
        f.fillCircle(120 + Math.cos(pt.angle) * d, 120 + Math.sin(pt.angle) * d, size, pt.c);
      }
      if (p < 0.12) f.fillCircle(120, 120, 8 + p * 40, PALETTE.white);
    };
  })(),

  'gif-balloon-float': (f, t) => {
    const bob = Math.sin(t * Math.PI * 2) * 12;
    const sway = Math.sin(t * Math.PI * 2 + 0.6) * 8;
    const cx = 120 + sway * 0.4;
    const cy = 105 + bob;
    // string (slight S-curve)
    const pts = [];
    for (let i = 0; i <= 10; i += 1) {
      const s = i / 10;
      pts.push([cx + Math.sin(s * 3 + t * Math.PI * 2) * 6 * s, cy + 52 + s * 62]);
    }
    for (let i = 0; i + 1 < pts.length; i += 1) f.drawLine(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 2, PALETTE.dark);
    f.fillEllipse(cx, cy, 46, 54, PALETTE.red);
    f.fillEllipse(cx - 16, cy - 18, 14, 20, [255, 120, 120]);
    f.fillPolygon(
      [
        [cx - 8, cy + 52],
        [cx + 8, cy + 52],
        [cx, cy + 62],
      ],
      PALETTE.red,
    );
  },

  'gif-party-popper': (() => {
    const rng = rngFor('gif-party-popper');
    const bits = Array.from({ length: 30 }, () => ({
      angle: -Math.PI / 2 + (rng() - 0.5) * 2.2,
      c: BRIGHT[Math.floor(rng() * BRIGHT.length)],
      dist: 60 + rng() * 80,
      size: 4 + rng() * 6,
    }));
    return (f, t) => {
      const p = clamp01((t - 0.08) / 0.55);
      // cone (bottom centre)
      f.fillPolygon(
        [
          [100, 200],
          [140, 200],
          [120, 150],
        ],
        PALETTE.gold,
      );
      f.fillRect(100, 196, 40, 8, PALETTE.red);
      if (p > 0) {
        for (const b of bits) {
          const d = b.dist * easeOutCubic(p);
          const x = 120 + Math.cos(b.angle) * d;
          const y = 160 + Math.sin(b.angle) * d + p * p * 70; // gravity fall
          f.fillRect(x - b.size / 2, y - b.size / 4, b.size, b.size / 2, b.c);
        }
      }
      if (t < 0.08) f.fillCircle(120, 148, 6, PALETTE.white);
    };
  })(),

  'gif-falling-snow': (() => {
    const rng = rngFor('gif-falling-snow');
    const flakes = Array.from({ length: 30 }, () => ({
      phase: rng() * Math.PI * 2,
      r: 2 + rng() * 3.5,
      speed: 0.5 + rng() * 0.7,
      x: rng() * SIZE,
      y0: rng() * SIZE,
    }));
    return (f, t) => {
      for (const fl of flakes) {
        const y = ((fl.y0 + t * 170 * fl.speed) % (SIZE + 12)) - 6;
        const x = fl.x + Math.sin(t * Math.PI * 3 + fl.phase) * 12;
        f.fillCircle(x, y, fl.r, PALETTE.white);
      }
    };
  })(),

  'gif-rain-drops': (() => {
    const rng = rngFor('gif-rain-drops');
    const drops = Array.from({ length: 22 }, () => ({
      len: 16 + rng() * 14,
      speed: 0.8 + rng() * 0.5,
      x: rng() * SIZE,
      y0: rng() * SIZE,
    }));
    return (f, t) => {
      for (const d of drops) {
        const y = ((d.y0 + t * 420 * d.speed) % (SIZE + 40)) - 20;
        f.drawLine(d.x, y, d.x - 3, y + d.len, 2, PALETTE.sky);
      }
      // splash rings along the bottom, staggered
      for (let i = 0; i < 4; i += 1) {
        const p = (t * 2 + i / 4) % 1;
        f.strokeCircle(40 + i * 52, 222, 4 + p * 14, Math.max(1, 3 * (1 - p)), PALETTE.sky);
      }
    };
  })(),

  'gif-ocean-wave': (f, t) => {
    const phase = t * Math.PI * 2;
    // back wave (lighter)
    for (let x = 0; x < SIZE; x += 2) {
      const yTop = 118 + Math.sin((x / SIZE) * Math.PI * 2 + phase * 0.8) * 16;
      f.fillRect(x, yTop, 2, SIZE - yTop, [125, 211, 252]);
    }
    // front wave (deeper blue, crest rolls left -> right)
    for (let x = 0; x < SIZE; x += 2) {
      const yTop = 148 + Math.sin((x / SIZE) * Math.PI * 3 + phase) * 20;
      f.fillRect(x, yTop, 2, SIZE - yTop, PALETTE.blue);
    }
    // crest foam dots riding the front wave
    for (let i = 0; i < 8; i += 1) {
      const x = ((i / 8) * SIZE + t * 120) % SIZE;
      const y = 148 + Math.sin((x / SIZE) * Math.PI * 3 + phase) * 20;
      f.fillCircle(x, y, 3, PALETTE.white);
    }
  },

  'gif-falling-leaves': (() => {
    const rng = rngFor('gif-falling-leaves');
    const leaves = Array.from({ length: 10 }, () => ({
      c: [PALETTE.orange, PALETTE.gold, PALETTE.red, PALETTE.green][Math.floor(rng() * 4)],
      phase: rng() * Math.PI * 2,
      speed: 0.5 + rng() * 0.6,
      x: rng() * SIZE,
      y0: rng() * SIZE,
    }));
    return (f, t) => {
      for (const l of leaves) {
        const y = ((l.y0 + t * 150 * l.speed) % (SIZE + 16)) - 8;
        const x = l.x + Math.sin(t * Math.PI * 3 + l.phase) * 22;
        const tumble = Math.abs(Math.sin(t * Math.PI * 4 + l.phase));
        f.fillEllipse(x, y, 9, 4 + tumble * 6, l.c);
      }
    };
  })(),

  'gif-bouncing-ball': (f, t) => {
    // one bounce per second: two bounces per 2 s loop
    const p = (t * 2) % 1;
    const y = 196 - 130 * 4 * p * (1 - p); // parabola, 66..196
    const squash = clamp01(1 - Math.abs(y - 196) / 26); // 1 at floor
    const rx = 26 * (1 + 0.28 * squash);
    const ry = 26 * (1 - 0.3 * squash);
    f.fillEllipse(120, 204, 34, 5, [60, 60, 60]);
    f.fillEllipse(120, y, rx, ry, PALETTE.orange);
    f.fillEllipse(110, y - 8, 8, 8, [255, 190, 130]);
  },

  'gif-spinning-star': (f, t) => {
    const rot = t * Math.PI * 2;
    const s = 58 * (1 + 0.1 * Math.sin(t * Math.PI * 4));
    f.fillPolygon(starPoints(120, 120, s, s * 0.45, rot - Math.PI / 2), PALETTE.gold);
    f.fillPolygon(starPoints(120, 120, s * 0.45, s * 0.2, rot - Math.PI / 2), PALETTE.yellow);
  },

  'gif-orbiting-dots': (f, t) => {
    f.fillCircle(120, 120, 16, PALETTE.violet);
    const orbits = [
      { c: PALETTE.red, r: 42, speed: 1, size: 9 },
      { c: PALETTE.teal, r: 66, speed: -0.66, size: 11 },
      { c: PALETTE.gold, r: 90, speed: 0.5, size: 8 },
    ];
    for (const o of orbits) {
      f.strokeCircle(120, 120, o.r, 2, [180, 180, 180]);
      const a = t * Math.PI * 2 * o.speed;
      f.fillCircle(120 + Math.cos(a) * o.r, 120 + Math.sin(a) * o.r, o.size, o.c);
    }
  },

  'gif-pulsing-rings': (f, t) => {
    for (let i = 0; i < 3; i += 1) {
      const p = (t + i / 3) % 1;
      const r = 10 + p * 100;
      f.strokeCircle(120, 120, r, Math.max(1, 7 * (1 - p)), [PALETTE.teal, PALETTE.blue, PALETTE.violet][i]);
    }
    f.fillCircle(120, 120, 14, PALETTE.teal);
  },

  'gif-beating-heart': (f, t) => {
    // two beats per loop (lub-dub feel)
    const beat = Math.pow(Math.max(0, Math.sin(Math.PI * 2 * t * 2)), 3);
    const s = 62 * (1 + 0.2 * beat);
    f.fillPolygon(heartPoints(120, 128, s), PALETTE.red);
    f.fillEllipse(104, 100, 10, 12, [255, 120, 120]);
  },

  'gif-floating-hearts': (() => {
    const rng = rngFor('gif-floating-hearts');
    const hearts = Array.from({ length: 6 }, (_, i) => ({
      phase: i / 6,
      size: 16 + rng() * 14,
      x: 40 + rng() * 160,
    }));
    return (f, t) => {
      for (const h of hearts) {
        const p = (t + h.phase) % 1;
        const y = 215 - p * 190;
        const x = h.x + Math.sin(p * Math.PI * 3) * 10;
        const s = h.size * (p > 0.85 ? Math.max(0.05, 1 - (p - 0.85) / 0.15) : 1);
        f.fillPolygon(heartPoints(x, y, s), PALETTE.pink);
      }
    };
  })(),

  'gif-heart-burst': (() => {
    const rng = rngFor('gif-heart-burst');
    const parts = Array.from({ length: 26 }, (_, i) => ({
      angle: (i / 26) * Math.PI * 2 + rng() * 0.25,
      dist: 50 + rng() * 60,
    }));
    return (f, t) => {
      const p = t;
      const heartScale = Math.max(0.05, 62 * (1 - p * 2.4));
      if (heartScale > 2) f.fillPolygon(heartPoints(120, 122, heartScale), PALETTE.red);
      for (const pt of parts) {
        const d = pt.dist * easeOutCubic(Math.min(1, p * 1.4));
        const size = Math.max(1.5, 7 * (1 - p));
        f.fillCircle(120 + Math.cos(pt.angle) * d, 122 + Math.sin(pt.angle) * d, size, p < 0.5 ? PALETTE.pink : PALETTE.red);
      }
    };
  })(),

  'gif-sparkle-heart': (f, t) => {
    f.fillPolygon(heartPoints(120, 132, 58), PALETTE.pink);
    const spots = [
      [52, 52, 1.0],
      [188, 60, 1.4],
      [196, 150, 0.8],
      [44, 150, 1.2],
      [120, 34, 1.6],
      [176, 96, 0.9],
    ];
    for (const [x, y, speed] of spots) {
      const s = 6 + 10 * Math.abs(Math.sin(t * Math.PI * 2 * speed + x));
      f.fillPolygon(sparklePoints(x, y, s), PALETTE.gold);
    }
  },

  'gif-blinking-sale': (f, t) => {
    const visible = t < 0.35 || (t >= 0.5 && t < 0.85);
    f.fillRoundRect(28, 88, 184, 64, 14, PALETTE.dark);
    if (visible) drawText(f, 'SALE', 120, 120, 7, PALETTE.yellow);
  },

  'gif-new-badge': (f, t) => {
    const s = 1 + 0.09 * Math.sin(t * Math.PI * 2);
    const w = 150 * s;
    const h = 76 * s;
    f.fillRoundRect(120 - w / 2, 120 - h / 2, w, h, 18 * s, PALETTE.red);
    drawText(f, 'NEW', 120, 120, 7, PALETTE.white);
  },

  'gif-arrow-bounce': (f, t) => {
    const y = 96 + 44 * Math.abs(Math.sin(Math.PI * 2 * t));
    f.fillPolygon(
      [
        [120, y + 52],
        [78, y],
        [102, y],
        [102, y - 52],
        [138, y - 52],
        [138, y],
        [162, y],
      ],
      PALETTE.teal,
    );
  },

  'gif-star-twinkle': (f, t) => {
    const s = 52 * (0.85 + 0.3 * Math.abs(Math.sin(t * Math.PI * 2)));
    f.fillPolygon(starPoints(120, 122, s, s * 0.45), PALETTE.gold);
    const spots = [
      [52, 56, 1.3],
      [188, 66, 0.9],
      [196, 168, 1.5],
      [48, 168, 1.1],
    ];
    for (const [x, y, speed] of spots) {
      const r = 4 + 8 * Math.abs(Math.sin(t * Math.PI * 2 * speed + y));
      f.fillPolygon(sparklePoints(x, y, r), PALETTE.yellow);
    }
  },

  'gif-wobble-blob': (f, t) => {
    const wob = t * Math.PI * 2;
    const cx = 120 + Math.sin(wob) * 18;
    const pts = [];
    for (let i = 0; i < 48; i += 1) {
      const a = (i / 48) * Math.PI * 2;
      const r = 62 * (1 + 0.14 * Math.sin(3 * a + wob) + 0.08 * Math.sin(5 * a - wob));
      pts.push([cx + Math.cos(a) * r, 122 + Math.sin(a) * r * 0.92]);
    }
    f.fillPolygon(pts, PALETTE.violet);
    // eyes that follow the wobble
    const ex = Math.sin(wob) * 6;
    f.fillCircle(cx - 20 + ex, 112, 7, PALETTE.white);
    f.fillCircle(cx + 20 + ex, 112, 7, PALETTE.white);
    f.fillCircle(cx - 20 + ex, 112, 3.5, PALETTE.dark);
    f.fillCircle(cx + 20 + ex, 112, 3.5, PALETTE.dark);
  },

  'gif-jumping-dot': (f, t) => {
    const p = t; // one hop per loop
    const y = 196 - 120 * 4 * p * (1 - p);
    const squash = clamp01(1 - Math.abs(y - 196) / 22);
    f.fillEllipse(120, 208, 30, 4, [60, 60, 60]);
    f.fillEllipse(120, y, 24 * (1 + 0.25 * squash), 24 * (1 - 0.28 * squash), PALETTE.pink);
    f.fillEllipse(112, y - 7, 6, 6, [255, 170, 200]);
  },

  'gif-swinging-pendulum': (f, t) => {
    const angle = 0.62 * Math.sin(t * Math.PI * 2);
    const px = 120;
    const py = 44;
    const len = 128;
    const bx = px + Math.sin(angle) * len;
    const by = py + Math.cos(angle) * len;
    f.fillCircle(px, py, 8, PALETTE.dark);
    f.drawLine(px, py, bx, by, 5, PALETTE.dark);
    f.fillCircle(bx, by, 26, PALETTE.blue);
    f.fillCircle(bx - 8, by - 8, 7, [150, 200, 255]);
  },

  'gif-rolling-ball': (f, t) => {
    const x = -28 + t * (SIZE + 56);
    const y = 196;
    const r = 26;
    f.fillEllipse(120, 222, 200, 5, [60, 60, 60]);
    f.fillCircle(x, y, r, PALETTE.green);
    // rotation marker: a dot on the rim, angle = distance / radius
    const a = (x + 28) / r;
    f.fillCircle(x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8), 5, PALETTE.white);
    f.fillCircle(x, y, 6, PALETTE.white);
  },
};

const IDS = Object.keys(GENERATORS);
if (IDS.length !== 24) {
  // Warn, never fail the build: a missing generator degrades the GIPHY
  // section (fewer GIFs), it must not break Pages/CI/EXE builds.
  console.warn(`[vidora] build-gifs: expected 24 GIF generators, found ${IDS.length}`);
}

function encodeGif(id, draw) {
  const encoder = GIFEncoder();
  for (let i = 0; i < FRAMES; i += 1) {
    const frame = new Frame();
    draw(frame, i / FRAMES);
    const rgba = frame.data;
    const palette = quantize(rgba, 256, { format: 'rgba4444', oneBitAlpha: true });
    const index = applyPalette(rgba, palette, 'rgba4444');
    let transparentIndex = palette.findIndex((c) => c[3] === 0);
    if (transparentIndex < 0) transparentIndex = 0;
    encoder.writeFrame(index, SIZE, SIZE, {
      delay: DELAY_MS,
      palette,
      repeat: i === 0 ? 0 : undefined,
      transparent: true,
      transparentIndex,
    });
  }
  encoder.finish();
  return encoder.bytes();
}

mkdirSync(OUT, { recursive: true });
let totalBytes = 0;
let failed = 0;
for (const id of IDS) {
  try {
    const bytes = encodeGif(id, GENERATORS[id]);
    const path = join(OUT, `${id}.gif`);
    writeFileSync(path, bytes);
    totalBytes += bytes.length;
    console.log(`${id}.gif  ${bytes.length} bytes`);
  } catch (err) {
    // One bad GIF must not fail the build (same policy as unzip-media):
    // warn, skip it, keep generating the rest. A stale file from a
    // previous run stays on disk if regeneration of that id fails.
    failed += 1;
    console.warn(`[vidora] build-gifs: failed to generate ${id}.gif: ${err?.message ?? err}`);
  }
}
if (failed > 0) console.warn(`[vidora] build-gifs: ${failed} GIF(s) failed, ${IDS.length - failed} generated`);
console.log(`\n${IDS.length - failed} GIFs, ${totalBytes} bytes total, in ${OUT}`);
