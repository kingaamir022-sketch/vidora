import { useEffect, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { canUsePro, currentUser } from '../lib/auth';
import { proContentUsed } from '../lib/proContent';

/**
 * Export drawer (v1.0.38, evidence: docs/reference/capcut/
 * LIVE-CHECK-2026-12-13.md — live CapCut Web editor, signed in).
 * The Export button opens a right drawer "Export": Share for
 * review, Share as presentation, a Share on social grid (TikTok,
 * TikTok Ads Manager, YouTube, YouTube Shorts, Facebook Page,
 * Instagram Reels, Free Schedule), and Download at the bottom,
 * which opens Export settings (ExportPanel). The live drawer's
 * trailing "..." is omitted: its contents were not observed, so
 * nothing is invented for it.
 *
 * Honest limits, not faked: share/social/scheduling need connected
 * accounts and a server, which this build does not have. Every
 * such entry carries a visible "Coming soon" label and, on click,
 * says so — nothing is posted, shared or scheduled. Download is
 * the real path and opens the Export settings dialog.
 *
 * Desktop note: v20 (videos-2026-12-13) shows Share and Export in
 * the desktop top bar but never clicks either, so the exact
 * desktop drawer/menu contents remain NEEDS USER SCREENSHOT; the
 * Web drawer above fills the gap until then. Both top-bar buttons
 * open this drawer.
 */
const SOCIAL_ENTRIES = [
  'TikTok',
  'TikTok Ads Manager',
  'YouTube',
  'YouTube Shorts',
  'Facebook Page',
  'Instagram Reels',
  'Free Schedule',
] as const;

export default function ExportMenu({
  onClose,
}: {
  onClose: () => void;
  section: 'main' | 'share';
}) {
  const setExportOpen = useProjectStore((s) => s.setExportOpen);
  const setExportTab = useProjectStore((s) => s.setExportTab);
  const project = useProjectStore((s) => s.project);
  const proUsed = project ? proContentUsed(project) : [];
  const proBlocked = proUsed.length > 0 && !canUsePro(currentUser());
  const menuRef = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState('');
  // Close on outside click and Escape. Clicks on the top-bar
  // Export/Share buttons are left to their toggle (closing here first
  // would make the toggle re-open the drawer).
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (menuRef.current?.contains(target)) return;
      if (target.closest('[title="Export"], [title="Share"]')) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);

  const comingSoon = (name: string) =>
    setNote(`${name} needs a connected account and a server — coming soon. Nothing was posted or shared; use Download to export the file.`);

  const shareRow = (label: string) => (
    <button
      key={label}
      type="button"
      role="menuitem"
      onClick={() => comingSoon(label)}
      className="flex w-full items-center gap-2 px-4 py-2.5 text-left hover:bg-[#242424]"
    >
      <span className="min-w-0 flex-1">{label}</span>
      <span className="rounded bg-[#2E2E2E] px-1.5 py-0.5 text-[10px] font-semibold text-[#A8A8A8]">Coming soon</span>
      <span aria-hidden="true" className="text-[#A8A8A8]">›</span>
    </button>
  );

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Export"
      className="fixed bottom-0 right-0 top-0 z-50 flex w-80 max-w-[92vw] flex-col border-l border-[#3D3D3D] bg-[#1E1E1E] text-sm text-[#F2F2F2] shadow-xl"
    >
      <div className="flex shrink-0 items-center justify-between px-4 py-3">
        <h2 className="text-base font-semibold">Export</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close export"
          className="rounded-md border border-[#3D3D3D] px-2.5 py-1 text-sm hover:bg-[#242424]"
        >
          ✕
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-2">
        {shareRow('Share for review')}
        {shareRow('Share as presentation')}

        <p className="px-4 pb-2 pt-4 text-xs font-semibold uppercase tracking-wide text-[#A8A8A8]">Share on social</p>
        <div className="grid grid-cols-2 gap-2 px-4">
          {SOCIAL_ENTRIES.map((label) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => comingSoon(label)}
              className="rounded-lg border border-[#3D3D3D] bg-[#242424] px-3 py-2.5 text-left hover:border-[#00D9D9]"
            >
              <span className="block font-medium">{label}</span>
              <span className="mt-0.5 block text-[10px] font-semibold text-[#A8A8A8]">Coming soon</span>
            </button>
          ))}
        </div>

        {note && (
          <p role="status" className="mx-4 mt-3 rounded-lg bg-[#141414] px-3 py-2 text-xs text-[#A8A8A8]">
            {note}
          </p>
        )}
      </div>

      {proBlocked && (
        <div role="alert" className="mx-3 mb-2 rounded-lg border border-[#7C3AED]/60 bg-[#7C3AED]/15 px-3 py-2 text-xs leading-relaxed">
          <span className="font-semibold text-[#C4B5FD]">◆ This content requires Pro</span>
          <span className="mt-0.5 block text-[#D4D4D8]">
            {proUsed.join(', ')}. Upgrade to Pro or Ultra to export, or remove the Pro content.
          </span>
        </div>
      )}

      <div className="shrink-0 border-t border-[#3D3D3D] p-3">
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setExportTab('download');
            setExportOpen(true);
            onClose();
          }}
          className="flex w-full items-center justify-between rounded-lg bg-[#00D9D9] px-4 py-2.5 font-semibold text-[#062A2A] hover:brightness-110"
        >
          Download
          <span aria-hidden="true">›</span>
        </button>
      </div>
    </div>
  );
}
