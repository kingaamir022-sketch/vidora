import { useEffect, useRef } from 'react';
import type { TemplateDef } from '../lib/templates';
import { TEXT_STYLE_PRESETS } from '../lib/text';
import { drawRealSceneFrame } from '../lib/realScene';
import { templateSceneSeed } from '../lib/templateScenes';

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
    const loopSeconds = Math.min(8, Math.max(4, def.duration));
    // v1.0.29: deterministic diverse scene per template (templateScenes.ts).
    const seedA = templateSceneSeed(def.id, 'a');
    const seedB = templateSceneSeed(def.id, 'b');

    let w = 0;
    let h = 0;

    const drawTitle = (t: number) => {
      if (!title?.content) return;
      const ip = easeOut(clamp01((t - 0.3) / 0.9));
      if (ip <= 0) return;
      const fontPx = Math.max(14, w * 0.088);
      ctx.save();
      ctx.globalAlpha = ip;
      ctx.translate(w / 2, h * 0.6 + (1 - ip) * h * 0.03);
      ctx.font = `700 ${fontPx}px system-ui, sans-serif`;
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
      // Expanding rule line under the title.
      const ruleY = (lines.length / 2) * fontPx * 1.22 + fontPx * 0.42;
      const ruleW = w * 0.16 * ip;
      ctx.shadowBlur = 6;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(-ruleW / 2, ruleY, ruleW, Math.max(1.4, h * 0.0035));
      ctx.restore();

      if (subtitle?.content) {
        const sp = easeOut(clamp01((t - 0.95) / 0.8));
        if (sp <= 0) return;
        const subPx = Math.max(10, w * 0.042);
        ctx.save();
        ctx.globalAlpha = sp * 0.95;
        ctx.translate(w / 2, h * 0.6 + fontPx * 1.05 + (1 - sp) * h * 0.02);
        ctx.font = `500 ${subPx}px system-ui, sans-serif`;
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
    };

    const draw = (time: number) => {
      if (!w || !h) return;
      const t = time % loopSeconds;
      const p = t / loopSeconds;
      // Shot A, crossfade to shot B mid-loop, fade back for the loop.
      const transStart = 0.52;
      const transLen = 0.13;
      if (p < transStart) {
        drawRealSceneFrame(ctx, w, h, seedA, time, p / transStart);
      } else if (p < transStart + transLen) {
        drawRealSceneFrame(ctx, w, h, seedA, time, 1);
        const tp = easeOut((p - transStart) / transLen);
        drawRealSceneFrame(ctx, w, h, seedB, time, 0, tp);
        // Light-leak flash through the transition, like real footage cuts.
        const flash = Math.sin(tp * Math.PI) * 0.16;
        if (flash > 0.01) {
          ctx.fillStyle = `rgba(255,226,180,${flash})`;
          ctx.fillRect(0, 0, w, h);
        }
      } else if (p < 0.93) {
        drawRealSceneFrame(ctx, w, h, seedB, time, (p - transStart) / (1 - transStart));
      } else {
        drawRealSceneFrame(ctx, w, h, seedB, time, 1);
        drawRealSceneFrame(ctx, w, h, seedA, time, 0, easeOut((p - 0.93) / 0.07));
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
      draw(1.6);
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
        if (nowVisible && !visible && !reduced) {
          visible = true;
          start = performance.now() - 1600;
          raf = requestAnimationFrame(tick);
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
