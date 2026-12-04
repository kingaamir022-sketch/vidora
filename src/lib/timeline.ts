import { newId, type Clip, type Effect, type EffectSegment, type VidoraProject } from '../schema/project';

/** Pure timeline operations (Phase 1, SPEC B + C). All are non-destructive:
 * they return a new project document; source media is never modified. */

export function findClip(project: VidoraProject, clipId: string): { clip: Clip; trackIndex: number; clipIndex: number } | null {
  for (let ti = 0; ti < project.tracks.length; ti += 1) {
    const ci = project.tracks[ti].clips.findIndex((c) => c.id === clipId);
    if (ci >= 0) return { clip: project.tracks[ti].clips[ci], trackIndex: ti, clipIndex: ci };
  }
  return null;
}

export function projectDuration(project: VidoraProject): number {
  let end = 0;
  for (const track of project.tracks) {
    for (const clip of track.clips) end = Math.max(end, clip.start + clip.duration);
  }
  return end;
}

/** Timeline duration of a clip at a new speed: sourceDuration / speed. */
export function durationAtSpeed(sourceDuration: number, speed: number): number {
  return sourceDuration / speed;
}

export function clampSpeed(speed: number): number {
  return Math.min(100, Math.max(0.1, speed));
}

/** One frame at the project frame rate (seconds). */
export function frameDuration(fps: number): number {
  return 1 / Math.max(1, fps);
}

/** Quantize a time to the nearest frame boundary (CapCut Web snaps
 * frame-level; its ruler and timecode are frame-based). */
export function snapToFrame(t: number, fps: number): number {
  return Math.max(0, Math.round(t * Math.max(1, fps)) / Math.max(1, fps));
}

/**
 * Timeline snapping (CapCut Web: frame-level + "Attach" magnet toggle,
 * on by default). With Attach on, a time within 0.25s of a clip edge,
 * the playhead, a marker or 0 snaps to that target; otherwise it
 * quantizes to the nearest frame. With Attach off, the time passes
 * through unchanged.
 */
/**
 * Frame + magnet snapping. Candidates are every clip/segment edge,
 * the playhead, markers and 0. `excludeId` is the id of the object
 * being dragged right now: its OWN edges must not be candidates.
 * Without the exclusion the magnet chases the moving object — each
 * drag step lands within 0.25 s of the object's own current edge and
 * snaps back to it, so the object sticks and ends up ~6 px short of
 * the cursor (v1.0.16: a +72 px segment drag landed at 2.77 s instead
 * of 3.00 s; a +48 px clip drag at 1.77 s instead of 2.00 s).
 */
export function snapTime(t: number, project: VidoraProject, magnetic: boolean, playhead: number, excludeId?: string): number {
  if (!magnetic) return Math.max(0, t);
  const fps = project.fps ?? 30;
  const candidates: number[] = [0, playhead, ...project.markers.map((m) => m.time)];
  for (const track of project.tracks) {
    for (const clip of track.clips) {
      if (clip.id === excludeId) continue;
      candidates.push(clip.start, clip.start + clip.duration);
    }
    // v1.0.16: segment edges are snap targets too (same 0.25 s window).
    for (const seg of track.segments ?? []) {
      if (seg.id === excludeId) continue;
      candidates.push(seg.start, seg.start + seg.duration);
    }
  }
  let best = t;
  let bestDist = 0.25;
  for (const c of candidates) {
    const d = Math.abs(c - t);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  if (best !== t) return Math.max(0, best);
  return snapToFrame(t, fps);
}

/** Every clip id on every track, in track order (Ctrl+A selects all). */
export function allClipIds(project: VidoraProject): string[] {
  const ids: string[] = [];
  for (const track of project.tracks) {
    for (const clip of track.clips) ids.push(clip.id);
  }
  return ids;
}

/** Speed that yields a target timeline duration for a source clip,
 * clamped the way CapCut clamps typed speeds (0.05→0.10x, 200→100x). */
export function speedForDuration(sourceDuration: number, targetDuration: number): number {
  if (targetDuration <= 0) return 100;
  return clampSpeed(sourceDuration / targetDuration);
}

export const SPEED_PRESETS = [0.25, 0.5, 1, 1.5, 2, 4, 8] as const;

export function setClipSpeed(project: VidoraProject, clipId: string, speed: number): VidoraProject {
  const s = clampSpeed(speed);
  return updateClip(project, clipId, (clip) => {
    // BUG-CF-169: never bake a source length onto a free clip — its
    // "source" is just its current length, and persisting it would cap
    // later trims at the length it happened to have when sped up.
    const known = clipSourceLength(project, clip);
    const source = known ?? clip.duration * clip.speed;
    const patch: Partial<Clip> = { duration: durationAtSpeed(source, s), speed: s };
    if (known !== null) patch.sourceDuration = known;
    return patch;
  });
}

/**
 * Clips with no real timed source behind them (text, stickers, shapes,
 * adjustments, still images, and template slots with no media yet).
 * CapCut stretches these to any length — there is no source to run out
 * of — so they are never capped by sourceDuration. (BUG-CF-169)
 */
export function isFreeClip(clip: Clip): boolean {
  if (clip.type === 'text' || clip.type === 'sticker' || clip.type === 'adjustment' || clip.type === 'image') return true;
  return !clip.mediaId;
}

/**
 * True source length (seconds of source media) a clip may draw from,
 * or null when the clip is free or its source length is unknown.
 * NEVER the current timeline duration: trimming must not shrink the
 * cap, or a clip could never be lengthened again (BUG-CF-169).
 */
export function clipSourceLength(project: VidoraProject, clip: Clip): number | null {
  if (isFreeClip(clip)) return null;
  if (clip.sourceDuration !== undefined && clip.sourceDuration > 0) return clip.sourceDuration;
  const media = clip.mediaId ? project.media.find((m) => m.id === clip.mediaId) : undefined;
  if (media?.duration !== undefined && media.duration > 0) return media.duration;
  return null;
}

export function updateClip(
  project: VidoraProject,
  clipId: string,
  patch: Partial<Clip> | ((clip: Clip) => Partial<Clip>),
): VidoraProject {
  return {
    ...project,
    tracks: project.tracks.map((track) => ({
      ...track,
      clips: track.clips.map((clip) => {
        if (clip.id !== clipId) return clip;
        const p = typeof patch === 'function' ? patch(clip) : patch;
        return { ...clip, ...p };
      }),
    })),
  };
}

/** Split a clip at an absolute time (seconds). Returns null if time is outside the clip. */
export function splitClipAt(project: VidoraProject, clipId: string, at: number): VidoraProject | null {
  const found = findClip(project, clipId);
  if (!found) return null;
  const { clip, trackIndex } = found;
  const offset = at - clip.start;
  if (offset <= 0.01 || offset >= clip.duration - 0.01) return null;
  // BUG-CF-169: a free clip has no source length to split — baking one
  // (proportional to the current length) would cap later trims of both
  // halves at the lengths they were split at. Real media splits its
  // true source length proportionally, as before.
  const srcLen = clip.sourceDuration;
  const leftSource = srcLen !== undefined ? srcLen * (offset / clip.duration) : undefined;
  const left: Clip = { ...clip, duration: offset, ...(leftSource !== undefined ? { sourceDuration: leftSource } : {}) };
  const right: Clip = {
    ...clip,
    id: newId('clip'),
    duration: clip.duration - offset,
    name: `${clip.name} (2)`,
    ...(srcLen !== undefined && leftSource !== undefined ? { sourceDuration: srcLen - leftSource } : {}),
    sourceStart: clip.sourceStart + offset * clip.speed,
    start: at,
  };
  const tracks = project.tracks.map((track, ti) => {
    if (ti !== trackIndex) return track;
    const clips = [...track.clips];
    const idx = clips.findIndex((c) => c.id === clipId);
    clips.splice(idx, 1, left, right);
    return { ...track, clips };
  });
  return { ...project, tracks };
}

/**
 * Trim a clip edge. `edge` start/end, `delta` seconds (positive = shrink
 * from start / extend end). Each edge trims INDEPENDENTLY — dragging the
 * start edge moves only the start, dragging the end edge moves only the
 * end (user 2026-12-03). BUG-CF-169: the old end-edge cap fell back to
 * the CURRENT duration when sourceDuration was unset, so a clip could
 * only ever get shorter, never longer again. Free clips (text, sticker,
 * image, adjustment, empty slot) have no source to run out of and are
 * never capped; real media is capped at its ORIGINAL source length
 * minus what the start trim already consumed — never the current
 * duration.
 */
export function trimClip(project: VidoraProject, clipId: string, edge: 'start' | 'end', delta: number): VidoraProject | null {
  const found = findClip(project, clipId);
  if (!found) return null;
  const { clip } = found;
  if (edge === 'start') {
    // Front edge: only the start moves. For real media the start may
    // not pass the source head (max left-extension = sourceStart / speed).
    let d = delta;
    if (!isFreeClip(clip)) {
      const minDelta = -clip.sourceStart / clip.speed;
      if (d < minDelta) d = minDelta;
    }
    const newStart = clip.start + d;
    const newDuration = clip.duration - d;
    if (d === 0 || newDuration < 0.1 || newStart < 0) return null;
    return updateClip(project, clipId, {
      duration: newDuration,
      sourceStart: Math.max(0, clip.sourceStart + d * clip.speed),
      start: newStart,
    });
  }
  // Back edge: only the end moves; the start stays exactly where it was.
  const newDuration = clip.duration + delta;
  if (newDuration < 0.1) return null;
  const sourceCap = clipSourceLength(project, clip);
  if (sourceCap !== null) {
    // Cannot extend past the source media; the cap is the original
    // source length minus what the start trim already consumed.
    const maxDuration = (sourceCap - clip.sourceStart) / clip.speed;
    if (maxDuration < 0.1) return null;
    if (newDuration > maxDuration) {
      return updateClip(project, clipId, { duration: maxDuration });
    }
  }
  return updateClip(project, clipId, { duration: newDuration });
}

export function deleteClip(project: VidoraProject, clipId: string): VidoraProject {
  return {
    ...project,
    tracks: project.tracks.map((t) => ({
      ...t,
      clips: t.clips.filter((c) => c.id !== clipId),
      // v1.0.16: deleting a clip deletes its segments with it (orphan
      // segments would render nothing and could never be selected).
      segments: (t.segments ?? []).filter((s) => s.targetClipId !== clipId),
    })),
  };
}

/** ------------------------------------------------------------------
 * v1.0.16 (GAP-02/03/06) — effect / filter-tool SEGMENTS.
 * A segment lives on an 'effect' track above its target clip and
 * applies its effect ONLY within [start, start + duration).
 * ------------------------------------------------------------------ */

/** Default length of a newly created segment (seconds). ASSUMED — no
 * CapCut source observed the default length; one constant so a live
 * check can overrule it with a single edit (see E-FX-SEGMENT.md). */
export const SEGMENT_DEFAULT_DURATION = 2;
/** Shortest a segment may be trimmed to (same floor as clips). */
export const SEGMENT_MIN_DURATION = 0.1;

/** Find a segment by id. */
export function findSegment(
  project: VidoraProject,
  segmentId: string,
): { segment: EffectSegment; trackIndex: number } | null {
  for (let ti = 0; ti < project.tracks.length; ti += 1) {
    const seg = (project.tracks[ti].segments ?? []).find((s) => s.id === segmentId);
    if (seg) return { segment: seg, trackIndex: ti };
  }
  return null;
}

/** Every segment targeting one clip, in track order. */
export function segmentsForClip(project: VidoraProject, clipId: string): EffectSegment[] {
  const out: EffectSegment[] = [];
  for (const track of project.tracks) {
    for (const seg of track.segments ?? []) if (seg.targetClipId === clipId) out.push(seg);
  }
  return out;
}

/**
 * The segment effects active on a clip at an ABSOLUTE timeline time:
 * the segment's span must cover `time` AND the clip itself must cover
 * `time` (the caller only renders visible clips, so the second half is
 * implied — but the check makes the helper safe to call standalone).
 * Whole-clip `clip.effects` are NOT included here: the renderer adds
 * them separately, so old projects keep rendering exactly as before.
 */
export function activeSegmentEffects(project: VidoraProject, clip: Clip, time: number): Effect[] {
  if (time < clip.start || time >= clip.start + clip.duration) return [];
  const out: Effect[] = [];
  for (const track of project.tracks) {
    if (track.hidden) continue;
    for (const seg of track.segments ?? []) {
      if (seg.targetClipId !== clip.id) continue;
      if (time >= seg.start && time < seg.start + seg.duration) out.push(seg.effect);
    }
  }
  return out;
}

function segmentsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Create a segment for `effect` on `targetClipId`, starting at `start`
 * (already clamped into the clip's span by the caller) for `duration`
 * seconds. Placement: the nearest unlocked 'effect' track ABOVE the
 * target clip's track whose span is free, else a new "Effects N"
 * track inserted directly above the target clip's track. Returns null
 * when the target clip does not exist or the same effect already has
 * an overlapping segment on that clip.
 */
export function addEffectSegment(
  project: VidoraProject,
  opts: { duration: number; effect: Effect; kind: 'effect' | 'tool'; start: number; targetClipId: string },
): { project: VidoraProject; segment: EffectSegment } | null {
  const found = findClip(project, opts.targetClipId);
  if (!found) return null;
  const { clip } = found;
  const start = Math.max(clip.start, Math.min(opts.start, clip.start + clip.duration - SEGMENT_MIN_DURATION));
  const duration = Math.max(
    SEGMENT_MIN_DURATION,
    Math.min(opts.duration, clip.start + clip.duration - start),
  );
  const end = start + duration;
  for (const seg of segmentsForClip(project, clip.id)) {
    if (seg.effect.name === opts.effect.name && segmentsOverlap(start, end, seg.start, seg.start + seg.duration)) {
      return null;
    }
  }
  const targetTrackIndex = found.trackIndex;
  let trackIndex = -1;
  for (let ti = targetTrackIndex - 1; ti >= 0; ti -= 1) {
    const t = project.tracks[ti];
    if (t.kind !== 'effect' || t.locked) continue;
    const clash = (t.segments ?? []).some((s) => segmentsOverlap(start, end, s.start, s.start + s.duration));
    if (!clash) {
      trackIndex = ti;
      break;
    }
  }
  let tracks = project.tracks;
  if (trackIndex < 0) {
    const n = tracks.filter((t) => t.kind === 'effect').length + 1;
    const track = {
      clips: [],
      hidden: false,
      id: newId('track'),
      kind: 'effect' as const,
      locked: false,
      muted: false,
      name: `Effects ${n}`,
      segments: [],
      solo: false,
      volume: 1,
    };
    tracks = [...tracks.slice(0, targetTrackIndex), track, ...tracks.slice(targetTrackIndex)];
    trackIndex = targetTrackIndex;
  }
  const trackId = tracks[trackIndex].id;
  const segment: EffectSegment = {
    duration,
    effect: opts.effect,
    id: newId('seg'),
    kind: opts.kind,
    start,
    targetClipId: clip.id,
    trackId,
  };
  return {
    project: {
      ...project,
      tracks: tracks.map((t, ti) => (ti === trackIndex ? { ...t, segments: [...(t.segments ?? []), segment] } : t)),
    },
    segment,
  };
}

/** Move a segment along its track (clamped to ≥ 0). No overlap guard:
 * segments of different effects may share a span; same-effect overlaps
 * are only refused at creation time. */
export function moveSegment(project: VidoraProject, segmentId: string, newStart: number): VidoraProject | null {
  const found = findSegment(project, segmentId);
  if (!found) return null;
  const start = Math.max(0, newStart);
  return updateSegment(project, segmentId, { start });
}

/**
 * Trim a segment edge. Each edge moves INDEPENDENTLY (same rule as
 * clips): the start edge moves only the start (never below 0, never
 * past end − 0.1 s), the end edge moves only the end (never below
 * start + 0.1 s). The span is NOT clamped to the target clip here —
 * a segment past the clip's end simply stops applying there.
 */
export function trimSegment(
  project: VidoraProject,
  segmentId: string,
  edge: 'start' | 'end',
  delta: number,
): VidoraProject | null {
  const found = findSegment(project, segmentId);
  if (!found) return null;
  const { segment: seg } = found;
  if (edge === 'start') {
    const newStart = Math.max(0, seg.start + delta);
    const newDuration = seg.duration - (newStart - seg.start);
    if (newDuration < SEGMENT_MIN_DURATION) return null;
    return updateSegment(project, segmentId, { duration: newDuration, start: newStart });
  }
  const newDuration = seg.duration + delta;
  if (newDuration < SEGMENT_MIN_DURATION) return null;
  return updateSegment(project, segmentId, { duration: newDuration });
}

/** Patch a segment's fields (start / duration / effect). */
export function updateSegment(
  project: VidoraProject,
  segmentId: string,
  patch: Partial<Pick<EffectSegment, 'duration' | 'effect' | 'start'>>,
): VidoraProject | null {
  const found = findSegment(project, segmentId);
  if (!found) return null;
  return {
    ...project,
    tracks: project.tracks.map((t, ti) =>
      ti === found.trackIndex
        ? { ...t, segments: (t.segments ?? []).map((s) => (s.id === segmentId ? { ...s, ...patch } : s)) }
        : t,
    ),
  };
}

/** Delete a segment. */
export function deleteSegment(project: VidoraProject, segmentId: string): VidoraProject {
  return {
    ...project,
    tracks: project.tracks.map((t) => ({ ...t, segments: (t.segments ?? []).filter((s) => s.id !== segmentId) })),
  };
}

/** Ripple delete: remove the clip and pull later clips on the same track earlier. */
export function rippleDeleteClip(project: VidoraProject, clipId: string): VidoraProject {
  const found = findClip(project, clipId);
  if (!found) return project;
  const { clip, trackIndex } = found;
  return {
    ...project,
    tracks: project.tracks.map((track, ti) => {
      // v1.0.16: the deleted clip's segments go with it. Segments live
      // on the effect track ABOVE the clip, not on the clip's own
      // track, so the filter runs on EVERY track (like deleteClip) —
      // filtering only the clip's track would orphan them.
      const segments = (track.segments ?? []).filter((s) => s.targetClipId !== clipId);
      if (ti !== trackIndex) return { ...track, segments };
      return {
        ...track,
        clips: track.clips
          .filter((c) => c.id !== clipId)
          .map((c) => (c.start > clip.start ? { ...c, start: Math.max(clip.start, c.start - clip.duration) } : c)),
        segments,
      };
    }),
  };
}

export function duplicateClip(project: VidoraProject, clipId: string): VidoraProject | null {
  const found = findClip(project, clipId);
  if (!found) return null;
  const { clip, trackIndex } = found;
  const copy: Clip = { ...clip, id: newId('clip'), name: `${clip.name} copy`, start: clip.start + clip.duration };
  return {
    ...project,
    tracks: project.tracks.map((t, ti) => (ti === trackIndex ? { ...t, clips: [...t.clips, copy] } : t)),
  };
}

export function moveClip(project: VidoraProject, clipId: string, newStart: number, newTrackId?: string): VidoraProject | null {
  const found = findClip(project, clipId);
  if (!found) return null;
  const { clip } = found;
  const targetTrackId = newTrackId ?? clip.trackId;
  const target = project.tracks.find((t) => t.id === targetTrackId);
  if (!target) return null;
  const moved: Clip = { ...clip, start: Math.max(0, newStart), trackId: targetTrackId };
  return {
    ...project,
    tracks: project.tracks.map((t) => {
      if (t.id === clip.trackId && t.id === targetTrackId) {
        return { ...t, clips: t.clips.map((c) => (c.id === clipId ? moved : c)) };
      }
      if (t.id === clip.trackId) return { ...t, clips: t.clips.filter((c) => c.id !== clipId) };
      if (t.id === targetTrackId) return { ...t, clips: [...t.clips, moved] };
      return t;
    }),
  };
}

/** Group clips under one group id (Phase 1 basic grouping). */
export function groupClips(project: VidoraProject, clipIds: string[]): { project: VidoraProject; groupId: string } {
  const groupId = newId('group');
  return {
    groupId,
    project: {
      ...project,
      tracks: project.tracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) => (clipIds.includes(c.id) ? { ...c, groupId } : c)),
      })),
    },
  };
}

export function ungroupClips(project: VidoraProject, groupId: string): VidoraProject {
  return {
    ...project,
    tracks: project.tracks.map((t) => ({
      ...t,
      clips: t.clips.map((c) => (c.groupId === groupId ? { ...c, groupId: undefined } : c)),
    })),
  };
}

/** Merge clips into a compound clip (basic: one clip referencing its parts by id). */
export function makeCompound(project: VidoraProject, clipIds: string[], name: string): VidoraProject | null {
  const clips = clipIds.map((id) => findClip(project, id)?.clip).filter((c): c is Clip => Boolean(c));
  if (clips.length < 2) return null;
  const first = clips[0];
  const compoundId = newId('compound');
  const compound: Clip = {
    ...first,
    compoundId,
    duration: Math.max(...clips.map((c) => c.start + c.duration)) - first.start,
    id: newId('clip'),
    isCompound: true,
    name,
    start: first.start,
  };
  return {
    ...project,
    tracks: project.tracks.map((t) => ({
      ...t,
      clips: [...t.clips.filter((c) => !clipIds.includes(c.id)), ...(t.id === first.trackId ? [compound] : [])],
    })),
  };
}

/**
 * Place an overlay clip (text / sticker / shape / drawing) on a text track.
 * Picks the first unlocked text track where the clip's time range does not
 * overlap an existing clip; otherwise opens a new text track. (BUG-P3-001:
 * every overlay clip used to land on the first text track at the playhead,
 * so clips added at the same time stacked on top of each other and the
 * covered ones could not be clicked to select. CapCut puts overlays on
 * their own tracks.)
 */
export function addClipToTextTrack(project: VidoraProject, clip: Clip): VidoraProject {
  const start = clip.start;
  const end = start + clip.duration;
  const overlaps = (t: { clips: Clip[] }) =>
    t.clips.some((c) => c.start < end && start < c.start + c.duration);
  let track = project.tracks.find((t) => t.kind === 'text' && !t.locked && !overlaps(t));
  let tracks = project.tracks;
  if (!track) {
    track = {
      clips: [],
      hidden: false,
      id: newId('track'),
      kind: 'text',
      locked: false,
      muted: false,
      segments: [],
      name: `Text ${tracks.filter((t) => t.kind === 'text').length + 1}`,
      solo: false,
      volume: 1,
    };
    tracks = [...tracks, track];
  }
  const placed = { ...clip, trackId: track.id };
  return { ...project, tracks: tracks.map((t) => (t.id === track!.id ? { ...t, clips: [...t.clips, placed] } : t)) };
}

/**
 * v1.0.2 (W4, D15): sticker / shape / background / drawing clips go on a
 * 'sticker' track ("Stickers N"), never on a text track — same placement
 * rule as addClipToTextTrack. (Templates already did this in
 * lib/templates.ts; manual adds piled onto "Text 1" and showed up there
 * as a bare initial, e.g. a sticker named "S.".) */
export function addClipToStickerTrack(project: VidoraProject, clip: Clip): VidoraProject {
  const start = clip.start;
  const end = start + clip.duration;
  const overlaps = (t: { clips: Clip[] }) =>
    t.clips.some((c) => c.start < end && start < c.start + c.duration);
  let track = project.tracks.find((t) => t.kind === 'sticker' && !t.locked && !overlaps(t));
  let tracks = project.tracks;
  if (!track) {
    track = {
      clips: [],
      hidden: false,
      id: newId('track'),
      kind: 'sticker',
      locked: false,
      muted: false,
      segments: [],
      name: `Stickers ${tracks.filter((t) => t.kind === 'sticker').length + 1}`,
      solo: false,
      volume: 1,
    };
    tracks = [...tracks, track];
  }
  const placed = { ...clip, trackId: track.id };
  return { ...project, tracks: tracks.map((t) => (t.id === track!.id ? { ...t, clips: [...t.clips, placed] } : t)) };
}

/**
 * Phase 4 (J) — append a clip to the first unlocked audio track where its
 * time range is free, else open a new audio track (same placement rule
 * as addClipToTextTrack, for audio clips).
 */
export function addClipToAudioTrack(project: VidoraProject, clip: Clip): VidoraProject {
  const start = clip.start;
  const end = start + clip.duration;
  const overlaps = (t: { clips: Clip[] }) =>
    t.clips.some((c) => c.start < end && start < c.start + c.duration);
  let track = project.tracks.find((t) => t.kind === 'audio' && !t.locked && !overlaps(t));
  let tracks = project.tracks;
  if (!track) {
    track = {
      clips: [],
      hidden: false,
      id: newId('track'),
      kind: 'audio',
      locked: false,
      muted: false,
      segments: [],
      name: `Audio ${tracks.filter((t) => t.kind === 'audio').length + 1}`,
      solo: false,
      volume: 1,
    };
    tracks = [...tracks, track];
  }
  const placed = { ...clip, trackId: track.id };
  return { ...project, tracks: tracks.map((t) => (t.id === track!.id ? { ...t, clips: [...t.clips, placed] } : t)) };
}

/**
 * Phase 6 (O) — append a video/image clip to the first unlocked video
 * track where its time range is free, else open a new video track (same
 * placement rule as addClipToAudioTrack, for video clips). AI clips and
 * images land at the playhead so a frame/sticker overlay sits over the
 * video under the playhead.
 */
export function addClipToVideoTrack(project: VidoraProject, clip: Clip): VidoraProject {
  const start = clip.start;
  const end = start + clip.duration;
  const overlaps = (t: { clips: Clip[] }) =>
    t.clips.some((c) => c.start < end && start < c.start + c.duration);
  let track = project.tracks.find((t) => t.kind === 'video' && !t.locked && !overlaps(t));
  let tracks = project.tracks;
  if (!track) {
    track = {
      clips: [],
      hidden: false,
      id: newId('track'),
      kind: 'video',
      locked: false,
      muted: false,
      segments: [],
      name: `Video ${tracks.filter((t) => t.kind === 'video').length + 1}`,
      solo: false,
      volume: 1,
    };
    tracks = [...tracks, track];
  }
  const placed = { ...clip, trackId: track.id };
  return { ...project, tracks: tracks.map((t) => (t.id === track!.id ? { ...t, clips: [...t.clips, placed] } : t)) };
}

/**
 * Phase 4 (J-DETACH) — separate a video clip's audio onto its own audio
 * clip. Returns null when the clip is not a video clip, has no audio
 * (no media), or its audio was already separated. The new audio clip
 * copies start/duration/sourceStart/speed/volume and links back via
 * linkedClipId; the video clip is muted and marked audioDetached so its
 * sound does not play twice. One call = one undo step (store commits it).
 */
export function detachAudio(
  project: VidoraProject,
  clipId: string,
): { project: VidoraProject; audioClipId: string } | null {
  const found = findClip(project, clipId);
  if (!found) return null;
  const { clip } = found;
  if (clip.type !== 'video') return null;
  if (clip.audioDetached) return null;
  if (!clip.mediaId && !clip.src) return null;
  const audioClip: Clip = {
    ...clip,
    audioRole: 'voice',
    id: newId('clip'),
    linkedClipId: clip.id,
    name: `${clip.name} (audio)`,
    type: 'audio',
  };
  let next = updateClip(project, clipId, { audioDetached: true, muted: true });
  next = addClipToAudioTrack(next, audioClip);
  return { audioClipId: audioClip.id, project: next };
}

/**
 * Phase 4 (J-BEAT) — split one clip at several absolute times (ascending).
 * Times within 0.1 s of a clip edge are skipped. Returns the new project
 * (unchanged when nothing could be split).
 */
export function splitClipAtTimes(project: VidoraProject, clipId: string, times: number[]): VidoraProject {
  let next = project;
  let currentId = clipId;
  for (const at of [...times].sort((a, b) => a - b)) {
    const found = findClip(next, currentId);
    if (!found) break;
    const { clip } = found;
    if (at <= clip.start + 0.1 || at >= clip.start + clip.duration - 0.1) continue;
    const split = splitClipAt(next, currentId, at);
    if (!split) continue;
    next = split;
    // The right-hand segment starts exactly at `at`.
    const track = next.tracks[found.trackIndex];
    const right = track?.clips.find((c) => c.id !== currentId && Math.abs(c.start - at) < 0.001);
    if (!right) break;
    currentId = right.id;
  }
  return next;
}
