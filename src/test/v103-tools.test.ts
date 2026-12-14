import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SAMPLE_PROJECT } from '../schema/project';
import { TOOL_EFFECT_DEFS, anyEffectDef, cssFilterForEffects, toolEffectDef } from '../lib/effects';
import { TRANSITION_NAV } from '../components/TransitionsPanel';
import { useProjectStore } from '../store/projectStore';

/**
 * v1.0.3 follow-up round (Web check 2026-11-25):
 * - Filters Tools (Enhance, 4K, HD Upscale, Quality Restoration,
 *   Night-view Color, HD Cam 2, HD Pet) apply directly as clip effects
 *   with Intensity only — no AI-tools overlay.
 * - Transitions "Pals" removed (not a CapCut category).
 * - Tiles are square ~70px (Playwright probe covers the geometry;
 *   node has no layout here).
 */

function freshStore() {
  const s = useProjectStore.getState();
  s.openProject(structuredClone(SAMPLE_PROJECT));
  return useProjectStore.getState();
}

const TOOL_LABELS = ['Enhance', '4K', 'HD Upscale', 'Quality Restoration', 'Night-view Color', 'HD Cam 2', 'HD Pet'];

describe('v1.0.3 Tools — the 7 Web tools exist as direct-apply effects', () => {
  it('TOOL_EFFECT_DEFS has exactly the 7 Web Tools labels', () => {
    expect(TOOL_EFFECT_DEFS.map((d) => d.name).sort()).toEqual([...TOOL_LABELS].sort());
  });

  it('v1.0.16 (GAP-03): the Tools group is BACK in the Filters panel as click-to-segment — CapCut Web shows the Tools row in Filters (§3); a click creates a segment on the track above the clip (see E-FX-SEGMENT.md). The v1.0.14 removal (CF-103, desktop has no Tools group in Filters) is superseded for the click path; the desktop placement question stays open.', () => {
    const src = readFileSync(join(process.cwd(), 'src/components/FiltersPanel.tsx'), 'utf8');
    expect(src).toContain('aria-label="Filter tools"');
    expect(src).toContain('applyTool');
    expect(src).toContain('addEffectSegment');
    expect(src).not.toContain('FILTER_TOOLS');
    expect(src).not.toContain('aria-label="Applied tools"');
    for (const def of TOOL_EFFECT_DEFS) {
      expect(toolEffectDef(def.id)?.name).toBe(def.name);
      expect(anyEffectDef(def.id)?.name).toBe(def.name);
    }
  });

  it('every tool def has a CSS filter that visibly changes the preview and scales with intensity', () => {
    for (const def of TOOL_EFFECT_DEFS) {
      expect(def.css).toBeDefined();
      expect(Object.keys(def.params)).toEqual([]);
      const full = def.css!({}, 1);
      const none = def.css!({}, 0);
      expect(full).not.toBe('none');
      expect(full).not.toBe(none);
      // At intensity 0 the filter is the identity (all factors 1.00).
      expect(none).toMatch(/1\.00/);
      expect(none).not.toMatch(/1\.(0[1-9]|[1-9])/);
    }
  });

  it('cssFilterForEffects includes a tool effect (so the compositor shows it)', () => {
    const css = cssFilterForEffects([{ id: 'fx1', intensity: 1, name: 'tool-hd-cam-2', params: {} }]);
    expect(css).toContain('contrast(1.15)');
    expect(css).toContain('saturate(1.20)');
  });

  it('tool effects are NOT in the Effects panel catalog', async () => {
    const { EFFECT_CATALOG } = await import('../lib/effects');
    expect(EFFECT_CATALOG.some((d) => d.id.startsWith('tool-'))).toBe(false);
  });
});

describe('v1.0.3 Tools — store apply / intensity / remove', () => {
  it('click-apply adds the tool to the selected video clip at intensity 1', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    const res = s.addEffect('tool-enhance');
    expect(res.status).toBe('applied');
    const clip = useProjectStore.getState().project!.tracks[0].clips[0];
    expect(clip.effects).toHaveLength(1);
    expect(clip.effects[0].name).toBe('tool-enhance');
    expect(clip.effects[0].intensity).toBe(1);
  });

  it('intensity updates and removal work (Intensity-only control)', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    s.addEffect('tool-night-view');
    const clip0 = useProjectStore.getState().project!.tracks[0].clips[0];
    const fxId = clip0.effects[0].id;
    s.updateEffect(fxId, { intensity: 0.5 });
    expect(useProjectStore.getState().project!.tracks[0].clips[0].effects[0].intensity).toBe(0.5);
    s.removeEffect(fxId);
    expect(useProjectStore.getState().project!.tracks[0].clips[0].effects).toHaveLength(0);
  });

  it('applying the same tool twice reports already (no duplicate stack)', () => {
    const s = freshStore();
    s.selectClip('clip-sample-1');
    expect(s.addEffect('tool-4k').status).toBe('applied');
    expect(s.addEffect('tool-4k').status).toBe('already');
    expect(useProjectStore.getState().project!.tracks[0].clips[0].effects).toHaveLength(1);
  });
});

describe('v1.0.3 Transitions — no Pals category', () => {
  it('TRANSITION_NAV has no Pals', () => {
    expect([...TRANSITION_NAV]).not.toContain('Pals');
    expect([...TRANSITION_NAV]).toEqual(['Trending', 'Classic', 'NEW', 'Hits', 'Cartoon', 'Overlay', 'Light', 'Camera', 'Blur', 'Basic', 'Mask', 'Slide', 'Glitch', 'Distortion']);
  });
});
