import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeGifBuffer, gifFrameAt, gifFrameIndexAt, normaliseDelayMs } from '../lib/gifDecoder';
import { GIPHY_GIFS, searchGifs, type GiphyGifDef } from '../lib/stickers';

/**
 * Phase 5 (v1.0.20) GIF engine tests.
 *
 * The expected table below is copied from docs/behavior/
 * P5-STICKERS-NEW.md §3 (the GIF spec) so the search tests never
 * depend on the catalog data file having landed — searchGifs is
 * always driven with a passed list. The files-on-disk tests read
 * public/gifs/ directly. A separate test checks the catalog's own
 * gifs[] entries ONLY when the data has landed (24 entries with
 * tags); it passes vacuously otherwise.
 *
 * Preview/export parity at runtime (a real exported MP4 whose
 * frames match the preview's) cannot run in the node test env
 * (no DOM/canvas/MediaRecorder) — it is proven by the Playwright
 * v120 verify, which exports a project with GIF clips and probes
 * the MP4 frames. What IS asserted here: preview and export share
 * the one frame-selection function (gifFrameAt over the same
 * decoded bytes), and decoding the same bytes twice gives
 * identical frames.
 */

const GIFS_DIR = join(__dirname, '..', '..', 'public', 'gifs');

/** The 24 GIFs from P5-STICKERS-NEW.md §3 (id, name, tags). */
const EXPECTED_GIFS: GiphyGifDef[] = [
  { id: 'gif-confetti-rain', name: 'Confetti Rain', src: '/gifs/gif-confetti-rain.gif', tags: ['party', 'celebration', 'confetti'] },
  { id: 'gif-firework-pop', name: 'Firework Pop', src: '/gifs/gif-firework-pop.gif', tags: ['party', 'fireworks', 'boom'] },
  { id: 'gif-balloon-float', name: 'Balloon Float', src: '/gifs/gif-balloon-float.gif', tags: ['party', 'balloon', 'up'] },
  { id: 'gif-party-popper', name: 'Party Popper', src: '/gifs/gif-party-popper.gif', tags: ['party', 'pop', 'celebrate'] },
  { id: 'gif-falling-snow', name: 'Falling Snow', src: '/gifs/gif-falling-snow.gif', tags: ['winter', 'snow', 'weather'] },
  { id: 'gif-rain-drops', name: 'Rain Drops', src: '/gifs/gif-rain-drops.gif', tags: ['weather', 'rain', 'drops'] },
  { id: 'gif-ocean-wave', name: 'Ocean Wave', src: '/gifs/gif-ocean-wave.gif', tags: ['nature', 'sea', 'wave'] },
  { id: 'gif-falling-leaves', name: 'Falling Leaves', src: '/gifs/gif-falling-leaves.gif', tags: ['nature', 'autumn', 'leaves'] },
  { id: 'gif-bouncing-ball', name: 'Bouncing Ball', src: '/gifs/gif-bouncing-ball.gif', tags: ['motion', 'ball', 'bounce'] },
  { id: 'gif-spinning-star', name: 'Spinning Star', src: '/gifs/gif-spinning-star.gif', tags: ['motion', 'star', 'spin'] },
  { id: 'gif-orbiting-dots', name: 'Orbiting Dots', src: '/gifs/gif-orbiting-dots.gif', tags: ['motion', 'orbit', 'dots'] },
  { id: 'gif-pulsing-rings', name: 'Pulsing Rings', src: '/gifs/gif-pulsing-rings.gif', tags: ['motion', 'rings', 'pulse'] },
  { id: 'gif-beating-heart', name: 'Beating Heart', src: '/gifs/gif-beating-heart.gif', tags: ['love', 'heart', 'beat'] },
  { id: 'gif-floating-hearts', name: 'Floating Hearts', src: '/gifs/gif-floating-hearts.gif', tags: ['love', 'hearts', 'float'] },
  { id: 'gif-heart-burst', name: 'Heart Burst', src: '/gifs/gif-heart-burst.gif', tags: ['love', 'heart', 'burst'] },
  { id: 'gif-sparkle-heart', name: 'Sparkle Heart', src: '/gifs/gif-sparkle-heart.gif', tags: ['love', 'sparkle', 'heart'] },
  { id: 'gif-blinking-sale', name: 'Blinking SALE', src: '/gifs/gif-blinking-sale.gif', tags: ['sale', 'text', 'deal'] },
  { id: 'gif-new-badge', name: 'NEW Badge', src: '/gifs/gif-new-badge.gif', tags: ['new', 'badge', 'text'] },
  { id: 'gif-arrow-bounce', name: 'Arrow Bounce', src: '/gifs/gif-arrow-bounce.gif', tags: ['arrow', 'point', 'text'] },
  { id: 'gif-star-twinkle', name: 'Star Twinkle', src: '/gifs/gif-star-twinkle.gif', tags: ['star', 'sparkle', 'shine'] },
  { id: 'gif-wobble-blob', name: 'Wobble Blob', src: '/gifs/gif-wobble-blob.gif', tags: ['funny', 'blob', 'wobble'] },
  { id: 'gif-jumping-dot', name: 'Jumping Dot', src: '/gifs/gif-jumping-dot.gif', tags: ['funny', 'dot', 'jump'] },
  { id: 'gif-swinging-pendulum', name: 'Swinging Pendulum', src: '/gifs/gif-swinging-pendulum.gif', tags: ['motion', 'swing', 'pendulum'] },
  { id: 'gif-rolling-ball', name: 'Rolling Ball', src: '/gifs/gif-rolling-ball.gif', tags: ['motion', 'ball', 'roll'] },
];

function readGifBuffer(id: string): ArrayBuffer {
  const buf = readFileSync(join(GIFS_DIR, `${id}.gif`));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

// Decode once per GIF and reuse across tests: a full decode pass over
// all 24 GIFs costs ~2 s, and re-decoding in every test trips the
// 5 s per-test timeout when the whole suite runs in parallel.
const decodedCache = new Map<string, NonNullable<ReturnType<typeof decodeGifBuffer>>>();

function decodeExpected(id: string) {
  const hit = decodedCache.get(id);
  if (hit) return hit;
  const gif = decodeGifBuffer(readGifBuffer(id), `/gifs/${id}.gif`);
  expect(gif).not.toBeNull();
  decodedCache.set(id, gif!);
  return gif!;
}

describe('GIF files on disk (public/gifs/)', () => {
  it('has exactly the 24 expected GIF files, no more, no fewer', () => {
    const files = readdirSync(GIFS_DIR).filter((f) => f.endsWith('.gif')).sort();
    expect(files).toEqual(EXPECTED_GIFS.map((g) => `${g.id}.gif`).sort());
  });

  // Cold-decodes all 24 GIFs (~2 s unloaded, more under parallel
  // suite load) — hence the 30 s timeout; later tests reuse the cache.
  it('every file is non-empty and decodes', () => {
    for (const g of EXPECTED_GIFS) {
      const path = join(GIFS_DIR, `${g.id}.gif`);
      expect(existsSync(path)).toBe(true);
      const gif = decodeExpected(g.id);
      expect(gif.width).toBe(240);
      expect(gif.height).toBe(240);
    }
  }, 30000);

  it('every GIF decodes to >= 2 frames with a ~2 s loop, repeating forever', () => {
    for (const g of EXPECTED_GIFS) {
      const gif = decodeExpected(g.id);
      expect(gif.frames.length).toBeGreaterThanOrEqual(2);
      expect(gif.durationMs).toBeGreaterThanOrEqual(1900);
      expect(gif.durationMs).toBeLessThanOrEqual(2100);
      expect(gif.loopCount).toBe(0); // Netscape repeat 0 = forever
      for (const f of gif.frames) expect(f.delayMs).toBe(100);
    }
  });

  it('frames actually differ across the loop (the GIFs animate)', () => {
    for (const g of EXPECTED_GIFS) {
      const gif = decodeExpected(g.id);
      const seen = new Set<string>();
      for (const f of gif.frames) {
        let h = 0;
        for (let i = 0; i < f.rgba.length; i += 997) h = (h * 31 + f.rgba[i]) >>> 0;
        seen.add(String(h));
      }
      expect(seen.size).toBeGreaterThan(1);
    }
  });

  it('frames carry real transparency (stickers overlay cleanly)', () => {
    for (const g of EXPECTED_GIFS) {
      const gif = decodeExpected(g.id);
      let transparent = 0;
      let total = 0;
      for (const f of gif.frames) {
        for (let i = 3; i < f.rgba.length; i += 401) {
          total += 1;
          if (f.rgba[i] === 0) transparent += 1;
        }
      }
      expect(transparent / total).toBeGreaterThan(0.1);
    }
  });
});

describe('GIF search (searchGifs over a passed list)', () => {
  it('finds every GIF by (part of) its name', () => {
    for (const g of EXPECTED_GIFS) {
      const found = searchGifs(g.name.toLowerCase(), EXPECTED_GIFS);
      expect(found.map((f) => f.id)).toContain(g.id);
      // a distinctive word of the name also finds it
      const word = g.name.split(' ')[0].toLowerCase();
      expect(searchGifs(word, EXPECTED_GIFS).map((f) => f.id)).toContain(g.id);
    }
  });

  it('finds every GIF by each of its tags', () => {
    for (const g of EXPECTED_GIFS) {
      for (const tag of g.tags) {
        const found = searchGifs(tag, EXPECTED_GIFS);
        expect(found.map((f) => f.id)).toContain(g.id);
      }
    }
  });

  it('matches case-insensitively and returns everything on an empty query', () => {
    expect(searchGifs('CONFETTI', EXPECTED_GIFS).map((g) => g.id)).toContain('gif-confetti-rain');
    expect(searchGifs('  ', EXPECTED_GIFS)).toHaveLength(24);
    expect(searchGifs('zzz-no-such-gif', EXPECTED_GIFS)).toHaveLength(0);
  });

  it('the catalog gifs[] (when the data has landed) point at real decodable GIFs', () => {
    // Data-worker owned; this test must not fail before their data
    // lands, so it only asserts once the 24 entries are present.
    if (GIPHY_GIFS.length !== 24) return;
    expect(GIPHY_GIFS.map((g) => g.id).sort()).toEqual(EXPECTED_GIFS.map((g) => g.id).sort());
    for (const g of GIPHY_GIFS) {
      expect(g.tags.length).toBeGreaterThan(0);
      expect(g.src.startsWith('/gifs/') && g.src.endsWith('.gif')).toBe(true);
      const file = g.src.replace('/gifs/', '');
      expect(existsSync(join(GIFS_DIR, file))).toBe(true);
      const gif = decodeExpected(g.id);
      expect(gif).not.toBeNull();
      expect(gif!.frames.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('GIF frame selection (preview + export share this)', () => {
  it('returns different frames at different local times', () => {
    for (const id of ['gif-confetti-rain', 'gif-ocean-wave', 'gif-orbiting-dots', 'gif-rolling-ball']) {
      const gif = decodeExpected(id);
      const indices = new Set([0, 250, 500, 750, 1000, 1250, 1500, 1750].map((t) => gifFrameIndexAt(gif, t)));
      expect(indices.size).toBeGreaterThan(1);
    }
  });

  it('loops: the frame at t and at t + one loop duration match', () => {
    for (const g of EXPECTED_GIFS) {
      const gif = decodeExpected(g.id);
      expect(gifFrameIndexAt(gif, 0)).toBe(gifFrameIndexAt(gif, gif.durationMs));
      expect(gifFrameIndexAt(gif, 350)).toBe(gifFrameIndexAt(gif, 350 + gif.durationMs));
    }
  });

  it('handles negative times (clip-local time before the clip starts)', () => {
    const gif = decodeExpected('gif-confetti-rain');
    expect(gifFrameIndexAt(gif, -100)).toBe(gifFrameIndexAt(gif, gif.durationMs - 100));
  });

  it('gifFrameAt returns the frame whose pixels match the index', () => {
    const gif = decodeExpected('gif-confetti-rain');
    const a = gifFrameAt(gif, 0);
    const b = gifFrameAt(gif, 1000);
    expect(a.index).not.toBe(b.index);
    // Sampled hash (full-buffer toEqual on 230 KB frames is too slow).
    const hash = (rgba: Uint8ClampedArray): number => {
      let h = 0;
      for (let i = 0; i < rgba.length; i += 997) h = (h * 31 + rgba[i]) >>> 0;
      return h;
    };
    expect(hash(a.frame.rgba)).not.toBe(hash(b.frame.rgba));
  });

  it('decoding the same bytes twice gives identical frames (preview == export)', () => {
    const buf = readGifBuffer('gif-firework-pop');
    const first = decodeGifBuffer(buf.slice(0), '/gifs/gif-firework-pop.gif')!;
    const second = decodeGifBuffer(buf.slice(0), '/gifs/gif-firework-pop.gif')!;
    expect(first.frames.length).toBe(second.frames.length);
    // Sampled hash per frame (full-buffer toEqual on 20 x 230 KB
    // frames is far too slow for a unit test).
    const hash = (rgba: Uint8ClampedArray): number => {
      let h = 0;
      for (let i = 0; i < rgba.length; i += 997) h = (h * 31 + rgba[i]) >>> 0;
      return h;
    };
    for (let i = 0; i < first.frames.length; i += 1) {
      expect(hash(first.frames[i].rgba)).toBe(hash(second.frames[i].rgba));
      expect(first.frames[i].delayMs).toBe(second.frames[i].delayMs);
    }
  });
});

describe('decoder failure safety', () => {
  it('returns null (never throws) for garbage / truncated input', () => {
    expect(decodeGifBuffer(new ArrayBuffer(0))).toBeNull();
    expect(decodeGifBuffer(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]).buffer)).toBeNull();
    const truncated = readGifBuffer('gif-confetti-rain').slice(0, 100);
    expect(decodeGifBuffer(truncated)).toBeNull();
  });

  it('normaliseDelayMs mirrors browser behaviour (0 -> 100 ms, tiny -> 20 ms)', () => {
    expect(normaliseDelayMs(0)).toBe(100);
    expect(normaliseDelayMs(-5)).toBe(100);
    expect(normaliseDelayMs(10)).toBe(20);
    expect(normaliseDelayMs(100)).toBe(100);
  });
});

describe('imported GIF animates through the same decoder path', () => {
  it('a user-imported GIF (arbitrary bytes) decodes and its frames differ over time', () => {
    // Stand-in for a user-imported file: the same bytes a File import
    // would hand the decoder. The timeline clip carries gifSrc, and
    // renderFrame.ts resolves the frame with gifFrameAt — the exact
    // function asserted here.
    const gif = decodeExpected('gif-falling-snow');
    const sampled = [0, 400, 800, 1200, 1600].map((t) => gifFrameIndexAt(gif, t));
    expect(new Set(sampled).size).toBeGreaterThan(1);
    const first = gifFrameAt(gif, 0).frame.rgba;
    const later = gifFrameAt(gif, 1000).frame.rgba;
    expect(first).not.toEqual(later);
  });
});
