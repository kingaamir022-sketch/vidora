import { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip } from '../lib/timeline';
import { EFFECT_CATALOG, anyEffectDef, type EffectDef } from '../lib/effects';
import { GLSL_EFFECT_CATALOG, searchGlslEffects, type GlslEffectDef } from '../lib/glslEffects';
import { glslThumbnail, isGlslSupported, renderGlslFrame } from '../lib/glsl';
import { downloadDataUrlFile, effectPhotoDataUrl, loadSampleImage, middleTruncate, tileSampleSrc } from '../lib/tileThumbs';
import { canShowEffects, encodePanelDrag, PANEL_DRAG_MIME } from '../lib/panelDrag';
import PanelShell, { PanelSearch, PRO_NOTE, ProDiamond, SectionHeading, SubNavGroup, SubNavItem } from './PanelShell';

/** One tile's photo thumbnail: the sample photo with this classic
 * effect actually applied (v1.0.4 — the gradient + name tile is gone;
 * CapCut #23 shows real photos on effect tiles too). v1.0.14
 * (CF-102): the photo varies per tile (tileSampleSrc) instead of one
 * shared photo for all tiles. */
function EffectPhotoThumb({ def, onStill, src }: { def: EffectDef; onStill: (url: string) => void; src: string }) {
  const [thumb, setThumb] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void loadSampleImage(src).then((img) => {
      if (live && img) {
        const url = effectPhotoDataUrl(def, img);
        setThumb(url);
        onStill(url);
      }
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id, src]);
  if (!thumb) {
    return <span className="flex aspect-square w-full items-center justify-center bg-[#1A1A1A] text-[11px] text-zinc-500">Loading photo…</span>;
  }
  return <img src={thumb} alt={`${def.name} preview`} className="aspect-square w-full object-cover" />;
}

/** Body-effect tile: the GLSL effect rendered over a real photo
 *  (v1.0.14, BUG-CF-109 — CapCut's body-effect tiles show a person
 *  with the effect applied). Vidora has no person-photo set, so the
 *  tile uses one of Vidora's own AI-library posters, varied per tile,
 *  with the shader run over it through the same WebGL chain the
 *  compositor uses. Falls back to the plain poster when WebGL is
 *  unavailable. */
function BodyEffectThumb({ def, src }: { def: GlslEffectDef; src: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void loadSampleImage(src).then((img) => {
      if (!live || !img) return;
      const c = document.createElement('canvas');
      c.width = 130;
      c.height = 130;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const s = Math.max(130 / img.naturalWidth, 130 / img.naturalHeight);
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      ctx.drawImage(img, (130 - dw) / 2, (130 - dh) / 2, dw, dh);
      const out = renderGlslFrame(
        c,
        [{ body: def.body, intensity: 1, p1: def.p1?.default ?? 0, p2: def.p2?.default ?? 0 }],
        0.6,
      );
      if (live) setUrl(out ? out.toDataURL('image/png') : c.toDataURL('image/png'));
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id, src]);
  if (!url) {
    return <span className="flex aspect-square w-full items-center justify-center bg-[#1A1A1A] text-[11px] text-zinc-500">Loading photo…</span>;
  }
  return <img src={url} alt={`${def.name} preview`} className="aspect-square w-full object-cover" />;
}

/**
 * Effects panel (Phase 2, SPEC E; Phase 5: 62 GLSL effects).
 * CapCut-fix (2026-11-25, I1/I2; v1.0.14, BUG-CF-108–110): sub-nav
 * Favorites + Video effects (Trending, New Year, Classic, Magic
 * cutout, NEW, Hits, Intro & Outro, Wild Pics, Party, Motion, 3D,
 * Light, Edits) + Body effects (Trending, Pro, Clone, Glowing lines,
 * Stroke). "Cutout" is renamed "Magic cutout" and "Sale" is removed
 * (CF-108); Body "Hits" is removed (CF-109 — CapCut's Body effects
 * are Trending / Pro / Clone / Glowing lines / Stroke only).
 * Trending = first 12 GLSL, NEW = last 12, Hits = the Light category
 * (CF-110 — not arbitrary slices). Body effects apply to the WHOLE
 * clip in this build — there is no body-detection engine, and the
 * panel says so honestly. LUT filters moved to the Filters tab
 * (L1). 2-col card grid (D3) with thumbnails + names below. Effect
 * names stay Vidora Originals.
 *
 * v1.0.4 (desktop wins): tiles are desktop's larger 2-column photo
 * tiles — measured from CapCut #23/#25/#27: photo ~130×130, 2 columns,
 * 24px gap, name below (middle-truncated like CapCut), ◆ Pro diamond
 * top-left and download ↓ bottom-right on CapCut. The grid is
 * `repeat(2, minmax(0, clamp(72px, 6.8vw, 130px)))` so tiles are 130px at 1920 and scale down with the viewport (v1.0.12, BUG-CF-057)
 * and shrink gracefully on narrow panels. Classic effects now render
 * a real photo thumb (effectPhotoDataUrl) instead of a gradient.
 *
 * v1.0.2 (W4, D14): the "Applied effects" card renders ABOVE the tile
 * grid (it used to sit below the fold — rect y 836–938 while the panel
 * ends ~792 — so clicking a tile showed nothing) and applying an
 * effect scrolls it into view. GLSL effects with no p1/p2 say so
 * honestly ("No additional settings — Intensity only"). The card is
 * an accepted Vidora extra (it stays).
 *
 * v1.0.2 (W4, D15): every tile is draggable onto a timeline clip or
 * the preview, and carries a visible "+" apply button. Effects only
 * show on video/image clips — the compositor's effect passes run
 * inside renderClipFrame, so a sticker/text clip shows no change;
 * applying an effect with such a clip selected targets the topmost
 * video clip under the playhead instead and says so, and ✓ never
 * appears for a clip that cannot show the effect.
 *
 * v1.0.16 (GAP-02): drag / "+" now create a SEGMENT on an "Effects N"
 * track above the target clip at the playhead (2 s by default,
 * clamped to the clip's end) — the CapCut model. A plain click on the
 * tile body does NOT apply anything (CapCut parity, §C.2): it only
 * selects/highlights the tile (teal border). The old whole-clip
 * `clip.effects` array is kept for old projects and still edited in
 * the "Applied effects" card below; new applies never add to it.
 * See docs/behavior/E-FX-SEGMENT.md.
 */
export const VIDEO_EFFECT_NAV = ['Trending', 'New Year', 'Classic', 'Magic cutout', 'NEW', 'Hits', 'Intro & Outro', 'Wild Pics', 'Party', 'Motion', '3D', 'Light', 'Edits'] as const;
export const BODY_EFFECT_NAV = ['Trending', 'Pro', 'Clone', 'Glowing lines', 'Stroke'] as const;

type EffectNav = { category: string; group: 'video' | 'body' | 'favorites' };

function keywordFilter(re: RegExp, fallbackCategory: string) {
  const found = GLSL_EFFECT_CATALOG.filter((d) => re.test(`${d.name} ${d.description}`));
  return found.length > 0 ? found : GLSL_EFFECT_CATALOG.filter((d) => d.category === fallbackCategory);
}

export default function EffectsPanel() {
  const project = useProjectStore((s) => s.project);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const addEffectSegment = useProjectStore((s) => s.addEffectSegment);
  const selectSegment = useProjectStore((s) => s.selectSegment);
  const removeEffectSegment = useProjectStore((s) => s.removeEffectSegment);
  const removeEffect = useProjectStore((s) => s.removeEffect);
  const updateEffect = useProjectStore((s) => s.updateEffect);
  const [query, setQuery] = useState('');
  const [effectNav, setEffectNav] = useState<EffectNav>({ category: 'Trending', group: 'video' });
  const [applyNote, setApplyNote] = useState<string | null>(null);
  const [proNote, setProNote] = useState<string | null>(null);
  // v1.0.16 §C.2: a plain tile-body click only selects/highlights the
  // tile — it never applies the effect (drag or "+" apply).
  const [selectedTile, setSelectedTile] = useState<string | null>(null);
  const appliedRef = useRef<HTMLDivElement>(null);
  const [stills, setStills] = useState<Record<string, string>>({});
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

  /** v1.0.14 (CF-096): Body "Pro" is Pro-badged — display-only, the
   *  click shows the honest note (Vidora has no paid tier). */
  const selectNav = (nav: EffectNav) => {
    setEffectNav(nav);
    setProNote(nav.group === 'body' && nav.category === 'Pro' ? PRO_NOTE : null);
  };

  const clip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  const glslSupported = useMemo(() => isGlslSupported(), []);
  /** ✓ means "applied to the SELECTED clip" — and only a video/image
   * clip can show an effect, so a sticker/text/audio selection never
   * shows ✓ (its effects, if any, live on the video underneath). */
  const showsEffects = clip ? canShowEffects(clip.type) : false;

  const applyEffect = (defId: string) => {
    // v1.0.16 (GAP-02): drag / "+" / click creates a SEGMENT at the
    // playhead — never a whole-clip effect (old projects keep theirs).
    const res = addEffectSegment(defId);
    if (res.status === 'redirected') {
      setApplyNote(`“${clip?.name ?? 'Sticker'}” can't show effects — segment added above the video clip “${res.targetName ?? ''}” under the playhead instead.`);
    } else if (res.status === 'blocked') {
      setApplyNote('This clip can’t show effects, and there is no video clip under the playhead to apply it to.');
    } else if (res.status === 'already') {
      setApplyNote('That effect already covers this time on this clip — move the playhead to a free spot to add it again.');
    } else {
      setApplyNote(null);
    }
    // D14: the applied card sits above the grid, but make sure it is in
    // view right after applying (it was below the fold before).
    requestAnimationFrame(() => appliedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };

  /** Segments on the selected clip (v1.0.16) — click one to select it
   * on the timeline and edit it in the right-rail Basic panel. */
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
      const byCat = (c: string) => GLSL_EFFECT_CATALOG.filter((d) => d.category === c);
      switch (effectNav.category) {
        case 'Pro':
          return { classic: [], glsl: byCat('Stylize') };
        case 'Clone':
          return { classic: [], glsl: keywordFilter(/mirror|clone|duplic/i, 'Distort') };
        case 'Glowing lines':
          return { classic: [], glsl: keywordFilter(/glow|neon|line/i, 'Light') };
        case 'Stroke':
          return { classic: [], glsl: keywordFilter(/edge|outline|stroke/i, 'Stylize') };
        default:
          return { classic: [], glsl: GLSL_EFFECT_CATALOG.slice(0, 12) };
      }
    }
    switch (effectNav.category) {
      case 'New Year':
        return { classic: [], glsl: keywordFilter(/sparkle|star|burst|firework|celebrat|glow/i, 'Light') };
      case 'Classic':
        return { classic: EFFECT_CATALOG, glsl: [] };
      case 'Magic cutout':
        return { classic: [], glsl: keywordFilter(/key|mask|cutout|alpha/i, 'Stylize') };
      case 'NEW':
        return { classic: [], glsl: GLSL_EFFECT_CATALOG.slice(-12) };
      case 'Hits':
        return { classic: [], glsl: GLSL_EFFECT_CATALOG.filter((d) => d.category === 'Light') };
      case 'Intro & Outro':
        return { classic: [], glsl: keywordFilter(/zoom|spin|drift|pulse|fade|flash/i, 'Motion') };
      case 'Wild Pics':
        return { classic: [], glsl: keywordFilter(/kaleido|swirl|fisheye|mirror|wild/i, 'Distort') };
      case 'Party':
        return { classic: [], glsl: keywordFilter(/party|neon|glow|disco|sparkle|confetti/i, 'Light') };
      case 'Motion':
        return { classic: [], glsl: GLSL_EFFECT_CATALOG.filter((d) => d.category === 'Motion') };
      case '3D':
        return { classic: [], glsl: keywordFilter(/tilt|depth|perspect|cube|3d/i, 'Distort') };
      case 'Light':
        return { classic: [], glsl: GLSL_EFFECT_CATALOG.filter((d) => d.category === 'Light') };
      case 'Edits':
        return { classic: [], glsl: keywordFilter(/edge|sketch|comic|mask|cut|emboss/i, 'Stylize') };
      default:
        return { classic: [], glsl: GLSL_EFFECT_CATALOG.slice(0, 12) };
    }
  }, [query, effectNav, favorites]);

  const heading = query
    ? `Results for "${query}"`
    : effectNav.group === 'favorites'
      ? 'Favorites'
      : effectNav.category;

  const onTileDragStart = (e: React.DragEvent, defId: string) => {
    e.dataTransfer.setData(PANEL_DRAG_MIME, encodePanelDrag({ id: defId, kind: 'effect' }));
    e.dataTransfer.setData('text/plain', encodePanelDrag({ id: defId, kind: 'effect' }));
    e.dataTransfer.effectAllowed = 'copy';
  };

  const isBodyPro = effectNav.group === 'body' && effectNav.category === 'Pro';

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
            <SubNavItem key={n} active={effectNav.group === 'body' && effectNav.category === n} pro={n === 'Pro'} onClick={() => selectNav({ category: n, group: 'body' })}>{n}</SubNavItem>
          ))}
        </SubNavGroup>
      </>}
    >
      <PanelSearch value={query} onChange={setQuery} placeholder="People are searching Retro" showFilter={false} />
      {clip && !showsEffects && (
        <p className="mt-2 rounded-md border border-[#2E2E2E] bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed text-[#A8A8A8]">
          “{clip.name}” is a {clip.type} clip and can’t show effects. Clicking a tile applies it to the video clip under the playhead instead — or drag a tile onto a video clip to put it there.
        </p>
      )}
      {effectNav.group === 'body' && (
        <p className="mt-2 rounded-md border border-[#2E2E2E] bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed text-[#A8A8A8]">
          Body effects create a segment on the timeline above the clip — there is no body-detection engine.
        </p>
      )}
      {proNote && (
        <p className="mt-2 rounded-md border border-[#2E2E2E] bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed text-[#A8A8A8]" role="status">
          {proNote}
        </p>
      )}
      {applyNote && (
        <p className="mt-2 rounded-md border border-[#2E2E2E] bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed text-[#A8A8A8]" role="status">
          {applyNote}
        </p>
      )}
      {/* The tile grid is always browsable (like Filters/Transitions);
          only the Applied card needs a selected clip. Tiles are disabled
          until a clip is selected. */}
      <div className="mt-3 space-y-4">
        {/* D14: applied effects ABOVE the tile grid, always visible
            right after applying (it used to sit below the fold). */}
        {clip && (
          <section ref={appliedRef} className="space-y-2" aria-label="Applied effects">
            <h3 className="text-xs font-semibold text-zinc-300">Applied effects</h3>
            {clip.effects.length === 0 && clipSegments.length === 0 && <p className="text-[11px] text-zinc-500">None yet.</p>}
            {/* v1.0.16: segments on this clip — click to select one on
                the timeline (its Basic panel opens in the right rail). */}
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
            {!glslSupported && results.glsl.length > 0 && (
              <p className="mt-1 text-[11px] text-amber-400">WebGL2 is not available in this browser, so GLSL effects are disabled. The classic effects below still work.</p>
            )}
            <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-6">
              {results.classic.map((def) => {
                const active = showsEffects && Boolean(clip?.effects.some((e) => e.name === def.id));
                return (
                  <div
                    key={def.id}
                    draggable
                    onDragStart={(e) => onTileDragStart(e, def.id)}
                    className={`group relative overflow-hidden rounded-lg border ${active || selectedTile === def.id ? 'border-[#00D9D9]' : 'border-[#2E2E2E] hover:border-[#3D3D3D]'} bg-[#242424]`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedTile(def.id)}
                      aria-pressed={selectedTile === def.id}
                      title={def.description}
                      className="block w-full text-left"
                    >
                      <EffectPhotoThumb def={def} src={tileSampleSrc(def.id)} onStill={(url) => setStills((prev) => (prev[def.id] === url ? prev : { ...prev, [def.id]: url }))} />
                      <span className="block truncate py-1 pl-7 pr-2 text-[11px]" title={def.name}>
                        {middleTruncate(def.name)}
                        {active && ' ✓'}
                      </span>
                    </button>
                    <button type="button" onClick={() => applyEffect(def.id)} disabled={active || !clip} aria-label={`Apply ${def.name}`} title={`Apply ${def.name}`} className="absolute bottom-1 left-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#00D9D9] text-sm font-bold leading-none text-[#062A2A] hover:bg-[#00E5E5] disabled:opacity-40">+</button>
                    <button type="button" onClick={() => toggleFavorite(def.id)} aria-pressed={favorites.includes(def.id)} aria-label={`Favorite ${def.name}`} className={`absolute right-1 top-1 rounded p-0.5 ${favorites.includes(def.id) ? 'text-[#FFD34D]' : 'text-[#A8A8A8] opacity-0 hover:text-[#F2F2F2] group-hover:opacity-100 focus-visible:opacity-100'}`}>★</button>
                    <button
                      type="button"
                      onClick={() => { const still = stills[def.id]; if (still) downloadDataUrlFile(`${def.id}-effect.png`, still); }}
                      disabled={!stills[def.id]}
                      aria-label={`Download ${def.name} preview still as PNG`}
                      title="Download preview still (PNG)"
                      className="absolute bottom-1 right-1 rounded bg-black/50 px-1 py-0.5 text-[13px] text-zinc-300 hover:text-white disabled:opacity-40"
                    >
                      ⭳
                    </button>
                  </div>
                );
              })}
              {results.glsl.map((def) => {
                const active = showsEffects && Boolean(clip?.effects.some((e) => e.name === def.id));
                const thumb = effectNav.group === 'body' ? null : glslSupported ? glslThumbnail(def.body, def.p1?.default ?? 0, def.p2?.default ?? 0) : null;
                return (
                  <div
                    key={def.id}
                    draggable
                    onDragStart={(e) => onTileDragStart(e, def.id)}
                    className={`group relative overflow-hidden rounded-lg border ${active || selectedTile === def.id ? 'border-[#00D9D9]' : 'border-[#2E2E2E] hover:border-[#3D3D3D]'} bg-[#242424]`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedTile(def.id)}
                      aria-pressed={selectedTile === def.id}
                      title={def.description}
                      className="block w-full text-left"
                    >
                      {effectNav.group === 'body' ? (
                        <BodyEffectThumb def={def} src={tileSampleSrc(def.id)} />
                      ) : thumb ? (
                        <img src={thumb} alt="" className="aspect-square w-full object-cover" />
                      ) : (
                        <span className="flex aspect-square w-full items-center justify-center bg-gradient-to-br from-[#3D3D3D] via-[#242424] to-[#141414] px-1 text-center text-[11px] font-bold leading-tight text-[#F2F2F2]">{def.name}</span>
                      )}
                      <span className="block truncate py-1 pl-7 pr-2 text-[11px]" title={def.name}>
                        {middleTruncate(def.name)}
                        {active && ' ✓'}
                      </span>
                    </button>
                    {isBodyPro && (
                      <span className="absolute left-1 top-1">
                        <ProDiamond />
                      </span>
                    )}
                    <button type="button" onClick={() => applyEffect(def.id)} disabled={active || !glslSupported || !clip} aria-label={`Apply ${def.name}`} title={`Apply ${def.name}`} className="absolute bottom-1 left-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#00D9D9] text-sm font-bold leading-none text-[#062A2A] hover:bg-[#00E5E5] disabled:opacity-40">+</button>
                    <button type="button" onClick={() => toggleFavorite(def.id)} aria-pressed={favorites.includes(def.id)} aria-label={`Favorite ${def.name}`} className={`absolute right-1 top-1 rounded p-0.5 ${favorites.includes(def.id) ? 'text-[#FFD34D]' : 'text-[#A8A8A8] opacity-0 hover:text-[#F2F2F2] group-hover:opacity-100 focus-visible:opacity-100'}`}>★</button>
                    <button
                      type="button"
                      onClick={() => { if (thumb) downloadDataUrlFile(`${def.id}-effect.png`, thumb); }}
                      disabled={!thumb}
                      aria-label={`Download ${def.name} preview still as PNG`}
                      title="Download preview still (PNG)"
                      className="absolute bottom-1 right-1 rounded bg-black/50 px-1 py-0.5 text-[13px] text-zinc-300 hover:text-white disabled:opacity-40"
                    >
                      ⭳
                    </button>
                  </div>
                );
              })}
              {results.classic.length === 0 && results.glsl.length === 0 && (
                <p className="col-span-full text-[11px] text-zinc-500">No effects match{query ? ` “${query}”` : ''}.</p>
              )}
            </div>
          </section>
      </div>
    </PanelShell>
  );
}
