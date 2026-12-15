import { describe, expect, it } from 'vitest';
import stickersJson from '../data/stickers.json';
import { loadStickersCatalog, resolveStickerSvg, STICKER_ROWS } from '../lib/catalog';
import {
  BASE_DESIGNS,
  GIPHY_GIFS,
  STICKER_CATALOG,
  STICKER_CATEGORIES,
  STICKER_PALETTES,
  STICKER_PRO_ROWS,
} from '../lib/stickers';

/**
 * Phase 5 (v1.0.20, Worker A): 20 new sticker bases + 24 real GIFs.
 * The GIF files under public/gifs/ are built by the GIF worker — this
 * file deliberately does NOT assert they exist on disk.
 */

const NEW_BASE_IDS = [
  'cat', 'dog', 'butterfly', 'bird', 'bee', 'rabbit',
  'subscribe-btn', 'follow-badge', 'like-btn', 'thanks-banner',
  'xmas-tree', 'snowman', 'gift-box', 'candy-cane',
  'pizza', 'coffee', 'burger', 'ice-cream',
  'rainbow', 'mushroom',
];

const NEW_BASE_ROWS: Record<string, string[]> = {
  cat: ['Animal Meme', 'Trending'],
  dog: ['Animal Meme', 'Trending'],
  butterfly: ['Animal Meme', 'Trending'],
  bird: ['Animal Meme'],
  bee: ['Animal Meme'],
  rabbit: ['Animal Meme'],
  'subscribe-btn': ['Trending', 'Stylish'],
  'follow-badge': ['Trending', 'Stylish'],
  'like-btn': ['Stylish'],
  'thanks-banner': ['Stylish', 'NEW'],
  'xmas-tree': ['Christmas', 'Trending'],
  snowman: ['Christmas'],
  'gift-box': ['Christmas', 'Trending'],
  'candy-cane': ['Christmas'],
  pizza: ['Food'],
  coffee: ['Food', 'Plog'],
  burger: ['Food'],
  'ice-cream': ['Food'],
  rainbow: ['NEW', 'Plog'],
  mushroom: ['NEW', 'Cyber'],
};

describe('Phase 5 stickers — 20 new bases (v1.0.20)', () => {
  it('loader accepts all 20 new bases; catalog is 49 bases x 8 palettes = 392 tiles', () => {
    expect(BASE_DESIGNS.length).toBe(352);
    expect(STICKER_PALETTES.length).toBe(8);
    expect(STICKER_CATALOG.length).toBe(2816);
    expect(STICKER_CATALOG.length).toBe(BASE_DESIGNS.length * STICKER_PALETTES.length);
    for (const id of NEW_BASE_IDS) {
      expect(BASE_DESIGNS.some((b) => b.id === id), `missing base ${id}`).toBe(true);
    }
  });

  it('every new base carries the exact category/rows from P5-STICKERS-NEW.md §1', () => {
    const expectedCategory: Record<string, string> = {
      cat: 'Nature', dog: 'Nature', butterfly: 'Nature', bird: 'Nature', bee: 'Nature', rabbit: 'Nature',
      'subscribe-btn': 'Badges', 'follow-badge': 'Badges', 'like-btn': 'Badges',
      'thanks-banner': 'Speech',
      'xmas-tree': 'Celebration', snowman: 'Celebration', 'gift-box': 'Celebration', 'candy-cane': 'Celebration',
      pizza: 'Food', coffee: 'Food', burger: 'Food', 'ice-cream': 'Food',
      rainbow: 'Nature', mushroom: 'Nature',
    };
    for (const id of NEW_BASE_IDS) {
      const base = BASE_DESIGNS.find((b) => b.id === id)!;
      expect(base.category).toBe(expectedCategory[id]);
      expect([...base.rows].sort()).toEqual([...NEW_BASE_ROWS[id]].sort());
      for (const row of base.rows) {
        expect(STICKER_ROWS, `${id} has unknown row ${row}`).toContain(row);
      }
    }
  });

  it('every svgTemplate renders — full <svg> with {c1}, resolves cleanly in every palette', () => {
    for (const base of BASE_DESIGNS) {
      expect(base.svgTemplate.startsWith('<svg '), `${base.id} is not a full <svg>`).toBe(true);
      expect(base.svgTemplate.endsWith('</svg>'), `${base.id} is not a full </svg>`).toBe(true);
      expect(base.svgTemplate, `${base.id} has no {c1} placeholder`).toContain('{c1}');
      for (const palette of STICKER_PALETTES) {
        const svg = resolveStickerSvg(base.svgTemplate, palette.colors);
        expect(svg.startsWith('<svg ')).toBe(true);
        expect(svg.endsWith('</svg>')).toBe(true);
        expect(svg).not.toContain('{c1}');
        expect(svg).not.toContain('{c2}');
        expect(svg).not.toContain('{c3}');
        expect((svg.match(/<svg/g) || []).length, `${base.id} double-wrapped`).toBe(1);
      }
    }
    // The expanded catalog carries the same resolved SVGs.
    for (const s of STICKER_CATALOG) {
      expect(s.svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 120 120">/);
      expect(s.svg).toMatch(/<\/svg>$/);
    }
  });

  it('Pro rule: pro:true ⟺ member of Vision Board or Pumpkin Spice (all 20 new bases are free)', () => {
    expect([...STICKER_PRO_ROWS]).toEqual(['Vision Board', 'Pumpkin Spice']);
    for (const base of BASE_DESIGNS) {
      const inProRow = base.rows.includes('Vision Board') || base.rows.includes('Pumpkin Spice');
      expect(base.pro, `${base.id}: pro=${base.pro} but inProRow=${inProRow}`).toBe(inProRow);
    }
    for (const id of NEW_BASE_IDS) {
      expect(BASE_DESIGNS.find((b) => b.id === id)!.pro).toBe(false);
    }
    expect(BASE_DESIGNS.filter((b) => b.pro).length).toBe(20);
  });

  it('new row Animal Meme and new category Food exist', () => {
    expect(STICKER_ROWS).toContain('Animal Meme');
    expect(STICKER_CATEGORIES).toContain('Food');
    expect(STICKER_CATALOG.filter((s) => s.category === 'Food').length).toBe(7 * 8);
    expect(STICKER_CATALOG.filter((s) => s.rows.includes('Animal Meme')).length).toBe(10 * 8);
  });

  it('giphySticker is gone — no base carries the dead field (loader, data, mapping)', () => {
    const loaded = loadStickersCatalog(stickersJson);
    for (const base of loaded.bases) {
      expect('giphySticker' in base, `${base.id} still carries giphySticker`).toBe(false);
    }
    for (const base of BASE_DESIGNS) {
      expect('giphySticker' in base).toBe(false);
    }
  });
});

describe('Phase 5 GIFs — 24 real GIF entries (v1.0.20)', () => {
  it('gifs[] has 24 entries with tags + src pointing at /gifs/<id>.gif', () => {
    expect(GIPHY_GIFS.length).toBe(24);
    const ids = new Set<string>();
    for (const gif of GIPHY_GIFS) {
      expect(gif.id).toBeTruthy();
      expect(ids.has(gif.id), `duplicate gif id ${gif.id}`).toBe(false);
      ids.add(gif.id);
      expect(gif.name).toBeTruthy();
      expect(Array.isArray(gif.tags) && gif.tags.length > 0, `${gif.id} has no tags`).toBe(true);
      for (const tag of gif.tags) expect(typeof tag).toBe('string');
      expect(gif.src, `${gif.id} src`).toBe(`/gifs/${gif.id}.gif`);
    }
  });

  it('the 12 fake JPG entries are gone (no gif points at the AI clip posters)', () => {
    for (const gif of GIPHY_GIFS) {
      expect(gif.src).not.toContain('/ai-library/clips/posters/');
      expect(gif.src).not.toMatch(/\.jpg$/);
    }
  });

  it('every GIF is findable by name and by tag (local substring search shape)', () => {
    const search = (q: string) =>
      GIPHY_GIFS.filter((g) => g.name.toLowerCase().includes(q) || g.tags.some((t) => t.includes(q)));
    expect(search('confetti').map((g) => g.id)).toContain('gif-confetti-rain');
    expect(search('snow').map((g) => g.id)).toContain('gif-falling-snow');
    expect(search('heart').length).toBeGreaterThanOrEqual(4);
    expect(search('sale').map((g) => g.id)).toContain('gif-blinking-sale');
  });
});
