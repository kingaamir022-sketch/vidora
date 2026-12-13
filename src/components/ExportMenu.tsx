import { useEffect, useRef } from 'react';
import { useProjectStore } from '../store/projectStore';

/**
 * Export menu (v1.0.36, no-invention round). The evidenced desktop
 * flow is Export -> the Export dialog (official CapCut help/resource,
 * audit/capcut-fix/v136/EVIDENCE-WEB.md section 3). The invented
 * review / presentation / social entries and the disabled
 * "Free Schedule" entry were removed: their local-file mechanics had
 * no desktop evidence and the social/scheduling flows need connected
 * accounts and a server. Only the evidenced Export entry remains;
 * it opens the Export dialog. The exact desktop menu contents are
 * NEEDS USER SCREENSHOT (docs/behavior/P18-NO-INVENTION.md).
 */
export default function ExportMenu({
  onClose,
}: {
  onClose: () => void;
  section: 'main' | 'share';
}) {
  const setExportOpen = useProjectStore((s) => s.setExportOpen);
  const setExportTab = useProjectStore((s) => s.setExportTab);
  const menuRef = useRef<HTMLDivElement>(null);
  // Close on outside click and Escape. Clicks on the top-bar
  // Export/Share buttons are left to their toggle (closing here first
  // would make the toggle re-open the menu).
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

  return (
    <div ref={menuRef} role="menu" aria-label="Export menu" className="absolute right-3 top-12 z-50 w-72 rounded-lg border border-[#3D3D3D] bg-[#1E1E1E] py-1 text-sm shadow-xl">
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setExportTab('download');
          setExportOpen(true);
          onClose();
        }}
        className="block w-full px-3 py-2 text-left font-semibold hover:bg-[#242424]"
      >
        Export
      </button>
    </div>
  );
}
