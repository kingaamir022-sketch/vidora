import { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip } from '../lib/timeline';
import { TOOL_EFFECT_DEFS, type EffectDef } from '../lib/effects';
import {
  BUILTIN_LUTS,
  FEATURED_LUT_IDS,
  LIFE_SUBCATEGORIES,
  LUT_PRO_ROWS,
  type BuiltinLut,
} from '../lib/lut';
import { effectPhotoDataUrl, lutPhotoDataUrl } from '../lib/tileThumbs';
import { tileSceneCanvas } from '../lib/tileScene';
import { tileIsPro, tilePreviewSeed } from '../lib/tileLibrary';
import { canShowEffects } from '../lib/panelDrag';
import CapCutTile, { DeferredTileImg } from './CapCutTile';
import PanelShell, { PanelLoading, PanelSearch, PRO_NOTE, ProDiamond, SectionHeading, SubNavGroup, SubNavItem, panelFilterMatches, type PanelFilter } from './PanelShell';

/**
 * Filters panel. Rail (v1.0.45, tiles audit vs CapCut ref):
 * Favorites, Filters ^ (Featured, NEW, Hits, Life ^ [11 subs],
 * Landscape, Portrait, Mono, then the extras — Christmas ◆,
 * Photo Booth, Pet, Movies, Retro, Night, Alternative, Food).
 * Rows come from the data (`rows` on each look).
 *
 * v1.0.45: shared CapCutTile — square photo tile with the LUT
 * actually applied to a distinct seeded scene per tile, name BELOW,
 * Pro diamond ~82%, heart favourite, download circle = download
 * into the local library (never a .cube file), "+" hover-only after
 * download. Photo tiles come FIRST in Featured; the Enhance tools
 * are a compact row BELOW the grid with no approximation copy
 * copy. No hint boxes. Behaviour per
 * tiles-behavior-research-2026-12-14.md: click = preview only;
 * "+" applies the filter to the clip at the playhead (the store has
 * no filter-layer segment model yet — see report); drag onto a clip
 * applies to that clip, onto empty track area to the clip under the
 * drop point (TimelineShell). Pro applies freely. Search / rail /
 * panel stay open after apply.
 */
export const FILTER_NAV = ['Featured', 'NEW', 'Hits', 'Life', 'Landscape', 'Portrait', 'Mono', 'Christmas', 'Photo Booth', 'Pet', 'Movies', 'Retro', 'Night', 'Alternative', 'Food'] as const;

const LIFE_SET = new Set<string>(LIFE_SUBCATEGORIES);

interface TilePreview {
  cacheKey: string;
  id: string;
  make: () => string;
  name: string;
}

/** Click-preview strip (store has no on-clip preview API — the
 * tile's own filtered still, animated). */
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
          style={{ transform: zoomed ? 'scale(1.18) translate(-2%, -2%)' : 'scale(1)' }}
        >
          <DeferredTileImg cacheKey={preview.cacheKey} make={preview.make} />
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-zinc-100">Previewing “{preview.name}”</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-[#A8A8A8]">
          Preview only — nothing applied yet. Hover the tile and press + to apply it at the playhead, or drag it onto a clip.
        </p>
      </div>
      <button type="button" onClick={onClose} aria-label="Close preview" className="shrink-0 rounded border border-zinc-700 px-1.5 text-zinc-400">×</button>
    </div>
  );
}

/** Tool descriptions carry honest-limit parentheticals in the data;
 * tiles/chips show the clean short form. */
function cleanToolDescription(description: string): string {
  return description
    .replace(/\s*\([^)]*(approximation|no detail recovery)[^)]*\)/gi, '')
    .replace(/\s+—\s*$/, '')
    .trim();
}

export default function FiltersPanel() {
  const project = useProjectStore((s) => s.project);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const addFilterLayer = useProjectStore((s) => s.addFilterLayer);
  const setLut = useProjectStore((s) => s.setLut);
  const addEffectSegment = useProjectStore((s) => s.addEffectSegment);
  const playhead = useProjectStore((s) => s.playhead);
  const setPlayhead = useProjectStore((s) => s.setPlayhead);
  const selectedSegmentId = useProjectStore((s) => s.selectedSegmentId);
  const [filterMode, setFilterMode] = useState<PanelFilter>('all');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('Featured');
  const [lifeOpen, setLifeOpen] = useState(true);
  const [loading, setLoading] = useState(false);
  const [proNote, setProNote] = useState<string | null>(null);
  const [applyNote, setApplyNote] = useState<string | null>(null);
  const [preview, setPreview] = useState<TilePreview | null>(null);
  const appliedRef = useRef<HTMLDivElement>(null);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vidora.filter-favorites.v1') ?? '[]') as string[];
    } catch {
      return [];
    }
  });

  const toggleFavorite = (id: string) => {
    setFavorites((f) => {
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      localStorage.setItem('vidora.filter-favorites.v1', JSON.stringify(next));
      return next;
    });
  };

  const isLife = category === 'Life' || LIFE_SET.has(category);
  const inFiltersGroup = (FILTER_NAV as readonly string[]).includes(category) || isLife;

  useEffect(() => {
    setLoading(true);
    const t = window.setTimeout(() => setLoading(false), 250);
    return () => window.clearTimeout(t);
  }, [category]);

  const selectCategory = (nav: string) => {
    setCategory(nav);
    setProNote(LUT_PRO_ROWS.includes(nav) ? PRO_NOTE : null);
  };

  const selectedClip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  const segmentTarget = project && selectedSegmentId
    ? (() => {
        const seg = project.tracks.flatMap((t) => t.segments ?? []).find((x) => x.id === selectedSegmentId);
        return seg ? findClip(project, seg.targetClipId)?.clip ?? null : null;
      })()
    : null;
  const clip = selectedClip ?? segmentTarget;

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

  const results = useMemo(() => {
    const found = BUILTIN_LUTS.filter((l) => !query || `${l.name} ${l.category}`.toLowerCase().includes(query.toLowerCase()));
    if (query) return found;
    if (category === 'Favorites') return found.filter((l) => favorites.includes(l.id));
    if (category === 'Featured') {
      const order = new Map<string, number>(FEATURED_LUT_IDS.map((id, i) => [id, i]));
      return found.filter((l) => order.has(l.id)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    }
    return found.filter((l) => l.rows.includes(category));
  }, [query, category, favorites]);
  const visibleResults = results.filter((l) =>
    panelFilterMatches(filterMode, { favorite: favorites.includes(l.id), pro: tileIsPro(`filter:${l.id}`, l.pro || undefined) }),
  );

  const applyFilter = (lutName: string) => {
    // v1.0.45 (placement §9): "+" creates a filter LAYER above the
    // clips (affects everything below for its span, trim to extend).
    // Dragging onto a clip applies to that clip only (TimelineShell).
    const under = clipUnderPlayhead();
    if (!clip && !under) {
      setApplyNote('Select a video or image clip on the timeline, or move the playhead over one, then press + again.');
      return;
    }
    const id = addFilterLayer(lutName);
    setApplyNote(id ? `Filter layer “${lutName}” added above the clips — drag its edges to change its span.` : 'That filter could not be applied.');
    requestAnimationFrame(() => appliedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };

  /** A tool's "+" creates a SEGMENT at the playhead (CapCut model). */
  const applyTool = (toolId: string, toolName: string) => {
    const under = clipUnderPlayhead();
    const target = clip ?? under;
    if (!target) {
      setApplyNote('Select a video or image clip on the timeline, or move the playhead over one, then press + again.');
      return;
    }
    let clampedNote: string | null = null;
    if (playhead > target.start + target.duration - 0.5 && playhead < target.start + target.duration) {
      const back = Math.max(target.start, target.start + target.duration - Math.min(2, target.duration));
      setPlayhead(back);
      clampedNote = `Playhead was at the end of “${target.name}”, so it moved back to ${back.toFixed(2)}s and the segment fits inside the clip.`;
    }
    const res = segmentTarget && !selectedClip
      ? addEffectSegment(toolId, segmentTarget.id)
      : selectedClip && canShowEffects(selectedClip.type)
        ? addEffectSegment(toolId, selectedClip.id)
        : !selectedClip && under
          ? addEffectSegment(toolId, under.id)
          : addEffectSegment(toolId);
    if (res.status === 'redirected') {
      setApplyNote(`“${clip?.name ?? ''}” can't show a tool — segment added above the video clip “${res.targetName ?? ''}” under the playhead instead.`);
    } else if (res.status === 'blocked' || res.status === 'no-clip') {
      setApplyNote('This clip can’t show a tool, and there is no video clip under the playhead to apply it to.');
    } else if (res.status === 'already') {
      setApplyNote(`“${toolName}” already covers this time on this clip — move the playhead to a free spot to add it again.`);
    } else {
      setApplyNote(clampedNote);
    }
    if (clampedNote && res.status === 'redirected') {
      setApplyNote((prev) => (prev && prev !== clampedNote ? `${clampedNote} ${prev}` : clampedNote));
    }
  };

  const lutArt = (lut: BuiltinLut, index: number): TilePreview => {
    const seed = tilePreviewSeed('filter', lut.id, index);
    return {
      cacheKey: `filter:${lut.id}:${seed}`,
      id: lut.id,
      make: () => lutPhotoDataUrl(lut, tileSceneCanvas(seed, 256, 256), 256, 256),
      name: lut.name,
    };
  };
  const toolArt = (tool: EffectDef, index: number): TilePreview => {
    const seed = tilePreviewSeed('filter-tool', tool.id, index);
    return {
      cacheKey: `filter-tool:${tool.id}:${seed}`,
      id: tool.id,
      make: () => effectPhotoDataUrl(tool, tileSceneCanvas(seed, 256, 256), 256, 256),
      name: tool.name,
    };
  };

  return (
    <PanelShell
      subNav={<>
        <SubNavItem active={category === 'Favorites'} onClick={() => selectCategory('Favorites')}>Favorites</SubNavItem>
        <SubNavGroup title="Filters" active={inFiltersGroup}>
          {FILTER_NAV.map((n) => {
            if (n === 'Life') {
              return (
                <div key={n}>
                  <button
                    type="button"
                    onClick={() => {
                      selectCategory('Life');
                      setLifeOpen((v) => !v);
                    }}
                    aria-expanded={lifeOpen}
                    aria-current={category === 'Life' ? true : undefined}
                    className={`flex w-full items-center justify-between rounded-full px-2.5 py-1.5 text-left text-xs ${
                      category === 'Life' ? 'bg-[#333333] text-[#00D9D9]' : isLife ? 'text-[#00D9D9]' : 'text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]'
                    }`}
                  >
                    <span>Life</span>
                    <span aria-hidden="true" className={lifeOpen ? '' : 'inline-block rotate-180'}>^</span>
                  </button>
                  {lifeOpen && (
                    <div className="pl-3">
                      {LIFE_SUBCATEGORIES.map((sub) => (
                        <SubNavItem key={sub} active={category === sub} onClick={() => selectCategory(sub)}>
                          {sub}
                        </SubNavItem>
                      ))}
                    </div>
                  )}
                </div>
              );
            }
            return (
              <SubNavItem key={n} active={category === n} pro={LUT_PRO_ROWS.includes(n)} onClick={() => selectCategory(n)}>{n}</SubNavItem>
            );
          })}
        </SubNavGroup>
      </>}
    >
      <PanelSearch value={query} onChange={setQuery} placeholder="People are searching 8k" filter={filterMode} onFilterChange={setFilterMode} />
      {preview && <TilePreviewStrip preview={preview} onClose={() => setPreview(null)} />}
      {proNote && (
        <p className="mt-2 text-[11px] leading-relaxed text-[#A8A8A8]" role="status">{proNote}</p>
      )}
      {applyNote && (
        <p className="mt-2 text-[11px] leading-relaxed text-[#A8A8A8]" role="status">{applyNote}</p>
      )}
      {clip?.lut && (
        <div ref={appliedRef} className="mt-3 rounded-md border border-zinc-800 bg-zinc-900 p-2 text-xs" aria-label="Applied filter">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">Applied filter — {clip.lut.name}</span>
            <button type="button" onClick={() => setLut(null)} className="rounded border border-zinc-700 px-1.5 text-zinc-400">
              Clear filter
            </button>
          </div>
          <label className="mt-1.5 flex items-center gap-2">
            Filter intensity
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={clip.lut.intensity}
              onChange={(e) => setLut({ ...clip.lut!, intensity: Number(e.target.value) })}
              className="flex-1"
              aria-label="Filter intensity"
            />
            <span className="w-10 text-right font-mono">{Math.round(clip.lut.intensity * 100)}%</span>
          </label>
        </div>
      )}
      <SectionHeading>{query ? `Results for "${query}"` : category}</SectionHeading>
      {loading ? (
        <PanelLoading />
      ) : (
        <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-x-6 gap-y-4">
          {visibleResults.map((lut, i) => {
            const art = lutArt(lut, i);
            return (
              <CapCutTile
                key={lut.id}
                name={lut.name}
                title={lut.name}
                pro={tileIsPro(`filter:${lut.id}`, lut.pro || undefined)}
                selected={preview?.id === lut.id || clip?.lut?.name === lut.name}
                favorite={favorites.includes(lut.id)}
                onFavorite={() => toggleFavorite(lut.id)}
                downloadKey={`filter:${lut.id}`}
                onApply={() => applyFilter(lut.name)}
                applyLabel={`Apply filter ${lut.name} at the playhead`}
                onClick={() => setPreview(art)}
                dragPayload={{ id: lut.name, kind: 'filter' }}
                testId={`filter-tile-${lut.id}`}
              >
                <DeferredTileImg cacheKey={art.cacheKey} make={art.make} />
              </CapCutTile>
            );
          })}
          {visibleResults.length === 0 && (
            <p className="col-span-full text-[11px] leading-relaxed text-zinc-500">
              {category === 'Favorites' && favorites.length === 0 && !query
                ? 'No favorite filters yet — tap the heart on a filter to pin it here.'
                : `No filters match${query ? ` “${query}”` : ''}${filterMode !== 'all' ? ` with the ${filterMode} filter` : ''} in ${category}. Try another category or clear the search.`}
            </p>
          )}
        </div>
      )}
      {/* Enhance tools: compact row BELOW the photo grid (v1.0.45 —
          they used to open Featured as 7 text cards). Click =
          preview, + = segment at the playhead. */}
      <section className="mt-4" aria-label="Filter tools">
        <SectionHeading>Tools</SectionHeading>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {TOOL_EFFECT_DEFS.map((tool, i) => (
            <span
              key={tool.id}
              className={`inline-flex items-center gap-1 rounded-full border py-1 pl-2.5 pr-1 text-[11px] ${
                preview?.id === tool.id ? 'border-[#00D9D9] text-[#00D9D9]' : 'border-[#2E2E2E] bg-[#242424] text-zinc-200'
              }`}
            >
              <button
                type="button"
                onClick={() => setPreview(toolArt(tool, i))}
                title={`${tool.name} — ${cleanToolDescription(tool.description)}`}
                aria-pressed={preview?.id === tool.id}
                className="inline-flex items-center gap-1"
              >
                {tool.name}
                {tileIsPro(`filter-tool:${tool.id}`, tool.pro || undefined) && <ProDiamond />}
              </button>
              <button
                type="button"
                onClick={() => applyTool(tool.id, tool.name)}
                aria-label={`Apply ${tool.name} at the playhead`}
                title={`Apply ${tool.name} as a segment at the playhead`}
                className="flex h-4 w-4 items-center justify-center rounded-full bg-[#00D9D9] text-[11px] font-bold leading-none text-[#062A2A] hover:bg-[#00E5E5]"
              >
                +
              </button>
            </span>
          ))}
        </div>
      </section>
      <p className="mt-4 border-t border-zinc-800 pt-3 text-[11px] leading-relaxed text-zinc-500">
        All {BUILTIN_LUTS.length} looks are original Vexora designs.
      </p>
    </PanelShell>
  );
}
