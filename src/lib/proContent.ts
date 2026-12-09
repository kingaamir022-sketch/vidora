/**
 * v1.0.25 — detect Pro content used in a project (subscription
 * gating). Free users can preview/apply Pro content like CapCut;
 * exporting a project that uses it requires Pro/Ultra.
 */
import type { VidoraProject } from '../schema/project';
import { anyEffectDef } from './effects';
import { stickerById } from './stickers';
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
    }
  }
  return [...found];
}
