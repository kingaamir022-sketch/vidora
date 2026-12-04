import { describe, expect, it } from 'vitest';
import { formatTimecode } from '../lib/renderFrame';
import { SAMPLE_PROJECT, type Clip, type EffectSegment, type Track, type VidoraProject } from '../schema/project';
import {
  addEffectSegment,
  closeGap,
  closeGapsOnMainTrack,
  deleteClips,
  detachAudio,
  editPoints,
  findClip,
  findSegment,
  linkedClipsFor,
  linkedSegmentsFor,
  linkedSetFor,
  moveClips,
  moveTrack,
  rippleDeleteClip,
  snapTarget,
  snapTrimDelta,
  splitAllAtPlayhead,
  splitClipAt,
  trimClip,
  trimToPlayhead,
} from '../lib/timeline';
import { DEFAULT_SHORTCUTS } from '../lib/shortcuts';
import { useProjectStore } from '../store/projectStore';

/**
 * v1.0.17 (Phase 2) — timeline editing behaviour: main-track magnet,
 * linked clips/segments, Q/W ripple-trim, Close Gap, split-all, track
 * order, markers, groups, and the restored/rebound shortcuts.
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

function theSeg(p: VidoraProject, id: string): EffectSegment {
  return p.tracks.flatMap((t) => t.segments ?? []).find((s) => s.id === id)!;
}

function freshStore() {
  const s = useProjectStore.getState();
  s.openProject(structuredClone(SAMPLE_PROJECT));
  return useProjectStore.getState();
}

function openWith(p: VidoraProject) {
  const s = useProjectStore.getState();
  s.openProject(structuredClone(p));
  return useProjectStore.getState();
}

function makeClip(id: string, start: number, duration: number, extra: Partial<Clip> = {}): Clip {
  const base = SAMPLE_PROJECT.tracks[0].clips[0];
  return { ...base, ...extra, duration, id, name: id, start, trackId: 'track-video-1' };
}

function makeTrack(id: string, kind: Track['kind'], name: string, clips: Clip[] = []): Track {
  const base = SAMPLE_PROJECT.tracks[1];
  return { ...base, clips, id, kind, name, segments: [] };
}

/** Video track with three 5 s clips [0,5) [5,10) [10,15) + empty audio track. */
function threeClipProject(): VidoraProject {
  const p = structuredClone(SAMPLE_PROJECT);
  p.tracks[0].clips = [makeClip('c1', 0, 5), makeClip('c2', 5, 5), makeClip('c3', 10, 5)];
  p.tracks[1].clips = [];
  return p;
}

const FX = { id: 'fx-1', intensity: 1, name: 'grayscale', params: {} };

describe('CF-185 snap line target (snapTarget)', () => {
  it('returns the nearest clip edge within 0.25 s', () => {
    const p = threeClipProject();
    expect(snapTarget(5.1, p, true, 0)).toBe(5);
    expect(snapTarget(9.9, p, true, 0)).toBe(10);
  });

  it('returns null when nothing is within the window', () => {
    const p = threeClipProject();
    expect(snapTarget(7.5, p, true, 0)).toBeNull();
  });

  it('returns null when the magnet is off', () => {
    const p = threeClipProject();
    expect(snapTarget(5.1, p, false, 0)).toBeNull();
  });

  it('excludes the dragged object’s own edges', () => {
    // Gapped track, so no edge is shared with a neighbour: c2 [5,10).
    const p = threeClipProject();
    p.tracks[0].clips = [makeClip('c1', 0, 3), makeClip('c2', 5, 5), makeClip('c3', 12, 3)];
    // Without the exclusion, c2's own edges are candidates.
    expect(snapTarget(5.1, p, true, 0)).toBe(5);
    expect(snapTarget(9.9, p, true, 0)).toBe(10);
    // With c2 excluded, nothing is near either time.
    expect(snapTarget(5.1, p, true, 0, 'c2')).toBeNull();
    expect(snapTarget(9.9, p, true, 0, 'c2')).toBeNull();
    // ...but the neighbour edges (3, 12) still are.
    expect(snapTarget(3.1, p, true, 0, 'c2')).toBe(3);
    expect(snapTarget(11.9, p, true, 0, 'c2')).toBe(12);
  });
});

describe('CF-186 main-track magnet (closeGapsOnMainTrack)', () => {
  it('packs a gapped main track from 0 in time order', () => {
    const p = threeClipProject();
    p.tracks[0].clips = [makeClip('c1', 0, 5), makeClip('c2', 8, 5), makeClip('c3', 15, 5)];
    const packed = closeGapsOnMainTrack(p);
    expect(theClip(packed, 'c1').start).toBe(0);
    expect(theClip(packed, 'c2').start).toBe(5);
    expect(theClip(packed, 'c3').start).toBe(10);
  });

  it('returns the same reference when the track is already packed', () => {
    const p = threeClipProject();
    expect(closeGapsOnMainTrack(p)).toBe(p);
  });

  it('never packs a locked main track', () => {
    const p = threeClipProject();
    p.tracks[0].clips = [makeClip('c1', 0, 5), makeClip('c2', 8, 5)];
    p.tracks[0].locked = true;
    expect(closeGapsOnMainTrack(p)).toBe(p);
  });

  it('shifts a linked audio clip by the same delta as its video', () => {
    const p = clipWith({ duration: 10, id: 'v1', name: 'V', src: 'x.mp4', start: 3, type: 'video' });
    const detached = detachAudio(p, 'v1')!;
    const audioId = detached.audioClipId;
    const moved = closeGapsOnMainTrack(detached.project);
    expect(theClip(moved, 'v1').start).toBe(0);
    expect(theClip(moved, audioId).start).toBe(0);
  });

  it('packs only the FIRST video track', () => {
    const p = threeClipProject();
    const second = makeTrack('track-video-2', 'video', 'Video 2', [makeClip('d1', 4, 5, { trackId: 'track-video-2' })]);
    p.tracks.push(second);
    p.tracks[0].clips = [makeClip('c1', 0, 5), makeClip('c2', 8, 5)];
    const packed = closeGapsOnMainTrack(p);
    expect(theClip(packed, 'c2').start).toBe(5);
    expect(theClip(packed, 'd1').start).toBe(4);
  });
});

describe('CF-190 linked clips follow (move / trim / delete)', () => {
  function linkedProject(): { audioId: string; p: VidoraProject } {
    const p = clipWith({ duration: 10, id: 'v1', name: 'V', src: 'x.mp4', start: 0, type: 'video' });
    const detached = detachAudio(p, 'v1')!;
    return { audioId: detached.audioClipId, p: detached.project };
  }

  it('moveClip moves the video and its detached audio by the same delta', () => {
    const { audioId, p } = linkedProject();
    const moved = moveClips(p, [{ clipId: 'v1', newStart: 4 }])!;
    expect(theClip(moved, 'v1').start).toBe(4);
    expect(theClip(moved, audioId).start).toBe(4);
  });

  it('moveClip with linkage off moves only the video', () => {
    const { audioId, p } = linkedProject();
    const moved = moveClips(p, [{ clipId: 'v1', newStart: 4 }], { linkage: false })!;
    expect(theClip(moved, 'v1').start).toBe(4);
    expect(theClip(moved, audioId).start).toBe(0);
  });

  it('linkedSetFor returns the leader + followers (and a follower resolves to the same set)', () => {
    const { audioId, p } = linkedProject();
    expect(linkedSetFor(p, 'v1').map((c) => c.id).sort()).toEqual(['v1', audioId].sort());
    expect(linkedSetFor(p, audioId).map((c) => c.id).sort()).toEqual(['v1', audioId].sort());
    expect(linkedClipsFor(p, 'v1').map((c) => c.id)).toEqual([audioId]);
  });

  it('trimming the video end clamps the linked audio to the new end', () => {
    const { audioId, p } = linkedProject();
    const trimmed = trimClip(p, 'v1', 'end', -2)!;
    expect(theClip(trimmed, 'v1').duration).toBe(8);
    expect(theClip(trimmed, audioId).duration).toBe(8);
    expect(theClip(trimmed, audioId).start).toBe(0);
  });

  it('trimming the video start clamps the linked audio start', () => {
    const { audioId, p } = linkedProject();
    const trimmed = trimClip(p, 'v1', 'start', 2)!;
    expect(theClip(trimmed, 'v1').start).toBe(2);
    expect(theClip(trimmed, audioId).start).toBe(2);
    expect(theClip(trimmed, audioId).duration).toBe(8);
  });

  it('trimming the video fully past the audio removes the audio', () => {
    const { audioId, p } = linkedProject();
    // Shorten the audio first so it ends at 4, then trim the video to [6,10).
    const short = trimClip(p, audioId, 'end', -6)!;
    const trimmed = trimClip(short, 'v1', 'start', 6)!;
    expect(theClip(trimmed, 'v1').start).toBe(6);
    expect(findClip(trimmed, audioId)).toBeNull();
  });

  it('trimming with linkage off leaves the audio alone', () => {
    const { audioId, p } = linkedProject();
    const trimmed = trimClip(p, 'v1', 'end', -2, { linkage: false })!;
    expect(theClip(trimmed, 'v1').duration).toBe(8);
    expect(theClip(trimmed, audioId).duration).toBe(10);
  });

  it('deleting the video deletes its linked audio; deleting the audio alone does not delete the video', () => {
    const { audioId, p } = linkedProject();
    const gone = deleteClips(p, ['v1']);
    expect(findClip(gone, 'v1')).toBeNull();
    expect(findClip(gone, audioId)).toBeNull();
    // The link points follower → leader: deleting the follower alone
    // leaves the leader (deleting the audio must never delete the video).
    const gone2 = deleteClips(p, [audioId]);
    expect(findClip(gone2, 'v1')).toBeDefined();
    expect(findClip(gone2, audioId)).toBeNull();
  });

  it('deleting with linkage off deletes only the clip', () => {
    const { audioId, p } = linkedProject();
    const gone = deleteClips(p, ['v1'], { linkage: false });
    expect(findClip(gone, 'v1')).toBeNull();
    expect(findClip(gone, audioId)).toBeDefined();
  });

  it('deleting a main-track clip with magnet on packs the track', () => {
    const p = threeClipProject();
    const gone = deleteClips(p, ['c1'], { magnet: true });
    expect(theClip(gone, 'c2').start).toBe(0);
    expect(theClip(gone, 'c3').start).toBe(5);
  });
});

describe('CF-191 segments follow their clip (B-SEGLINK)', () => {
  function segProject(): { p: VidoraProject; segId: string } {
    const p = clipWith({ duration: 10, id: 'v1', name: 'V', start: 0, type: 'video' });
    const made = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 1, targetClipId: 'v1' })!;
    return { p: made.project, segId: made.segment.id };
  }

  it('moving the clip moves its segment by the same delta', () => {
    const { p, segId } = segProject();
    const moved = moveClips(p, [{ clipId: 'v1', newStart: 3 }])!;
    expect(theSeg(moved, segId).start).toBe(4);
  });

  it('moving with linkage off leaves the segment at its absolute span', () => {
    const { p, segId } = segProject();
    const moved = moveClips(p, [{ clipId: 'v1', newStart: 3 }], { linkage: false })!;
    expect(theSeg(moved, segId).start).toBe(1);
  });

  it('trimming the clip end clamps the segment to the new span', () => {
    const { p, segId } = segProject();
    const trimmed = trimClip(p, 'v1', 'end', -8)!;
    expect(theClip(trimmed, 'v1').duration).toBe(2);
    expect(theSeg(trimmed, segId).start).toBe(1);
    expect(theSeg(trimmed, segId).duration).toBe(1);
  });

  it('trimming the clip start removes a segment fully in the cut part', () => {
    const { p, segId } = segProject();
    const trimmed = trimClip(p, 'v1', 'start', 4)!;
    expect(theClip(trimmed, 'v1').start).toBe(4);
    expect(findSegment(trimmed, segId)).toBeNull();
  });

  it('trim still grows back with a segment present (v1.0.14 regression)', () => {
    const { p, segId } = segProject();
    const short = trimClip(p, 'v1', 'end', -2)!;
    expect(theClip(short, 'v1').duration).toBe(8);
    expect(theSeg(short, segId).duration).toBe(2);
    const back = trimClip(short, 'v1', 'end', 2)!;
    expect(theClip(back, 'v1').duration).toBe(10);
    expect(theSeg(back, segId).start).toBe(1);
    expect(theSeg(back, segId).duration).toBe(2);
  });

  it('splitting a clip splits a crossing segment in two', () => {
    const { p, segId } = segProject();
    const split = splitClipAt(p, 'v1', 2)!;
    const left = theSeg(split, segId);
    expect(left.start).toBe(1);
    expect(left.duration).toBe(1);
    expect(left.targetClipId).toBe('v1');
    const segs = split.tracks.flatMap((t) => t.segments ?? []);
    expect(segs).toHaveLength(2);
    const right = segs.find((s) => s.id !== segId)!;
    expect(right.start).toBe(2);
    expect(right.duration).toBe(1);
    // The effect track sits above the video track, so the right half
    // is found across all tracks, not on tracks[0].
    const rightClip = split.tracks.flatMap((t) => t.clips).find((c) => c.id !== 'v1')!;
    expect(right.targetClipId).toBe(rightClip.id);
  });

  it('splitting retargets a segment fully in the right half', () => {
    const p = clipWith({ duration: 10, id: 'v1', name: 'V', start: 0, type: 'video' });
    const made = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 6, targetClipId: 'v1' })!;
    const split = splitClipAt(made.project, 'v1', 4)!;
    const rightClip = split.tracks.flatMap((t) => t.clips).find((c) => c.id !== 'v1')!;
    expect(theSeg(split, made.segment.id).targetClipId).toBe(rightClip.id);
    expect(theSeg(split, made.segment.id).start).toBe(6);
  });

  it('deleting the clip deletes its segments', () => {
    const { p, segId } = segProject();
    const gone = deleteClips(p, ['v1']);
    expect(findSegment(gone, segId)).toBeNull();
    expect(linkedSegmentsFor(p, 'v1').map((s) => s.id)).toEqual([segId]);
  });
});

describe('CF-198 trim drag snap trap (snapTrimDelta)', () => {
  it('ignores a snap target that equals the edge’s current position (the packed-timeline trap)', () => {
    // Clip A [0,10) and clip B [10,20): trimming A's end left starts
    // exactly on B's start (10). The raw delta must pass through.
    expect(snapTrimDelta(9.83, 10, 10)).toBeCloseTo(-0.17, 2);
    expect(snapTrimDelta(9.5, 10, 10)).toBe(-0.5);
    expect(snapTrimDelta(10.5, 10, 10)).toBe(0.5);
  });

  it('still snaps to a DIFFERENT edge', () => {
    // Trimming A's end right toward B's start (10) from 8: snaps to 10.
    expect(snapTrimDelta(9.9, 8, 10)).toBe(2);
    // Trimming toward the playhead/marker at 5 from 8: snaps to 5.
    expect(snapTrimDelta(5.1, 8, 5)).toBe(-3);
  });

  it('with no snap target returns the raw delta', () => {
    expect(snapTrimDelta(7.5, 10, null)).toBe(-2.5);
    expect(snapTrimDelta(12, 10, null)).toBe(2);
  });
});

describe('CF-200 timecode frame off-by-one (formatTimecode)', () => {
  it('shows frame 01 for 10 + 1/30 s (float floor showed 00)', () => {
    expect(formatTimecode(10 + 1 / 30, 30)).toBe('00:00:10:01');
    expect(formatTimecode(0 + 1 / 30, 30)).toBe('00:00:00:01');
    expect(formatTimecode(29 + 29 / 30, 30)).toBe('00:00:29:29');
  });

  it('shows whole seconds and minutes correctly', () => {
    expect(formatTimecode(0, 30)).toBe('00:00:00:00');
    expect(formatTimecode(10, 30)).toBe('00:00:10:00');
    expect(formatTimecode(65.5, 30)).toBe('00:01:05:15');
    expect(formatTimecode(3661, 30)).toBe('01:01:01:00');
  });
});

describe('CF-187 ripple delete (pure op)', () => {
  it('removes the clip and pulls later clips on the same track earlier', () => {
    const p = threeClipProject();
    const next = rippleDeleteClip(p, 'c2');
    expect(findClip(next, 'c2')).toBeNull();
    expect(theClip(next, 'c1').start).toBe(0);
    expect(theClip(next, 'c3').start).toBe(5);
  });

  it('removes linked clips on other tracks without rippling them', () => {
    const p = clipWith({ duration: 10, id: 'v1', name: 'V', src: 'x.mp4', start: 0, type: 'video' });
    const detached = detachAudio(p, 'v1')!;
    const next = rippleDeleteClip(detached.project, 'v1');
    expect(findClip(next, 'v1')).toBeNull();
    expect(findClip(next, detached.audioClipId)).toBeNull();
  });

  it('with linkage off leaves linked clips alone', () => {
    const p = clipWith({ duration: 10, id: 'v1', name: 'V', src: 'x.mp4', start: 0, type: 'video' });
    const detached = detachAudio(p, 'v1')!;
    const next = rippleDeleteClip(detached.project, 'v1', { linkage: false });
    expect(findClip(next, 'v1')).toBeNull();
    expect(findClip(next, detached.audioClipId)).toBeDefined();
  });
});

describe('CF-193 Q/W ripple-trim to the playhead', () => {
  it('Q removes everything before the playhead and ripples left', () => {
    const p = threeClipProject();
    const next = trimToPlayhead(p, 'c2', 'start', 7)!;
    expect(findClip(next, 'c1')).toBeNull();
    expect(theClip(next, 'c2').start).toBe(0);
    expect(theClip(next, 'c2').duration).toBe(3);
    expect(theClip(next, 'c3').start).toBe(3);
  });

  it('W removes everything after the playhead and trims the covering clip', () => {
    const p = threeClipProject();
    const next = trimToPlayhead(p, 'c2', 'end', 7)!;
    expect(findClip(next, 'c3')).toBeNull();
    expect(theClip(next, 'c2').start).toBe(5);
    expect(theClip(next, 'c2').duration).toBe(2);
    expect(theClip(next, 'c1').start).toBe(0);
  });

  it('Q with nothing before the playhead returns null', () => {
    const p = threeClipProject();
    expect(trimToPlayhead(p, 'c1', 'start', 0)).toBeNull();
  });

  it('Q/W follow linked clips on their own tracks', () => {
    const p = clipWith({ duration: 10, id: 'v1', name: 'V', src: 'x.mp4', start: 0, type: 'video' });
    const detached = detachAudio(p, 'v1')!;
    const next = trimToPlayhead(detached.project, 'v1', 'start', 4)!;
    expect(theClip(next, 'v1').start).toBe(0);
    expect(theClip(next, 'v1').duration).toBe(6);
    expect(theClip(next, detached.audioClipId).start).toBe(0);
    expect(theClip(next, detached.audioClipId).duration).toBe(6);
  });
});

describe('CF-194 Close Gap', () => {
  it('closes a gap between two clips', () => {
    const p = threeClipProject();
    p.tracks[0].clips = [makeClip('c1', 0, 5), makeClip('c2', 8, 5), makeClip('c3', 13, 5)];
    const next = closeGap(p, 'track-video-1', 6)!;
    expect(theClip(next, 'c1').start).toBe(0);
    expect(theClip(next, 'c2').start).toBe(5);
    expect(theClip(next, 'c3').start).toBe(10);
  });

  it('closes a leading gap before the first clip', () => {
    const p = threeClipProject();
    p.tracks[0].clips = [makeClip('c1', 4, 5), makeClip('c2', 9, 5)];
    const next = closeGap(p, 'track-video-1', 2)!;
    expect(theClip(next, 'c1').start).toBe(0);
    expect(theClip(next, 'c2').start).toBe(5);
  });

  it('returns null when a clip covers the time, or nothing follows', () => {
    const p = threeClipProject();
    expect(closeGap(p, 'track-video-1', 2)).toBeNull();
    expect(closeGap(p, 'track-video-1', 20)).toBeNull();
  });

  it('returns null on a locked track', () => {
    const p = threeClipProject();
    p.tracks[0].clips = [makeClip('c1', 0, 5), makeClip('c2', 8, 5)];
    p.tracks[0].locked = true;
    expect(closeGap(p, 'track-video-1', 6)).toBeNull();
  });
});

describe('CF-192/193 split-all, track order, edit points', () => {
  it('splitAllAtPlayhead splits one clip per track', () => {
    const p = threeClipProject();
    p.tracks[1].clips = [makeClip('a1', 2, 6, { trackId: 'track-audio-1', type: 'audio' })];
    const next = splitAllAtPlayhead(p, 7)!;
    expect(next.tracks[0].clips).toHaveLength(4);
    expect(next.tracks[1].clips).toHaveLength(2);
    expect(theClip(next, 'c2').duration).toBe(2);
    expect(next.tracks[0].clips.find((c) => c.name === 'c2 (2)')?.duration).toBe(3);
  });

  it('splitAllAtPlayhead returns null when nothing crosses', () => {
    const p = threeClipProject();
    expect(splitAllAtPlayhead(p, 20)).toBeNull();
  });

  it('moveTrack moves a track up and down, and stops at the ends', () => {
    const p = threeClipProject();
    const up = moveTrack(p, 'track-audio-1', 'forward')!;
    expect(up.tracks[0].id).toBe('track-audio-1');
    expect(moveTrack(up, 'track-audio-1', 'forward')).toBeNull();
    const down = moveTrack(up, 'track-audio-1', 'back')!;
    expect(down.tracks[1].id).toBe('track-audio-1');
    expect(moveTrack(p, 'track-video-1', 'forward')).toBeNull();
  });

  it('editPoints lists clip edges, segment edges and marker times, sorted', () => {
    const p = clipWith({ duration: 10, id: 'v1', name: 'V', start: 0, type: 'video' });
    const made = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 3, targetClipId: 'v1' })!;
    expect(editPoints(made.project)).toEqual([0, 3, 5, 10]);
  });
});

describe('CF-192/197 shortcuts restored and rebound', () => {
  it('restores M (markers), Shift+Delete (ripple delete), Ctrl+D (duplicate)', () => {
    expect(DEFAULT_SHORTCUTS.addMarker).toBe('m');
    expect(DEFAULT_SHORTCUTS.rippleDelete).toBe('shift+delete');
    expect(DEFAULT_SHORTCUTS.duplicate).toBe('ctrl+d');
  });

  it('rebinds zoom-to-fit to Shift+Z and frame step to the bare arrows', () => {
    expect(DEFAULT_SHORTCUTS.zoomToFit).toBe('shift+z');
    expect(DEFAULT_SHORTCUTS.frameStepPrev).toBe('arrowleft');
    expect(DEFAULT_SHORTCUTS.frameStepNext).toBe('arrowright');
  });

  it('adds the Phase 2 bindings', () => {
    expect(DEFAULT_SHORTCUTS.trimStartToPlayhead).toBe('q');
    expect(DEFAULT_SHORTCUTS.trimEndToPlayhead).toBe('w');
    expect(DEFAULT_SHORTCUTS.toggleMainTrackMagnet).toBe('p');
    expect(DEFAULT_SHORTCUTS.toggleLinkage).toBe('shift+~');
    expect(DEFAULT_SHORTCUTS.clearSelection).toBe('escape');
    expect(DEFAULT_SHORTCUTS.splitAll).toBe('ctrl+shift+b');
    expect(DEFAULT_SHORTCUTS.group).toBe('ctrl+g');
    expect(DEFAULT_SHORTCUTS.ungroup).toBe('ctrl+shift+g');
    expect(DEFAULT_SHORTCUTS.insertText).toBe('ctrl+t');
    expect(DEFAULT_SHORTCUTS.toggleTrackLock).toBe('ctrl+l');
    expect(DEFAULT_SHORTCUTS.redoAlt).toBe('ctrl+y');
    expect(DEFAULT_SHORTCUTS.nextMarker).toBe('shift+m');
    expect(DEFAULT_SHORTCUTS.prevMarker).toBe('ctrl+shift+m');
    expect(DEFAULT_SHORTCUTS.prevEdit).toBe('arrowup');
    expect(DEFAULT_SHORTCUTS.nextEdit).toBe('arrowdown');
    expect(DEFAULT_SHORTCUTS.goToStart).toBe('home');
    expect(DEFAULT_SHORTCUTS.goToEnd).toBe('end');
  });
});

describe('store: selection (CF-188/189/190)', () => {
  it('selectRange selects every clip between anchor and target in time order', () => {
    const s = openWith(threeClipProject());
    s.selectClip('c1');
    s.selectRange('c1', 'c3');
    expect(useProjectStore.getState().selectedClipIds).toEqual(['c1', 'c2', 'c3']);
    s.selectRange('c3', 'c1');
    expect(useProjectStore.getState().selectedClipIds).toEqual(['c1', 'c2', 'c3']);
  });

  it('selectRange falls back to a plain select across tracks', () => {
    const p = threeClipProject();
    p.tracks[1].clips = [makeClip('a1', 0, 5, { trackId: 'track-audio-1', type: 'audio' })];
    const s = openWith(p);
    s.selectClip('c1');
    s.selectRange('c1', 'a1');
    expect(useProjectStore.getState().selectedClipIds).toEqual(['a1']);
  });

  it('selectBox sets the given ids, additive merges', () => {
    const s = openWith(threeClipProject());
    s.selectBox(['c1', 'c3'], false);
    expect(useProjectStore.getState().selectedClipIds).toEqual(['c1', 'c3']);
    s.selectBox(['c2'], true);
    expect(useProjectStore.getState().selectedClipIds).toEqual(['c1', 'c3', 'c2']);
  });

  it('plain select picks the whole linked set; Alt-click picks one clip alone', () => {
    const p = clipWith({ duration: 10, id: 'v1', name: 'V', src: 'x.mp4', start: 0, type: 'video' });
    const detached = detachAudio(p, 'v1')!;
    const s = openWith(detached.project);
    s.selectClip('v1');
    expect(useProjectStore.getState().selectedClipIds.sort()).toEqual(['v1', detached.audioClipId].sort());
    s.selectClip('v1', false, true);
    expect(useProjectStore.getState().selectedClipIds).toEqual(['v1']);
  });

  it('clearSelection clears clips, gap and anchor', () => {
    const s = openWith(threeClipProject());
    s.selectClip('c1');
    s.selectGap('track-video-1', 0, 0);
    s.clearSelection();
    const cur = useProjectStore.getState();
    expect(cur.selectedClipIds).toEqual([]);
    expect(cur.selectedGap).toBeNull();
    expect(cur.selectionAnchorId).toBeNull();
  });
});

describe('store: magnet, ripple, gap (CF-186/187/194)', () => {
  it('turning the magnet on packs the main track; off leaves gaps after a delete', () => {
    const p = threeClipProject();
    p.tracks[0].clips = [makeClip('c1', 0, 5), makeClip('c2', 8, 5), makeClip('c3', 13, 5)];
    const s = openWith(p);
    s.setMainTrackMagnet(false);
    s.selectClip('c1');
    s.deleteSelected();
    expect(theClip(useProjectStore.getState().project!, 'c2').start).toBe(8);
    s.setMainTrackMagnet(true);
    expect(theClip(useProjectStore.getState().project!, 'c2').start).toBe(0);
    expect(theClip(useProjectStore.getState().project!, 'c3').start).toBe(5);
  });

  it('deleteSelected with the ripple toggle on ripples the track', () => {
    const s = openWith(threeClipProject());
    s.setRipple(true);
    s.selectClip('c1');
    s.deleteSelected();
    const cur = useProjectStore.getState();
    expect(theClip(cur.project!, 'c2').start).toBe(0);
    expect(theClip(cur.project!, 'c3').start).toBe(5);
  });

  it('deleteSelected with a selected gap closes it', () => {
    const p = threeClipProject();
    p.tracks[0].clips = [makeClip('c1', 0, 5), makeClip('c2', 8, 5)];
    const s = openWith(p);
    s.selectGap('track-video-1', 5, 8);
    s.deleteSelected();
    expect(theClip(useProjectStore.getState().project!, 'c2').start).toBe(5);
  });

  it('closeGapAt closes the gap at a time', () => {
    const p = threeClipProject();
    p.tracks[0].clips = [makeClip('c1', 0, 5), makeClip('c2', 8, 5)];
    const s = openWith(p);
    s.closeGapAt('track-video-1', 6);
    expect(theClip(useProjectStore.getState().project!, 'c2').start).toBe(5);
  });
});

describe('store: markers (CF-192, B-MARKER)', () => {
  it('addMarkerAt adds a marker with a stable id; toggleMarkerAtPlayhead removes a near one', () => {
    const s = freshStore();
    s.setPlayhead(2);
    s.addMarkerAt(2);
    const markers = useProjectStore.getState().project!.markers;
    expect(markers).toHaveLength(2);
    const added = markers.find((m) => m.time === 2)!;
    expect(added.id).toBeTruthy();
    s.toggleMarkerAtPlayhead();
    expect(useProjectStore.getState().project!.markers).toHaveLength(1);
  });

  it('rename / recolour / delete a marker by id; next/prev marker move the playhead', () => {
    const s = freshStore();
    s.setPlayhead(0);
    s.addMarkerAt(4);
    const added = useProjectStore.getState().project!.markers.find((m) => m.time === 4)!;
    s.renameMarker(added.id!, 'Chorus');
    expect(useProjectStore.getState().project!.markers.find((m) => m.time === 4)?.label).toBe('Chorus');
    const before = useProjectStore.getState().project!.markers.find((m) => m.time === 4)!.color;
    s.cycleMarkerColor(added.id!);
    expect(useProjectStore.getState().project!.markers.find((m) => m.time === 4)!.color).not.toBe(before);
    s.nextMarker();
    expect(useProjectStore.getState().playhead).toBe(4);
    s.prevMarker();
    expect(useProjectStore.getState().playhead).toBe(0);
    s.deleteMarker(added.id!);
    expect(useProjectStore.getState().project!.markers.find((m) => m.time === 4)).toBeUndefined();
  });
});

describe('store: group / compound / link / segment-link (CF-190/191, B-GROUP)', () => {
  it('groupSelected groups 2+ clips; ungroupSelected ungroups them', () => {
    const s = openWith(threeClipProject());
    s.selectBox(['c1', 'c2'], false);
    s.groupSelected();
    const cur = useProjectStore.getState();
    const g1 = theClip(cur.project!, 'c1').groupId;
    expect(g1).toBeTruthy();
    expect(theClip(cur.project!, 'c2').groupId).toBe(g1);
    s.ungroupSelected();
    expect(theClip(useProjectStore.getState().project!, 'c1').groupId).toBeUndefined();
  });

  it('makeCompoundSelected replaces 2+ clips with one compound clip', () => {
    const s = openWith(threeClipProject());
    s.selectBox(['c1', 'c2'], false);
    s.makeCompoundSelected();
    const cur = useProjectStore.getState();
    expect(cur.project!.tracks[0].clips).toHaveLength(2);
    const compound = cur.project!.tracks[0].clips.find((c) => c.isCompound)!;
    expect(compound.duration).toBe(10);
  });

  it('linkClipToBelow / unlinkClip / toggleClipLink wire an overlay to the clip below', () => {
    const p = threeClipProject();
    const text = makeClip('t1', 6, 2, { trackId: 'track-text-1', type: 'text' });
    p.tracks.push(makeTrack('track-text-1', 'text', 'Text 1', [text]));
    const s = openWith(p);
    s.linkClipToBelow('t1');
    expect(theClip(useProjectStore.getState().project!, 't1').linkedToClipId).toBe('c2');
    s.unlinkClip('t1');
    expect(theClip(useProjectStore.getState().project!, 't1').linked).toBe(false);
    expect(theClip(useProjectStore.getState().project!, 't1').linkedToClipId).toBeUndefined();
  });

  it('setSegmentLinked unlinks a segment so it stops following its clip', () => {
    const p = clipWith({ duration: 10, id: 'v1', name: 'V', start: 0, type: 'video' });
    const made = addEffectSegment(p, { duration: 2, effect: FX, kind: 'effect', start: 1, targetClipId: 'v1' })!;
    const s = openWith(made.project);
    s.setSegmentLinked(made.segment.id, false);
    s.selectClip('v1');
    s.moveSelected(3);
    expect(theSeg(useProjectStore.getState().project!, made.segment.id).start).toBe(1);
  });

  it('pasteClipboardAt pastes at the clicked time on the clicked track', () => {
    const s = openWith(threeClipProject());
    s.selectClip('c1');
    s.copySelected();
    s.pasteClipboardAt('track-video-1', 20);
    const cur = useProjectStore.getState();
    const pasted = cur.project!.tracks[0].clips.find((c) => c.start === 20)!;
    expect(pasted).toBeDefined();
    expect(pasted.name).toBe('c1 copy');
  });
});

describe('store: split / Q/W fallbacks and track props (CF-193/195)', () => {
  it('splitAtPlayhead with no selection splits the main-track clip under the playhead', () => {
    const s = openWith(threeClipProject());
    s.setPlayhead(7);
    s.splitAtPlayhead();
    const cur = useProjectStore.getState();
    expect(cur.project!.tracks[0].clips).toHaveLength(4);
    expect(theClip(cur.project!, 'c2').duration).toBe(2);
  });

  it('trimToPlayhead (Q) with no selection trims the main-track clip under the playhead', () => {
    const s = openWith(threeClipProject());
    s.setPlayhead(7);
    s.trimToPlayhead('start');
    const cur = useProjectStore.getState();
    expect(findClip(cur.project!, 'c1')).toBeNull();
    expect(theClip(cur.project!, 'c2').start).toBe(0);
    expect(theClip(cur.project!, 'c2').duration).toBe(3);
  });

  it('setTrackProp sets solo, volume, name and height', () => {
    const s = openWith(threeClipProject());
    s.setTrackProp('track-video-1', { solo: true, volume: 1.5, name: 'Main', height: 80 });
    const track = useProjectStore.getState().project!.tracks[0];
    expect(track.solo).toBe(true);
    expect(track.volume).toBe(1.5);
    expect(track.name).toBe('Main');
    expect(track.height).toBe(80);
  });

  it('moveTrack moves a track in the stack; prev/next edit point jump', () => {
    const s = openWith(threeClipProject());
    s.moveTrack('track-audio-1', 'forward');
    expect(useProjectStore.getState().project!.tracks[0].id).toBe('track-audio-1');
    s.setPlayhead(0);
    s.nextEditPoint();
    expect(useProjectStore.getState().playhead).toBe(5);
    s.prevEditPoint();
    expect(useProjectStore.getState().playhead).toBe(0);
  });

  it('multi-select move moves every selected clip by the same delta', () => {
    const s = openWith(threeClipProject());
    s.selectBox(['c1', 'c3'], false);
    s.moveSelected(2);
    const cur = useProjectStore.getState();
    expect(theClip(cur.project!, 'c1').start).toBe(2);
    expect(theClip(cur.project!, 'c3').start).toBe(12);
    expect(theClip(cur.project!, 'c2').start).toBe(5);
  });

  it('undo covers a whole drag (one undo step per drag)', () => {
    const s = openWith(threeClipProject());
    s.selectClip('c1');
    const before = useProjectStore.getState().undoStack.length;
    s.snapshot();
    s.moveSelected(3);
    s.moveSelected(4);
    s.undo();
    const cur = useProjectStore.getState();
    expect(theClip(cur.project!, 'c1').start).toBe(0);
    expect(cur.undoStack.length).toBe(before);
  });
});
