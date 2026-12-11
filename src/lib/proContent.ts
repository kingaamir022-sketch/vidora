/**
 * v1.0.25 — detect Pro content used in a project (subscription
 * gating). Free users can preview/apply Pro content like CapCut;
 * exporting a project that uses it requires Pro/Ultra.
 */
import type { VidoraProject } from '../schema/project';
import { anyEffectDef } from './effects';
import { stickerById } from './stickers';
import { TEXT_STYLE_PRESETS } from './text';
import { transitionDef } from './transitions';

export function proContentUsed(project: VidoraProject): string[] {
  const found = new Set<string>();
  for (const track of project.tracks) {
    for (const segment of track.segments ?? []) {
      const def = anyEffectDef(segment.effect.name);
      if (def?.pro) found.add(def.name);
    }
    for (const clip of track.clips) {
      for (const effect of clip.effects ?? []) {
        const def = anyEffectDef(effect.name);
        if (def?.pro) found.add(def.name);
      }
      if (clip.transitionIn) {
        const def = transitionDef(clip.transitionIn.type);
        if (def?.pro) found.add(def.name);
      }
      if (clip.sticker && clip.sticker.category !== 'Backgrounds') {
        const def = stickerById(clip.sticker.id);
        if (def?.pro) found.add(def.name);
      }
      // v1.0.34: Pro text presets count too (per-tile Pro rule).
      if (clip.textPresetId) {
        const preset = TEXT_STYLE_PRESETS.find((p) => p.id === clip.textPresetId);
        if (preset?.pro) found.add(preset.name);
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
