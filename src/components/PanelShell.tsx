import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { IconFilter, IconPro, IconSearch } from './icons';

/**
 * CapCut-fix (2026-11-25, D1–D4): every editor tab is TWO columns —
 * a sub-nav (~185px) + a content column (~400px). The left column
 * total is ~580–610px at 1920px wide.
 *
 * - D2: search box at the top of the content with placeholder
 *   "People are searching <term>" + a filter icon at its right.
 * - D3: 2-column card grid; name BELOW the thumbnail; purple ◆ Pro
 *   badge top-left; download icon bottom-right.
 * - D4: a section heading above the grid ("Trending", "Featured",
 *   "For you").
 * - v1.0.7 (BUG-CF-039, auto-fit): the sub-nav is fluid —
 *   clamp(120px,10vw,185px) — exactly 185px at 1920, 128px at 1280
 *   CSS px and 120px at 1024, so the content column keeps room
 *   (at 1024 the content was 143px; now 208px). The content column
 *   is a CSS container (class "panel-content", see index.css): when
 *   it gets narrow, its two-column card grids collapse to one
 *   column so tiles stay big and usable instead of ~55px slivers.
 */

/** Purple Pro diamond, CapCut's Pro mark. Display-only: Vexora has
 *  export of Pro content needs a Pro/Ultra plan — clicking a Pro
 *  item shows the Join Pro note instead. */
export function ProDiamond({ title }: { title?: string }) {
  return (
    <span
      aria-label="Pro"
      title={title ?? 'Pro feature — export needs a Pro or Ultra plan. Join Pro to use it in exports.'}
      className="shrink-0 text-[13px] leading-none text-[#A78BFA]"
    >
      ◆
    </span>
  );
}

export const PRO_NOTE = 'Pro feature — export needs a Pro or Ultra plan. Join Pro to use it in exports.';

export function SubNavItem({
  active,
  children,
  onClick,
  pro,
  suffix,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
  /** v1.0.14 (BUG-CF-096): purple ◆ Pro badge on Pro nav items. */
  pro?: boolean;
  suffix?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? true : undefined}
      className={`flex w-full items-center justify-between gap-1 rounded-md px-2.5 py-1.5 text-left text-xs ${
        // v1.0.14 (BUG-CF-095): the selected item is teal text —
        // CapCut shows no dark-grey pill behind it.
        active ? 'text-[#00D9D9]' : 'text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]'
      }`}
    >
      <span className="min-w-0 whitespace-normal break-words leading-snug">{children}</span>
      {pro ? <ProDiamond /> : suffix}
    </button>
  );
}

export function SubNavGroup({
  active,
  children,
  collapsible = true,
  defaultOpen,
  title,
}: {
  /** v1.0.14 (BUG-CF-094): the group holding the selected item starts
   *  expanded (and re-opens if its item becomes active later). */
  active?: boolean;
  children: ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  title: string;
}) {
  // v1.0.14 (BUG-CF-094): every group header is teal text with a "^"
  // chevron and collapses — CapCut's sub-nav headers are teal and
  // collapsible ("Filters ^", "Body effects ^"), never static grey.
  const [open, setOpen] = useState(active ?? defaultOpen ?? true);
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);
  if (!collapsible) {
    return (
      <div className="mt-1">
        <p className="px-2.5 pb-0.5 pt-2 text-[11px] font-semibold text-[#00D9D9]">{title}</p>
        {children}
      </div>
    );
  }
  return (
    <div className="mt-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[11px] font-semibold text-[#00D9D9] hover:text-[#00E5E5]"
      >
        <span>{title}</span>
        <span aria-hidden="true" className={open ? '' : 'inline-block rotate-180'}>
          ^
        </span>
      </button>
      {open && children}
    </div>
  );
}

/** Content-area loading state (v1.0.14, BUG-CF-097): CapCut shows a
 *  "Loading..." spinner when a tab is opened or a category is switched
 *  (Templates v11, Transitions v15, Filters v15). Local data loads
 *  instantly, so panels show this briefly on a category switch. */
export function PanelLoading({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#A8A8A8]" role="status" aria-label={label}>
      <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-[#2E2E2E] border-t-[#00D9D9]" />
      <span>{label}</span>
    </div>
  );
}

export type PanelFilter = 'all' | 'free' | 'pro' | 'favorites';
export const PANEL_FILTER_OPTIONS: { id: PanelFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'free', label: 'Free' },
  { id: 'pro', label: 'Pro' },
  { id: 'favorites', label: 'Favorites' },
];

/** Shared tile-filter predicate for panels that wire the funnel
 * themselves: `pro` = the tile carries the ◆ Pro mark, `favorite` =
 * the tile is in the panel's favorites list. */
export function panelFilterMatches(filter: PanelFilter, tile: { favorite?: boolean; pro?: boolean }): boolean {
  if (filter === 'all') return true;
  if (filter === 'pro') return Boolean(tile.pro);
  if (filter === 'free') return !tile.pro;
  return Boolean(tile.favorite);
}

export function PanelSearch({
  filter,
  onChange,
  onFilterChange,
  placeholder,
  showFilter = true,
  value,
}: {
  /** v1.0.35: the funnel is a real filter menu (All / Free / Pro /
   * Favorites). Panels that pass filter+onFilterChange filter their
   * tiles in state; panels that don't (Stickers, Captions, Media…)
   * get the DOM fallback below, which hides non-matching tiles in
   * this panel's content column — the funnel is never dead. */
  filter?: PanelFilter;
  onChange: (v: string) => void;
  onFilterChange?: (f: PanelFilter) => void;
  placeholder: string;
  /** v1.0.12 (BUG-CF-055): CapCut shows NO filter funnel beside the
   *  search on Transitions/Effects — only on Stickers/Captions/
   *  Filters. Hiding it also widens the input so the placeholder
   *  ("People are searching transitions") stops truncating at 150%. */
  showFilter?: boolean;
  value: string;
}) {
  const [open, setOpen] = useState(false);
  const [internalFilter, setInternalFilter] = useState<PanelFilter>('all');
  const rootRef = useRef<HTMLDivElement>(null);
  const activeFilter = filter ?? internalFilter;

  const choose = (f: PanelFilter) => {
    setOpen(false);
    if (onFilterChange) onFilterChange(f);
    else setInternalFilter(f);
  };

  // Close on Escape / outside click.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  // DOM fallback for panels without state wiring: hide tile cards in
  // the surrounding panel content that don't match. A tile is Pro when
  // it shows the ◆/Pro badge; favorite when its star is pressed.
  useEffect(() => {
    if (onFilterChange || !showFilter) return;
    const root = rootRef.current;
    const content = root?.closest('.panel-content') as HTMLElement | null;
    if (!content) return;
    const apply = () => {
      const tiles = content.querySelectorAll<HTMLElement>('[class*="grid"] > div, [class*="grid"] > button, [class*="grid"] > li');
      tiles.forEach((tile) => {
        if (root && tile.contains(root)) return;
        const text = tile.textContent ?? '';
        const isPro = text.includes('◆') || /\bPro\b/.test(text);
        const favBtn = tile.querySelector('[aria-pressed="true"][aria-label*="avorite" i]');
        const show = panelFilterMatches(internalFilter, { favorite: Boolean(favBtn), pro: isPro });
        tile.style.display = show ? '' : 'none';
        tile.dataset.panelFilterHidden = show ? '' : '1';
      });
    };
    apply();
    const mo = new MutationObserver(apply);
    mo.observe(content, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      content.querySelectorAll<HTMLElement>('[data-panel-filter-hidden="1"]').forEach((t) => { t.style.display = ''; });
    };
  }, [internalFilter, onFilterChange, showFilter]);

  return (
    <div ref={rootRef} className="relative flex items-center gap-1">
      <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1.5">
        <span className="shrink-0 text-[#A8A8A8]">
          <IconSearch size={14} />
        </span>
        <span className="sr-only">Search</span>
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label="Search"
          className="min-w-0 flex-1 bg-transparent text-xs text-[#F2F2F2] outline-none placeholder:text-[#6E6E6E]"
        />
      </label>
      {showFilter && (
        <button
          type="button"
          aria-label="Filter"
          aria-haspopup="menu"
          aria-expanded={open}
          title={activeFilter === 'all' ? 'Filter' : `Filter: ${PANEL_FILTER_OPTIONS.find((o) => o.id === activeFilter)?.label}`}
          onClick={() => setOpen((v) => !v)}
          className={`relative shrink-0 rounded-md border p-1.5 hover:text-[#F2F2F2] ${activeFilter !== 'all' ? 'border-[#00D9D9] bg-[#00D9D9]/10 text-[#00D9D9]' : 'border-[#2E2E2E] bg-[#242424] text-[#A8A8A8]'}`}
        >
          <IconFilter size={14} />
          {activeFilter !== 'all' && <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-[#00D9D9]" />}
        </button>
      )}
      {showFilter && open && (
        <div role="menu" aria-label="Filter tiles" className="absolute right-0 top-full z-40 mt-1 w-36 rounded-lg border border-[#3D3D3D] bg-[#1E1E1E] py-1 text-xs shadow-xl">
          {PANEL_FILTER_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="menuitemradio"
              aria-checked={activeFilter === o.id}
              onClick={() => choose(o.id)}
              className={`flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[#242424] ${activeFilter === o.id ? 'text-[#00D9D9]' : 'text-[#F2F2F2]'}`}
            >
              {o.label}
              {activeFilter === o.id && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function SectionHeading({ action, children }: { action?: ReactNode; children: ReactNode }) {
  return (
    <div className="mt-4 flex items-center justify-between">
      <h3 className="text-xs font-semibold text-[#F2F2F2]">{children}</h3>
      {action}
    </div>
  );
}

/** 2-col card grid (D3). Tiles scale with the viewport — see the
 *  TILE_MAX note on PanelCard: CapCut is a native app, so its 130px
 *  tiles shrink with the display scale; a fixed 130px CSS tile is
 *  50% too wide at the user's 150% zoom (v1.0.12, BUG-CF-057). */
export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">{children}</div>;
}

/** One card in the 2-col grid: thumbnail on top, name below, ◆ Pro
 * badge top-left and a download icon bottom-right (D3). */
export function PanelCard({
  badge,
  children,
  name,
  onClick,
  pro,
  selected,
  title,
}: {
  badge?: ReactNode;
  children: ReactNode;
  name?: string;
  onClick?: () => void;
  pro?: boolean;
  selected?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? name}
      aria-pressed={selected}
      className={`group relative overflow-hidden rounded-lg border text-left transition hover:-translate-y-0.5 hover:shadow-lg ${
        selected ? 'border-[#00D9D9]' : 'border-[#2E2E2E] hover:border-[#3D3D3D]'
      } bg-[#242424]`}
    >
      <span className="relative block">
        {children}
        {pro && (
          <span className="absolute left-1 top-1 flex items-center gap-0.5 rounded bg-[#7C3AED] px-1 py-0.5 text-[10px] leading-none text-white" title="Pro feature — export needs a Pro or Ultra plan. Join Pro to use it in exports.">
            <IconPro size={10} /> Pro
          </span>
        )}
        {badge}
      </span>
      {name && <span className="block truncate px-2 py-1 text-[11px] text-[#F2F2F2]">{name}</span>}
    </button>
  );
}

export default function PanelShell({
  children,
  footer,
  subNav,
}: {
  children: ReactNode;
  /** v1.0.12 (BUG-CF-074): a fixed bottom bar (CapCut #30: the AI avatar
   *  "Next" button sits fixed at the panel's bottom-right, not in the
   *  scroll flow). Rendered only when provided. */
  footer?: ReactNode;
  subNav?: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 w-full min-w-0 shrink-0 bg-[#1E1E1E]">
      {subNav && (
        <nav aria-label="Panel sections" className="w-[clamp(120px,10vw,185px)] shrink-0 overflow-y-auto border-r border-[#2E2E2E] px-1.5 py-2">
          {subNav}
        </nav>
      )}
      <div className="flex h-full min-w-0 w-full flex-1 max-w-[400px] flex-col">
        <div className="panel-content min-h-0 flex-1 overflow-y-auto p-3 text-[#F2F2F2]">{children}</div>
        {footer && <div className="shrink-0 border-t border-[#2E2E2E] bg-[#1E1E1E] px-3 py-3">{footer}</div>}
      </div>
    </div>
  );
}
