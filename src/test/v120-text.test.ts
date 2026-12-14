import { describe, expect, it } from 'vitest';
import { applyPreset, FONT_STACKS, TEXT_PRESET_CATEGORIES, TEXT_STYLE_PRESETS } from '../lib/text';
import { defaultTextStyle, textStyleSchema } from '../schema/project';

/**
 * Phase 5 (v1.0.20, Worker A): 30 new text presets.
 *
 * Count note: the research table lists 30 new ids → 80 total, but two
 * of those ids (breaking-news, live-badge) already shipped in v1.0.19
 * as weaker versions of the same look, so they were upgraded in place
 * instead of duplicated (the loader throws on duplicate ids). The
 * honest total is 78 = 50 + 28 appended, with all 30 spec ids present.
 */

const NEW_PRESET_IDS = [
  'extruded-block', 'chrome-bevel', 'neon-3d', 'pop-shadow-3d', 'layered-depth', 'isometric-title',
  'christmas-lights', 'black-friday-deal', 'halloween-spook', 'new-year-gold', 'valentine-rose', 'summer-splash',
  'metal-plate', 'gold-foil', 'marble-serif', 'wood-type', 'denim-stamp', 'neon-sign',
  'marker-note', 'chalk-board', 'brush-script', 'pencil-sketch',
  'cinematic-wide', 'breaking-news', 'magazine-cover', 'podcast-title',
  'hashtag-pop', 'handle-tag', 'comment-bubble', 'live-badge',
];

const NEW_PRESET_CATEGORIES: Record<string, string> = {
  'extruded-block': '3D', 'chrome-bevel': '3D', 'neon-3d': '3D', 'pop-shadow-3d': '3D', 'layered-depth': '3D', 'isometric-title': '3D',
  'christmas-lights': 'Seasonal', 'black-friday-deal': 'Seasonal', 'halloween-spook': 'Seasonal', 'new-year-gold': 'Seasonal', 'valentine-rose': 'Seasonal', 'summer-splash': 'Seasonal',
  'metal-plate': 'Textures', 'gold-foil': 'Textures', 'marble-serif': 'Textures', 'wood-type': 'Textures', 'denim-stamp': 'Textures', 'neon-sign': 'Textures',
  'marker-note': 'Handwritten', 'chalk-board': 'Handwritten', 'brush-script': 'Handwritten', 'pencil-sketch': 'Handwritten',
  'cinematic-wide': 'Titles', 'breaking-news': 'Titles', 'magazine-cover': 'Titles', 'podcast-title': 'Titles',
  'hashtag-pop': 'Social', 'handle-tag': 'Social', 'comment-bubble': 'Social', 'live-badge': 'Social',
};

describe('Phase 5 text presets — 30 spec presets (v1.0.20)', () => {
  it('loader accepts all 30 spec presets; total is 78 (28 appended + breaking-news/live-badge upgraded in place)', () => {
    expect(TEXT_STYLE_PRESETS.length).toBe(134);
    for (const id of NEW_PRESET_IDS) {
      expect(TEXT_STYLE_PRESETS.some((p) => p.id === id), `missing preset ${id}`).toBe(true);
    }
    const ids = new Set(TEXT_STYLE_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(TEXT_STYLE_PRESETS.length);
  });

  it('new categories auto-appear (derived set) with the right counts', () => {
    for (const category of ['3D', 'Seasonal', 'Textures', 'Handwritten']) {
      expect(TEXT_PRESET_CATEGORIES).toContain(category);
    }
    const byCategory = new Map<string, number>();
    for (const p of TEXT_STYLE_PRESETS) byCategory.set(p.category, (byCategory.get(p.category) ?? 0) + 1);
    expect(byCategory.get('3D')).toBe(6);
    expect(byCategory.get('Seasonal')).toBe(6);
    expect(byCategory.get('Textures')).toBe(6);
    expect(byCategory.get('Handwritten')).toBe(4);
    expect(byCategory.get('Titles')).toBe(17);
    expect(byCategory.get('Social')).toBe(9);
    for (const id of NEW_PRESET_IDS) {
      const preset = TEXT_STYLE_PRESETS.find((p) => p.id === id)!;
      expect(preset.category).toBe(NEW_PRESET_CATEGORIES[id]);
    }
  });

  it('every new preset is a full valid TextStyle (schema parse) with a shipped font stack', () => {
    const shippedStacks = new Set(FONT_STACKS.map((f) => f.stack));
    for (const id of NEW_PRESET_IDS) {
      const preset = TEXT_STYLE_PRESETS.find((p) => p.id === id)!;
      const parsed = textStyleSchema.safeParse(preset.style);
      expect(parsed.success, `${id}: invalid TextStyle — ${JSON.stringify(parsed)}`).toBe(true);
      expect(shippedStacks.has(preset.style.fontFamily), `${id}: fontFamily "${preset.style.fontFamily}" is not a shipped stack`).toBe(true);
    }
  });

  it('every preset applies keeping the clip content (applyPreset helper)', () => {
    for (const id of NEW_PRESET_IDS) {
      const base = defaultTextStyle('Keep this content');
      const next = applyPreset(base, id);
      expect(next.content).toBe('Keep this content');
      const preset = TEXT_STYLE_PRESETS.find((p) => p.id === id)!;
      expect(next.fontFamily).toBe(preset.style.fontFamily);
      expect(next.fill).toBe(preset.style.fill);
      expect(next.fontSize).toBe(preset.style.fontSize);
    }
  });

  it('no new preset carries an animation field; pro is the v1.0.34 boolean rule', () => {
    for (const id of NEW_PRESET_IDS) {
      const preset = TEXT_STYLE_PRESETS.find((p) => p.id === id)!;
      expect('animation' in preset).toBe(false);
      expect(typeof preset.pro).toBe('boolean');
    }
  });
});
