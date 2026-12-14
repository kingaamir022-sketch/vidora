import { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip } from '../lib/timeline';
import { TOOL_EFFECT_DEFS } from '../lib/effects';
import {
  BUILTIN_LUTS,
  FEATURED_LUT_IDS,
  LIFE_SUBCATEGORIES,
  LUT_PRO_ROWS,
  lutToCubeText,
  type BuiltinLut,
} from '../lib/lut';
import { downloadTextFile, lutPhotoDataUrl, middleTruncate } from '../lib/tileThumbs';
import { tileSceneCanvas } from '../lib/tileScene';
import { encodePanelDrag, PANEL_DRAG_MIME } from '../lib/panelDrag';
import PanelShell, { PanelLoading, PanelSearch, PRO_NOTE, ProDiamond, SectionHeading, SubNavGroup, SubNavItem, panelFilterMatches, type PanelFilter } from './PanelShell';

/**
 * v1.0.16 (GAP-03): the Tools group is back as a click-to-segment
 * row — clicking a tool creates a segment on an "Effects N" track
 * above the clip at the playhead (see docs/behavior/E-FX-SEGMENT.md).
 * Placement note: v1.0.14 removed Tools here (CF-103 — CapCut desktop
 * has no Tools group in Filters; the tools belong under Video →
 * Enhance). The row returns because the Web check (§3) shows it in
 * Filters and Phase 1 needs the click-to-segment path; if desktop
 * evidence confirms the tools live only under Video → Enhance, the
 * row moves there with the same segment behaviour.
 * Filters tab (CapCut-fix 2026-11-25, L1–L3; v1.0.14, BUG-CF-098–104).
 * Sub-nav: Favorites, Filters ^ (Featured, Christmas ◆ Pro, NEW, Hits,
 * Life ^ [Natural, Creamy, Digital, Mobile, Film, Sundown, Beach,
 * Action, Early 2000s, Finish, Flash], Landscape, Mono, Portrait).
 * 2-col grid of the 39 Vexora looks (D3).
 *
 * v1.0.14: "Mono" is gone (no frame counterpart) and "Christmas" is a
 * Pro-badged nav item (CF-098). "Life" is an expandable group whose 11
 * sub-items each filter the grid (CF-099, v15/f026). LUT home
 * categories follow CapCut's nav (CF-100, see src/lib/lut.ts);
 * "Featured" is the explicit curated FEATURED_LUT_IDS order, not the
 * first-12 slice. The Tools group was REMOVED in v1.0.14 — CapCut
 * desktop has no Tools group here; those tools belong under Video →
 * Enhance (CF-103) — and RESTORED in v1.0.16 as a click-to-segment
 * row (see the v1.0.16 note above). The "Applied tools" card and the
 * "Import .cube file" section are removed too (CF-104); LUT import
 * lives in the Adjust LUT view. The "Applied filter" intensity card
 * stays — it is the only intensity control (accepted Vexora extra).
 *
 * Phase 3 (v1.0.18): the rows come from the DATA — each look carries
 * `rows` in src/data/luts.json (the old `filterNavFilter` category
 * switch is gone). "Mono" is back as its own nav row (CapCut #27's
 * rail lists Mono between Landscape and Portrait, and 4 mono looks
 * exist) — CF-098's removal is reversed. The ◆ Pro diamond is
 * per-item (`lut.pro` — the 4 Christmas looks) and the Pro nav
 * diamond comes from the data's `proRows`. The 4K tool carries the
 * diamond too (its `pro` flag); tools get no download arrow.
 *
 * v1.0.2 (W4, D14): the applied-filter card (name + intensity + Clear)
 * renders ABOVE the tile grid — it used to sit below the grid, below
 * the fold, so applying a filter showed nothing.
 *
 * v1.0.2 (W4, D15): every tile is draggable onto a timeline clip or
 * the preview, and carries a visible "+" apply button (whole-tile
 * click still applies too). A filter on a sticker/text/audio selection
 * redirects to the video clip under the playhead and says so.
 *
 * v1.0.2 (W4, D16): every tile shows a SAMPLE PHOTO with the filter
 * actually applied (the LUT sampled over one of Vexora's own AI-library
 * posters through the same sampleLut the compositor uses) — CapCut #25
 * shows real photo thumbnails, never a flat gradient. v1.0.14
 * (CF-102): the photo varies per tile (tileSampleSrc) instead of one
 * shared photo for all tiles. The download icon at bottom-right is
 * REAL: it downloads the look as a .cube preset. Pro looks carry the
 * purple ◆ diamond (CF-096) — display-only, Vexora has no paid tier.
 *
 * v1.0.4 (desktop wins): tiles are desktop's larger 2-column photo
 * tiles — measured from CapCut #27: photo ~130×130, 2 columns, 24px
 * gap, name below (middle-truncated like CapCut). The grid is
 * `repeat(2, minmax(0, clamp(72px, 6.8vw, 130px)))` so tiles are 130px at 1920 and scale down with the viewport (v1.0.12, BUG-CF-057)
 * and shrink gracefully on narrow panels.
 */
export const FILTER_NAV = ['Featured', 'Christmas', 'NEW', 'Hits', 'Life', 'Landscape', 'Mono', 'Portrait', 'Photo Booth', 'Pet', 'Movies', 'Retro', 'Night', 'Alternative', 'Food'] as const;

const LIFE_SET = new Set<string>(LIFE_SUBCATEGORIES);

/** One tile's photo thumbnail: the sample scene with this LUT applied.
 *  v1.0.26: original procedural scene (tileScene) seeded per tile —
 *  the old AI-library posters were abstract waves. */
function FilterPhotoThumb({ lut }: { lut: BuiltinLut }) {
  const [thumb, setThumb] = useState<string | null>(null);
  useEffect(() => {
    setThumb(lutPhotoDataUrl(lut, tileSceneCanvas(lut.id, 260, 260), 260, 260));
  }, [lut]);
  if (!thumb) {
    return <span className="flex aspect-square w-full items-center justify-center bg-[#1A1A1A] text-[11px] text-zinc-500">Loading photo…</span>;
  }
  return <img src={thumb} alt={`${lut.name} preview`} className="aspect-square w-full object-cover" />;
}

export default function FiltersPanel() {
  const project = useProjectStore((s) => s.project);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const setBuiltinLut = useProjectStore((s) => s.setBuiltinLut);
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

  /** v1.0.14 (CF-097): CapCut shows a Loading... spinner when a
   *  Filters category is switched (v15/f024) — brief simulated load. */
  useEffect(() => {
    setLoading(true);
    const t = window.setTimeout(() => setLoading(false), 250);
    return () => window.clearTimeout(t);
  }, [category]);

  /** v1.0.14 (CF-096): a Pro nav row is Pro-badged — the badge is
   *  display only; clicking shows the honest note (Vexora has no paid
   *  tier). Phase 3: which rows are Pro comes from the data. */
  const selectCategory = (nav: string) => {
    setCategory(nav);
    setProNote(LUT_PRO_ROWS.includes(nav) ? PRO_NOTE : null);
  };

  const selectedClip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  // v1.0.35: when a segment is selected the clip selection is empty —
  // tiles used to disable themselves. Target the segment's clip so
  // applying another filter/tool keeps working.
  const segmentTarget = project && selectedSegmentId
    ? (() => {
        const seg = project.tracks.flatMap((t) => t.segments ?? []).find((x) => x.id === selectedSegmentId);
        return seg ? findClip(project, seg.targetClipId)?.clip ?? null : null;
      })()
    : null;
  const clip = selectedClip ?? segmentTarget;
  const results = useMemo(() => {
    const found = BUILTIN_LUTS.filter((l) => !query || `${l.name} ${l.category}`.toLowerCase().includes(query.toLowerCase()));
    if (category === 'Favorites') return found.filter((l) => favorites.includes(l.id));
    if (category === 'Featured') {
      const order = new Map<string, number>(FEATURED_LUT_IDS.map((id, i) => [id, i]));
      return found.filter((l) => order.has(l.id)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    }
    // Phase 3: rows come from the data (`rows` on each look).
    return found.filter((l) => l.rows.includes(category));
  }, [query, category, favorites]);
  const visibleResults = results.filter((l) =>
    panelFilterMatches(filterMode, { favorite: favorites.includes(l.id), pro: l.pro }),
  );

  const applyFilter = (lutName: string) => {
    const res = segmentTarget && !selectedClip ? setBuiltinLut(lutName, segmentTarget.id) : setBuiltinLut(lutName);
    if (res.status === 'redirected') {
      setApplyNote(`“${clip?.name ?? ''}” can't show a filter — applied to the video clip “${res.targetName ?? ''}” under the playhead instead.`);
    } else if (res.status === 'blocked') {
      setApplyNote('This clip can’t show a filter, and there is no video clip under the playhead to apply it to.');
    } else {
      setApplyNote(null);
    }
    requestAnimationFrame(() => appliedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };

  const downloadLut = (lut: BuiltinLut) => {
    const safe = lut.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    downloadTextFile(`${safe}.cube`, lutToCubeText(lut.name, lut.size, lut.data));
  };

  /** v1.0.16 (GAP-03): a Tools tile click creates a SEGMENT at the
   * playhead — the CapCut model. Tools are intensity-only. */
  const applyTool = (toolId: string, toolName: string) => {
    // v1.0.35: at the clip's end the segment used to shrink to a 0.1s
    // orphan. Pull the playhead back so a full segment fits inside
    // the clip, and say so.
    let clampedNote: string | null = null;
    if (clip && playhead > clip.start + clip.duration - 0.5) {
      const back = Math.max(clip.start, clip.start + clip.duration - Math.min(2, clip.duration));
      setPlayhead(back);
      clampedNote = `Playhead was at the end of “${clip.name}”, so it moved back to ${back.toFixed(2)}s and the segment fits inside the clip.`;
    }
    const res = segmentTarget && !selectedClip ? addEffectSegment(toolId, segmentTarget.id) : addEffectSegment(toolId);
    if (res.status === 'redirected') {
      setApplyNote(`“${clip?.name ?? ''}” can't show a tool — segment added above the video clip “${res.targetName ?? ''}” under the playhead instead.`);
    } else if (res.status === 'blocked') {
      setApplyNote('This clip can’t show a tool, and there is no video clip under the playhead to apply it to.');
    } else if (res.status === 'already') {
      setApplyNote(`“${toolName}” already covers this time on this clip — move the playhead to a free spot to add it again.`);
    } else {
      setApplyNote(clampedNote);
    }
    if (clampedNote && res.status !== 'blocked' && res.status !== 'already') {
      setApplyNote((prev) => (prev && prev !== clampedNote ? `${clampedNote} ${prev}` : clampedNote));
    }
  };

  return (
    <PanelShell
      subNav={<>
        <SubNavItem active={category === 'Favorites'} onClick={() => selectCategory('Favorites')}>Favorites</SubNavItem>
        <SubNavGroup title="Filters" active={inFiltersGroup}>
          {FILTER_NAV.filter((n) => n !== 'Life' && n !== 'Landscape' && n !== 'Mono' && n !== 'Portrait').map((n) => (
            <SubNavItem key={n} active={category === n} pro={LUT_PRO_ROWS.includes(n)} onClick={() => selectCategory(n)}>{n}</SubNavItem>
          ))}
          {/* Life is its own expandable group inside Filters (v15/f026):
              the header selects "all Life" and toggles the 11 subs. */}
          <div className="mt-1">
            <button
              type="button"
              onClick={() => {
                selectCategory('Life');
                setLifeOpen((v) => !v);
              }}
              aria-expanded={lifeOpen}
              className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs ${
                isLife ? 'text-[#00D9D9]' : 'text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]'
              }`}
            >
              <span>Life</span>
              <span aria-hidden="true" className={lifeOpen ? '' : 'inline-block rotate-180'}>
                ^
              </span>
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
          <SubNavItem active={category === 'Landscape'} onClick={() => selectCategory('Landscape')}>Landscape</SubNavItem>
          <SubNavItem active={category === 'Mono'} onClick={() => selectCategory('Mono')}>Mono</SubNavItem>
          <SubNavItem active={category === 'Portrait'} onClick={() => selectCategory('Portrait')}>Portrait</SubNavItem>
        </SubNavGroup>
      </>}
    >
      <PanelSearch value={query} onChange={setQuery} placeholder="People are searching 8k" filter={filterMode} onFilterChange={setFilterMode} />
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
      {/* D14: the applied-filter card sits ABOVE the grid. Kept as the
          only intensity control (accepted Vexora extra, CF-104). */}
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
      {!clip && (
        <p role="status" className="mt-2 rounded-md border border-[#2E2E2E] bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed text-[#A8A8A8]">
          Select a video or image clip on the timeline to apply a filter — the tiles stay disabled until then.
        </p>
      )}
      <SectionHeading>{query ? `Results for "${query}"` : category}</SectionHeading>
      {/* v1.0.16 (GAP-03): Tools — click a tile to add a segment on the
          track above the clip at the playhead. Intensity only; local
          approximations, no detail recovery, no ML model. */}
      <section className="mt-3" aria-label="Filter tools">
        <SectionHeading>Tools</SectionHeading>
        <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
          Click a tool to add it as a segment above the clip at the playhead — it applies only inside the segment. Select the segment to change its Intensity.
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {TOOL_EFFECT_DEFS.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => clip && applyTool(tool.id, tool.name)}
              disabled={!clip}
              title={`${tool.name} — ${tool.description}`}
              className="relative rounded-lg border border-[#2E2E2E] bg-[#242424] px-2.5 py-2 text-left hover:border-[#3D3D3D] disabled:opacity-60"
            >
              <span className="block text-[12px] font-semibold text-zinc-100">{tool.name}</span>
              <span className="mt-0.5 block text-[11px] leading-snug text-zinc-500">{tool.description}</span>
              {tool.pro && (
                <span className="absolute right-1 top-1">
                  <ProDiamond />
                </span>
              )}
            </button>
          ))}
        </div>
      </section>
      {loading ? (
        <PanelLoading />
      ) : (
        <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-6">
          {visibleResults.map((lut) => {
            return (
              <div
                key={lut.id}
                draggable
                onDragStart={(e) => {
                  const payload = encodePanelDrag({ id: lut.name, kind: 'filter' });
                  e.dataTransfer.setData(PANEL_DRAG_MIME, payload);
                  e.dataTransfer.setData('text/plain', payload);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                className={`group relative overflow-hidden rounded-lg border ${clip?.lut?.name === lut.name ? 'border-[#00D9D9]' : 'border-[#2E2E2E] hover:border-[#3D3D3D]'} bg-[#242424]`}
              >
                <button type="button" onClick={() => clip && applyFilter(lut.name)} disabled={!clip} title={lut.name} className="block w-full text-left disabled:opacity-60">
                  <FilterPhotoThumb lut={lut} />
                  <span className="block truncate py-1 pl-7 pr-2 text-[11px]" title={lut.name}>{middleTruncate(lut.name)}{clip?.lut?.name === lut.name ? ' ✓' : ''}</span>
                </button>
                {lut.pro && <span className="absolute left-1 top-1"><ProDiamond /></span>}
                <button type="button" onClick={() => clip && applyFilter(lut.name)} disabled={!clip} aria-label={`Apply filter ${lut.name}`} title={`Apply filter ${lut.name}`} className="absolute bottom-1 left-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#00D9D9] text-sm font-bold leading-none text-[#062A2A] hover:bg-[#00E5E5] disabled:opacity-40">+</button>
                <button type="button" onClick={() => toggleFavorite(lut.id)} aria-pressed={favorites.includes(lut.id)} aria-label={`Favorite ${lut.name}`} className={`absolute right-1 top-1 rounded bg-black/50 px-1 text-[13px] ${favorites.includes(lut.id) ? 'text-[#FFD34D]' : 'text-zinc-300 opacity-0 hover:text-white group-hover:opacity-100 focus-visible:opacity-100'}`}>★</button>
                <button type="button" onClick={() => downloadLut(lut)} aria-label={`Download ${lut.name} as a .cube file`} title="Download as .cube" className="absolute bottom-1 right-1 rounded bg-black/50 px-1 py-0.5 text-[13px] text-zinc-300 hover:text-white">⭳</button>
              </div>
            );
          })}
          {visibleResults.length === 0 && (
            <p className="col-span-full text-[11px] leading-relaxed text-zinc-500">
              {category === 'Favorites' && favorites.length === 0
                ? 'No favorite filters yet — star a filter to pin it here.'
                : `No filters match${query ? ` “${query}”` : ''}${filterMode !== 'all' ? ` with the ${filterMode} filter` : ''} in ${category}. Try another category or clear the search.`}
            </p>
          )}
        </div>
      )}
      <p className="mt-4 border-t border-zinc-800 pt-3 text-[11px] leading-relaxed text-zinc-500">
        All {BUILTIN_LUTS.length} looks are original Vexora designs.
      </p>
    </PanelShell>
  );
}
