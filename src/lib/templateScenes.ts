/**
 * v1.0.29 — template scene DIVERSITY (user feedback 2026-12-10:
 * "mukhtalf honi chahiyin thin … same same video hi use ki hin").
 *
 * The v1.0.28 previews hashed the template id into 1 of 7 scene
 * kinds, so the 60-card Templates grid read as the same video
 * everywhere (the valley-lake sunset alone covered Quote Reel, Story
 * Promo, Tutorial Reel, Meme Reel, Flash Sale, Our Story, You Are
 * Invited and Download Now). This module assigns every template a
 * deterministic scene spec — kind + colour grade + camera move +
 * sun/moon position + foreground style — under hard rules:
 *
 *   1. NO two neighbouring cards share a kind: in flat catalog
 *      order, a kind may not repeat within the previous 5 positions.
 *      The grid is 2 cols (base), 3 (sm), 4 (lg) and 5 (xl, via
 *      .tpl-grid-5), so a 5-wide window covers same-row (i±1) and
 *      same-column (i±2..i±5) neighbours at every width.
 *   2. NO two neighbours on the same category page share a kind: a
 *      kind may not repeat within the previous 5 templates of the
 *      same category (category pages filter the same catalog order).
 *   3. CAP: each of the 25 kinds appears at most 3 times as a shot-A
 *      kind and at most 3 times as a shot-B kind across the 60
 *      built-ins (25 × 3 = 75 ≥ 60), and the greedy pick takes the
 *      least-used allowed kind, so the grid spreads evenly.
 *   4. The mid-loop second shot (scene B) walks the same interleaved
 *      window — B never repeats a kind from the previous 5 cards'
 *      shots either, so two cards caught mid-crossfade can't show the
 *      same scene either, and B is always a different kind from its
 *      own shot A.
 *   5. Even same-kind repeats read differently: grade (warm/teal/
 *      cool/violet), camera (push/pull/panL/panR), sun position and
 *      foreground (foliage/bokeh/sparse) vary per template, all
 *      encoded in the seed realScene.ts parses.
 *
 * The assignment is pure and deterministic: same catalog order →
 * same scenes on every install. Owner-uploaded templates (not in the
 * catalog) fall back to a hash-derived spec, so they still get a
 * varied scene instead of colliding with a neighbour by accident.
 */
import { TEMPLATE_CATALOG, type TemplateDef, type TemplateSceneSpec } from './templates';
import {
  SCENE_KINDS,
  parseSceneSpec,
  type CameraMove,
  type FgStyle,
  type RealSceneKind,
  type SceneGrade,
} from './realScene';

export interface TemplateScene {
  kind: RealSceneKind;
  kindB: RealSceneKind;
  grade: SceneGrade;
  cam: CameraMove;
  sunX: number;
  sunY: number;
  fg: FgStyle;
}

export const SCENE_KIND_CAP = 3;
/**
 * Neighbour window in CARDS: a kind may not repeat within the previous
 * 5 cards in flat order (covers same-row i±1 and same-column i±2..i±5
 * at 2/3/4/5 grid columns) or within the previous 5 cards of the same
 * category. The assignment walks shots interleaved (A0, B0, A1, B1,
 * …), so the shot window is 2 × this value.
 */
export const SCENE_NEIGHBOUR_WINDOW = 5;
const SHOT_WINDOW = SCENE_NEIGHBOUR_WINDOW * 2;

const GRADES: SceneGrade[] = ['warm', 'teal', 'cool', 'violet'];
const CAMS: CameraMove[] = ['push', 'pull', 'panL', 'panR'];
const FGS: FgStyle[] = ['foliage', 'bokeh', 'sparse'];

function hashOf(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h;
}

/** Deterministic per-template variation (grade/cam/sun/fg) from the id. */
export function variationFor(id: string): Pick<TemplateScene, 'grade' | 'cam' | 'sunX' | 'sunY' | 'fg'> {
  const h = hashOf(id);
  return {
    grade: GRADES[h % GRADES.length],
    cam: CAMS[Math.floor(h / GRADES.length) % CAMS.length],
    sunX: 0.24 + ((h >>> 4) % 100) / 100 * 0.52,
    sunY: 0.26 + ((h >>> 7) % 100) / 100 * 0.18,
    fg: FGS[Math.floor(h / (GRADES.length * CAMS.length)) % FGS.length],
  };
}

/**
 * Greedy kind assignment over the given order (catalog order for the
 * built-ins). Shots walk interleaved — A0, B0, A1, B1, … — and each
 * shot takes the least-used allowed kind: no kind repeats within the
 * previous 5 cards (flat order or same category), A and B of one card
 * always differ, and each kind is used at most 3 times as an A shot
 * and 3 times as a B shot. Ties break by hash order so the result is
 * stable and spreads evenly. Falls back to relaxing the window, then
 * the cap, only if no kind is allowed — with 25 kinds and 60
 * templates that never happens (the test asserts the hard rules hold
 * for the real catalog).
 */
export function assignTemplateScenes(
  defs: readonly { id: string; category: string }[],
): Map<string, TemplateScene> {
  const countsA = new Map<RealSceneKind, number>(SCENE_KINDS.map((k) => [k, 0]));
  const countsB = new Map<RealSceneKind, number>(SCENE_KINDS.map((k) => [k, 0]));
  const recentShots: RealSceneKind[] = [];
  const recentByCategory = new Map<string, RealSceneKind[]>();
  const out = new Map<string, TemplateScene>();

  const pickShot = (def: { id: string }, forbidden: Set<RealSceneKind>, counts: Map<RealSceneKind, number>): RealSceneKind => {
    const byUse = [...SCENE_KINDS].sort((a, b) => {
      const d = (counts.get(a) ?? 0) - (counts.get(b) ?? 0);
      return d !== 0 ? d : hashOf(`${def.id}:${a}`) - hashOf(`${def.id}:${b}`);
    });
    return byUse.find((k) => (counts.get(k) ?? 0) < SCENE_KIND_CAP && !forbidden.has(k))
      ?? byUse.find((k) => (counts.get(k) ?? 0) < SCENE_KIND_CAP)
      ?? byUse.find((k) => !forbidden.has(k))
      ?? byUse[0];
  };
  const noteShot = (kind: RealSceneKind, category: string) => {
    recentShots.push(kind);
    if (recentShots.length > SHOT_WINDOW) recentShots.shift();
    const catRecent = recentByCategory.get(category) ?? [];
    catRecent.push(kind);
    if (catRecent.length > SHOT_WINDOW) catRecent.shift();
    recentByCategory.set(category, catRecent);
  };

  for (const def of defs) {
    const catRecent = recentByCategory.get(def.category) ?? [];
    const forbiddenA = new Set<RealSceneKind>([...recentShots, ...catRecent]);
    const kind = pickShot(def, forbiddenA, countsA);
    countsA.set(kind, (countsA.get(kind) ?? 0) + 1);
    noteShot(kind, def.category);

    const forbiddenB = new Set<RealSceneKind>([...recentShots, ...catRecent]);
    const kindB = pickShot(def, forbiddenB, countsB);
    countsB.set(kindB, (countsB.get(kindB) ?? 0) + 1);
    noteShot(kindB, def.category);

    // Same-kind repeats must still read differently: if this
    // template's variation combo collides with an earlier template of
    // the same kind, rotate grade → camera → foreground until unique.
    const variation = variationFor(def.id);
    const comboKey = (v: Pick<TemplateScene, 'grade' | 'cam' | 'sunX' | 'sunY' | 'fg'>) =>
      `${v.grade}|${v.cam}|${v.sunX.toFixed(2)}|${v.sunY.toFixed(2)}|${v.fg}`;
    const usedCombos = new Set<string>();
    for (const other of out.values()) {
      if (other.kind === kind) usedCombos.add(comboKey(other));
    }
    let guard = 0;
    while (usedCombos.has(comboKey(variation)) && guard < 48) {
      guard += 1;
      if (guard % 3 === 1) variation.grade = GRADES[(GRADES.indexOf(variation.grade) + 1) % GRADES.length];
      else if (guard % 3 === 2) variation.cam = CAMS[(CAMS.indexOf(variation.cam) + 1) % CAMS.length];
      else variation.fg = FGS[(FGS.indexOf(variation.fg) + 1) % FGS.length];
    }
    out.set(def.id, { kind, kindB, ...variation });
  }
  return out;
}

let cachedAssignment: Map<string, TemplateScene> | null = null;
function catalogAssignment(): Map<string, TemplateScene> {
  if (!cachedAssignment) cachedAssignment = assignTemplateScenes(TEMPLATE_CATALOG);
  return cachedAssignment;
}

/** The full scene spec for a template id (hash fallback if not built-in). */
export function templateScene(id: string): TemplateScene {
  const assigned = catalogAssignment().get(id);
  if (assigned) return assigned;
  const h = hashOf(id);
  const kind = SCENE_KINDS[h % SCENE_KINDS.length];
  const kindB = SCENE_KINDS[(SCENE_KINDS.indexOf(kind) + 7 + (h % 5)) % SCENE_KINDS.length];
  return { kind, kindB, ...variationFor(id) };
}

/**
 * v1.0.30: the scene spec for a template DEF. Generated templates
 * carry their deterministic spec on the def (templateGenerator.ts);
 * everything else keeps the catalog assignment / hash fallback.
 */
export function sceneForDef(def: Pick<TemplateDef, 'id' | 'scene'>): TemplateScene {
  const s: TemplateSceneSpec | undefined = def.scene;
  if (s) return { cam: s.cam, fg: s.fg, grade: s.grade, kind: s.kind, kindB: s.kindB, sunX: s.sunX, sunY: s.sunY };
  return templateScene(def.id);
}

function specSeed(id: string, shot: 'a' | 'b'): string {
  const s = templateScene(id);
  const kind = shot === 'a' ? s.kind : s.kindB;
  const sunX = shot === 'a' ? s.sunX : 0.24 + ((hashOf(`${id}:b`) >>> 2) % 100) / 100 * 0.52;
  const sunY = shot === 'a' ? s.sunY : 0.26 + ((hashOf(`${id}:b`) >>> 5) % 100) / 100 * 0.18;
  const sun = `${sunX.toFixed(2)}x${sunY.toFixed(2)}`;
  return `template:${id}${shot === 'b' ? ':scene-b' : ''}:kind:${kind}:grade:${s.grade}:cam:${s.cam}:sun:${sun}:fg:${s.fg}`;
}

function specSeedFor(scene: TemplateScene, id: string, shot: 'a' | 'b'): string {
  const kind = shot === 'a' ? scene.kind : scene.kindB;
  const sunX = shot === 'a' ? scene.sunX : 0.24 + ((hashOf(`${id}:b`) >>> 2) % 100) / 100 * 0.52;
  const sunY = shot === 'a' ? scene.sunY : 0.26 + ((hashOf(`${id}:b`) >>> 5) % 100) / 100 * 0.18;
  const sun = `${sunX.toFixed(2)}x${sunY.toFixed(2)}`;
  return `template:${id}${shot === 'b' ? ':scene-b' : ''}:kind:${kind}:grade:${scene.grade}:cam:${scene.cam}:sun:${sun}:fg:${scene.fg}`;
}

/** Seed for shot A (main loop) or shot B (mid-loop crossfade) of a template. */
export function templateSceneSeed(id: string, shot: 'a' | 'b'): string {
  return specSeed(id, shot);
}

/** v1.0.30: seed for a template DEF — generated defs use their
 *  stored scene spec instead of the hash fallback. */
export function templateSceneSeedFor(def: Pick<TemplateDef, 'id' | 'scene'>, shot: 'a' | 'b'): string {
  return specSeedFor(sceneForDef(def), def.id, shot);
}

/** The scene kind a seed string resolves to (parses the encoded spec). */
export function sceneKindOfSeed(seed: string): RealSceneKind | undefined {
  return parseSceneSpec(seed).kind;
}
