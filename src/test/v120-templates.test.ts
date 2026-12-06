import { describe, expect, it } from 'vitest';
import templatesJson from '../data/templates.json';
import { assertTemplateReferences, loadTemplatesCatalog, TEMPLATE_ROWS } from '../lib/catalog';
import { BACKGROUND_CATALOG } from '../lib/backgrounds';
import { applyTemplate, applyTemplateWithSlots, resolveSticker, TEMPLATE_CATALOG } from '../lib/templates';
import { TEXT_STYLE_PRESETS } from '../lib/text';
import { animationKindSchema, loopAnimationSchema, SAMPLE_PROJECT, type VidoraProject } from '../schema/project';

/**
 * Phase 5 (v1.0.20, Worker A): 14 new templates + 12 row-less fixes.
 *
 * NOTE: TEMPLATE_NAV in TemplatesPanel.tsx is NOT this worker's — the
 * coordinator adds the 7 new nav rows there later. These tests assert
 * against TEMPLATE_ROWS (catalog.ts), which this worker owns.
 */

const NEW_TEMPLATE_IDS = [
  'logo-reveal-spin', 'logo-reveal-glow',
  'gaming-intro', 'victory-screen',
  'workout-countdown', 'fitness-challenge',
  'business-pitch', 'team-intro',
  'photo-collage', 'memory-slideshow',
  'graduation-day', 'christmas-greeting',
  'birthday-bash', 'friends-forever',
];

const NEW_TEMPLATE_ROWS: Record<string, string[]> = {
  'logo-reveal-spin': ['Intro'],
  'logo-reveal-glow': ['Intro'],
  'gaming-intro': ['Gaming'],
  'victory-screen': ['Gaming'],
  'workout-countdown': ['Fitness'],
  'fitness-challenge': ['Fitness'],
  'business-pitch': ['Business'],
  'team-intro': ['Business'],
  'photo-collage': ['Daily life'],
  'memory-slideshow': ['Daily life'],
  'graduation-day': ['School life'],
  'christmas-greeting': ['Christmas'],
  'birthday-bash': ['Celebration'],
  'friends-forever': ['Daily life'],
};

/** The 12 row-less templates and the rows Phase 5 assigns them. */
const ROW_FIXES: Record<string, string[]> = {
  'thanks-outro': ['Outro'],
  'subscribe-outro': ['Outro'],
  'next-video-outro': ['Outro'],
  'credits-outro': ['Outro'],
  'wave-outro': ['Outro'],
  'see-you-outro': ['Outro'],
  'flash-sale': ['Promo'],
  'brand-story': ['Promo'],
  'event-invite': ['Promo'],
  'app-promo': ['Promo'],
  'launch-teaser': ['Promo'],
  'coupon-promo': ['Promo'],
  'product-launch': ['Pro', 'Promo'],
};

function fakeProject(): VidoraProject {
  return JSON.parse(JSON.stringify(SAMPLE_PROJECT)) as VidoraProject;
}

describe('Phase 5 templates — 14 new templates (v1.0.20)', () => {
  it('loader accepts all 14 new templates; total is 60', () => {
    expect(TEMPLATE_CATALOG.length).toBe(60);
    for (const id of NEW_TEMPLATE_IDS) {
      expect(TEMPLATE_CATALOG.some((t) => t.id === id), `missing template ${id}`).toBe(true);
    }
    const ids = new Set(TEMPLATE_CATALOG.map((t) => t.id));
    expect(ids.size).toBe(TEMPLATE_CATALOG.length);
  });

  it('zero templates with empty rows; the 12 fixed templates carry their new rows', () => {
    expect(TEMPLATE_CATALOG.filter((t) => t.rows.length === 0)).toEqual([]);
    for (const [id, rows] of Object.entries(ROW_FIXES)) {
      const template = TEMPLATE_CATALOG.find((t) => t.id === id)!;
      expect(template, `missing template ${id}`).toBeDefined();
      expect([...template.rows].sort()).toEqual([...rows].sort());
    }
  });

  it('every new row resolves against TEMPLATE_ROWS (incl. the 7 new rows + Intro for the logo templates)', () => {
    for (const row of ['Outro', 'Promo', 'Gaming', 'Fitness', 'Business', 'Christmas', 'Celebration', 'Intro']) {
      expect(TEMPLATE_ROWS).toContain(row);
    }
    for (const id of NEW_TEMPLATE_IDS) {
      const template = TEMPLATE_CATALOG.find((t) => t.id === id)!;
      expect([...template.rows].sort()).toEqual([...NEW_TEMPLATE_ROWS[id]].sort());
      for (const row of template.rows) expect(TEMPLATE_ROWS).toContain(row);
    }
    for (const t of TEMPLATE_CATALOG) {
      for (const row of t.rows) expect(TEMPLATE_ROWS, `${t.id} has unknown row ${row}`).toContain(row);
    }
  });

  it('all 14 new templates are free (pro:false, featured:false)', () => {
    for (const id of NEW_TEMPLATE_IDS) {
      const template = TEMPLATE_CATALOG.find((t) => t.id === id)!;
      expect(template.pro).toBe(false);
      expect(template.featured).toBe(false);
    }
  });

  it('every new template builds a valid project via applyTemplate', () => {
    for (const id of NEW_TEMPLATE_IDS) {
      const def = TEMPLATE_CATALOG.find((t) => t.id === id)!;
      const next = applyTemplate(SAMPLE_PROJECT, id);
      expect(next, `${id}: applyTemplate returned null`).not.toBeNull();
      expect(next!.aspectRatio).toBe(def.ratio);
      expect(next!.tracks.map((t) => t.name)).toContain('Video 1');
      expect(next!.tracks.map((t) => t.name)).toContain('Text 1');
      // Every clip sits on the track its id claims; slots stay video clips.
      for (const track of next!.tracks) {
        for (const clip of track.clips) expect(clip.trackId).toBe(track.id);
      }
      const video = next!.tracks.find((t) => t.kind === 'video')!;
      expect(video.clips.filter((c) => c.type === 'video')).toHaveLength(def.slots.length);
      // Every template item landed on its track.
      const text = next!.tracks.find((t) => t.kind === 'text')!;
      expect(text.clips.length).toBe(def.items.filter((i) => i.kind === 'text').length);
    }
  });

  it('applyTemplateWithSlots fills slots from chosen media; unfilled slots stay "▶ <label>" placeholders', () => {
    const project = fakeProject();
    project.media = [
      { createdAt: '2026-12-05T00:00:00.000Z', duration: 12, folderId: 'folder-all', id: 'media-video', kind: 'video', mime: 'video/mp4', name: 'Workout.mp4', size: 1000, src: 'blob:video' },
      { createdAt: '2026-12-05T00:00:00.000Z', folderId: 'folder-all', id: 'media-image', kind: 'image', mime: 'image/jpeg', name: 'Photo.jpg', size: 500, src: 'blob:image' },
    ];
    // Video media: capped at min(slot, media duration).
    const filledVideo = applyTemplateWithSlots(project, 'fitness-challenge', { main: 'media-video' });
    expect(filledVideo).not.toBeNull();
    const videoClip = filledVideo!.tracks.find((t) => t.kind === 'video')!.clips.find((c) => c.name === 'Workout.mp4');
    expect(videoClip).toBeDefined();
    expect(videoClip!.duration).toBe(8); // min(8 s slot, 12 s media)
    expect(videoClip!.type).toBe('video');
    // Image media: takes the full slot duration.
    const filledImage = applyTemplateWithSlots(project, 'photo-collage', { main: 'media-image' });
    const imageClip = filledImage!.tracks.find((t) => t.kind === 'video')!.clips.find((c) => c.name === 'Photo.jpg');
    expect(imageClip).toBeDefined();
    expect(imageClip!.duration).toBe(8);
    expect(imageClip!.type).toBe('image');
    // No media: the slot stays a "▶ <label>" placeholder clip.
    const unfilled = applyTemplateWithSlots(project, 'business-pitch', {});
    const placeholder = unfilled!.tracks.find((t) => t.kind === 'video')!.clips.find((c) => c.name === '▶ Pitch clip');
    expect(placeholder).toBeDefined();
    expect(placeholder!.duration).toBe(10);
  });

  it('assertTemplateReferences passes (no dangling preset/sticker/background ids)', () => {
    const loaded = loadTemplatesCatalog(templatesJson);
    expect(() =>
      assertTemplateReferences(
        loaded,
        new Set(TEXT_STYLE_PRESETS.map((p) => p.id)),
        (id) => resolveSticker(id) !== undefined,
        new Set(BACKGROUND_CATALOG.map((b) => b.id)),
      ),
    ).not.toThrow();
  });

  it('all template motion/animationIn values are valid animation kinds', () => {
    for (const t of TEMPLATE_CATALOG) {
      for (const item of t.items) {
        if (item.animationIn !== undefined) {
          expect(animationKindSchema.safeParse(item.animationIn).success, `${t.id}: bad animationIn "${item.animationIn}"`).toBe(true);
        }
        if (item.motion !== undefined) {
          expect(loopAnimationSchema.safeParse(item.motion).success, `${t.id}: bad motion "${item.motion}"`).toBe(true);
        }
      }
    }
  });
});
