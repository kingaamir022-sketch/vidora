import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../../store/projectStore';
import {
  FEATURED_TEMPLATE_IDS,
  registerRuntimeTemplates,
  searchTemplates,
  type TemplateCategory,
  type TemplateDef,
} from '../../lib/templates';
import { loadOwnerState, recordEvent, subscribeOwnerState, type OwnerState } from '../../lib/ownerPanel';
import { hoverPopupGeometry } from '../../lib/templateHover';
import TemplateThumb from '../TemplateThumb';
import { currentUser } from '../../lib/auth';
import {
  fetchDriveOwnerTemplates,
  publishOwnerTemplate,
  registerLocalOwnerTemplates,
  setTemplateRegistryUrl,
  templateFromProject,
  templateRegistryUrl,
} from '../../lib/ownerTemplates';
import { GrayButton, TealButton } from './HomeDialogs';

/**
 * Templates home page (CapCut desktop shots 05/06).
 * Search + 3 filter dropdowns + category chips in two rows + vertical 9:16
 * cards. Templates are Vexora Originals. View counts are real local usage
 * counts (localStorage, starting at 0) — never invented.
 * v1.0.2 (D11): NO click modal. Hovering a card shows an enlarged preview
 * anchored to that card (bigger visual + title + duration + clip count +
 * star, then "Use template" + "Edit more" beneath it); the card + popup
 * are one hover region, mouseleave hides it. Card click does nothing.
 * v1.0.9 (BUG-CF-044): the popup is 125% of the card width (CapCut #06
 * measures ~1.27x), centred on the card both ways and clamped inside the
 * viewport — the old fixed 360px top-aligned popup was 2.07x the card at
 * the user's 150% zoom and its buttons ran off the bottom of the screen.
 * v1.0.10 (BUG-CF-045): the 1.25x popup still covered "Su" of the next
 * card's title — gap 16px + inset 0 vs 37.5px overhang at 1920. CapCut's
 * gap is ~21px and its titles start ~5-10px inside the card edge, so its
 * popup ends just before the next title. Vexora now matches that geometry:
 * xl grid gap 28px + title inset 12px (pl-3), so no neighbour title is
 * ever covered (see neighbourTitleOverlap in lib/templateHover.ts).
 * Cards show views + clip count on the image and the title below — no
 * "Category · duration" sub-line (CapCut cards show none).
 */

export const CATEGORY_CHIPS = [
  'For you',
  'Pro',
  'Daily life',
  'Selfie',
  'Velocity',
  'AI',
  'Lyrics',
  'Relationship',
  'Friendship',
  'Family',
  'Meme',
  'School life',
  'Travel',
  'Anniversary',
  'Fashion',
  'Sports',
  'Motivation',
] as const;

const FEATURED_IDS = FEATURED_TEMPLATE_IDS;

const USES_KEY = 'vidora.templateUses.v1';
const FAVS_KEY = 'vidora.templateFavs.v1';

function readUses(): Record<string, number> {
  try {
    const raw = localStorage.getItem(USES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}
function readFavs(): string[] {
  try {
    const raw = localStorage.getItem(FAVS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.round(totalSeconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function clipCountOf(t: TemplateDef): number {
  return t.slots.length > 0 ? t.slots.length : t.items.length;
}

/** A chip matches real template content (v1.0.35 B5). Curated rows
 *  carry the exact chip for some categories; the generated catalog
 *  carries a category per template, so chips map onto the closest
 *  real categories — Relationship = Anniversary templates,
 *  Friendship = Social templates, Family = Vlog (home-life) plus
 *  celebration templates, Velocity = the curated Velocity rows plus
 *  fast Sports edits (sorted shortest-first in `shown`). Every chip
 *  returns a distinct, non-empty set. */
export function chipMatches(t: TemplateDef, chip: string): boolean {
  const text = `${t.name} ${t.description}`.toLowerCase();
  switch (chip) {
    case 'For you':
      return true;
    case 'Pro':
      return t.pro;
    case 'Relationship':
      return t.category === 'Anniversary' || t.rows.includes('Anniversary') || /love|together|heart|anniversary/.test(text);
    case 'Friendship':
      // Social edits plus home-life vlogs — distinct from Selfie
      // (Social only), which this chip duplicated exactly before.
      return t.category === 'Social' || t.category === 'Vlog' || /friend/.test(text);
    case 'Family':
      return (
        (t.category as string) === 'Vlog' ||
        (t.category as string) === 'Celebration' ||
        (t.category as string) === 'Christmas' ||
        /family|birthday|christmas|memory|collage/.test(text)
      );
    case 'Velocity':
      return t.rows.includes('Velocity') || t.category === 'Sports';
    case 'Daily life':
      return t.rows.includes('Daily life') || t.category === 'Vlog';
    case 'Selfie':
      return t.rows.includes('Selfie') || t.category === 'Social';
    case 'School life':
      return t.rows.includes('School life') || t.category === 'School';
    default: {
      if (t.rows.includes(chip)) return true;
      if (t.category === chip) return true;
      return text.includes(chip.toLowerCase());
    }
  }
}

export default function TemplatesPage() {
  // v1.0.35 (B8): no fake loading pill — local templates render at once.
  const [query, setQuery] = useState('');
  const [orientation, setOrientation] = useState<'All' | '16:9' | '9:16'>('All');
  const [clips, setClips] = useState('No limit');
  const [duration, setDuration] = useState('No limit');
  const [chip, setChip] = useState<string>('For you');
  const [hovered, setHovered] = useState<TemplateDef | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const [compactBtns, setCompactBtns] = useState(false);
  // v1.0.9 (BUG-CF-044): place the popup imperatively once it mounts (and on
  // every scroll/resize while it is open) so it stays centred on the card
  // and clamped inside the viewport. The vertical clamp uses the MEASURED
  // popup height — buttons can wrap to two lines at narrow widths, so the
  // arithmetic height is only a fallback. Runs in a layout effect, before
  // paint, so the fallback position never flashes. Narrow popups
  // (< 280px) get compact single-line buttons (see below).
  useLayoutEffect(() => {
    if (!hovered) return;
    const place = () => {
      const popup = popupRef.current;
      const article = document.querySelector(`article[data-tpl="${hovered.id}"]`);
      const cardImg = article?.querySelector(':scope > div.relative');
      if (!popup || !article || !cardImg) return;
      const a = article.getBoundingClientRect();
      const c = cardImg.getBoundingClientRect();
      const rect = (r: DOMRect) => ({ x: r.x, y: r.y, width: r.width, height: r.height });
      const g = hoverPopupGeometry(rect(a), rect(c), window.innerWidth, window.innerHeight);
      setCompactBtns(g.width < 280);
      popup.style.width = `${g.width}px`;
      popup.style.left = `${g.left}px`;
      const placed = hoverPopupGeometry(rect(a), rect(c), window.innerWidth, window.innerHeight, popup.offsetHeight);
      // v1.0.35 (B7): hard-clamp with the measured height so the
      // buttons can never run past the viewport bottom.
      const maxTop = window.innerHeight - 8 - popup.offsetHeight - a.y;
      popup.style.top = `${Math.min(placed.top, maxTop)}px`;
    };
    place();
    const raf = window.requestAnimationFrame(place);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [hovered, compactBtns]);
  const [uses, setUses] = useState<Record<string, number>>(readUses);
  // v1.0.27: owner-uploaded templates. Local uploads register at once;
  // the owner's Drive registry (when its URL is configured) merges in
  // so other users see owner-published templates.
  const [ownerTick, setOwnerTick] = useState(0);
  // v1.0.42: Owner Panel template overrides + owner templates, live.
  const [ownerState, setOwnerState] = useState<OwnerState>(() => loadOwnerState());
  useEffect(() => subscribeOwnerState(setOwnerState), []);
  const [uploadName, setUploadName] = useState('');
  const [uploadNote, setUploadNote] = useState('');
  const [registryJson, setRegistryJson] = useState('');
  const [registryUrlInput, setRegistryUrlInput] = useState(() => templateRegistryUrl());
  const account = currentUser();
  const project = useProjectStore((s) => s.project);
  useEffect(() => {
    registerLocalOwnerTemplates();
    setOwnerTick((n) => n + 1);
    fetchDriveOwnerTemplates()
      .then((defs) => { if (defs.length > 0) setOwnerTick((n) => n + 1); })
      .catch(() => undefined);
  }, []);
  const [favs, setFavs] = useState<string[]>(readFavs);
  const useTemplate = useProjectStore((s) => s.useTemplate);
  // v1.0.34: 4,407 templates — only one page of cards mounts at a
  // time (60), so 1000+ animated canvas previews never mount at once.
  const PAGE_SIZE = 60;
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [query, chip, orientation, clips, duration]);

  const trendingIds = useMemo(
    () =>
      new Set([
        ...ownerState.templateOverrides.filter((o) => o.trending).map((o) => o.id),
        ...ownerState.ownerTemplates.filter((t) => t.trending).map((t) => t.id),
      ]),
    [ownerState],
  );
  const premiumIds = useMemo(
    () =>
      new Set([
        ...ownerState.templateOverrides.filter((o) => o.premium).map((o) => o.id),
        ...ownerState.ownerTemplates.filter((t) => t.premium).map((t) => t.id),
      ]),
    [ownerState],
  );
  const ownerThumbs = useMemo(
    () => new Map(ownerState.ownerTemplates.filter((t) => t.dataUrl).map((t) => [t.id, t.dataUrl as string])),
    [ownerState],
  );

  const shown = useMemo(() => {
    // v1.0.42: owner-added templates join the gallery (visible once
    // their schedule passes), registered so Use template really works.
    const now = Date.now();
    const ownerDefs: TemplateDef[] = ownerState.ownerTemplates
      .filter((t) => !t.hidden && (t.scheduledAt === null || t.scheduledAt <= now))
      .map((t) => ({
        category: (t.category || 'Social') as TemplateCategory,
        description: `Owner template by Muhammad Aamir.`,
        duration: 5,
        featured: t.featured,
        id: t.id,
        items: [{ content: t.title, duration: 5, kind: 'text' as const, start: 0 }],
        name: t.title,
        ownerName: 'Muhammad Aamir',
        pro: t.premium,
        ratio: '9:16' as const,
        rows: [t.category || 'Social'],
        slots: [{ duration: 5, id: 'slot-1', label: 'Your video', start: 0 }],
        source: 'owner-upload' as const,
      }));
    registerRuntimeTemplates(ownerDefs);
    const q = query.trim().toLowerCase();
    const ownerMatches = q
      ? ownerDefs.filter((t) => `${t.name} ${t.category}`.toLowerCase().includes(q))
      : ownerDefs;
    const ownerIds = new Set(ownerDefs.map((t) => t.id));
    // v1.0.42: apply owner overrides — hidden/deleted/scheduled-future
    // templates leave the gallery; title/category/featured/premium
    // (Pro) overrides win over the catalog values.
    const overrides = new Map(ownerState.templateOverrides.map((o) => [o.id, o]));
    const applyOverrides = (list: TemplateDef[]): TemplateDef[] =>
      list.flatMap((t) => {
        const o = overrides.get(t.id);
        if (!o) return [t];
        if (o.hidden || o.deleted || (o.scheduledAt != null && o.scheduledAt > now)) return [];
        return [
          {
            ...t,
            category: (o.category || t.category) as TemplateCategory,
            featured: o.featured || t.featured,
            name: o.title || t.name,
            pro: o.premium || t.pro,
            rows: o.category ? [...t.rows, o.category] : t.rows,
          },
        ];
      });
    let list = applyOverrides([
      ...ownerMatches,
      ...searchTemplates(query).filter((t) => !ownerIds.has(t.id)),
    ]).filter((t) => chipMatches(t, chip));
    if (orientation !== 'All') list = list.filter((t) => t.ratio === orientation);
    if (clips !== 'No limit') {
      list = list.filter((t) => {
        const n = clipCountOf(t);
        return n === Number(clips);
      });
    }
    if (duration !== 'No limit') {
      list = list.filter((t) =>
        duration === 'Up to 5s' ? t.duration <= 5 : duration === 'Up to 10s' ? t.duration <= 10 : t.duration > 10,
      );
    }
    if (chip === 'Velocity') {
      // Velocity = fast edits first, so it never mirrors "For you".
      list = [...list].sort((a, b) => a.duration - b.duration || clipCountOf(b) - clipCountOf(a));
    }
    // v1.0.42: owner-marked trending templates surface first.
    if (trendingIds.size > 0) {
      list = [...list].sort(
        (a, b) => Number(trendingIds.has(b.id)) - Number(trendingIds.has(a.id)),
      );
    }
    return list;
    // ownerTick: re-run after owner uploads / Drive registry merge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, chip, orientation, clips, duration, ownerTick, ownerState, trendingIds]);

  // v1.0.35 (B7): page change starts at the top of the new page.
  const goToPage = (next: number) => {
    setPage(next);
    setHovered(null);
    document.querySelector('main')?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  };
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageItems = shown.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const recordUse = (id: string) => {
    setUses((prev) => {
      const next = { ...prev, [id]: (prev[id] ?? 0) + 1 };
      try {
        localStorage.setItem(USES_KEY, JSON.stringify(next));
      } catch {
        /* session-only */
      }
      return next;
    });
  };

  const toggleFav = (id: string) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id];
      try {
        localStorage.setItem(FAVS_KEY, JSON.stringify(next));
      } catch {
        /* session-only */
      }
      return next;
    });
  };

  const openInEditor = (t: TemplateDef) => {
    recordUse(t.id);
    // v1.0.42: owner analytics event for template use.
    try {
      recordEvent('template-use', account?.email, t.id);
    } catch { /* analytics must never block using a template */ }
    setHovered(null);
    useTemplate(t.id);
  };

  return (
    <div>
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#A8A8A8]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
        </span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for templates"
          aria-label="Search for templates"
          className="w-full rounded-xl border border-[#2E2E2E] bg-[#1E1E1E] py-3 pl-11 pr-4 text-sm text-[#F2F2F2] placeholder:text-[#6E6E6E] focus:border-[#00D9D9] focus:outline-none"
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <label className="flex items-center rounded-lg bg-[#242424] px-3 py-1.5 text-sm text-[#F2F2F2]">
          Orientation
          <select
            value={orientation}
            onChange={(e) => setOrientation(e.target.value as 'All' | '16:9' | '9:16')}
            aria-label="Orientation filter"
            className="bg-transparent font-medium text-[#F2F2F2] focus:outline-none"
          >
            <option value="All">All</option>
            <option value="16:9">Landscape (16:9)</option>
            <option value="9:16">Portrait (9:16)</option>
          </select>
        </label>
        <label className="flex items-center rounded-lg bg-[#242424] px-3 py-1.5 text-sm text-[#F2F2F2]">
          Clips
          <select
            value={clips}
            onChange={(e) => setClips(e.target.value)}
            aria-label="Clips filter"
            className="bg-transparent font-medium text-[#F2F2F2] focus:outline-none"
          >
            {['No limit', '1', '2', '3', '4'].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center rounded-lg bg-[#242424] px-3 py-1.5 text-sm text-[#F2F2F2]">
          Duration
          <select
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            aria-label="Duration filter"
            className="bg-transparent font-medium text-[#F2F2F2] focus:outline-none"
          >
            {['No limit', 'Up to 5s', 'Up to 10s', 'Over 10s'].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Template categories">
        {CATEGORY_CHIPS.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={chip === c}
            onClick={() => setChip(c)}
            className={`rounded-full px-4 py-1.5 text-sm ${
              chip === c
                ? 'border border-[#00D9D9] bg-transparent text-[#F2F2F2]'
                : 'border border-transparent bg-[#242424] text-[#A8A8A8] hover:text-[#F2F2F2]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {account?.isOwner && (
        <div className="mt-4 rounded-xl border border-[#00D9D9]/40 bg-[#1E1E1E] p-3">
          <p className="text-sm font-semibold text-[#00D9D9]">Owner templates — Muhammad Aamir</p>
          <p className="mt-1 text-xs text-[#A8A8A8]">
            Upload the current project as a template on your owner account. It appears here at once;
            paste the registry JSON into your Drive template file so other users see it too.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              value={uploadName}
              onChange={(e) => setUploadName(e.target.value)}
              placeholder={project ? `Template name (default: ${project.name})` : 'Open a project first'}
              aria-label="Upload template name"
              className="min-w-56 flex-1 rounded-lg border border-[#2E2E2E] bg-[#141414] px-3 py-2 text-sm text-[#F2F2F2] outline-none focus:border-[#00D9D9]"
            />
            <button
              type="button"
              disabled={!project}
              className="rounded-lg bg-[#00D9D9] px-4 py-2 text-sm font-semibold text-[#062A2A] disabled:opacity-40"
              onClick={async () => {
                if (!project || !account) return;
                const result = await publishOwnerTemplate(account.email, templateFromProject(project, uploadName || undefined));
                setUploadNote(result.note);
                setRegistryJson(JSON.stringify(result.registry, null, 2));
                setOwnerTick((n) => n + 1);
              }}
            >
              Upload template
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              value={registryUrlInput}
              onChange={(e) => setRegistryUrlInput(e.target.value)}
              placeholder="Drive template registry URL (anyone-with-link JSON)"
              aria-label="Drive template registry URL"
              className="min-w-56 flex-1 rounded-lg border border-[#2E2E2E] bg-[#141414] px-3 py-2 text-sm text-[#F2F2F2] outline-none focus:border-[#00D9D9]"
            />
            <button
              type="button"
              className="rounded-lg border border-[#2E2E2E] px-4 py-2 text-sm text-[#F2F2F2]"
              onClick={async () => {
                const url = registryUrlInput.trim();
                if (url && !/^https?:\/\/[^\s]+\.[^\s]+/.test(url)) {
                  setUploadNote('Enter a valid registry URL (starting with https://), or leave it empty to clear it.');
                  return;
                }
                setTemplateRegistryUrl(registryUrlInput);
                try {
                  const defs = await fetchDriveOwnerTemplates(registryUrlInput.trim());
                  setUploadNote(`Loaded ${defs.length} owner template(s) from Drive.`);
                  setOwnerTick((n) => n + 1);
                } catch (err) {
                  setUploadNote(err instanceof Error ? err.message : 'Registry could not be read.');
                }
              }}
            >
              Save registry URL
            </button>
          </div>
          {uploadNote && <p className="mt-2 text-xs text-[#A8A8A8]">{uploadNote}</p>}
          {registryJson && (
            <textarea
              aria-label="Drive template registry JSON"
              readOnly
              value={registryJson}
              rows={5}
              className="mt-2 w-full rounded-lg border border-[#2E2E2E] bg-[#141414] px-3 py-2 text-xs text-[#F2F2F2]"
            />
          )}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="mt-16 flex flex-col items-center text-center">
          <p className="text-sm text-[#A8A8A8]">No templates match these filters.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setChip('For you');
              setOrientation('All');
              setClips('No limit');
              setDuration('No limit');
            }}
            className="mt-3 rounded-lg px-4 py-2 text-sm font-semibold"
            style={{ background: '#00D9D9', color: '#062A2A' }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 tpl-grid-5">
          {pageItems.map((t) => (
            <article
              key={t.id}
              data-tpl={t.id}
              className={`relative ${hovered?.id === t.id ? 'z-30' : ''}`}
              onMouseEnter={() => setHovered(t)}
              onMouseLeave={() => setHovered(null)}
            >
              <div className="relative block aspect-[9/16] w-full overflow-hidden rounded-xl text-left">
                {ownerThumbs.has(t.id) ? (
                  <img src={ownerThumbs.get(t.id)} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <TemplateThumb def={t} className="absolute inset-0" />
                )}
                {(FEATURED_IDS.has(t.id) || t.featured) && (
                  <span className="absolute left-2 top-2 rounded bg-black/50 px-2 py-0.5 text-xs font-medium text-white">
                    Featured
                  </span>
                )}
                {premiumIds.has(t.id) && (
                  <span className="absolute bottom-8 left-2 rounded bg-[#7C3AED] px-2 py-0.5 text-xs font-medium text-white">
                    Premium
                  </span>
                )}
                {trendingIds.has(t.id) && (
                  <span className="absolute right-2 top-2 rounded bg-black/50 px-2 py-0.5 text-xs font-medium text-white">
                    Trending
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-2 pt-6 text-xs text-white">
                  {(uses[t.id] ?? 0) > 0 ? `✂ ${uses[t.id]}  ` : ''}▦ {clipCountOf(t)}
                </span>
              </div>
              <p className="mt-2 truncate pl-3 text-sm text-[#F2F2F2]">{t.name}</p>
              {(t.source === 'local' || t.source === 'drive') && (
                <p className="truncate pl-3 text-xs text-[#A8A8A8]">
                  {t.source === 'local' ? 'Local only' : 'Owner upload'}
                </p>
              )}
              {hovered?.id === t.id && (
                <div ref={popupRef} className="absolute left-1/2 top-0 z-30 w-[125%]">  <div className="relative aspect-[9/16] w-full overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/20">
                    <TemplateThumb def={t} className="absolute inset-0" />
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-3 pt-8">
                      <span className="block text-base font-semibold text-white">{t.name}</span>
                      <span className="mt-1 flex items-center justify-between text-xs text-white/90">
                        <span>
                          ◷ {formatDuration(t.duration)} &nbsp;▦ {clipCountOf(t)}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleFav(t.id)}
                          aria-label={favs.includes(t.id) ? 'Remove from favorites' : 'Add to favorites'}
                          className="text-lg leading-none"
                        >
                          {favs.includes(t.id) ? '★' : '☆'}
                        </button>
                      </span>
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <TealButton
                      onClick={() => openInEditor(t)}
                      style={compactBtns ? { whiteSpace: 'nowrap', padding: '8px 12px', fontSize: 13 } : undefined}
                    >
                      Use template
                    </TealButton>
                    <span className="relative">
                      <GrayButton
                        onClick={() => openInEditor(t)}
                        style={compactBtns ? { whiteSpace: 'nowrap', padding: '8px 12px', fontSize: 13 } : undefined}
                      >
                        Edit more
                      </GrayButton>
                      <span
                        className="absolute -right-2 -top-2 rounded px-1 text-[10px] font-bold"
                        style={{ background: '#A78BFA', color: '#1E1B4B' }}
                        title="Pro feature — export needs a Pro or Ultra plan. Join Pro to use it in exports."
                      >
                        ◆ Pro
                      </span>
                    </span>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {shown.length > 0 && (
        <div className="mt-6 flex items-center justify-between gap-2 text-sm text-[#A8A8A8]">
          <span>{`Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, shown.length)} of ${shown.length.toLocaleString()} templates`}</span>
          <span className="flex items-center gap-2">
            <button type="button" disabled={safePage <= 1} onClick={() => goToPage(safePage - 1)} className="rounded-lg border border-[#2E2E2E] px-3 py-1.5 disabled:opacity-40">‹ Prev</button>
            <span>{`Page ${safePage} of ${pageCount}`}</span>
            <button type="button" disabled={safePage >= pageCount} onClick={() => goToPage(safePage + 1)} className="rounded-lg border border-[#2E2E2E] px-3 py-1.5 disabled:opacity-40">Next ›</button>
          </span>
        </div>
      )}
    </div>
  );
}
