import { useEffect, useMemo, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip } from '../lib/timeline';
import { canApplyTransitionAt, searchTransitions } from '../lib/transitions';
import type { TransitionType } from '../schema/project';
import { downloadDataUrlFile, middleTruncate, transitionStillDataUrl } from '../lib/tileThumbs';
import { tileSceneCanvas } from '../lib/tileScene';
import { encodePanelDrag, PANEL_DRAG_MIME } from '../lib/panelDrag';
import PanelShell, { PanelLoading, PanelSearch, ProDiamond, SectionHeading, SubNavGroup, SubNavItem } from './PanelShell';

/** Transitions panel (Phase 2, SPEC E; Phase 5: 32 transitions with
 * search + category filter). CapCut-fix (2026-11-25, J1–J3): sub-nav
 * Favorites + Transitions (Trending, Classic, NEW, Hits,
 * Overlay, Light; v1.0.14 adds B.Duck between Hits and Overlay).
 * v1.0.3: "Pals" removed — it is not a CapCut
 * category (Web check 2026-11-25 §4 lists 14 real categories with no
 * Pals; desktop #25 rail also has no Pals). The old "Pals" slot mapped
 * to the 'Shape' transition family; those transitions stay reachable
 * via search and the Trending slice. v1.0.2 (D12.2): search on top,
 * then heading, then the 2-col tile grid — the grid renders even with
 * no clip selected (CapCut #25 shows tiles with an empty project).
 * No description paragraph, no hint banner, no "select a clip" text.
 * Tile click with no clip selected, or on the first clip of a track,
 * shows a note instead of applying (v1.0.14, CF-113 — a transition
 * sits between two consecutive clips). Duration/Direction show only
 * when a transition is applied to the selected clip. Transition names
 * stay Vexora Originals.
 *
 * v1.0.14 (BUG-CF-111–114): "B.Duck" joins the nav between Hits and
 * Overlay; tiles render the display `name` (e.g. "Dip to Black") from
 * TRANSITION_TYPES instead of the raw hyphenated id; a tile click
 * validates that the selected clip sits between two consecutive clips
 * (CF-113, shared helper `canApplyTransitionAt` in lib/transitions.ts)
 * and shows a note otherwise; the "None" tile is REMOVED — the
 * v1.0.4 (desktop wins): tiles are desktop's larger 2-column photo
 * tiles — measured from CapCut #25: photo ~130×130, 2 columns, 24px
 * gap, name below (middle-truncated like CapCut). The grid is
 * `repeat(2, minmax(0, clamp(72px, 6.8vw, 130px)))` so tiles are 130px at 1920 and scale down with the viewport (v1.0.12, BUG-CF-057)
 * and shrink gracefully on narrow panels.
 *
 * v1.0.2 (W4, D15): every tile is draggable onto a timeline clip
 * (applies the transition at that clip's start) or the preview, and
 * carries a visible "+" apply button (whole-tile click still applies
 * to the selected clip).
 *
 * v1.0.2 (W4, D16): tiles show a REAL preview still — the transition
 * frozen mid-way between two sample photos, rendered through the
 * preview's own drawTransition — never a single big letter (CapCut #25
 * shows real photo thumbnails). The download icon is REAL: it
 * downloads that mid-transition still as a PNG.
 *
 * Phase 3 (v1.0.18): the rows come from the DATA — each transition
 * carries `rows` in src/data/transitions.json (the old
 * `transitionNavFilter` category switch and the first-12 Trending
 * slice are gone). The ◆ Pro diamond is per-item (`t.pro`); every
 * transition is pro: false today — v15 frames show diamonds but at
 * 640w they cannot be attributed to named tiles, so the exact set
 * stays ASSUMED for Phase 9 (see docs/behavior/P3-PRO.md). The
 * old explicit NO-Pro rule is reversed: when the data says a
 * transition is Pro, the diamond shows.
 */
export const TRANSITION_NAV = ['Trending', 'Classic', 'NEW', 'Hits', 'Cartoon', 'Overlay', 'Light', 'Camera', 'Blur', 'Basic', 'Mask', 'Slide', 'Glitch', 'Distortion'] as const;

/** One tile's photo thumbnail: the transition frozen mid-way. The
 * still is computed once per tile and exposed for the download icon
 * via the onStill callback. */
function TransitionThumb({ type, onStill }: { type: TransitionType; onStill?: (dataUrl: string) => void }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    // v1.0.26: two original procedural scenes (tileScene) as the
    // from/to frames — the old posters were abstract waves.
    const url = transitionStillDataUrl(
      type,
      tileSceneCanvas(`${type}-from`, 260, 260),
      tileSceneCanvas(`${type}-to`, 260, 260),
      260,
      260,
    );
    setSrc(url);
    onStill?.(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);
  if (!src) {
    return <span className="flex aspect-square w-full items-center justify-center bg-[#1A1A1A] text-[11px] text-zinc-500">Loading photo…</span>;
  }
  return <img src={src} alt={`${type} preview`} className="aspect-square w-full object-cover" />;
}

export default function TransitionsPanel() {
  const project = useProjectStore((s) => s.project);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const setTransition = useProjectStore((s) => s.setTransition);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('Trending');
  const [loading, setLoading] = useState(false);
  const [transitionNote, setTransitionNote] = useState<string | null>(null);
  const [stills, setStills] = useState<Record<string, string>>({});
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vidora.transition-favorites.v1') ?? '[]') as string[];
    } catch {
      return [];
    }
  });

  const toggleFavorite = (id: string) => {
    setFavorites((f) => {
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      localStorage.setItem('vidora.transition-favorites.v1', JSON.stringify(next));
      return next;
    });
  };

  const clip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  const tr = clip?.transitionIn ?? null;
  const mediaClipCount = (project?.tracks ?? [])
    .flatMap((t) => t.clips)
    .filter((c) => c.type === 'video' || c.type === 'image').length;
  const canApply = Boolean(clip && project && canApplyTransitionAt(project, clip.id));
  const applyHint = mediaClipCount < 2
    ? 'Add at least two clips side by side on the timeline first — a transition goes between two clips.'
    : !clip
      ? 'Select the second of two side-by-side clips, then click a transition to apply it between them.'
      : !canApply
        ? `“${clip.name}” is the first clip on its track, so there is no clip before it — select a clip that follows another clip.`
        : null;

  /** v1.0.14 (CF-097): CapCut shows a Loading... spinner when the
   *  Transitions tab is opened (v15/f020) — brief simulated load on a
   *  category switch. */
  useEffect(() => {
    setLoading(true);
    const t = window.setTimeout(() => setLoading(false), 250);
    return () => window.clearTimeout(t);
  }, [category]);

  const results = useMemo(() => {
    const found = searchTransitions(query);
    if (query) return found;
    if (category === 'Favorites') return found.filter((t) => favorites.includes(t.id));
    // Phase 3: rows come from the data (`rows` on each def).
    return found.filter((t) => t.rows.includes(category));
  }, [query, category, favorites]);

  /** v1.0.14 (CF-113): a transition sits BETWEEN two consecutive
   *  clips. Applying to the first clip on a track (or with no clip
   *  selected) is refused with a note, not applied silently. Drag
   *  paths share the check via `canApplyTransitionAt` (lib). */
  const applyTransition = (id: string) => {
    if (!project || !clip) {
      setTransitionNote('Select a clip on the timeline first — a transition goes between two clips side by side.');
      return;
    }
    if (!canApplyTransitionAt(project, clip.id)) {
      setTransitionNote(`“${clip.name}” is the first clip on its track, so there is no clip before it — a transition goes between two clips side by side. Pick a clip that follows another clip.`);
      return;
    }
    setTransition({ direction: tr?.direction ?? 'right', duration: tr?.duration ?? 0.5, type: id as TransitionType });
    const appliedName = results.find((t) => t.id === id)?.name ?? id;
    setTransitionNote(`✓ “${appliedName}” transition applied at the start of “${clip.name}” — look for the transition marker on the timeline clip, and adjust Duration / Direction below.`);
  };

  return (
    <PanelShell
      subNav={<>
        <SubNavItem active={category === 'Favorites'} onClick={() => setCategory('Favorites')}>Favorites</SubNavItem>
        <SubNavGroup title="Transitions">
          {TRANSITION_NAV.map((n) => (
            <SubNavItem key={n} active={category === n} onClick={() => setCategory(n)}>{n}</SubNavItem>
          ))}
        </SubNavGroup>
      </>}
    >
      <div className="mt-3 space-y-3">
        <PanelSearch value={query} onChange={setQuery} placeholder="People are searching terrible zoom" showFilter={false} />
        {applyHint && !transitionNote && (
          <p className="rounded-md border border-[#2E2E2E] bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed text-[#A8A8A8]" role="status">
            {applyHint}
          </p>
        )}
        {transitionNote && (
          <p className="rounded-md border border-[#2E2E2E] bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed text-[#A8A8A8]" role="status">
            {transitionNote}
          </p>
        )}
        <SectionHeading>{query ? `Results for "${query}"` : category}</SectionHeading>
        {loading ? (
          <PanelLoading />
        ) : (
        <div className="grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-6">
          {results.map((t) => (
            <div
              key={t.id}
              draggable
              onDragStart={(e) => {
                const payload = encodePanelDrag({ id: t.id, kind: 'transition' });
                e.dataTransfer.setData(PANEL_DRAG_MIME, payload);
                e.dataTransfer.setData('text/plain', payload);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              className={`group relative overflow-hidden rounded-lg border ${tr?.type === t.id ? 'border-[#00D9D9]' : 'border-[#2E2E2E] hover:border-[#3D3D3D]'} bg-[#242424]`}
            >
              <button
                type="button"
                title={t.description}
                onClick={() => applyTransition(t.id)}
                className="block w-full text-left"
              >
                <TransitionThumb type={t.id as TransitionType} onStill={(url) => setStills((prev) => (prev[t.id] === url ? prev : { ...prev, [t.id]: url }))} />
                <span className="block truncate py-1 pl-7 pr-2 text-[11px]" title={t.name}>{middleTruncate(t.name)}{tr?.type === t.id ? ' ✓ Applied' : ''}</span>
              </button>
              <button type="button" onClick={() => applyTransition(t.id)} disabled={!canApply} aria-label={`Apply transition ${t.name}`} title={canApply ? `Apply transition ${t.name}` : (applyHint ?? `Apply transition ${t.name}`)} className="absolute bottom-1 left-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#00D9D9] text-sm font-bold leading-none text-[#062A2A] hover:bg-[#00E5E5] disabled:cursor-not-allowed disabled:opacity-40">+</button>
              {t.pro && (
                <span className="absolute left-1 top-1">
                  <ProDiamond />
                </span>
              )}
              <button type="button" onClick={() => toggleFavorite(t.id)} aria-pressed={favorites.includes(t.id)} aria-label={`Favorite ${t.name}`} className={`absolute right-1 top-1 rounded bg-black/50 p-0.5 ${favorites.includes(t.id) ? 'text-[#FFD34D]' : 'text-[#A8A8A8] opacity-0 hover:text-[#F2F2F2] group-hover:opacity-100 focus-visible:opacity-100'}`}>★</button>
              <button
                type="button"
                onClick={() => {
                  const still = stills[t.id];
                  if (still) downloadDataUrlFile(`${t.id}-transition.png`, still);
                }}
                disabled={!stills[t.id]}
                aria-label={`Download ${t.name} preview still as PNG`}
                title="Download preview still (PNG)"
                className="absolute bottom-1 right-1 rounded bg-black/50 px-1 py-0.5 text-[13px] text-zinc-300 hover:text-white disabled:opacity-40"
              >
                ⭳
              </button>
            </div>
          ))}
          {results.length === 0 && <p className="col-span-full text-[11px] text-zinc-500">No transitions match “{query}”.</p>}
        </div>
        )}
      </div>
      {tr && (
        <div className="mt-3 space-y-3">
          <label className="flex items-center gap-2 text-xs">
            Duration
            <input
              type="range"
              min={0.1}
              max={3}
              step={0.05}
              value={tr.duration}
              onChange={(e) => setTransition({ ...tr, duration: Number(e.target.value) })}
              className="flex-1"
              aria-label="Transition duration"
            />
            <span className="w-12 text-right font-mono">{tr.duration.toFixed(2)}s</span>
          </label>
          <label className="flex items-center justify-between gap-2 text-xs">
            Direction
            <select
              value={tr.direction}
              onChange={(e) => setTransition({ ...tr, direction: e.target.value as 'left' | 'right' | 'up' | 'down' })}
              className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1"
            >
              <option value="right">Right</option>
              <option value="left">Left</option>
              <option value="up">Up</option>
              <option value="down">Down</option>
            </select>
          </label>
        </div>
      )}
    </PanelShell>
  );
}
