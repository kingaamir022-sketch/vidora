import { defaultAdjustment, newId, trackSchema, type Adjustment, type Clip, type Effect, type EffectSegment, type Track, type VidoraProject } from '../schema/project';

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
export function snapCandidates(project: VidoraProject, playhead: number, excludeId?: string): number[] {
  const candidates: number[] = [0, playhead, ...project.markers.map((m) => m.time)];
  for (const track of project.tracks) {
    for (const clip of track.clips) {
      if (clip.id === excludeId) continue;
      candidates.push(clip.start, clip.start + clip.duration);
      // v1.0.25 (J-BEAT): beat markers are snap targets, like CapCut.
      for (const t of clip.beatMarkers ?? []) candidates.push(clip.start + t);
    }
    // v1.0.16: segment edges are snap targets too (same 0.25 s window).
    for (const seg of track.segments ?? []) {
      if (seg.id === excludeId) continue;
      candidates.push(seg.start, seg.start + seg.duration);
    }
  }
  return candidates;
}

export function snapTime(t: number, project: VidoraProject, magnetic: boolean, playhead: number, excludeId?: string): number {
  if (!magnetic) return Math.max(0, t);
  const fps = project.fps ?? 30;
  const best = snapTarget(t, project, magnetic, playhead, excludeId);
  if (best !== null) return Math.max(0, best);
  return snapToFrame(t, fps);
}

/**
 * v1.0.17 (B-SNAP) — the snap TARGET for a time, or null when no
 * candidate is within the 0.25 s window. The timeline draws the snap
 * line at this time while a drag snap is active (the line's exact
 * CapCut look is ASSUMED — no source observed it; see B-SNAP.md).
 */
export function snapTarget(t: number, project: VidoraProject, magnetic: boolean, playhead: number, excludeId?: string): number | null {
  if (!magnetic) return null;
  let best: number | null = null;
  let bestDist = 0.25;
  for (const c of snapCandidates(project, playhead, excludeId)) {
    const d = Math.abs(c - t);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

/**
 * v1.0.17 (CF-198) — the effective delta for a TRIM drag edge.
 * A trim drag is incremental (the drag origin resets each pointermove),
 * so a snap target that EQUALS the edge's current position zeroes the
 * delta on every move and the edge can never leave the 0.25 s window:
 * a slow trim of an edge that starts exactly on another clip's edge
 * (the common packed-timeline case — clip A's end IS clip B's start)
 * did nothing at all. A no-op snap is ignored: the raw delta is used
 * until the edge gets near a DIFFERENT edge, which still snaps.
 */
export function snapTrimDelta(edgeTime: number, currentEdge: number, target: number | null): number {
  if (target !== null && Math.abs(target - currentEdge) > 0.001) return target - currentEdge;
  return edgeTime - currentEdge;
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
    const newDuration = durationAtSpeed(source, s);
    const patch: Partial<Clip> = {
      // v1.0.25 (J-BEAT): markers scale with the clip so they stay on
      // the same beats at the new speed.
      beatMarkers: (clip.beatMarkers ?? []).map((t) => (clip.duration > 0 ? (t * newDuration) / clip.duration : t)),
      duration: newDuration,
      speed: s,
    };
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
export function splitClipAt(
  project: VidoraProject,
  clipId: string,
  at: number,
  opts?: { linkage?: boolean },
): VidoraProject | null {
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
  // v1.0.25 (J-BEAT): beat markers are clip-local — partition them at
  // the cut; the right half's markers shift by -offset.
  const beats = clip.beatMarkers ?? [];
  const left: Clip = {
    ...clip,
    beatMarkers: beats.filter((t) => t < offset),
    duration: offset,
    ...(leftSource !== undefined ? { sourceDuration: leftSource } : {}),
  };
  const right: Clip = {
    ...clip,
    beatMarkers: beats.filter((t) => t >= offset).map((t) => t - offset),
    id: newId('clip'),
    duration: clip.duration - offset,
    name: `${clip.name} (2)`,
    ...(srcLen !== undefined && leftSource !== undefined ? { sourceDuration: srcLen - leftSource } : {}),
    sourceStart: clip.sourceStart + offset * clip.speed,
    start: at,
  };
  let tracks = project.tracks.map((track, ti) => {
    if (ti !== trackIndex) return track;
    const clips = [...track.clips];
    const idx = clips.findIndex((c) => c.id === clipId);
    clips.splice(idx, 1, left, right);
    return { ...track, clips };
  });
  // v1.0.17 (B-SEGLINK): linked segments follow the split while linkage
  // is on — a segment crossing the cut splits into two halves (each
  // keeps the effect); a segment fully in the right half is retargeted
  // to the new right-half clip id. Linked CLIPS are not split (the
  // cards claim nothing about it — recorded as an ASSUMED gap).
  if (opts?.linkage !== false) {
    tracks = tracks.map((track) => {
      const segments = (track.segments ?? []).flatMap((s) => {
        if (s.targetClipId !== clipId) return [s];
        const segEnd = s.start + s.duration;
        if (segEnd <= at) return [s];
        if (s.start >= at) return [{ ...s, targetClipId: right.id }];
        return [
          { ...s, duration: at - s.start },
          { ...s, duration: segEnd - at, id: newId('seg'), start: at, targetClipId: right.id },
        ];
      });
      return { ...track, segments };
    });
  }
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
export function trimClip(
  project: VidoraProject,
  clipId: string,
  edge: 'start' | 'end',
  delta: number,
  opts?: { linkage?: boolean },
): VidoraProject | null {
  const found = findClip(project, clipId);
  if (!found) return null;
  const { clip } = found;
  // v1.0.17 (B-LINK/B-SEGLINK): the trimmed clip's new span is the
  // anchor for the linked-clamp pass below.
  let patch: { beatMarkers?: number[]; start?: number; duration: number; sourceStart?: number } | null = null;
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
    patch = {
      // v1.0.25 (J-BEAT): markers stay on the same audio — shift by
      // the trim delta and drop any that fall outside the new span.
      beatMarkers: (clip.beatMarkers ?? []).map((t) => t - d).filter((t) => t >= 0 && t <= newDuration),
      duration: newDuration,
      sourceStart: Math.max(0, clip.sourceStart + d * clip.speed),
      start: newStart,
    };
  } else {
    // Back edge: only the end moves; the start stays exactly where it was.
    const newDuration = clip.duration + delta;
    if (newDuration < 0.1) return null;
    const sourceCap = clipSourceLength(project, clip);
    if (sourceCap !== null) {
      // Cannot extend past the source media; the cap is the original
      // source length minus what the start trim already consumed.
      const maxDuration = (sourceCap - clip.sourceStart) / clip.speed;
      if (maxDuration < 0.1) return null;
      const capped = Math.min(newDuration, maxDuration);
      patch = { beatMarkers: (clip.beatMarkers ?? []).filter((t) => t <= capped), duration: capped };
    } else {
      patch = { beatMarkers: (clip.beatMarkers ?? []).filter((t) => t <= newDuration), duration: newDuration };
    }
  }
  const newStart = patch.start ?? clip.start;
  const newEnd = newStart + patch.duration;
  let next = updateClip(project, clipId, patch);
  if (opts?.linkage === false) return next;
  // Linked clips and segments are CLAMPED to the new span: they keep
  // their absolute times (the pictures under them do not move on a
  // trim), so an item sticking out past a new edge is cut back to it
  // and one fully outside the span is removed. A segment that started
  // at the clip's start effectively shifts by the trim delta; shifting
  // the whole segment by the delta instead would move it onto
  // different pictures, so that reading is NOT used (see B-SEGLINK.md).
  for (const f of linkedClipsFor(next, clipId)) {
    next = clampLinkedClipToSpan(next, f, newStart, newEnd);
  }
  for (const seg of linkedSegmentsFor(next, clipId)) {
    next = clampSegmentToSpan(next, seg, newStart, newEnd);
  }
  return next;
}

/**
 * v1.0.17 (B-LINK/B-SEGLINK) — delete a set of clips at once. While
 * linkage is on, linked clips of a deleted clip go with it (BFS, so a
 * linked clip's own followers go too) and every deleted clip's
 * segments go with it (orphan segments would render nothing and
 * could never be selected). With `magnet: true` the main track is
 * packed afterwards when a main-track clip went. `deleteClip` is the
 * single-clip form.
 */
export function deleteClips(
  project: VidoraProject,
  clipIds: string[],
  opts?: { linkage?: boolean; magnet?: boolean },
): VidoraProject {
  const linkage = opts?.linkage !== false;
  const toDelete = new Set<string>(clipIds);
  if (linkage) {
    const queue = [...clipIds];
    while (queue.length > 0) {
      const id = queue.pop()!;
      for (const f of linkedClipsFor(project, id)) {
        if (!toDelete.has(f.id)) {
          toDelete.add(f.id);
          queue.push(f.id);
        }
      }
    }
  }
  let next: VidoraProject = {
    ...project,
    tracks: project.tracks.map((t) => ({
      ...t,
      clips: t.clips.filter((c) => !toDelete.has(c.id)),
      segments: (t.segments ?? []).filter((s) => !toDelete.has(s.targetClipId)),
    })),
  };
  if (opts?.magnet === true) {
    const main = mainTrack(project);
    if (main && [...toDelete].some((id) => main.clips.some((c) => c.id === id))) {
      next = closeGapsOnMainTrack(next, { linkage });
    }
  }
  return next;
}

export function deleteClip(project: VidoraProject, clipId: string, opts?: { linkage?: boolean; magnet?: boolean }): VidoraProject {
  return deleteClips(project, [clipId], opts);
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
  patch: Partial<Pick<EffectSegment, 'duration' | 'effect' | 'linked' | 'start'>>,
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

/** Ripple delete: remove the clip and pull later clips on the same track earlier.
 * v1.0.17 (B-LINK): while linkage is on, linked clips go with it
 * (they are removed from their own tracks; the ripple shift applies
 * only to the deleted clip's own track, as before). */
export function rippleDeleteClip(project: VidoraProject, clipId: string, opts?: { linkage?: boolean }): VidoraProject {
  const found = findClip(project, clipId);
  if (!found) return project;
  const { clip, trackIndex } = found;
  const victims = new Set<string>([clipId]);
  if (opts?.linkage !== false) {
    const queue = [clipId];
    while (queue.length > 0) {
      const id = queue.pop()!;
      for (const f of linkedClipsFor(project, id)) {
        if (!victims.has(f.id)) {
          victims.add(f.id);
          queue.push(f.id);
        }
      }
    }
  }
  return {
    ...project,
    tracks: project.tracks.map((track, ti) => {
      // v1.0.16: the deleted clip's segments go with it. Segments live
      // on the effect track ABOVE the clip, not on the clip's own
      // track, so the filter runs on EVERY track (like deleteClip) —
      // filtering only the clip's track would orphan them.
      const segments = (track.segments ?? []).filter((s) => !victims.has(s.targetClipId));
      if (ti !== trackIndex) return { ...track, clips: track.clips.filter((c) => !victims.has(c.id)), segments };
      return {
        ...track,
        clips: track.clips
          .filter((c) => !victims.has(c.id))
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

/**
 * v1.0.17 (B-LINK/B-SEGLINK) — move several clips at once
 * (multi-select drag), each to its own new start, with their linked
 * clips/segments following by the same delta. Clips on locked tracks
 * do not move, and neither do their followers. Only the FIRST entry
 * may change tracks (newTrackId applies to it); followers stay on
 * their own tracks. A follower that is itself moved directly keeps
 * its own delta (no double move). `moveClip` is the single-clip form.
 */
export function moveClips(
  project: VidoraProject,
  moves: { clipId: string; newStart: number; newTrackId?: string }[],
  opts?: { linkage?: boolean },
): VidoraProject | null {
  if (moves.length === 0) return null;
  const linkage = opts?.linkage !== false;
  const clipDeltas = new Map<string, number>();
  const segDeltas = new Map<string, number>();
  const trackMoves = new Map<string, string>();
  for (const m of moves) {
    const found = findClip(project, m.clipId);
    if (!found) continue;
    if (project.tracks[found.trackIndex].locked) continue;
    clipDeltas.set(m.clipId, Math.max(0, m.newStart) - found.clip.start);
    if (m.newTrackId && m.newTrackId !== found.clip.trackId) trackMoves.set(m.clipId, m.newTrackId);
  }
  if (clipDeltas.size === 0) return null;
  if (linkage) {
    for (const [leaderId, d] of [...clipDeltas.entries()]) {
      for (const f of linkedClipsFor(project, leaderId)) {
        if (clipDeltas.has(f.id)) continue;
        const ft = project.tracks.find((t) => t.id === f.trackId);
        if (ft?.locked) continue;
        clipDeltas.set(f.id, d);
      }
      for (const seg of linkedSegmentsFor(project, leaderId)) {
        const st = project.tracks.find((t) => t.id === seg.trackId);
        if (st?.locked) continue;
        if (!segDeltas.has(seg.id)) segDeltas.set(seg.id, d);
      }
    }
  }
  const updated = new Map<string, Clip>();
  for (const [id, d] of clipDeltas) {
    const found = findClip(project, id);
    if (!found) continue;
    const nt = trackMoves.get(id) ?? found.clip.trackId;
    updated.set(id, { ...found.clip, start: Math.max(0, found.clip.start + d), trackId: nt });
  }
  return {
    ...project,
    tracks: project.tracks.map((t) => {
      const clips = t.clips
        .filter((c) => {
          const u = updated.get(c.id);
          return !u || u.trackId === t.id;
        })
        .map((c) => updated.get(c.id) ?? c)
        .concat([...updated.values()].filter((u) => u.trackId === t.id && !t.clips.some((c) => c.id === u.id)));
      const segments = (t.segments ?? []).map((s) => {
        const d = segDeltas.get(s.id);
        if (d === undefined || t.locked) return s;
        return { ...s, start: Math.max(0, s.start + d) };
      });
      return { ...t, clips, segments };
    }),
  };
}

export function moveClip(
  project: VidoraProject,
  clipId: string,
  newStart: number,
  newTrackId?: string,
  opts?: { linkage?: boolean },
): VidoraProject | null {
  return moveClips(project, [{ clipId, newStart, newTrackId }], opts);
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

/**
 * Merge clips into a compound clip (v1.0.34 compound tabs, B-GROUP).
 * The inner clips are PRESERVED on the compound clip as inner tracks
 * (normalised to start at 0, keeping their track kind/name/segments),
 * so the compound can be opened as its own timeline tab, edited, and
 * broken apart again — nothing is flattened away. The compound clip
 * itself carries no media src: preview/export render the inner
 * timeline recursively (renderFrame.ts).
 */
export function makeCompound(project: VidoraProject, clipIds: string[], name: string): VidoraProject | null {
  const found = clipIds
    .map((id) => findClip(project, id))
    .filter((f): f is NonNullable<typeof f> => Boolean(f));
  if (found.length < 2) return null;
  const clips = found.map((f) => f.clip);
  const minStart = Math.min(...clips.map((c) => c.start));
  const maxEnd = Math.max(...clips.map((c) => c.start + c.duration));
  const earliest = clips.reduce((a, b) => (b.start < a.start ? b : a));
  const innerTracks: Track[] = [];
  for (const track of project.tracks) {
    const inner = track.clips.filter((c) => clipIds.includes(c.id));
    if (inner.length === 0) continue;
    innerTracks.push({
      ...structuredClone(track),
      clips: inner.map((c) => ({ ...structuredClone(c), start: c.start - minStart })),
      segments: (track.segments ?? [])
        .filter((seg) => seg.start + seg.duration > minStart && seg.start < maxEnd)
        .map((seg) => ({ ...structuredClone(seg), start: Math.max(0, seg.start - minStart) })),
    });
  }
  const hasVisual = clips.some((c) => c.type !== 'audio');
  const compound: Clip = {
    ...structuredClone(earliest),
    compoundId: newId('compound'),
    compoundTracks: innerTracks as unknown as Record<string, unknown>[],
    disabled: false,
    duration: maxEnd - minStart,
    groupId: undefined,
    id: newId('clip'),
    isCompound: true,
    linkedClipId: undefined,
    linkedToClipId: undefined,
    name,
    sourceDuration: undefined,
    sourceStart: 0,
    speed: 1,
    speedCurve: 'none',
    src: undefined,
    start: minStart,
    text: undefined,
    sticker: undefined,
    type: hasVisual ? 'video' : 'audio',
  };
  return {
    ...project,
    tracks: project.tracks.map((t) => ({
      ...t,
      clips: [...t.clips.filter((c) => !clipIds.includes(c.id)), ...(t.id === earliest.trackId ? [compound] : [])],
    })),
  };
}

/** Validated inner tracks of a compound clip ([] when absent/invalid). */
export function compoundInnerTracks(clip: Clip): Track[] {
  if (!clip.compoundTracks) return [];
  const parsed = trackSchema.array().safeParse(clip.compoundTracks);
  return parsed.success ? (parsed.data as Track[]) : [];
}

/** Duration a compound's inner tracks span (0 when empty). */
export function compoundInnerDuration(tracks: Track[]): number {
  let end = 0;
  for (const t of tracks) for (const c of t.clips) end = Math.max(end, c.start + c.duration);
  return end;
}

/**
 * Break a compound apart (Alt+Shift+G / menu): inner clips return to
 * the timeline at the compound's start, on tracks of the same kind
 * (created when missing). Returns null for non-compounds and for old
 * compounds with no preserved inner tracks.
 */
export function breakApartCompound(project: VidoraProject, compoundClipId: string): VidoraProject | null {
  const found = findClip(project, compoundClipId);
  if (!found || !found.clip.isCompound) return null;
  const inner = compoundInnerTracks(found.clip);
  if (inner.length === 0) return null;
  const offset = found.clip.start;
  let tracks: Track[] = project.tracks.map((t) => ({
    ...t,
    clips: t.clips.filter((c) => c.id !== compoundClipId),
  }));
  for (const innerTrack of inner) {
    let target = tracks.find((t) => t.kind === innerTrack.kind && t.name === innerTrack.name)
      ?? tracks.find((t) => t.kind === innerTrack.kind && !t.locked);
    if (!target) {
      target = { ...structuredClone(innerTrack), clips: [], id: newId('track'), segments: [] };
      tracks = [...tracks, target];
    }
    const targetId = target.id;
    const restored = innerTrack.clips.map((c) => ({
      ...structuredClone(c),
      id: newId('clip'),
      start: c.start + offset,
      trackId: targetId,
    }));
    const restoredSegments = (innerTrack.segments ?? []).map((seg) => ({
      ...structuredClone(seg),
      id: newId('segment'),
      start: seg.start + offset,
      trackId: targetId,
    }));
    tracks = tracks.map((t) =>
      t.id === targetId
        ? { ...t, clips: [...t.clips, ...restored], segments: [...(t.segments ?? []), ...restoredSegments] }
        : t,
    );
  }
  return { ...project, tracks };
}

/**
 * Every sounding clip with compound inner audio flattened in
 * (offset by the compound's start, deactivated clips skipped).
 * Used by the export mix and preview audio sync so compound audio
 * is heard exactly like top-level audio.
 */
export function flattenSoundingClips(
  project: VidoraProject,
): { clip: Clip; track: Track }[] {
  const out: { clip: Clip; track: Track }[] = [];
  const walk = (tracks: Track[], offset: number, depth: number) => {
    for (const track of tracks) {
      if (track.hidden) continue;
      for (const clip of track.clips) {
        if (clip.disabled) continue;
        if (clip.isCompound && depth < 4) {
          walk(compoundInnerTracks(clip), offset + clip.start, depth + 1);
          continue;
        }
        out.push({ clip: offset === 0 ? clip : { ...clip, start: clip.start + offset }, track });
      }
    }
  };
  walk(project.tracks, 0, 0);
  return out;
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

/** ------------------------------------------------------------------
 * v1.0.17 (Phase 2) — main-track magnet, linked clips/segments,
 * Q/W ripple-trim, Close Gap, split-all, track order, edit points.
 * ------------------------------------------------------------------ */

export type LinkOpts = { linkage?: boolean; magnet?: boolean };

/** The first video track in track order — CapCut's "main track". */
export function mainTrackIndex(project: VidoraProject): number {
  return project.tracks.findIndex((t) => t.kind === 'video');
}

export function mainTrack(project: VidoraProject): Track | null {
  const i = mainTrackIndex(project);
  return i < 0 ? null : project.tracks[i];
}

/** Clips linked to `clipId` while linkage is on: detached audio
 * (linkedClipId) and overlays (linkedToClipId), unless unlinked. */
export function linkedClipsFor(project: VidoraProject, clipId: string): Clip[] {
  const out: Clip[] = [];
  for (const track of project.tracks) {
    for (const clip of track.clips) {
      if (clip.linked === false) continue;
      if (clip.linkedClipId === clipId || clip.linkedToClipId === clipId) out.push(clip);
    }
  }
  return out;
}

/** Effect segments linked to `clipId` (targetClipId), unless unlinked. */
export function linkedSegmentsFor(project: VidoraProject, clipId: string): EffectSegment[] {
  const out: EffectSegment[] = [];
  for (const track of project.tracks) {
    for (const seg of track.segments ?? []) {
      if (seg.linked === false) continue;
      if (seg.targetClipId === clipId) out.push(seg);
    }
  }
  return out;
}

/** The whole linked set a clip belongs to: itself, its leader (the
 * clip it points at via linkedClipId/linkedToClipId), and the
 * leader's followers. Used for linked selection. An unlinked clip
 * (`linked === false`) is a set of one. */
export function linkedSetFor(project: VidoraProject, clipId: string): Clip[] {
  const clip = findClip(project, clipId)?.clip;
  if (!clip) return [];
  if (clip.linked === false) return [clip];
  const leaderId = clip.linkedClipId ?? clip.linkedToClipId;
  const leader = leaderId ? findClip(project, leaderId)?.clip : undefined;
  const root = leader ?? clip;
  const out = [root, ...linkedClipsFor(project, root.id)];
  return [...new Map(out.map((c) => [c.id, c])).values()];
}

/**
 * v1.0.17 (B-MAGNET) — pack the FIRST video track from 0 in time
 * order, so it never keeps gaps while the magnet is on. Linked clips
 * and segments riding on a moved clip shift by the same delta
 * (linkage on, locked tracks exempt). A locked main track is never
 * packed. Returns the project unchanged (same reference) when
 * nothing moves.
 */
export function closeGapsOnMainTrack(project: VidoraProject, opts?: { linkage?: boolean }): VidoraProject {
  const ti = mainTrackIndex(project);
  if (ti < 0) return project;
  const track = project.tracks[ti];
  if (track.locked) return project;
  const ordered = [...track.clips].sort((a, b) => a.start - b.start || (a.id < b.id ? -1 : 1));
  const newStarts = new Map<string, number>();
  let cursor = 0;
  for (const clip of ordered) {
    newStarts.set(clip.id, cursor);
    cursor += clip.duration;
  }
  const moved = new Map<string, number>();
  for (const clip of ordered) {
    const d = (newStarts.get(clip.id) ?? clip.start) - clip.start;
    if (Math.abs(d) > 0.0001) moved.set(clip.id, d);
  }
  if (moved.size === 0) return project;
  const linkage = opts?.linkage !== false;
  const followerDelta = new Map<string, number>();
  if (linkage) {
    for (const [clipId, d] of moved) {
      for (const f of linkedClipsFor(project, clipId)) {
        if (f.trackId === track.id) continue;
        if (!followerDelta.has(f.id)) followerDelta.set(f.id, d);
      }
      for (const seg of linkedSegmentsFor(project, clipId)) {
        const segTrack = project.tracks.find((t) => t.id === seg.trackId);
        if (segTrack?.locked) continue;
        if (!followerDelta.has(`seg:${seg.id}`)) followerDelta.set(`seg:${seg.id}`, d);
      }
    }
  }
  return {
    ...project,
    tracks: project.tracks.map((t) => {
      const clips = t.clips.map((c) => {
        if (t.id === track.id && moved.has(c.id)) return { ...c, start: newStarts.get(c.id)! };
        const fd = followerDelta.get(c.id);
        if (fd !== undefined && !t.locked) return { ...c, start: Math.max(0, c.start + fd) };
        return c;
      });
      const segments = (t.segments ?? []).map((s) => {
        const d = followerDelta.get(`seg:${s.id}`);
        if (d === undefined || t.locked) return s;
        return { ...s, start: Math.max(0, s.start + d) };
      });
      return { ...t, clips, segments };
    }),
  };
}

/** Clamp a linked clip into [spanStart, spanEnd); remove it when the
 * remaining span would be under 0.1 s. Trims use trimClip so
 * sourceStart advances correctly for real media. */
function clampLinkedClipToSpan(project: VidoraProject, clip: Clip, spanStart: number, spanEnd: number): VidoraProject {
  let next = project;
  let cur = findClip(next, clip.id)?.clip;
  if (!cur) return next;
  if (cur.start + cur.duration <= spanStart || cur.start >= spanEnd) {
    return deleteClip(next, cur.id, { linkage: false });
  }
  if (cur.start < spanStart) {
    const trimmed = trimClip(next, cur.id, 'start', spanStart - cur.start, { linkage: false });
    if (trimmed) next = trimmed;
    cur = findClip(next, cur.id)?.clip;
    if (!cur) return next;
  }
  if (cur.start + cur.duration > spanEnd) {
    const trimmed = trimClip(next, cur.id, 'end', spanEnd - (cur.start + cur.duration), { linkage: false });
    if (trimmed) next = trimmed;
  }
  cur = findClip(next, cur.id)?.clip;
  if (cur && cur.duration < 0.1) return deleteClip(next, cur.id, { linkage: false });
  return next;
}

/** Clamp a linked segment into [spanStart, spanEnd); remove it when
 * the remaining span would be under the segment minimum. */
function clampSegmentToSpan(project: VidoraProject, seg: EffectSegment, spanStart: number, spanEnd: number): VidoraProject {
  let next = project;
  let cur = findSegment(next, seg.id)?.segment;
  if (!cur) return next;
  if (cur.start + cur.duration <= spanStart || cur.start >= spanEnd) {
    return deleteSegment(next, cur.id);
  }
  if (cur.start < spanStart) {
    const t = trimSegment(next, cur.id, 'start', spanStart - cur.start);
    if (t) next = t;
    cur = findSegment(next, cur.id)?.segment;
    if (!cur) return next;
  }
  if (cur.start + cur.duration > spanEnd) {
    const t = trimSegment(next, cur.id, 'end', spanEnd - (cur.start + cur.duration));
    if (t) next = t;
  }
  cur = findSegment(next, cur.id)?.segment;
  if (cur && cur.duration < SEGMENT_MIN_DURATION) return deleteSegment(next, cur.id);
  return next;
}

/**
 * v1.0.17 (B-SPLIT) — Q/W ripple-trim to the playhead. Q removes
 * everything on the track before `at` (trimming the clip under the
 * playhead to start at `at`) and ripples the track left by the
 * removed length. W removes everything after `at` (trimming the clip
 * under the playhead to end at `at`); nothing shifts. Linked clips
 * get the same treatment on their own tracks. Segments whose target
 * clip was touched are clamped to the target's new span (or removed
 * with it). Returns null when nothing changes.
 */
export function trimToPlayhead(
  project: VidoraProject,
  clipId: string,
  edge: 'start' | 'end',
  at: number,
  opts?: { linkage?: boolean },
): VidoraProject | null {
  const found = findClip(project, clipId);
  if (!found) return null;
  const linkage = opts?.linkage !== false;
  const trackIds = new Set<string>([found.clip.trackId]);
  if (linkage) {
    for (const f of linkedClipsFor(project, clipId)) trackIds.add(f.trackId);
  }
  let next = project;
  let changed = false;
  const touched = new Set<string>();
  for (const trackId of trackIds) {
    const res = rippleTrimTrack(next, trackId, edge, at);
    if (res) {
      next = res.project;
      for (const id of res.touched) touched.add(id);
      changed = true;
    }
  }
  if (!changed) return null;
  for (const id of touched) {
    const clip = findClip(next, id)?.clip;
    for (const seg of segmentsForClip(next, id)) {
      if (!clip) next = deleteSegment(next, seg.id);
      else next = clampSegmentToSpan(next, seg, clip.start, clip.start + clip.duration);
    }
  }
  return next;
}

/** One track's half of a Q/W trim. Returns null when the track is
 * untouched (no clip covers `at` and nothing lies on the cut side). */
function rippleTrimTrack(
  project: VidoraProject,
  trackId: string,
  edge: 'start' | 'end',
  at: number,
): { project: VidoraProject; touched: string[] } | null {
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) return null;
  const covering = track.clips.find((c) => at > c.start && at < c.start + c.duration);
  if (edge === 'start') {
    const removed = track.clips.filter((c) => c.start + c.duration <= at);
    if (removed.length === 0 && !covering) return null;
    let shift = 0;
    for (const c of removed) shift += c.duration;
    let next = project;
    if (covering) {
      const head = at - covering.start;
      shift += head;
      const trimmed = trimClip(next, covering.id, 'start', head, { linkage: false });
      if (!trimmed) return null;
      next = trimmed;
    }
    const touched = [...removed.map((c) => c.id), ...(covering ? [covering.id] : [])];
    next = {
      ...next,
      tracks: next.tracks.map((t) =>
        t.id !== trackId
          ? t
          : {
              ...t,
              clips: t.clips
                .filter((c) => !removed.some((r) => r.id === c.id))
                .map((c) => (c.start >= at - 0.001 ? { ...c, start: Math.max(0, c.start - shift) } : c)),
            },
      ),
    };
    return { project: next, touched };
  }
  const removed = track.clips.filter((c) => c.start >= at);
  if (removed.length === 0 && !covering) return null;
  let next = project;
  if (covering) {
    const tail = covering.start + covering.duration - at;
    const trimmed = trimClip(next, covering.id, 'end', -tail, { linkage: false });
    if (!trimmed) return null;
    next = trimmed;
  }
  const touched = [...removed.map((c) => c.id), ...(covering ? [covering.id] : [])];
  next = {
    ...next,
    tracks: next.tracks.map((t) =>
      t.id === trackId ? { ...t, clips: t.clips.filter((c) => !removed.some((r) => r.id === c.id)) } : t,
    ),
  };
  return { project: next, touched };
}

/**
 * v1.0.17 (B-RIPPLE) — close the gap containing `at` on a track:
 * every clip at/after the gap's end shifts left by the gap length.
 * Linked clips/segments ride along. Returns null when there is no
 * gap at `at` (a clip covers it, nothing follows, or the track is
 * locked).
 */
export function closeGap(project: VidoraProject, trackId: string, at: number, opts?: { linkage?: boolean }): VidoraProject | null {
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track || track.locked) return null;
  const sorted = [...track.clips].sort((a, b) => a.start - b.start);
  let prevEnd = 0;
  let nextStart: number | null = null;
  for (const c of sorted) {
    if (c.start + c.duration <= at) prevEnd = Math.max(prevEnd, c.start + c.duration);
    else if (c.start > at && nextStart === null) nextStart = c.start;
    else if (c.start <= at && c.start + c.duration > at) return null;
  }
  if (nextStart === null || nextStart - prevEnd < 0.01) return null;
  const gap = nextStart - prevEnd;
  const moves = sorted.filter((c) => c.start >= nextStart!).map((c) => ({ clipId: c.id, newStart: c.start - gap }));
  return moveClips(project, moves, { linkage: opts?.linkage });
}

/**
 * v1.0.17 (B-SPLIT) — split every clip the playhead crosses at `at`
 * (one per track). Returns null when no clip crosses the playhead.
 */
export function splitAllAtPlayhead(project: VidoraProject, at: number, opts?: { linkage?: boolean }): VidoraProject | null {
  let next = project;
  let changed = false;
  for (const track of project.tracks) {
    const clip = track.clips.find((c) => at > c.start && at < c.start + c.duration);
    if (!clip) continue;
    const split = splitClipAt(next, clip.id, at, { linkage: opts?.linkage });
    if (split) {
      next = split;
      changed = true;
    }
  }
  return changed ? next : null;
}

/**
 * v1.0.17 (B-TRACKS) — move a track one step up ('forward', towards
 * the top of the stack) or down ('back'). Returns null at the ends.
 */
export function moveTrack(project: VidoraProject, trackId: string, direction: 'forward' | 'back'): VidoraProject | null {
  const idx = project.tracks.findIndex((t) => t.id === trackId);
  if (idx < 0) return null;
  const swap = direction === 'forward' ? idx - 1 : idx + 1;
  if (swap < 0 || swap >= project.tracks.length) return null;
  const tracks = [...project.tracks];
  [tracks[idx], tracks[swap]] = [tracks[swap], tracks[idx]];
  return { ...project, tracks };
}

/**
 * v1.0.17 (B-SHORTCUTS) — every edit point: clip edges, segment
 * edges and marker times, ascending. Used by ↑/↓ (prev/next edit).
 */
export function editPoints(project: VidoraProject): number[] {
  const pts = new Set<number>();
  for (const track of project.tracks) {
    for (const clip of track.clips) {
      pts.add(clip.start);
      pts.add(clip.start + clip.duration);
    }
    for (const seg of track.segments ?? []) {
      pts.add(seg.start);
      pts.add(seg.start + seg.duration);
    }
  }
  for (const m of project.markers) pts.add(m.time);
  return [...pts].sort((a, b) => a - b);
}

/**
 * v1.0.33 (timeline sub-gaps — sync-slip warning). Linked audio/video
 * pairs are supposed to share one span; a trim/split/undo that moves
 * one side without the other leaves the pair out of sync. A pair is
 * "slipped" when its start or end differs by more than one frame
 * (1/30 s). Returns the slipped pairs for the warning strip.
 */
export interface SyncSlip {
  audioId: string;
  audioName: string;
  drift: number;
  videoId: string;
  videoName: string;
}

export function findSyncSlips(project: VidoraProject, fps = 30): SyncSlip[] {
  const slips: SyncSlip[] = [];
  const all = project.tracks.flatMap((t) => t.clips);
  for (const audio of all) {
    if (audio.type !== 'audio' || !audio.linkedClipId) continue;
    const video = all.find((c) => c.id === audio.linkedClipId);
    if (!video || video.type === 'audio') continue;
    const startDrift = Math.abs(audio.start - video.start);
    const endDrift = Math.abs(audio.start + audio.duration - (video.start + video.duration));
    const drift = Math.max(startDrift, endDrift);
    if (drift > 1 / fps) {
      slips.push({ audioId: audio.id, audioName: audio.name, drift, videoId: video.id, videoName: video.name });
    }
  }
  return slips;
}

/**
 * v1.0.33 (Markers window — clip markers). A clip marker stores its
 * offset into the clip (`clipTime`); its absolute `time` is derived
 * from the clip's current position, so it follows the clip through
 * moves, trims and ripple edits. Markers whose clip no longer exists
 * are dropped (they died with the clip).
 */
export function syncClipMarkerTimes(project: VidoraProject): VidoraProject {
  const markers = project.markers ?? [];
  if (!markers.some((m) => m.clipId)) return project;
  const all = project.tracks.flatMap((t) => t.clips);
  const next = markers.flatMap((m) => {
    if (!m.clipId) return [m];
    const clip = all.find((c) => c.id === m.clipId);
    if (!clip) return [];
    return [{ ...m, time: clip.start + (m.clipTime ?? 0) }];
  });
  return { ...project, markers: next };
}

/**
 * v1.0.45 (placement §9/§11): adjustment / filter LAYERS. An
 * adjustment clip on a track above the video grades everything below
 * it for its span; stacked layers apply top-down (later track in
 * array order = lower, so apply in reverse: top layer last wins for
 * LUT, adjustment fields overlay where non-default).
 */
export function activeAdjustmentLayers(project: VidoraProject, time: number): Clip[] {
  const out: Clip[] = [];
  for (const track of project.tracks) {
    if (track.hidden) continue;
    for (const clip of track.clips) {
      if (clip.type !== 'adjustment' || clip.disabled) continue;
      if (time >= clip.start && time < clip.start + clip.duration) out.push(clip);
    }
  }
  return out;
}

/** Overlay a layer's non-default adjustment fields onto a base grade. */
export function mergeAdjustmentLayer(base: Adjustment, layer: Adjustment): Adjustment {
  const defaults = defaultAdjustment() as unknown as Record<string, unknown>;
  const out = { ...base } as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(layer as unknown as Record<string, unknown>)) {
    if (JSON.stringify(v) !== JSON.stringify(defaults[k])) out[k] = v;
  }
  return out as unknown as Adjustment;
}

/** Clip copy with active adjustment/filter layers applied (render). */
export function applyAdjustmentLayers(project: VidoraProject, clip: Clip, time: number): Clip {
  if (clip.type !== 'video' && clip.type !== 'image') return clip;
  const layers = activeAdjustmentLayers(project, time);
  if (layers.length === 0) return clip;
  let adjustment = clip.adjustment;
  let lut = clip.lut;
  // Bottom layer first, top layer last (top wins).
  for (const layer of [...layers].reverse()) {
    adjustment = mergeAdjustmentLayer(adjustment, layer.adjustment);
    if (layer.lut) lut = layer.lut;
  }
  return { ...clip, adjustment, lut };
}
