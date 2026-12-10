/**
 * Realistic template-video scenes (v1.0.28, user order 2026-12-10:
 * "realistic videos lagin us hisab sy bnao").
 *
 * CapCut template cards (reference #05/#06/#29) show real camera
 * footage. The v1.0.27 previews were flat cartoon scenes with
 * illustrated faces, which the owner rejected. This module renders
 * ORIGINAL photorealistic-style environments on canvas — golden-hour
 * valley lake, city night with bokeh, ocean sunset, misty mountains,
 * neon rain street, desert dunes, forest light — with the cues that
 * make footage read as a camera shot rather than an illustration:
 *
 *  - multi-stop skies, layered sun glow + lens-flare ghosts
 *  - soft radial-gradient clouds with shaded undersides (no flat
 *    circles), atmospheric haze between depth layers
 *  - fractal mountain ridges with slope texture and snow speckle
 *  - water with a jittered sun-reflection column and shimmer
 *  - wet-street / neon reflections, long-exposure light trails
 *  - depth of field: blurred foreground foliage and bokeh discs
 *  - camera feel: slow push-in, parallax between layers, subtle
 *    handheld sway
 *  - film finish: grain, vignette, warm/teal grade, light leak
 *
 * No people, no cartoon faces, no flat shape stickers, no binary
 * assets — everything is seeded procedural canvas, text-pushable.
 * Layers are pre-rendered once per seed+size and composited per
 * frame, so many cards can animate at once.
 */

type Ctx = CanvasRenderingContext2D;
export type RealSceneKind = 'valley' | 'cityNight' | 'ocean' | 'mist' | 'neon' | 'desert' | 'forest';
const KINDS: RealSceneKind[] = ['valley', 'cityNight', 'ocean', 'mist', 'neon', 'desert', 'forest'];

interface Palette {
  sky: string[]; // top -> horizon
  sun: string;
  glow: string;
  far: string;
  mid: string;
  near: string;
  ground: string;
  water: [string, string];
  accent: string;
  accent2: string;
  night: boolean;
}

const PALETTES: Record<RealSceneKind, Palette[]> = {
  valley: [
    { sky: ['#2e4a7a', '#7d9cc4', '#e8c39a', '#f7d9a8'], sun: '#fff3d6', glow: '#ffbe78', far: '#7f95b0', mid: '#4c6448', near: '#24381f', ground: '#16240f', water: ['#c9a06b', '#3d5a66'], accent: '#ffd9a0', accent2: '#7fb069', night: false },
    { sky: ['#3b3f6b', '#8a6d9e', '#e59a7a', '#f9c784'], sun: '#ffe9c4', glow: '#ff9e6b', far: '#8b93ad', mid: '#46543e', near: '#1f2d1a', ground: '#121f0e', water: ['#d99a6c', '#40586b'], accent: '#ffc98a', accent2: '#5f8f52', night: false },
  ],
  cityNight: [
    { sky: ['#050914', '#0d1830', '#1d2c4a', '#31435f'], sun: '#f4f7ff', glow: '#8fb7ff', far: '#26334d', mid: '#141f33', near: '#0a101d', ground: '#060a12', water: ['#16233a', '#05080f'], accent: '#ffb86b', accent2: '#7fd4ff', night: true },
    { sky: ['#0a0618', '#1c1233', '#33204d', '#4a2c50'], sun: '#ffeef7', glow: '#c99aff', far: '#342a52', mid: '#1d1736', near: '#0e0a1f', ground: '#070512', water: ['#241a40', '#080614'], accent: '#ffc46b', accent2: '#ff8fb5', night: true },
  ],
  ocean: [
    { sky: ['#274b73', '#6f97b8', '#e9b98a', '#ffd9a3'], sun: '#fff2cf', glow: '#ffb877', far: '#5d7f96', mid: '#2e5d6e', near: '#173c46', ground: '#8a6a4a', water: ['#e0a56e', '#1d4e5e'], accent: '#ffd9a0', accent2: '#9fd8d2', night: false },
    { sky: ['#3a3a63', '#7d6a96', '#e08e79', '#f7bd8a'], sun: '#ffe6bd', glow: '#ff9a70', far: '#6a6a92', mid: '#37586b', near: '#1b3542', ground: '#7d5f45', water: ['#dd9668', '#26495c'], accent: '#ffc98a', accent2: '#8fc9c4', night: false },
  ],
  mist: [
    { sky: ['#5d748c', '#93a9ba', '#cfd6cf', '#ece5d3'], sun: '#fff6dd', glow: '#f2d8a7', far: '#93a7b4', mid: '#5c7368', near: '#2c4238', ground: '#16241d', water: ['#b9c4bd', '#43584f'], accent: '#f2d8a7', accent2: '#8fb8a5', night: false },
    { sky: ['#4a5d7d', '#8296b3', '#c3b8b4', '#ecd9bd'], sun: '#ffedd0', glow: '#eec39a', far: '#8494ad', mid: '#4e6459', near: '#243a30', ground: '#111f18', water: ['#aebbb2', '#3a5049'], accent: '#eec39a', accent2: '#7fae9c', night: false },
  ],
  neon: [
    { sky: ['#04060f', '#0a1226', '#14203d', '#1d2c4d'], sun: '#eaf6ff', glow: '#6bc7ff', far: '#1b2947', mid: '#101a30', near: '#080e1c', ground: '#05080f', water: ['#12203c', '#04070d'], accent: '#ff5fa2', accent2: '#37e0ff', night: true },
    { sky: ['#0b0514', '#1a0f2e', '#2a1845', '#3a2154'], sun: '#ffeef7', glow: '#b98aff', far: '#2c1f4d', mid: '#1a1233', near: '#0d0820', ground: '#070414', water: ['#20163f', '#06030f'], accent: '#ff7a59', accent2: '#4de3ff', night: true },
  ],
  desert: [
    { sky: ['#46618c', '#93a7bd', '#e8bd8d', '#f9d9a8'], sun: '#fff3d6', glow: '#ffc078', far: '#c49a6b', mid: '#a87c4f', near: '#7d5836', ground: '#5d3f24', water: ['#e8bd8d', '#a87c4f'], accent: '#ffd9a0', accent2: '#e8a56b', night: false },
    { sky: ['#54456e', '#9a7d94', '#e59a7a', '#f9c784'], sun: '#ffe9c4', glow: '#ff9e6b', far: '#bd8d63', mid: '#9c6f47', near: '#704c2e', ground: '#4f331d', water: ['#e59a7a', '#9c6f47'], accent: '#ffc98a', accent2: '#dd8a5a', night: false },
  ],
  forest: [
    { sky: ['#39543f', '#6d8a5f', '#c9c98d', '#f2dfae'], sun: '#fff6d8', glow: '#ffe29a', far: '#5d7a58', mid: '#35512f', near: '#1c3319', ground: '#0f200d', water: ['#c9c98d', '#35512f'], accent: '#ffe29a', accent2: '#9fd07a', night: false },
    { sky: ['#2e4a4a', '#5d7f6b', '#b8c48d', '#eed9a8'], sun: '#fff2cf', glow: '#f7d98a', far: '#52705e', mid: '#2c4a33', near: '#162b1a', ground: '#0b1c0e', water: ['#b8c48d', '#2c4a33'], accent: '#f7d98a', accent2: '#8fc97a', night: false },
  ],
};

/* ---------------- colour helpers ---------------- */
function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
function mix(a: string, b: string, t: number): string {
  const A = rgb(a); const B = rgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}

/* ---------------- seeded rng ---------------- */
function hashSeed(seed: string): number {
  let h = 5381;
  for (let i = 0; i < seed.length; i += 1) h = ((h * 33) ^ seed.charCodeAt(i)) >>> 0;
  return h;
}
function rng(seed: string): () => number {
  let a = hashSeed(seed) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- soft drawing primitives ---------------- */
function softDisc(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number): void {
  if (r <= 0 || alpha <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.55, rgba(color, alpha * 0.45));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function sky(ctx: Ctx, w: number, h: number, p: Palette, sunX: number, sunY: number, rand: () => number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  const stops = [0, 0.42, 0.72, 1];
  p.sky.forEach((c, i) => g.addColorStop(stops[i] ?? 1, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  if (p.night) {
    for (let i = 0; i < 140; i += 1) {
      const x = rand() * w; const y = rand() * h * 0.55;
      ctx.globalAlpha = 0.15 + rand() * 0.7;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, rand() > 0.92 ? 1.8 : 1, rand() > 0.92 ? 1.8 : 1);
    }
    ctx.globalAlpha = 1;
  }
  // Layered sun/moon glow — wide halo, warm core, bright disc.
  softDisc(ctx, sunX, sunY, w * 0.85, p.glow, 0.34);
  softDisc(ctx, sunX, sunY, w * 0.42, p.glow, 0.62);
  softDisc(ctx, sunX, sunY, w * 0.16, p.sun, 0.85);
  const discR = w * (p.night ? 0.035 : 0.055);
  const dg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, discR);
  dg.addColorStop(0, '#ffffff');
  dg.addColorStop(0.75, rgba(p.sun, 0.95));
  dg.addColorStop(1, rgba(p.sun, 0));
  ctx.fillStyle = dg;
  ctx.fillRect(sunX - discR, sunY - discR, discR * 2, discR * 2);
  // Horizontal haze near the horizon.
  const hz = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.78);
  hz.addColorStop(0, 'rgba(255,255,255,0)');
  hz.addColorStop(0.7, rgba(p.sky[3], 0.28));
  hz.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hz;
  ctx.fillRect(0, h * 0.42, w, h * 0.36);
}

function clouds(ctx: Ctx, w: number, h: number, p: Palette, rand: () => number, warm: boolean): void {
  const bands = 4;
  for (let b = 0; b < bands; b += 1) {
    const cy = h * (0.08 + b * 0.1 + rand() * 0.04);
    const cx = w * (0.15 + rand() * 0.7);
    const spread = w * (0.34 + rand() * 0.3);
    const puffs = 22;
    for (let i = 0; i < puffs; i += 1) {
      const t = i / (puffs - 1);
      const x = cx + (t - 0.5) * spread + (rand() - 0.5) * w * 0.05;
      const y = cy + Math.sin(t * Math.PI) * -h * 0.018 + (rand() - 0.5) * h * 0.02;
      const r = w * (0.035 + Math.sin(t * Math.PI) * 0.05) * (0.7 + rand() * 0.6);
      // Shaded underside first, lit top offset up.
      softDisc(ctx, x, y + r * 0.32, r, p.night ? '#0a1226' : mix(p.sky[1], '#8a97a8', 0.35), p.night ? 0.1 : 0.045);
      softDisc(ctx, x, y, r, warm ? '#fff6e8' : '#ffffff', p.night ? 0.04 : 0.11);
    }
  }
}

/** Fractal ridge silhouette points across the width. */
function ridgePoints(w: number, baseY: number, amp: number, rand: () => number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const n = 72;
  const p1 = rand() * 6.28; const p2 = rand() * 6.28; const p3 = rand() * 6.28;
  const f1 = 1.6 + rand() * 1.4; const f2 = 4 + rand() * 3; const f3 = 9 + rand() * 7;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const v = 0.55 + 0.26 * Math.sin(t * f1 * 6.28 + p1) + 0.09 * Math.sin(t * f2 * 6.28 + p2) + 0.02 * Math.sin(t * f3 * 6.28 + p3);
    pts.push([t * w, baseY - amp * Math.max(0.08, Math.min(1, v))]);
  }
  return pts;
}

function ridge(ctx: Ctx, w: number, h: number, baseY: number, amp: number, color: string, rand: () => number, opts: { snow?: boolean; texture?: number; light?: string } = {}): void {
  const pts = ridgePoints(w, baseY, amp, rand);
  const path = new Path2D();
  path.moveTo(-6, h + 6);
  pts.forEach(([x, y]) => path.lineTo(x, y));
  path.lineTo(w + 6, h + 6);
  path.closePath();
  const g = ctx.createLinearGradient(0, baseY - amp, 0, h);
  g.addColorStop(0, mix(color, '#ffffff', 0.06));
  g.addColorStop(0.45, color);
  g.addColorStop(1, mix(color, '#000000', 0.42));
  ctx.fillStyle = g;
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  // Slope texture: thousands of tiny tonal specks + light streaks.
  const tex = opts.texture ?? 500;
  for (let i = 0; i < tex; i += 1) {
    const x = rand() * w;
    const y = baseY - amp + rand() * (h - baseY + amp);
    ctx.globalAlpha = 0.04 + rand() * 0.1;
    ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#000000';
    ctx.fillRect(x, y, 1 + rand() * 2.4, 1 + rand() * 2.4);
  }
  ctx.globalAlpha = 1;
  if (opts.light) {
    for (let i = 0; i < 26; i += 1) {
      const x = rand() * w; const y = baseY - amp * rand();
      softDisc(ctx, x, y, w * (0.03 + rand() * 0.06), opts.light, 0.1);
    }
  }
  ctx.restore();
  if (opts.snow) {
    for (const [x, y] of pts) {
      if (y < baseY - amp * 0.78 && rand() > 0.35) {
        softDisc(ctx, x, y + amp * 0.03, w * (0.02 + rand() * 0.03), '#ffffff', 0.5);
      }
    }
  }
  // Rim light along the crest.
  ctx.strokeStyle = 'rgba(255,244,220,0.35)';
  ctx.lineWidth = Math.max(1, w * 0.003);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

function fogBand(ctx: Ctx, w: number, y: number, thickness: number, alpha: number, color = '#ffffff'): void {
  const g = ctx.createLinearGradient(0, y - thickness, 0, y + thickness);
  g.addColorStop(0, rgba(color.startsWith('#') ? color : '#ffffff', 0));
  g.addColorStop(0.5, rgba(color.startsWith('#') ? color : '#ffffff', alpha));
  g.addColorStop(1, rgba(color.startsWith('#') ? color : '#ffffff', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, y - thickness, w, thickness * 2);
}

function water(ctx: Ctx, w: number, h: number, topY: number, p: Palette, sunX: number, rand: () => number): void {
  const g = ctx.createLinearGradient(0, topY, 0, h);
  g.addColorStop(0, mix(p.water[0], '#ffffff', 0.18));
  g.addColorStop(0.25, p.water[0]);
  g.addColorStop(1, p.water[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, topY, w, h - topY);
  // Sun reflection column: jittered horizontal glints, widening down.
  for (let i = 0; i < 240; i += 1) {
    const t = Math.pow(rand(), 0.8);
    const y = topY + t * (h - topY);
    const spread = w * (0.02 + t * 0.16);
    const x = sunX + (rand() - 0.5) * 2 * spread;
    const len = w * (0.012 + rand() * 0.05) * (0.5 + t);
    ctx.globalAlpha = (0.12 + rand() * 0.55) * (1 - t * 0.35);
    ctx.fillStyle = rand() > 0.3 ? p.sun : '#ffffff';
    ctx.fillRect(x - len / 2, y, len, Math.max(1, h * 0.0022));
  }
  // General sparkle + dark ripple strokes.
  for (let i = 0; i < 320; i += 1) {
    const x = rand() * w; const y = topY + rand() * (h - topY);
    const len = w * (0.01 + rand() * 0.045);
    ctx.globalAlpha = 0.05 + rand() * 0.22;
    ctx.fillStyle = rand() > 0.45 ? '#ffffff' : '#000000';
    ctx.fillRect(x, y, len, Math.max(1, h * 0.0018));
  }
  ctx.globalAlpha = 1;
  fogBand(ctx, w, topY + h * 0.012, h * 0.02, 0.22);
}

function treeLine(ctx: Ctx, w: number, baseY: number, height: number, color: string, rand: () => number): void {
  // Forest mass: overlapping soft canopy blobs, no triangle pines.
  for (let i = 0; i < 240; i += 1) {
    const x = rand() * w;
    const t = rand();
    const y = baseY - t * height;
    const r = height * (0.1 + rand() * 0.22) * (1 - t * 0.4);
    softDisc(ctx, x, y, r, mix(color, '#000000', rand() * 0.4), 0.32);
  }
  const g = ctx.createLinearGradient(0, baseY - height * 0.4, 0, baseY + height);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.55, rgba(color, 0.85));
  g.addColorStop(1, mix(color, '#000000', 0.35));
  ctx.fillStyle = g;
  ctx.fillRect(0, baseY - height * 0.4, w, height * 1.4);
}

function buildings(ctx: Ctx, w: number, h: number, baseY: number, color: string, p: Palette, rand: () => number, lit: boolean, minH: number, maxH: number): void {
  let x = -w * 0.03;
  while (x < w * 1.02) {
    const bw = w * (0.07 + rand() * 0.11);
    const bh = h * (minH + rand() * (maxH - minH));
    const top = baseY - bh;
    const g = ctx.createLinearGradient(x, top, x + bw, baseY);
    g.addColorStop(0, mix(color, '#ffffff', 0.1));
    g.addColorStop(0.5, color);
    g.addColorStop(1, mix(color, '#000000', 0.45));
    ctx.fillStyle = g;
    ctx.fillRect(x, top, bw, bh + 4);
    if (rand() > 0.55) ctx.fillRect(x + bw * 0.44, top - h * 0.035, bw * 0.07, h * 0.035); // rooftop block
    if (rand() > 0.8) { // antenna + beacon
      ctx.fillRect(x + bw * 0.5, top - h * 0.09, Math.max(1, w * 0.003), h * 0.09);
      softDisc(ctx, x + bw * 0.5, top - h * 0.09, w * 0.016, '#ff4d4d', 0.8);
    }
    if (lit) {
      const cols = Math.max(2, Math.floor(bw / (w * 0.022)));
      const rows = Math.max(4, Math.floor(bh / (h * 0.032)));
      for (let rI = 0; rI < rows; rI += 1) {
        for (let cI = 0; cI < cols; cI += 1) {
          if (rand() > 0.52) continue;
          const wx = x + bw * 0.12 + (cI / cols) * bw * 0.76;
          const wy = top + h * 0.025 + (rI / rows) * bh * 0.92;
          const warmWin = rand() > 0.28;
          ctx.globalAlpha = 0.35 + rand() * 0.65;
          ctx.fillStyle = warmWin ? (rand() > 0.5 ? '#ffd9a0' : '#ffb86b') : '#bfe3ff';
          ctx.fillRect(wx, wy, Math.max(1.4, bw * 0.07), Math.max(1.8, h * 0.011));
          if (rand() > 0.93) softDisc(ctx, wx, wy, w * 0.02, warmWin ? p.accent : p.accent2, 0.35);
        }
      }
      ctx.globalAlpha = 1;
    }
    x += bw + w * (0.004 + rand() * 0.014);
  }
}

function wetStreet(ctx: Ctx, w: number, h: number, topY: number, p: Palette, rand: () => number, neon: boolean): void {
  const g = ctx.createLinearGradient(0, topY, 0, h);
  g.addColorStop(0, mix(p.ground, '#ffffff', 0.14));
  g.addColorStop(0.3, p.ground);
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, topY, w, h - topY);
  // Vertical reflection streaks under lights.
  const cols = neon ? [p.accent, p.accent2, '#ffd9a0', '#ffffff'] : ['#ffb86b', '#bfe3ff', '#ffffff', p.accent];
  for (let i = 0; i < 130; i += 1) {
    const x = rand() * w;
    const len = (h - topY) * (0.15 + rand() * 0.75);
    const wid = Math.max(1, w * (0.002 + rand() * 0.008));
    const c = cols[Math.floor(rand() * cols.length)];
    const rg = ctx.createLinearGradient(0, topY, 0, topY + len);
    rg.addColorStop(0, rgba(c, 0.5));
    rg.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(x, topY + rand() * h * 0.02, wid, len);
  }
  // Puddle sparkle.
  for (let i = 0; i < 200; i += 1) {
    ctx.globalAlpha = 0.05 + rand() * 0.25;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(rand() * w, topY + rand() * (h - topY), w * (0.008 + rand() * 0.03), 1);
  }
  ctx.globalAlpha = 1;
  fogBand(ctx, w, topY + h * 0.01, h * 0.018, 0.16, p.accent2);
}

function bokehField(ctx: Ctx, w: number, h: number, colors: string[], rand: () => number, count: number, maxR: number, alpha: number): void {
  for (let i = 0; i < count; i += 1) {
    const x = rand() * w; const y = rand() * h;
    const r = w * (0.015 + rand() * maxR);
    const c = colors[Math.floor(rand() * colors.length)];
    const g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
    g.addColorStop(0, rgba(c, alpha * (0.5 + rand() * 0.5)));
    g.addColorStop(0.82, rgba(c, alpha * 0.9));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ---------------- scene layer builders ---------------- */
interface SceneLayers {
  far: HTMLCanvasElement;
  mid: HTMLCanvasElement;
  near: HTMLCanvasElement;
  fg: HTMLCanvasElement;
  kind: RealSceneKind;
  palette: Palette;
  sunX: number; // fraction of frame width
  sunY: number;
  waterTop: number | null; // fraction of frame height
  rain: boolean;
  seed: string;
}

function layerCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  return [c, c.getContext('2d') as Ctx];
}

function buildLayers(seed: string, w: number, h: number): SceneLayers {
  const hash = hashSeed(seed);
  const kind = KINDS[hash % KINDS.length];
  const palettes = PALETTES[kind];
  const p = palettes[Math.floor(hash / KINDS.length) % palettes.length];
  const rand = rng(seed);
  const LW = w * 1.26;
  const LH = h * 1.26;
  const sunXF = 0.28 + rand() * 0.44;
  const sunYF = kind === 'cityNight' || kind === 'neon' ? 0.14 + rand() * 0.1 : 0.3 + rand() * 0.16;
  const sunX = LW * sunXF;
  const sunY = LH * sunYF;
  let waterTop: number | null = null;
  let rain = false;

  const [far, f] = layerCanvas(LW, LH);
  const [mid, m] = layerCanvas(LW, LH);
  const [near, n] = layerCanvas(LW, LH);

  sky(f, LW, LH, p, sunX, sunY, rand);
  clouds(f, LW, LH, p, rand, !p.night);

  if (kind === 'valley') {
    ridge(f, LW, LH, LH * 0.62, LH * 0.25, p.far, rand, { snow: true, texture: 700, light: p.glow });
    fogBand(f, LW, LH * 0.6, LH * 0.05, 0.3);
    ridge(m, LW, LH, LH * 0.72, LH * 0.2, p.mid, rand, { texture: 1400, light: p.accent2 });
    treeLine(m, LW, LH * 0.74, LH * 0.13, mix(p.mid, '#000000', 0.25), rand);
    waterTop = 0.7;
    water(m, LW, LH, LH * waterTop, p, sunX, rand);
    treeLine(n, LW, LH * 1.02, LH * 0.16, p.near, rand);
    // Meadow foreground with flower speckle.
    const g = n.createLinearGradient(0, LH * 0.9, 0, LH);
    g.addColorStop(0, rgba(p.ground, 0));
    g.addColorStop(1, p.ground);
    n.fillStyle = g;
    n.fillRect(0, LH * 0.9, LW, LH * 0.1);
    for (let i = 0; i < 160; i += 1) {
      n.globalAlpha = 0.25 + rand() * 0.6;
      n.fillStyle = ['#ffd9a0', '#ffffff', '#f2a7c3'][Math.floor(rand() * 3)];
      n.fillRect(rand() * LW, LH * (0.93 + rand() * 0.07), 1.6, 1.6);
    }
    n.globalAlpha = 1;
  } else if (kind === 'mist') {
    ridge(f, LW, LH, LH * 0.58, LH * 0.27, p.far, rand, { snow: true, texture: 500 });
    fogBand(f, LW, LH * 0.56, LH * 0.07, 0.42);
    ridge(m, LW, LH, LH * 0.74, LH * 0.26, p.mid, rand, { texture: 900, light: p.accent2 });
    fogBand(m, LW, LH * 0.72, LH * 0.06, 0.36);
    ridge(n, LW, LH, LH * 1.04, LH * 0.3, p.near, rand, { texture: 1100 });
    treeLine(n, LW, LH * 1.0, LH * 0.2, p.ground, rand);
    fogBand(n, LW, LH * 0.82, LH * 0.05, 0.2);
  } else if (kind === 'ocean') {
    ridge(f, LW, LH, LH * 0.56, LH * 0.1, p.far, rand, { texture: 300 });
    fogBand(f, LW, LH * 0.55, LH * 0.04, 0.3);
    waterTop = 0.54;
    water(m, LW, LH, LH * waterTop, p, sunX, rand);
    // Wave bands + foam lines rolling to shore.
    for (let i = 0; i < 7; i += 1) {
      const y = LH * (0.62 + i * 0.045);
      m.strokeStyle = `rgba(255,255,255,${0.1 + i * 0.05})`;
      m.lineWidth = Math.max(1, LH * 0.004) * (1 + i * 0.3);
      m.beginPath();
      for (let x = 0; x <= LW; x += LW / 40) {
        const yy = y + Math.sin(x / LW * 9 + i * 1.7) * LH * 0.006;
        if (x === 0) m.moveTo(x, yy); else m.lineTo(x, yy);
      }
      m.stroke();
    }
    // Wet sand foreground with sun sheen.
    const g = n.createLinearGradient(0, LH * 0.86, 0, LH);
    g.addColorStop(0, mix(p.ground, '#ffffff', 0.25));
    g.addColorStop(0.4, p.ground);
    g.addColorStop(1, mix(p.ground, '#000000', 0.4));
    n.fillStyle = g;
    n.beginPath();
    n.moveTo(0, LH * 0.9);
    n.quadraticCurveTo(LW * 0.5, LH * 0.84, LW, LH * 0.92);
    n.lineTo(LW, LH); n.lineTo(0, LH);
    n.closePath(); n.fill();
    softDisc(n, sunX, LH * 0.93, LW * 0.3, p.glow, 0.28);
    n.strokeStyle = 'rgba(255,255,255,0.75)';
    n.lineWidth = Math.max(1.5, LH * 0.006);
    n.beginPath();
    n.moveTo(0, LH * 0.9);
    n.quadraticCurveTo(LW * 0.5, LH * 0.84, LW, LH * 0.92);
    n.stroke();
  } else if (kind === 'cityNight') {
    buildings(f, LW, LH, LH * 0.8, p.far, p, rand, true, 0.34, 0.62);
    fogBand(f, LW, LH * 0.66, LH * 0.09, 0.14, p.accent2);
    buildings(m, LW, LH, LH * 0.84, p.mid, p, rand, true, 0.24, 0.5);
    // Long-exposure traffic light trails.
    for (const [yy, c] of [[0.8, '#ffffff'], [0.815, '#ff5a4d'], [0.83, '#ffd9a0']] as const) {
      const tg = m.createLinearGradient(0, 0, LW, 0);
      tg.addColorStop(0, rgba(c, 0));
      tg.addColorStop(0.25, rgba(c, 0.55));
      tg.addColorStop(0.75, rgba(c, 0.55));
      tg.addColorStop(1, rgba(c, 0));
      m.fillStyle = tg;
      m.fillRect(0, LH * yy, LW, Math.max(1.5, LH * 0.005));
      softDisc(m, LW * 0.5, LH * yy, LW * 0.4, c, 0.1);
    }
    wetStreet(n, LW, LH, LH * 0.84, p, rand, false);
    bokehField(n, LW, LH, [p.accent, p.accent2, '#ffffff'], rand, 26, 0.05, 0.16);
  } else if (kind === 'neon') {
    rain = true;
    buildings(f, LW, LH, LH * 0.78, p.far, p, rand, true, 0.4, 0.68);
    // Side walls with neon glow strips (no lettering, no logos).
    for (const side of [0, 1]) {
      const x0 = side === 0 ? 0 : LW;
      const x1 = side === 0 ? LW * 0.3 : LW * 0.7;
      const g = m.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, mix(p.near, '#000000', 0.3));
      g.addColorStop(1, rgba(p.near, 0.25));
      m.fillStyle = g;
      m.beginPath();
      m.moveTo(x0, LH * 0.08);
      m.lineTo(x1, LH * 0.3);
      m.lineTo(x1, LH * 0.82);
      m.lineTo(x0, LH);
      m.closePath(); m.fill();
      const stripCols = [p.accent, p.accent2, '#ffd9a0'];
      for (let i = 0; i < 5; i += 1) {
        const t = 0.16 + i * 0.17;
        const sx = x0 + (x1 - x0) * (0.25 + rand() * 0.55);
        const sy = LH * t;
        const c = stripCols[Math.floor(rand() * stripCols.length)];
        softDisc(m, sx, sy, LW * 0.09, c, 0.4);
        m.fillStyle = rgba(c, 0.9);
        const sw = LW * (0.012 + rand() * 0.02);
        const sh = LH * (0.05 + rand() * 0.1);
        m.fillRect(sx - sw / 2, sy - sh / 2, sw, sh);
        m.fillStyle = 'rgba(255,255,255,0.85)';
        m.fillRect(sx - sw * 0.18, sy - sh / 2, sw * 0.36, sh);
      }
    }
    // Hanging bulb string across the street.
    m.strokeStyle = 'rgba(255,255,255,0.25)';
    m.lineWidth = Math.max(1, LW * 0.002);
    m.beginPath();
    m.moveTo(LW * 0.08, LH * 0.24);
    m.quadraticCurveTo(LW * 0.5, LH * 0.36, LW * 0.92, LH * 0.24);
    m.stroke();
    for (let i = 0; i <= 10; i += 1) {
      const t = i / 10;
      const x = LW * (0.08 + t * 0.84);
      const y = LH * (0.24 + Math.sin(t * Math.PI) * 0.085);
      softDisc(m, x, y + LH * 0.012, LW * 0.035, '#ffd9a0', 0.55);
      m.fillStyle = '#fff3d6';
      m.beginPath(); m.arc(x, y + LH * 0.012, Math.max(1.6, LW * 0.006), 0, Math.PI * 2); m.fill();
    }
    wetStreet(n, LW, LH, LH * 0.8, p, rand, true);
    bokehField(n, LW, LH, [p.accent, p.accent2, '#ffd9a0'], rand, 22, 0.045, 0.15);
  } else if (kind === 'desert') {
    ridge(f, LW, LH, LH * 0.62, LH * 0.07, p.far, rand, { texture: 400, light: p.accent });
    fogBand(f, LW, LH * 0.58, LH * 0.05, 0.26, p.accent);
    const dune = (ctx: Ctx, baseY: number, amp: number, color: string, phase: number) => {
      const pts: Array<[number, number]> = [];
      for (let i = 0; i <= 48; i += 1) {
        const t = i / 48;
        pts.push([t * LW, baseY - amp * (0.5 + 0.5 * Math.sin(t * 4.4 + phase)) - amp * 0.24 * Math.sin(t * 11 + phase * 2)]);
      }
      const path = new Path2D();
      path.moveTo(-6, LH + 6);
      pts.forEach(([x, y]) => path.lineTo(x, y));
      path.lineTo(LW + 6, LH + 6);
      path.closePath();
      const g = ctx.createLinearGradient(0, baseY - amp, LW * 0.7, LH);
      g.addColorStop(0, mix(color, '#ffffff', 0.22));
      g.addColorStop(0.5, color);
      g.addColorStop(1, mix(color, '#000000', 0.45));
      ctx.fillStyle = g;
      ctx.fill(path);
      ctx.save(); ctx.clip(path);
      // Wind ripples.
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = Math.max(1, LH * 0.002);
      for (let i = 0; i < 26; i += 1) {
        const y = baseY + (i / 26) * (LH - baseY);
        ctx.beginPath();
        for (let x = 0; x <= LW; x += LW / 32) {
          const yy = y + Math.sin(x / LW * 16 + i) * LH * 0.004;
          if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 500; i += 1) {
        ctx.globalAlpha = 0.04 + rand() * 0.09;
        ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#000000';
        ctx.fillRect(rand() * LW, baseY - amp + rand() * (LH - baseY + amp), 1.6, 1.6);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      // Lit crest.
      ctx.strokeStyle = 'rgba(255,240,214,0.28)';
      ctx.lineWidth = Math.max(1.2, LW * 0.0035);
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    };
    dune(m, LH * 0.78, LH * 0.16, p.mid, rand() * 6);
    dune(n, LH * 1.0, LH * 0.2, p.near, rand() * 6);
  } else {
    // forest
    ridge(f, LW, LH, LH * 0.52, LH * 0.2, p.far, rand, { texture: 500, light: p.accent });
    fogBand(f, LW, LH * 0.5, LH * 0.06, 0.3);
    treeLine(m, LW, LH * 0.78, LH * 0.34, p.mid, rand);
    // Sunbeams through the canopy.
    m.save();
    m.globalCompositeOperation = 'screen';
    for (let i = 0; i < 4; i += 1) {
      const bx = sunX + (i - 2.5) * LW * 0.11 + (rand() - 0.5) * LW * 0.05;
      const bg = m.createLinearGradient(bx, 0, bx + LW * 0.16, LH);
      bg.addColorStop(0, rgba(p.accent, 0.08));
      bg.addColorStop(1, rgba(p.accent, 0));
      m.fillStyle = bg;
      m.beginPath();
      m.moveTo(bx - LW * 0.02, 0);
      m.lineTo(bx + LW * 0.02, 0);
      m.lineTo(bx + LW * 0.2, LH);
      m.lineTo(bx + LW * 0.08, LH);
      m.closePath(); m.fill();
    }
    m.restore();
    treeLine(n, LW, LH * 1.04, LH * 0.3, p.near, rand);
    const g = n.createLinearGradient(0, LH * 0.86, 0, LH);
    g.addColorStop(0, rgba(p.ground, 0));
    g.addColorStop(1, p.ground);
    n.fillStyle = g;
    n.fillRect(0, LH * 0.86, LW, LH * 0.14);
    bokehField(n, LW, LH, [p.accent, p.accent2, '#ffffff'], rand, 20, 0.04, 0.13);
  }

  // Foreground depth-of-field layer: blurred dark foliage / bokeh.
  const [fgRaw, fr] = layerCanvas(LW, LH);
  const fgDark = p.night ? '#02040a' : mix(p.ground, '#000000', 0.35);
  for (let i = 0; i < 30; i += 1) {
    const edge = rand();
    const x = edge < 0.4 ? rand() * LW * 0.24 : edge < 0.8 ? LW * (0.76 + rand() * 0.24) : rand() * LW;
    const y = edge < 0.8 ? LH * (0.68 + rand() * 0.4) : LH * (0.9 + rand() * 0.12);
    softDisc(fr, x, y, LW * (0.05 + rand() * 0.1), fgDark, 0.34);
  }
  bokehField(fr, LW, LH, [p.accent, '#ffffff', p.accent2], rand, 14, 0.07, 0.12);
  const [fg, fgCtx] = layerCanvas(LW, LH);
  fgCtx.filter = `blur(${Math.max(4, Math.round(w * 0.02))}px)`;
  fgCtx.drawImage(fgRaw, 0, 0);
  fgCtx.filter = 'none';

  return { far, mid, near, fg, kind, palette: p, sunX: sunXF, sunY: sunYF, waterTop, rain, seed };
}

const layerCache = new Map<string, SceneLayers>();
function layersFor(seed: string, w: number, h: number): SceneLayers {
  const key = `${seed}|${w}x${h}`;
  const hit = layerCache.get(key);
  if (hit) return hit;
  const built = buildLayers(seed, w, h);
  layerCache.set(key, built);
  if (layerCache.size > 40) {
    const oldest = layerCache.keys().next().value;
    if (oldest) layerCache.delete(oldest);
  }
  return built;
}

/* ---------------- film finish ---------------- */
let grainCanvas: HTMLCanvasElement | null = null;
function grain(ctx: Ctx, w: number, h: number, time: number): void {
  if (!grainCanvas) {
    const [c, g] = layerCanvas(160, 160);
    const img = g.createImageData(160, 160);
    let s = 1234567;
    for (let i = 0; i < img.data.length; i += 4) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const v = 96 + (s % 64);
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grainCanvas = c;
  }
  const pattern = ctx.createPattern(grainCanvas, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.globalAlpha = 0.055;
  ctx.globalCompositeOperation = 'overlay';
  const ox = Math.floor((time * 37) % 160);
  const oy = Math.floor((time * 53) % 160);
  ctx.translate(-ox, -oy);
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w + 160, h + 160);
  ctx.restore();
}

/**
 * Draw one frame of the seeded realistic scene.
 * `time` seconds (drives shimmer/rain/dust/grain/sway), `progress`
 * 0..1 across the shot (drives the slow push-in + pan).
 */
export function drawRealSceneFrame(
  ctx: Ctx, w: number, h: number, seed: string, time: number, progress: number, alpha = 1,
): void {
  const L = layersFor(seed, w, h);
  const p = L.palette;
  const rand = rng(`${seed}:dyn`);
  const swayX = Math.sin(time * 0.45) * w * 0.004 + Math.sin(time * 1.13) * w * 0.0016;
  const swayY = Math.cos(time * 0.38) * h * 0.003;
  const pan = (progress - 0.5) * w * 0.045;
  const zoom = 1.03 + progress * 0.09;

  ctx.save();
  ctx.globalAlpha = alpha;
  const drawLayer = (layer: HTMLCanvasElement, parallax: number) => {
    const dw = w * zoom * (1 + parallax * 0.05);
    const dh = h * zoom * (1 + parallax * 0.05);
    const dx = (w - dw) / 2 - pan * parallax + swayX * parallax;
    const dy = (h - dh) / 2 + swayY * parallax;
    ctx.drawImage(layer, dx, dy, dw, dh);
  };
  drawLayer(L.far, 0.35);
  drawLayer(L.mid, 0.65);
  drawLayer(L.near, 1);
  drawLayer(L.fg, 1.55);

  // Animated water shimmer over the reflection column.
  if (L.waterTop !== null) {
    const topY = h * L.waterTop;
    for (let i = 0; i < 90; i += 1) {
      const r1 = rand(); const r2 = rand(); const r3 = rand();
      const t = Math.pow(r1, 0.85);
      const y = topY + t * (h - topY) * 0.96;
      const x = w * L.sunX + (r2 - 0.5) * w * (0.06 + t * 0.34) + Math.sin(time * 1.6 + i * 1.7) * w * 0.006;
      const len = w * (0.015 + r3 * 0.05) * (0.5 + t);
      ctx.globalAlpha = alpha * (0.1 + 0.4 * Math.abs(Math.sin(time * 2.2 + i * 2.3)));
      ctx.fillStyle = p.sun;
      ctx.fillRect(x - len / 2, y, len, Math.max(1, h * 0.0022));
    }
    ctx.globalAlpha = alpha;
  }

  // Rain streaks for the neon street.
  if (L.rain) {
    ctx.strokeStyle = 'rgba(210,235,255,0.4)';
    ctx.lineWidth = Math.max(1, w * 0.0022);
    ctx.beginPath();
    for (let i = 0; i < 110; i += 1) {
      const r1 = rand(); const r2 = rand();
      const x = ((r1 + time * 0.03) % 1) * w;
      const y = ((r2 + time * (0.55 + r1 * 0.4)) % 1) * h;
      ctx.moveTo(x, y);
      ctx.lineTo(x - w * 0.008, y + h * 0.035);
    }
    ctx.stroke();
  }

  // Dust / pollen drifting in the light.
  for (let i = 0; i < 36; i += 1) {
    const r1 = rand(); const r2 = rand(); const r3 = rand();
    const x = ((r1 + time * 0.008 * (0.5 + r3)) % 1) * w;
    const y = ((r2 + Math.sin(time * 0.4 + i) * 0.01 + 1) % 1) * h;
    softDisc(ctx, x, y, w * (0.004 + r3 * 0.01), '#fff6dd', 0.16 + 0.2 * Math.abs(Math.sin(time + i * 1.3)));
  }

  // Lens-flare ghosts along the sun -> centre axis.
  const sx = w * L.sunX; const sy = h * L.sunY;
  for (let i = 1; i <= 4; i += 1) {
    const t = i * 0.34;
    const x = sx + (w / 2 - sx) * t;
    const y = sy + (h / 2 - sy) * t;
    const r = w * (0.03 + i * 0.022);
    ctx.strokeStyle = rgba(p.glow, 0.1);
    ctx.lineWidth = Math.max(1, w * 0.004);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    softDisc(ctx, x, y, r, p.glow, 0.045);
  }

  // Light leak breathing from the sun-side corner.
  ctx.globalCompositeOperation = 'screen';
  softDisc(ctx, sx, sy, w * 0.75, p.glow, 0.13 + 0.04 * Math.sin(time * 0.6));
  ctx.globalCompositeOperation = 'source-over';

  // Cinematic grade: warm highlights, teal shadows, vignette.
  ctx.globalCompositeOperation = 'soft-light';
  const grade = ctx.createLinearGradient(0, 0, 0, h);
  grade.addColorStop(0, 'rgba(255,190,120,0.55)');
  grade.addColorStop(0.55, 'rgba(128,128,128,0)');
  grade.addColorStop(1, 'rgba(20,70,80,0.6)');
  ctx.fillStyle = grade;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.82);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  // Top/bottom legibility gradients (footage-title area).
  const leg = ctx.createLinearGradient(0, 0, 0, h);
  leg.addColorStop(0, 'rgba(0,0,0,0.16)');
  leg.addColorStop(0.3, 'rgba(0,0,0,0)');
  leg.addColorStop(0.68, 'rgba(0,0,0,0)');
  leg.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = leg;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();
  if (alpha > 0.6) grain(ctx, w, h, time);
}

/** Static realistic scene canvas (tiles, covers). */
export function realSceneCanvas(seed: string, w = 260, h = 260): HTMLCanvasElement {
  const [c, ctx] = layerCanvas(w, h);
  drawRealSceneFrame(ctx, w, h, seed, 1.2, 0.35);
  return c;
}

export function realSceneKind(seed: string): RealSceneKind {
  return KINDS[hashSeed(seed) % KINDS.length];
}
