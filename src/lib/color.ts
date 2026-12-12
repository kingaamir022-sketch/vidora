import type { Adjustment, CurvePoint } from '../schema/project';

/** Colour & adjustment math (Phase 2, SPEC F). Pure functions over RGBA pixels. */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const clamp255 = (v: number) => Math.min(255, Math.max(0, Math.round(v)));

/** Piecewise-linear curve lookup (points sorted by x). */
export function evalCurve(points: CurvePoint[], x: number): number {
  const sorted = [...points].sort((a, b) => a.x - b.x);
  if (sorted.length === 0) return clamp01(x);
  if (x <= sorted[0].x) return clamp01(sorted[0].y);
  const last = sorted[sorted.length - 1];
  if (x >= last.x) return clamp01(last.y);
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (x >= a.x && x <= b.x) {
      const span = b.x - a.x || 1;
      return clamp01(a.y + ((b.y - a.y) * (x - a.x)) / span);
    }
  }
  return clamp01(x);
}

export function buildCurveLookup(points: CurvePoint[]): Uint8Array {
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) lut[i] = Math.round(evalCurve(points, i / 255) * 255);
  return lut;
}

/**
 * Drag a curve point to (x, y). The point is clamped between its
 * neighbours so the curve stays a function of x (endpoints stay inside
 * 0–1); the result is re-sorted by x. Pure — used by the curves editor
 * and unit-tested.
 */
export function moveCurvePoint(points: CurvePoint[], index: number, x: number, y: number): CurvePoint[] {
  if (index < 0 || index >= points.length) return [...points];
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const prev = sorted[index - 1];
  const next = sorted[index + 1];
  const minX = prev ? prev.x + 0.01 : 0;
  const maxX = next ? next.x - 0.01 : 1;
  const nx = Math.min(maxX, Math.max(minX, x));
  const ny = Math.min(1, Math.max(0, y));
  const moved = sorted.map((p, i) => (i === index ? { x: nx, y: ny } : { ...p }));
  return moved.sort((a, b) => a.x - b.x);
}

export type CurvePresetName = 'custom' | 'lighten' | 'darken' | 'fade' | 'contrast' | 'cool' | 'warm' | 'vintage';

/**
 * Curve presets (CapCut Curves tab: Custom, Lighten, Darken, Fade,
 * Contrast, Cool tone, Warm tone, Vintage). Each preset is a set of
 * points for one channel; the editor applies it to the active channel.
 */
export function curvePreset(name: CurvePresetName): CurvePoint[] {
  switch (name) {
    case 'lighten':
      return [{ x: 0, y: 0 }, { x: 0.5, y: 0.65 }, { x: 1, y: 1 }];
    case 'darken':
      return [{ x: 0, y: 0 }, { x: 0.5, y: 0.35 }, { x: 1, y: 1 }];
    case 'fade':
      return [{ x: 0, y: 0.08 }, { x: 1, y: 0.92 }];
    case 'contrast':
      return [{ x: 0, y: 0 }, { x: 0.25, y: 0.18 }, { x: 0.75, y: 0.82 }, { x: 1, y: 1 }];
    case 'cool':
      return [{ x: 0, y: 0 }, { x: 0.5, y: 0.6 }, { x: 1, y: 1 }];
    case 'warm':
      return [{ x: 0, y: 0.04 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.96 }];
    case 'vintage':
      return [{ x: 0, y: 0.08 }, { x: 0.5, y: 0.55 }, { x: 1, y: 0.92 }];
    case 'custom':
    default:
      return [{ x: 0, y: 0 }, { x: 1, y: 1 }];
  }
}

export const CURVE_PRESETS: CurvePresetName[] = ['custom', 'lighten', 'darken', 'fade', 'contrast', 'cool', 'warm', 'vintage'];

/** Map a Vexora blend mode to the canvas globalCompositeOperation value. */
export function canvasBlendMode(mode: string): GlobalCompositeOperation {
  if (mode === 'normal') return 'source-over';
  const valid: GlobalCompositeOperation[] = ['multiply', 'screen', 'overlay', 'darken', 'lighten', 'soft-light', 'hard-light', 'difference', 'color-burn', 'color-dodge'];
  return (valid as string[]).includes(mode) ? (mode as GlobalCompositeOperation) : 'source-over';
}

/** Lift / gamma / gain for one channel: out = gain * (in^gamma) + lift. */
export function applyWheel(value: number, lift: number, gamma: number, gain: number): number {
  const lifted = clamp01(value + lift * 0.5);
  const gammad = Math.pow(lifted, Math.max(0.2, 1 - gamma * 0.5));
  return clamp01(gammad * (1 + gain * 0.5));
}

/** Is an adjustment a no-op (apart from the labelled stubs)? */
export function isAdjustmentIdentity(a: Adjustment): boolean {
  const hslPerColorIdentity = Object.values(a.hslPerColor ?? {}).every(
    (e) => e.hue === 0 && e.saturation === 0 && e.brightness === 0,
  );
  return (
    a.brightness === 0 &&
    a.contrast === 0 &&
    a.saturation === 0 &&
    a.exposure === 0 &&
    a.highlights === 0 &&
    a.shadows === 0 &&
    a.temperature === 0 &&
    a.tint === 0 &&
    a.hue === 0 &&
    a.sharpen === 0 &&
    a.denoise === 0 &&
    a.hslHue === 0 &&
    a.hslSaturation === 0 &&
    a.hslLightness === 0 &&
    a.lightness === 0 &&
    !a.colorMatch &&
    !a.colorCorrection &&
    a.clarity === 0 &&
    a.particles === 0 &&
    a.fade === 0 &&
    a.vignette === 0 &&
    (a.whites ?? 0) === 0 &&
    (a.blacks ?? 0) === 0 &&
    (a.brilliance ?? 0) === 0 &&
    hslPerColorIdentity &&
    a.curves.r.length === 2 &&
    a.curves.g.length === 2 &&
    a.curves.b.length === 2 &&
    a.lift.r === 0 && a.lift.g === 0 && a.lift.b === 0 &&
    a.gamma.r === 0 && a.gamma.g === 0 && a.gamma.b === 0 &&
    a.gain.r === 0 && a.gain.g === 0 && a.gain.b === 0
  );
}

/** CSS filter string for the fast-path adjustments (ctx.filter).
 * NOTE: particles (film grain) and vignette (edge darkening) have no CSS
 * filter equivalent, so they are left out here and applied only by the
 * per-pixel pass; hslPerColor likewise has no CSS form — the CSS path
 * keeps the existing behaviour where ColorPanel mirrors the selected
 * colour into the legacy global hslHue/hslSaturation/hslLightness
 * fields, which the pixel pass below applies. */
export function cssFilterForAdjustment(a: Adjustment): string {
  const parts: string[] = [];
  if (a.brightness !== 0) parts.push(`brightness(${(1 + a.brightness).toFixed(3)})`);
  if (a.contrast !== 0) parts.push(`contrast(${(1 + a.contrast).toFixed(3)})`);
  if (a.saturation !== 0) parts.push(`saturate(${(1 + a.saturation).toFixed(3)})`);
  if (a.hue !== 0) parts.push(`hue-rotate(${a.hue}deg)`);
  if (a.exposure !== 0) parts.push(`brightness(${(Math.pow(2, a.exposure)).toFixed(3)})`);
  // CapCut Basic "Lightness": a level offset, same shape as brightness.
  if (a.lightness !== 0) parts.push(`brightness(${(1 + a.lightness).toFixed(3)})`);
  // Clarity: micro-contrast, approximated as a contrast boost (0–1 → up to 1.5x).
  if (a.clarity !== 0) parts.push(`contrast(${(1 + a.clarity * 0.5).toFixed(3)})`);
  // Fade: lifted blacks / washed look — less contrast, slightly brighter.
  if (a.fade !== 0) {
    parts.push(`contrast(${(1 - a.fade * 0.3).toFixed(3)})`);
    parts.push(`brightness(${(1 + a.fade * 0.1).toFixed(3)})`);
  }
  if (a.denoise > 0) parts.push(`blur(${(a.denoise * 1.5).toFixed(2)}px)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb: [number, number, number] = [0, 0, 0];
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return [rgb[0] + m, rgb[1] + m, rgb[2] + m];
}

/** Hue centre (degrees) of each HSL colour circle, from the hex values in
 * ColorPanel's HSL_COLORS (CapCut order: red, orange, yellow, green,
 * teal, blue, purple, magenta). Unknown names are ignored by the
 * per-colour pass. */
const HSL_COLOR_HUES: Record<string, number> = {
  blue: 222,
  green: 145,
  magenta: 320,
  orange: 29,
  purple: 263,
  red: 4,
  teal: 180,
  yellow: 51,
};

/** Deterministic pseudo-random grain in [0, 1) for a pixel position —
 * a hash of (x, y), so the same frame always gets the same grain and
 * the texture is stable frame-to-frame (no flicker). */
function grainNoise(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Circular hue distance in degrees (0–180). */
function hueDistance(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * Full per-pixel adjustment pass (curves, wheels, temperature/tint,
 * highlights/shadows, HSL). Run on the compositor's offscreen frame when
 * any of these are non-default; the CSS fast path covers the rest.
 * `width` is the frame width in pixels: vignette needs pixel coordinates,
 * so it is applied only when width > 0; particles is seeded by pixel
 * position (by index when width is unknown) and always applies.
 */
export function applyAdjustmentToPixels(pixels: Uint8ClampedArray, a: Adjustment, width = 0): void {
  // v1.0.34: Color match / Color correction run first (auto passes),
  // then the manual sliders below grade on top.
  if (a.colorMatch) applyColorMatchPixels(pixels);
  if (a.colorCorrection) applyColorCorrectionPixels(pixels);
  const rLut = buildCurveLookup(a.curves.r);
  const gLut = buildCurveLookup(a.curves.g);
  const bLut = buildCurveLookup(a.curves.b);
  const warm = a.temperature;
  const tint = a.tint;
  const hasPerColorHsl = Object.values(a.hslPerColor ?? {}).some(
    (e) => e.hue !== 0 || e.saturation !== 0 || e.brightness !== 0,
  );
  const height = width > 0 ? pixels.length / 4 / width : 0;
  for (let i = 0; i < pixels.length; i += 4) {
    let r = rLut[pixels[i]] / 255;
    let g = gLut[pixels[i + 1]] / 255;
    let b = bLut[pixels[i + 2]] / 255;
    // Lift / gamma / gain per channel.
    r = applyWheel(r, a.lift.r, a.gamma.r, a.gain.r);
    g = applyWheel(g, a.lift.g, a.gamma.g, a.gain.g);
    b = applyWheel(b, a.lift.b, a.gamma.b, a.gain.b);
    // Lightness: a plain level shift (additive, so midtones move most
    // visibly and blacks/whites clip only at the extremes).
    if (a.lightness !== 0) {
      const shift = a.lightness * 0.5;
      r = clamp01(r + shift);
      g = clamp01(g + shift);
      b = clamp01(b + shift);
    }
    // Clarity: micro-contrast — contrast pivoted on the midtones.
    // (A touch of sharpening would need the neighbourhood; the
    // separate sharpenPixels pass owns that, so this is contrast only.)
    if (a.clarity !== 0) {
      const f = 1 + a.clarity * 0.6;
      r = clamp01((r - 0.5) * f + 0.5);
      g = clamp01((g - 0.5) * f + 0.5);
      b = clamp01((b - 0.5) * f + 0.5);
    }
    // Fade: mix each channel toward a light grey — lifts blacks and
    // lowers whites slightly for the washed look.
    if (a.fade !== 0) {
      const mix = a.fade * 0.5;
      const grey = 0.75;
      r = clamp01(r + (grey - r) * mix);
      g = clamp01(g + (grey - g) * mix);
      b = clamp01(b + (grey - b) * mix);
    }
    // Temperature (warm = +red, -blue) and tint (green/magenta).
    if (warm !== 0) {
      r = clamp01(r + warm * 0.12);
      b = clamp01(b - warm * 0.12);
    }
    if (tint !== 0) {
      g = clamp01(g + tint * 0.08);
      r = clamp01(r - tint * 0.04);
      b = clamp01(b - tint * 0.04);
    }
    // Highlights / shadows by luminance.
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (a.highlights !== 0 && lum > 0.5) {
      const f = ((lum - 0.5) / 0.5) * a.highlights * 0.4;
      r = clamp01(r + f);
      g = clamp01(g + f);
      b = clamp01(b + f);
    }
    if (a.shadows !== 0 && lum < 0.5) {
      const f = ((0.5 - lum) / 0.5) * a.shadows * 0.4;
      r = clamp01(r + f);
      g = clamp01(g + f);
      b = clamp01(b + f);
    }
    // Whites / Blacks (v1.0.35 G3): endpoint levels — Whites stretches
    // the bright end (only near-white pixels move much), Blacks the
    // dark end. Positive Whites brightens whites toward clipping;
    // positive Blacks lifts blacks, negative crushes them.
    const whites = a.whites ?? 0;
    if (whites !== 0) {
      const wgt = Math.pow(lum, 3) * whites * 0.45;
      r = clamp01(r + wgt);
      g = clamp01(g + wgt);
      b = clamp01(b + wgt);
    }
    const blacks = a.blacks ?? 0;
    if (blacks !== 0) {
      const wgt = Math.pow(1 - lum, 3) * blacks * 0.45;
      r = clamp01(r + wgt);
      g = clamp01(g + wgt);
      b = clamp01(b + wgt);
    }
    // Brilliance (v1.0.35 G3): CapCut's combined lift — brightness +
    // midtone contrast + saturation in one slider, shadows protected
    // by weighting the lift toward midtones/highlights.
    const brilliance = a.brilliance ?? 0;
    if (brilliance !== 0) {
      const lift = brilliance * 0.18 * (0.35 + 0.65 * lum);
      const f = 1 + brilliance * 0.25;
      r = clamp01((r + lift - 0.5) * f + 0.5);
      g = clamp01((g + lift - 0.5) * f + 0.5);
      b = clamp01((b + lift - 0.5) * f + 0.5);
      const lum2 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const sat = 1 + brilliance * 0.35;
      r = clamp01(lum2 + (r - lum2) * sat);
      g = clamp01(lum2 + (g - lum2) * sat);
      b = clamp01(lum2 + (b - lum2) * sat);
    }
    // HSL shift (legacy global fields — still applied for old projects
    // and for the colour ColorPanel mirrors the selection into).
    if (a.hslHue !== 0 || a.hslSaturation !== 0 || a.hslLightness !== 0) {
      const [h, s, l] = rgbToHsl(r, g, b);
      const h2 = (((h + a.hslHue) % 360) + 360) % 360;
      const s2 = clamp01(s * (1 + a.hslSaturation));
      const l2 = clamp01(l + a.hslLightness * 0.3);
      [r, g, b] = hslToRgb(h2, s2, l2);
    }
    // Per-colour HSL: shift only pixels whose hue is near the entry's
    // colour, weighted by hue distance (60° falloff) and by the pixel's
    // own saturation, so grey pixels are untouched. The legacy global
    // HSL above still applies (ColorPanel mirrors the selected colour
    // into it), so the two compose.
    if (hasPerColorHsl) {
      const [h, s, l] = rgbToHsl(r, g, b);
      let hShift = 0;
      let sMult = 1;
      let lShift = 0;
      for (const [name, e] of Object.entries(a.hslPerColor ?? {})) {
        const centre = HSL_COLOR_HUES[name];
        if (centre === undefined) continue;
        if (e.hue === 0 && e.saturation === 0 && e.brightness === 0) continue;
        const w = Math.max(0, 1 - hueDistance(h, centre) / 60) * s;
        if (w === 0) continue;
        hShift += e.hue * w;
        sMult *= 1 + e.saturation * w;
        lShift += e.brightness * 0.3 * w;
      }
      if (hShift !== 0 || sMult !== 1 || lShift !== 0) {
        const h2 = (((h + hShift) % 360) + 360) % 360;
        [r, g, b] = hslToRgb(h2, clamp01(s * sMult), clamp01(l + lShift));
      }
    }
    // Particles (film grain) and vignette need the pixel's position.
    if (a.particles !== 0 || a.vignette !== 0) {
      const pxIndex = i / 4;
      const px = width > 0 ? pxIndex % width : pxIndex;
      const py = width > 0 ? Math.floor(pxIndex / width) : 0;
      if (a.particles !== 0) {
        // Subtle deterministic grain: ±8% of full scale at particles = 1.
        const n = (grainNoise(px, py) - 0.5) * 2 * a.particles * 0.08;
        r = clamp01(r + n);
        g = clamp01(g + n);
        b = clamp01(b + n);
      }
      if (a.vignette !== 0 && width > 0) {
        // Radial falloff: 1 at the centre, darkening toward the corners.
        const nx = ((px + 0.5) / width) * 2 - 1;
        const ny = ((py + 0.5) / height) * 2 - 1;
        const d2 = (nx * nx + ny * ny) / 2;
        const fall = 1 - a.vignette * 0.75 * d2;
        r *= fall;
        g *= fall;
        b *= fall;
      }
    }
    pixels[i] = clamp255(r * 255);
    pixels[i + 1] = clamp255(g * 255);
    pixels[i + 2] = clamp255(b * 255);
  }
}

/** 3x3 sharpen convolution on RGBA pixels (alpha untouched). */
export function sharpenPixels(pixels: Uint8ClampedArray, width: number, height: number, amount: number): void {
  if (amount <= 0) return;
  const src = new Uint8ClampedArray(pixels);
  const k = amount;
  const kernel = [0, -k, 0, -k, 1 + 4 * k, -k, 0, -k, 0];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      for (let ch = 0; ch < 3; ch += 1) {
        let acc = 0;
        for (let ky = -1; ky <= 1; ky += 1) {
          for (let kx = -1; kx <= 1; kx += 1) {
            const px = Math.min(width - 1, Math.max(0, x + kx));
            const py = Math.min(height - 1, Math.max(0, y + ky));
            acc += src[(py * width + px) * 4 + ch] * kernel[(ky + 1) * 3 + kx + 1];
          }
        }
        pixels[(y * width + x) * 4 + ch] = clamp255(acc);
      }
    }
  }
}

/**
 * Color match (v1.0.34): grey-world white balance — scale each channel
 * so the frame's average colour is neutral grey. This is the standard
 * on-device approximation of CapCut's Pro colour matching (which
 * matches against a reference clip with a hosted model; Vexora
 * neutralises the cast, honestly labelled in the panel).
 */
export function applyColorMatchPixels(pixels: Uint8ClampedArray): void {
  let sr = 0; let sg = 0; let sb = 0; let n = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    sr += pixels[i]; sg += pixels[i + 1]; sb += pixels[i + 2]; n += 1;
  }
  if (n === 0) return;
  const mr = sr / n; const mg = sg / n; const mb = sb / n;
  const mean = (mr + mg + mb) / 3;
  if (mean <= 0) return;
  const clampGain = (g: number) => Math.min(1.6, Math.max(0.62, g));
  const gr = clampGain(mean / Math.max(1, mr));
  const gg = clampGain(mean / Math.max(1, mg));
  const gb = clampGain(mean / Math.max(1, mb));
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = clamp255(pixels[i] * gr);
    pixels[i + 1] = clamp255(pixels[i + 1] * gg);
    pixels[i + 2] = clamp255(pixels[i + 2] * gb);
  }
}

/**
 * Color correction (v1.0.34): auto levels + gentle saturation —
 * stretch the 1st–99th percentile luminance range to full scale and
 * lift saturation 12%. Deterministic, on-device.
 */
export function applyColorCorrectionPixels(pixels: Uint8ClampedArray): void {
  const hist = new Array<number>(256).fill(0);
  let n = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    const lum = Math.round(0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]);
    hist[Math.min(255, Math.max(0, lum))] += 1;
    n += 1;
  }
  if (n === 0) return;
  const percentile = (q: number) => {
    let acc = 0;
    for (let v = 0; v < 256; v += 1) { acc += hist[v]; if (acc >= n * q) return v; }
    return 255;
  };
  const lo = percentile(0.01);
  const hi = percentile(0.99);
  const range = Math.max(1, hi - lo);
  for (let i = 0; i < pixels.length; i += 4) {
    let r = ((pixels[i] - lo) / range) * 255;
    let g = ((pixels[i + 1] - lo) / range) * 255;
    let b = ((pixels[i + 2] - lo) / range) * 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = lum + (r - lum) * 1.12;
    g = lum + (g - lum) * 1.12;
    b = lum + (b - lum) * 1.12;
    pixels[i] = clamp255(r);
    pixels[i + 1] = clamp255(g);
    pixels[i + 2] = clamp255(b);
  }
}

/**
 * Remove flicker (v1.0.34): normalise the frame's mean luminance
 * toward mid-grey with a clamped gain, so frame-to-frame brightness
 * oscillation (mains flicker) is damped. Per-frame and deterministic;
 * preview and export share it via the compositor.
 */
export function deflickerPixels(pixels: Uint8ClampedArray): void {
  let sum = 0; let n = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    sum += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    n += 1;
  }
  if (n === 0) return;
  const mean = sum / n;
  if (mean <= 0) return;
  const gain = Math.min(1.18, Math.max(0.85, 128 / mean));
  if (Math.abs(gain - 1) < 0.005) return;
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = clamp255(pixels[i] * gain);
    pixels[i + 1] = clamp255(pixels[i + 1] * gain);
    pixels[i + 2] = clamp255(pixels[i + 2] * gain);
  }
}
