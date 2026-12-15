/**
 * v1.0.25 — detect Pro content used in a project (subscription
 * gating). Free users can preview/apply Pro content like CapCut;
 * exporting a project that uses it requires Pro/Ultra.
 *
 * v1.0.45 (tiles round): detection now also covers filters (LUT
 * looks), caption styles and animation presets, which carry the
 * Pro diamond on their tiles. Canonical tileIsPro keys — panels
 * must use the same keys so the diamond the user saw is the item
 * export names: `filter:<lutId>`, `caption:<styleId>`,
 * `animation:<kind>`, `effect:<id>`, `transition:<id>`,
 * `sticker:<id>`, `text:<id>` (explicit catalog Pro wins, else
 * the same ~82% diamond proportion the tile showed).
 * Background / avatar / stock-media / adjustment-preset tiles are
 * not detectable as Pro once applied (they land as plain image /
 * background / adjustment clips), so they are not listed here.
 */
import type { VidoraProject } from '../schema/project';
import { anyEffectDef } from './effects';
import { stickerById } from './stickers';
import { TEXT_STYLE_PRESETS } from './text';
import { transitionDef } from './transitions';
import { BUILTIN_LUTS } from './lut';
import { allCaptionStyles } from './captions';
import { tileIsPro } from './tileLibrary';

const animName = (kind: string) =>
  `${kind.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')} animation`;

export function proContentUsed(project: VidoraProject): string[] {
  const found = new Set<string>();

  // Caption style (project-level): Pro diamond via tileIsPro.
  if (project.captionStyleId) {
    const style = allCaptionStyles().find((s) => s.id === project.captionStyleId);
    if (style && tileIsPro(`caption:${style.id}`)) found.add(`${style.name} captions`);
  }

  for (const track of project.tracks) {
    for (const segment of track.segments ?? []) {
      const def = anyEffectDef(segment.effect.name);
      if (def && tileIsPro(`effect:${def.id}`, def.pro || undefined)) found.add(def.name);
    }
    for (const clip of track.clips) {
      for (const effect of clip.effects ?? []) {
        const def = anyEffectDef(effect.name);
        if (def && tileIsPro(`effect:${def.id}`, def.pro || undefined)) found.add(def.name);
      }
      if (clip.transitionIn) {
        const def = transitionDef(clip.transitionIn.type);
        if (def && tileIsPro(`transition:${def.id}`, def.pro || undefined)) found.add(def.name);
      }
      if (clip.sticker && clip.sticker.category !== 'Backgrounds') {
        const def = stickerById(clip.sticker.id);
        if (def && tileIsPro(`sticker:${def.id}`, def.pro || undefined)) found.add(def.name);
      }
      // v1.0.34: Pro text presets count too (per-tile Pro rule).
      if (clip.textPresetId) {
        const preset = TEXT_STYLE_PRESETS.find((p) => p.id === clip.textPresetId);
        if (preset && tileIsPro(`text:${preset.id}`, preset.pro || undefined)) found.add(preset.name);
      }
      // v1.0.45: filter / LUT looks (explicit Pro flag wins, else
      // the tile diamond proportion — same key as the tile).
      if (clip.lut?.name) {
        const lut = BUILTIN_LUTS.find((l) => l.name === clip.lut?.name);
        if (lut && tileIsPro(`filter:${lut.id}`, lut.pro || undefined)) found.add(`${lut.name} filter`);
      }
      // v1.0.45: animation presets (In / Out / Combo).
      for (const anim of [clip.animationIn, clip.animationOut, clip.animationCombo]) {
        if (anim && anim.kind !== 'none' && tileIsPro(`animation:${anim.kind}`)) {
          found.add(animName(anim.kind));
        }
      }
      // Compound inner clips count as well.
      if (clip.isCompound && clip.compoundTracks) {
        const inner = { ...project, tracks: clip.compoundTracks as unknown as VidoraProject['tracks'] };
        for (const name of proContentUsed(inner)) found.add(name);
      }
    }
  }
  return [...found];
}
