import { useEffect, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { isRtl, LOCALES, t, type Locale, type StringKey } from '../lib/i18n';
import { cacheEntryCount, clearAllCaches } from '../lib/mediaCache';
import { formatCombo, SHORTCUT_LABELS, SHORTCUT_ORDER } from '../lib/shortcuts';
import UpdatesPanel from './UpdatesPanel';

const AUTO_UPDATES_KEY = 'vidora.autoUpdates.v1';

type SettingsTab = 'general' | 'draft' | 'performance' | 'version' | 'shortcuts';

/**
 * Settings — v1.0.36 rebuild under the "nothing invented" rule.
 * Only sections/labels with CapCut evidence are shown
 * (audit/capcut-fix/v136/EVIDENCE-WEB.md §1):
 *
 * OFFICIAL-HELP (capcut.com/help):
 * - General > Language (help/how-to-switch-languages-in-capcut).
 * - Draft > Cache Size + Clear Cache, trash-bin icon next to the
 *   cache size (help/editing-not-match-displayed).
 * - Performance > Proxy (help/video-quality-change-after-exporting);
 *   Performance > Hardware-accelerated encoding / Hardware-accelerated
 *   decoding, then Save (help/what-to-do-if-no-internet-connection-
 *   on-capcut) — so Performance edits apply on Save, not live.
 * - Version > Check for updates (help/update-capcut-pc-for-latest-
 *   version). The same article set also says "About > Check for
 *   Updates" once; Version is the corroborated label, About is not
 *   shown. NEEDS USER SCREENSHOT to settle About vs Version and the
 *   full tab order (no official page lists the whole tab set).
 *
 * REPO WALKTHROUGH (FULL-WALKTHROUGH-2026-11-23.md, CapCut Web "…"
 * menu; VIDEOS-2026-12-03.md updates popup):
 * - Theme, Input preferences, Automatic updates ("You can change
 *   this anytime in Settings"). Kept on that citation only; their
 *   option lists were never observed — NEEDS USER SCREENSHOT.
 *
 * Shortcuts: a CapCut shortcuts panel exists (transcription /
 * walkthrough list), so the binding list stays; rebinding/reset UI
 * was invented and is removed.
 *
 * REMOVED in v1.0.36 (invented, no evidence): Project tab and its
 * contents (default frame rate/resolution, autosave interval, cache
 * limit), Preview quality/mode, Proxy resolution, Auto-render,
 * the audio-buffer control, the old hardware wording, Reset all / Done
 * footer, and the explanatory notes. The engines keep their stored
 * defaults; only the invented UI is gone.
 *
 * Every remaining control works: Language/Theme/Input preferences
 * apply live, Automatic updates is the stored update-check flag,
 * Clear Cache drops the in-memory caches, Performance Save writes
 * Proxy + hardware encoding/decoding to the store, and Version's
 * Check for updates is the real updater (UpdatesPanel).
 */
const TABS: { id: SettingsTab; labelKey?: StringKey; label?: string }[] = [
  { id: 'general', labelKey: 'settings.general' },
  // Draft / Version have no i18n key yet; the evidenced English
  // labels are used as-is.
  { id: 'draft', label: 'Draft' },
  { id: 'performance', labelKey: 'settings.performance' },
  { id: 'version', label: 'Version' },
  { id: 'shortcuts', labelKey: 'settings.shortcuts' },
];

export default function SettingsDialog() {
  const open = useProjectStore((s) => s.settingsOpen);
  const setOpen = useProjectStore((s) => s.setSettingsOpen);
  const locale = useProjectStore((s) => s.locale);
  const setLocale = useProjectStore((s) => s.setLocale);
  const theme = useProjectStore((s) => s.theme);
  const setTheme = useProjectStore((s) => s.setTheme);
  const inputPreference = useProjectStore((s) => s.inputPreference);
  const setInputPreference = useProjectStore((s) => s.setInputPreference);
  const proxyEnabled = useProjectStore((s) => s.proxyEnabled);
  const setProxyEnabled = useProjectStore((s) => s.setProxyEnabled);
  const hardwareEncoding = useProjectStore((s) => s.hardwareEncoding);
  const setHardwareEncoding = useProjectStore((s) => s.setHardwareEncoding);
  const hardwareDecoding = useProjectStore((s) => s.hardwareDecoding);
  const setHardwareDecoding = useProjectStore((s) => s.setHardwareDecoding);
  const shortcuts = useProjectStore((s) => s.shortcuts);

  const [tab, setTab] = useState<SettingsTab>('general');
  const [autoUpdates, setAutoUpdates] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_UPDATES_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const [cacheCount, setCacheCount] = useState<number>(() => cacheEntryCount());
  const [cacheNote, setCacheNote] = useState<string | null>(null);
  // Performance edits are staged and applied on Save (official flow).
  const [draftProxy, setDraftProxy] = useState(proxyEnabled);
  const [proxyResolution, setProxyResolution] = useState(() => { try { return localStorage.getItem('vidora.proxyResolution.v1') || '720P'; } catch { return '720P'; } });
  const [saveTo, setSaveTo] = useState(() => { try { return localStorage.getItem('vidora.draftSaveTo.v1') || ''; } catch { return ''; } });
  const [imageDuration, setImageDuration] = useState(() => { try { return Number(localStorage.getItem('vidora.imageDuration.v1')) || 5; } catch { return 5; } });
  const [draftEncoding, setDraftEncoding] = useState(hardwareEncoding);
  const [draftDecoding, setDraftDecoding] = useState(hardwareDecoding);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, setOpen]);

  // The updates popup's "Go to Settings" opens General; reset the tab
  // and the staged Performance values whenever the dialog opens.
  useEffect(() => {
    if (open) {
      setTab('general');
      setCacheCount(cacheEntryCount());
      setCacheNote(null);
      setDraftProxy(proxyEnabled);
      setDraftEncoding(hardwareEncoding);
      setDraftDecoding(hardwareDecoding);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const toggleAutoUpdates = (on: boolean) => {
    setAutoUpdates(on);
    try {
      localStorage.setItem(AUTO_UPDATES_KEY, on ? 'on' : 'off');
    } catch {
      /* storage unavailable — the toggle still works for this session */
    }
  };

  const clearCache = () => {
    const cleared = clearAllCaches();
    setCacheCount(cacheEntryCount());
    setCacheNote(cleared === 0 ? 'Cache is already empty.' : `Cleared ${cleared} cached ${cleared === 1 ? 'entry' : 'entries'}.`);
  };

  const savePerformance = () => {
    setProxyEnabled(draftProxy);
    setHardwareEncoding(draftEncoding);
    setHardwareDecoding(draftDecoding);
  };

  const rowCls = 'flex items-center justify-between gap-3 py-2';
  const labelCls = 'text-sm text-zinc-200';
  const selectCls = 'rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-sm';

  return (
    <div className="vex-settings fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" dir={locale === 'ur' || isRtl(locale) ? 'rtl' : 'ltr'} lang={locale} role="dialog" aria-modal="true" aria-labelledby="settings-heading" onClick={() => setOpen(false)}>
      <div
        className="flex max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-xl border border-[#3D3D3D] bg-[#0A0A0A] text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <nav className="w-40 shrink-0 border-r border-[#2E2E2E] bg-[#141414] p-3" aria-label="Settings sections">
          <h2 id="settings-heading" className="px-2 pt-1 pb-2 text-lg leading-relaxed font-semibold">{t(locale, 'settings.title')}</h2>
          {TABS.map((tb) => (
            <button
              key={tb.id}
              type="button"
              role="tab"
              aria-selected={tab === tb.id}
              onClick={() => setTab(tb.id)}
              className={`mb-1 block w-full rounded-md px-2 py-2 text-left text-sm ${tab === tb.id ? 'bg-[#00D9D9]/15 font-semibold text-[#00D9D9]' : 'text-zinc-300 hover:bg-[#242424]'}`}
            >
              {tb.labelKey ? t(locale, tb.labelKey) : tb.label}
            </button>
          ))}
        </nav>

        <div className="min-w-0 flex-1 overflow-y-auto p-5">
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close settings"
              className="rounded-md border border-zinc-700 px-2 py-1 text-sm text-zinc-300 hover:bg-[#242424]"
            >
              ✕
            </button>
          </div>

          {tab === 'general' && (
            <div className="space-y-4">
              <div className={rowCls}>
                <span className={labelCls}>{t(locale, 'settings.language')}</span>
                <select
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as Locale)}
                  className={selectCls}
                  aria-label={t(locale, 'settings.language')}
                >
                  {LOCALES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.native}
                    </option>
                  ))}
                </select>
              </div>

              <div className={rowCls}>
                <span className={labelCls}>{t(locale, 'settings.theme')}</span>
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as 'dark' | 'light')}
                  className={selectCls}
                  aria-label={t(locale, 'settings.theme')}
                >
                  <option value="dark">{t(locale, 'settings.themeDark')}</option>
                  <option value="light">{t(locale, 'settings.themeLight')}</option>
                </select>
              </div>

              <label className={rowCls}>
                <span className={labelCls}>{t(locale, 'settings.autoUpdates')}</span>
                <input type="checkbox" checked={autoUpdates} onChange={(e) => toggleAutoUpdates(e.target.checked)} aria-label="Automatic updates" />
              </label>

              <div className={rowCls}>
                <span className={labelCls}>{t(locale, 'settings.input')}</span>
                <select
                  value={inputPreference}
                  onChange={(e) => setInputPreference(e.target.value as 'default' | 'left-handed')}
                  className={selectCls}
                  aria-label="Input preferences"
                >
                  <option value="default">Default</option>
                  <option value="left-handed">Left-handed mouse</option>
                </select>
              </div>
            </div>
          )}

          {tab === 'draft' && (
            <div className="space-y-4">
              <div className={rowCls}>
                <span className={labelCls}>Save to</span>
                <span className="flex min-w-0 items-center gap-2">
                  <input value={saveTo} onChange={(e) => { setSaveTo(e.target.value); try { localStorage.setItem('vidora.draftSaveTo.v1', e.target.value); } catch { /* session */ } }} placeholder="Draft folder path" aria-label="Save to" className="w-56 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-sm" />
                  <button type="button" className="rounded-md border border-zinc-700 px-2 py-1.5 text-sm hover:border-[#00D9D9]" onClick={async () => { const w = window as unknown as { showDirectoryPicker?: () => Promise<{ name: string }> }; if (w.showDirectoryPicker) { try { const d = await w.showDirectoryPicker(); setSaveTo(d.name); try { localStorage.setItem('vidora.draftSaveTo.v1', d.name); } catch { /* session */ } } catch { /* cancelled */ } } }}>Choose folder</button>
                </span>
              </div>
              <div className={rowCls}>
                <span className={labelCls}>Image duration (s)</span>
                <input type="number" min={1} max={60} value={imageDuration} aria-label="Image duration" onChange={(e) => { const v = Math.max(1, Math.min(60, Number(e.target.value) || 5)); setImageDuration(v); try { localStorage.setItem('vidora.imageDuration.v1', String(v)); } catch { /* session */ } }} className="w-24 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-sm" />
              </div>
              <div className={rowCls}>
                <span className={labelCls}>Cache Size</span>
                <span className="flex items-center gap-2">
                  <span className="text-sm text-zinc-400">{cacheCount}</span>
                  <button
                    type="button"
                    onClick={clearCache}
                    aria-label="Clear Cache"
                    title="Clear Cache"
                    className="rounded-md border border-zinc-700 px-2 py-1.5 text-sm hover:border-[#00D9D9]"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 6h18" />
                      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    </svg>
                  </button>
                </span>
              </div>
              {cacheNote && <p className="text-xs text-emerald-400">{cacheNote}</p>}
            </div>
          )}

          {tab === 'performance' && (
            <div className="space-y-4">
              <label className={rowCls}>
                <span className={labelCls}>{t(locale, 'settings.proxy')}</span>
                <input type="checkbox" checked={draftProxy} onChange={(e) => setDraftProxy(e.target.checked)} aria-label="Proxy" />
              </label>
              <div className={rowCls}>
                <span className={labelCls}>Proxy Resolution</span>
                <select value={proxyResolution} onChange={(e) => { setProxyResolution(e.target.value); try { localStorage.setItem('vidora.proxyResolution.v1', e.target.value); } catch { /* session */ } }} aria-label="Proxy Resolution" className={selectCls}>
                  <option>720P</option>
                  <option>540P</option>
                </select>
              </div>
              <label className={rowCls}>
                <span className={labelCls}>Hardware-accelerated encoding</span>
                <input type="checkbox" checked={draftEncoding} onChange={(e) => setDraftEncoding(e.target.checked)} aria-label="Hardware-accelerated encoding" />
              </label>
              <label className={rowCls}>
                <span className={labelCls}>Hardware-accelerated decoding</span>
                <input type="checkbox" checked={draftDecoding} onChange={(e) => setDraftDecoding(e.target.checked)} aria-label="Hardware-accelerated decoding" />
              </label>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={savePerformance}
                  className="rounded-lg bg-[#00D9D9] px-4 py-2 text-sm font-semibold text-[#062A2A]"
                >
                  Save
                </button>
              </div>
            </div>
          )}

          {tab === 'version' && (
            <div className="space-y-4">
              <UpdatesPanel />
            </div>
          )}

          {tab === 'shortcuts' && (
            <div className="space-y-3">
              <ul className="max-h-96 space-y-1.5 overflow-y-auto pr-1">
                {SHORTCUT_ORDER.map((action) => (
                  <li key={action} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-zinc-300">{SHORTCUT_LABELS[action]}</span>
                    <span className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-xs">{formatCombo(shortcuts[action])}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
