import { describe, expect, it } from 'vitest';
import { SAMPLE_PROJECT, migrateProject, type Clip, type VidoraProject } from '../schema/project';
import {
  SEGMENT_DEFAULT_DURATION,
  activeSegmentEffects,
  addEffectSegment,
  deleteClip,
  deleteSegment,
  detachAudio,
  findSegment,
  moveClip,
  moveClips,
  moveSegment,
  rippleDeleteClip,
  segmentsForClip,
  splitClipAt,
  trimClip,
  trimSegment,
  updateSegment,
} from '../lib/timeline';
import { useProjectStore } from '../store/projectStore';

/**
 * v1.0.16 (GAP-02/03/06) — effect / filter-tool SEGMENTS on a track
 * above the clip (CapCut's model). The segment is a separate timeline
 * object: selectable, movable, resizable from both edges, deletable
 * with Backspace, and the effect applies ONLY within its span.
 * Whole-clip `clip.effects` (old projects) keep rendering for the
 * full clip — the segment model is additive, no migration.
 */

function clipWith(overrides: Partial<Clip> & { id: string }): VidoraProject {
  const p = structuredClone(SAMPLE_PROJECT);
  const base = p.tracks[0].clips[0];
  p.tracks[0].clips = [{ ...base, ...overrides }];
  return p;
}

function theClip(p: VidoraProject, id: string): Clip {
  return p.tracks.flatMap((t) => t.clips).find((c) => c.id === id)!;
}

function freshStore() {
  const s = useProjectStore.getState();
  s.openProject(structuredClone(SAMPLE_PROJECT));
  return useProjectStore.getState();
}

const FX = { id: 'fx-1', intensity: 1, name: 'grayscale', params: {} };

describe('segment creation (pure ops)', () => {
  it('creates a 2 s segment on a new Effects track directly above the target clip', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', name: 'Clip', type: 'video' });
    const made = addEffectSegment(p, { duration: SEGMENT_DEFAULT_DURATION, effect: FX, kind: 'effect', start: 1, targetClipId: 'clip-video' });
    expect(made).not.toBeNull();
    expect(made!.segment.start).toBe(1);
    expect(made!.segment.duration).toBe(2);
    expect(made!.segment.targetClipId).toBe('clip-video');
    expect(made!.segment.kind).toBe('effect');
    const trackIndex = made!.project.tracks.findIndex((t) => t.id === made!.segment.trackId);
    expect(made!.project.tracks[trackIndex].kind).toBe('effect');
    expect(made!.project.tracks[trackIndex].name).toBe('Effects 1');
    // The effect track sits directly above the video track (index 0).
    expect(trackIndex).toBe(0);
    expect(made!.project.tracks[1].clips[0].id).toBe('clip-video');
  });

  it('clamps the segment to the target clip end (playhead near the end)', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', name: 'Clip', type: 'video' });
    const made = addEffectSegment(p, { duration: SEGMENT_DEFAULT_DURATION, effect: FX, kind: 'effect', start: 9.5, targetClipId: 'clip-video' });
    expect(made!.segment.start).toBe(9.5);
    expect(made!.segment.duration).toBe(0.5);
  });

  it('refuses an overlapping segment of the same effect, allows a non-overlapping one', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', name: 'Clip', type: 'video' });
    const first = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 1, targetClipId: 'clip-video' })!;
    const overlap = addEffectSegment(first.project, { duration: 2, effect: FX, kind: 'effect', start: 2, targetClipId: 'clip-video' });
    expect(overlap).toBeNull();
    const apart = addEffectSegment(first.project, { duration: 2, effect: FX, kind: 'effect', start: 5, targetClipId: 'clip-video' });
    expect(apart).not.toBeNull();
    expect(segmentsForClip(apart!.project, 'clip-video')).toHaveLength(2);
  });

  it('reuses the effect track above the clip while the span is free', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', name: 'Clip', type: 'video' });
    const first = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 1, targetClipId: 'clip-video' })!;
    const second = addEffectSegment(first.project, { duration: 2, effect: { ...FX, name: 'sepia' }, kind: 'effect', start: 5, targetClipId: 'clip-video' })!;
    expect(second.segment.trackId).toBe(first.segment.trackId);
    expect(second.project.tracks.filter((t) => t.kind === 'effect')).toHaveLength(1);
  });

  it('opens a second effect track when the first one is busy at that span', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', name: 'Clip', type: 'video' });
    const first = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 1, targetClipId: 'clip-video' })!;
    const second = addEffectSegment(first.project, { duration: 2, effect: { ...FX, name: 'sepia' }, kind: 'effect', start: 1.5, targetClipId: 'clip-video' })!;
    expect(second.segment.trackId).not.toBe(first.segment.trackId);
    expect(second.project.tracks.filter((t) => t.kind === 'effect')).toHaveLength(2);
  });
});

describe('segment move / resize / delete (pure ops)', () => {
  function withSegment(): { project: VidoraProject; segId: string } {
    const p = clipWith({ duration: 10, id: 'clip-video', name: 'Clip', type: 'video' });
    const made = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 1, targetClipId: 'clip-video' })!;
    return { project: made.project, segId: made.segment.id };
  }

  it('moves along the track and clamps at 0', () => {
    const { project, segId } = withSegment();
    const moved = moveSegment(project, segId, 4)!;
    expect(findSegment(moved, segId)!.segment.start).toBe(4);
    expect(findSegment(moved, segId)!.segment.duration).toBe(2);
    const clamped = moveSegment(moved, segId, -3)!;
    expect(findSegment(clamped, segId)!.segment.start).toBe(0);
  });

  it('trims from the start edge only (end stays put)', () => {
    const { project, segId } = withSegment();
    const trimmed = trimSegment(project, segId, 'start', 1)!;
    const seg = findSegment(trimmed, segId)!.segment;
    expect(seg.start).toBe(2);
    expect(seg.duration).toBe(1);
    expect(seg.start + seg.duration).toBe(3);
    // Grow it back past the original start.
    const back = trimSegment(trimmed, segId, 'start', -1.5)!;
    const seg2 = findSegment(back, segId)!.segment;
    expect(seg2.start).toBe(0.5);
    expect(seg2.duration).toBe(2.5);
  });

  it('trims from the end edge only (start stays put)', () => {
    const { project, segId } = withSegment();
    const trimmed = trimSegment(project, segId, 'end', -1)!;
    const seg = findSegment(trimmed, segId)!.segment;
    expect(seg.start).toBe(1);
    expect(seg.duration).toBe(1);
    const longer = trimSegment(trimmed, segId, 'end', 4)!;
    const seg2 = findSegment(longer, segId)!.segment;
    expect(seg2.start).toBe(1);
    expect(seg2.duration).toBe(5);
  });

  it('refuses to trim below 0.1 s on either edge', () => {
    const { project, segId } = withSegment();
    expect(trimSegment(project, segId, 'end', -1.95)).toBeNull();
    expect(trimSegment(project, segId, 'start', 1.95)).toBeNull();
  });

  it('deletes by id and leaves the clip untouched', () => {
    const { project, segId } = withSegment();
    const next = deleteSegment(project, segId);
    expect(findSegment(next, segId)).toBeNull();
    expect(theClip(next, 'clip-video').duration).toBe(10);
  });
});

describe('span gating + backward compatibility', () => {
  it('the effect applies only within the segment span', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', name: 'Clip', type: 'video' });
    const made = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 3, targetClipId: 'clip-video' })!;
    const clip = theClip(made.project, 'clip-video');
    expect(activeSegmentEffects(made.project, clip, 2.99)).toEqual([]);
    expect(activeSegmentEffects(made.project, clip, 3).map((e) => e.name)).toEqual(['grayscale']);
    expect(activeSegmentEffects(made.project, clip, 4.5).map((e) => e.name)).toEqual(['grayscale']);
    expect(activeSegmentEffects(made.project, clip, 5)).toEqual([]);
    expect(activeSegmentEffects(made.project, clip, 9)).toEqual([]);
  });

  it('a hidden effect track contributes no active effects', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', name: 'Clip', type: 'video' });
    const made = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 3, targetClipId: 'clip-video' })!;
    const hidden = {
      ...made.project,
      tracks: made.project.tracks.map((t) => (t.id === made.segment.trackId ? { ...t, hidden: true } : t)),
    };
    expect(activeSegmentEffects(hidden, theClip(hidden, 'clip-video'), 4)).toEqual([]);
  });

  it('whole-clip effects still render: old projects keep their effects array untouched', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', name: 'Clip', type: 'video' });
    const withWhole = {
      ...p,
      tracks: p.tracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) => (c.id === 'clip-video' ? { ...c, effects: [FX] } : c)),
      })),
    };
    expect(theClip(withWhole, 'clip-video').effects.map((e) => e.name)).toEqual(['grayscale']);
    // A segment on top does not disturb the whole-clip effect.
    const made = addEffectSegment(withWhole, { duration: 2, effect: { ...FX, name: 'sepia' }, kind: 'effect', start: 1, targetClipId: 'clip-video' })!;
    expect(theClip(made.project, 'clip-video').effects.map((e) => e.name)).toEqual(['grayscale']);
    expect(activeSegmentEffects(made.project, theClip(made.project, 'clip-video'), 1.5).map((e) => e.name)).toEqual(['sepia']);
    expect(activeSegmentEffects(made.project, theClip(made.project, 'clip-video'), 8)).toEqual([]);
  });

  it('deleting the target clip deletes its segments with it', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', name: 'Clip', type: 'video' });
    const made = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 1, targetClipId: 'clip-video' })!;
    const next = deleteClip(made.project, 'clip-video');
    expect(findSegment(next, made.segment.id)).toBeNull();
    expect(segmentsForClip(next, 'clip-video')).toEqual([]);
  });

  it('an old project document without segments still validates (default [])', () => {
    const raw = structuredClone(SAMPLE_PROJECT) as unknown as Record<string, unknown>;
    for (const t of raw.tracks as Record<string, unknown>[]) delete t.segments;
    const parsed = migrateProject(raw);
    expect(parsed.tracks.every((t) => Array.isArray(t.segments) && t.segments.length === 0)).toBe(true);
  });
});

describe('store: addEffectSegment / tools / undo-redo / delete', () => {
  it('tile "+" with the video clip selected creates a 2 s segment at the playhead', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    s.setPlayhead(1);
    const res = useProjectStore.getState().addEffectSegment('grayscale');
    expect(res.status).toBe('applied');
    expect(res.segmentId).toBeTruthy();
    const project = useProjectStore.getState().project!;
    const segs = project.tracks.flatMap((t) => t.segments ?? []);
    expect(segs).toHaveLength(1);
    expect(segs[0].start).toBe(1);
    expect(segs[0].duration).toBe(2);
    expect(segs[0].kind).toBe('effect');
    expect(segs[0].effect.name).toBe('grayscale');
    expect(useProjectStore.getState().selectedSegmentId).toBe(segs[0].id);
    // The clip itself gains NO whole-clip effect (the Effects track is
    // inserted above the video track, so find it by kind).
    const videoTrack = project.tracks.find((t) => t.kind === 'video')!;
    expect(videoTrack.clips[0].effects).toHaveLength(0);
  });

  it('a Filters Tool click creates a tool segment (intensity-only kind)', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    s.setPlayhead(2);
    const res = useProjectStore.getState().addEffectSegment('tool-enhance');
    expect(res.status).toBe('applied');
    const segs = useProjectStore.getState().project!.tracks.flatMap((t) => t.segments ?? []);
    expect(segs[0].kind).toBe('tool');
    expect(segs[0].effect.name).toBe('tool-enhance');
    expect(segs[0].start).toBe(2);
  });

  it('clamps the segment when the playhead is near the clip end', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    s.setPlayhead(9.5);
    useProjectStore.getState().addEffectSegment('grayscale');
    const segs = useProjectStore.getState().project!.tracks.flatMap((t) => t.segments ?? []);
    expect(segs[0].start).toBe(9.5);
    expect(segs[0].duration).toBe(0.5);
  });

  it('undo removes a created segment, redo brings it back', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    useProjectStore.getState().addEffectSegment('grayscale');
    expect(useProjectStore.getState().project!.tracks.flatMap((t) => t.segments ?? [])).toHaveLength(1);
    useProjectStore.getState().undo();
    expect(useProjectStore.getState().project!.tracks.flatMap((t) => t.segments ?? [])).toHaveLength(0);
    useProjectStore.getState().redo();
    expect(useProjectStore.getState().project!.tracks.flatMap((t) => t.segments ?? [])).toHaveLength(1);
  });

  it('move + trim of a segment are one undo step each (snapshot at drag start)', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    const res = useProjectStore.getState().addEffectSegment('grayscale');
    const id = res.segmentId!;
    const st = useProjectStore.getState();
    st.snapshot();
    st.moveEffectSegment(id, 4);
    expect(findSegment(useProjectStore.getState().project!, id)!.segment.start).toBe(4);
    useProjectStore.getState().undo();
    expect(findSegment(useProjectStore.getState().project!, id)!.segment.start).toBe(0);
    useProjectStore.getState().redo();
    expect(findSegment(useProjectStore.getState().project!, id)!.segment.start).toBe(4);
    const st2 = useProjectStore.getState();
    st2.snapshot();
    st2.trimEffectSegment(id, 'end', 2);
    expect(findSegment(useProjectStore.getState().project!, id)!.segment.duration).toBe(4);
    useProjectStore.getState().undo();
    expect(findSegment(useProjectStore.getState().project!, id)!.segment.duration).toBe(2);
  });

  it('deleteSelected with a segment selected deletes the segment, never the clip (Backspace path)', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    const res = useProjectStore.getState().addEffectSegment('grayscale');
    expect(useProjectStore.getState().selectedSegmentId).toBe(res.segmentId);
    useProjectStore.getState().deleteSelected();
    const project = useProjectStore.getState().project!;
    expect(project.tracks.flatMap((t) => t.segments ?? [])).toHaveLength(0);
    const videoTrack = project.tracks.find((t) => t.kind === 'video')!;
    expect(videoTrack.clips).toHaveLength(1);
    expect(videoTrack.clips[0].id).toBe('clip-sample-1');
    expect(useProjectStore.getState().selectedSegmentId).toBeNull();
    // And the delete itself is undoable.
    useProjectStore.getState().undo();
    expect(useProjectStore.getState().project!.tracks.flatMap((t) => t.segments ?? [])).toHaveLength(1);
  });

  it('updating a segment intensity is undoable; removing it clears the selection', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    const res = useProjectStore.getState().addEffectSegment('grayscale');
    const id = res.segmentId!;
    useProjectStore.getState().updateEffectSegment(id, { intensity: 0.5 });
    expect(findSegment(useProjectStore.getState().project!, id)!.segment.effect.intensity).toBe(0.5);
    useProjectStore.getState().undo();
    expect(findSegment(useProjectStore.getState().project!, id)!.segment.effect.intensity).toBe(1);
    useProjectStore.getState().removeEffectSegment(id);
    expect(useProjectStore.getState().project!.tracks.flatMap((t) => t.segments ?? [])).toHaveLength(0);
    expect(useProjectStore.getState().selectedSegmentId).toBeNull();
  });

  it('selecting a clip clears the segment selection and vice versa', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    const res = useProjectStore.getState().addEffectSegment('grayscale');
    expect(useProjectStore.getState().selectedSegmentId).toBe(res.segmentId);
    useProjectStore.getState().selectClip('clip-sample-1');
    expect(useProjectStore.getState().selectedSegmentId).toBeNull();
    expect(useProjectStore.getState().selectedClipIds).toEqual(['clip-sample-1']);
    useProjectStore.getState().selectSegment(res.segmentId!);
    expect(useProjectStore.getState().selectedClipIds).toEqual([]);
  });
});

/**
 * v1.0.17 §C.6 — what happens to a segment when the clip underneath
 * moves / trims / splits. v1.0.16 (GAP-06 (e)) made the segment an
 * independent object with an ABSOLUTE span; v1.0.17 (CF-191, B-SEGLINK)
 * makes it LINKED by default — it follows the clip on move/trim/split
 * while linkage is on. The absolute span is now the UNLINKED case
 * (segment.linked = false, or linkage off): then it stays put.
 * CapCut's true behavior here is still unobserved → ASSUMED.
 */
describe('§C.6 clip underneath moves / trims / splits (segment follows when linked)', () => {
  function withSegment(): VidoraProject {
    // mediaId set: a real imported clip has media, so isFreeClip is
    // false and the source-length cap applies (a bare fixture clip
    // has no source to cap against).
    const p = clipWith({ duration: 10, id: 'clip-video', mediaId: 'media-1', name: 'Clip', sourceDuration: 10, sourceStart: 0, type: 'video' });
    const made = addEffectSegment(p, { duration: 4, effect: FX, kind: 'effect', start: 2, targetClipId: 'clip-video' });
    return made!.project;
  }

  it('moving the clip moves the linked segment by the same delta (2–6s → 4–8s)', () => {
    const p = withSegment();
    const moved = moveClip(p, 'clip-video', 2)!;
    expect(theClip(moved, 'clip-video').start).toBe(2);
    const segs = segmentsForClip(moved, 'clip-video');
    expect(segs).toHaveLength(1);
    expect(segs[0].start).toBe(4);
    expect(segs[0].duration).toBe(4);
    const back = moveClip(moved, 'clip-video', 0)!;
    expect(segmentsForClip(back, 'clip-video')[0].start).toBe(2);
  });

  it('moving the clip leaves an UNLINKED segment at its absolute span', () => {
    const p = withSegment();
    const segId = segmentsForClip(p, 'clip-video')[0].id;
    const unlinked = updateSegment(p, segId, { linked: false })!;
    const moved = moveClip(unlinked, 'clip-video', 2)!;
    expect(theClip(moved, 'clip-video').start).toBe(2);
    expect(segmentsForClip(moved, 'clip-video')[0].start).toBe(2);
    expect(segmentsForClip(moved, 'clip-video')[0].duration).toBe(4);
  });

  it('trimming the clip end does not trim the segment; grow-back restores the clip', () => {
    const p = withSegment();
    const trimmed = trimClip(p, 'clip-video', 'end', -2)!;
    expect(theClip(trimmed, 'clip-video').duration).toBe(8);
    expect(segmentsForClip(trimmed, 'clip-video')[0].start).toBe(2);
    expect(segmentsForClip(trimmed, 'clip-video')[0].duration).toBe(4);
    const grown = trimClip(trimmed, 'clip-video', 'end', 2)!;
    expect(theClip(grown, 'clip-video').duration).toBe(10);
    expect(segmentsForClip(grown, 'clip-video')[0].start).toBe(2);
  });

  it('trimming past the source end caps at the true source length (10 s)', () => {
    const p = withSegment();
    const capped = trimClip(p, 'clip-video', 'end', 5)!;
    expect(theClip(capped, 'clip-video').duration).toBe(10);
  });

  it('splitting the clip splits a crossing segment in two (linked default)', () => {
    const p = withSegment();
    const split = splitClipAt(p, 'clip-video', 5)!;
    const clips = split.tracks.flatMap((t) => t.clips);
    expect(clips).toHaveLength(2);
    const left = clips.find((c) => c.id === 'clip-video')!;
    const right = clips.find((c) => c.id !== 'clip-video')!;
    expect(left.start).toBe(0);
    expect(left.duration).toBe(5);
    expect(right.start).toBe(5);
    expect(right.duration).toBe(5);
    // Segment [2,6) crosses the cut at 5 → left [2,5), right [5,6).
    const leftSegs = segmentsForClip(split, 'clip-video');
    expect(leftSegs).toHaveLength(1);
    expect(leftSegs[0].start).toBe(2);
    expect(leftSegs[0].duration).toBe(3);
    const rightSegs = segmentsForClip(split, right.id);
    expect(rightSegs).toHaveLength(1);
    expect(rightSegs[0].start).toBe(5);
    expect(rightSegs[0].duration).toBe(1);
  });
});

/**
 * v1.0.16 §B — regressions the segment work must not break.
 * Ripple delete closes the gap AND removes the deleted clip's
 * segments (they live on the effect track above, not the clip's
 * own track — filtering only the clip's track would orphan them).
 */
describe('§B ripple delete with segments', () => {
  it('ripple-deleting the first clip closes the gap and deletes its segments', () => {
    let p = clipWith({ duration: 10, id: 'clip-video', name: 'Clip', sourceDuration: 10, sourceStart: 0, type: 'video' });
    const made = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 0, targetClipId: 'clip-video' });
    p = made!.project;
    // A second clip right after the first, on the same track.
    const second: Clip = { ...p.tracks[1].clips[0], duration: 5, id: 'clip-two', name: 'Clip 2', start: 10 };
    p.tracks[1].clips = [...p.tracks[1].clips, second];
    const next = rippleDeleteClip(p, 'clip-video');
    expect(next.tracks.flatMap((t) => t.clips).map((c) => c.id)).toEqual(['clip-two']);
    expect(theClip(next, 'clip-two').start).toBe(0); // gap closed
    expect(next.tracks.flatMap((t) => t.segments ?? [])).toHaveLength(0);
  });
});

/**
 * v1.0.17 §B — linked video+audio: FIXED by Phase 2 (CF-190, B-LINK).
 * `moveClip` now moves a detached audio clip (linkedClipId) by the
 * same delta as its video while linkage is on. v1.0.16 documented
 * the old "does NOT follow" behavior; v1.0.17 changed it.
 */
describe('§B linked video+audio (follows its video, v1.0.17)', () => {
  it('moving a video clip moves its detached linked audio clip by the same delta', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', mediaId: 'media-1', name: 'Clip', sourceDuration: 10, sourceStart: 0, type: 'video' });
    const detached = detachAudio(p, 'clip-video');
    expect(detached).not.toBeNull();
    const audioId = detached!.audioClipId;
    const moved = moveClip(detached!.project, 'clip-video', 2)!;
    expect(theClip(moved, 'clip-video').start).toBe(2);
    expect(theClip(moved, audioId).start).toBe(2);
    expect(theClip(moved, audioId).linkedClipId).toBe('clip-video');
  });

  it('moving with linkage off leaves the detached audio where it was', () => {
    const p = clipWith({ duration: 10, id: 'clip-video', mediaId: 'media-1', name: 'Clip', sourceDuration: 10, sourceStart: 0, type: 'video' });
    const detached = detachAudio(p, 'clip-video');
    expect(detached).not.toBeNull();
    const audioId = detached!.audioClipId;
    const moved = moveClips(detached!.project, [{ clipId: 'clip-video', newStart: 2 }], { linkage: false })!;
    expect(theClip(moved, 'clip-video').start).toBe(2);
    expect(theClip(moved, audioId).start).toBe(0);
  });
});

/**
 * v1.0.16 §B — Ctrl/Cmd+click multi-select (store). The timeline's
 * pointerdown used to call selectClip() WITHOUT the additive flag,
 * so it replaced the selection before the click handler could add
 * to it — Ctrl+click could never select a second clip. pointerdown
 * now passes e.ctrlKey/e.metaKey through, and additive select
 * toggles (an already-selected clip leaves the selection).
 */
describe('§B Ctrl/Cmd+click multi-select (store)', () => {
  it('additive select adds a second clip; Ctrl+clicking it again removes it', () => {
    const p = structuredClone(SAMPLE_PROJECT);
    const second: Clip = { ...p.tracks[0].clips[0], duration: 5, id: 'clip-two', name: 'Clip 2', start: 10 };
    p.tracks[0].clips = [...p.tracks[0].clips, second];
    const s = useProjectStore.getState();
    s.openProject(p);
    const st = () => useProjectStore.getState();
    st().selectClip('clip-sample-1');
    expect(st().selectedClipIds).toEqual(['clip-sample-1']);
    st().selectClip('clip-two', true);
    expect(st().selectedClipIds).toEqual(['clip-sample-1', 'clip-two']);
    st().selectClip('clip-two', true);
    expect(st().selectedClipIds).toEqual(['clip-sample-1']);
    st().selectClip(null);
    expect(st().selectedClipIds).toEqual([]);
  });
});
