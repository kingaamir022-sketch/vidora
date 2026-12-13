import { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { FEATURED_TEMPLATE_IDS, searchTemplates, type TemplateDef } from '../lib/templates';
import TemplateThumb from './TemplateThumb';
import { fetchDriveOwnerTemplates, registerLocalOwnerTemplates } from '../lib/ownerTemplates';
import PanelShell, { PanelLoading, PanelSearch, SectionHeading, SubNavGroup, SubNavItem, panelFilterMatches, type PanelFilter } from './PanelShell';

/** Templates panel (Phase 5, SPEC N — N-TEMPLATES; Phase 8 — L-TEMPLATES-SLOTS:
 * templates with media slots let you pick your own clip for each slot).
 * CapCut-fix (2026-11-25, N1/N2; v1.0.14, BUG-CF-115–119): sub-nav
 * Favorites + Templates (For you, Pro, Daily life, Selfie, Velocity,
 * AI, Lyrics, Meme, School life, Travel, Anniversary, Fashion, Sports,
 * Motivation) in CapCut's order (v11/f011); search "Search for
 * templates"; the three filter dropdowns are SINGLE pills with the
 * label and value run together ("OrientationAll", "ClipsNo limit",
 * "DurationNo limit"); "For you" heading; vertical cards with a
 * "Featured" badge ONLY on the curated FEATURED_TEMPLATE_IDS set.
 * 46 original templates built only from Vexora's own assets. The AI
 * category is populated with real AI templates (CF-116). "Use template"
 * always creates a NEW project — it never overwrites the current one. A slot
 * with no media shows its label on the canvas until footage is added.
 *
 * Phase 3 (v1.0.18): the rows come from the DATA — each template
 * carries `rows` in src/data/templates.json (the old category-switch
 * filter function is gone; "For you" stays the show-all default).
 * The "Featured" badge still comes from the curated
 * FEATURED_TEMPLATE_IDS set (derived from the JSON `featured` flags). */
export const TEMPLATE_NAV = ['For you', 'Pro', 'Daily life', 'Selfie', 'Velocity', 'AI', 'Lyrics', 'Meme', 'School life', 'Travel', 'Anniversary', 'Fashion', 'Sports', 'Motivation', 'Intro', 'Outro', 'Promo', 'Gaming', 'Fitness', 'Business', 'Christmas', 'Celebration'] as const;

export default function TemplatesPanel() {
  const project = useProjectStore((s) => s.project);
  const useTemplate = useProjectStore((s) => s.useTemplate);
  const addMediaFiles = useProjectStore((s) => s.addMediaFiles);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('For you');
  const [loading, setLoading] = useState(false);
  const [orientation, setOrientation] = useState<string>('All');
  const [clips, setClips] = useState<string>('No limit');
  const [duration, setDuration] = useState<string>('No limit');
  const [usedId, setUsedId] = useState<string | null>(null);
  const [ownerTick, setOwnerTick] = useState(0);
  useEffect(() => {
    registerLocalOwnerTemplates();
    setOwnerTick((n) => n + 1);
    fetchDriveOwnerTemplates()
      .then((defs) => { if (defs.length > 0) setOwnerTick((n) => n + 1); })
      .catch(() => undefined);
  }, []);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [templateFilter, setTemplateFilter] = useState<PanelFilter>('all');
  const [editMore, setEditMore] = useState(false);
  const [slotMedia, setSlotMedia] = useState<Record<string, Record<string, string>>>({});
  // v1.0.34: 4,407 templates — only one page of cards mounts at a
  // time (48), so 1000+ animated canvas previews never mount at once.
  // The grid is windowed by pagination, not by rendering everything.
  const PAGE_SIZE = 48;
  const [page, setPage] = useState(1);
  const [source, setSource] = useState<'All' | 'Curated' | 'Generated'>('All');
  useEffect(() => { setPage(1); }, [query, category, orientation, clips, duration, source]);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vidora.template-favorites.v1') ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const fileRef = useRef<HTMLInputElement>(null);

  const toggleFavorite = (id: string) => {
    setFavorites((f) => {
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      localStorage.setItem('vidora.template-favorites.v1', JSON.stringify(next));
      return next;
    });
  };

  /** v1.0.14 (CF-097): CapCut shows a Loading.... spinner before the
   *  Templates content appears (v11/f011) — brief simulated load on a
   *  category switch. */
  useEffect(() => {
    setLoading(true);
    const t = window.setTimeout(() => setLoading(false), 250);
    return () => window.clearTimeout(t);
  }, [category]);

  const results = useMemo(() => {
    const found = searchTemplates(query);
    // Phase 3: rows come from the data (`rows` on each template);
    // "For you" stays the show-all default.
    const byNav =
      category === 'Favorites'
        ? found.filter((t) => favorites.includes(t.id))
        : category === 'For you'
          ? found
          : found.filter((t) => t.rows.includes(category));
    return byNav.filter(
      (t) =>
        panelFilterMatches(templateFilter, { favorite: favorites.includes(t.id), pro: t.pro }) &&
        (source === 'All' || (source === 'Generated' ? t.source === 'generated' : t.source !== 'generated')) &&
        (orientation === 'All' || t.ratio === orientation) &&
        (clips === 'No limit' ||
          (clips === '1' && t.slots.length <= 1) ||
          (clips === '2–3' && t.slots.length >= 2 && t.slots.length <= 3) ||
          (clips === '4+' && t.slots.length >= 4)) &&
        (duration === 'No limit' ||
          (duration === 'Under 15s' && t.duration < 15) ||
          (duration === '15–30s' && t.duration >= 15 && t.duration <= 30) ||
          (duration === 'Over 30s' && t.duration > 30)),
    );
  }, [query, category, orientation, clips, duration, ownerTick, source, templateFilter, favorites]);

  const pageCount = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageItems = results.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const media = (project?.media ?? []).filter((m) => m.kind === 'video' || m.kind === 'image' || m.kind === 'gif');

  const onUse = (def: TemplateDef) => {
    const filled = slotMedia[def.id] ?? {};
    useTemplate(def.id, def.slots.length > 0 ? filled : undefined);
    setUsedId(def.id);
  };

  return (
    <PanelShell
      subNav={<>
        <SubNavItem active={category === 'Favorites'} onClick={() => setCategory('Favorites')}>Favorites</SubNavItem>
        <SubNavGroup title="Templates" active={(TEMPLATE_NAV as readonly string[]).includes(category) || category === 'Favorites'}>
          {TEMPLATE_NAV.map((n) => (
            <SubNavItem key={n} active={category === n} onClick={() => setCategory(n)}>{n}</SubNavItem>
          ))}
        </SubNavGroup>
      </>}
    >
      <PanelSearch value={query} onChange={setQuery} placeholder="Search for templates" filter={templateFilter} onFilterChange={setTemplateFilter} />
      {/* v1.0.14 (CF-117): each dropdown is a SINGLE pill with the label
          and value run together — "OrientationAll" with no colon or
          space between label and value. */}
      <div className="mt-2 flex flex-wrap gap-1">
        <label className="flex items-center rounded-lg bg-[#242424] px-3 py-1.5 text-xs text-[#F2F2F2]">
          Orientation
          <select value={orientation} onChange={(e) => setOrientation(e.target.value)} aria-label="Orientation filter" className="bg-transparent font-medium text-[#F2F2F2] focus:outline-none">
            {['All', '9:16', '16:9', '1:1'].map((o) => (
              <option key={o} value={o}>{o === 'All' ? 'All' : o}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center rounded-lg bg-[#242424] px-3 py-1.5 text-xs text-[#F2F2F2]">
          Clips
          <select value={clips} onChange={(e) => setClips(e.target.value)} aria-label="Clip count filter" className="bg-transparent font-medium text-[#F2F2F2] focus:outline-none">
            {['No limit', '1', '2–3', '4+'].map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center rounded-lg bg-[#242424] px-3 py-1.5 text-xs text-[#F2F2F2]">
          Duration
          <select value={duration} onChange={(e) => setDuration(e.target.value)} aria-label="Duration filter" className="bg-transparent font-medium text-[#F2F2F2] focus:outline-none">
            {['No limit', 'Under 15s', '15–30s', 'Over 30s'].map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center rounded-lg bg-[#242424] px-3 py-1.5 text-xs text-[#F2F2F2]">
          Source
          <select value={source} onChange={(e) => setSource(e.target.value as 'All' | 'Curated' | 'Generated')} aria-label="Source filter" className="bg-transparent font-medium text-[#F2F2F2] focus:outline-none">
            {['All', 'Curated', 'Generated'].map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>
      </div>
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="video/*,image/*,.gif"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void addMediaFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <SectionHeading>{query ? `Results for "${query}"` : category}</SectionHeading>
      {loading ? (
        <PanelLoading label="Loading...." />
      ) : (
      <div className="mt-3 space-y-2">
        {pageItems.map((def) => (
          <TemplateCard
            key={def.id}
            def={def}
            featured={FEATURED_TEMPLATE_IDS.has(def.id)}
            favorite={favorites.includes(def.id)}
            onToggleFavorite={() => toggleFavorite(def.id)}
            onUse={() => onUse(def)}
            used={usedId === def.id}
            hasProject={Boolean(project)}
            expanded={expandedId === def.id}
            onToggleExpand={() => { setExpandedId(expandedId === def.id ? null : def.id); setEditMore(false); }}
            editMore={editMore}
            onEditMore={() => setEditMore(true)}
            media={media.map((m) => ({ id: m.id, kind: m.kind, name: m.name }))}
            filled={slotMedia[def.id] ?? {}}
            onPickSlot={(slotId, mediaId) =>
              setSlotMedia((prev) => ({ ...prev, [def.id]: { ...(prev[def.id] ?? {}), [slotId]: mediaId } }))
            }
            onImport={() => fileRef.current?.click()}
          />
        ))}
        {results.length === 0 && (
          <p className="text-[11px] leading-relaxed text-zinc-500">
            {category === 'Favorites' && favorites.length === 0
              ? 'No favorite templates yet — tap the star on a template to pin it here.'
              : query
                ? `No templates match “${query}”${templateFilter !== 'all' ? ` with the ${templateFilter} filter` : ''}. Try a different search.`
                : `No templates here${templateFilter !== 'all' ? ` with the ${templateFilter} filter` : ''} — try another category.`}
          </p>
        )}
      </div>
      )}
      {!loading && results.length > 0 && (
        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
          <span>{`Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, results.length)} of ${results.length.toLocaleString()} templates`}</span>
          <span className="flex items-center gap-1">
            <button type="button" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} className="rounded-md border border-zinc-700 px-2 py-1 disabled:opacity-40">‹ Prev</button>
            <span>{`Page ${safePage} of ${pageCount}`}</span>
            <button type="button" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)} className="rounded-md border border-zinc-700 px-2 py-1 disabled:opacity-40">Next ›</button>
          </span>
        </div>
      )}
    </PanelShell>
  );
}

function TemplateCard({
  def,
  featured,
  favorite,
  onToggleFavorite,
  onUse,
  used,
  hasProject,
  expanded,
  onToggleExpand,
  editMore,
  onEditMore,
  media,
  filled,
  onPickSlot,
  onImport,
}: {
  def: TemplateDef;
  featured?: boolean;
  favorite?: boolean;
  onToggleFavorite: () => void;
  onUse: () => void;
  used: boolean;
  hasProject: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  editMore: boolean;
  onEditMore: () => void;
  media: { id: string; kind: string; name: string }[];
  filled: Record<string, string>;
  onPickSlot: (slotId: string, mediaId: string) => void;
  onImport: () => void;
}) {
  const allFilled = def.slots.every((s) => filled[s.id]);
  return (
    <div className="relative rounded-md border border-zinc-800 bg-zinc-900 p-2">
      {featured && (
        <span className="absolute left-2 top-2 z-10 rounded bg-[#00D9D9] px-1.5 py-0.5 text-[10px] font-semibold text-[#062A2A]">Featured</span>
      )}
      <button type="button" onClick={onToggleExpand} className="block w-full text-left" aria-expanded={expanded} aria-label={`${def.name} details`}>
        <TemplateThumb def={def} className={`relative w-full rounded ${def.ratio === '9:16' ? 'aspect-[232/300]' : 'aspect-[232/130]'}`} />
      </button>
      <div className="mt-1.5 flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold">{def.name}</p>
          <p className="text-[11px] text-zinc-400">{def.description}</p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {def.ownerName ? `@${def.ownerName}${def.source === 'local' ? ' · Local only' : ''} · ` : ''}{def.source === 'generated' ? 'Generated · ' : ''}{def.ratio} · {def.duration}s
            {def.slots.length > 0 ? ` · ${def.slots.length} media slot${def.slots.length > 1 ? 's' : ''}` : ' · no media needed'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            // Templates with slots open the preview popup first — the
            // user picks their own clips under Edit more.
            if (def.slots.length > 0 && !expanded) onToggleExpand();
            else onUse();
          }}
          disabled={!hasProject}
          title={
            !hasProject
              ? 'Create a project first'
              : def.slots.length > 0 && !expanded
                ? 'Pick your media for each slot first'
                : 'Start a new project from this template'
          }
          className="shrink-0 rounded-md border border-violet-500 bg-[#00D9D9]/10 px-2 py-1 text-[11px] text-violet-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {used ? 'Used ✓' : def.slots.length > 0 && !expanded ? 'Choose media' : 'Use template'}
        </button>
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-pressed={favorite}
          aria-label={favorite ? `Remove ${def.name} from favorites` : `Add ${def.name} to favorites`}
          title={favorite ? 'Remove from favorites' : 'Add to favorites'}
          className={`shrink-0 rounded-md border px-1.5 py-1 text-[13px] ${favorite ? 'border-[#FFD34D] text-[#FFD34D]' : 'border-zinc-700 text-zinc-400 hover:text-zinc-200'}`}
        >
          ★
        </button>
      </div>
      {expanded && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${def.name} template preview`}
          onClick={onToggleExpand}
          onKeyDown={(e) => { if (e.key === 'Escape') onToggleExpand(); }}
        >
          <div
            className="max-h-[90vh] w-80 max-w-[calc(100vw-32px)] overflow-y-auto rounded-xl border border-[#3D3D3D] bg-[#1E1E1E] p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <TemplateThumb def={def} className={`relative w-full rounded ${def.ratio === '9:16' ? 'aspect-[232/300]' : 'aspect-[232/130]'}`} />
            <div className="mt-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{def.name}</p>
                <p className="text-[11px] text-zinc-400">{def.description}</p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  {def.duration}s · {def.slots.length > 0 ? `${def.slots.length} clip${def.slots.length > 1 ? 's' : ''}` : 'no media needed'} · {def.ratio}
                  {def.ownerName ? ` · @${def.ownerName}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleFavorite}
                aria-pressed={favorite}
                aria-label={favorite ? `Remove ${def.name} from favorites` : `Add ${def.name} to favorites`}
                title={favorite ? 'Remove from favorites' : 'Add to favorites'}
                className={`shrink-0 rounded-md border px-2 py-1 text-[15px] ${favorite ? 'border-[#FFD34D] text-[#FFD34D]' : 'border-zinc-700 text-zinc-400 hover:text-zinc-200'}`}
              >
                ★
              </button>
            </div>
            {editMore && def.slots.length > 0 && (
              <div className="mt-3 space-y-2 border-t border-zinc-800 pt-2">
                <p className="text-[11px] font-semibold text-zinc-300">Your media for each clip</p>
                {def.slots.map((slot) => (
                  <label key={slot.id} className="block text-[11px] text-zinc-400">
                    {slot.label} — {slot.duration}s
                    <select
                      value={filled[slot.id] ?? ''}
                      onChange={(e) => onPickSlot(slot.id, e.target.value)}
                      aria-label={`Media for ${slot.label}`}
                      className="mt-0.5 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100"
                    >
                      <option value="">— Choose media —</option>
                      {media.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </label>
                ))}
                <button type="button" onClick={onImport} className="rounded-md border border-zinc-700 px-2 py-1 text-[11px] text-zinc-200">
                  Import media…
                </button>
                {!allFilled && <p className="text-[11px] text-zinc-500">Pick media for every clip, or use the template as it is and replace the clips later.</p>}
              </div>
            )}
            {editMore && def.slots.length === 0 && (
              <p className="mt-3 border-t border-zinc-800 pt-2 text-[11px] text-zinc-500">This template needs no media — “Use template” builds it straight away, then every clip stays editable on the timeline.</p>
            )}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={onUse}
                disabled={!hasProject}
                title={hasProject ? 'Start a new project from this template' : 'Create a project first'}
                className="flex-1 rounded-md bg-[#00D9D9] px-3 py-2 text-xs font-semibold text-[#062A2A] disabled:opacity-40"
              >
                {used ? 'Used ✓' : 'Use template'}
              </button>
              <button
                type="button"
                onClick={onEditMore}
                aria-expanded={editMore}
                className="flex-1 rounded-md border border-zinc-700 px-3 py-2 text-xs text-zinc-100 hover:border-[#00D9D9]"
              >
                Edit more
              </button>
              <button
                type="button"
                onClick={onToggleExpand}
                aria-label="Close template preview"
                className="rounded-md border border-zinc-700 px-2.5 py-2 text-xs text-zinc-300"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
