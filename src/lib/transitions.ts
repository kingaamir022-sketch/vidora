import type { Clip, TransitionType, VidoraProject } from '../schema/project';
import transitionsJson from '../data/transitions.json';
import { loadTransitionsCatalog } from './catalog';

/** Transitions (Phase 2, SPEC E). Pure progress math + canvas drawing.
 *
 * The catalog lives in src/data/transitions.json (Phase 3). Each entry
 * carries a `pattern` — the draw case it uses (`fade` covers both
 * fade and dissolve; dip-black / dip-white keep separate patterns
 * because the fill colour differs). `drawTransition` resolves the
 * pattern from the id, so callers keep passing the transition id.
 * `rows` is the CapCut row assignment; `pro` is the ◆ Pro badge
 * (all false today — v15 frames show diamonds but at 640w they
 * cannot be attributed to named tiles, so the exact set stays
 * ASSUMED for Phase 9; see docs/behavior/P3-PRO.md). */

export type TransitionCategory =
  | 'Fade' | 'Slide' | 'Wipe' | 'Shape' | 'Pixel' | 'Camera'
  | 'Basic' | 'Overlay' | 'Light' | 'Split' | 'Distortion' | 'Glitch' | 'Blur'
  | 'Social Media' | 'MG' | 'Mask' | 'Trending';

export const TRANSITION_CATEGORIES: TransitionCategory[] = [
  'Fade', 'Slide', 'Wipe', 'Shape', 'Pixel', 'Camera',
  'Basic', 'Overlay', 'Light', 'Split', 'Distortion', 'Glitch', 'Blur',
  'Social Media', 'MG', 'Mask', 'Trending',
];

export interface TransitionDef {
  category: TransitionCategory;
  description: string;
  id: TransitionType;
  name: string;
  /** Draw case used by drawTransition (see the header note). */
  pattern: string;
  /** CapCut ◆ Pro badge on the tile (false for every row today). */
  pro: boolean;
  /** CapCut row assignment. */
  rows: string[];
}

export const TRANSITION_TYPES: TransitionDef[] = loadTransitionsCatalog(transitionsJson).map((t) => ({
  category: t.category as TransitionCategory,
  description: t.description,
  id: t.id as TransitionType,
  name: t.name,
  pattern: t.pattern,
  pro: t.pro,
  rows: t.rows,
}));

export function transitionDef(id: string): TransitionDef | undefined {
  return TRANSITION_TYPES.find((t) => t.id === id);
}

export function searchTransitions(query: string): TransitionDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return TRANSITION_TYPES;
  return TRANSITION_TYPES.filter((t) => t.id.includes(q) || t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q));
}

/**
 * v1.0.14 (BUG-CF-113): a transition can only be applied at the START
 * of a clip that directly follows another clip on the SAME track — a
 * transition sits BETWEEN two consecutive clips. The first clip on a
 * track, a clip after a gap, and an unknown clip all return false.
 * Pure (takes the project) so the panel click path and the timeline /
 * preview drag paths can share the one check.
 */
export function canApplyTransitionAt(project: VidoraProject, clipId: string): boolean {
  for (const track of project.tracks) {
    const sorted = [...track.clips].sort((a, b) => a.start - b.start);
    const idx = sorted.findIndex((c: Clip) => c.id === clipId);
    if (idx === -1) continue;
    if (idx === 0) return false;
    const prev = sorted[idx - 1];
    const clip = sorted[idx];
    return Math.abs(prev.start + prev.duration - clip.start) < 1e-6;
  }
  return false;
}

/** Deterministic pseudo-random from an integer seed (0..1). */
function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Transition progress 0..1 for a clip-local time inside its transition-in. */
export function transitionProgress(localTime: number, duration: number): number {
  if (duration <= 0) return 1;
  return Math.min(1, Math.max(0, localTime / duration));
}

/** Draw a transition frame. `from` is the previous clip's frame canvas (may be null),
 * `to` is the incoming clip's frame canvas. Both are the full preview size.
 * `type` is the transition id; the draw case comes from its `pattern`. */
export function drawTransition(
  ctx: CanvasRenderingContext2D,
  from: HTMLCanvasElement | null,
  to: HTMLCanvasElement,
  type: TransitionType,
  progress: number,
  direction: string,
  width: number,
  height: number,
): void {
  const p = Math.min(1, Math.max(0, progress));
  const ease = p * p * (3 - 2 * p); // smoothstep
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  if (!from || p >= 1) {
    ctx.drawImage(to, 0, 0, width, height);
    ctx.restore();
    return;
  }
  const pattern = transitionDef(type)?.pattern ?? type;
  switch (pattern) {
    case 'fade':
    case 'dissolve': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.globalAlpha = ease;
      ctx.drawImage(to, 0, 0, width, height);
      break;
    }
    case 'slide': {
      const dx = direction === 'left' ? -1 : direction === 'up' || direction === 'down' ? 0 : 1;
      const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
      ctx.drawImage(from, 0, 0, width, height);
      ctx.drawImage(to, dx * width * (1 - ease), dy * height * (1 - ease), width, height);
      break;
    }
    case 'push': {
      const dx = direction === 'left' ? -1 : direction === 'up' || direction === 'down' ? 0 : 1;
      const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
      ctx.drawImage(from, -dx * width * ease, -dy * height * ease, width, height);
      ctx.drawImage(to, dx * width * (1 - ease), dy * height * (1 - ease), width, height);
      break;
    }
    case 'zoom': {
      ctx.drawImage(from, 0, 0, width, height);
      const s = 0.6 + 0.4 * ease;
      const dw = width * s;
      const dh = height * s;
      ctx.globalAlpha = ease;
      ctx.drawImage(to, (width - dw) / 2, (height - dh) / 2, dw, dh);
      break;
    }
    case 'wipe': {
      ctx.drawImage(from, 0, 0, width, height);
      const horizontal = direction === 'left' || direction === 'right';
      ctx.save();
      ctx.beginPath();
      if (horizontal) ctx.rect(0, 0, width * ease, height);
      else ctx.rect(0, 0, width, height * ease);
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      break;
    }
    case 'blur': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.filter = `blur(${(1 - ease) * 12}px)`;
      ctx.globalAlpha = ease;
      ctx.drawImage(to, 0, 0, width, height);
      ctx.filter = 'none';
      break;
    }
    case 'spin': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.translate(width / 2, height / 2);
      ctx.rotate((1 - ease) * Math.PI);
      ctx.scale(0.5 + 0.5 * ease, 0.5 + 0.5 * ease);
      ctx.globalAlpha = ease;
      ctx.drawImage(to, -width / 2, -height / 2, width, height);
      break;
    }
    case 'dip-black':
    case 'dip-white': {
      ctx.drawImage(from, 0, 0, width, height);
      const a = Math.sin(ease * Math.PI);
      ctx.globalAlpha = a;
      ctx.fillStyle = pattern === 'dip-black' ? '#000000' : '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = ease > 0.5 ? (ease - 0.5) * 2 : 0;
      ctx.drawImage(to, 0, 0, width, height);
      break;
    }
    case 'flash': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.globalAlpha = ease;
      ctx.drawImage(to, 0, 0, width, height);
      ctx.globalAlpha = (1 - Math.abs(2 * ease - 1)) * 0.9;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'slide-blur': {
      const dx = direction === 'left' ? -1 : direction === 'up' || direction === 'down' ? 0 : 1;
      const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
      ctx.drawImage(from, 0, 0, width, height);
      ctx.filter = `blur(${((1 - ease) * 8).toFixed(1)}px)`;
      ctx.drawImage(to, dx * width * (1 - ease), dy * height * (1 - ease), width, height);
      ctx.filter = 'none';
      break;
    }
    case 'cube': {
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(Math.max(0.05, 1 - ease), 1);
      ctx.drawImage(from, -width / 2, -height / 2, width, height);
      ctx.restore();
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(Math.max(0.05, ease), 1);
      ctx.globalAlpha = ease;
      ctx.drawImage(to, -width / 2, -height / 2, width, height);
      ctx.restore();
      break;
    }
    case 'flip': {
      ctx.save();
      ctx.translate(width / 2, height / 2);
      if (ease < 0.5) {
        ctx.scale(Math.max(0.05, Math.cos(ease * Math.PI)), 1);
        ctx.drawImage(from, -width / 2, -height / 2, width, height);
      } else {
        ctx.scale(Math.max(0.05, Math.sin((ease - 0.5) * Math.PI)), 1);
        ctx.drawImage(to, -width / 2, -height / 2, width, height);
      }
      ctx.restore();
      break;
    }
    case 'split': {
      ctx.drawImage(to, 0, 0, width, height);
      const half = height / 2;
      ctx.drawImage(from, 0, 0, width, half, 0, -ease * half, width, half);
      ctx.drawImage(from, 0, half, width, half, 0, half + ease * half, width, half);
      break;
    }
    case 'diagonal': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(width * ease + height * 0.5, 0);
      ctx.lineTo(width * ease - height * 0.5, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      break;
    }
    case 'venetian': {
      const strips = 8;
      const sh = height / strips;
      for (let i = 0; i < strips; i += 1) {
        const local = Math.min(1, Math.max(0, ease * strips - i));
        if (local <= 0) continue;
        const y = i * sh + (sh * (1 - local)) / 2;
        ctx.drawImage(to, 0, i * sh, width, sh, 0, y, width, sh * local);
      }
      break;
    }
    case 'bars': {
      const barsN = 6;
      const bw = width / barsN;
      for (let i = 0; i < barsN; i += 1) {
        const local = Math.min(1, Math.max(0, ease * barsN - i));
        if (local <= 0) continue;
        ctx.drawImage(to, i * bw, 0, bw, height, i * bw, 0, bw * local, height);
      }
      break;
    }
    case 'shutter': {
      const strips = 8;
      const sh = height / strips;
      for (let i = 0; i < strips; i += 1) {
        const local = Math.min(1, Math.max(0, ease * 2 - Math.abs(i - 3.5) / 4));
        if (local <= 0) continue;
        const y = i * sh + (sh * (1 - local)) / 2;
        ctx.drawImage(to, 0, i * sh, width, sh, 0, y, width, sh * local);
      }
      break;
    }
    case 'circle': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, ease * Math.max(width, height) * 0.75, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      break;
    }
    case 'diamond': {
      const r = ease * Math.max(width, height) * 0.75;
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(width / 2, height / 2 - r);
      ctx.lineTo(width / 2 + r, height / 2);
      ctx.lineTo(width / 2, height / 2 + r);
      ctx.lineTo(width / 2 - r, height / 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      break;
    }
    case 'clock': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(width / 2, height / 2);
      ctx.arc(width / 2, height / 2, Math.max(width, height), -Math.PI / 2, -Math.PI / 2 + ease * Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      break;
    }
    case 'iris': {
      const rw = width * (0.1 + 0.9 * ease);
      const rh = height * (0.1 + 0.9 * ease);
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect((width - rw) / 2, (height - rh) / 2, rw, rh, Math.min(rw, rh) * 0.2);
      else ctx.rect((width - rw) / 2, (height - rh) / 2, rw, rh);
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      break;
    }
    case 'heart': {
      const path = new Path2D('M60 100 C20 72 14 40 34 26 C46 18 58 26 60 36 C62 26 74 18 86 26 C106 40 100 72 60 100 Z');
      const s = (ease * Math.max(width, height) * 1.4) / 120;
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2 - 60 * s, height / 2 - 60 * s);
      ctx.scale(s, s);
      ctx.clip(path);
      ctx.drawImage(to, -((width / 2 - 60 * s) / s), -((height / 2 - 60 * s) / s), width / s, height / s);
      ctx.restore();
      break;
    }
    case 'star': {
      const path = new Path2D('M60 14 L74 46 L108 48 L82 70 L90 104 L60 86 L30 104 L38 70 L12 48 L46 46 Z');
      const s = (ease * Math.max(width, height) * 1.4) / 120;
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2 - 60 * s, height / 2 - 60 * s);
      ctx.scale(s, s);
      ctx.clip(path);
      ctx.drawImage(to, -((width / 2 - 60 * s) / s), -((height / 2 - 60 * s) / s), width / s, height / s);
      ctx.restore();
      break;
    }
    case 'checker': {
      const cols = 8;
      const rows = 6;
      const cw = width / cols;
      const ch = height / rows;
      for (let j = 0; j < rows; j += 1) {
        for (let i = 0; i < cols; i += 1) {
          if (ease * 1.2 > hash01(i * 31 + j * 7)) {
            ctx.drawImage(to, i * cw, j * ch, cw, ch, i * cw, j * ch, cw, ch);
          }
        }
      }
      break;
    }
    case 'pixel-dissolve': {
      const cols = 16;
      const rows = 9;
      const cw = width / cols;
      const ch = height / rows;
      for (let j = 0; j < rows; j += 1) {
        for (let i = 0; i < cols; i += 1) {
          if (hash01(i * 17 + j * 13) < ease) {
            ctx.drawImage(to, i * cw, j * ch, cw, ch, i * cw, j * ch, cw, ch);
          }
        }
      }
      break;
    }
    case 'blinds': {
      const strips = 8;
      const sh = height / strips;
      for (let i = 0; i < strips; i += 1) {
        const local = Math.min(1, Math.max(0, ease * strips - i));
        if (local <= 0) continue;
        ctx.drawImage(to, 0, i * sh, width, sh, 0, i * sh, width, sh * local);
      }
      break;
    }
    case 'zoom-rotate': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate((1 - ease) * (Math.PI / 2));
      const s = 0.5 + 0.5 * ease;
      ctx.globalAlpha = ease;
      ctx.drawImage(to, (-width * s) / 2, (-height * s) / 2, width * s, height * s);
      ctx.restore();
      break;
    }
    case 'ripple': {
      const step = 8;
      for (let y = 0; y < height; y += step) {
        const off = Math.sin(y * 0.1 + ease * 6) * 12 * (1 - ease);
        ctx.drawImage(to, 0, y, width, step, off, y, width, step);
      }
      break;
    }
    case 'wave': {
      const step = 8;
      for (let x = 0; x < width; x += step) {
        const off = Math.sin(x * 0.1 + ease * 6) * 12 * (1 - ease);
        ctx.drawImage(to, x, 0, step, height, x, off, step, height);
      }
      break;
    }
    case 'glitch-cut': {
      if (ease < 0.5) {
        const step = 12;
        for (let y = 0, i = 0; y < height; y += step, i += 1) {
          const shift = (hash01(i * 7 + Math.floor(ease * 20)) - 0.5) * 40 * (1 - ease * 2);
          ctx.drawImage(from, 0, y, width, step, shift, y, width, step);
        }
      } else {
        ctx.drawImage(to, 0, 0, width, height);
      }
      break;
    }
    case 'whip-pan': {
      const dx = direction === 'left' ? -1 : direction === 'up' || direction === 'down' ? 0 : 1;
      const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
      ctx.drawImage(from, 0, 0, width, height);
      // Motion-blur trail: fading copies of `to` behind the leading edge.
      for (let i = 4; i >= 1; i -= 1) {
        const t = ease - i * 0.06;
        if (t <= 0) continue;
        ctx.globalAlpha = 0.25;
        ctx.drawImage(to, dx * width * (1 - t), dy * height * (1 - t), width, height);
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(to, dx * width * (1 - ease), dy * height * (1 - ease), width, height);
      break;
    }
    case 'page-turn': {
      ctx.drawImage(from, 0, 0, width, height);
      // The incoming page sweeps in from the right edge; a dark fold line marks the turn.
      const reveal = width * ease;
      ctx.save();
      ctx.beginPath();
      ctx.rect(width - reveal, 0, reveal, height);
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      ctx.globalAlpha = 0.35 * Math.sin(ease * Math.PI);
      ctx.fillStyle = '#000000';
      ctx.fillRect(width - reveal - 3, 0, 3, height);
      break;
    }
    case 'fold': {
      // The old frame folds away toward the left edge while the new one sits beneath it.
      ctx.drawImage(to, 0, 0, width, height);
      ctx.save();
      ctx.scale(Math.max(0.05, 1 - ease), 1);
      ctx.drawImage(from, 0, 0, width, height);
      ctx.restore();
      ctx.globalAlpha = 0.3 * Math.sin(ease * Math.PI);
      ctx.fillStyle = '#000000';
      ctx.fillRect(width * (1 - ease) - 2, 0, 4, height);
      break;
    }
    case 'zoom-out': {
      // Mirror of zoom: the incoming clip scales down from full frame.
      ctx.drawImage(from, 0, 0, width, height);
      const s = 1.6 - 0.6 * ease;
      const dw = width * s;
      const dh = height * s;
      ctx.globalAlpha = ease;
      ctx.drawImage(to, (width - dw) / 2, (height - dh) / 2, dw, dh);
      break;
    }
    case 'blend': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = ease;
      ctx.drawImage(to, 0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = ease * 0.5;
      ctx.drawImage(to, 0, 0, width, height);
      break;
    }
    case 'oil-ripple': {
      ctx.drawImage(from, 0, 0, width, height);
      const step = 10;
      for (let y = 0; y < height; y += step) {
        const off = Math.sin(y * 0.08 + ease * 8) * 16 * (1 - ease * 0.5);
        ctx.globalAlpha = 0.35 + 0.65 * ease;
        ctx.drawImage(to, 0, y, width, step, off, y, width, step);
      }
      // Rainbow sheen bands drifting with the ripple.
      const hues = ['#ff5f6d', '#ffc371', '#7ee8a2', '#6db3f2', '#c58bff'];
      for (let i = 0; i < hues.length; i += 1) {
        ctx.globalAlpha = 0.12 * (1 - ease);
        ctx.fillStyle = hues[i];
        ctx.fillRect(0, ((i * height) / hues.length + ease * height * 0.4) % height, width, height / hues.length / 2);
      }
      break;
    }
    case 'firework': {
      // Confetti Rush (CapCut Web check 2026-12-05): the frame shatters
      // into angular triangular shards like a broken mirror. The shards
      // flip from the outgoing clip to the incoming clip, bursting
      // outward from the center — so at mid-transition both clips stay
      // visible, fragmented and overlapping across the whole frame —
      // with golden light flares and bright confetti pieces. (A plain
      // radial reveal was tried first: it covers the frame too fast and
      // reads as pure `to` by mid-transition, not a shatter.)
      ctx.drawImage(from, 0, 0, width, height);
      const cx = width / 2, cy = height / 2;
      const R = Math.max(width, height);
      const cols = 8, rows = 5;
      const cw = width / cols, ch = height / rows;
      for (let gy = 0; gy < rows; gy += 1) {
        for (let gx = 0; gx < cols; gx += 1) {
          for (let half = 0; half < 2; half += 1) {
            const idx = (gy * cols + gx) * 2 + half;
            const x = gx * cw, y = gy * ch;
            const ccx = x + cw / 2, ccy = y + ch / 2;
            const r = Math.hypot(ccx - cx, ccy - cy) / Math.hypot(cx, cy);
            // Centre shards flip first, edges last; the hash scatters
            // the order so the shatter is fragmented everywhere.
            const threshold = 0.1 + 0.55 * hash01(idx * 17 + 3) + 0.3 * r;
            if (ease <= threshold) continue;
            // Shards burst outward then settle as the transition ends
            // (clean `to` at ease = 1: no offset, full coverage).
            const burst = Math.sin(Math.min(ease, 1) * Math.PI) * 26;
            const ang = Math.atan2(ccy - cy, ccx - cx);
            const mag = burst * (0.5 + hash01(idx * 7 + 1) * 0.5);
            const dx = Math.cos(ang) * mag;
            const dy = Math.sin(ang) * mag;
            const rot = Math.sin(ease * Math.PI) * 0.12 * (hash01(idx * 11 + 5) - 0.5);
            ctx.save();
            ctx.translate(ccx + dx, ccy + dy);
            ctx.rotate(rot);
            ctx.translate(-ccx, -ccy);
            ctx.beginPath();
            if (half === 0) {
              ctx.moveTo(x, y); ctx.lineTo(x + cw, y); ctx.lineTo(x, y + ch);
            } else {
              ctx.moveTo(x + cw, y + ch); ctx.lineTo(x + cw, y); ctx.lineTo(x, y + ch);
            }
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(to, 0, 0, width, height);
            ctx.restore();
          }
        }
      }
      // Golden light flares, brightest at the midpoint.
      const flare = 1 - Math.abs(2 * ease - 1);
      for (let i = 0; i < 5; i += 1) {
        const a = hash01(i * 29 + 3) * Math.PI * 2;
        const len = R * (0.3 + 0.4 * hash01(i * 17 + 1));
        ctx.save();
        ctx.globalAlpha = 0.5 * flare;
        ctx.strokeStyle = i % 2 === 0 ? '#ffd166' : '#ffea8a';
        ctx.lineWidth = 3 + hash01(i * 7) * 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
        ctx.stroke();
        ctx.restore();
      }
      // Small bright confetti pieces scattering outward.
      for (let i = 0; i < 24; i += 1) {
        const a = hash01(i * 41 + 11) * Math.PI * 2;
        const r = ease * R * (0.2 + hash01(i * 23 + 7) * 0.75);
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        const s = 3 + hash01(i * 3) * 4;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - ease * 1.1);
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffd166' : '#ffe9a8';
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.restore();
      }
      break;
    }
    case 'prism-flash': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.globalAlpha = ease;
      ctx.drawImage(to, 0, 0, width, height);
      // Prism bands sweep diagonally across the cut, brightest at the midpoint.
      const bands = ['#ff5f6d', '#ffc371', '#7ee8a2', '#6db3f2', '#c58bff'];
      const sweep = (ease - 0.5) * 2 * (width + height);
      const glow = 1 - Math.abs(2 * ease - 1);
      for (let i = 0; i < bands.length; i += 1) {
        ctx.globalAlpha = 0.35 * glow;
        ctx.fillStyle = bands[i];
        const x0 = sweep + i * 24 - height * 0.5;
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        ctx.lineTo(x0 + 24, 0);
        ctx.lineTo(x0 + 24 - height * 0.5, height);
        ctx.lineTo(x0 - height * 0.5, height);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'stroke-wipe': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width * ease, height);
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      // Glowing brush edge trailing the wipe.
      ctx.globalAlpha = 0.9 * (1 - Math.abs(2 * ease - 1));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(width * ease - 4, 0, 8, height);
      ctx.globalAlpha = 0.4 * (1 - Math.abs(2 * ease - 1));
      ctx.fillStyle = '#7ee8fa';
      ctx.fillRect(width * ease - 10, 0, 20, height);
      break;
    }
    case 'glowburst': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, ease * Math.max(width, height) * 0.75, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      // White-hot core that flares at the midpoint and fades.
      const glow = 1 - Math.abs(2 * ease - 1);
      ctx.globalAlpha = 0.85 * glow;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, Math.max(width, height) * 0.28 * glow + 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'neon-ring': {
      ctx.drawImage(from, 0, 0, width, height);
      const r = ease * Math.max(width, height) * 0.7;
      ctx.save();
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#00f0ff';
      ctx.globalAlpha = 1 - ease * 0.4;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, Math.max(2, r), 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'light-leak': {
      ctx.drawImage(from, 0, 0, width, height);
      ctx.globalAlpha = ease;
      ctx.drawImage(to, 0, 0, width, height);
      // Warm leak washing in from the top-left corner, strongest mid-cut.
      const leak = Math.sin(ease * Math.PI);
      ctx.globalAlpha = 0.45 * leak;
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(width * (0.3 + ease * 0.7), 0);
      ctx.lineTo(0, height * (0.3 + ease * 0.7));
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.25 * leak;
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(0, 0, width * ease, height * 0.25);
      break;
    }
    case 'slice': {
      // The old frame slices apart in horizontal strips, revealing the new clip beneath.
      ctx.drawImage(to, 0, 0, width, height);
      const strips = 6;
      const sh = height / strips;
      for (let i = 0; i < strips; i += 1) {
        const dir = i % 2 === 0 ? -1 : 1;
        const off = dir * width * ease;
        ctx.drawImage(from, 0, i * sh, width, sh, off, i * sh, width, sh);
      }
      break;
    }
    case 'split-screen': {
      // Left/right halves slide apart horizontally (distinct from `split`, which uses top/bottom).
      ctx.drawImage(to, 0, 0, width, height);
      const half = width / 2;
      ctx.drawImage(from, 0, 0, half, height, -ease * half, 0, half, height);
      ctx.drawImage(from, half, 0, half, height, half + ease * half, 0, half, height);
      break;
    }
    case 'warp': {
      ctx.drawImage(from, 0, 0, width, height);
      const step = 8;
      for (let x = 0; x < width; x += step) {
        const pinch = Math.sin((x / width) * Math.PI);
        const off = Math.sin(x * 0.06 + ease * 10) * 18 * pinch * (1 - ease);
        const w = step * (1 + 0.6 * (1 - ease) * pinch);
        ctx.globalAlpha = ease;
        ctx.drawImage(to, x, 0, step, height, x + off - (w - step) / 2, 0, w, height);
      }
      break;
    }
    case 'stretch': {
      // The old frame stretches away horizontally while the new one settles in.
      const s = 1 + (1 - ease) * 0.9;
      const dw = width * s;
      ctx.drawImage(from, (width - dw) / 2, 0, dw, height);
      ctx.globalAlpha = ease;
      ctx.drawImage(to, 0, 0, width, height);
      break;
    }
    case 'rgb-split': {
      ctx.drawImage(from, 0, 0, width, height);
      const shift = 14 * (1 - ease);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.6 * ease;
      ctx.drawImage(to, -shift, 0, width, height);
      ctx.drawImage(to, shift, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = ease;
      ctx.drawImage(to, 0, 0, width, height);
      break;
    }
    case 'tv-static': {
      // Deterministic static blocks over the old frame, clearing to the new clip.
      if (ease < 0.6) {
        ctx.drawImage(from, 0, 0, width, height);
        const cols = 12;
        const rowsN = 8;
        const cw = width / cols;
        const ch = height / rowsN;
        const frame = Math.floor(ease * 24);
        for (let j = 0; j < rowsN; j += 1) {
          for (let i = 0; i < cols; i += 1) {
            const n = hash01(i * 13 + j * 29 + frame * 7);
            if (n < 0.5) continue;
            ctx.globalAlpha = 0.7 * (1 - ease / 0.6);
            ctx.fillStyle = n > 0.75 ? '#ffffff' : '#111111';
            ctx.fillRect(i * cw, j * ch, cw, ch);
          }
        }
      } else {
        ctx.drawImage(to, 0, 0, width, height);
      }
      break;
    }
    case 'shake': {
      const amp = 26 * (1 - ease);
      const frame = Math.floor(ease * 30);
      const ox = (hash01(frame * 3 + 1) - 0.5) * 2 * amp;
      const oy = (hash01(frame * 5 + 2) - 0.5) * 2 * amp;
      ctx.drawImage(from, ox, oy, width, height);
      ctx.globalAlpha = ease;
      ctx.drawImage(to, -ox * 0.5, -oy * 0.5, width, height);
      break;
    }
    case 'radial-blur': {
      ctx.drawImage(from, 0, 0, width, height);
      // Zoom-blur: fading scaled copies of the incoming clip, converging as ease grows.
      const copies = 5;
      for (let i = copies; i >= 1; i -= 1) {
        const s = 1 + (i / copies) * 0.18 * (1 - ease);
        const dw = width * s;
        const dh = height * s;
        ctx.globalAlpha = ease / copies;
        ctx.drawImage(to, (width - dw) / 2, (height - dh) / 2, dw, dh);
      }
      ctx.globalAlpha = ease;
      ctx.drawImage(to, 0, 0, width, height);
      break;
    }
    case 'motion-blur': {
      const dx = direction === 'left' ? -1 : direction === 'up' || direction === 'down' ? 0 : 1;
      const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
      ctx.drawImage(from, 0, 0, width, height);
      const trail = 5;
      for (let i = trail; i >= 1; i -= 1) {
        const t = ease - i * 0.05;
        if (t <= 0) continue;
        ctx.globalAlpha = 0.2;
        ctx.drawImage(to, dx * width * (1 - t), dy * height * (1 - t), width, height);
      }
      ctx.globalAlpha = ease;
      ctx.drawImage(to, dx * width * (1 - ease), dy * height * (1 - ease), width, height);
      break;
    }
    case 'emoji-burst': {
      // Radial Confetti (CapCut Web check 2026-12-05): small square pixel
      // blocks in pink / magenta / gold / white / purple scatter and
      // radiate outward from the center; the center stays relatively
      // clear while the edges dissolve into the blocks, through which
      // the next clip emerges. (Tile renamed Pixel Burst — the pattern
      // draws squares, not emoji glyphs. Clearly different from the
      // Confetti Rush shard shatter above: pixel squares, not triangles.)
      ctx.drawImage(from, 0, 0, width, height);
      const cols = 28;
      const cell = width / cols;
      const rows = Math.ceil(height / cell);
      const cx = width / 2, cy = height / 2;
      const maxR = Math.hypot(cx, cy);
      const colors = ['#ff6b9d', '#ff2ea6', '#ffd166', '#ffffff', '#c58bff'];
      for (let gy = 0; gy < rows; gy += 1) {
        for (let gx = 0; gx < cols; gx += 1) {
          const x = gx * cell, y = gy * cell;
          const ccx = x + cell / 2, ccy = y + cell / 2;
          const r = Math.hypot(ccx - cx, ccy - cy) / maxR; // 0 centre → 1 corner
          const h = hash01(gx * 31 + gy * 57);
          // Edges dissolve first, centre last: the threshold rises
          // toward the centre, so the face stays clear longest.
          const threshold = 0.08 + 0.55 * h + 0.37 * (1 - r);
          if (ease <= threshold) continue;
          const age = ease - threshold;
          // Blocks scatter outward while the transition runs, then settle
          // into place as it completes (clean `to` at ease = 1).
          const scatter = cell * 2 * (1 - ease) * (0.5 + h * 0.5);
          const dx = ((ccx - cx) / maxR) * scatter;
          const dy = ((ccy - cy) / maxR) * scatter;
          ctx.drawImage(to, x, y, cell, cell, x + dx, y + dy, cell, cell);
          // Freshly dissolved cells flash as a solid confetti square at
          // the dissolve frontier; the flash fades out before the end.
          if (h < 0.3 && age < 0.35) {
            const fade = ease <= 0.85 ? 1 : (1 - ease) / 0.15;
            ctx.save();
            ctx.globalAlpha = Math.max(0, (1 - age / 0.35) * 0.9 * fade);
            ctx.fillStyle = colors[(gx * 7 + gy * 3) % colors.length];
            ctx.fillRect(x + dx, y + dy, cell, cell);
            ctx.restore();
          }
        }
      }
      break;
    }
    case 'slide-rotate': {
      const dx = direction === 'left' ? -1 : direction === 'up' || direction === 'down' ? 0 : 1;
      const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2 + dx * width * (1 - ease), height / 2 + dy * height * (1 - ease));
      ctx.rotate((1 - ease) * (Math.PI / 4) * (dx !== 0 ? dx : dy !== 0 ? dy : 1));
      ctx.globalAlpha = ease;
      ctx.drawImage(to, -width / 2, -height / 2, width, height);
      ctx.restore();
      break;
    }
    case 'slide-zoom': {
      const dx = direction === 'left' ? -1 : direction === 'up' || direction === 'down' ? 0 : 1;
      const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
      ctx.drawImage(from, 0, 0, width, height);
      const s = 0.6 + 0.4 * ease;
      const dw = width * s;
      const dh = height * s;
      ctx.globalAlpha = ease;
      ctx.drawImage(to, dx * width * (1 - ease) + (width - dw) / 2, dy * height * (1 - ease) + (height - dh) / 2, dw, dh);
      break;
    }
    case 'push-blur': {
      const dx = direction === 'left' ? -1 : direction === 'up' || direction === 'down' ? 0 : 1;
      const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
      ctx.filter = `blur(${((1 - ease) * 10).toFixed(1)}px)`;
      ctx.drawImage(from, -dx * width * ease, -dy * height * ease, width, height);
      ctx.drawImage(to, dx * width * (1 - ease), dy * height * (1 - ease), width, height);
      ctx.filter = 'none';
      break;
    }
    case 'mg-wipe': {
      ctx.drawImage(from, 0, 0, width, height);
      // A solid motion-graphics band sweeps across, the new clip following behind it.
      const band = width * 0.12;
      const x = width * ease - band;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, Math.max(0, x), height);
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#14b8a6';
      ctx.fillRect(Math.max(0, x), 0, band, height);
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#facc15';
      ctx.fillRect(Math.max(0, x) + band * 0.6, 0, band * 0.4, height);
      break;
    }
    case 'triangle': {
      const r = ease * Math.max(width, height);
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(width / 2, height / 2 - r);
      ctx.lineTo(width / 2 + r, height / 2 + r * 0.8);
      ctx.lineTo(width / 2 - r, height / 2 + r * 0.8);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      break;
    }
    case 'hexagon': {
      const r = ease * Math.max(width, height) * 0.75;
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const x = width / 2 + Math.cos(a) * r;
        const y = height / 2 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      break;
    }
    case 'cross-wipe': {
      // A plus-shaped mask grows from the centre to reveal the new clip.
      const arm = ease * Math.max(width, height);
      const thick = Math.max(8, height * 0.22 * ease + 4);
      ctx.drawImage(from, 0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(width / 2 - arm, height / 2 - thick / 2, arm * 2, thick);
      ctx.rect(width / 2 - thick / 2, height / 2 - arm, thick, arm * 2);
      ctx.clip();
      ctx.drawImage(to, 0, 0, width, height);
      ctx.restore();
      break;
    }
    default: {
      ctx.drawImage(to, 0, 0, width, height);
    }
  }
  ctx.restore();
}
