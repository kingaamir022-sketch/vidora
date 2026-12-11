/**
 * Original project templates (Phase 5, SPEC N — N-TEMPLATES).
 * 46 templates built only from Vexora's own assets: original text
 * presets, original stickers/shapes, procedural backgrounds, and named
 * media slots. Using a template always creates a NEW project — it never
 * overwrites the current one. A slot with no media shows its label on
 * the canvas (the preview draws a media-less clip's name).
 *
 * The catalog lives in src/data/templates.json (Phase 3). `featured`
 * is the curated Featured set (one source of truth for the editor
 * panel and the Home Templates page); `pro` is the ◆ Pro badge
 * (featured ⟺ pro — see docs/behavior/P3-PRO.md); `rows` is the
 * CapCut row assignment. Every item reference (text preset, sticker,
 * background) is checked at load by `assertTemplateReferences` —
 * a dangling reference throws instead of silently dropping the item.
 */

import { clipSchema, newId, type AspectRatio, type Clip, type TransitionType, type VidoraProject } from '../schema/project';
import { TEXT_STYLE_PRESETS } from './text';
import { avatarTileById, avatarTileSvgMarkup } from './avatars';
import { backgroundDef, BACKGROUND_CATALOG } from './backgrounds';
import { builtinLutById } from './lut';
import { GIPHY_GIFS, STICKER_CATALOG, shapeSvg, stickerById, type StickerDef } from './stickers';
import { buildGeneratedTemplates } from './templateGenerator';
import type { CameraMove, FgStyle, RealSceneKind, SceneGrade } from './realScene';
import templatesJson from '../data/templates.json';
import { assertTemplateReferences, loadTemplatesCatalog } from './catalog';

/** Resolve a sticker by full catalog id, or by base design id (first
 * palette variant) — templates name the design, not a palette. */
export function resolveSticker(id: string): StickerDef | undefined {
  return stickerById(id) ?? STICKER_CATALOG.find((s) => s.id.startsWith(`${id}-`));
}

export type TemplateCategory = 'Intro' | 'Outro' | 'Social' | 'Promo' | 'Vlog' | 'AI' | 'Meme' | 'School' | 'Travel' | 'Anniversary' | 'Fashion' | 'Sports' | 'Motivation' | 'Lyrics';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = ['Intro', 'Outro', 'Social', 'Promo', 'Vlog', 'AI', 'Meme', 'School', 'Travel', 'Anniversary', 'Fashion', 'Sports', 'Motivation', 'Lyrics'];

export interface TemplateClipItem {
  animationIn?: string;
  animationOut?: string;
  backgroundId?: string;
  content?: string;
  duration: number;
  fill?: string;
  kind: 'text' | 'sticker' | 'shape' | 'background';
  motion?: string;
  positionX?: number;
  positionY?: number;
  presetId?: string;
  scale?: number;
  shapeKind?: string;
  start: number;
  stickerId?: string;
}

export interface TemplateMediaSlot {
  duration: number;
  id: string;
  label: string;
  start: number;
}

/**
 * v1.0.30 — the feature one generated template showcases. The
 * `feature` drives both the preview (TemplateThumb shows the real
 * effect / transition / LUT / animation / sticker / avatar /
 * background / font) and the applied project (applyTemplateDef bakes
 * it in) — a generated template is never a title-only relabel.
 */
export type GeneratedFeatureKind =
  | 'effect' | 'transition' | 'lut' | 'filter-tool' | 'text-anim'
  | 'text-preset' | 'sticker' | 'avatar' | 'background' | 'font';
export interface TemplateFeature {
  /** Id inside its source catalog (effect id, transition id, …). */
  id: string;
  kind: GeneratedFeatureKind;
  /** Display name of the featured item. */
  label: string;
}

/** v1.0.30 — the deterministic scene spec of one generated template
 *  (same shape as TemplateScene in templateScenes.ts, stored on the
 *  def so the preview needs no hash fallback for generated ids). */
export interface TemplateSceneSpec {
  cam: CameraMove;
  fg: FgStyle;
  grade: SceneGrade;
  kind: RealSceneKind;
  kindB: RealSceneKind;
  sunX: number;
  sunY: number;
}

export interface TemplateDef {
  category: TemplateCategory;
  /** v1.0.27: owner-published templates (CapCut-style creator uploads).
   *  Built-ins are seeded as uploaded by the owner account. */
  ownerName?: string;
  ownerEmailHash?: string;
  publishedAt?: number;
  source?: 'builtin-owner' | 'owner-upload' | 'drive' | 'local' | 'generated';
  description: string;
  duration: number;
  /** The curated Featured set (v1.0.14, BUG-CF-118) — never the
   *  first N cards in list order. */
  featured: boolean;
  /** v1.0.30: the feature this generated template showcases. */
  feature?: TemplateFeature;
  /** v1.0.30: title font for generated font templates. */
  fontFamily?: string;
  id: string;
  items: TemplateClipItem[];
  name: string;
  /** CapCut ◆ Pro badge on the tile (featured ⟺ pro). */
  pro: boolean;
  ratio: AspectRatio;
  /** CapCut row assignment. */
  rows: string[];
  /** v1.0.30: deterministic scene for generated templates. */
  scene?: TemplateSceneSpec;
  slots: TemplateMediaSlot[];
}

const loadedTemplates = loadTemplatesCatalog(templatesJson);

assertTemplateReferences(
  loadedTemplates,
  new Set(TEXT_STYLE_PRESETS.map((p) => p.id)),
  (id) => resolveSticker(id) !== undefined,
  new Set(BACKGROUND_CATALOG.map((b) => b.id)),
);

export const TEMPLATE_CATALOG: TemplateDef[] = loadedTemplates.map((t) => ({
  category: t.category as TemplateCategory,
  ownerName: 'Muhammad Aamir',
  source: 'builtin-owner' as const,
  description: t.description,
  duration: t.duration,
  featured: t.featured,
  id: t.id,
  items: t.items as TemplateClipItem[],
  name: t.name,
  pro: t.pro,
  ratio: t.ratio as AspectRatio,
  rows: t.rows,
  slots: t.slots as TemplateMediaSlot[],
}));

/** v1.0.14 (BUG-CF-118): 'Featured' is this explicit curated set —
//  never the first N cards in list order. Shared by the editor panel
//  and the Home Templates page (one source of truth). Derived from
//  the JSON `featured` flags (Phase 3). */
export const FEATURED_TEMPLATE_IDS = new Set(TEMPLATE_CATALOG.filter((t) => t.featured).map((t) => t.id));

/** v1.0.27: owner-uploaded / Drive-registry templates registered at
 *  runtime so Use template, slot filling and search work exactly like
 *  built-ins. Internal ids/keys are untouched. */
const runtimeTemplates = new Map<string, TemplateDef>();
export function registerRuntimeTemplates(defs: TemplateDef[]): void {
  for (const def of defs) runtimeTemplates.set(def.id, def);
}

/**
 * v1.0.30 — the generated catalog (templateGenerator.ts: 4,158
 * deterministic templates, 7 variants per effect/feature). Built
 * lazily once and cached; the 60 curated built-ins keep their order
 * first, so the flat grid reads curated → generated. TEMPLATE_CATALOG
 * stays exactly the 60 built-ins (the suite pins that).
 */
let generatedCache: TemplateDef[] | null = null;
export function generatedTemplates(): TemplateDef[] {
  if (!generatedCache) generatedCache = buildGeneratedTemplates();
  return generatedCache;
}
const generatedById = (): Map<string, TemplateDef> => {
  const map = new Map<string, TemplateDef>();
  for (const def of generatedTemplates()) map.set(def.id, def);
  return map;
};
let generatedIndex: Map<string, TemplateDef> | null = null;

export function allTemplates(): TemplateDef[] {
  const uploaded = [...runtimeTemplates.values()].filter((t) => !TEMPLATE_CATALOG.some((b) => b.id === t.id));
  return [...uploaded, ...TEMPLATE_CATALOG, ...generatedTemplates()];
}

export function templateDef(id: string): TemplateDef | undefined {
  if (runtimeTemplates.has(id)) return runtimeTemplates.get(id);
  const builtin = TEMPLATE_CATALOG.find((t) => t.id === id);
  if (builtin) return builtin;
  if (!generatedIndex) generatedIndex = generatedById();
  return generatedIndex.get(id);
}

/**
 * Build a new project from a template with the user's own media in the
 * slots (Phase 8, L-TEMPLATES-SLOTS). `slotMedia` maps slot id → media
 * id from the source project. Slots without media keep the Phase 5
 * placeholder behaviour ("▶ label"). The new project keeps the source
 * project's media library so the slot clips have files to play.
 */
export function applyTemplateWithSlots(
  project: VidoraProject,
  templateId: string,
  slotMedia: Record<string, string>,
): VidoraProject | null {
  const def = templateDef(templateId);
  if (!def) return null;
  const next = applyTemplate(project, templateId);
  if (!next) return null;
  next.media = [...project.media];
  const videoTrack = next.tracks.find((t) => t.kind === 'video');
  if (!videoTrack) return next;
  for (const slot of def.slots) {
    const mediaId = slotMedia[slot.id];
    if (!mediaId) continue;
    const media = project.media.find((m) => m.id === mediaId);
    if (!media) continue;
    const clip = videoTrack.clips.find((c) => c.name === `▶ ${slot.label}`);
    if (!clip) continue;
    const isImage = media.kind === 'image' || media.kind === 'gif';
    const dur = isImage ? slot.duration : Math.min(slot.duration, media.duration && media.duration > 0 ? media.duration : slot.duration);
    clip.duration = dur;
    clip.mediaId = media.id;
    clip.name = media.name;
    // BUG-CF-169: a still image has no source length (it stretches
    // freely); real video keeps the true media duration as the cap —
    // never the slot length.
    if (!isImage && media.duration !== undefined && media.duration > 0) clip.sourceDuration = media.duration;
    else delete clip.sourceDuration;
    clip.sourceStart = 0;
    clip.src = media.src;
    clip.type = isImage ? 'image' : 'video';
  }
  return next;
}

export function templatesByCategory(category: TemplateCategory): TemplateDef[] {
  return allTemplates().filter((t) => t.category === category);
}

export function searchTemplates(query: string): TemplateDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return allTemplates();
  return allTemplates().filter((t) => t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
}

function makeClip(partial: Record<string, unknown>): Clip {
  return clipSchema.parse(partial);
}

/**
 * v1.0.25 (P10 additions): CapCut templates arrive with animations,
 * transitions and effects baked in. The audit found Vexora templates
 * mostly flat (no Out, no transitions, no effects, static slots).
 * These deterministic original palettes fill the gaps at apply time —
 * authored item animationIn/motion always win.
 */
const TEXT_IN = ['letters-pop', 'letters-rise', 'letters-wave', 'letters-type', 'wipe-right', 'letters-glitter', 'bounce', 'letters-slide', 'zoom-in', 'letters-fade'];
const TEXT_OUT = ['fade', 'letters-fade', 'slide-down', 'zoom-out', 'letters-drop', 'wipe-left', 'pop', 'letters-zoom'];
const TEXT_LOOP = ['pulse', 'float', 'shimmer', 'wiggle', 'bounce-loop'];
const STICKER_IN = ['pop', 'bounce', 'spin', 'zoom-in', 'flip-x', 'elastic'];
const STICKER_OUT = ['fade', 'pop', 'zoom-out', 'spin'];
const SLOT_TRANSITIONS = ['fade', 'slide', 'zoom', 'wipe', 'flash', 'dissolve', 'push', 'blur', 'circle', 'diamond'];
const SLOT_IN = ['zoom-in', 'slide-right', 'fade', 'slide-up', 'zoom-rotate'];
const TEMPLATE_EFFECTS = ['star-burst', 'sparkle-dust', 'light-sweep', 'glow-halo', 'warm-glow', 'ripple-pond'];
function pick<T>(list: T[], seed: string, index: number): T {
  let h = 0;
  const str = `${seed}:${index}`;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}
function zoomKeyframes(duration: number, from: number, to: number) {
  return [
    { easing: 'linear', id: newId('kf'), property: 'scale', time: 0, value: from },
    { easing: 'linear', id: newId('kf'), property: 'scale', time: Math.max(0.1, duration), value: to },
  ];
}

/**
 * Build a new project from a template (pure). Returns null for an unknown
 * template id. Slots become video clips named after the slot — with no
 * media they show their label on the canvas until footage is dropped in.
 * v1.0.2 (D12.5): items are split by kind across tracks instead of piling
 * on one text track — backgrounds → Video 1, text → Text 1, stickers and
 * shapes → a new Stickers 1 track (only when the template has any).
 */
export function applyTemplate(project: VidoraProject, templateId: string): VidoraProject | null {
  const def = templateDef(templateId);
  if (!def) return null;
  return applyTemplateDef(project, def);
}

export function applyTemplateDef(project: VidoraProject, def: TemplateDef): VidoraProject {
  const videoTrackId = newId('track');
  const textTrackId = newId('track');
  const stickerTrackId = newId('track');
  // v1.0.30: a generated transition template puts ITS transition on
  // the slot clip, and a generated LUT template attaches ITS LUT —
  // the applied project carries the featured item, not a random pick.
  const featureTransition = def.feature?.kind === 'transition' ? (def.feature.id as TransitionType) : undefined;
  const featureLut = def.feature?.kind === 'lut' ? builtinLutById(def.feature.id) : undefined;
  const videoClips: Clip[] = def.slots.map((s, i) =>
    makeClip({
      animationIn: { duration: 0.6, kind: pick(SLOT_IN, def.id, i) },
      animationOut: { duration: 0.4, kind: 'fade' },
      duration: s.duration,
      id: newId('clip'),
      keyframes: zoomKeyframes(s.duration, 1, 1.08),
      ...(featureLut
        ? { lut: { data: featureLut.data, intensity: 1, name: featureLut.name, size: featureLut.size, source: 'builtin' as const } }
        : {}),
      name: `▶ ${s.label}`,
      start: s.start,
      trackId: videoTrackId,
      transitionIn: { direction: 'right', duration: 0.5, type: featureTransition ?? pick(SLOT_TRANSITIONS, def.id, i) },
      type: 'video',
    }),
  );
  const textClips: Clip[] = [];
  const stickerClips: Clip[] = [];
  def.items.forEach((item, itemIndex) => {
    const base = {
      duration: item.duration,
      id: newId('clip'),
      positionX: item.positionX ?? 0,
      positionY: item.positionY ?? 0,
      scale: item.scale ?? 1,
      start: item.start,
    };
    if (item.kind === 'text') {
      const preset = TEXT_STYLE_PRESETS.find((p) => p.id === item.presetId);
      // v1.0.30: a generated font template sets ITS font on the title.
      const style = preset
        ? { ...preset.style, content: item.content ?? preset.style.content, ...(def.fontFamily ? { fontFamily: def.fontFamily } : {}) }
        : undefined;
      if (!style) return;
      textClips.push(makeClip({
        ...base,
        animationIn: { duration: 0.6, kind: (item.animationIn && item.animationIn !== 'none' ? item.animationIn : pick(TEXT_IN, def.id, itemIndex)) as never },
        animationLoop: { duration: 2, kind: (item.motion && item.motion !== 'none' ? item.motion : itemIndex % 2 === 0 ? pick(TEXT_LOOP, def.id, itemIndex) : 'none') as never },
        animationOut: { duration: 0.4, kind: (item.animationOut ?? pick(TEXT_OUT, def.id, itemIndex)) as never },
        name: item.content ?? 'Text',
        text: { content: style.content, style, tts: null },
        trackId: textTrackId,
        type: 'text',
      }));
    } else if (item.kind === 'sticker') {
      // v1.0.30: generated gif templates carry the bundled GIF as an
      // animated sticker clip (gifSrc + src, like addGifClip), and
      // generated avatar templates carry the avatar portrait as a
      // sticker clip with its raw SVG markup (like addStickerClip —
      // the renderer expects SVG markup, not a data URI).
      const gif = GIPHY_GIFS.find((g) => g.id === item.stickerId);
      if (gif) {
        stickerClips.push(makeClip({
          ...base,
          gifSrc: gif.src,
          name: gif.name,
          src: gif.src,
          trackId: stickerTrackId,
          type: 'sticker',
        }));
        return;
      }
      if (item.stickerId?.startsWith('avatar:')) {
        const tile = avatarTileById(item.stickerId.slice('avatar:'.length));
        if (tile) {
          stickerClips.push(makeClip({
            ...base,
            name: tile.name,
            sticker: { category: 'Avatars', id: `avatar-${tile.id}`, kind: 'sticker', svg: avatarTileSvgMarkup(tile.colors[0], tile.colors[1], tile.index) },
            trackId: stickerTrackId,
            type: 'sticker',
          }));
        }
        return;
      }
      const sticker = resolveSticker(item.stickerId ?? '');
      if (!sticker) return;
      stickerClips.push(makeClip({
        ...base,
        animationIn: { duration: 0.5, kind: pick(STICKER_IN, def.id, itemIndex) as never },
        animationLoop: { duration: 2, kind: (item.motion && item.motion !== 'none' ? item.motion : 'motion-sparkle') as never },
        animationOut: { duration: 0.4, kind: pick(STICKER_OUT, def.id, itemIndex) as never },
        name: sticker.name,
        sticker: { category: sticker.category, id: sticker.id, kind: 'sticker', svg: sticker.svg },
        trackId: stickerTrackId,
        type: 'sticker',
      }));
    } else if (item.kind === 'shape') {
      const svg = shapeSvg(item.shapeKind ?? 'circle', item.fill ?? '#7C3AED');
      stickerClips.push(makeClip({
        ...base,
        animationIn: { duration: 0.5, kind: pick(STICKER_IN, def.id, itemIndex) as never },
        animationLoop: { duration: 2, kind: 'pulse' as never },
        animationOut: { duration: 0.4, kind: 'fade' as never },
        name: `Shape ${item.shapeKind ?? ''}`,
        sticker: { category: 'Shapes', id: `shape-${item.shapeKind ?? 'circle'}`, kind: 'shape', svg },
        trackId: stickerTrackId,
        type: 'sticker',
      }));
    } else if (item.kind === 'background') {
      const bg = backgroundDef(item.backgroundId ?? '');
      if (!bg) return;
      videoClips.push(makeClip({
        ...base,
        animationIn: { duration: 0.8, kind: 'fade' as never },
        animationOut: { duration: 0.5, kind: 'fade' as never },
        keyframes: zoomKeyframes(item.duration, 1, 1.06),
        name: bg.name,
        sticker: { category: 'Backgrounds', id: `bg-${bg.id}`, kind: 'sticker', svg: bg.svg },
        trackId: videoTrackId,
        type: 'sticker',
      }));
    }
  });
  // v1.0.25: one baked-in GLSL effect segment over the first video
  // clip, like CapCut templates carrying an effect. It renders in
  // preview and export through the shared segment gating.
  // v1.0.30: a generated effect template bakes ITS effect id, and a
  // generated filter-tool template bakes ITS tool as a 'tool' segment
  // — the applied project carries the featured item, not a random pick.
  const effectTrackId = newId('track');
  const firstVideo = videoClips[0];
  const featureEffectName = def.feature?.kind === 'effect' ? def.feature.id : undefined;
  const featureToolName = def.feature?.kind === 'filter-tool' ? def.feature.id : undefined;
  const effectSegments = firstVideo
    ? [{
        duration: Math.min(2.5, firstVideo.duration),
        effect: { id: newId('fx'), intensity: 0.85, name: featureEffectName ?? featureToolName ?? pick(TEMPLATE_EFFECTS, def.id, 0), params: {} },
        id: newId('seg'),
        kind: (featureToolName ? 'tool' : 'effect') as 'effect' | 'tool',
        start: firstVideo.start,
        targetClipId: firstVideo.id,
        trackId: effectTrackId,
      }]
    : [];
  const tracks = [
    { clips: videoClips, hidden: false, id: videoTrackId, kind: 'video' as const, locked: false, muted: false, name: 'Video 1', segments: [], solo: false, volume: 1 },
    { clips: [], hidden: false, id: newId('track'), kind: 'audio' as const, locked: false, muted: false, name: 'Audio 1', segments: [], solo: false, volume: 1 },
    { clips: textClips, hidden: false, id: textTrackId, kind: 'text' as const, locked: false, muted: false, name: 'Text 1', segments: [], solo: false, volume: 1 },
    ...(stickerClips.length > 0
      ? [{ clips: stickerClips, hidden: false, id: stickerTrackId, kind: 'sticker' as const, locked: false, muted: false, name: 'Stickers 1', segments: [], solo: false, volume: 1 }]
      : []),
    ...(effectSegments.length > 0
      ? [{ clips: [], hidden: false, id: effectTrackId, kind: 'effect' as const, locked: false, muted: false, name: 'Effects', segments: effectSegments, solo: false, volume: 1 }]
      : []),
  ];
  const now = new Date().toISOString();
  return {
    ...structuredClone(project),
    aspectRatio: def.ratio,
    id: newId('project'),
    markers: [],
    media: [],
    name: `${def.name} — ${project.name}`,
    tracks,
    updatedAt: now,
  };
}
