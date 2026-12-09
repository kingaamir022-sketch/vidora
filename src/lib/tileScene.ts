/**
 * Photo-style tile scenes (v1.0.26, user order 2026-12-09: tiles must
 * look the way they do in CapCut — "yah ajeeb si lagti hin").
 *
 * CapCut's Effects / Filters / Transitions tiles (reference #23/#25/
 * #27) show real photos — a portrait or a landscape — with the effect
 * applied. Vidora's tiles used its AI-library clip posters as the
 * sample photo, but those posters are abstract purple waves, so every
 * tile read as a flat gradient. The GLSL video-effect tiles were
 * worse: a test gradient with a big white circle.
 *
 * This module draws ORIGINAL procedural scenes on canvas — landscape,
 * portrait, city and beach compositions with sky, sun, mountains,
 * water, trees, buildings and a stylised person — seeded per tile so
 * a tile always shows the same scene. Panels render the scene through
 * the tile's own effect/filter/transition, exactly like CapCut.
 * Everything is code, so it stays text-pushable; no binary images.
 */

interface Palette {
  sky: [string, string, string];
  sun: string;
  far: string;
  near: string;
  ground: string;
  water: [string, string];
  accent: string;
  backdrop: [string, string];
  clothing: string;
  skin: string;
  hair: string;
}

const PALETTES: Palette[] = [
  { sky: ['#7DD3FC', '#BAE6FD', '#FEF3C7'], sun: '#FDE68A', far: '#64748B', near: '#166534', ground: '#14532D', water: ['#38BDF8', '#0369A1'], accent: '#F59E0B', backdrop: ['#FDE68A', '#FCA5A5'], clothing: '#FFFFFF', skin: '#F2C29B', hair: '#5B3427' },
  { sky: ['#312E81', '#7C3AED', '#F472B6'], sun: '#FDBA74', far: '#4338CA', near: '#1E1B4B', ground: '#171233', water: ['#6D28D9', '#1E1B4B'], accent: '#F472B6', backdrop: ['#FBCFE8', '#C4B5FD'], clothing: '#FDE68A', skin: '#E8B08A', hair: '#2B2118' },
  { sky: ['#0EA5E9', '#7DD3FC', '#E0F2FE'], sun: '#FEF9C3', far: '#3B82F6', near: '#15803D', ground: '#166534', water: ['#22D3EE', '#0284C7'], accent: '#FACC15', backdrop: ['#BAE6FD', '#7DD3FC'], clothing: '#FACC15', skin: '#C68642', hair: '#171717' },
  { sky: ['#F97316', '#FDBA74', '#FEF3C7'], sun: '#FFF7ED', far: '#9A3412', near: '#7C2D12', ground: '#431407', water: ['#FB923C', '#9A3412'], accent: '#DC2626', backdrop: ['#FED7AA', '#FCA5A5'], clothing: '#0F766E', skin: '#F2C29B', hair: '#78350F' },
  { sky: ['#064E3B', '#10B981', '#D1FAE5'], sun: '#FEF9C3', far: '#065F46', near: '#022C22', ground: '#011F18', water: ['#34D399', '#065F46'], accent: '#FDE68A', backdrop: ['#A7F3D0', '#6EE7B7'], clothing: '#FFFFFF', skin: '#8D5524', hair: '#111827' },
  { sky: ['#1E3A8A', '#38BDF8', '#FDE68A'], sun: '#FDE68A', far: '#1D4ED8', near: '#14532D', ground: '#052E16', water: ['#0EA5E9', '#1E3A8A'], accent: '#F97316', backdrop: ['#FDE68A', '#FDBA74'], clothing: '#DB2777', skin: '#FFDBAC', hair: '#92400E' },
  { sky: ['#881337', '#E11D48', '#FDBA74'], sun: '#FFE4E6', far: '#881337', near: '#4C0519', ground: '#2A020E', water: ['#E11D48', '#881337'], accent: '#FDE68A', backdrop: ['#FFE4E6', '#FDA4AF'], clothing: '#1E3A8A', skin: '#E8B08A', hair: '#3B0764' },
  { sky: ['#0F172A', '#1E3A8A', '#0EA5E9'], sun: '#F8FAFC', far: '#1E293B', near: '#020617', ground: '#020617', water: ['#155E75', '#082F49'], accent: '#FACC15', backdrop: ['#C7D2FE', '#818CF8'], clothing: '#F8FAFC', skin: '#C68642', hair: '#0F172A' },
];

function hashSeed(seed: string): number {
  let h = 5381;
  for (let i = 0; i < seed.length; i += 1) h = ((h * 33) ^ seed.charCodeAt(i)) >>> 0;
  return h;
}

function rng(seed: string): () => number {
  let a = hashSeed(seed) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;

function skyGradient(ctx: Ctx, w: number, h: number, p: Palette): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, p.sky[0]);
  g.addColorStop(0.55, p.sky[1]);
  g.addColorStop(1, p.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function sun(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.2);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function cloud(ctx: Ctx, x: number, y: number, s: number, alpha: number): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#FFFFFF';
  for (const [dx, dy, r] of [[0, 0, 1], [-0.9, 0.18, 0.7], [0.9, 0.15, 0.75], [0.2, -0.35, 0.65]] as const) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, r * s * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function ridge(ctx: Ctx, w: number, baseY: number, amp: number, color: string, rand: () => number, snow: boolean): void {
  const peaks: Array<[number, number]> = [];
  const steps = 6;
  for (let i = 0; i <= steps; i += 1) {
    const x = (w / steps) * i;
    const y = baseY - amp * (0.35 + rand() * 0.65) * (i % 2 === 0 ? 1 : 0.45);
    peaks.push([x, y]);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-4, baseY + 4);
  for (const [x, y] of peaks) ctx.lineTo(x, y);
  ctx.lineTo(w + 4, baseY + 4);
  ctx.closePath();
  ctx.fill();
  if (snow) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < peaks.length; i += 2) {
      const [x, y] = peaks[i];
      const s = amp * 0.16;
      ctx.beginPath();
      ctx.moveTo(x - s, y + s * 1.1);
      ctx.lineTo(x, y);
      ctx.lineTo(x + s, y + s * 1.1);
      ctx.lineTo(x + s * 0.35, y + s * 0.75);
      ctx.lineTo(x, y + s * 1.05);
      ctx.lineTo(x - s * 0.35, y + s * 0.75);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function pine(ctx: Ctx, x: number, y: number, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x - s * 0.05, y - s * 0.25, s * 0.1, s * 0.25);
  for (let i = 0; i < 3; i += 1) {
    const wdt = s * (0.62 - i * 0.16);
    const top = y - s * (0.35 + i * 0.3);
    ctx.beginPath();
    ctx.moveTo(x - wdt / 2, top + s * 0.38);
    ctx.lineTo(x, top);
    ctx.lineTo(x + wdt / 2, top + s * 0.38);
    ctx.closePath();
    ctx.fill();
  }
}

function birds(ctx: Ctx, w: number, h: number, rand: () => number): void {
  ctx.strokeStyle = 'rgba(15,23,42,0.65)';
  ctx.lineWidth = Math.max(1.2, w * 0.006);
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    const x = w * (0.15 + rand() * 0.7);
    const y = h * (0.1 + rand() * 0.2);
    const s = w * (0.02 + rand() * 0.015);
    ctx.beginPath();
    ctx.arc(x - s, y, s, Math.PI * 1.15, Math.PI * 1.85);
    ctx.arc(x + s, y, s, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
}

function landscape(ctx: Ctx, w: number, h: number, p: Palette, rand: () => number): void {
  skyGradient(ctx, w, h, p);
  const sunX = w * (0.25 + rand() * 0.5);
  sun(ctx, sunX, h * 0.3, w * 0.07, p.sun);
  cloud(ctx, w * 0.24, h * 0.16, w * 0.09, 0.75);
  cloud(ctx, w * 0.78, h * 0.12, w * 0.07, 0.6);
  birds(ctx, w, h, rand);
  ridge(ctx, w, h * 0.66, h * 0.34, p.far, rand, true);
  ridge(ctx, w, h * 0.78, h * 0.2, p.near, rand, false);
  // Lake with sun glints.
  const lakeY = h * 0.78;
  const g = ctx.createLinearGradient(0, lakeY, 0, h);
  g.addColorStop(0, p.water[0]);
  g.addColorStop(1, p.water[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, lakeY, w, h - lakeY);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = p.sun;
  for (let i = 0; i < 14; i += 1) {
    const y = lakeY + (h - lakeY) * (0.08 + rand() * 0.85);
    const len = w * (0.03 + rand() * 0.1) * (1 - (y - lakeY) / (h - lakeY) * 0.4);
    ctx.fillRect(sunX - len / 2 + (rand() - 0.5) * w * 0.08, y, len, Math.max(1.4, h * 0.006));
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 7; i += 1) {
    pine(ctx, w * (0.04 + rand() * 0.92), lakeY + h * 0.015, h * (0.1 + rand() * 0.1), p.ground);
  }
}

function portrait(ctx: Ctx, w: number, h: number, p: Palette, rand: () => number): void {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, p.backdrop[0]);
  g.addColorStop(1, p.backdrop[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Soft bokeh + arch backdrop, like a studio portrait.
  for (let i = 0; i < 9; i += 1) {
    ctx.globalAlpha = 0.16 + rand() * 0.2;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(rand() * w, rand() * h * 0.8, w * (0.03 + rand() * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(w * 0.18, h);
  ctx.lineTo(w * 0.18, h * 0.34);
  ctx.arc(w * 0.5, h * 0.34, w * 0.32, Math.PI, 0);
  ctx.lineTo(w * 0.82, h);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  const cx = w * 0.5;
  const faceY = h * 0.42;
  const faceRx = w * 0.155;
  const faceRy = h * 0.19;
  // Hair behind shoulders.
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.ellipse(cx, faceY + h * 0.1, faceRx * 1.55, faceRy * 1.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - faceRx * 1.55, faceY + h * 0.08, faceRx * 3.1, h * 0.34);
  // Shoulders / clothing.
  ctx.fillStyle = p.clothing;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.34, h);
  ctx.quadraticCurveTo(cx - w * 0.33, h * 0.74, cx - w * 0.13, h * 0.7);
  ctx.lineTo(cx + w * 0.13, h * 0.7);
  ctx.quadraticCurveTo(cx + w * 0.33, h * 0.74, cx + w * 0.34, h);
  ctx.closePath();
  ctx.fill();
  // Neck + face.
  ctx.fillStyle = p.skin;
  ctx.fillRect(cx - faceRx * 0.34, faceY + faceRy * 0.62, faceRx * 0.68, h * 0.13);
  ctx.beginPath();
  ctx.ellipse(cx, faceY, faceRx, faceRy, 0, 0, Math.PI * 2);
  ctx.fill();
  // Hair sweep over the top.
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.ellipse(cx, faceY - faceRy * 0.52, faceRx * 1.12, faceRy * 0.72, 0, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(cx + faceRx * 0.4, faceY - faceRy * 0.95, cx - faceRx * 0.2, faceY - faceRy * 0.62);
  ctx.quadraticCurveTo(cx - faceRx * 0.85, faceY - faceRy * 0.4, cx - faceRx * 1.12, faceY - faceRy * 0.52);
  ctx.closePath();
  ctx.fill();
  // Features: brows, eyes, nose, lips, blush.
  ctx.strokeStyle = 'rgba(40,24,16,0.85)';
  ctx.lineWidth = Math.max(1.4, w * 0.008);
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + s * faceRx * 0.42, faceY - faceRy * 0.18, faceRx * 0.24, Math.PI * 1.15, Math.PI * 1.8);
    ctx.stroke();
    ctx.fillStyle = '#2B2118';
    ctx.beginPath();
    ctx.ellipse(cx + s * faceRx * 0.42, faceY + faceRy * 0.02, faceRx * 0.1, faceRy * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.ellipse(cx + s * faceRx * 0.62, faceY + faceRy * 0.34, faceRx * 0.26, faceRy * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = 'rgba(120,72,40,0.7)';
  ctx.beginPath();
  ctx.moveTo(cx, faceY + faceRy * 0.08);
  ctx.quadraticCurveTo(cx + faceRx * 0.1, faceY + faceRy * 0.3, cx, faceY + faceRy * 0.36);
  ctx.stroke();
  ctx.fillStyle = '#E11D48';
  ctx.beginPath();
  ctx.ellipse(cx, faceY + faceRy * 0.58, faceRx * 0.3, faceRy * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Earrings.
  ctx.fillStyle = p.accent;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + s * faceRx * 1.02, faceY + faceRy * 0.34, w * 0.012, 0, Math.PI * 2);
    ctx.fill();
  }
}

function city(ctx: Ctx, w: number, h: number, p: Palette, rand: () => number): void {
  skyGradient(ctx, w, h, p);
  sun(ctx, w * 0.78, h * 0.2, w * 0.055, p.sun);
  cloud(ctx, w * 0.3, h * 0.14, w * 0.07, 0.5);
  const layer = (baseY: number, color: string, minH: number, maxH: number, windows: boolean) => {
    let x = -w * 0.02;
    while (x < w) {
      const bw = w * (0.09 + rand() * 0.1);
      const bh = h * (minH + rand() * (maxH - minH));
      ctx.fillStyle = color;
      ctx.fillRect(x, baseY - bh, bw, bh);
      if (rand() > 0.6) ctx.fillRect(x + bw * 0.42, baseY - bh - h * 0.05, bw * 0.08, h * 0.05);
      if (windows) {
        for (let wy = baseY - bh + h * 0.04; wy < baseY - h * 0.04; wy += h * 0.055) {
          for (let wx = x + bw * 0.14; wx < x + bw * 0.82; wx += bw * 0.24) {
            if (rand() > 0.45) {
              ctx.globalAlpha = 0.55 + rand() * 0.45;
              ctx.fillStyle = rand() > 0.25 ? '#FDE68A' : '#BAE6FD';
              ctx.fillRect(wx, wy, bw * 0.12, h * 0.028);
            }
          }
        }
        ctx.globalAlpha = 1;
      }
      x += bw + w * 0.012;
    }
  };
  layer(h * 0.86, p.far, 0.3, 0.58, false);
  layer(h, p.ground, 0.22, 0.48, true);
  // Street glow.
  const g = ctx.createLinearGradient(0, h * 0.9, 0, h);
  g.addColorStop(0, 'rgba(253,224,71,0)');
  g.addColorStop(1, 'rgba(253,224,71,0.35)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.9, w, h * 0.1);
}

function beach(ctx: Ctx, w: number, h: number, p: Palette, rand: () => number): void {
  skyGradient(ctx, w, h, p);
  const sunX = w * (0.3 + rand() * 0.4);
  sun(ctx, sunX, h * 0.34, w * 0.075, p.sun);
  cloud(ctx, w * 0.2, h * 0.15, w * 0.08, 0.8);
  cloud(ctx, w * 0.82, h * 0.2, w * 0.06, 0.65);
  birds(ctx, w, h, rand);
  const seaY = h * 0.52;
  const g = ctx.createLinearGradient(0, seaY, 0, h * 0.86);
  g.addColorStop(0, p.water[0]);
  g.addColorStop(1, p.water[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, seaY, w, h * 0.34);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 22; i += 1) {
    const y = seaY + rand() * h * 0.3;
    ctx.fillRect(rand() * w, y, w * (0.02 + rand() * 0.06), Math.max(1.2, h * 0.005));
  }
  ctx.globalAlpha = 1;
  // Sand.
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.86);
  ctx.quadraticCurveTo(w * 0.5, h * 0.78, w, h * 0.88);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(2, h * 0.012);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.86);
  ctx.quadraticCurveTo(w * 0.5, h * 0.78, w, h * 0.88);
  ctx.stroke();
  // Palm silhouettes.
  for (const px of [w * 0.1, w * 0.9]) {
    const topY = h * 0.52;
    ctx.strokeStyle = p.ground;
    ctx.lineWidth = w * 0.02;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, h * 0.92);
    ctx.quadraticCurveTo(px + (px < w / 2 ? w * 0.05 : -w * 0.05), h * 0.7, px + (px < w / 2 ? w * 0.09 : -w * 0.09), topY);
    ctx.stroke();
    const tx = px + (px < w / 2 ? w * 0.09 : -w * 0.09);
    ctx.lineWidth = w * 0.012;
    for (let i = 0; i < 6; i += 1) {
      const ang = Math.PI * (0.05 + i * 0.18);
      ctx.beginPath();
      ctx.moveTo(tx, topY);
      ctx.quadraticCurveTo(tx + Math.cos(ang) * w * 0.11, topY - Math.sin(ang) * h * 0.1, tx + Math.cos(ang) * w * 0.17, topY - Math.sin(ang) * h * 0.05 + h * 0.05);
      ctx.stroke();
    }
  }
}

const SCENES = [landscape, portrait, city, beach] as const;

/** Draw the seeded scene into a fresh canvas. */
export function tileSceneCanvas(seed: string, w = 260, h = 260): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const hash = hashSeed(seed);
  const palette = PALETTES[hash % PALETTES.length];
  const scene = SCENES[Math.floor(hash / PALETTES.length) % SCENES.length];
  scene(ctx, w, h, palette, rng(seed));
  // Gentle vignette for a photographic finish.
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  return c;
}

const dataUrlCache = new Map<string, string>();

/** The seeded scene as a cached PNG data URL (audio covers, etc.). */
export function tileSceneDataUrl(seed: string, w = 128, h = 128): string {
  const key = `${seed}|${w}x${h}`;
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const url = tileSceneCanvas(seed, w, h).toDataURL('image/png');
  dataUrlCache.set(key, url);
  return url;
}
