/**
 * v1.0.47 — bright photo-style tile previews (tiles same-same audit
 * 2026-12-16). CapCut desktop tiles are bright, high-key PHOTOS: a
 * smiling woman on peach (Effects), sunglasses portrait / white car /
 * tower / white building (Transitions), house in autumn field / green
 * mountains / portraits (Filters). Vexora's procedural scenes read
 * dark and moody, so the whole grid looked "same nahi hai" even with
 * identical geometry.
 *
 * This renderer draws ORIGINAL bright subjects on canvas — portraits
 * (varied skin/hair/clothing/background), daylight scenes (house,
 * mountains, car, tower, building, beach, autumn, city, flowers,
 * lake) — high-key graded with soft light and grain so at tile size
 * they read as bright photos. No CapCut assets, no copied people:
 * faces are original AI photos (tilePhotos.ts); illustration is fallback only. Deterministic per
 * seed; neighbouring tiles differ because tilePreviewSeed rotates
 * the scene kind by grid index and the subject follows that rotation.
 */

import { TILE_PORTRAITS, TILE_SCENES, tilePhotoElement } from './tilePhotos';

function hashSeed(seed: string): number {
  let h = 5381;
  for (let i = 0; i < seed.length; i += 1) h = ((h * 33) ^ seed.charCodeAt(i)) >>> 0;
  return h;
}

function rng(seed: string): () => number {
  let s = hashSeed(seed) || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const KIND_ORDER = [
  'valley', 'cityNight', 'ocean', 'mist', 'neon', 'desert', 'forest',
  'snowPeaks', 'autumnRoad', 'tropicalBeach', 'cityRain', 'canyon',
  'waterfall', 'lavender', 'aurora', 'starryDesert', 'foggyBridge',
  'lighthouse', 'riceTerraces', 'cherryBlossom', 'balloons',
  'marketDusk', 'rooftop', 'iceCave', 'volcano',
];

export type BrightSubject =
  | 'portrait' | 'sunglasses' | 'couple' | 'house' | 'mountains'
  | 'car' | 'tower' | 'building' | 'beach' | 'autumn' | 'city'
  | 'flowers' | 'lake' | 'forest' | 'balloons' | 'coffee';

const PORTRAIT_PANELS = new Set(['effect', 'effects', 'body', 'avatar', 'ai', 'animation']);
const TRANSITION_SUBJECTS: BrightSubject[] = ['sunglasses', 'car', 'tower', 'building', 'portrait', 'house', 'beach', 'city', 'mountains', 'couple'];
const FILTER_SUBJECTS: BrightSubject[] = ['house', 'mountains', 'portrait', 'beach', 'autumn', 'lake', 'flowers', 'forest', 'city', 'couple'];
const SCENE_SUBJECTS: BrightSubject[] = ['house', 'mountains', 'beach', 'city', 'flowers', 'lake', 'autumn', 'forest', 'balloons', 'car', 'tower', 'building', 'coffee', 'portrait'];

/** Subject for a tile seed — panel family like CapCut (person for
 *  Effects, varied bright photos for Transitions/Filters). */
export function brightSubjectForSeed(seed: string): BrightSubject {
  const panel = seed.split(':')[0];
  const kind = seed.match(/kind:([a-zA-Z]+)/)?.[1] ?? '';
  const kindIdx = Math.max(0, KIND_ORDER.indexOf(kind));
  const h = hashSeed(seed);
  if (PORTRAIT_PANELS.has(panel)) return h % 5 === 4 ? 'sunglasses' : 'portrait';
  if (panel === 'transition' || panel === 'transitions') return TRANSITION_SUBJECTS[(kindIdx + (h % 3)) % TRANSITION_SUBJECTS.length];
  if (panel === 'filter' || panel === 'filters' || panel === 'filter-tool' || panel === 'adjustment') {
    return FILTER_SUBJECTS[(kindIdx + (h % 3)) % FILTER_SUBJECTS.length];
  }
  return SCENE_SUBJECTS[(kindIdx + (h % 4)) % SCENE_SUBJECTS.length];
}

const BG = [
  ['#FFD9C4', '#FFB59A'], ['#CFE8FF', '#9CC8F5'], ['#FFF3D6', '#FFE3A3'],
  ['#D8F3DC', '#A7D8B0'], ['#E9E2FF', '#C4B2F5'], ['#FFE0EC', '#FFB3D1'],
  ['#D6F5F0', '#9ADCD2'], ['#FFE8D6', '#FFC79A'],
];
const SKIN = ['#FFD9B8', '#F2C297', '#D99E6A', '#B97A4E', '#8A5A36'];
const HAIR = ['#2B211C', '#4A2E1B', '#7A4A22', '#B07A3F', '#1C1C22', '#5A3A5E'];
const CLOTH = ['#FFFFFF', '#FFD34D', '#4ECDC4', '#FF6B8A', '#5B8DEF', '#FF9F45', '#7BD88A', '#F2F2F2'];

type Ctx = CanvasRenderingContext2D;

function bgGrad(ctx: Ctx, w: number, h: number, pair: string[]): void {
  const g = ctx.createLinearGradient(0, 0, w * 0.3, h);
  g.addColorStop(0, pair[0]);
  g.addColorStop(1, pair[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // soft studio light blobs
  const r = rng(pair[0] + w);
  for (let i = 0; i < 5; i += 1) {
    const x = r() * w; const y = r() * h * 0.7; const rad = w * (0.18 + r() * 0.3);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, 'rgba(255,255,255,0.35)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  }
}

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function person(ctx: Ctx, w: number, h: number, rand: () => number, opts: { cx?: number; scale?: number; sunglasses?: boolean } = {}): void {
  const cx = (opts.cx ?? 0.5) * w;
  const s = (opts.scale ?? 1) * h;
  const skin = SKIN[Math.floor(rand() * SKIN.length)];
  const hair = HAIR[Math.floor(rand() * HAIR.length)];
  const cloth = CLOTH[Math.floor(rand() * CLOTH.length)];
  const style = Math.floor(rand() * 4); // 0 long, 1 bun, 2 short, 3 curly
  const headY = h * 0.42;
  const headR = s * 0.21;
  // long hair behind shoulders
  if (style === 0) {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(cx, headY + s * 0.16, headR * 1.25, s * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // shoulders / clothing
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.34, h);
  ctx.quadraticCurveTo(cx - s * 0.33, h * 0.72, cx - s * 0.13, h * 0.68);
  ctx.lineTo(cx + s * 0.13, h * 0.68);
  ctx.quadraticCurveTo(cx + s * 0.33, h * 0.72, cx + s * 0.34, h);
  ctx.closePath();
  ctx.fill();
  // clothing shading + neckline
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.7, s * 0.11, s * 0.045, 0, 0, Math.PI);
  ctx.fill();
  // neck
  ctx.fillStyle = skin;
  ctx.fillRect(cx - s * 0.045, headY + headR * 0.55, s * 0.09, s * 0.16);
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  ctx.fillRect(cx - s * 0.045, headY + headR * 0.55, s * 0.09, s * 0.05);
  // ears + face
  ellipse(ctx, cx - headR * 0.98, headY + headR * 0.1, headR * 0.16, headR * 0.22, skin);
  ellipse(ctx, cx + headR * 0.98, headY + headR * 0.1, headR * 0.16, headR * 0.22, skin);
  const faceG = ctx.createRadialGradient(cx - headR * 0.3, headY - headR * 0.3, headR * 0.2, cx, headY, headR * 1.25);
  faceG.addColorStop(0, '#FFE9D2');
  faceG.addColorStop(0.55, skin);
  faceG.addColorStop(1, skin);
  ctx.fillStyle = faceG;
  ctx.beginPath();
  ctx.ellipse(cx, headY, headR * 0.92, headR * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  // hair top
  ctx.fillStyle = hair;
  if (style === 3) {
    for (let i = 0; i < 9; i += 1) {
      const a = Math.PI * (0.95 + i * 0.14);
      ellipse(ctx, cx + Math.cos(a) * headR * 0.85, headY - headR * 0.55 + Math.sin(a) * headR * 0.35, headR * 0.34, headR * 0.34, hair);
    }
  } else {
    ctx.beginPath();
    ctx.ellipse(cx, headY - headR * 0.52, headR * 0.98, headR * 0.62, 0, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(cx + headR * 0.95, headY - headR * 0.1, cx + headR * 0.8, headY + headR * 0.05);
    ctx.quadraticCurveTo(cx, headY - headR * 0.55, cx - headR * 0.8, headY + headR * 0.05);
    ctx.quadraticCurveTo(cx - headR * 0.95, headY - headR * 0.1, cx - headR * 0.98, headY - headR * 0.52);
    ctx.fill();
    if (style === 1) ellipse(ctx, cx, headY - headR * 1.12, headR * 0.42, headR * 0.38, hair);
  }
  // brows, eyes, nose, smile, blush
  ctx.strokeStyle = 'rgba(60,35,20,0.85)';
  ctx.lineWidth = Math.max(1.4, s * 0.012);
  ctx.lineCap = 'round';
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + d * headR * 0.38, headY - headR * 0.08, headR * 0.2, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  if (opts.sunglasses) {
    ctx.fillStyle = '#1C1C22';
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(cx + d * headR * 0.38 - headR * 0.3, headY - headR * 0.02, headR * 0.6, headR * 0.42, headR * 0.16);
      ctx.fill();
    }
    ctx.fillRect(cx - headR * 0.1, headY + headR * 0.08, headR * 0.2, headR * 0.07);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx - headR * 0.45, headY + headR * 0.1, headR * 0.12, headR * 0.06, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (const d of [-1, 1]) {
      ellipse(ctx, cx + d * headR * 0.38, headY + headR * 0.12, headR * 0.105, headR * 0.13, '#FFFFFF');
      ellipse(ctx, cx + d * headR * 0.38, headY + headR * 0.13, headR * 0.075, headR * 0.11, '#2B211C');
      ellipse(ctx, cx + d * headR * 0.35, headY + headR * 0.08, headR * 0.03, headR * 0.04, '#FFFFFF');
    }
  }
  ctx.strokeStyle = 'rgba(120,70,40,0.55)';
  ctx.lineWidth = Math.max(1.2, s * 0.01);
  ctx.beginPath();
  ctx.moveTo(cx, headY + headR * 0.22);
  ctx.quadraticCurveTo(cx + headR * 0.08, headY + headR * 0.42, cx - headR * 0.02, headY + headR * 0.48);
  ctx.stroke();
  // open smile with teeth
  ctx.fillStyle = '#8A3B2E';
  ctx.beginPath();
  ctx.ellipse(cx, headY + headR * 0.64, headR * 0.27, headR * 0.15, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cx, headY + headR * 0.63, headR * 0.24, headR * 0.075, 0, 0, Math.PI);
  ctx.fill();
  ellipse(ctx, cx - headR * 0.62, headY + headR * 0.45, headR * 0.2, headR * 0.11, 'rgba(255,120,130,0.4)');
  ellipse(ctx, cx + headR * 0.62, headY + headR * 0.45, headR * 0.2, headR * 0.11, 'rgba(255,120,130,0.4)');
}

function sun(ctx: Ctx, w: number, h: number, rand: () => number): void {
  const x = w * (0.68 + rand() * 0.2); const y = h * (0.14 + rand() * 0.12);
  const g = ctx.createRadialGradient(x, y, 0, x, y, w * 0.4);
  g.addColorStop(0, 'rgba(255,244,190,0.95)');
  g.addColorStop(0.25, 'rgba(255,230,160,0.55)');
  g.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ellipse(ctx, x, y, w * 0.07, w * 0.07, '#FFF3B0');
}

function clouds(ctx: Ctx, w: number, h: number, rand: () => number): void {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i += 1) {
    const x = rand() * w; const y = h * (0.08 + rand() * 0.25); const r = w * (0.08 + rand() * 0.1);
    ellipse(ctx, x, y, r * 1.6, r * 0.55, 'rgba(255,255,255,0.85)');
    ellipse(ctx, x + r * 0.7, y - r * 0.3, r, r * 0.5, 'rgba(255,255,255,0.85)');
  }
}

function hills(ctx: Ctx, w: number, h: number, colors: string[], base = 0.62): void {
  colors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * (base + i * 0.1));
    ctx.quadraticCurveTo(w * 0.3, h * (base - 0.14 + i * 0.1), w * 0.55, h * (base + 0.02 + i * 0.1));
    ctx.quadraticCurveTo(w * 0.8, h * (base - 0.1 + i * 0.1), w, h * (base + i * 0.1));
    ctx.lineTo(w, h);
    ctx.fill();
  });
}

function tree(ctx: Ctx, x: number, y: number, s: number, leaf: string): void {
  ctx.fillStyle = '#7A4A22';
  ctx.fillRect(x - s * 0.04, y - s * 0.4, s * 0.08, s * 0.4);
  ellipse(ctx, x, y - s * 0.62, s * 0.34, s * 0.36, leaf);
  ellipse(ctx, x - s * 0.24, y - s * 0.45, s * 0.24, s * 0.26, leaf);
  ellipse(ctx, x + s * 0.24, y - s * 0.45, s * 0.24, s * 0.26, leaf);
}

function scene(ctx: Ctx, w: number, h: number, subject: BrightSubject, rand: () => number): void {
  if (subject === 'portrait' || subject === 'sunglasses') {
    bgGrad(ctx, w, h, BG[Math.floor(rand() * BG.length)]);
    person(ctx, w, h, rand, { sunglasses: subject === 'sunglasses', scale: 1.32 });
    return;
  }
  if (subject === 'couple') {
    bgGrad(ctx, w, h, BG[Math.floor(rand() * BG.length)]);
    person(ctx, w, h, rand, { cx: 0.34, scale: 1.08 });
    person(ctx, w, h, rand, { cx: 0.67, scale: 1.08 });
    return;
  }
  // daylight sky for scenes
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#AEE3FF');
  sky.addColorStop(0.55, '#DFF4FF');
  sky.addColorStop(1, '#FFF6DE');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  sun(ctx, w, h, rand);
  clouds(ctx, w, h, rand);
  if (subject === 'house' || subject === 'autumn') {
    hills(ctx, w, h, subject === 'autumn' ? ['#F2B25C', '#E88F3A', '#D9762B'] : ['#9AD67E', '#6FBF57', '#4E9E42']);
    // house
    ctx.fillStyle = '#FFF8EC';
    ctx.fillRect(w * 0.34, h * 0.52, w * 0.34, h * 0.3);
    ctx.fillStyle = subject === 'autumn' ? '#B84A2B' : '#C65B3F';
    ctx.beginPath();
    ctx.moveTo(w * 0.3, h * 0.53); ctx.lineTo(w * 0.51, h * 0.36); ctx.lineTo(w * 0.72, h * 0.53); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7A4A22';
    ctx.fillRect(w * 0.47, h * 0.64, w * 0.09, h * 0.18);
    ctx.fillStyle = '#BFE8FF';
    ctx.fillRect(w * 0.38, h * 0.58, w * 0.07, h * 0.08);
    ctx.fillRect(w * 0.58, h * 0.58, w * 0.07, h * 0.08);
    tree(ctx, w * 0.2, h * 0.84, h * 0.42, subject === 'autumn' ? '#E8762B' : '#3E9E4F');
    tree(ctx, w * 0.84, h * 0.86, h * 0.36, subject === 'autumn' ? '#F2A03D' : '#57B84A');
  } else if (subject === 'mountains' || subject === 'forest') {
    ctx.fillStyle = '#7FB8D8';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.66); ctx.lineTo(w * 0.3, h * 0.24); ctx.lineTo(w * 0.52, h * 0.66); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5E9E7A';
    ctx.beginPath();
    ctx.moveTo(w * 0.34, h * 0.7); ctx.lineTo(w * 0.66, h * 0.18); ctx.lineTo(w, h * 0.7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(w * 0.58, h * 0.3); ctx.lineTo(w * 0.66, h * 0.18); ctx.lineTo(w * 0.74, h * 0.3); ctx.lineTo(w * 0.69, h * 0.26); ctx.lineTo(w * 0.66, h * 0.31); ctx.lineTo(w * 0.62, h * 0.26); ctx.closePath(); ctx.fill();
    hills(ctx, w, h, ['#8FD67A', '#5FB84E'], 0.72);
    for (let i = 0; i < 6; i += 1) tree(ctx, w * (0.08 + rand() * 0.85), h * (0.86 + rand() * 0.1), h * (0.2 + rand() * 0.14), '#2E8B47');
  } else if (subject === 'car') {
    hills(ctx, w, h, ['#B8E6A0', '#8FD67A'], 0.58);
    ctx.fillStyle = '#5A5A62';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
    ctx.fillStyle = '#FFD34D';
    for (let x = 0; x < w; x += w * 0.16) ctx.fillRect(x, h * 0.88, w * 0.08, h * 0.02);
    // white car
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(w * 0.14, h * 0.58, w * 0.72, h * 0.2, h * 0.06);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(w * 0.3, h * 0.42, w * 0.4, h * 0.19, h * 0.07);
    ctx.fill();
    ctx.fillStyle = '#9AD4F5';
    ctx.beginPath(); ctx.roundRect(w * 0.34, h * 0.46, w * 0.14, h * 0.12, 4); ctx.fill();
    ctx.beginPath(); ctx.roundRect(w * 0.52, h * 0.46, w * 0.14, h * 0.12, 4); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(w * 0.14, h * 0.72, w * 0.72, h * 0.03);
    for (const x of [0.3, 0.7]) {
      ellipse(ctx, w * x, h * 0.79, w * 0.085, w * 0.085, '#22222A');
      ellipse(ctx, w * x, h * 0.79, w * 0.04, w * 0.04, '#D8D8E0');
    }
    ellipse(ctx, w * 0.84, h * 0.65, w * 0.03, h * 0.025, '#FFE9A3');
  } else if (subject === 'tower' || subject === 'building' || subject === 'city') {
    const cols = ['#FFE3C4', '#D6ECFF', '#FFE0EC', '#E2F5D8', '#FFF3D6'];
    for (let i = 0; i < 5; i += 1) {
      const bw = w * (0.16 + rand() * 0.08);
      const bh = h * (0.42 + rand() * 0.42);
      const x = (i / 5) * w + rand() * 4;
      ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect(x, h - bh, bw, bh);
      ctx.fillStyle = 'rgba(90,160,220,0.75)';
      for (let wy = h - bh + 8; wy < h - 12; wy += 14) {
        for (let wx = x + 5; wx < x + bw - 8; wx += 12) ctx.fillRect(wx, wy, 7, 8);
      }
    }
    if (subject === 'tower') {
      ctx.fillStyle = '#F2F2F2';
      ctx.beginPath();
      ctx.moveTo(w * 0.44, h); ctx.lineTo(w * 0.5, h * 0.16); ctx.lineTo(w * 0.56, h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FF6B8A';
      ctx.fillRect(w * 0.485, h * 0.1, w * 0.03, h * 0.09);
      ellipse(ctx, w * 0.5, h * 0.34, w * 0.055, w * 0.055, '#BFE8FF');
    }
    hills(ctx, w, h, ['#8FD67A'], 0.9);
  } else if (subject === 'beach' || subject === 'lake') {
    const sea = ctx.createLinearGradient(0, h * 0.45, 0, h * 0.82);
    sea.addColorStop(0, '#4FC3E8');
    sea.addColorStop(1, '#1E9ECC');
    ctx.fillStyle = sea;
    ctx.fillRect(0, h * 0.45, w, h * 0.38);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(w * rand(), h * (0.52 + rand() * 0.24), w * 0.06, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFE9B8';
    ctx.beginPath();
    ctx.moveTo(0, h); ctx.lineTo(0, h * 0.82);
    ctx.quadraticCurveTo(w * 0.5, h * 0.74, w, h * 0.84); ctx.lineTo(w, h); ctx.fill();
    // umbrella + palm
    ctx.strokeStyle = '#7A4A22'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(w * 0.72, h * 0.92); ctx.lineTo(w * 0.68, h * 0.66); ctx.stroke();
    ctx.fillStyle = '#FF6B8A';
    ctx.beginPath(); ctx.arc(w * 0.68, h * 0.66, w * 0.17, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(w * 0.68, h * 0.66, w * 0.085, Math.PI, Math.PI * 2); ctx.fill();
    tree(ctx, w * 0.16, h * 0.9, h * 0.4, '#2EAB66');
  } else if (subject === 'flowers') {
    hills(ctx, w, h, ['#A8E063', '#6FBF57'], 0.5);
    const cols = ['#FF6B8A', '#FFD34D', '#FF8A5B', '#C77DFF', '#FFFFFF', '#FF4D6D'];
    for (let i = 0; i < 90; i += 1) {
      const x = rand() * w; const y = h * (0.52 + rand() * 0.46); const r = 2 + rand() * 5;
      ellipse(ctx, x, y, r, r * 0.8, cols[Math.floor(rand() * cols.length)]);
      ellipse(ctx, x, y, r * 0.35, r * 0.3, '#FFF3B0');
    }
    tree(ctx, w * 0.82, h * 0.72, h * 0.44, '#FFB3D1');
  } else if (subject === 'balloons') {
    hills(ctx, w, h, ['#B8E6A0', '#8FD67A'], 0.78);
    const cols = ['#FF6B8A', '#FFD34D', '#4ECDC4', '#C77DFF', '#FF8A5B'];
    for (let i = 0; i < 5; i += 1) {
      const x = w * (0.16 + i * 0.18 + rand() * 0.05); const y = h * (0.2 + rand() * 0.3); const r = w * (0.09 + rand() * 0.04);
      ellipse(ctx, x, y, r, r * 1.15, cols[i % cols.length]);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.28, r * 0.45, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,30,0.7)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x - r * 0.4, y + r * 1.05); ctx.lineTo(x - r * 0.22, y + r * 1.45);
      ctx.moveTo(x + r * 0.4, y + r * 1.05); ctx.lineTo(x + r * 0.22, y + r * 1.45); ctx.stroke();
      ctx.fillStyle = '#8A5A36';
      ctx.fillRect(x - r * 0.26, y + r * 1.45, r * 0.52, r * 0.36);
    }
  } else {
    // coffee — bright cafe still life
    bgGrad(ctx, w, h, ['#FFF3E0', '#FFD9B8']);
    ctx.fillStyle = '#C98A5B';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    ellipse(ctx, w * 0.5, h * 0.78, w * 0.3, h * 0.07, '#FFFFFF');
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.roundRect(w * 0.34, h * 0.52, w * 0.32, h * 0.24, 10); ctx.fill();
    ellipse(ctx, w * 0.5, h * 0.53, w * 0.16, h * 0.045, '#6B3A22');
    ellipse(ctx, w * 0.47, h * 0.52, w * 0.07, h * 0.02, '#C98A5B');
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(w * 0.7, h * 0.64, w * 0.07, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
    ctx.strokeStyle = 'rgba(160,120,90,0.6)'; ctx.lineWidth = 3;
    for (const dx of [-0.06, 0.05]) {
      ctx.beginPath();
      ctx.moveTo(w * (0.5 + dx), h * 0.44);
      ctx.quadraticCurveTo(w * (0.46 + dx), h * 0.34, w * (0.52 + dx), h * 0.26);
      ctx.stroke();
    }
  }
}

function finish(ctx: Ctx, w: number, h: number, rand: () => number): void {
  // high-key lift + grain so it reads as a bright photo, not flat vector
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0.14)');
  g.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(120,80,40,0.08)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(rand() * w, rand() * h, 1.4, 1.4);
  }
}

/** Bright original tile preview canvas for a tile seed. */
const GRADES = [
  '', 'saturate(1.35) contrast(1.06)', 'hue-rotate(-18deg) saturate(1.2)',
  'hue-rotate(22deg) saturate(1.25)', 'sepia(0.45) saturate(1.1)',
  'grayscale(0.85) contrast(1.1)', 'brightness(1.12) saturate(1.15)',
  'contrast(1.18) saturate(0.9)', 'hue-rotate(-40deg) saturate(1.3)',
  'sepia(0.2) hue-rotate(15deg) saturate(1.4)',
];
const DUOTONES = ['', 'rgba(255,120,60,0.16)', 'rgba(40,140,255,0.16)', 'rgba(255,60,140,0.14)', 'rgba(30,200,170,0.14)', ''];

/** Photo for a seed: portraits for Effects/AI/animation, bright varied
 *  photos (scenes + portraits) elsewhere, rotated by grid kind so
 *  neighbours differ. */
export function tilePhotoForSeed(seed: string): string {
  const panel = seed.split(':')[0];
  const kind = seed.match(/kind:([a-zA-Z]+)/)?.[1] ?? '';
  const kindIdx = Math.max(0, KIND_ORDER.indexOf(kind));
  const h = hashSeed(seed);
  const pool = PORTRAIT_PANELS.has(panel)
    ? TILE_PORTRAITS
    : [...TILE_SCENES, ...TILE_PORTRAITS];
  return pool[(kindIdx * 3 + h) % pool.length].id;
}

export function brightTileCanvas(seed: string, w = 160, h = 160): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const rand = rng(seed);
  const img = tilePhotoElement(tilePhotoForSeed(seed));
  if (!img) {
    // Photos not decoded yet (first paint) — bright procedural fallback;
    // DeferredTileImg waits for tilePhotosReady before caching.
    scene(ctx, w, h, brightSubjectForSeed(seed), rand);
    finish(ctx, w, h, rand);
    return c;
  }
  const hash = hashSeed(seed);
  // per-tile crop offset/scale so repeats of one photo still differ
  const scale = 1 + (hash % 5) * 0.09;
  const dw = w * scale;
  const dh = h * scale;
  const dx = -((hash >> 3) % 5) / 4 * (dw - w);
  const dy = -((hash >> 6) % 5) / 4 * (dh - h);
  ctx.filter = GRADES[hash % GRADES.length] || 'none';
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.filter = 'none';
  const duo = DUOTONES[(hash >> 4) % DUOTONES.length];
  if (duo) { ctx.fillStyle = duo; ctx.fillRect(0, 0, w, h); }
  return c;
}

const urlCache = new Map<string, string>();

export function brightTileDataUrl(seed: string, w = 160, h = 160): string {
  const key = `${seed}|${w}x${h}`;
  const hit = urlCache.get(key);
  if (hit) return hit;
  const url = brightTileCanvas(seed, w, h).toDataURL('image/jpeg', 0.72);
  urlCache.set(key, url);
  return url;
}
