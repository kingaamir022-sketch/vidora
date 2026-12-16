import { useEffect, useMemo, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip } from '../lib/timeline';
import { searchTransitions } from '../lib/transitions';
import type { Clip, TransitionType } from '../schema/project';
import { transitionStillDataUrl } from '../lib/tileThumbs';
import { brightTileCanvas } from '../lib/brightTile';
import { tileIsPro, tilePreviewSeed } from '../lib/tileLibrary';
import CapCutTile, { DeferredTileImg } from './CapCutTile';
import PanelShell, { PanelLoading, PanelSearch, SectionHeading, SubNavGroup, SubNavItem } from './PanelShell';

/**
 * Transitions panel. Rail: Favorites + Transitions (Trending,
 * Classic, NEW, Hits, Cartoon, Overlay, Light, Camera, Blur, Basic,
 * Mask, Slide, Glitch, Distortion) — rows come from the data.
 *
 * v1.0.45 (tiles round, audit 2026-12-14): shared CapCutTile —
 * square preview (the transition frozen mid-way between two distinct
 * seeded scenes; dip/flash freeze earlier so they are not blank
 * black/white squares), name BELOW, Pro diamond ~82%, heart
 * favourite, download circle = download into the local library
 * (never a PNG file), "+" hover-only after download. No hint boxes.
 * Behaviour per tiles-behavior-research-2026-12-14.md: click =
 * preview only (it used to APPLY — fixed); "+" applies at the join
 * of two touching clips nearest the playhead; drag snaps to the
 * nearest cut point (TimelineShell). Pro applies freely. Search /
 * rail / panel stay open after apply.
 */
export const TRANSITION_NAV = ['Trending', 'Classic', 'NEW', 'Hits', 'Cartoon', 'Overlay', 'Light', 'Camera', 'Blur', 'Basic', 'Mask', 'Slide', 'Glitch', 'Distortion'] as const;

interface TilePreview {
  cacheKey: string;
  id: string;
  make: () => string;
  name: string;
}

/** Click-preview strip (store has no on-clip preview API — the
 * tile's own mid-transition still, animated). */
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
          style={{ transform: zoomed ? 'scale(1.18) translate(2%, -2%)' : 'scale(1)' }}
        >
          <DeferredTileImg cacheKey={preview.cacheKey} make={preview.make} />
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-zinc-100">Previewing “{preview.name}”</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-[#A8A8A8]">
          Preview only — nothing applied yet. Hover the tile and press + to apply it at the cut nearest the playhead, or drag it onto a cut between two clips.
        </p>
      </div>
      <button type="button" onClick={onClose} aria-label="Close preview" className="shrink-0 rounded border border-zinc-700 px-1.5 text-zinc-400">×</button>
    </div>
  );
}

export default function TransitionsPanel() {
  const project = useProjectStore((s) => s.project);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const playhead = useProjectStore((s) => s.playhead);
  const setTransition = useProjectStore((s) => s.setTransition);
  const selectClip = useProjectStore((s) => s.selectClip);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('Trending');
  const [loading, setLoading] = useState(false);
  const [transitionNote, setTransitionNote] = useState<string | null>(null);
  const [preview, setPreview] = useState<TilePreview | null>(null);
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

  useEffect(() => {
    setLoading(true);
    const t = window.setTimeout(() => setLoading(false), 250);
    return () => window.clearTimeout(t);
  }, [category]);

  const results = useMemo(() => {
    const found = searchTransitions(query);
    if (query) return found;
    if (category === 'Favorites') return found.filter((t) => favorites.includes(t.id));
    return found.filter((t) => t.rows.includes(category));
  }, [query, category, favorites]);

  /** The second clip of the touching pair whose cut is nearest the
   * playhead — where "+" lands. */
  const nearestCutClip = (): Clip | null => {
    if (!project) return null;
    let best: Clip | null = null;
    let bestDist = Infinity;
    for (const track of project.tracks) {
      const sorted = [...track.clips].sort((a, b) => a.start - b.start);
      for (let i = 1; i < sorted.length; i += 1) {
        const prev = sorted[i - 1];
        const cur = sorted[i];
        if (Math.abs(prev.start + prev.duration - cur.start) >= 1e-6) continue;
        const dist = Math.abs(cur.start - playhead);
        if (dist < bestDist) {
          bestDist = dist;
          best = cur;
        }
      }
    }
    return best;
  };

  const applyTransition = (id: string, name: string) => {
    const target = nearestCutClip();
    if (!target) {
      setTransitionNote('A transition goes between two clips side by side — add at least two touching clips on a track, move the playhead near their cut, then press + again.');
      return;
    }
    const existing = target.transitionIn ?? tr;
    setTransition(
      { direction: existing?.direction ?? 'right', duration: existing?.duration ?? 0.5, type: id as TransitionType },
      target.id,
    );
    selectClip(target.id);
    setTransitionNote(`✓ “${name}” transition applied at the cut before “${target.name}” (${target.start.toFixed(2)}s) — adjust Duration / Direction below.`);
  };

  const artFor = (t: { id: string; name: string }, index: number): TilePreview => {
    const fromSeed = tilePreviewSeed('transition', t.id, index);
    const toSeed = tilePreviewSeed('transition', `${t.id}-to`, index + 5);
    return {
      cacheKey: `transition:${t.id}:${fromSeed}:${toSeed}`,
      id: t.id,
      make: () => transitionStillDataUrl(
        t.id as TransitionType,
        brightTileCanvas(fromSeed, 160, 160),
        brightTileCanvas(toSeed, 160, 160),
        160,
        160,
      ),
      name: t.name,
    };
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
        {preview && <TilePreviewStrip preview={preview} onClose={() => setPreview(null)} />}
        {transitionNote && (
          <p className="text-[11px] leading-relaxed text-[#A8A8A8]" role="status">{transitionNote}</p>
        )}
        <SectionHeading>{query ? `Results for "${query}"` : category}</SectionHeading>
        {loading ? (
          <PanelLoading />
        ) : (
          <div className="grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-x-6 gap-y-4">
            {results.map((t, i) => {
              const art = artFor(t, i);
              return (
                <CapCutTile
                  key={t.id}
                  name={t.name}
                  title={`${t.name} — ${t.description}`}
                  pro={tileIsPro(`transition:${t.id}`, t.pro || undefined)}
                  selected={preview?.id === t.id || tr?.type === t.id}
                  favorite={favorites.includes(t.id)}
                  onFavorite={() => toggleFavorite(t.id)}
                  downloadKey={`transition:${t.id}`}
                  onApply={() => applyTransition(t.id, t.name)}
                  applyLabel={`Apply transition ${t.name} at the cut nearest the playhead`}
                  onClick={() => setPreview(art)}
                  dragPayload={{ id: t.id, kind: 'transition' }}
                  testId={`transition-tile-${t.id}`}
                >
                  <DeferredTileImg cacheKey={art.cacheKey} make={art.make} />
                </CapCutTile>
              );
            })}
            {results.length === 0 && (
              <p className="col-span-full text-[11px] leading-relaxed text-zinc-500">
                {category === 'Favorites' && favorites.length === 0 && !query
                  ? 'No favorite transitions yet — tap the heart on a transition to pin it here.'
                  : `No transitions match “${query}”.`}
              </p>
            )}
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
