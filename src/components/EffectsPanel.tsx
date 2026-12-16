import { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip } from '../lib/timeline';
import { EFFECT_CATALOG, anyEffectDef, type EffectDef } from '../lib/effects';
import { GLSL_EFFECT_CATALOG, GLSL_PRO_ROWS, searchGlslEffects, type GlslEffectDef } from '../lib/glslEffects';
import { isGlslSupported, renderGlslFrame } from '../lib/glsl';
import { effectPhotoDataUrl } from '../lib/tileThumbs';
import { brightTileCanvas } from '../lib/brightTile';
import { tileIsPro, tilePreviewSeed } from '../lib/tileLibrary';
import { canShowEffects } from '../lib/panelDrag';
import CapCutTile, { DeferredTileImg } from './CapCutTile';
import PanelShell, { PanelSearch, PRO_NOTE, SectionHeading, SubNavGroup, SubNavItem } from './PanelShell';

/**
 * Effects panel. Rail order / rows come from the data (see
 * docs/behavior + catalog): Favorites + Video effects + Body effects.
 *
 * v1.0.45 (tiles round, audit 2026-12-14): tiles are the shared
 * CapCutTile — square preview with the effect actually applied to a
 * distinct seeded scene per tile, name BELOW the tile, Pro diamond
 * on ~82% of tiles (tileIsPro), heart favourite, download circle =
 * download into the local library (never a PNG file), "+" hover-only
 * after download. No hint boxes. Behaviour per
 * tiles-behavior-research-2026-12-14.md: click = preview only
 * (selected tile + animated preview strip + status — the store has
 * no temporary-preview API, so nothing is applied or written to the
 * project on click); "+" creates the effect segment above the clip
 * at the playhead; drag onto a clip / empty track area lands at the
 * drop point (TimelineShell). Pro tiles apply freely (export gate
 * is elsewhere). Search / rail / panel stay open after apply.
 */
export const VIDEO_EFFECT_NAV = ['Trending', 'New Year', 'Classic', 'Magic cutout', 'NEW', 'Hits', 'Intro & Outro', 'Wild Pics', 'Party', 'Motion', '3D', 'Light', 'Edits', 'Christmas', 'Retro', 'Glitch', 'Distortion', 'Decor', 'Screen', 'Sparkle', 'Texture', 'Comics', 'Split', 'Graffiti', 'Celebrate'] as const;
export const BODY_EFFECT_NAV = ['Trending', 'Pro', 'Clone', 'Glowing lines', 'Stroke', 'Basic', 'Bling', 'Fire', 'Party', 'Lights', 'Dreamy', 'Blur', 'Portrait', 'Background'] as const;

type EffectNav = { category: string; group: 'video' | 'body' | 'favorites' };

interface TilePreview {
  cacheKey: string;
  id: string;
  make: () => string;
  name: string;
}

/** Click-preview strip: the tile artwork, larger and slowly zooming
 * (CapCut previews on click; the store has no on-clip preview API,
 * so the preview is the tile's own rendered still, animated). */
function TilePreviewStrip({ onClose, preview }: { onClose: () => void; preview: TilePreview }) {
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const t = window.setInterval(() => setZoomed((z) => !z), 1400);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div role="status" className="mt-2 flex items-center gap-3 rounded-lg border border-[#2E2E2E] bg-[#242424] p-2">
      <div className="h-20 w-32 shrink-0 overflow-hidden rounded-md">
        <div
          className="h-full w-full transition-transform duration-[1400ms] ease-in-out"
          style={{ transform: zoomed ? 'scale(1.18) translate(-2%, 2%)' : 'scale(1)' }}
        >
          <DeferredTileImg cacheKey={preview.cacheKey} make={preview.make} />
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-zinc-100">Previewing “{preview.name}”</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-[#A8A8A8]">
          Preview only — nothing applied yet. Hover the tile and press + to add it as a segment at the playhead, or drag it onto a clip.
        </p>
      </div>
      <button type="button" onClick={onClose} aria-label="Close preview" className="shrink-0 rounded border border-zinc-700 px-1.5 text-zinc-400">×</button>
    </div>
  );
}

export default function EffectsPanel() {
  const project = useProjectStore((s) => s.project);
  // Settings → Performance: Auto-render gates the tile still renders.
  const autoRender = useProjectStore((s) => s.autoRender);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const selectedSegmentId = useProjectStore((s) => s.selectedSegmentId);
  const playhead = useProjectStore((s) => s.playhead);
  const setPlayhead = useProjectStore((s) => s.setPlayhead);
  const addEffectSegment = useProjectStore((s) => s.addEffectSegment);
  const selectSegment = useProjectStore((s) => s.selectSegment);
  const removeEffectSegment = useProjectStore((s) => s.removeEffectSegment);
  const removeEffect = useProjectStore((s) => s.removeEffect);
  const updateEffect = useProjectStore((s) => s.updateEffect);
  const [query, setQuery] = useState('');
  const [effectNav, setEffectNav] = useState<EffectNav>({ category: 'Trending', group: 'video' });
  const [applyNote, setApplyNote] = useState<string | null>(null);
  const [proNote, setProNote] = useState<string | null>(null);
  const [preview, setPreview] = useState<TilePreview | null>(null);
  const appliedRef = useRef<HTMLDivElement>(null);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vidora.effect-favorites.v1') ?? '[]') as string[];
    } catch {
      return [];
    }
  });

  const toggleFavorite = (id: string) => {
    setFavorites((f) => {
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      localStorage.setItem('vidora.effect-favorites.v1', JSON.stringify(next));
      return next;
    });
  };

  const selectNav = (nav: EffectNav) => {
    setEffectNav(nav);
    setProNote(nav.group === 'body' && GLSL_PRO_ROWS.includes(nav.category) ? PRO_NOTE : null);
  };

  const selectedClip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  // A selected segment empties the clip selection — target its clip.
  const segmentTarget = project && selectedSegmentId
    ? (() => {
        const seg = project.tracks.flatMap((t) => t.segments ?? []).find((x) => x.id === selectedSegmentId);
        return seg ? findClip(project, seg.targetClipId)?.clip ?? null : null;
      })()
    : null;
  const clip = selectedClip ?? segmentTarget;
  const glslSupported = useMemo(() => isGlslSupported(), []);
  const showsEffects = clip ? canShowEffects(clip.type) : false;

  /** Topmost video/image clip under the playhead ("+" applies at the
   * playhead even when nothing is selected). */
  const clipUnderPlayhead = () => {
    if (!project) return null;
    for (const track of project.tracks) {
      const hit = track.clips.find(
        (c) => canShowEffects(c.type) && playhead >= c.start && playhead < c.start + c.duration,
      );
      if (hit) return hit;
    }
    return null;
  };

  const applyEffect = (defId: string, glsl = false) => {
    if (glsl && !glslSupported) {
      setApplyNote('WebGL2 is not available in this browser, so GLSL effects cannot be applied here. The classic effects still work.');
      return;
    }
    const under = clipUnderPlayhead();
    const target = clip ?? under;
    if (!target) {
      setApplyNote('Select a video or image clip on the timeline, or move the playhead over one, then press + again.');
      return;
    }
    // At the clip's end, pull the playhead back so a full segment
    // fits inside the clip instead of a 0.1s orphan.
    let clampedNote: string | null = null;
    if (playhead > target.start + target.duration - 0.5 && playhead < target.start + target.duration) {
      const back = Math.max(target.start, target.start + target.duration - Math.min(2, target.duration));
      setPlayhead(back);
      clampedNote = `Playhead was at the end of “${target.name}”, so it moved back to ${back.toFixed(2)}s and the segment fits inside the clip.`;
    }
    // Explicit target when it can show effects; the no-arg path keeps
    // the store's redirect (sticker/text selection → video clip under
    // the playhead).
    const res = segmentTarget && !selectedClip
      ? addEffectSegment(defId, segmentTarget.id)
      : selectedClip && canShowEffects(selectedClip.type)
        ? addEffectSegment(defId, selectedClip.id)
        : !selectedClip && under
          ? addEffectSegment(defId, under.id)
          : addEffectSegment(defId);
    if (res.status === 'redirected') {
      setApplyNote(`“${clip?.name ?? 'Sticker'}” can't show effects — segment added above the video clip “${res.targetName ?? ''}” under the playhead instead.`);
    } else if (res.status === 'blocked' || res.status === 'no-clip') {
      setApplyNote('This clip can’t show effects, and there is no video clip under the playhead to apply it to.');
    } else if (res.status === 'already') {
      setApplyNote('That effect already covers this time on this clip — move the playhead to a free spot to add it again.');
    } else {
      setApplyNote(clampedNote);
    }
    if (clampedNote && res.status === 'redirected') {
      setApplyNote((prev) => (prev && prev !== clampedNote ? `${clampedNote} ${prev}` : clampedNote));
    }
    requestAnimationFrame(() => appliedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };

  const clipSegments = clip
    ? (project?.tracks ?? []).flatMap((t) => t.segments ?? []).filter((s) => s.targetClipId === clip.id)
    : [];

  const results = useMemo(() => {
    if (query) {
      const glsl = searchGlslEffects(query);
      const classic = EFFECT_CATALOG.filter((d) => `${d.name} ${d.description}`.toLowerCase().includes(query.toLowerCase()));
      return { classic, glsl };
    }
    if (effectNav.group === 'favorites') {
      return {
        classic: EFFECT_CATALOG.filter((d) => favorites.includes(d.id)),
        glsl: GLSL_EFFECT_CATALOG.filter((d) => favorites.includes(d.id)),
      };
    }
    if (effectNav.group === 'body') {
      return { classic: [], glsl: GLSL_EFFECT_CATALOG.filter((d) => d.rows.body.includes(effectNav.category)) };
    }
    if (effectNav.category === 'Classic') {
      return { classic: EFFECT_CATALOG, glsl: GLSL_EFFECT_CATALOG.filter((d) => d.rows.video.includes('Classic')) };
    }
    return { classic: [], glsl: GLSL_EFFECT_CATALOG.filter((d) => d.rows.video.includes(effectNav.category)) };
  }, [query, effectNav, favorites]);

  const heading = query
    ? `Results for "${query}"`
    : effectNav.group === 'favorites'
      ? 'Favorites'
      : effectNav.category;

  /** Distinct seeded scene per tile with the effect actually applied
   * (classic: effectPhotoDataUrl; GLSL: the compositor's shader). */
  const classicArt = (def: EffectDef, index: number): TilePreview => {
    const seed = tilePreviewSeed('effect', def.id, index);
    return {
      cacheKey: `effect:${def.id}:${seed}:${autoRender ? 'fx' : 'plain'}`,
      id: def.id,
      make: () => (autoRender
        ? effectPhotoDataUrl(def, brightTileCanvas(seed, 160, 160), 160, 160)
        : brightTileCanvas(seed, 160, 160).toDataURL('image/jpeg', 0.72)),
      name: def.name,
    };
  };
  const glslArt = (def: GlslEffectDef, index: number): TilePreview => {
    const seed = tilePreviewSeed('effect', def.id, index);
    return {
      cacheKey: `effect:${def.id}:${seed}:${autoRender ? 'fx' : 'plain'}`,
      id: def.id,
      make: () => {
        const scene = brightTileCanvas(seed, 160, 160);
        const out = autoRender
          ? renderGlslFrame(scene, [{ body: def.body, intensity: 1, p1: def.p1?.default ?? 0, p2: def.p2?.default ?? 0 }], 0.6)
          : null;
        return out ? out.toDataURL('image/jpeg', 0.72) : scene.toDataURL('image/jpeg', 0.72);
      },
      name: def.name,
    };
  };

  const renderTile = (art: TilePreview, def: { description: string; id: string; name: string; pro: boolean }, glsl: boolean) => {
    const active = showsEffects && Boolean(clip?.effects.some((e) => e.name === def.id));
    return (
      <CapCutTile
        key={def.id}
        name={def.name}
        title={`${def.name} — ${def.description}`}
        pro={tileIsPro(`effect:${def.id}`, def.pro || undefined)}
        selected={preview?.id === def.id || active}
        favorite={favorites.includes(def.id)}
        onFavorite={() => toggleFavorite(def.id)}
        downloadKey={`effect:${def.id}`}
        onApply={() => applyEffect(def.id, glsl)}
        applyLabel={`Apply ${def.name} at the playhead`}
        onClick={() => setPreview(art)}
        dragPayload={{ id: def.id, kind: 'effect' }}
        testId={`effect-tile-${def.id}`}
      >
        <DeferredTileImg cacheKey={art.cacheKey} make={art.make} />
      </CapCutTile>
    );
  };

  return (
    <PanelShell
      subNav={<>
        <SubNavItem active={effectNav.group === 'favorites'} onClick={() => selectNav({ category: 'All', group: 'favorites' })}>Favorites</SubNavItem>
        <SubNavGroup title="Video effects" active={effectNav.group === 'video'}>
          {VIDEO_EFFECT_NAV.map((n) => (
            <SubNavItem key={n} active={effectNav.group === 'video' && effectNav.category === n} onClick={() => selectNav({ category: n, group: 'video' })}>{n}</SubNavItem>
          ))}
        </SubNavGroup>
        <SubNavGroup title="Body effects" collapsible defaultOpen={effectNav.group === 'body'} active={effectNav.group === 'body'}>
          {BODY_EFFECT_NAV.map((n) => (
            <SubNavItem key={n} active={effectNav.group === 'body' && effectNav.category === n} pro={GLSL_PRO_ROWS.includes(n)} onClick={() => selectNav({ category: n, group: 'body' })}>{n}</SubNavItem>
          ))}
        </SubNavGroup>
      </>}
    >
      <PanelSearch value={query} onChange={setQuery} placeholder="People are searching Retro" showFilter={false} />
      {preview && <TilePreviewStrip preview={preview} onClose={() => setPreview(null)} />}
      {proNote && (
        <p className="mt-2 text-[11px] leading-relaxed text-[#A8A8A8]" role="status">{proNote}</p>
      )}
      {applyNote && (
        <p className="mt-2 text-[11px] leading-relaxed text-[#A8A8A8]" role="status">{applyNote}</p>
      )}
      <div className="mt-3 space-y-4">
        {clip && (
          <section ref={appliedRef} className="space-y-2" aria-label="Applied effects">
            <h3 className="text-xs font-semibold text-zinc-300">Applied effects</h3>
            {clip.effects.length === 0 && clipSegments.length === 0 && <p className="text-[11px] text-zinc-500">No effects on this clip yet — hover a tile below and press + to add one as a segment at the playhead.</p>}
            {clipSegments.map((seg) => {
              const def = anyEffectDef(seg.effect.name);
              return (
                <div key={seg.id} className="rounded-md border border-[#5B21B6] bg-[#2E1065] p-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => selectSegment(seg.id)}
                      className="min-w-0 flex-1 truncate text-left font-semibold hover:text-[#00D9D9]"
                      title="Select this segment on the timeline"
                    >
                      {def?.name ?? seg.effect.name} · {seg.start.toFixed(2)}s–{(seg.start + seg.duration).toFixed(2)}s
                    </button>
                    <button type="button" onClick={() => removeEffectSegment(seg.id)} aria-label={`Remove ${def?.name ?? seg.effect.name} segment`} className="rounded border border-zinc-700 px-1.5 text-zinc-400">×</button>
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-400">Segment — applies only inside its span. Click the name to select it.</p>
                </div>
              );
            })}
            {clip.effects.map((effect) => {
              const def = anyEffectDef(effect.name);
              const params = def && 'params' in def ? def.params : undefined;
              const glslParams: { p1?: { default: number; label: string; max: number; min: number; step: number }; p2?: { default: number; label: string; max: number; min: number; step: number } } | undefined =
                def && 'body' in def ? { p1: def.p1, p2: def.p2 } : undefined;
              const hasExtraParams =
                (params && Object.keys(params).length > 0) || Boolean(glslParams?.p1 || glslParams?.p2);
              return (
                <div key={effect.id} className="rounded-md border border-zinc-800 bg-zinc-900 p-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{def?.name ?? effect.name}</span>
                    <button type="button" onClick={() => removeEffect(effect.id)} aria-label={`Remove ${def?.name ?? effect.name}`} className="rounded border border-zinc-700 px-1.5 text-zinc-400">×</button>
                  </div>
                  <label className="mt-1.5 flex items-center gap-2">
                    Intensity
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={effect.intensity}
                      onChange={(e) => updateEffect(effect.id, { intensity: Number(e.target.value) })}
                      className="flex-1"
                      aria-label={`${def?.name ?? effect.name} intensity`}
                    />
                    <span className="w-8 text-right font-mono">{Math.round(effect.intensity * 100)}%</span>
                  </label>
                  {!hasExtraParams && (
                    <p className="mt-1 text-[11px] text-zinc-500">No additional settings — Intensity only.</p>
                  )}
                  {params &&
                    Object.entries(params).map(([key, p]) => (
                      <label key={key} className="mt-1 flex items-center gap-2">
                        {p.label}
                        <input
                          type="range"
                          min={p.min}
                          max={p.max}
                          step={p.step}
                          value={typeof effect.params[key] === 'number' ? (effect.params[key] as number) : p.default}
                          onChange={(e) => updateEffect(effect.id, { params: { [key]: Number(e.target.value) } })}
                          className="flex-1"
                          aria-label={p.label}
                        />
                        <span className="w-10 text-right font-mono">{typeof effect.params[key] === 'number' ? (effect.params[key] as number) : p.default}</span>
                      </label>
                    ))}
                  {glslParams &&
                    (['p1', 'p2'] as const).map((key) => {
                      const p = glslParams[key];
                      if (!p) return null;
                      return (
                        <label key={key} className="mt-1 flex items-center gap-2">
                          {p.label}
                          <input
                            type="range"
                            min={p.min}
                            max={p.max}
                            step={p.step}
                            value={typeof effect.params[key] === 'number' ? (effect.params[key] as number) : p.default}
                            onChange={(e) => updateEffect(effect.id, { params: { [key]: Number(e.target.value) } })}
                            className="flex-1"
                            aria-label={p.label}
                          />
                          <span className="w-10 text-right font-mono">{typeof effect.params[key] === 'number' ? (effect.params[key] as number) : p.default}</span>
                        </label>
                      );
                    })}
                </div>
              );
            })}
          </section>
        )}

        <section>
          <SectionHeading>{heading}</SectionHeading>
          {effectNav.group === 'body' && (
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
              Body effects create a segment above the clip — there is no body-detection engine.
            </p>
          )}
          {!glslSupported && results.glsl.length > 0 && (
            <p className="mt-1 text-[11px] text-amber-400">WebGL2 is not available in this browser, so GLSL effects cannot be applied here. The classic effects still work.</p>
          )}
          <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
            {results.classic.map((def, i) => renderTile(classicArt(def, i), def, false))}
            {results.glsl.map((def, i) => renderTile(glslArt(def, results.classic.length + i), def, true))}
            {results.classic.length === 0 && results.glsl.length === 0 && (
              <p className="col-span-full text-[11px] leading-relaxed text-zinc-500">
                {effectNav.group === 'favorites' && favorites.length === 0
                  ? 'No favorite effects yet — tap the heart on an effect to pin it here.'
                  : `No effects match${query ? ` “${query}”` : ''} in this category. Try another category or clear the search.`}
              </p>
            )}
          </div>
        </section>
      </div>
    </PanelShell>
  );
}
