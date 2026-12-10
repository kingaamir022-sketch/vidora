import { useEffect, useRef } from 'react';
import { resolveSticker, type TemplateDef } from '../lib/templates';
import { TEXT_STYLE_PRESETS } from '../lib/text';
import { tileSceneCanvas } from '../lib/tileScene';

/**
 * TemplateThumb — CapCut-style template VIDEO preview (v1.0.27).
 *
 * CapCut Desktop reference #05/#06/#29: template cards are portrait
 * video thumbnails (real footage frames), and hovering enlarges the
 * card into a preview popup with title/duration/clips + "Use
 * template" / "Edit more". Vexora's cards were a flat gradient +
 * simple shape + title, which the owner rejected (2026-12-10:
 * "jisay us mein videos hin ap bi is mein usi trha ki videos bnao").
 *
 * This renders a muted looping video-like preview on canvas from the
 * template's own composition: an original procedural scene
 * (tileScene landscape/portrait/city/beach, seeded per template) with
 * slow zoom/pan, a second scene crossfading/sliding in at the slot
 * transition point, the template title/subtitle playing their In +
 * Loop animation feel, the sticker/shape popping and floating, and
 * sparkle particles — no binary video files, text-pushable only.
 * Animation runs only while the card is on screen
 * (IntersectionObserver) and honours prefers-reduced-motion with a
 * static frame.
 *
 * BUG-CF-033: the root must NOT hard-code `relative` — callers supply
 * positioning (dashboard passes `absolute inset-0`, editor passes
 * `relative` + aspect-ratio); Tailwind's `relative` would win the
 * cascade and zero-height the thumb.
 */

function easeOut(x: number): number {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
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
    const stickerItem = def.items.find((i) => i.kind === 'sticker' && i.stickerId);
    const stickerDef = stickerItem?.stickerId ? resolveSticker(stickerItem.stickerId) : undefined;
    const shape = def.items.find((i) => i.kind === 'shape' && i.shapeKind);
    const loopSeconds = Math.min(8, Math.max(4, def.duration));

    let stickerImg: HTMLImageElement | null = null;
    if (stickerDef) {
      stickerImg = new Image();
      stickerImg.src = `data:image/svg+xml;utf8,${encodeURIComponent(stickerDef.svg)}`;
    }

    let sceneA: HTMLCanvasElement | null = null;
    let sceneB: HTMLCanvasElement | null = null;
    let w = 0;
    let h = 0;

    const drawScene = (scene: HTMLCanvasElement, progress: number, alpha: number, slideX: number) => {
      const zoom = 1.06 + progress * 0.14;
      const sw = w * zoom;
      const sh = h * zoom;
      const panX = (progress - 0.5) * w * 0.05;
      ctx.globalAlpha = alpha;
      ctx.drawImage(scene, (w - sw) / 2 + panX + slideX, (h - sh) / 2, sw, sh);
      ctx.globalAlpha = 1;
    };

    const draw = (time: number) => {
      if (!w || !h || !sceneA || !sceneB) return;
      const t = time % loopSeconds;
      const p = t / loopSeconds;
      ctx.clearRect(0, 0, w, h);
      // Scene A with slow zoom; scene B transitions in mid-loop
      // (slot transition feel), then loops back.
      const transStart = 0.52;
      const transLen = 0.14;
      drawScene(sceneA, p, 1, 0);
      if (p > transStart && p < 0.94) {
        const tp = easeOut((p - transStart) / transLen);
        const fadeOut = p > 0.86 ? 1 - (p - 0.86) / 0.08 : 1;
        drawScene(sceneB, (p - transStart) / (1 - transStart), Math.min(tp, fadeOut), (1 - tp) * w * 0.18);
      }
      // Cinematic grade: top/bottom gradients.
      const grade = ctx.createLinearGradient(0, 0, 0, h);
      grade.addColorStop(0, 'rgba(0,0,0,0.18)');
      grade.addColorStop(0.35, 'rgba(0,0,0,0)');
      grade.addColorStop(0.72, 'rgba(0,0,0,0)');
      grade.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = grade;
      ctx.fillRect(0, 0, w, h);

      // Sparkle particles drifting up.
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 16; i += 1) {
        const seed = (i * 37.7) % 1;
        const x = ((seed * 1.7 + i * 0.061) % 1) * w;
        const y = h - (((t * 0.07 + seed) % 1) * h);
        const r = 1 + ((i * 13) % 3);
        ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 2 + i));
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Sticker / shape with pop-in + float loop.
      const pop = easeOut(Math.min(1, Math.max(0, (t - 0.35) / 0.55)));
      const floatY = Math.sin(t * 2.1) * h * 0.012;
      const spin = Math.sin(t * 1.4) * 0.08;
      const drawMark = (cx: number, cy: number, size: number) => {
        ctx.save();
        ctx.translate(cx, cy + floatY);
        ctx.rotate(spin);
        ctx.scale(pop, pop);
        if (stickerImg && stickerImg.complete && stickerImg.naturalWidth > 0) {
          ctx.drawImage(stickerImg, -size / 2, -size / 2, size, size);
        } else if (shape?.fill) {
          ctx.fillStyle = shape.fill;
          ctx.beginPath();
          if (shape.shapeKind === 'circle') ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
          else ctx.rect(-size / 2, -size / 2, size, size);
          ctx.fill();
        }
        ctx.restore();
      };
      if (stickerItem || shape) {
        const item = stickerItem ?? shape;
        const cx = w / 2 + ((item?.positionX ?? 0) / 100) * w * 0.5;
        const cy = h * 0.3 + ((item?.positionY ?? 0) / 100) * h * 0.5;
        drawMark(cx, cy, Math.min(w, h) * 0.3);
      }

      // Title with In animation feel + gentle loop pulse.
      const drawText = (
        content: string,
        fill: string,
        fontPx: number,
        centerY: number,
        inAt: number,
        weight: number,
      ) => {
        const ip = easeOut(Math.min(1, Math.max(0, (t - inAt) / 0.6)));
        if (ip <= 0) return;
        const pulse = 1 + Math.sin(t * 2.4) * 0.015;
        ctx.save();
        ctx.globalAlpha = ip;
        ctx.translate(w / 2, centerY + (1 - ip) * h * 0.05);
        ctx.scale((0.82 + ip * 0.18) * pulse, (0.82 + ip * 0.18) * pulse);
        ctx.font = `${weight} ${fontPx}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = fontPx * 0.28;
        ctx.shadowOffsetY = fontPx * 0.06;
        ctx.fillStyle = fill;
        const lines = wrapText(ctx, content, w * 0.84);
        lines.forEach((line, i) => {
          ctx.fillText(line, 0, (i - (lines.length - 1) / 2) * fontPx * 1.16);
        });
        ctx.restore();
      };
      if (title?.content) {
        drawText(title.content, fillOf(title.presetId), Math.max(15, w * 0.105), h * 0.58, 0.25, 800);
      }
      if (subtitle?.content) {
        drawText(subtitle.content, fillOf(subtitle.presetId), Math.max(11, w * 0.055), h * 0.72, 0.75, 600);
      }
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
      sceneA = tileSceneCanvas(`template:${def.id}`, w, h);
      sceneB = tileSceneCanvas(`template:${def.id}:scene-b`, w, h);
      draw(1.2);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(root);

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let visible = false;
    let start = performance.now();
    const tick = (now: number) => {
      if (!visible) return;
      draw((now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      (entries) => {
        const nowVisible = entries.some((e) => e.isIntersecting);
        if (nowVisible && !visible && !reduced) {
          visible = true;
          start = performance.now() - 1200;
          raf = requestAnimationFrame(tick);
        } else if (!nowVisible) {
          visible = false;
          cancelAnimationFrame(raf);
        }
      },
      { rootMargin: '80px' },
    );
    io.observe(root);
    if (stickerImg) stickerImg.onload = () => draw(1.2);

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
      className={`overflow-hidden ${className}`}
      style={{ background: '#141414' }}
    >
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />
    </div>
  );
}
