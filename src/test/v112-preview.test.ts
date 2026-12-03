import { describe, expect, it } from 'vitest';
import { SAMPLE_PROJECT, type Clip, type VidoraProject } from '../schema/project';
import { clipFrameRect, hitTestPreview, visibleClipRects } from '../lib/previewHitTest';
import { TEXT_STYLE_PRESETS } from '../lib/text';

const W = 1920;
const H = 1080;

/** Neon Intro shape: background video + NEON text + bolt sticker. */
function neonProject(opts: { withVideo?: boolean; boltRotation?: number } = {}): VidoraProject {
  const p = structuredClone(SAMPLE_PROJECT);
  const base = p.tracks[0].clips[0];
  const video: Clip = { ...base, duration: 5, fit: 'fill', id: 'clip-video', name: 'Midnight Sky', start: 0, type: 'video' };
  const neonStyle = TEXT_STYLE_PRESETS.find((pr) => pr.id === 'neon-glow')?.style ?? TEXT_STYLE_PRESETS[0].style;
  const text: Clip = {
    ...base,
    duration: 4.2,
    id: 'clip-text',
    name: 'NEON',
    positionX: 0,
    positionY: 0,
    start: 0.4,
    text: { content: 'NEON', style: { ...neonStyle, content: 'NEON' }, tts: null },
    type: 'text',
  };
  const bolt: Clip = {
    ...base,
    duration: 3.5,
    id: 'clip-bolt',
    name: 'Bolt',
    positionX: 30,
    positionY: 0,
    rotation: opts.boltRotation ?? 0,
    start: 1,
    sticker: { category: 'Stickers', id: 'bolt', kind: 'sticker', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><path d="M60 10 L90 70 L65 70 L80 110 L30 50 L55 50 Z"/></svg>' },
    type: 'sticker',
  };
  p.tracks = [
    { ...p.tracks[0], clips: opts.withVideo === false ? [] : [video], id: 'track-video', kind: 'video', name: 'Video 1' },
    { ...p.tracks[0], clips: [text], id: 'track-text', kind: 'text', name: 'Text 1' },
    { ...p.tracks[0], clips: [bolt], id: 'track-sticker', kind: 'sticker', name: 'Stickers 1' },
  ];
  return p;
}

describe('preview hit-testing (v1.0.12, BUG-CF-046)', () => {
  it('places the bolt sticker rect at its positionX offset', () => {
    const p = neonProject({ withVideo: false });
    const bolt = p.tracks[2].clips[0];
    const rect = clipFrameRect(bolt, 1, 2, W, H);
    expect(rect).not.toBeNull();
    // centre = W/2 + 30% of W; size = min(W,H) * 0.35 at scale 1.
    expect(rect!.cx).toBeCloseTo(960 + 0.3 * 1920, 0);
    expect(rect!.cy).toBeCloseTo(540, 0);
    expect(rect!.w).toBeCloseTo(1080 * 0.35, 0);
    expect(rect!.h).toBeCloseTo(1080 * 0.35, 0);
    expect(rect!.rotation).toBe(0);
  });

  it('moves the rect when positionX changes (drag target)', () => {
    const p = neonProject({ withVideo: false });
    const bolt = p.tracks[2].clips[0];
    const before = clipFrameRect(bolt, 1, 2, W, H)!;
    const after = clipFrameRect({ ...bolt, positionX: 10 }, 1, 2, W, H)!;
    expect(after.cx).toBeCloseTo(before.cx - 0.2 * 1920, 0);
    expect(after.cy).toBe(before.cy);
  });

  it('hits the bolt on its centre, the text on its centre, nothing on empty space', () => {
    const p = neonProject({ withVideo: false });
    // Text measurement needs a DOM canvas; stub it (vitest runs in node).
    (globalThis as unknown as { document: unknown }).document = {
      createElement: () => ({
        getContext: () => ({ font: '', measureText: (t: string) => ({ width: t.length * 12 }) }),
      }),
    };
    // Bolt centre (1536, 540).
    expect(hitTestPreview(p, 2, W, H, 1536, 540)?.clip.id).toBe('clip-bolt');
    // Text centre (960, 540) — the bolt is far right, so the text wins.
    expect(hitTestPreview(p, 2, W, H, 960, 540)?.clip.id).toBe('clip-text');
    // Top-left corner: no element there.
    expect(hitTestPreview(p, 2, W, H, 100, 100)).toBeNull();
  });

  it('lets the topmost overlay win over the base video', () => {
    const p = neonProject();
    // Bolt centre: the video covers the whole frame, but the bolt is on top.
    expect(hitTestPreview(p, 2, W, H, 1536, 540)?.clip.id).toBe('clip-bolt');
    // A point with no overlay falls through to the full-frame video.
    expect(hitTestPreview(p, 2, W, H, 100, 100)?.clip.id).toBe('clip-video');
  });

  it('respects rotation: a corner of the unrotated box misses a 45-degree sticker', () => {
    const p = neonProject({ boltRotation: 45, withVideo: false });
    const bolt = p.tracks[2].clips[0];
    // Centre the bolt for a clean diamond: positionX 0.
    const centred = { ...bolt, positionX: 0 };
    const rect = clipFrameRect(centred, 1, 2, W, H)!;
    expect(rect.rotation).toBe(45);
    const proj = { ...p, tracks: p.tracks.map((t) => (t.id === 'track-sticker' ? { ...t, clips: [centred] } : t)) };
    // (960+180, 540+180) is inside the axis-aligned box (half-size 189)
    // but outside the 45-degree diamond.
    expect(hitTestPreview(proj, 2, W, H, 960 + 180, 540 + 180)).toBeNull();
    // The centre still hits.
    expect(hitTestPreview(proj, 2, W, H, 960, 540)?.clip.id).toBe('clip-bolt');
  });

  it('returns clips in draw order (background, base, overlays)', () => {
    const p = neonProject();
    const rects = visibleClipRects(p, 2, W, H);
    expect(rects.map((r) => r.clip.id)).toEqual(['clip-video', 'clip-text', 'clip-bolt']);
    expect(rects[2].trackId).toBe('track-sticker');
  });

  it('finds nothing when no clip is under the playhead', () => {
    const p = neonProject();
    expect(hitTestPreview(p, 9.5, W, H, 960, 540)).toBeNull();
    expect(visibleClipRects(p, 9.5, W, H)).toEqual([]);
  });
});
