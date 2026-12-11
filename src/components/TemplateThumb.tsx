import { useEffect, useRef } from 'react';
import type { TemplateDef } from '../lib/templates';
import { resolveSticker } from '../lib/templates';
import { TEXT_STYLE_PRESETS } from '../lib/text';
import { realSceneCanvas, sceneCamera } from '../lib/realScene';
import { templateSceneSeedFor } from '../lib/templateScenes';
import { drawTransition } from '../lib/transitions';
import type { TransitionType } from '../schema/project';
import { GlslRenderer, type GlslEffectInstance } from '../lib/glsl';
import { glslEffectDef } from '../lib/glslEffects';
import { cssFilterForEffects, defaultEffectParams, effectDef, glitchSlices, toolEffectDef } from '../lib/effects';
import { applyLutToPixels, builtinLutById } from '../lib/lut';
import { backgroundDef } from '../lib/backgrounds';
import { avatarTileById } from '../lib/avatars';
import { GIPHY_GIFS, shapeSvg } from '../lib/stickers';

/**
 * TemplateThumb — realistic template VIDEO preview (v1.0.28).
 *
 * CapCut Desktop reference #05/#06/#29: template cards are portrait
 * video thumbnails of real footage, hovering enlarges into a preview
 * popup with title/duration/clips + "Use template" / "Edit more".
 * The owner rejected the v1.0.27 cartoon scenes (2026-12-10:
 * "realistic videos lagin us hisab sy bnao"), so previews now play
 * photorealistic-style original environments (realScene.ts: golden
 * valley, city-night bokeh, ocean, mist, neon rain, desert, forest)
 * with a slow camera push-in, parallax, handheld sway, water
 * shimmer / rain, film grain and a cinematic grade. A second scene
 * crossfades in mid-loop like a slot transition. The title gets a
 * cinematic treatment (tracking-in uppercase, expanding rule line);
 * no cartoon faces and no flat sticker/shape marks. Canvas only, no
 * binary video files. Animation runs only on screen
 * (IntersectionObserver, ~30 fps) and honours prefers-reduced-motion
 * with a static frame.
 *
 * v1.0.29: scenes come from templateScenes.ts — 25 kinds, no
 * neighbouring cards share a kind, each kind at most 3 times, and
 * grade / camera move / sun position / foreground vary per template,
 * so the grid no longer reads as the same video everywhere.
 *
 * v1.0.30: generated templates (templateGenerator.ts) showcase one
 * feature each, and the preview SHOWS it — the feature is applied to
 * the scene, not just named in the title:
 *  - effect: the real GLSL shader (shared WebGL renderer) or the
 *    real classic CSS filter / pixel pipeline on the scene.
 *  - transition: the mid-loop shot change runs through the real
 *    drawTransition for that transition id.
 *  - lut: the real 3D LUT grades the scene (baked once at full
 *    resolution — the grade itself is exact).
 *  - filter tool: the real tool CSS filter on the scene.
 *  - text animation / preset: the title enters with that animation
 *    kind (slide/zoom/spin/rise/drop/wipe, per-letter clip reveal)
 *    and the preset's own fill + font.
 *  - sticker: the sticker / GIF / shape is drawn on the card.
 *  - avatar: the avatar portrait is drawn as a presenter inset.
 *  - background: the background SVG tints the whole scene.
 *  - font: the title is set in that font.
 * Honest limits: rgb-split / glitch classic effects are slice-offset
 * approximations, not the pixel pipeline.
 *
 * PERFORMANCE (v1.0.30 fix, probe 2026-12-10): each shot is BAKED
 * once per size into an offscreen canvas (realSceneCanvas at a fixed
 * time + the feature grade) and moved per frame with a cheap
 * drawImage push-in / pan / sway (sceneCamera). The per-frame draw
 * is a few drawImages + the title — a 60-card page measured 2 fps
 * and a 35 s page switch when every frame re-rendered both shots
 * (~130 canvas ops each: shimmer, dust, flare, grain). Two more
 * fixes on top of the bake: the scene renders at HALF resolution
 * (upscaled into the full-res canvas — the cost is big
 * radial-gradient fills, so half-res is ~4x cheaper) and the bake
 * is LAZY — it runs on the first animation tick, never
 * synchronously in mount/resize, so a page switch commits instantly
 * and cards fill in over the next frames. The trade: the scene's
 * INTERNAL motion (water shimmer, rain, dust) is frozen in the baked
 * shot — the card still visibly moves (camera push-in, crossfade,
 * title entrance, overlay bob). The editor's own preview is a
 * different component and keeps full per-frame motion.
 *
 * BUG-CF-033: the root must NOT hard-code `relative` — callers supply
 * positioning (dashboard passes `absolute inset-0`, editor passes
 * `relative` + aspect-ratio); Tailwind's `relative` would win the
 * cascade and zero-height the thumb.
 */

function easeOut(x: number): number {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
}
function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/** One shared WebGL renderer for GLSL effect previews (a context per
 *  card would exhaust the browser's context limit on a 1000-card
 *  grid). Null when WebGL2 is unavailable — callers fall back to the
 *  un-effected frame, never a fake render. */
let sharedGlsl: GlslRenderer | null | undefined;
function glslRenderer(): GlslRenderer | null {
  if (sharedGlsl === undefined) {
    try {
      const r = new GlslRenderer();
      sharedGlsl = r.isSupported() ? r : null;
    } catch {
      sharedGlsl = null;
    }
  }
  return sharedGlsl;
}

const imageCache = new Map<string, HTMLImageElement>();
function imageFor(src: string): HTMLImageElement | null {
  let img = imageCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    imageCache.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
const svgUrlCache = new Map<string, string>();
function svgImageFor(svg: string): HTMLImageElement | null {
  let url = svgUrlCache.get(svg);
  if (!url) {
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    svgUrlCache.set(svg, url);
  }
  return imageFor(url);
}

const loadedFonts = new Set<string>();

export default function TemplateThumb({ def, className = '' }: { def: TemplateDef; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const texts = def.items.filter((i) => i.kind === 'text' && i.content).sort((a, b) => a.start - b.start);
    const title = texts[0];
    const subtitle = texts[1];
    const fillOf = (presetId?: string) =>
      (presetId ? TEXT_STYLE_PRESETS.find((p) => p.id === presetId)?.style.fill : undefined) ?? '#FFFFFF';
    const fontOf = (presetId?: string) =>
      presetId ? TEXT_STYLE_PRESETS.find((p) => p.id === presetId)?.style.fontFamily : undefined;
    const loopSeconds = Math.min(8, Math.max(4, def.duration));
    // v1.0.29/v1.0.30: deterministic diverse scene per template —
    // generated defs carry their spec, built-ins use the assignment.
    const seedA = templateSceneSeedFor(def, 'a');
    const seedB = templateSceneSeedFor(def, 'b');

    // ---- v1.0.30: the featured item, resolved once per def. ----
    const feature = def.feature;
    const glslDef = feature?.kind === 'effect' ? glslEffectDef(feature.id) : undefined;
    const glslInstance: GlslEffectInstance | undefined = glslDef
      ? { body: glslDef.body, intensity: 0.85, p1: glslDef.p1?.default ?? 0, p2: glslDef.p2?.default ?? 0 }
      : undefined;
    const classicDef = feature?.kind === 'effect'
      ? effectDef(feature.id)
      : feature?.kind === 'filter-tool'
        ? toolEffectDef(feature.id)
        : undefined;
    const cssFilter = classicDef?.css && feature
      ? cssFilterForEffects([{ id: 'gen-fx', intensity: 0.85, name: feature.id, params: defaultEffectParams(classicDef) }])
      : 'none';
    const pixelKind = classicDef?.pixel;
    const lut = feature?.kind === 'lut' ? builtinLutById(feature.id) : undefined;
    const transitionId = feature?.kind === 'transition' ? feature.id : undefined;
    const textAnimKind = feature?.kind === 'text-anim' ? feature.id : undefined;
    const titleFont = def.fontFamily ?? fontOf(title?.presetId) ?? 'system-ui, sans-serif';
    const subtitleFont = def.fontFamily ?? fontOf(subtitle?.presetId) ?? 'system-ui, sans-serif';
    if (def.fontFamily) {
      const fam = def.fontFamily.split(',')[0].replace(/['"]/g, '').trim();
      if (fam && !loadedFonts.has(fam)) {
        loadedFonts.add(fam);
        try { void document.fonts?.load(`700 32px ${def.fontFamily}`); } catch { /* fallback stack renders */ }
      }
    }

    let w = 0;
    let h = 0;
    // Shot canvases (scene frames) + graded canvases (feature applied).
    const offA = document.createElement('canvas');
    const offB = document.createElement('canvas');
    const presA = document.createElement('canvas');
    const presB = document.createElement('canvas');
    const tiny = document.createElement('canvas');
    // One LUT work canvas per shot — A and B grade different frames,
    // so a single shared cache would show A's grade on B.
    const lutCacheA = { canvas: document.createElement('canvas'), lastMs: 0 };
    const lutCacheB = { canvas: document.createElement('canvas'), lastMs: 0 };

    /** Draw `src` into `dst` with the featured effect / LUT applied. */
    const gradeInto = (
      src: HTMLCanvasElement,
      dst: HTMLCanvasElement,
      time: number,
      frameIndex: number,
      lutCache: { canvas: HTMLCanvasElement; lastMs: number },
    ): void => {
      const dctx = dst.getContext('2d');
      if (!dctx) return;
      if (dst.width !== w || dst.height !== h) { dst.width = w; dst.height = h; }
      dctx.clearRect(0, 0, w, h);
      dctx.filter = 'none';
      dctx.globalAlpha = 1;
      dctx.globalCompositeOperation = 'source-over';
      if (glslInstance) {
        const out = glslRenderer()?.render(src, [glslInstance], time) ?? null;
        if (out) { dctx.drawImage(out, 0, 0, w, h); return; }
        dctx.drawImage(src, 0, 0, w, h);
        return;
      }
      if (lut) {
        // Half-res LUT grade. gradeInto runs once per bake (see
        // bakeShots), so this renders once per size — the grade
        // itself is exact; the 500 ms guard only skips a redundant
        // re-grade if bake is called twice in quick succession.
        const now = performance.now();
        const lutWork = lutCache.canvas;
        if (now - lutCache.lastMs > 500 || lutWork.width === 0) {
          lutCache.lastMs = now;
          const lw = Math.max(2, Math.round(w / 2));
          const lh = Math.max(2, Math.round(h / 2));
          lutWork.width = lw;
          lutWork.height = lh;
          const lctx = lutWork.getContext('2d');
          if (lctx) {
            lctx.drawImage(src, 0, 0, lw, lh);
            const img = lctx.getImageData(0, 0, lw, lh);
            applyLutToPixels(img.data, lut.data, lut.size, 1);
            lctx.putImageData(img, 0, 0);
          }
        }
        dctx.drawImage(lutWork, 0, 0, w, h);
        return;
      }
      if (cssFilter !== 'none') {
        dctx.filter = cssFilter;
        dctx.drawImage(src, 0, 0, w, h);
        dctx.filter = 'none';
        return;
      }
      if (pixelKind === 'pixelate') {
        const tw = Math.max(2, Math.round(w / 12));
        const th = Math.max(2, Math.round(h / 12));
        tiny.width = tw;
        tiny.height = th;
        const tctx = tiny.getContext('2d');
        if (tctx) {
          tctx.drawImage(src, 0, 0, tw, th);
          dctx.imageSmoothingEnabled = false;
          dctx.drawImage(tiny, 0, 0, w, h);
          dctx.imageSmoothingEnabled = true;
        } else {
          dctx.drawImage(src, 0, 0, w, h);
        }
        return;
      }
      if (pixelKind === 'vignette') {
        dctx.drawImage(src, 0, 0, w, h);
        const g = dctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.5)');
        dctx.fillStyle = g;
        dctx.fillRect(0, 0, w, h);
        return;
      }
      if (pixelKind === 'rgb-split') {
        // Slice-offset approximation of the channel split.
        dctx.globalAlpha = 0.6;
        dctx.drawImage(src, -4, 0, w, h);
        dctx.drawImage(src, 4, 0, w, h);
        dctx.globalAlpha = 1;
        dctx.drawImage(src, 0, 0, w, h);
        return;
      }
      if (pixelKind === 'glitch') {
        dctx.drawImage(src, 0, 0, w, h);
        for (const s of glitchSlices(frameIndex, h, 0.6)) {
          dctx.drawImage(src, 0, s.y, w, s.h, s.shift, s.dy, w, s.h);
        }
        return;
      }
      dctx.drawImage(src, 0, 0, w, h);
    };

    /** The featured sticker / GIF / shape / avatar / background image
     *  for this def, if any (loaded lazily, drawn once complete). */
    const overlayImage = (): { img: HTMLImageElement; kind: 'sticker' | 'avatar' | 'background' } | null => {
      if (!feature) return null;
      if (feature.kind === 'sticker') {
        const item = def.items.find((i) => i.kind === 'sticker' || i.kind === 'shape');
        if (item?.kind === 'shape') {
          const img = svgImageFor(shapeSvg(item.shapeKind ?? 'circle', item.fill ?? '#7C3AED'));
          return img ? { img, kind: 'sticker' } : null;
        }
        const gif = item?.stickerId ? GIPHY_GIFS.find((g) => g.id === item.stickerId) : undefined;
        if (gif) {
          const img = imageFor(gif.src);
          return img ? { img, kind: 'sticker' } : null;
        }
        const sticker = item?.stickerId ? resolveSticker(item.stickerId) : undefined;
        if (sticker) {
          const img = svgImageFor(sticker.svg);
          return img ? { img, kind: 'sticker' } : null;
        }
        return null;
      }
      if (feature.kind === 'avatar') {
        const tile = avatarTileById(feature.id);
        if (!tile) return null;
        const img = imageFor(tile.src);
        return img ? { img, kind: 'avatar' } : null;
      }
      if (feature.kind === 'background') {
        const bg = backgroundDef(feature.id);
        if (!bg) return null;
        const img = svgImageFor(bg.svg);
        return img ? { img, kind: 'background' } : null;
      }
      return null;
    };

    const drawTitle = (t: number) => {
      if (!title?.content) return;
      const ip = easeOut(clamp01((t - 0.3) / 0.9));
      if (ip <= 0) return;
      const fontPx = Math.max(14, w * 0.088);
      // v1.0.30: the title enters with the featured text animation.
      const lettersReveal = Boolean(textAnimKind && (textAnimKind.startsWith('letters-') || textAnimKind.startsWith('wipe-')));
      if (lettersReveal) {
        ctx.save();
        ctx.beginPath();
        const rw = w * 0.86 * ip;
        ctx.rect(w / 2 - rw / 2, 0, rw, h);
        ctx.clip();
      }
      ctx.save();
      ctx.globalAlpha = ip;
      ctx.translate(w / 2, h * 0.6 + (1 - ip) * h * 0.03);
      if (textAnimKind) {
        if (textAnimKind === 'slide-left') ctx.translate((1 - ip) * w * 0.25, 0);
        else if (textAnimKind === 'slide-right') ctx.translate(-(1 - ip) * w * 0.25, 0);
        else if (textAnimKind === 'slide-up' || textAnimKind === 'rise' || textAnimKind === 'letters-rise') ctx.translate(0, (1 - ip) * h * 0.06);
        else if (textAnimKind === 'slide-down' || textAnimKind === 'drop' || textAnimKind === 'letters-drop') ctx.translate(0, -(1 - ip) * h * 0.06);
        else if (textAnimKind === 'zoom-in' || textAnimKind === 'letters-zoom') { const s = 0.6 + 0.4 * ip; ctx.scale(s, s); }
        else if (textAnimKind === 'zoom-out') { const s = 1.4 - 0.4 * ip; ctx.scale(s, s); }
        else if (textAnimKind === 'spin' || textAnimKind === 'letters-spin') ctx.rotate((1 - ip) * Math.PI);
        else if (textAnimKind === 'flip-x' || textAnimKind === 'letters-flip') ctx.scale(Math.max(0.2, ip), 1);
        else if (textAnimKind === 'bounce' || textAnimKind === 'elastic' || textAnimKind === 'rubber' || textAnimKind === 'wobble') ctx.translate(0, -Math.abs(Math.sin(ip * Math.PI * 2)) * (1 - ip) * h * 0.03);
      }
      ctx.font = `700 ${fontPx}px ${titleFont}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Cinematic tracking-in: letter-spacing settles as it fades up.
      const tracking = fontPx * (0.34 - 0.2 * ip);
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${tracking}px`;
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = fontPx * 0.35;
      ctx.shadowOffsetY = fontPx * 0.05;
      ctx.fillStyle = fillOf(title.presetId);
      const lines = wrapText(ctx, title.content.toUpperCase(), w * 0.86);
      lines.forEach((line, i) => {
        ctx.fillText(line, tracking / 2, (i - (lines.length - 1) / 2) * fontPx * 1.22);
      });
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
      // Expanding rule line under the title — above the subtitle.
      // (Was: ruleY sat at the subtitle's centre, striking through
      // it on every card with a subtitle; verified 2026-12-10.)
      const titleBottom = (lines.length / 2) * fontPx * 1.22;
      const ruleY = titleBottom + fontPx * 0.12;
      const ruleW = w * 0.16 * ip;
      ctx.shadowBlur = 6;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(-ruleW / 2, ruleY, ruleW, Math.max(1.4, h * 0.0035));
      ctx.restore();

      if (subtitle?.content) {
        const sp = easeOut(clamp01((t - 0.95) / 0.8));
        if (sp > 0) {
          const subPx = Math.max(10, w * 0.042);
          ctx.save();
          ctx.globalAlpha = sp * 0.95;
          ctx.translate(w / 2, h * 0.6 + titleBottom + fontPx * 0.55 + (1 - sp) * h * 0.02);
          ctx.font = `500 ${subPx}px ${subtitleFont}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const subTracking = subPx * 0.3;
          (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${subTracking}px`;
          ctx.shadowColor = 'rgba(0,0,0,0.8)';
          ctx.shadowBlur = subPx * 0.4;
          ctx.fillStyle = fillOf(subtitle.presetId);
          ctx.fillText(subtitle.content.toUpperCase(), subTracking / 2, 0, w * 0.88);
          (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
          ctx.restore();
        }
      }
      if (lettersReveal) ctx.restore();
    };

    /** Bake both shots once per (seeds, size): static scene frame +
     *  feature grade into presA/presB. Re-bakes only when the seeds
     *  or the canvas size change (def change / resize). The LUT
     *  caches are reset so a resize re-grades at the new size.
     *  The scene renders at HALF resolution and is upscaled into the
     *  full-res pres canvas: the scene's cost is big radial-gradient
     *  fills, so half-res is ~4x cheaper to bake, and on a ~280 px
     *  card the softening is invisible (title/overlays stay full-res).
     *  The bake is LAZY — draw() calls it on the first animation
     *  tick, never synchronously in resize()/mount, so a page switch
     *  commits instantly and cards fill in over the next frames. */
    let bakedKey = '';
    const bakeShots = () => {
      const key = `${seedA}|${seedB}|${w}x${h}`;
      if (key === bakedKey) return;
      bakedKey = key;
      lutCacheA.lastMs = 0; lutCacheA.canvas.width = 0;
      lutCacheB.lastMs = 0; lutCacheB.canvas.width = 0;
      const bw = Math.max(2, Math.round(w / 2));
      const bh = Math.max(2, Math.round(h / 2));
      gradeInto(realSceneCanvas(seedA, bw, bh), presA, 1.2, 30, lutCacheA);
      gradeInto(realSceneCanvas(seedB, bw, bh), presB, 1.2, 30, lutCacheB);
    };

    /** Draw a baked shot into `into` with its camera move (push-in /
     *  pull-back / pan + handheld sway) at this frame's progress.
     *  One drawImage — this is the whole per-frame scene cost. */
    const drawShot = (
      into: CanvasRenderingContext2D,
      pres: HTMLCanvasElement,
      seed: string,
      progress: number,
      time: number,
      alpha: number,
    ) => {
      const { zoom, pan, swayX, swayY } = sceneCamera(seed, progress, time, w, h);
      const z = zoom * 1.05; // parallax 1.0 (flattened layers)
      const dw = w * z;
      const dh = h * z;
      into.save();
      into.globalAlpha = alpha;
      into.drawImage(pres, (w - dw) / 2 - pan + swayX, (h - dh) / 2 + swayY, dw, dh);
      into.restore();
    };

    const draw = (time: number) => {
      if (!w || !h) return;
      bakeShots();
      const t = time % loopSeconds;
      const p = t / loopSeconds;
      // Shot A, crossfade to shot B mid-loop, fade back for the loop.
      const transStart = 0.52;
      const transLen = 0.13;
      if (p < transStart) {
        drawShot(ctx, presA, seedA, p / transStart, time, 1);
      } else if (p < transStart + transLen) {
        const tp = easeOut((p - transStart) / transLen);
        if (transitionId) {
          // v1.0.30: the featured transition runs mid-flight, for real.
          // Stage the transformed shots into offA/offB first so the
          // camera move continues through the transition.
          const actx = offA.getContext('2d');
          const bctx = offB.getContext('2d');
          if (actx && bctx) {
            if (offA.width !== w || offA.height !== h) { offA.width = w; offA.height = h; }
            if (offB.width !== w || offB.height !== h) { offB.width = w; offB.height = h; }
            actx.clearRect(0, 0, w, h);
            bctx.clearRect(0, 0, w, h);
            drawShot(actx, presA, seedA, 1, time, 1);
            drawShot(bctx, presB, seedB, 0, time, 1);
            drawTransition(ctx, offA, offB, transitionId as TransitionType, tp, 'right', w, h);
          }
        } else {
          drawShot(ctx, presA, seedA, 1, time, 1);
          drawShot(ctx, presB, seedB, 0, time, tp);
          // Light-leak flash through the transition, like real footage cuts.
          const flash = Math.sin(tp * Math.PI) * 0.16;
          if (flash > 0.01) {
            ctx.fillStyle = `rgba(255,226,180,${flash})`;
            ctx.fillRect(0, 0, w, h);
          }
        }
      } else if (p < 0.93) {
        drawShot(ctx, presB, seedB, (p - transStart) / (1 - transStart), time, 1);
      } else {
        drawShot(ctx, presB, seedB, 1, time, 1);
        drawShot(ctx, presA, seedA, 0, time, easeOut((p - 0.93) / 0.07));
      }
      // v1.0.30: the featured overlay (background tint / sticker /
      // avatar portrait) sits on the graded scene, under the title.
      const overlay = overlayImage();
      if (overlay) {
        if (overlay.kind === 'background') {
          ctx.save();
          ctx.globalAlpha = 0.5;
          ctx.drawImage(overlay.img, 0, 0, w, h);
          ctx.restore();
        } else if (overlay.kind === 'avatar') {
          const dw = w * 0.44;
          const dh = dw * (520 / 400);
          const bob = Math.sin(time * 1.2) * h * 0.008;
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.45)';
          ctx.shadowBlur = 16;
          ctx.drawImage(overlay.img, w - dw - w * 0.04, h - dh + bob, dw, dh);
          ctx.restore();
        } else {
          const s = w * 0.52;
          const bob = Math.sin(time * 1.4) * h * 0.012;
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.4)';
          ctx.shadowBlur = 12;
          ctx.drawImage(overlay.img, (w - s) / 2, h * 0.3 + bob, s, s);
          ctx.restore();
        }
      }
      drawTitle(t);
      // Owner credit, CapCut creator-card style.
      if (def.ownerName) {
        ctx.save();
        ctx.font = `600 ${Math.max(9, w * 0.04)}px system-ui, sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.shadowColor = 'rgba(0,0,0,0.7)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fillText(`@${def.ownerName}`, w * 0.955, h * 0.965);
        ctx.restore();
      }
    };

    const resize = () => {
      const rect = root.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = Math.max(80, Math.min(440, Math.round(rect.width * dpr)));
      h = Math.max(80, Math.min(780, Math.round(rect.height * dpr)));
      canvas.width = w;
      canvas.height = h;
      // No draw() here: the bake is lazy (first animation tick, or
      // one rAF for reduced motion) so mounting 60 cards never blocks
      // the page switch. Until the first frame, the #141414 backing
      // shows through the canvas.
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(root);

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let visible = false;
    let start = performance.now();
    let lastFrame = 0;
    const tick = (now: number) => {
      if (!visible) return;
      if (now - lastFrame >= 33) { // ~30 fps is plenty for footage feel
        lastFrame = now;
        draw((now - start) / 1000);
      }
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      (entries) => {
        const nowVisible = entries.some((e) => e.isIntersecting);
        if (nowVisible && !visible) {
          visible = true;
          if (reduced) {
            // Static frame only — one rAF, so the bake still happens
            // off the mount path (60 mounts must not block a switch).
            raf = requestAnimationFrame(() => draw(1.6));
          } else {
            start = performance.now() - 1600;
            raf = requestAnimationFrame(tick);
          }
        } else if (!nowVisible) {
          visible = false;
          cancelAnimationFrame(raf);
        }
      },
      { rootMargin: '80px' },
    );
    io.observe(root);

    return () => {
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [def]);

  return (
    <div
      ref={rootRef}
      role="img"
      aria-label={`${def.name} video preview`}
      data-template-preview="animated-video"
      data-realistic-preview="true"
      className={`overflow-hidden ${className}`}
      style={{ background: '#141414' }}
    >
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />
    </div>
  );
}
