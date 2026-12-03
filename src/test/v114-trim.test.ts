import { describe, expect, it } from 'vitest';
import { SAMPLE_PROJECT, type Clip, type VidoraProject } from '../schema/project';
import {
  clipSourceLength,
  isFreeClip,
  setClipSpeed,
  splitClipAt,
  trimClip,
} from '../lib/timeline';
import { applyTemplate } from '../lib/templates';

/**
 * BUG-CF-169 — timeline trim was ONE-WAY: a clip shortened with the
 * mouse could never be lengthened again, because the end-edge cap fell
 * back to the CURRENT duration when sourceDuration was unset, and
 * template/sticker/text clips never set one. The user reported it on
 * her own recording (v18): a 5 s "Violet Dusk" background trimmed
 * shorter would not grow back, and a sticker could not be stretched
 * to the point she wanted.
 */

function clipWith(overrides: Partial<Clip> & { id: string }): VidoraProject {
  const p = structuredClone(SAMPLE_PROJECT);
  const base = p.tracks[0].clips[0];
  p.tracks[0].clips = [{ ...base, ...overrides }];
  return p;
}

function theClip(p: VidoraProject, id: string): Clip {
  return p.tracks.flatMap((t) => t.clips).find((c) => c.id === id)!;
}

describe('BUG-CF-169 trim is two-way', () => {
  it('a 5 s Violet Dusk background trims to 2 s and extends back to 5 s and beyond', () => {
    const applied = applyTemplate(SAMPLE_PROJECT, 'bold-open');
    expect(applied).not.toBeNull();
    const violet = applied!.tracks.flatMap((t) => t.clips).find((c) => c.name === 'Violet Dusk')!;
    expect(violet.duration).toBe(5);
    expect(violet.sourceDuration).toBeUndefined();
    expect(isFreeClip(violet)).toBe(true);

    const shorter = trimClip(applied!, violet.id, 'end', -3);
    expect(theClip(shorter!, violet.id).duration).toBe(2);

    const back = trimClip(shorter!, violet.id, 'end', 3);
    expect(theClip(back!, violet.id).duration).toBe(5);

    const beyond = trimClip(back!, violet.id, 'end', 3);
    expect(theClip(beyond!, violet.id).duration).toBe(8);
  });

  it('a sticker clip trims shorter and stretches past its creation length', () => {
    const p = clipWith({ duration: 3, id: 'clip-sticker', name: 'Star', sourceDuration: undefined, type: 'sticker' });
    expect(isFreeClip(theClip(p, 'clip-sticker'))).toBe(true);
    const shorter = trimClip(p, 'clip-sticker', 'end', -1);
    expect(theClip(shorter!, 'clip-sticker').duration).toBe(2);
    const longer = trimClip(shorter!, 'clip-sticker', 'end', 5);
    expect(theClip(longer!, 'clip-sticker').duration).toBe(7);
  });

  it('a text clip trims shorter and stretches past its creation length', () => {
    const p = clipWith({ duration: 4, id: 'clip-text', name: 'Title', sourceDuration: undefined, type: 'text' });
    const shorter = trimClip(p, 'clip-text', 'end', -2);
    expect(theClip(shorter!, 'clip-text').duration).toBe(2);
    const longer = trimClip(shorter!, 'clip-text', 'end', 6);
    expect(theClip(longer!, 'clip-text').duration).toBe(8);
  });

  it('a still image clip stretches freely (no intrinsic length)', () => {
    const p = clipWith({ duration: 5, id: 'clip-image', mediaId: 'media-img', name: 'Photo', sourceDuration: undefined, type: 'image' });
    expect(isFreeClip(theClip(p, 'clip-image'))).toBe(true);
    const longer = trimClip(p, 'clip-image', 'end', 10);
    expect(theClip(longer!, 'clip-image').duration).toBe(15);
  });

  it('a real video clip still cannot extend past its true source length', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', mediaId: 'media-vid', name: 'Clip', sourceDuration: 10, type: 'video' });
    expect(isFreeClip(theClip(p, 'clip-video'))).toBe(false);
    expect(clipSourceLength(p, theClip(p, 'clip-video'))).toBe(10);
    const shorter = trimClip(p, 'clip-video', 'end', -4);
    expect(theClip(shorter!, 'clip-video').duration).toBe(6);
    // Back to the true length is fine…
    const back = trimClip(shorter!, 'clip-video', 'end', 4);
    expect(theClip(back!, 'clip-video').duration).toBe(10);
    // …but past it clamps at 10 s.
    const over = trimClip(back!, 'clip-video', 'end', 2);
    expect(theClip(over!, 'clip-video').duration).toBe(10);
  });

  it('a real video clip uses the media duration when sourceDuration is missing', () => {
    const p = clipWith({ duration: 6, id: 'clip-video', mediaId: 'media-vid', name: 'Clip', sourceDuration: undefined, type: 'video' });
    p.media = [
      {
        createdAt: '2026-12-03T00:00:00.000Z',
        duration: 12,
        folderId: 'folder-all',
        id: 'media-vid',
        kind: 'video',
        mime: 'video/mp4',
        name: 'Clip.mp4',
        size: 1000,
        src: 'blob:clip',
      },
    ];
    expect(clipSourceLength(p, theClip(p, 'clip-video'))).toBe(12);
    const longer = trimClip(p, 'clip-video', 'end', 10);
    expect(theClip(longer!, 'clip-video').duration).toBe(12);
  });

  it('start-edge extension stops at sourceStart 0 for real media', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', mediaId: 'media-vid', name: 'Clip', sourceDuration: 10, type: 'video' });
    const trimmed = trimClip(p, 'clip-video', 'start', 2);
    const c1 = theClip(trimmed!, 'clip-video');
    expect(c1.duration).toBe(8);
    expect(c1.start).toBe(2);
    expect(c1.sourceStart).toBe(2);
    // Extending the front left by 5 s must stop at the source head.
    const extended = trimClip(trimmed!, 'clip-video', 'start', -5);
    const c2 = theClip(extended!, 'clip-video');
    expect(c2.start).toBe(0);
    expect(c2.sourceStart).toBe(0);
    expect(c2.duration).toBe(10);
  });

  it('each edge trims independently: the end edge never moves the start', () => {
    const p = clipWith({ duration: 5, id: 'clip-sticker', name: 'Star', sourceDuration: undefined, start: 4, type: 'sticker' });
    const shorter = trimClip(p, 'clip-sticker', 'end', -2);
    expect(theClip(shorter!, 'clip-sticker').start).toBe(4);
    const longer = trimClip(shorter!, 'clip-sticker', 'end', 4);
    const c = theClip(longer!, 'clip-sticker');
    expect(c.start).toBe(4);
    expect(c.duration).toBe(7);
  });

  it('each edge trims independently: the start edge never moves the end', () => {
    const p = clipWith({ duration: 5, id: 'clip-sticker', name: 'Star', sourceDuration: undefined, start: 4, type: 'sticker' });
    const trimmed = trimClip(p, 'clip-sticker', 'start', 2);
    const c = theClip(trimmed!, 'clip-sticker');
    expect(c.start).toBe(6);
    expect(c.duration).toBe(3);
    expect(c.start + c.duration).toBe(9); // end still at 4 + 5
  });

  it('a real video trimmed at the start loses that much end room (source accounting)', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', mediaId: 'media-vid', name: 'Clip', sourceDuration: 10, type: 'video' });
    const trimmed = trimClip(p, 'clip-video', 'start', 2);
    // 2 s of source consumed at the front: at most 8 s may remain.
    const over = trimClip(trimmed!, 'clip-video', 'end', 5);
    expect(theClip(over!, 'clip-video').duration).toBe(8);
  });

  it('splitting a free clip does not bake a source length into the halves', () => {
    const p = clipWith({ duration: 5, id: 'clip-sticker', name: 'Star', sourceDuration: undefined, type: 'sticker' });
    const split = splitClipAt(p, 'clip-sticker', 2);
    expect(split).not.toBeNull();
    const clips = split!.tracks[0].clips;
    expect(clips).toHaveLength(2);
    expect(clips[0].sourceDuration).toBeUndefined();
    expect(clips[1].sourceDuration).toBeUndefined();
    // …and the halves can still be extended afterwards.
    const longer = trimClip(split!, clips[1].id, 'end', 4);
    expect(theClip(longer!, clips[1].id).duration).toBe(7);
  });

  it('changing speed on a free clip does not bake a source length', () => {
    const p = clipWith({ duration: 4, id: 'clip-sticker', name: 'Star', sourceDuration: undefined, type: 'sticker' });
    const sped = setClipSpeed(p, 'clip-sticker', 2);
    const c = theClip(sped, 'clip-sticker');
    expect(c.speed).toBe(2);
    expect(c.sourceDuration).toBeUndefined();
    // The clip can still be stretched afterwards.
    const longer = trimClip(sped, 'clip-sticker', 'end', 3);
    expect(theClip(longer!, 'clip-sticker').duration).toBe(5);
  });
});
