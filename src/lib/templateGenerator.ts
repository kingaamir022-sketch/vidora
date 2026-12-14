/**
 * v1.0.30 — deterministic GENERATED template catalog (user order
 * 2026-12-10: "har effect har ek features ki mukhtalif triqon sy kam
 * sy kam 7 7 7 videos hoh lakin ek dosri sy mukhtalif hon agr total
 * 1000 videos yani template bnny pady to bna na" — every effect and
 * every feature needs at least 7 videos, each different from the
 * others, even if that means 1000+ templates).
 *
 * Hand-writing thousands of template defs in JSON would be a giant
 * checked-in file that nobody can review, so the catalog is a
 * deterministic runtime generator instead: for every item in every
 * feature catalog it emits exactly 7 variants. Same code + same
 * catalogs → same 4,347 templates on every install, no network, no
 * storage. The 60 curated built-ins (src/data/templates.json) stay
 * the curated set alongside; generated templates get
 * `source: 'generated'` and are clearly labelled in the UI.
 *
 * Coverage (verified counts, re-checked by src/test/v130-*):
 *   effects      152 items (14 classic + 138 GLSL)  × 7 = 1,064
 *   transitions   95 items                           × 7 =   665
 *   filters/LUTs  39 items                           × 7 =   273
 *   filter tools   7 items                           × 7 =    49
 *   text anims    46 kinds (47 AnimationKinds minus 'none') × 7 = 322
 *   text presets  78 items                           × 7 =   546
 *   stickers      83 items (49 bases + 24 gifs + 10 shapes) × 7 = 581
 *   AI avatars    24 items                           × 7 =   168
 *   backgrounds   30 items                           × 7 =   210
 *   fonts         40 items                           × 7 =   280
 *   ─────────────────────────────────────────────────────────────
 *   generated total 621 items × 7 = 4,347  (+ 60 built-ins = 4,407; v1.0.34 text anims 46→73)
 *
 * Every variant really uses its feature (the `feature` field drives
 * both the preview in TemplateThumb and the applied project in
 * applyTemplateDef): effect templates bake that effect id into the
 * effect segment, transition templates set that transition on the
 * slot clip and show it mid-flight in the preview, LUT templates
 * attach that LUT to the slot clip, text templates carry that
 * animation/preset on the title clip, sticker/avatar/background
 * templates carry that item, font templates set that font on the
 * title. Nothing here is a title-only relabel.
 *
 * Distinctness is by construction, and asserted by the suite:
 *  - scene kind: flat index g (= 60 built-ins + position) steps by 7
 *    over the 25 kinds, so no two cards within 5 of each other share
 *    a kind (7k mod 25 = 0 only for k a multiple of 25), in flat
 *    order and inside every rows-filtered view. The first few cards
 *    of the Intro/Outro/Promo rows get a small kind shift (see
 *    FIRST_KIND_SHIFTS) so they do not repeat the last built-ins of
 *    those rows either — the shift values were found by simulating
 *    the v1.0.29 assignment and are re-verified by the real suite.
 *  - grade / camera move / sun position / foreground rotate per
 *    variant, so even same-kind repeats read differently.
 *  - no two templates share the same (sceneKind, grade, cameraMove,
 *    feature, title) tuple.
 *
 * Honest limits: the scenes are the same procedural original canvas
 * environments as v1.0.28/v1.0.29 (realScene.ts) — not real footage,
 * no people. A generated template is a starting project, not a
 * finished video: its one media slot still needs the user's own clip.
 */
import { EFFECT_CATALOG, TOOL_EFFECT_DEFS } from './effects';
import { GLSL_EFFECT_CATALOG } from './glslEffects';
import { TRANSITION_TYPES } from './transitions';
import { BUILTIN_LUTS } from './lut';
import { TEXT_STYLE_PRESETS } from './text';
import { animationKindSchema } from '../schema/project';
import { BASE_DESIGNS, GIPHY_GIFS, SHAPE_DEFS } from './stickers';
import { AVATAR_TILES } from './avatars';
import { BACKGROUND_CATALOG } from './backgrounds';
import { FONT_CATALOG } from './fonts';
import {
  SCENE_KINDS,
  type CameraMove,
  type FgStyle,
  type RealSceneKind,
  type SceneGrade,
} from './realScene';
import type { TemplateCategory, TemplateDef, TemplateFeature, TemplateSceneSpec } from './templates';

/** The 14 template categories (same list as TEMPLATE_CATEGORIES in
 *  templates.ts — duplicated here so this module has no runtime
 *  import from templates.ts; the suite asserts the two agree). */
export const GENERATED_CATEGORIES: TemplateCategory[] = [
  'Intro', 'Outro', 'Social', 'Promo', 'Vlog', 'AI', 'Meme', 'School',
  'Travel', 'Anniversary', 'Fashion', 'Sports', 'Motivation', 'Lyrics',
];

export const GENERATED_VARIANTS_PER_ITEM = 7;
/** Built-ins come first in flat catalog order (see templates.ts). */
export const GENERATED_FLAT_OFFSET = 60;

const GRADES: SceneGrade[] = ['warm', 'teal', 'cool', 'violet'];
const CAMS: CameraMove[] = ['push', 'pull', 'panL', 'panR'];
const FGS: FgStyle[] = ['foliage', 'bokeh', 'sparse'];

export const SCENE_KIND_LABELS: Record<RealSceneKind, string> = {
  valley: 'Valley Lake',
  cityNight: 'City Night',
  ocean: 'Ocean Sunset',
  mist: 'Misty Mountains',
  neon: 'Neon Rain',
  desert: 'Desert Dunes',
  forest: 'Forest Light',
  snowPeaks: 'Snowy Peaks',
  autumnRoad: 'Autumn Road',
  tropicalBeach: 'Tropical Beach',
  cityRain: 'City Rain',
  canyon: 'Canyon',
  waterfall: 'Waterfall',
  lavender: 'Lavender Field',
  aurora: 'Aurora Night',
  starryDesert: 'Starry Desert',
  foggyBridge: 'Foggy Bridge',
  lighthouse: 'Lighthouse Coast',
  riceTerraces: 'Rice Terraces',
  cherryBlossom: 'Cherry Blossom',
  balloons: 'Hot-Air Balloons',
  marketDusk: 'Market Dusk',
  rooftop: 'Rooftop Sunset',
  iceCave: 'Ice Cave',
  volcano: 'Volcano Glow',
};
const GRADE_LABELS: Record<SceneGrade, string> = { warm: 'Warm', teal: 'Teal', cool: 'Cool', violet: 'Violet' };
const CAM_LABELS: Record<CameraMove, string> = { push: 'Push-in', pull: 'Pull-back', panL: 'Pan left', panR: 'Pan right' };

/**
 * Kind shifts for the first cards of a rows-filtered view, so a
 * generated card never repeats the kind of the last built-ins of its
 * row (v1.0.29 neighbour rule, window 5). Indexed by category, then
 * position-in-category (0..4). The values were found against the REAL
 * built-in assignment (templateScene) and are re-verified by the
 * suite — a hand simulation of the v1.0.29 assignment diverged from
 * the real one, so these numbers come from the measured tails:
 *  - Intro pos 2 +5: base 'foggyBridge' repeats 'logo-reveal-spin';
 *    pos 4 +1: base 'waterfall' repeats 'logo-reveal-glow'.
 *  - Outro pos 2 +5, pos 3 +1: same pattern on the Outro tail.
 *  - Promo pos 0 +5: base 'foggyBridge' is fine for the row tail but
 *    +1/+2/+3 collide with the flat tail / the Promo tail / the
 *    School pos-0 card; pos 1 +1: base 'aurora' repeats the built-in
 *    Promo card 3 places back ('launch-teaser').
 *  - Sports pos 3 +5: base 'foggyBridge' repeats 'workout-vlog'.
 *  - Anniversary pos 1 +1: base 'forest' repeats 'anniversary-card'.
 * A shift of +1/+5 keeps the flat window safe too (flat neighbours
 * sit at kind ±7k, never ±1/±5 — verified by the suite against the
 * real catalogs, not just this comment).
 */
const FIRST_KIND_SHIFTS: Partial<Record<TemplateCategory, number[]>> = {
  Intro: [0, 0, 5, 0, 1],
  Outro: [0, 0, 5, 1, 0],
  Promo: [5, 1, 0, 0, 0],
  Sports: [0, 0, 0, 5, 0],
  Anniversary: [0, 1, 0, 0, 0],
};

function hashOf(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h;
}

const TEXT_ANIM_KINDS: string[] = animationKindSchema.options.filter((k) => k !== 'none');
const TITLE_ANIM_IN = ['letters-pop', 'letters-rise', 'wipe-right', 'zoom-in', 'bounce', 'letters-slide', 'fade'];
const TEXT_LOOP_KINDS = ['pulse', 'float', 'shimmer'];
const SHAPE_FILLS = ['#7C3AED', '#00D9D9', '#FFD34D', '#FF6B6B', '#34D399'];

export type GeneratedGroupKey =
  | 'effect' | 'transition' | 'lut' | 'filter-tool' | 'text-anim'
  | 'text-preset' | 'sticker' | 'avatar' | 'background' | 'font';

export interface GeneratedGroup {
  /** Items in the source catalog. */
  items: number;
  key: GeneratedGroupKey;
  label: string;
  /** Templates generated (items × 7). */
  templates: number;
}

interface FeatureItem {
  /** Feature identity (namespaced for stickers — base 'heart' and
   *  shape 'heart' are different catalog items, so they get different
   *  feature ids; see the stickers group below). */
  id: string;
  /** Display name shown on the card + title clip. */
  label: string;
  /** Raw id inside the source catalog (differs from `id` only for
   *  stickers, where `id` carries the base/gif/shape namespace). */
  ref?: string;
}

function featureItems(): { group: GeneratedGroupKey; items: FeatureItem[]; label: string }[] {
  return [
    {
      group: 'effect',
      items: [
        ...EFFECT_CATALOG.map((d) => ({ id: d.id, label: d.name })),
        ...GLSL_EFFECT_CATALOG.filter((d) => !d.id.startsWith('vx-')).map((d) => ({ id: d.id, label: d.name })),
      ],
      label: 'Effects',
    },
    {
      group: 'transition',
      items: TRANSITION_TYPES.filter((d) => !d.id.startsWith('vx-')).map((d) => ({ id: d.id, label: d.name })),
      label: 'Transitions',
    },
    {
      group: 'lut',
      items: BUILTIN_LUTS.filter((d) => !d.id.startsWith('vx-')).map((d) => ({ id: d.id, label: d.name })),
      label: 'Filters',
    },
    {
      group: 'filter-tool',
      items: TOOL_EFFECT_DEFS.map((d) => ({ id: d.id, label: d.name })),
      label: 'Filter tools',
    },
    {
      group: 'text-anim',
      items: TEXT_ANIM_KINDS.map((k) => ({ id: k, label: k.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) })),
      label: 'Text animations',
    },
    {
      group: 'text-preset',
      items: TEXT_STYLE_PRESETS.filter((p) => !p.id.startsWith('vx-')).map((p) => ({ id: p.id, label: p.style.content || p.id })),
      label: 'Text presets',
    },
    {
      group: 'sticker',
      items: [
        // Namespaced ids: base 'heart' and shape 'heart' are different
        // catalog items (and different templates), so the feature id
        // carries the sub-kind — otherwise two items would share one
        // template id and one feature key.
        ...BASE_DESIGNS.filter((d) => !d.id.startsWith('vx-')).map((d) => ({ id: `base-${d.id}`, label: d.name, ref: d.id })),
        ...GIPHY_GIFS.map((d) => ({ id: `gif-${d.id}`, label: d.name, ref: d.id })),
        ...SHAPE_DEFS.map((d) => ({ id: `shape-${d.id}`, label: d.name, ref: d.id })),
      ],
      label: 'Stickers',
    },
    {
      group: 'avatar',
      items: AVATAR_TILES.map((d) => ({ id: d.id, label: d.name })),
      label: 'AI avatars',
    },
    {
      group: 'background',
      items: BACKGROUND_CATALOG.map((d) => ({ id: d.id, label: d.name })),
      label: 'Backgrounds',
    },
    {
      group: 'font',
      items: FONT_CATALOG.map((d) => ({ id: d.id, label: d.family })),
      label: 'Fonts',
    },
  ];
}

export function generatedGroups(): GeneratedGroup[] {
  return featureItems().map(({ group, items, label }) => ({
    items: items.length,
    key: group,
    label,
    templates: items.length * GENERATED_VARIANTS_PER_ITEM,
  }));
}

export const GENERATED_TEMPLATE_COUNT: number = generatedGroups()
  .reduce((n, g) => n + g.templates, 0);

/** Scene spec for one generated template (flat index over the
 *  generated list only). Pure — same index → same spec. */
export function sceneSpecForGenerated(flatIdx: number, variant: number): TemplateSceneSpec {
  const category = GENERATED_CATEGORIES[flatIdx % GENERATED_CATEGORIES.length];
  const posInCategory = Math.floor(flatIdx / GENERATED_CATEGORIES.length);
  const baseKindIdx = ((GENERATED_FLAT_OFFSET + flatIdx) * GENERATED_VARIANTS_PER_ITEM) % SCENE_KINDS.length;
  const shift = FIRST_KIND_SHIFTS[category]?.[posInCategory] ?? 0;
  const kindIdx = (baseKindIdx + shift) % SCENE_KINDS.length;
  const kind = SCENE_KINDS[kindIdx];
  const kindB = SCENE_KINDS[(kindIdx + 7 + (variant % 5)) % SCENE_KINDS.length];
  return {
    cam: CAMS[(flatIdx * 2 + variant) % CAMS.length],
    fg: FGS[(flatIdx + variant) % FGS.length],
    grade: GRADES[(flatIdx + variant) % GRADES.length],
    kind,
    kindB,
    sunX: 0.24 + ((hashOf(`gen:${flatIdx}:${variant}`) >>> 4) % 100) / 100 * 0.52,
    sunY: 0.26 + ((hashOf(`gen:${flatIdx}:${variant}`) >>> 7) % 100) / 100 * 0.18,
  };
}

function buildOne(
  group: GeneratedGroupKey,
  item: FeatureItem,
  variant: number,
  flatIdx: number,
): TemplateDef {
  const scene = sceneSpecForGenerated(flatIdx, variant);
  const kindLabel = SCENE_KIND_LABELS[scene.kind];
  const duration = 10 + (variant % 3) * 2;
  const category = GENERATED_CATEGORIES[flatIdx % GENERATED_CATEGORIES.length];
  const feature: TemplateFeature = { id: item.id, kind: group, label: item.label };
  // Raw catalog id (stickers carry a base/gif/shape namespace in the
  // feature id; everything else uses the catalog id as-is).
  const rawId = item.ref ?? item.id;
  const titlePreset = TEXT_STYLE_PRESETS[(flatIdx + variant) % TEXT_STYLE_PRESETS.length];
  const titlePresetId = group === 'text-preset' ? item.id : titlePreset.id;
  const fontFamily = group === 'font'
    ? FONT_CATALOG.find((f) => f.id === item.id)?.stack
    : undefined;
  const titleContent = group === 'font' ? item.label : item.label;
  const subtitleContent = group === 'avatar'
    ? `${item.label} · ${kindLabel}`
    : `${kindLabel} · ${GRADE_LABELS[scene.grade]}`;

  const items: TemplateDef['items'] = [];
  if (group === 'background') {
    items.push({ backgroundId: item.id, duration, kind: 'background', start: 0 });
  }
  items.push({
    animationIn: group === 'text-anim' ? item.id : TITLE_ANIM_IN[(flatIdx + variant) % TITLE_ANIM_IN.length],
    animationOut: 'fade',
    content: titleContent,
    duration: Math.min(6, duration - 2),
    kind: 'text',
    motion: group === 'text-anim' ? TEXT_LOOP_KINDS[variant % TEXT_LOOP_KINDS.length] : undefined,
    positionX: 0,
    positionY: [-6, 0, 6][variant % 3],
    presetId: titlePresetId,
    start: 0.5,
  });
  items.push({
    animationIn: 'fade',
    content: subtitleContent,
    duration: Math.min(4, duration - 4),
    kind: 'text',
    positionX: 0,
    positionY: [16, 20, 24][variant % 3],
    presetId: TEXT_STYLE_PRESETS[(flatIdx * 3 + variant) % TEXT_STYLE_PRESETS.length].id,
    start: 1.4,
  });
  if (group === 'sticker') {
    if (SHAPE_DEFS.some((s) => s.id === rawId)) {
      items.push({
        duration: 5,
        fill: SHAPE_FILLS[(flatIdx + variant) % SHAPE_FILLS.length],
        kind: 'shape',
        positionX: [-24, 0, 24][variant % 3],
        positionY: [-14, 0, 14][(variant + 1) % 3],
        scale: 1 + (variant % 3) * 0.15,
        shapeKind: rawId,
        start: 0.5,
      });
    } else if (GIPHY_GIFS.some((g) => g.id === rawId)) {
      items.push({
        duration: 5,
        kind: 'sticker',
        positionX: [-24, 0, 24][variant % 3],
        positionY: [-14, 0, 14][(variant + 1) % 3],
        scale: 1 + (variant % 3) * 0.15,
        start: 0.5,
        stickerId: rawId,
      });
    } else {
      items.push({
        duration: 5,
        kind: 'sticker',
        motion: 'motion-sparkle',
        positionX: [-24, 0, 24][variant % 3],
        positionY: [-14, 0, 14][(variant + 1) % 3],
        scale: 1 + (variant % 3) * 0.15,
        start: 0.5,
        stickerId: rawId,
      });
    }
  } else if (group === 'avatar') {
    items.push({
      duration: 6,
      kind: 'sticker',
      positionX: 0,
      positionY: 0,
      scale: 1.15,
      start: 0.4,
      stickerId: `avatar:${item.id}`,
    });
  }

  const groupLabel = featureItemsLabel(group);
  return {
    category,
    description: `${item.label} — ${groupLabel} template, variant ${variant + 1} of ${GENERATED_VARIANTS_PER_ITEM}. ${kindLabel} scene, ${GRADE_LABELS[scene.grade]} grade, ${CAM_LABELS[scene.cam]} camera.`,
    duration,
    feature,
    featured: false,
    ...(fontFamily ? { fontFamily } : {}),
    id: `gen-${group}-${item.id}-${variant + 1}`,
    items,
    name: `${item.label} · ${kindLabel} ${variant + 1}`,
    ownerName: 'Muhammad Aamir',
    pro: false,
    ratio: variant % 5 === 4 ? '16:9' : '9:16',
    rows: [category],
    scene,
    slots: [{ duration, id: 'gen-slot-1', label: 'Your clip', start: 0 }],
    source: 'generated',
  };
}

function featureItemsLabel(group: GeneratedGroupKey): string {
  switch (group) {
    case 'effect': return 'Effect';
    case 'transition': return 'Transition';
    case 'lut': return 'Filter';
    case 'filter-tool': return 'Filter tool';
    case 'text-anim': return 'Text animation';
    case 'text-preset': return 'Text preset';
    case 'sticker': return 'Sticker';
    case 'avatar': return 'AI avatar';
    case 'background': return 'Background';
    case 'font': return 'Font';
    default: return 'Template';
  }
}

/** Build the full generated catalog (deterministic, pure). */
export function buildGeneratedTemplates(): TemplateDef[] {
  const out: TemplateDef[] = [];
  let flatIdx = 0;
  for (const { group, items } of featureItems()) {
    for (const item of items) {
      for (let v = 0; v < GENERATED_VARIANTS_PER_ITEM; v += 1) {
        out.push(buildOne(group, item, v, flatIdx));
        flatIdx += 1;
      }
    }
  }
  return out;
}
