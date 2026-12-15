import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BUILTIN_LUTS, FEATURED_LUT_IDS, LIFE_SUBCATEGORIES, LUT_CATEGORIES } from '../lib/lut';
import { GIPHY_GIFS, STICKER_PRO_ROWS } from '../lib/stickers';
import { FEATURED_TEMPLATE_IDS, TEMPLATE_CATALOG, templateDef } from '../lib/templates';
import { GLSL_EFFECT_CATALOG } from '../lib/glslEffects';
import { canApplyTransitionAt, TRANSITION_TYPES } from '../lib/transitions';
import { tileSampleSrc } from '../lib/tileThumbs';
import { FILTER_NAV } from '../components/FiltersPanel';
import { STICKER_NAV } from '../components/StickersPanel';
import { BODY_EFFECT_NAV, VIDEO_EFFECT_NAV } from '../components/EffectsPanel';
import { TRANSITION_NAV } from '../components/TransitionsPanel';
import { TEMPLATE_NAV } from '../components/TemplatesPanel';
import type { VidoraProject } from '../schema/project';

const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8');

describe('v1.0.14 CapCut-parity panel round (BUG-CF-094…119)', () => {
  it('CF-094: SubNavGroup headers are teal, collapsible with a "^" chevron, expanded by default for the active group', () => {
    const src = read('src/components/PanelShell.tsx');
    expect(src).toContain('text-[#00D9D9]');
    expect(src).toContain('^');
    expect(src).toContain('aria-expanded');
    expect(src).toContain('active?: boolean');
    expect(src).not.toContain('font-semibold text-[#6E6E6E]');
  });

  it('CF-095 SUPERSEDED v1.0.45: selected sub-nav item is a grey pill with teal text (tiles audit vs CapCut ref)', () => {
    const src = read('src/components/PanelShell.tsx');
    expect(src).toContain("active ? 'bg-[#333333] text-[#00D9D9]'");
  });

  it('CF-096: purple ◆ Pro diamond on Pro tiles + Pro badge on Pro nav items; clicking a Pro item shows the honest note', () => {
    const shell = read('src/components/PanelShell.tsx');
    expect(shell).toContain('◆');
    expect(shell).toContain('ProDiamond');
    expect(shell).toContain('Join Pro to use it in exports');
    expect(shell).not.toContain('no paid tier');
    // Phase 3: Pro nav rows come from the data's `proRows`, never a
    // hard-coded name check; tiles are per-item (`def.pro` / `lut.pro`).
    expect(read('src/components/FiltersPanel.tsx')).toContain('LUT_PRO_ROWS.includes(n)');
    expect(read('src/components/FiltersPanel.tsx')).toContain('lut.pro');
    expect([...STICKER_PRO_ROWS]).toEqual(expect.arrayContaining(['Vision Board', 'Pumpkin Spice']));
    expect(read('src/components/EffectsPanel.tsx')).toContain('GLSL_PRO_ROWS.includes(n)');
    expect(read('src/components/EffectsPanel.tsx')).toContain('def.pro');
    expect(read('src/components/StickersPanel.tsx')).toContain('PRO_NOTE');
    // The old false comment (a ◆ badge "rendered" that was not) is gone.
    expect(read('src/components/StickersPanel.tsx')).not.toContain('with a ◆ badge on');
  });

  it('CF-097: Loading... spinner on category switch for Filters, Transitions, Templates', () => {
    for (const f of ['src/components/FiltersPanel.tsx', 'src/components/TransitionsPanel.tsx', 'src/components/TemplatesPanel.tsx']) {
      expect(read(f)).toContain('PanelLoading');
    }
  });

  it('CF-098: Filters nav has Christmas (Pro) and Mono (between Landscape and Portrait)', () => {
    // Phase 3 reverses the v1.0.14 Mono removal: CapCut #27's rail
    // lists Mono, and 4 mono looks exist.
    // v1.0.45: rail back to CapCut ref order Featured/NEW/Hits/Life/Landscape/Portrait/Mono, extras after.
    expect([...FILTER_NAV]).toEqual(['Featured', 'NEW', 'Hits', 'Life', 'Landscape', 'Portrait', 'Mono', 'Christmas', 'Photo Booth', 'Pet', 'Movies', 'Retro', 'Night', 'Alternative', 'Food']);
    expect(FILTER_NAV.indexOf('Portrait')).toBe(FILTER_NAV.indexOf('Landscape') + 1);
    expect(FILTER_NAV.indexOf('Mono')).toBe(FILTER_NAV.indexOf('Portrait') + 1);
  });

  it('CF-099: Life is an expandable group with the 11 sub-items in CapCut order (Finish, not Fresh)', () => {
    expect([...LIFE_SUBCATEGORIES]).toEqual([
      'Natural', 'Creamy', 'Digital', 'Mobile', 'Film', 'Sundown', 'Beach', 'Action', 'Early 2000s', 'Finish', 'Flash',
    ]);
    const src = read('src/components/FiltersPanel.tsx');
    expect(src).toContain('LIFE_SUBCATEGORIES');
    expect(src).toContain('lifeOpen');
    expect(src).not.toContain('Fresh');
  });

  it('CF-100: LUTs re-curated to CapCut categories; Featured is an explicit curated order, not a first-N slice', () => {
    expect([...LUT_CATEGORIES]).not.toContain('Mono');
    expect([...LUT_CATEGORIES]).not.toContain('Warm');
    for (const lut of BUILTIN_LUTS) {
      expect([...LUT_CATEGORIES]).toContain(lut.category);
    }
    expect(BUILTIN_LUTS.length).toBe(183);
    expect(FEATURED_LUT_IDS.length).toBe(8);
    for (const id of FEATURED_LUT_IDS) {
      expect(BUILTIN_LUTS.some((l) => l.id === id)).toBe(true);
    }
    // Not the first 8 in catalog order.
    expect([...FEATURED_LUT_IDS]).not.toEqual(BUILTIN_LUTS.slice(0, 8).map((l) => l.id));
    // Christmas looks are Pro-badged.
    expect(BUILTIN_LUTS.filter((l) => l.category === 'Christmas').length).toBeGreaterThan(0);
    expect(BUILTIN_LUTS.filter((l) => l.category === 'Christmas').every((l) => l.pro)).toBe(true);
  });

  it('CF-101: exact search placeholders per tab', () => {
    expect(read('src/components/FiltersPanel.tsx')).toContain('People are searching 8k');
    expect(read('src/components/StickersPanel.tsx')).toContain('People are searching follow');
    expect(read('src/components/EffectsPanel.tsx')).toContain('People are searching Retro');
    expect(read('src/components/TransitionsPanel.tsx')).toContain('People are searching terrible zoom');
  });

  it('CF-102: Filters + Effects tiles vary the per-tile sample photo', () => {
    expect(tileSampleSrc('vidora-warm')).toBe(tileSampleSrc('vidora-warm'));
    const seen = new Set(BUILTIN_LUTS.map((l) => tileSampleSrc(l.id)));
    expect(seen.size).toBeGreaterThan(1);
    // v1.0.26: per-tile sample is now a procedural scene seeded by id.
    expect(read('src/components/FiltersPanel.tsx')).toContain('tilePreviewSeed(');
    expect(read('src/components/EffectsPanel.tsx')).toContain('tilePreviewSeed(');
  });

  it('CF-103/104: no Tools group, no Applied tools card, no Import .cube section in Filters; Applied filter card stays', () => {
    const src = read('src/components/FiltersPanel.tsx');
    expect(src).not.toContain('title="Tools"');
    expect(src).not.toContain('aria-label="Applied tools"');
    expect(src).not.toContain('Import a .cube LUT to use as a filter');
    expect(src).toContain('Applied filter');
  });

  it('CF-105: Stickers has a GIPHY group (GIFs + Stickers) with its own "Search GIPHY" box; GIFs are original imagery', () => {
    const src = read('src/components/StickersPanel.tsx');
    expect(src).toContain('GIPHY');
    expect(src).toContain('Search GIPHY');
    expect(src).toContain('GIFs');
    expect(GIPHY_GIFS.length).toBe(24);
    for (const gif of GIPHY_GIFS) {
      expect(gif.src.startsWith('/gifs/')).toBe(true);
      expect(gif.src.endsWith('.gif')).toBe(true);
      expect(gif.tags.length).toBeGreaterThan(0);
    }
  });

  it('CF-106: Sticker categories renamed/added/removed per v15', () => {
    // v1.0.41: full desktop sticker rail (Featured first, evidenced categories after Shapes).
    expect([...STICKER_NAV]).toEqual([
      'Trending', 'Featured', 'Black Friday', 'Christmas', 'Vision Board', 'Classic', 'NEW', 'Animal Meme', 'Plog', 'Cyber', 'Stylish', 'Food', 'Pumpkin Spice', 'Shapes',
      'Basic', 'Love', 'Emoji', 'Reaction', 'Arrow', 'Comic Style', 'Speech Bubble', 'Countdown', 'Overlay', 'Shape', 'Cute', 'Bling', 'Social', 'Decoration', 'Music', 'Sport', '3D', 'Cartoon', 'Animals', 'Birthday', 'Weather', 'Travel', 'Retro', 'Neon', 'Frames', 'Interface', 'Gaming',
    ]);
  });

  it('CF-107: sticker tiles are full-bleed, no 64 cap, no Shapes/Draw/Motion sections below the grid', () => {
    const src = read('src/components/StickersPanel.tsx');
    expect(src).toContain('CapCutTile'); // v1.0.45 square shared tile
    expect(read('src/components/CapCutTile.tsx')).toContain('aspect-square w-full');
    expect(src).not.toContain('h-16 w-16');
    expect(src).not.toContain('Showing 64 of {results.length}');
    expect(src).not.toContain('slice(0, 64)');
    expect(src).not.toContain('Fill colour');
    expect(src).not.toContain('Draw on the preview');
    expect(src).not.toContain('Motion —');
    expect(src).not.toContain('SHAPE_DEFS');
  });

  it('CF-108: Effects categories in CapCut order; Magic cutout renamed; Sale removed', () => {
    // v1.0.41: screenshot order first, then YouTube-evidenced desktop rows.
    expect([...VIDEO_EFFECT_NAV]).toEqual([
      'Trending', 'New Year', 'Classic', 'Magic cutout', 'NEW', 'Hits', 'Intro & Outro', 'Wild Pics', 'Party', 'Motion', '3D', 'Light', 'Edits',
      'Christmas', 'Retro', 'Glitch', 'Distortion', 'Decor', 'Screen', 'Sparkle', 'Texture', 'Comics', 'Split', 'Graffiti', 'Celebrate',
    ]);
    expect([...VIDEO_EFFECT_NAV]).not.toContain('Sale');
    expect([...VIDEO_EFFECT_NAV]).not.toContain('Cutout');
  });

  it('CF-109: Body effects are Trending / Pro / Clone / Glowing lines / Stroke (no Hits); photo-based tiles; honest no-detection note', () => {
    expect([...BODY_EFFECT_NAV]).toEqual(['Trending', 'Pro', 'Clone', 'Glowing lines', 'Stroke', 'Basic', 'Bling', 'Fire', 'Party', 'Lights', 'Dreamy', 'Blur', 'Portrait', 'Background']);
    const src = read('src/components/EffectsPanel.tsx');
    expect(src).toContain('no body-detection engine');
    expect(src).toContain('DeferredTileImg'); // v1.0.45: body + video GLSL tiles share deferred scene thumb
  });

  it('CF-110: Trending / NEW / Hits come from the data rows (no first-12/last-12 slices, no category filter)', () => {
    const src = read('src/components/EffectsPanel.tsx');
    expect(src).not.toContain('GLSL_EFFECT_CATALOG.slice(0, 12)');
    expect(src).not.toContain('GLSL_EFFECT_CATALOG.slice(-12)');
    expect(src).not.toContain("d.category === 'Light'");
    expect(src).toContain('d.rows.video.includes');
    // The data rows reproduce the old slices exactly (Phase 3), plus
    // the Phase 4 (v1.0.19) additions, which extend the rows by design.
    const trending = GLSL_EFFECT_CATALOG.filter((d) => d.rows.video.includes('Trending'));
    expect(trending.map((d) => d.id)).toEqual([
      ...GLSL_EFFECT_CATALOG.slice(0, 12).map((d) => d.id),
      'orbit-rings', 'teal-orange', 'golden-hour',
      'mood-shift', // v1.0.34: pure Colour grade moved Body → Video Trending
    ]);
    const newest = GLSL_EFFECT_CATALOG.filter((d) => d.rows.video.includes('NEW'));
    expect(newest.map((d) => d.id)).toEqual([
      'barrel-bend', 'pinch', 'stretch-warp', 'wobble', 'eight-mm', 'cross-process', 'lomo-pop',
      'polaroid-fade', 'bleach-pass', 'noir-film', 'technicolor-pop', 'zoom-blur', 'motion-trail',
      'ghost-echo', 'shake', 'drift', 'smear', 'spin-blur', 'pulse-zoom', 'flash-zoom',
      'pulse-cross', 'web-zoom', 'ember-drift', 'pixel-sort', 'frost-blue', 'rose-tint',
      'pop-art', 'neon-sign', 'ascii-art', 'vhs-tracking', 'film-burn', 'super-8', 'aurora',
    ]);
    const hits = GLSL_EFFECT_CATALOG.filter((d) => d.rows.video.includes('Hits'));
    expect(hits.map((d) => d.id)).toEqual([
      'glow-halo', 'bloom-soft', 'vignette-soft', 'light-leak', 'sun-rays', 'sparkle-dust',
      'bokeh-dream', 'haze-mist', 'lens-flare', 'star-burst', 'light-cascade', 'diamond-flash',
      'smoke-glitch',
    ]);
  });

  it('CF-111: Transitions nav has Cartoon between Hits and Overlay', () => {
    expect([...TRANSITION_NAV]).toEqual(['Trending', 'Classic', 'NEW', 'Hits', 'Cartoon', 'Overlay', 'Light', 'Camera', 'Blur', 'Basic', 'Mask', 'Slide', 'Glitch', 'Distortion']);
    expect(TRANSITION_NAV.indexOf('Cartoon')).toBe(TRANSITION_NAV.indexOf('Hits') + 1);
    expect(TRANSITION_NAV.indexOf('Overlay')).toBe(TRANSITION_NAV.indexOf('Cartoon') + 1);
  });

  it('CF-112: every transition has a display name (no raw hyphenated id rendered)', () => {
    expect(TRANSITION_TYPES.length).toBe(189);
    for (const t of TRANSITION_TYPES) {
      expect(t.name.length).toBeGreaterThan(0);
      expect(t.name).not.toContain('-');
    }
    const src = read('src/components/TransitionsPanel.tsx');
    expect(src).toContain('name={t.name}'); // v1.0.45 name below tile, CSS truncate
    expect(src).not.toContain('middleTruncate(t.id)');
  });

  it('CF-113: canApplyTransitionAt — only between two consecutive clips on the same track', () => {
    const project = (clips: { duration: number; id: string; start: number }[][]) =>
      ({ tracks: clips.map((cs, i) => ({ clips: cs, id: `track-${i}`, kind: 'video' })) }) as unknown as VidoraProject;
    const two = project([
      [
        { duration: 5, id: 'clip-a', start: 0 },
        { duration: 5, id: 'clip-b', start: 5 },
      ],
    ]);
    expect(canApplyTransitionAt(two, 'clip-b')).toBe(true);
    expect(canApplyTransitionAt(two, 'clip-a')).toBe(false);
    expect(canApplyTransitionAt(two, 'clip-nope')).toBe(false);
    const gapped = project([
      [
        { duration: 5, id: 'clip-a', start: 0 },
        { duration: 5, id: 'clip-b', start: 7 },
      ],
    ]);
    expect(canApplyTransitionAt(gapped, 'clip-b')).toBe(false);
    const otherTrack = project([
      [{ duration: 5, id: 'clip-a', start: 0 }],
      [{ duration: 5, id: 'clip-b', start: 5 }],
    ]);
    expect(canApplyTransitionAt(otherTrack, 'clip-b')).toBe(false);
    expect(read('src/components/TransitionsPanel.tsx')).toContain('touching'); // v1.0.45 join logic inline, same rule
  });

  it('CF-114: no None tile in Transitions; Duration/Direction controls stay', () => {
    const src = read('src/components/TransitionsPanel.tsx');
    expect(src).not.toContain('>None<');
    expect(src).not.toContain('setTransition(null)');
    expect(src).toContain('Duration');
    expect(src).toContain('Direction');
  });

  it('CF-115: Templates nav in CapCut order with the 7 missing categories + Favorites', () => {
    expect([...TEMPLATE_NAV]).toEqual([
      'For you', 'Pro', 'Daily life', 'Selfie', 'Velocity', 'AI', 'Lyrics', 'Meme', 'School life', 'Travel', 'Anniversary', 'Fashion', 'Sports', 'Motivation', 'Intro', 'Outro', 'Promo', 'Gaming', 'Fitness', 'Business', 'Christmas', 'Celebration',
    ]);
    expect(read('src/components/TemplatesPanel.tsx')).toContain("category === 'Favorites'");
  });

  it('CF-116: the AI category is populated with real templates', () => {
    const ai = TEMPLATE_CATALOG.filter((t) => t.category === 'AI');
    expect(ai.length).toBeGreaterThanOrEqual(3);
    for (const t of ai) {
      expect(t.rows).toContain('AI');
      expect(templateDef(t.id)).toBeDefined();
    }
    expect(read('src/components/TemplatesPanel.tsx')).not.toContain('() => false');
  });

  it('CF-117: each Templates dropdown is a single pill with label+value run together', () => {
    for (const f of ['src/components/TemplatesPanel.tsx', 'src/components/home/TemplatesPage.tsx']) {
      const src = read(f);
      expect(src).not.toContain('Orientation:');
      expect(src).not.toContain('Clips:');
      expect(src).not.toContain('Duration:');
    }
    expect(read('src/components/TemplatesPanel.tsx')).toContain('OrientationAll');
  });

  it('CF-118: Featured badge only on the curated Featured set, never the first 3 in list order', () => {
    expect(FEATURED_TEMPLATE_IDS.size).toBe(8);
    const src = read('src/components/TemplatesPanel.tsx');
    expect(src).toContain('FEATURED_TEMPLATE_IDS.has(def.id)');
    expect(src).not.toContain('i < 3');
    // The Home page shares the same set (one source of truth).
    expect(read('src/components/home/TemplatesPage.tsx')).toContain('FEATURED_TEMPLATE_IDS');
  });

  it('CF-119: template rows follow CapCut categories in the data (not the invented Intro/Outro/Promo/Social/Vlog map)', () => {
    const byCategory = (category: string) => TEMPLATE_CATALOG.find((t) => t.category === category)!;
    const inRow = (nav: string, category: string) => byCategory(category).rows.includes(nav);
    expect(inRow('Meme', 'Meme')).toBe(true);
    expect(inRow('School life', 'School')).toBe(true);
    expect(inRow('Travel', 'Travel')).toBe(true);
    expect(inRow('Anniversary', 'Anniversary')).toBe(true);
    expect(inRow('Fashion', 'Fashion')).toBe(true);
    expect(inRow('Sports', 'Sports')).toBe(true);
    expect(inRow('Motivation', 'Motivation')).toBe(true);
    expect(inRow('Lyrics', 'Lyrics')).toBe(true);
    expect(inRow('AI', 'AI')).toBe(true);
    expect(inRow('Daily life', 'Vlog')).toBe(true);
    expect(inRow('Selfie', 'Social')).toBe(true);
    expect(inRow('Velocity', 'Intro')).toBe(true);
    // Cross-checks: a Meme template is not Daily life, an AI template is not Lyrics.
    expect(inRow('Daily life', 'Meme')).toBe(false);
    expect(inRow('Lyrics', 'AI')).toBe(false);
    // Pro is the curated Featured set (featured ⟺ pro).
    expect(templateDef('bold-open')!.pro).toBe(true);
    expect(templateDef('bold-open')!.rows).toContain('Pro');
    expect(byCategory('AI').pro).toBe(false);
    // The panel renders rows from the data, not a filter function.
    expect(read('src/components/TemplatesPanel.tsx')).not.toContain('templateNavFilter');
    expect(read('src/components/TemplatesPanel.tsx')).toContain('t.rows.includes(category)');
  });
});
