import { useEffect, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import UpdatesPanel from './UpdatesPanel';
import { IconChevronDown, IconExport, IconLayout, IconPro, IconShare } from './icons';

/**
 * Top bar (CapCut-fix 2026-11-25, B1–B6; v1.0.2 D7). 48px, near-black #0A0A0A.
 * Order (verified vs CapCut #19): [Vexora logo+wordmark] [Menu ⌄] …
 * [project name CENTERED, editable] … [layout icons] [Pro ◆] [Share]
 * [Export teal]. No cloud autosave icon (D7), no "…" more menu (D7 —
 * its unique "Feature usage" item moved into the Menu dropdown; the
 * other "…" items already exist elsewhere: Help/Settings in Menu,
 * sidebar/timeline toggles in the layout icons). No save-state text,
 * no undo/redo (they live in the timeline toolbar), no aspect-ratio
 * select (ratio lives in the preview "Ratio" button + Details +
 * Modify). Shortcuts open from Menu → Shortcuts (the keyboard icon
 * at the bottom of the left column is REMOVED, D9). No account chip
 * or read-only banner (auth removed, Y3). Window controls: N/A
 * (browser chrome).
 */
export default function TopBar({
  onExport,
  onNewProject,
  onShare,
  onShowFeatureUsage,
  onShowHelp,
  onShowSettings,
  onShowShortcuts,
  onToggleSidebar,
  onToggleTimeline,
  sidebarVisible,
  timelineVisible,
  updateAvailable,
}: {
  onExport: () => void;
  onNewProject: () => void;
  onShare: () => void;
  onShowFeatureUsage: () => void;
  onShowHelp: () => void;
  onShowSettings: () => void;
  onShowShortcuts: () => void;
  onToggleSidebar: () => void;
  onToggleTimeline: () => void;
  sidebarVisible: boolean;
  timelineVisible: boolean;
  /** v1.0.13 (BUG-CF-076): version string when the startup check found an update — shows the pill. */
  updateAvailable?: string | null;
}) {
  const project = useProjectStore((s) => s.project);
  const openDashboard = useProjectStore((s) => s.openDashboard);
  const renameProject = useProjectStore((s) => s.renameProject);
  const showTaskBar = useProjectStore((s) => s.showTaskBar);
  const setShowTaskBar = useProjectStore((s) => s.setShowTaskBar);
  // BUG-CF-138: CapCut shows "Auto saved: HH:MM:SS" next to Menu.
  const lastSavedAt = useProjectStore((s) => s.lastSavedAt);
  const lastSavedLabel = lastSavedAt ? new Date(lastSavedAt).toLocaleTimeString('en-GB', { hour12: false }) : null;
  const [menuOpen, setMenuOpen] = useState(false);
  const [proOpen, setProOpen] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  // v1.0.35: Menu closes on outside click and Escape (it used to stay
  // open and swallow the next Menu click). Escape is capture-phase so
  // App's global Escape (clear selection) does not also fire.
  useEffect(() => {
    if (!menuOpen && !proOpen && !updatesOpen) return undefined;
    const onDown = (e: MouseEvent) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (updatesOpen) setUpdatesOpen(false);
      else if (proOpen) setProOpen(false);
      else setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [menuOpen, proOpen, updatesOpen]);
  const [nameDraft, setNameDraft] = useState('');

  if (!showTaskBar) {
    return (
      <div className="flex h-8 shrink-0 items-center justify-center border-b border-[#2E2E2E] bg-[#0A0A0A]">
        <button type="button" onClick={() => setShowTaskBar(true)} className="rounded-md border border-[#3D3D3D] px-3 py-1 text-xs text-[#F2F2F2] hover:bg-[#242424]">
          Show task bar
        </button>
      </div>
    );
  }

  const commitName = () => {
    setEditingName(false);
    if (project && nameDraft.trim() && nameDraft.trim() !== project.name) renameProject(project.id, nameDraft.trim());
  };

  return (
    <header className="relative flex h-12 shrink-0 items-center gap-2 border-b border-[#2E2E2E] bg-[#0A0A0A] px-3 text-[#F2F2F2]">
      <button type="button" onClick={openDashboard} className="flex shrink-0 items-center gap-2 rounded-md px-1 py-1 hover:bg-[#242424]" aria-label="Back to dashboard" title="Back to dashboard">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Vexora logo" className="h-7 w-7" />
        <span className="bg-gradient-to-r from-violet-600 to-cyan-500 bg-clip-text text-lg font-bold text-transparent">Vexora</span>
      </button>

      <div className="relative shrink-0" ref={menuRef}>
        <button
          type="button"
          onClick={() => { setMenuOpen((v) => !v); }}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm hover:bg-[#242424]"
        >
          Menu <IconChevronDown size={14} />
        </button>
        {menuOpen && (
          <div role="menu" className="absolute left-0 z-50 mt-1 w-52 rounded-lg border border-[#3D3D3D] bg-[#1E1E1E] py-1 text-sm shadow-lg">
            {[
              { label: 'New project', run: () => { setMenuOpen(false); onNewProject(); } },
              { label: 'Open dashboard', run: () => { setMenuOpen(false); openDashboard(); } },
              { label: 'Shortcuts', run: () => { setMenuOpen(false); onShowShortcuts(); } },
              { label: 'Settings', run: () => { setMenuOpen(false); onShowSettings(); } },
              { label: 'Help', run: () => { setMenuOpen(false); onShowHelp(); } },
              { label: 'Check for updates', run: () => { setMenuOpen(false); setUpdatesOpen(true); } },
              { label: 'Feature usage', run: () => { setMenuOpen(false); onShowFeatureUsage(); } },
              // v1.0.33 (FULL-WALKTHROUGH § top bar): CapCut's "…" menu
              // carries "Task bar" and "Sidebar" submenus — show/hide
              // toggles, here as check-marked items in the Menu.
              { label: `${showTaskBar ? '✓ ' : ''}Task bar`, run: () => { setMenuOpen(false); setShowTaskBar(!showTaskBar); } },
              { label: `${sidebarVisible ? '✓ ' : ''}Sidebar`, run: () => { setMenuOpen(false); onToggleSidebar(); } },
              { label: `${timelineVisible ? '✓ ' : ''}Timeline`, run: () => { setMenuOpen(false); onToggleTimeline(); } },
            ].map((item) => (
              <button key={item.label} type="button" role="menuitem" onClick={item.run} className="block w-full px-3 py-2 text-left hover:bg-[#242424]">
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* BUG-CF-138: "Auto saved: HH:MM:SS" next to Menu, from the
          store's lastSavedAt (set on every autosave). Hidden until the
          first save — no time is ever faked. */}
      {lastSavedLabel && (
        <span className="flex shrink-0 items-center gap-1.5 text-xs whitespace-nowrap text-[#8A8A8A]" title={`Last autosaved at ${lastSavedLabel}`}>
          {/* v1.0.37 (v20 frame 013): teal check-circle before the text. */}
          <span aria-hidden="true" className="flex h-4 w-4 items-center justify-center rounded-full bg-[#00D9D9] text-[10px] font-bold text-[#062A2A]">✓</span>
          Auto saved: {lastSavedLabel}
        </span>
      )}

      {/* Centered, editable project name (B1). */}
      <div className="flex min-w-0 flex-1 justify-center">
        {editingName ? (
          <input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => { if (e.key === 'Enter') commitName(); if (e.key === 'Escape') setEditingName(false); }}
            aria-label="Project name"
            className="w-64 rounded-md border border-[#00D9D9] bg-[#242424] px-2 py-1 text-center text-sm outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => { setNameDraft(project?.name ?? 'Untitled Project'); setEditingName(true); }}
            title="Click to rename"
            className="max-w-72 truncate rounded-md px-2 py-1 text-sm text-[#F2F2F2] hover:bg-[#242424]"
          >
            {project?.name ?? 'Untitled Project'}
          </button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {/* v1.0.13 (BUG-CF-076): only when the startup check found an update — click opens Help Center → Updates. */}
        {updateAvailable && (
          <button
            type="button"
            onClick={onShowHelp}
            data-testid="update-available-pill"
            title={`Update v${updateAvailable} is ready — click to install`}
            className="mr-1 rounded-full bg-[#00D9D9] px-2.5 py-1 text-xs font-semibold text-[#062A2A]"
          >
            Update available
          </button>
        )}
        <button type="button" onClick={onToggleSidebar} aria-pressed={sidebarVisible} title={sidebarVisible ? 'Hide sidebar' : 'Show sidebar'} className="rounded-md p-2 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]">
          <IconLayout size={18} />
        </button>
        <button type="button" onClick={onToggleTimeline} aria-pressed={timelineVisible} title={timelineVisible ? 'Hide timeline' : 'Show timeline'} className="rounded-md p-2 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]">
          <IconChevronDown size={18} />
        </button>
      </div>

      {/* v1.0.37 (v20 frames 001-049): the pill reads "◆ Unlock for -"
          (purple diamond, grey pill) before Share / Export — the old
          "Pro" label is superseded by the Dec 13 desktop evidence.
          What the pill opens was NOT shown (never clicked in v20), so
          it keeps opening the existing honest Pro note. */}
      <button
        type="button"
        onClick={() => setProOpen(true)}
        className="flex shrink-0 items-center gap-1.5 rounded-md border border-[#4F4F4F] bg-[#4F4F4F] px-2.5 py-1.5 text-sm font-semibold text-white hover:bg-[#5A5A5A]"
        title="Unlock for -"
      >
        <span className="text-[#A78BFA]">
          <IconPro size={15} />
        </span>
        Unlock for -
      </button>
      <button type="button" onClick={onShare} className="flex shrink-0 items-center gap-1.5 rounded-md border border-[#3D3D3D] px-3 py-1.5 text-sm hover:bg-[#242424]" title="Share">
        <IconShare size={15} />
        Share
      </button>
      <button
        type="button"
        onClick={onExport}
        className="flex shrink-0 items-center gap-2 rounded-md bg-[#00D9D9] px-4 py-1.5 text-sm font-semibold text-[#062A2A] hover:bg-[#00C5C5]"
        title="Export"
      >
        <IconExport size={16} />
        Export
      </button>

      {updatesOpen && (
        <div role="dialog" aria-modal="true" aria-label="Updates" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setUpdatesOpen(false)}>
          <div className="w-96 max-w-[calc(100vw-32px)] rounded-lg border border-[#3D3D3D] bg-[#1E1E1E] p-4 text-sm shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Updates</h2>
              <button type="button" onClick={() => setUpdatesOpen(false)} aria-label="Close updates" className="rounded-md border border-[#3D3D3D] px-2 py-0.5 text-[#A8A8A8] hover:text-[#F2F2F2]">×</button>
            </div>
            <div className="mt-3">
              <UpdatesPanel onClose={() => setUpdatesOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {proOpen && (
        <div role="dialog" aria-modal="true" aria-label="Pro" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setProOpen(false)}>
          <div className="w-80 rounded-lg border border-[#3D3D3D] bg-[#1E1E1E] p-4 text-sm shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <span className="text-[#7C3AED]"><IconPro size={18} /></span> Pro
            </h2>
            <p className="mt-2 leading-relaxed text-[#A8A8A8]">
              Join Pro to export projects that use Pro features.
            </p>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => setProOpen(false)} className="rounded-md bg-[#00D9D9] px-4 py-1.5 font-semibold text-[#062A2A]">
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
