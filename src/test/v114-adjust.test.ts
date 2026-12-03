import { describe, expect, it } from 'vitest';
import { SAMPLE_PROJECT, clipTypeSchema, parseProject, trackKindSchema } from '../schema/project';
import { lutExtension, parse3dl } from '../lib/lutImport';
import { useProjectStore } from '../store/projectStore';

const IDENTITY_3DL = `# identity 2x2x2
0 0 0
1023 0 0
0 1023 0
1023 1023 0
0 0 1023
1023 0 1023
0 1023 1023
1023 1023 1023
`;

function freshStore() {
  const s = useProjectStore.getState();
  s.openProject(structuredClone(SAMPLE_PROJECT));
  return useProjectStore.getState();
}

describe('v1.0.14 CF-123 — .3dl LUT parsing', () => {
  it('parses a valid 2x2x2 .3dl file (10-bit scale)', () => {
    const parsed = parse3dl(IDENTITY_3DL, 'identity');
    expect(parsed.size).toBe(2);
    expect(parsed.title).toBe('identity');
    expect(parsed.data.length).toBe(24);
    expect(parsed.data[0]).toBe(0);
    expect(parsed.data[3]).toBe(1);
    expect(parsed.data[23]).toBe(1);
  });

  it('ignores # comments and blank lines', () => {
    const parsed = parse3dl('# comment\n\n' + IDENTITY_3DL);
    expect(parsed.size).toBe(2);
  });

  it('detects the 12-bit scale when a value exceeds 1023', () => {
    const text = IDENTITY_3DL.replaceAll('1023', '4095');
    const parsed = parse3dl(text);
    expect(parsed.size).toBe(2);
    expect(parsed.data[3]).toBe(1);
  });

  it('rejects files whose entry count is not a cube', () => {
    expect(() => parse3dl('0 0 0\n1023 0 0\n')).toThrow(/not a cube/);
    expect(() => parse3dl('')).toThrow(/no RGB entries/);
    expect(() => parse3dl('0 0 5000\n'.repeat(8))).toThrow(/out of range/);
  });

  it('lutExtension lower-cases the extension', () => {
    expect(lutExtension('Look.3DL')).toBe('3dl');
    expect(lutExtension('look.cube')).toBe('cube');
    expect(lutExtension('noext')).toBe('');
  });
});

describe('v1.0.14 CF-124/126/130/133 — adjustment schema', () => {
  it("clipTypeSchema and trackKindSchema accept 'adjustment'", () => {
    expect(clipTypeSchema.parse('adjustment')).toBe('adjustment');
    expect(trackKindSchema.parse('adjustment')).toBe('adjustment');
  });

  it('new Basic sliders default to 0 and per-colour HSL defaults empty', () => {
    const parsed = parseProject(structuredClone(SAMPLE_PROJECT));
    const adj = parsed.tracks[0].clips[0].adjustment;
    expect(adj.lightness).toBe(0);
    expect(adj.clarity).toBe(0);
    expect(adj.particles).toBe(0);
    expect(adj.fade).toBe(0);
    expect(adj.vignette).toBe(0);
    expect(adj.hslPerColor).toEqual({});
  });

  it('per-axis scale defaults to uniform 1×', () => {
    const parsed = parseProject(structuredClone(SAMPLE_PROJECT));
    const clip = parsed.tracks[0].clips[0];
    expect(clip.scaleX).toBe(1);
    expect(clip.scaleY).toBe(1);
    expect(clip.uniformScale).toBe(true);
  });

  it('old documents without the new fields still parse (defaults fill in)', () => {
    const old = structuredClone(SAMPLE_PROJECT) as unknown as Record<string, unknown>;
    const tracks = old.tracks as Record<string, unknown>[];
    const clip = (tracks[0].clips as Record<string, unknown>[])[0];
    delete clip.scaleX;
    delete clip.scaleY;
    delete clip.uniformScale;
    const adj = clip.adjustment as Record<string, unknown>;
    delete adj.lightness;
    delete adj.clarity;
    delete adj.particles;
    delete adj.fade;
    delete adj.vignette;
    delete adj.hslPerColor;
    const parsed = parseProject(old);
    const out = parsed.tracks[0].clips[0];
    expect(out.scaleX).toBe(1);
    expect(out.uniformScale).toBe(true);
    expect(out.adjustment.lightness).toBe(0);
    expect(out.adjustment.hslPerColor).toEqual({});
  });
});

describe('v1.0.14 CF-121/122/124 — adjustment clips on the timeline', () => {
  it('creates an adjustment track ABOVE the video track with an Adjust1 clip spanning the selected clip', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    const id = s.addAdjustmentClip();
    expect(id).not.toBeNull();
    const project = useProjectStore.getState().project!;
    expect(project.tracks[0].kind).toBe('adjustment');
    const track = project.tracks[0];
    expect(track.clips).toHaveLength(1);
    const clip = track.clips[0];
    expect(clip.id).toBe(id);
    expect(clip.type).toBe('adjustment');
    expect(clip.name).toBe('Adjust1');
    expect(clip.start).toBe(0);
    expect(clip.duration).toBe(10);
    expect(useProjectStore.getState().selectedClipIds).toEqual([id]);
  });

  it('re-selects the existing adjustment clip instead of duplicating it', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    const first = s.addAdjustmentClip();
    const second = s.addAdjustmentClip();
    expect(second).toBe(first);
    const project = useProjectStore.getState().project!;
    expect(project.tracks.flatMap((t) => t.clips).filter((c) => c.type === 'adjustment')).toHaveLength(1);
  });

  it('spans the whole project when nothing is selected', () => {
    const s = freshStore();
    const id = s.addAdjustmentClip();
    const project = useProjectStore.getState().project!;
    const clip = project.tracks[0].clips.find((c) => c.id === id)!;
    expect(clip.start).toBe(0);
    expect(clip.duration).toBe(10);
  });

  it('deleteTrack removes the adjustment track and clears the selection', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    const id = s.addAdjustmentClip();
    const project = useProjectStore.getState().project!;
    const trackId = project.tracks[0].id;
    useProjectStore.getState().deleteTrack(trackId);
    const after = useProjectStore.getState().project!;
    expect(after.tracks.find((t) => t.id === trackId)).toBeUndefined();
    expect(after.tracks.flatMap((t) => t.clips).find((c) => c.id === id)).toBeUndefined();
    expect(useProjectStore.getState().selectedClipIds).toEqual([]);
  });
});

describe('v1.0.14 CF-123 — LUT import through the store', () => {
  it('imports a .3dl file onto the selected clip', async () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    const file = new File([IDENTITY_3DL], 'identity.3dl', { type: 'text/plain' });
    const err = await useProjectStore.getState().importLutFile(file);
    expect(err).toBeNull();
    const clip = useProjectStore.getState().project!.tracks[0].clips[0];
    expect(clip.lut?.name).toBe('identity');
    expect(clip.lut?.size).toBe(2);
    expect(clip.lut?.source).toBe('imported');
  });

  it('still imports .cube files and rejects other extensions', async () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    const cube = new File(
      ['TITLE "Identity"\nLUT_3D_SIZE 2\n0.0 0.0 0.0\n1.0 0.0 0.0\n0.0 1.0 0.0\n1.0 1.0 0.0\n0.0 0.0 1.0\n1.0 0.0 1.0\n0.0 1.0 1.0\n1.0 1.0 1.0\n'],
      'identity.cube',
      { type: 'text/plain' },
    );
    expect(await useProjectStore.getState().importLutFile(cube)).toBeNull();
    const bad = new File(['not a lut'], 'look.txt', { type: 'text/plain' });
    expect(await useProjectStore.getState().importLutFile(bad)).toMatch(/Only .cube and .3dl/);
  });
});

describe('v1.0.14 CF-138 — autosave timestamp', () => {
  it('saveNow stamps lastSavedAt as an ISO timestamp', () => {
    const s = freshStore();
    s.saveNow();
    const at = useProjectStore.getState().lastSavedAt;
    expect(at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    // HH:MM:SS rendering (what the TopBar shows) is 8 chars.
    expect(new Date(at!).toLocaleTimeString('en-GB', { hour12: false })).toMatch(/^\d{2}:\d{2}:\d{2}$/);
  });
});
