/**
 * v1.0.30 — template video DIVERSITY (user feedback 2026-12-10,
 * with a PC screenshot of the Templates page: "taqrebn sab thek hy
 * lakin mukhtalf honi chahiyin thin apny taqrebn same same video hi
 * use ki hin"). Root cause: only 7 scene kinds in realScene.ts for
 * 60 templates — the valley-lake sunset alone repeated across Quote
 * Reel, Story Promo, Tutorial Reel, Meme Reel, Flash Sale, Our Story,
 * You Are Invited and Download Now, and city-night repeated across
 * Sale Reel / Introducing.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../lib/updater';
import pkg from '../../package.json';
import { SCENE_KINDS, realSceneKind } from '../lib/realScene';
import {
  SCENE_KIND_CAP,
  SCENE_NEIGHBOUR_WINDOW,
  assignTemplateScenes,
  templateScene,
  templateSceneSeed,
} from '../lib/templateScenes';
import { TEMPLATE_CATALOG } from '../lib/templates';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const NEW_KINDS = [
  'snowPeaks', 'autumnRoad', 'tropicalBeach', 'cityRain', 'canyon',
  'waterfall', 'lavender', 'aurora', 'starryDesert', 'foggyBridge',
  'lighthouse', 'riceTerraces', 'cherryBlossom', 'balloons',
  'marketDusk', 'rooftop', 'iceCave', 'volcano',
];

describe('v1.0.30 template video diversity', () => {
  it('realScene ships at least 20 clearly distinct scene kinds', () => {
    expect(SCENE_KINDS.length).toBeGreaterThanOrEqual(20);
    expect(SCENE_KINDS.length).toBe(25);
    for (const kind of ['valley', 'cityNight', 'ocean', 'mist', 'neon', 'desert', 'forest']) {
      expect(SCENE_KINDS).toContain(kind);
    }
    for (const kind of NEW_KINDS) {
      expect(SCENE_KINDS).toContain(kind);
      expect(read('lib/realScene.ts')).toContain(`${kind}: [`); // each kind has its own palette
    }
    // Each new kind has its own scene composition, not just a palette.
    const src = read('lib/realScene.ts');
    // Canyon reads as flat-top mesas, not another sawtooth peak range.
    expect(src).toContain('function mesa');
    expect(src).toContain("kind === 'canyon'");
    expect(src).toContain('mesa(');
    for (const branch of [
      "kind === 'snowPeaks'", "kind === 'autumnRoad'", "kind === 'tropicalBeach'",
      "kind === 'cityRain'", "kind === 'canyon'", "kind === 'waterfall'",
      "kind === 'lavender'", "kind === 'aurora'", "kind === 'starryDesert'",
      "kind === 'foggyBridge'", "kind === 'lighthouse'", "kind === 'riceTerraces'",
      "kind === 'cherryBlossom'", "kind === 'balloons'", "kind === 'marketDusk'",
      "kind === 'rooftop'", "kind === 'iceCave'", "kind === 'volcano'",
    ]) {
      expect(src).toContain(branch);
    }
  });

  it('scene spec parses from the seed (kind/grade/camera/sun/foreground)', () => {
    const seed = 'template:x:kind:aurora:grade:violet:cam:panL:sun:0.30x0.40:fg:bokeh';
    expect(realSceneKind(seed)).toBe('aurora');
    const spec = templateSceneSeed('bold-open', 'a');
    expect(spec).toMatch(/kind:[a-zA-Z]+/);
    expect(spec).toMatch(/grade:(warm|teal|cool|violet)/);
    expect(spec).toMatch(/cam:(push|pull|panL|panR)/);
    expect(spec).toMatch(/sun:0\.\d\dx0\.\d\d/);
    expect(spec).toMatch(/fg:(foliage|bokeh|sparse)/);
    expect(realSceneKind(spec)).toBe(templateScene('bold-open').kind);
    const specB = templateSceneSeed('bold-open', 'b');
    expect(realSceneKind(specB)).toBe(templateScene('bold-open').kindB);
  });

  it('assignment: 60 templates, no adjacent duplicates, kind cap 3', () => {
    expect(TEMPLATE_CATALOG.length).toBe(60);
    const assigned = assignTemplateScenes(TEMPLATE_CATALOG);
    expect(assigned.size).toBe(60);
    const kinds = TEMPLATE_CATALOG.map((t) => assigned.get(t.id)?.kind);
    const kindsB = TEMPLATE_CATALOG.map((t) => assigned.get(t.id)?.kindB);
    // Cap: each kind at most 3 times as an A shot and 3 times as a B shot.
    for (const list of [kinds, kindsB]) {
      const counts = new Map<string, number>();
      for (const k of list) counts.set(k ?? '', (counts.get(k ?? '') ?? 0) + 1);
      expect(counts.size).toBeGreaterThanOrEqual(20);
      for (const [k, n] of counts) {
        expect(n, `kind ${k} used ${n} times (cap ${SCENE_KIND_CAP})`).toBeLessThanOrEqual(SCENE_KIND_CAP);
      }
    }
    // Neighbours: no kind repeats within the previous 5 in flat order —
    // covers same-row (i±1) and same-column (i±2..i±5) at 2/3/4/5 cols.
    expect(SCENE_NEIGHBOUR_WINDOW).toBe(5);
    for (let i = 1; i < kinds.length; i += 1) {
      for (let back = 1; back <= SCENE_NEIGHBOUR_WINDOW && i - back >= 0; back += 1) {
        expect(kinds[i], `templates ${TEMPLATE_CATALOG[i].id} and ${TEMPLATE_CATALOG[i - back].id} (${back} apart) share kind ${kinds[i]}`).not.toBe(kinds[i - back]);
      }
    }
    // Same category page: no kind repeats within the previous 5 of the
    // same category (category pages filter the same catalog order).
    const byCategory = new Map<string, string[]>();
    for (const t of TEMPLATE_CATALOG) {
      const list = byCategory.get(t.category) ?? [];
      list.push(assigned.get(t.id)?.kind ?? '');
      byCategory.set(t.category, list);
    }
    for (const [cat, list] of byCategory) {
      for (let i = 1; i < list.length; i += 1) {
        for (let back = 1; back <= SCENE_NEIGHBOUR_WINDOW && i - back >= 0; back += 1) {
          expect(list[i], `category ${cat}: ${list[i]} repeats ${back} apart`).not.toBe(list[i - back]);
        }
      }
    }
    // Interleaved shots (A0, B0, A1, B1, …): no kind repeats within the
    // previous 5 cards' shots — two cards caught mid-crossfade can't
    // show the same scene, and B never matches a neighbour's A.
    const shots: string[] = [];
    for (let i = 0; i < kinds.length; i += 1) {
      shots.push(kinds[i] ?? '', kindsB[i] ?? '');
    }
    for (let i = 1; i < shots.length; i += 1) {
      for (let back = 1; back <= SCENE_NEIGHBOUR_WINDOW * 2 && i - back >= 0; back += 1) {
        expect(shots[i], `shots ${i} and ${i - back} share kind ${shots[i]}`).not.toBe(shots[i - back]);
      }
    }
  });

  it('shot B is always a different kind from shot A', () => {
    for (const t of TEMPLATE_CATALOG) {
      const s = templateScene(t.id);
      expect(s.kindB).not.toBe(s.kind);
      expect(SCENE_KINDS).toContain(s.kindB);
    }
  });

  it('same-kind repeats still vary (grade/camera/sun/foreground)', () => {
    const byKind = new Map<string, string[]>();
    for (const t of TEMPLATE_CATALOG) {
      const k = templateScene(t.id).kind;
      byKind.set(k, [...(byKind.get(k) ?? []), t.id]);
    }
    for (const [kind, ids] of byKind) {
      if (ids.length < 2) continue;
      const specs = ids.map((id) => templateScene(id));
      const combos = new Set(specs.map((s) => `${s.grade}|${s.cam}|${s.sunX.toFixed(2)}|${s.sunY.toFixed(2)}|${s.fg}`));
      expect(combos.size, `kind ${kind} repeats with identical variation`).toBe(ids.length);
    }
  });

  it('TemplateThumb uses the diverse assignment seeds', () => {
    const thumb = read('components/TemplateThumb.tsx');
    // v1.0.30: the def-based helper — generated defs carry their
    // stored scene spec instead of the hash fallback.
    expect(thumb).toContain('templateSceneSeedFor');
    expect(thumb).toContain("templateSceneSeedFor(def, 'a')");
    expect(thumb).toContain("templateSceneSeedFor(def, 'b')");
    expect(thumb).not.toContain('`template:${def.id}`');
    expect(thumb).toContain('IntersectionObserver');
    expect(thumb).toContain('prefers-reduced-motion');
    expect(thumb).toContain('ownerName');
  });

  it('version pins agree on 1.0.33', () => {
    expect(pkg.version).toBe('1.0.33');
    expect(APP_VERSION).toBe('1.0.33');
    expect(read('components/HelpCenter.tsx')).toContain('What’s new in v1.0.33');
    expect(read('components/HelpCenter.tsx')).toContain('Vexora-Setup-1.0.33.exe');
    expect(read('../audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.33'");
    expect(read('../.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.33');
  });
});
