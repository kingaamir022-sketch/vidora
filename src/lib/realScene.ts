/**
 * Realistic template-video scenes (v1.0.28, user order 2026-12-10:
 * "realistic videos lagin us hisab sy bnao"; v1.0.29, user feedback
 * 2026-12-10: "mukhtalf honi chahiyin thin … same same video hi use
 * ki hin" — the 7 kinds repeated across all 60 cards, so the grid
 * read as the same video everywhere. v1.0.29 expands to 25 clearly
 * distinct kinds — each with its own palette, composition, time of
 * day, weather and focal subject — and every template gets a
 * deterministic assignment (see templateScenes.ts) so no neighbours
 * share a kind and no kind appears more than 3 times. A scene spec
 * can also be encoded in the seed — `kind:<kind>:grade:<grade>:
 * cam:<push|pull|panL|panR>:sun:<x>x<y>:fg:<foliage|bokeh|sparse>` —
 * so same-kind repeats still read differently (colour grade, camera
 * move, sun/moon position, foreground layer).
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
/**
 * 25 clearly distinct scene kinds (v1.0.29). The first 7 are the
 * v1.0.28 set; the rest were added so the 60-card Templates grid
 * never reads as the same video twice. Every kind has its own
 * palette + composition + time of day + weather + focal subject.
 */
export type RealSceneKind =
  | 'valley' | 'cityNight' | 'ocean' | 'mist' | 'neon' | 'desert' | 'forest'
  | 'snowPeaks' | 'autumnRoad' | 'tropicalBeach' | 'cityRain' | 'canyon'
  | 'waterfall' | 'lavender' | 'aurora' | 'starryDesert' | 'foggyBridge'
  | 'lighthouse' | 'riceTerraces' | 'cherryBlossom' | 'balloons'
  | 'marketDusk' | 'rooftop' | 'iceCave' | 'volcano';
export const SCENE_KINDS: RealSceneKind[] = [
  'valley', 'cityNight', 'ocean', 'mist', 'neon', 'desert', 'forest',
  'snowPeaks', 'autumnRoad', 'tropicalBeach', 'cityRain', 'canyon',
  'waterfall', 'lavender', 'aurora', 'starryDesert', 'foggyBridge',
  'lighthouse', 'riceTerraces', 'cherryBlossom', 'balloons',
  'marketDusk', 'rooftop', 'iceCave', 'volcano',
];
const KINDS: RealSceneKind[] = SCENE_KINDS;

/** Per-template variation, encoded in the seed (templateScenes.ts). */
export type SceneGrade = 'warm' | 'teal' | 'cool' | 'violet';
export type CameraMove = 'push' | 'pull' | 'panL' | 'panR';
export type FgStyle = 'foliage' | 'bokeh' | 'sparse';
export interface SceneSpec {
  kind?: RealSceneKind;
  grade?: SceneGrade;
  cam?: CameraMove;
  sunX?: number;
  sunY?: number;
  fg?: FgStyle;
}

/** Parse `kind:…:grade:…:cam:…:sun:<x>x<y>:fg:…` out of a seed string. */
export function parseSceneSpec(seed: string): SceneSpec {
  const spec: SceneSpec = {};
  const kind = seed.match(/kind:([a-zA-Z]+)/)?.[1];
  if (kind && (SCENE_KINDS as string[]).includes(kind)) spec.kind = kind as RealSceneKind;
  const grade = seed.match(/grade:(warm|teal|cool|violet)/)?.[1];
  if (grade) spec.grade = grade as SceneGrade;
  const cam = seed.match(/cam:(push|pull|panL|panR)/)?.[1];
  if (cam) spec.cam = cam as CameraMove;
  const sun = seed.match(/sun:([0-9.]+)x([0-9.]+)/);
  if (sun) {
    const x = Number(sun[1]); const y = Number(sun[2]);
    if (Number.isFinite(x) && Number.isFinite(y) && x > 0.05 && x < 0.95 && y > 0.05 && y < 0.95) {
      spec.sunX = x; spec.sunY = y;
    }
  }
  const fg = seed.match(/fg:(foliage|bokeh|sparse)/)?.[1];
  if (fg) spec.fg = fg as FgStyle;
  return spec;
}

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
  // v1.0.29 — one variant each; per-template grade/cam/sun/fg supply the rest.
  snowPeaks: [
    { sky: ['#1d3a5f', '#5d84a8', '#bcd4e2', '#eef3f6'], sun: '#ffffff', glow: '#cfe6ff', far: '#8fa8c0', mid: '#5d7a96', near: '#2c4a63', ground: '#16283a', water: ['#bcd4e2', '#3d6079'], accent: '#ffffff', accent2: '#9fd4ff', night: false },
  ],
  autumnRoad: [
    { sky: ['#5f3a4a', '#a86a4d', '#e8a05c', '#ffd9a0'], sun: '#fff0c8', glow: '#ffbe6b', far: '#8a5a44', mid: '#5d3a26', near: '#33200f', ground: '#1d1208', water: ['#e8a05c', '#5d3a26'], accent: '#ffb347', accent2: '#e05a2b', night: false },
  ],
  tropicalBeach: [
    { sky: ['#1e7fa8', '#5db8d4', '#bfe8e2', '#fff3cf'], sun: '#fffbe8', glow: '#ffe9a0', far: '#4a9a9e', mid: '#2a7a7a', near: '#14524a', ground: '#f2e3c2', water: ['#a8ecdc', '#0d7a8a'], accent: '#fff3cf', accent2: '#4de0c2', night: false },
  ],
  cityRain: [
    { sky: ['#3a4552', '#66727f', '#9aa5ad', '#c3c9c4'], sun: '#f2f5f5', glow: '#d5dee2', far: '#5d6a76', mid: '#3d4a55', near: '#222e38', ground: '#141c22', water: ['#66727f', '#222e38'], accent: '#ffd9a0', accent2: '#9fd4ff', night: false },
  ],
  canyon: [
    { sky: ['#7a4a3a', '#c07a4d', '#e8a05c', '#ffd9a0'], sun: '#fff0c8', glow: '#ffbe6b', far: '#b06a42', mid: '#7d4526', near: '#4d2812', ground: '#2e1608', water: ['#e8a05c', '#7d4526'], accent: '#ffb347', accent2: '#ff7a4d', night: false },
  ],
  waterfall: [
    { sky: ['#2e5a4a', '#5d8a6b', '#b8d4a8', '#eef3d8'], sun: '#fffbe8', glow: '#ffe9a0', far: '#5d7a58', mid: '#35512f', near: '#1c3319', ground: '#0f200d', water: ['#d8ecd4', '#2a5a44'], accent: '#ffffff', accent2: '#9fd8c2', night: false },
  ],
  lavender: [
    { sky: ['#5a4a7a', '#8a6d9e', '#d99ab5', '#ffd9c2'], sun: '#ffeef7', glow: '#ffb8d9', far: '#7d6a96', mid: '#5d4a7a', near: '#3a2d52', ground: '#241a3a', water: ['#d99ab5', '#5d4a7a'], accent: '#e8a7ff', accent2: '#b58cff', night: false },
  ],
  aurora: [
    { sky: ['#020610', '#061a2e', '#0a2c40', '#123a4d'], sun: '#eaf6ff', glow: '#8fe8c2', far: '#16283a', mid: '#0c1a28', near: '#050c16', ground: '#02060c', water: ['#0a2c40', '#02060c'], accent: '#4de8a0', accent2: '#b58cff', night: true },
  ],
  starryDesert: [
    { sky: ['#050914', '#0d1830', '#1d2c4a', '#31435f'], sun: '#f4f7ff', glow: '#c9d8ff', far: '#4a3a5a', mid: '#33284a', near: '#1c142e', ground: '#0e0a1c', water: ['#2a2140', '#0e0a1c'], accent: '#ffd9a0', accent2: '#b58cff', night: true },
  ],
  foggyBridge: [
    { sky: ['#6a7683', '#9aa5ad', '#c9cfc9', '#e8e5d8'], sun: '#fff6dd', glow: '#f2d8a7', far: '#8a97a3', mid: '#5d6a76', near: '#37424c', ground: '#1d262d', water: ['#b9c4bd', '#43584f'], accent: '#f2d8a7', accent2: '#8fb8a5', night: false },
  ],
  lighthouse: [
    { sky: ['#274b73', '#6f97b8', '#e9b98a', '#ffd9a3'], sun: '#fff2cf', glow: '#ffb877', far: '#5d7f96', mid: '#2e5d6e', near: '#173c46', ground: '#3a2e22', water: ['#e0a56e', '#1d4e5e'], accent: '#fff3d6', accent2: '#9fd8d2', night: false },
  ],
  riceTerraces: [
    { sky: ['#3a6a5f', '#6da08a', '#c9d8a8', '#f2e8b8'], sun: '#fffbe8', glow: '#ffe9a0', far: '#5d8a6b', mid: '#3a6a45', near: '#1d4028', ground: '#102a18', water: ['#c9d8a8', '#3a6a45'], accent: '#ffe9a0', accent2: '#8fd07a', night: false },
  ],
  cherryBlossom: [
    { sky: ['#7a6a96', '#a88ab5', '#e8b8c2', '#ffd9d4'], sun: '#fff0f0', glow: '#ffb8c2', far: '#8a7a96', mid: '#5d4a6b', near: '#33263f', ground: '#1d1426', water: ['#e8b8c2', '#5d4a6b'], accent: '#ffb8d9', accent2: '#ff8fb5', night: false },
  ],
  balloons: [
    { sky: ['#2e6a96', '#6da8c9', '#c2dfd9', '#fff3cf'], sun: '#fffbe8', glow: '#ffe9a0', far: '#7fa8b5', mid: '#4a7a6e', near: '#2a4a3a', ground: '#142a1c', water: ['#c2dfd9', '#4a7a6e'], accent: '#ff8f5a', accent2: '#ff5f7a', night: false },
  ],
  marketDusk: [
    { sky: ['#1a1430', '#3a2a55', '#6b4a6b', '#a86a55'], sun: '#ffe9c4', glow: '#ffb86b', far: '#4a3a55', mid: '#2e2140', near: '#181026', ground: '#0c0816', water: ['#3a2a55', '#0c0816'], accent: '#ffb347', accent2: '#ff5f7a', night: false },
  ],
  rooftop: [
    { sky: ['#3a3a63', '#7d6a96', '#e08e79', '#f7bd8a'], sun: '#ffe6bd', glow: '#ff9a70', far: '#5d4a6b', mid: '#33284a', near: '#1c142e', ground: '#120c1e', water: ['#dd9668', '#33284a'], accent: '#ffd9a0', accent2: '#ff8fb5', night: false },
  ],
  iceCave: [
    { sky: ['#0a2438', '#14506b', '#2a7a96', '#6bb8c9'], sun: '#eafcff', glow: '#8fe8ff', far: '#1d5a73', mid: '#103d52', near: '#082636', ground: '#04141e', water: ['#6bb8c9', '#103d52'], accent: '#bff4ff', accent2: '#4de0ff', night: false },
  ],
  volcano: [
    { sky: ['#120a14', '#2e1626', '#5d2e28', '#8a4a2e'], sun: '#ffe9c4', glow: '#ff7a2b', far: '#3a1c22', mid: '#22101a', near: '#0e060c', ground: '#070307', water: ['#5d2e28', '#0e060c'], accent: '#ff9a3d', accent2: '#ff5a2b', night: true },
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

/** Flat-top mesa / butte silhouette — canyon country, not sawtooth peaks. */
function mesa(ctx: Ctx, w: number, h: number, baseY: number, amp: number, color: string, rand: () => number): void {
  const path = new Path2D();
  path.moveTo(-6, h + 6);
  let x = -6;
  let y = baseY - amp * (0.35 + rand() * 0.5);
  path.lineTo(x, y);
  while (x < w + 6) {
    const segW = w * (0.08 + rand() * 0.12);
    const topY = baseY - amp * (0.35 + rand() * 0.55);
    path.lineTo(x + segW, y); // flat top
    path.lineTo(x + segW, topY); // vertical drop/rise to the next top
    x += segW;
    y = topY;
    path.lineTo(x + w * (0.02 + rand() * 0.05), y); // next flat top
    x += w * (0.02 + rand() * 0.05);
  }
  path.lineTo(w + 6, h + 6);
  path.closePath();
  const g = ctx.createLinearGradient(0, baseY - amp, 0, h);
  g.addColorStop(0, mix(color, '#ffffff', 0.12));
  g.addColorStop(0.5, color);
  g.addColorStop(1, mix(color, '#000000', 0.45));
  ctx.fillStyle = g;
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  // Horizontal strata bands.
  for (let i = 0; i < 8; i += 1) {
    ctx.globalAlpha = 0.1 + rand() * 0.08;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
    const sy = baseY - amp + (i / 8) * (h - baseY + amp);
    ctx.fillRect(0, sy, w, h * 0.012);
  }
  for (let i = 0; i < 500; i += 1) {
    ctx.globalAlpha = 0.04 + rand() * 0.09;
    ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#000000';
    ctx.fillRect(rand() * w, baseY - amp + rand() * (h - baseY + amp), 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // Lit flat rims.
  ctx.strokeStyle = 'rgba(255,240,214,0.3)';
  ctx.lineWidth = Math.max(1.2, w * 0.003);
  ctx.stroke(path);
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

/** Wavy translucent aurora curtains across the upper sky. */
function auroraBands(ctx: Ctx, w: number, h: number, colors: string[], rand: () => number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let b = 0; b < 3; b += 1) {
    const c = colors[b % colors.length];
    const baseY = h * (0.08 + b * 0.09 + rand() * 0.04);
    const amp = h * (0.05 + rand() * 0.04);
    const ph = rand() * 6.28;
    for (let pass = 0; pass < 5; pass += 1) {
      ctx.strokeStyle = rgba(c, 0.16 - pass * 0.025);
      ctx.lineWidth = Math.max(2, h * (0.02 + pass * 0.008));
      ctx.beginPath();
      for (let x = 0; x <= w; x += w / 48) {
        const t = x / w;
        const y = baseY + Math.sin(t * 5.2 + ph) * amp + Math.sin(t * 11 + ph * 2) * amp * 0.3 + pass * h * 0.012;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** One hot-air balloon: striped envelope, basket, highlight. */
function balloon(ctx: Ctx, x: number, y: number, r: number, colors: string[]): void {
  const g = ctx.createLinearGradient(x - r, y, x + r, y);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.18, 0, 0, Math.PI * 2);
  ctx.fill();
  softDisc(ctx, x - r * 0.35, y - r * 0.45, r * 0.5, '#ffffff', 0.25);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = Math.max(1, r * 0.04);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y + r * 0.9);
  ctx.lineTo(x - r * 0.25, y + r * 1.45);
  ctx.moveTo(x + r * 0.55, y + r * 0.9);
  ctx.lineTo(x + r * 0.25, y + r * 1.45);
  ctx.stroke();
  ctx.fillStyle = '#4a2e1a';
  ctx.fillRect(x - r * 0.28, y + r * 1.42, r * 0.56, r * 0.42);
}

/** Converging road with a dashed centre line, vanishing at (vx, vy). */
function road(ctx: Ctx, w: number, h: number, vx: number, vy: number, topY: number, color: string, lineColor: string, rand: () => number): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(vx - w * 0.02, vy);
  ctx.lineTo(vx + w * 0.02, vy);
  ctx.lineTo(w * 0.78, h);
  ctx.lineTo(w * 0.22, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = lineColor;
  for (let i = 0; i < 7; i += 1) {
    const t0 = i / 7; const t1 = (i + 0.45) / 7;
    const y0 = vy + (h - vy) * t0 * t0;
    const y1 = vy + (h - vy) * t1 * t1;
    const x0 = vx + (w * 0.5 - vx) * t0;
    const x1 = vx + (w * 0.5 - vx) * t1;
    const half0 = Math.max(1, w * 0.004 * (0.3 + t0));
    const half1 = Math.max(1, w * 0.004 * (0.3 + t1));
    ctx.beginPath();
    ctx.moveTo(x0 - half0, y0);
    ctx.lineTo(x0 + half0, y0);
    ctx.lineTo(x1 + half1, y1);
    ctx.lineTo(x1 - half1, y1);
    ctx.closePath();
    ctx.fill();
  }
  void rand; void topY;
}

/** Suspension-bridge silhouette in fog: deck, arc cable, suspenders. */
function bridge(ctx: Ctx, w: number, h: number, deckY: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, h * 0.008);
  ctx.beginPath();
  ctx.moveTo(0, deckY);
  ctx.lineTo(w, deckY);
  ctx.stroke();
  ctx.lineWidth = Math.max(1.5, h * 0.005);
  ctx.beginPath();
  ctx.moveTo(0, deckY - h * 0.02);
  ctx.quadraticCurveTo(w * 0.5, deckY - h * 0.3, w, deckY - h * 0.02);
  ctx.stroke();
  for (let i = 1; i < 12; i += 1) {
    const t = i / 12;
    const x = t * w;
    const cableY = deckY - h * 0.02 - Math.sin(t * Math.PI) * h * 0.26;
    ctx.beginPath();
    ctx.moveTo(x, cableY);
    ctx.lineTo(x, deckY);
    ctx.stroke();
  }
  for (const tx of [w * 0.18, w * 0.82]) {
    ctx.fillStyle = color;
    ctx.fillRect(tx - w * 0.012, deckY - h * 0.34, w * 0.024, h * 0.34);
  }
}

/** Stepped rice-terrace bands with water sheen. */
function terraces(ctx: Ctx, w: number, h: number, topY: number, colors: string[], rand: () => number): void {
  const rows = 7;
  for (let i = 0; i < rows; i += 1) {
    const t = i / rows;
    const y = topY + t * (h - topY);
    const c = colors[i % colors.length];
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, y + h * 0.02);
    ctx.quadraticCurveTo(w * 0.3, y - h * 0.03 + Math.sin(i * 1.7) * h * 0.01, w * 0.55, y);
    ctx.quadraticCurveTo(w * 0.8, y + h * 0.02, w, y - h * 0.015);
    ctx.lineTo(w, y + h * 0.09);
    ctx.lineTo(0, y + h * 0.09);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = Math.max(1, h * 0.003);
    ctx.beginPath();
    ctx.moveTo(0, y + h * 0.02);
    ctx.quadraticCurveTo(w * 0.3, y - h * 0.03 + Math.sin(i * 1.7) * h * 0.01, w * 0.55, y);
    ctx.quadraticCurveTo(w * 0.8, y + h * 0.02, w, y - h * 0.015);
    ctx.stroke();
    if (rand() > 0.5) softDisc(ctx, w * (0.2 + rand() * 0.6), y + h * 0.05, w * 0.08, '#ffffff', 0.08);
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
  grade: SceneGrade;
  cam: CameraMove;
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
  const spec = parseSceneSpec(seed);
  const kind = spec.kind ?? KINDS[hash % KINDS.length];
  const palettes = PALETTES[kind];
  const p = palettes[Math.floor(hash / KINDS.length) % palettes.length];
  const rand = rng(seed);
  const LW = w * 1.26;
  const LH = h * 1.26;
  const nightKind = kind === 'cityNight' || kind === 'neon' || kind === 'aurora' || kind === 'starryDesert' || kind === 'volcano';
  const sunXF = spec.sunX ?? (0.28 + rand() * 0.44);
  const sunYF = spec.sunY ?? (nightKind ? 0.14 + rand() * 0.1 : 0.3 + rand() * 0.16);
  const grade = spec.grade ?? 'warm';
  const cam = spec.cam ?? 'push';
  const fgStyle = spec.fg ?? 'foliage';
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
    // v1.0.29: genuinely misty — low faint ridges drowned in fog, pale
    // and low-contrast, so it never reads as another warm sunset peak.
    fogBand(f, LW, LH * 0.32, LH * 0.14, 0.3);
    ridge(f, LW, LH, LH * 0.58, LH * 0.16, p.far, rand, { snow: true, texture: 500 });
    fogBand(f, LW, LH * 0.56, LH * 0.09, 0.55);
    ridge(m, LW, LH, LH * 0.74, LH * 0.17, p.mid, rand, { texture: 900, light: p.accent2 });
    fogBand(m, LW, LH * 0.72, LH * 0.08, 0.5);
    ridge(n, LW, LH, LH * 1.04, LH * 0.22, p.near, rand, { texture: 1100 });
    treeLine(n, LW, LH * 1.0, LH * 0.2, p.ground, rand);
    fogBand(n, LW, LH * 0.82, LH * 0.07, 0.35);
    fogBand(n, LW, LH * 0.6, LH * 0.06, 0.25);
  } else if (kind === 'ocean') {
    // v1.0.29: low distant headland, water is the subject — big
    // sun-path on the waves, not another mountain shot.
    ridge(f, LW, LH, LH * 0.56, LH * 0.05, p.far, rand, { texture: 300 });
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
  } else if (kind === 'snowPeaks') {
    ridge(f, LW, LH, LH * 0.58, LH * 0.34, p.far, rand, { snow: true, texture: 800, light: '#ffffff' });
    fogBand(f, LW, LH * 0.56, LH * 0.05, 0.3);
    ridge(m, LW, LH, LH * 0.76, LH * 0.3, p.mid, rand, { snow: true, texture: 1200 });
    ridge(n, LW, LH, LH * 1.02, LH * 0.26, p.near, rand, { snow: true, texture: 900 });
    // Cold blue shadows in the snowfield.
    for (let i = 0; i < 40; i += 1) {
      softDisc(n, rand() * LW, LH * (0.82 + rand() * 0.18), LW * (0.04 + rand() * 0.1), '#5d84a8', 0.12);
    }
  } else if (kind === 'autumnRoad') {
    ridge(f, LW, LH, LH * 0.5, LH * 0.18, p.far, rand, { texture: 500, light: p.accent });
    fogBand(f, LW, LH * 0.48, LH * 0.05, 0.26);
    // Autumn canopy masses in orange / red / gold on both verges.
    for (const [c, a] of [['#c95a1e', 0.5], ['#e08a1e', 0.4], ['#8a2e1e', 0.35]] as const) {
      treeLine(m, LW, LH * 0.66, LH * 0.24, c, rand);
      void a;
    }
    road(m, LW, LH, LW * 0.5, LH * 0.52, LH * 0.52, p.near, '#f2e8c8', rand);
    // Fallen leaves drifting over the tarmac.
    for (let i = 0; i < 120; i += 1) {
      n.globalAlpha = 0.3 + rand() * 0.5;
      n.fillStyle = ['#e08a1e', '#c95a1e', '#f2c14e'][Math.floor(rand() * 3)];
      n.fillRect(rand() * LW, LH * (0.6 + rand() * 0.4), 2.4, 1.6);
    }
    n.globalAlpha = 1;
  } else if (kind === 'tropicalBeach') {
    ridge(f, LW, LH, LH * 0.5, LH * 0.08, p.far, rand, { texture: 300 });
    fogBand(f, LW, LH * 0.48, LH * 0.04, 0.24);
    waterTop = 0.48;
    water(m, LW, LH, LH * waterTop, p, sunX, rand);
    // White sand arc + turquoise shallows at the shore.
    const g = n.createLinearGradient(0, LH * 0.8, 0, LH);
    g.addColorStop(0, '#fdf6dc');
    g.addColorStop(0.35, p.ground);
    g.addColorStop(1, mix(p.ground, '#000000', 0.25));
    n.fillStyle = g;
    n.beginPath();
    n.moveTo(0, LH * 0.88);
    n.quadraticCurveTo(LW * 0.5, LH * 0.78, LW, LH * 0.9);
    n.lineTo(LW, LH); n.lineTo(0, LH);
    n.closePath(); n.fill();
    softDisc(n, sunX, LH * 0.86, LW * 0.3, '#ffffff', 0.22);
    n.strokeStyle = 'rgba(255,255,255,0.8)';
    n.lineWidth = Math.max(1.5, LH * 0.006);
    n.beginPath();
    n.moveTo(0, LH * 0.88);
    n.quadraticCurveTo(LW * 0.5, LH * 0.78, LW, LH * 0.9);
    n.stroke();
  } else if (kind === 'cityRain') {
    rain = true;
    buildings(f, LW, LH, LH * 0.78, p.far, p, rand, false, 0.3, 0.58);
    fogBand(f, LW, LH * 0.64, LH * 0.1, 0.2, '#c3c9c4');
    buildings(m, LW, LH, LH * 0.84, p.mid, p, rand, true, 0.22, 0.48);
    wetStreet(n, LW, LH, LH * 0.84, p, rand, false);
    bokehField(n, LW, LH, ['#ffd9a0', '#bfe3ff', '#ffffff'], rand, 18, 0.04, 0.12);
  } else if (kind === 'canyon') {
    // Flat-top mesas and buttes (not sawtooth peaks) + a winding river
    // at the canyon floor — a different silhouette from valley/mist.
    mesa(f, LW, LH, LH * 0.58, LH * 0.22, '#a85a34', rand);
    fogBand(f, LW, LH * 0.56, LH * 0.05, 0.22, p.accent);
    mesa(m, LW, LH, LH * 0.76, LH * 0.28, '#7d4526', rand);
    fogBand(m, LW, LH * 0.74, LH * 0.04, 0.18, p.accent);
    mesa(n, LW, LH, LH * 1.04, LH * 0.3, p.near, rand);
    // Winding river catching the sun.
    n.strokeStyle = rgba(p.accent, 0.75);
    n.lineWidth = Math.max(2, LH * 0.012);
    n.beginPath();
    n.moveTo(LW * 0.5, LH * 0.78);
    n.bezierCurveTo(LW * 0.36, LH * 0.86, LW * 0.62, LH * 0.9, LW * 0.42, LH * 1.0);
    n.stroke();
    softDisc(n, LW * 0.45, LH * 0.9, LW * 0.2, p.glow, 0.25);
  } else if (kind === 'waterfall') {
    ridge(f, LW, LH, LH * 0.52, LH * 0.3, p.far, rand, { texture: 600, light: p.accent });
    // The falls: bright vertical streaks down the cliff face.
    for (let i = 0; i < 9; i += 1) {
      const x = LW * (0.3 + i * 0.05 + (rand() - 0.5) * 0.03);
      const top = LH * (0.42 + rand() * 0.06);
      const len = LH * (0.3 + rand() * 0.14);
      const wg = m.createLinearGradient(0, top, 0, top + len);
      wg.addColorStop(0, 'rgba(255,255,255,0.85)');
      wg.addColorStop(1, 'rgba(255,255,255,0.25)');
      m.fillStyle = wg;
      m.fillRect(x - LW * (0.008 + rand() * 0.014), top, LW * (0.016 + rand() * 0.028), len);
    }
    fogBand(m, LW, LH * 0.74, LH * 0.06, 0.4);
    waterTop = 0.72;
    water(m, LW, LH, LH * waterTop, p, sunX, rand);
    treeLine(n, LW, LH * 1.0, LH * 0.18, p.near, rand);
  } else if (kind === 'lavender') {
    ridge(f, LW, LH, LH * 0.5, LH * 0.16, p.far, rand, { texture: 400, light: p.accent });
    fogBand(f, LW, LH * 0.48, LH * 0.04, 0.24, p.accent);
    // Converging lavender rows: purple dot drifts to a vanishing point.
    const vx = LW * 0.5; const vy = LH * 0.52;
    for (let rI = 0; rI < 9; rI += 1) {
      const t = rI / 9;
      const y = vy + (LH - vy) * t * t;
      const spread = LW * (0.06 + t * 0.5);
      for (let i = 0; i < 60; i += 1) {
        const x = vx + (rand() - 0.5) * 2 * spread;
        n.globalAlpha = 0.35 + rand() * 0.5;
        n.fillStyle = rand() > 0.4 ? '#a86fd8' : '#c98ae8';
        n.fillRect(x, y + (rand() - 0.5) * LH * 0.02, 1.5 + t * 2.4, 1.5 + t * 2.4);
      }
    }
    n.globalAlpha = 1;
    const g = n.createLinearGradient(0, LH * 0.86, 0, LH);
    g.addColorStop(0, rgba(p.ground, 0));
    g.addColorStop(1, p.ground);
    n.fillStyle = g;
    n.fillRect(0, LH * 0.86, LW, LH * 0.14);
  } else if (kind === 'aurora') {
    auroraBands(f, LW, LH, [p.accent, p.accent2, '#4de8c2'], rand);
    ridge(f, LW, LH, LH * 0.66, LH * 0.2, p.far, rand, { snow: true, texture: 400 });
    ridge(m, LW, LH, LH * 0.82, LH * 0.2, p.mid, rand, { snow: true, texture: 700 });
    // Frozen lake catching the green glow.
    waterTop = 0.8;
    water(m, LW, LH, LH * waterTop, p, sunX, rand);
    softDisc(n, LW * 0.5, LH * 0.9, LW * 0.4, p.accent, 0.14);
    ridge(n, LW, LH, LH * 1.04, LH * 0.18, p.near, rand, { snow: true, texture: 500 });
  } else if (kind === 'starryDesert') {
    // Milky-way band: a diagonal wash of dense faint stars.
    for (let i = 0; i < 500; i += 1) {
      const t = rand();
      const x = t * LW;
      const y = LH * 0.05 + t * LH * 0.3 + (rand() - 0.5) * LH * 0.1;
      f.globalAlpha = 0.2 + rand() * 0.6;
      f.fillStyle = '#ffffff';
      f.fillRect(x, y, rand() > 0.9 ? 1.8 : 1, rand() > 0.9 ? 1.8 : 1);
    }
    f.globalAlpha = 1;
    ridge(f, LW, LH, LH * 0.6, LH * 0.06, p.far, rand, { texture: 300 });
    const duneShape = (ctx: Ctx, baseY: number, amp: number, color: string, phase: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= LW; x += LW / 32) {
        ctx.lineTo(x, baseY - amp * (0.5 + 0.5 * Math.sin((x / LW) * 4.4 + phase)));
      }
      ctx.lineTo(LW, LH); ctx.lineTo(0, LH);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(220,225,255,0.22)';
      ctx.lineWidth = Math.max(1.2, LW * 0.003);
      ctx.beginPath();
      for (let x = 0; x <= LW; x += LW / 32) {
        const y = baseY - amp * (0.5 + 0.5 * Math.sin((x / LW) * 4.4 + phase));
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    duneShape(m, LH * 0.8, LH * 0.14, p.mid, rand() * 6);
    duneShape(n, LH * 1.0, LH * 0.18, p.near, rand() * 6);
    softDisc(n, sunX, LH * 0.92, LW * 0.25, p.glow, 0.16);
  } else if (kind === 'foggyBridge') {
    fogBand(f, LW, LH * 0.3, LH * 0.16, 0.5);
    ridge(f, LW, LH, LH * 0.55, LH * 0.2, p.far, rand, { texture: 300 });
    fogBand(f, LW, LH * 0.52, LH * 0.1, 0.45);
    bridge(m, LW, LH, LH * 0.68, p.mid);
    fogBand(m, LW, LH * 0.66, LH * 0.08, 0.4);
    waterTop = 0.72;
    water(m, LW, LH, LH * waterTop, p, sunX, rand);
    fogBand(n, LW, LH * 0.8, LH * 0.07, 0.3);
    treeLine(n, LW, LH * 1.0, LH * 0.14, p.near, rand);
  } else if (kind === 'lighthouse') {
    ridge(f, LW, LH, LH * 0.52, LH * 0.08, p.far, rand, { texture: 300 });
    waterTop = 0.5;
    water(m, LW, LH, LH * waterTop, p, sunX, rand);
    // Rocky headland on the left third.
    ridge(m, LW, LH, LH * 0.86, LH * 0.2, p.near, rand, { texture: 800 });
    // Tapered tower with red bands, lamp room and a light beam.
    const tx = LW * 0.3; const tw = LW * 0.055; const th = LH * 0.42; const ty = LH * 0.62 - th;
    m.fillStyle = '#f2ede2';
    m.beginPath();
    m.moveTo(tx - tw / 2, LH * 0.62);
    m.lineTo(tx - tw * 0.32, ty);
    m.lineTo(tx + tw * 0.32, ty);
    m.lineTo(tx + tw / 2, LH * 0.62);
    m.closePath(); m.fill();
    m.fillStyle = '#c94a3a';
    m.fillRect(tx - tw * 0.42, ty + th * 0.35, tw * 0.84, th * 0.16);
    m.fillRect(tx - tw * 0.48, ty + th * 0.68, tw * 0.96, th * 0.14);
    m.fillStyle = '#1d2c38';
    m.fillRect(tx - tw * 0.3, ty - LH * 0.045, tw * 0.6, LH * 0.045);
    softDisc(m, tx, ty - LH * 0.02, LW * 0.06, '#fff3d6', 0.95);
    const beam = m.createLinearGradient(tx, ty, tx + LW * 0.45, ty - LH * 0.06);
    beam.addColorStop(0, 'rgba(255,243,214,0.5)');
    beam.addColorStop(1, 'rgba(255,243,214,0)');
    m.fillStyle = beam;
    m.beginPath();
    m.moveTo(tx, ty - LH * 0.02);
    m.lineTo(tx + LW * 0.45, ty - LH * 0.1);
    m.lineTo(tx + LW * 0.45, ty + LH * 0.05);
    m.closePath(); m.fill();
    // Foam ring at the rocks.
    for (let i = 0; i < 5; i += 1) {
      m.strokeStyle = `rgba(255,255,255,${0.25 + i * 0.08})`;
      m.lineWidth = Math.max(1, LH * 0.004);
      m.beginPath();
      m.ellipse(LW * 0.3, LH * (0.8 + i * 0.02), LW * (0.16 + i * 0.02), LH * 0.012, 0, 0, Math.PI * 2);
      m.stroke();
    }
  } else if (kind === 'riceTerraces') {
    ridge(f, LW, LH, LH * 0.46, LH * 0.2, p.far, rand, { texture: 500, light: p.accent });
    fogBand(f, LW, LH * 0.44, LH * 0.05, 0.26);
    terraces(m, LW, LH, LH * 0.48, [p.mid, mix(p.mid, '#ffffff', 0.18), mix(p.mid, '#000000', 0.15)], rand);
    terraces(n, LW, LH, LH * 0.78, [p.near, mix(p.near, '#ffffff', 0.12), mix(p.near, '#000000', 0.2)], rand);
  } else if (kind === 'cherryBlossom') {
    ridge(f, LW, LH, LH * 0.5, LH * 0.14, p.far, rand, { texture: 300 });
    // Pink canopy masses overhead and along the verges.
    for (const c of ['#e8a7b8', '#d98aa8', '#f2c2d4'] as const) {
      treeLine(m, LW, LH * 0.5, LH * 0.3, c, rand);
    }
    fogBand(m, LW, LH * 0.5, LH * 0.05, 0.2, '#f2c2d4');
    // Falling petals.
    for (let i = 0; i < 140; i += 1) {
      n.globalAlpha = 0.3 + rand() * 0.55;
      n.fillStyle = ['#ffb8d9', '#f2c2d4', '#ffffff'][Math.floor(rand() * 3)];
      const px = rand() * LW; const py = LH * (0.4 + rand() * 0.6);
      n.beginPath();
      n.ellipse(px, py, 2.6, 1.8, rand() * 3, 0, Math.PI * 2);
      n.fill();
    }
    n.globalAlpha = 1;
    const g = n.createLinearGradient(0, LH * 0.86, 0, LH);
    g.addColorStop(0, rgba(p.ground, 0));
    g.addColorStop(1, p.ground);
    n.fillStyle = g;
    n.fillRect(0, LH * 0.86, LW, LH * 0.14);
  } else if (kind === 'balloons') {
    ridge(f, LW, LH, LH * 0.62, LH * 0.1, p.far, rand, { texture: 300 });
    fogBand(f, LW, LH * 0.6, LH * 0.04, 0.22);
    balloon(m, LW * 0.3, LH * 0.3, LW * 0.09, ['#ff5f7a', '#ffd9a0', '#ff8f5a']);
    balloon(m, LW * 0.68, LH * 0.2, LW * 0.065, ['#37c8e8', '#bff4ff', '#2a7ab8']);
    balloon(m, LW * 0.82, LH * 0.45, LW * 0.045, ['#ffd94d', '#fff3d6', '#e8a81e']);
    treeLine(n, LW, LH * 1.0, LH * 0.22, p.near, rand);
  } else if (kind === 'marketDusk') {
    buildings(f, LW, LH, LH * 0.72, p.far, p, rand, true, 0.24, 0.44);
    fogBand(f, LW, LH * 0.62, LH * 0.08, 0.16, p.accent);
    // Market stalls: striped awnings + warm lamp glow + goods dots.
    for (let s = 0; s < 4; s += 1) {
      const sx = LW * (0.06 + s * 0.24);
      const sw = LW * 0.2;
      const sy = LH * (0.68 + (s % 2) * 0.05);
      for (let stripe = 0; stripe < 6; stripe += 1) {
        m.fillStyle = stripe % 2 === 0 ? (s % 2 === 0 ? '#c94a3a' : '#e8a81e') : '#f2ede2';
        m.fillRect(sx + (stripe / 6) * sw, sy, sw / 6, LH * 0.045);
      }
      m.fillStyle = mix(p.near, '#000000', 0.3);
      m.fillRect(sx, sy + LH * 0.045, sw, LH * 0.1);
      softDisc(m, sx + sw / 2, sy + LH * 0.05, LW * 0.09, '#ffb347', 0.5);
      for (let i = 0; i < 14; i += 1) {
        m.globalAlpha = 0.5 + rand() * 0.5;
        m.fillStyle = ['#ff8f5a', '#ffd94d', '#7fd07a', '#ff5f7a'][Math.floor(rand() * 4)];
        m.fillRect(sx + rand() * sw, sy + LH * (0.06 + rand() * 0.07), 2.6, 2.6);
      }
      m.globalAlpha = 1;
    }
    // String lights across the street.
    m.strokeStyle = 'rgba(255,255,255,0.3)';
    m.lineWidth = Math.max(1, LW * 0.002);
    m.beginPath();
    m.moveTo(0, LH * 0.6);
    m.quadraticCurveTo(LW * 0.5, LH * 0.7, LW, LH * 0.6);
    m.stroke();
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      softDisc(m, t * LW, LH * (0.6 + Math.sin(t * Math.PI) * 0.08), LW * 0.02, '#ffd9a0', 0.6);
    }
    wetStreet(n, LW, LH, LH * 0.82, p, rand, false);
  } else if (kind === 'rooftop') {
    buildings(f, LW, LH, LH * 0.74, p.far, p, rand, true, 0.3, 0.56);
    fogBand(f, LW, LH * 0.62, LH * 0.08, 0.14, p.accent2);
    buildings(m, LW, LH, LH * 0.8, p.mid, p, rand, true, 0.2, 0.4);
    // Rooftop slab in the foreground: parapet, water tank, antenna.
    n.fillStyle = mix(p.near, '#000000', 0.25);
    n.fillRect(0, LH * 0.84, LW, LH * 0.16);
    n.fillStyle = p.near;
    n.fillRect(LW * 0.68, LH * 0.72, LW * 0.14, LH * 0.12);
    n.beginPath();
    n.ellipse(LW * 0.75, LH * 0.72, LW * 0.07, LH * 0.02, 0, 0, Math.PI * 2);
    n.fill();
    n.fillRect(LW * 0.12, LH * 0.68, Math.max(1.5, LW * 0.004), LH * 0.16);
    softDisc(n, LW * 0.12, LH * 0.68, LW * 0.02, '#ff4d4d', 0.8);
    // String lights along the parapet.
    for (let i = 0; i <= 10; i += 1) {
      const x = LW * (0.05 + (i / 10) * 0.9);
      softDisc(n, x, LH * 0.85 + Math.sin((i / 10) * Math.PI) * LH * 0.012, LW * 0.018, '#ffd9a0', 0.55);
    }
    bokehField(n, LW, LH, [p.accent, p.accent2, '#ffffff'], rand, 16, 0.04, 0.12);
  } else if (kind === 'iceCave') {
    // Deep-blue cave mouth: glowing cyan opening, dark walls, icicles.
    const opening = f.createRadialGradient(LW * 0.5, LH * 0.55, 0, LW * 0.5, LH * 0.55, LW * 0.55);
    opening.addColorStop(0, '#bff4ff');
    opening.addColorStop(0.5, '#2a7a96');
    opening.addColorStop(1, '#0a2438');
    f.fillStyle = opening;
    f.fillRect(0, 0, LW, LH);
    f.fillStyle = p.near;
    f.beginPath();
    f.moveTo(0, 0);
    f.lineTo(LW * 0.16, 0);
    f.quadraticCurveTo(LW * 0.08, LH * 0.5, LW * 0.2, LH);
    f.lineTo(0, LH);
    f.closePath(); f.fill();
    f.beginPath();
    f.moveTo(LW, 0);
    f.lineTo(LW * 0.84, 0);
    f.quadraticCurveTo(LW * 0.92, LH * 0.5, LW * 0.8, LH);
    f.lineTo(LW, LH);
    f.closePath(); f.fill();
    f.beginPath();
    f.moveTo(0, 0);
    f.lineTo(LW, 0);
    f.lineTo(LW, LH * 0.1);
    f.quadraticCurveTo(LW * 0.5, LH * 0.32, 0, LH * 0.1);
    f.closePath(); f.fill();
    // Icicles along the top arch.
    f.fillStyle = '#bff4ff';
    for (let i = 0; i < 14; i += 1) {
      const x = LW * (0.05 + (i / 14) * 0.9);
      const len = LH * (0.04 + rand() * 0.09);
      const yTop = LH * (0.1 + Math.sin((x / LW) * Math.PI) * 0.1);
      f.beginPath();
      f.moveTo(x - LW * 0.008, yTop);
      f.lineTo(x + LW * 0.008, yTop);
      f.lineTo(x, yTop + len);
      f.closePath(); f.fill();
    }
    // Icy floor with a cyan sheen.
    const floor = m.createLinearGradient(0, LH * 0.78, 0, LH);
    floor.addColorStop(0, '#2a7a96');
    floor.addColorStop(1, '#04141e');
    m.fillStyle = floor;
    m.fillRect(0, LH * 0.78, LW, LH * 0.22);
    softDisc(m, LW * 0.5, LH * 0.84, LW * 0.3, '#8fe8ff', 0.3);
    softDisc(n, LW * 0.5, LH * 0.6, LW * 0.2, '#bff4ff', 0.2);
  } else if (kind === 'volcano') {
    // Twin dark cones with a glowing crater between them.
    ridge(f, LW, LH, LH * 0.6, LH * 0.3, p.far, rand, { texture: 500 });
    softDisc(f, LW * 0.5, LH * 0.42, LW * 0.3, p.glow, 0.5);
    softDisc(f, LW * 0.5, LH * 0.4, LW * 0.12, '#ffd9a0', 0.7);
    // Lava streaks running down the cone.
    for (let i = 0; i < 7; i += 1) {
      const x = LW * (0.42 + i * 0.028 + (rand() - 0.5) * 0.02);
      const len = LH * (0.2 + rand() * 0.22);
      const lg = m.createLinearGradient(0, LH * 0.44, 0, LH * 0.44 + len);
      lg.addColorStop(0, 'rgba(255,154,61,0.95)');
      lg.addColorStop(1, 'rgba(255,90,43,0)');
      m.fillStyle = lg;
      m.fillRect(x, LH * 0.44, Math.max(1.5, LW * 0.006), len);
    }
    // Smoke drifting off the crater.
    for (let i = 0; i < 10; i += 1) {
      softDisc(m, LW * (0.4 + rand() * 0.25), LH * (0.3 - rand() * 0.12), LW * (0.06 + rand() * 0.08), '#8a7a76', 0.16);
    }
    ridge(m, LW, LH, LH * 0.86, LH * 0.24, p.mid, rand, { texture: 800 });
    ridge(n, LW, LH, LH * 1.04, LH * 0.2, p.near, rand, { texture: 600 });
    softDisc(n, LW * 0.5, LH * 0.9, LW * 0.3, p.glow, 0.12);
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
  // v1.0.29: fg style varies per template — foliage (default), bokeh
  // (airy light discs, little foliage) or sparse (almost clean frame).
  const [fgRaw, fr] = layerCanvas(LW, LH);
  const fgDark = p.night ? '#02040a' : mix(p.ground, '#000000', 0.35);
  const fgDiscs = fgStyle === 'sparse' ? 6 : fgStyle === 'bokeh' ? 12 : 30;
  for (let i = 0; i < fgDiscs; i += 1) {
    const edge = rand();
    const x = edge < 0.4 ? rand() * LW * 0.24 : edge < 0.8 ? LW * (0.76 + rand() * 0.24) : rand() * LW;
    const y = edge < 0.8 ? LH * (0.68 + rand() * 0.4) : LH * (0.9 + rand() * 0.12);
    softDisc(fr, x, y, LW * (0.05 + rand() * 0.1), fgDark, fgStyle === 'sparse' ? 0.2 : 0.34);
  }
  bokehField(fr, LW, LH, [p.accent, '#ffffff', p.accent2], rand, fgStyle === 'bokeh' ? 26 : fgStyle === 'sparse' ? 6 : 14, 0.07, 0.12);
  const [fg, fgCtx] = layerCanvas(LW, LH);
  fgCtx.filter = `blur(${Math.max(4, Math.round(w * 0.02))}px)`;
  fgCtx.drawImage(fgRaw, 0, 0);
  fgCtx.filter = 'none';

  return { far, mid, near, fg, kind, palette: p, sunX: sunXF, sunY: sunYF, waterTop, rain, grade, cam, seed };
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

/** Cinematic grade tints per scene grade (v1.0.29): the same kind
 *  reads differently warm / teal / cool / violet. [highlight, shadow] */
const GRADES: Record<SceneGrade, [string, string]> = {
  warm: ['rgba(255,190,120,0.55)', 'rgba(20,70,80,0.6)'],
  teal: ['rgba(120,220,200,0.5)', 'rgba(10,50,60,0.65)'],
  cool: ['rgba(150,200,255,0.55)', 'rgba(15,30,70,0.65)'],
  violet: ['rgba(210,160,255,0.55)', 'rgba(45,20,70,0.65)'],
};

/**
 * Draw one frame of the seeded realistic scene.
 * `time` seconds (drives shimmer/rain/dust/grain/sway), `progress`
 * 0..1 across the shot (drives the camera move: push-in, pull-back,
 * or a left/right pan, from the seed spec).
 */
export function drawRealSceneFrame(
  ctx: Ctx, w: number, h: number, seed: string, time: number, progress: number, alpha = 1,
): void {
  const L = layersFor(seed, w, h);
  const p = L.palette;
  const rand = rng(`${seed}:dyn`);
  const swayX = Math.sin(time * 0.45) * w * 0.004 + Math.sin(time * 1.13) * w * 0.0016;
  const swayY = Math.cos(time * 0.38) * h * 0.003;
  // v1.0.29 camera moves: push-in (default), pull-back, left/right pan.
  const cam = L.cam;
  const pan = cam === 'panL' ? (0.5 - progress) * w * 0.09
    : cam === 'panR' ? (progress - 0.5) * w * 0.09
      : (progress - 0.5) * w * 0.045;
  const zoom = cam === 'pull' ? 1.14 - progress * 0.11
    : cam === 'panL' || cam === 'panR' ? 1.08
      : 1.03 + progress * 0.09;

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
  // v1.0.29: the tint follows the seed's grade (warm/teal/cool/violet).
  ctx.globalCompositeOperation = 'soft-light';
  const grade = ctx.createLinearGradient(0, 0, 0, h);
  const [gradeHi, gradeLo] = GRADES[L.grade];
  grade.addColorStop(0, gradeHi);
  grade.addColorStop(0.55, 'rgba(128,128,128,0)');
  grade.addColorStop(1, gradeLo);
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

/**
 * Camera transform for a shot, mirroring drawRealSceneFrame's
 * push-in / pull-back / pan + handheld sway (parallax 1.0 — the
 * caller applies it to a FLATTENED shot). TemplateThumb bakes each
 * shot once (realSceneCanvas) and moves it with this transform per
 * frame, so a 60-card grid stays interactive: a full
 * drawRealSceneFrame is ~130 canvas ops, and 12 visible thumbs x 2
 * shots x 30 fps of that measured 2 fps on the Templates page
 * (probe 2026-12-10: rAF 6 ticks/3s, page switch 35.5 s).
 */
export function sceneCamera(
  seed: string, progress: number, time: number, w: number, h: number,
): { zoom: number; pan: number; swayX: number; swayY: number } {
  const L = layersFor(seed, w, h);
  const swayX = Math.sin(time * 0.45) * w * 0.004 + Math.sin(time * 1.13) * w * 0.0016;
  const swayY = Math.cos(time * 0.38) * h * 0.003;
  const cam = L.cam;
  const pan = cam === 'panL' ? (0.5 - progress) * w * 0.09
    : cam === 'panR' ? (progress - 0.5) * w * 0.09
      : (progress - 0.5) * w * 0.045;
  const zoom = cam === 'pull' ? 1.14 - progress * 0.11
    : cam === 'panL' || cam === 'panR' ? 1.08
      : 1.03 + progress * 0.09;
  return { zoom, pan, swayX, swayY };
}

/** Static realistic scene canvas (tiles, covers). */
export function realSceneCanvas(seed: string, w = 260, h = 260): HTMLCanvasElement {
  const [c, ctx] = layerCanvas(w, h);
  drawRealSceneFrame(ctx, w, h, seed, 1.2, 0.35);
  return c;
}

export function realSceneKind(seed: string): RealSceneKind {
  return parseSceneSpec(seed).kind ?? KINDS[hashSeed(seed) % KINDS.length];
}
