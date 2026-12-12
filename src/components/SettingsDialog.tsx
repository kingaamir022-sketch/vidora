import { useEffect, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { isRtl, LOCALES, t, type Locale, type StringKey } from '../lib/i18n';
import { cacheEntryCount, clearAllCaches } from '../lib/mediaCache';
import { formatCombo, SHORTCUT_LABELS, SHORTCUT_ORDER } from '../lib/shortcuts';

const AUTO_UPDATES_KEY = 'vidora.autoUpdates.v1';

type SettingsTab = 'general' | 'performance' | 'project' | 'shortcuts';

const TABS: { id: SettingsTab; labelKey: StringKey }[] = [
  { id: 'general', labelKey: 'settings.general' },
  { id: 'performance', labelKey: 'settings.performance' },
  { id: 'project', labelKey: 'settings.project' },
  { id: 'shortcuts', labelKey: 'settings.shortcuts' },
];

const AUTOSAVE_OPTIONS: { label: string; seconds: number }[] = [
  { label: 'Every 3 seconds', seconds: 3 },
  { label: 'Every 30 seconds', seconds: 30 },
  { label: 'Every 1 minute', seconds: 60 },
  { label: 'Every 2 minutes', seconds: 120 },
  { label: 'Every 5 minutes', seconds: 300 },
  { label: 'Every 10 minutes', seconds: 600 },
];

/**
 * Settings (Preferences) — rebuilt v1.0.33 to match CapCut Desktop's
 * settings as far as the evidence goes.
 *
 * OBSERVED (desktop evidence):
 * - Official CapCut help (capcut.com/help/how-to-switch-languages-in-
 *   capcut): Settings, top-right gear → General → Language; restart
 *   if prompted. Language/Theme/Input preferences also appear in the
 *   editor "…" menu (FULL-WALKTHROUGH-2026-11-23.md § top bar).
 * - The v14 "Manage software updates" popup (VIDEOS-2026-12-03.md):
 *   "Automatic updates are on… You can change this anytime in
 *   Settings." with a "Go to Settings" button — that button opens
 *   this dialog on General.
 * - The Settings window itself was NEVER opened in any screenshot or
 *   video, so the tab layout (left nav: General / Performance /
 *   Project / Shortcuts) and the Performance/Project option sets are
 *   ASSUMED from CapCut's documented settings routes + desktop
 *   guides (Menu → Settings → Performance: Acceleration, Proxy,
 *   Preview Quality; Settings → General → Clear Cache; Settings →
 *   Cache → auto-delete; project defaults: save location, frame
 *   rate): theeditflows.com/fix-capcut-lag-4gb-ram/,
 *   blog.moviezoo.me (Settings → General → Clear Cache), the
 *   CapCut Desktop Master Guide (project defaults). Rows marked
 *   ASSUMED in docs/PARITY.md (M-SETTINGS).
 *
 * FUNCTIONAL PARITY: every control below does something real and
 * persists — nothing is a dead toggle:
 * - Language / Theme apply live (i18n / theme store).
 * - Automatic updates is the stored update-check flag.
 * - Input preferences flips the timeline wheel direction.
 * - Preview Quality / Proxy change the preview's backing resolution
 *   (PreviewArea) — Performance renders at half resolution, Proxy
 *   caps it at the chosen height; export is untouched.
 * - Hardware encoding is the WebCodecs hint on export
 *   (exportEngine); hardware decoding gates the WebGL GLSL pass in
 *   the preview compositor (export always renders full quality).
 * - Auto-render gates the effect-tile still renders (Effects panel);
 *   off = plain photo tiles, no background effect renders.
 * - Default frame rate / resolution apply to the next new project.
 * - Autosave interval is re-read on every autosave tick.
 * - Cache limit applies live to the in-memory thumbnail/probe
 *   caches; Clear cache drops them and reports the count. The cache
 *   is in-memory only (nothing on disk), so there is no cache folder
 *   or auto-delete-days option — the dialog says so honestly.
 * - Shortcuts lists the real bindings; editing lives in the
 *   Keyboard shortcuts dialog, Reset restores CapCut's defaults.
 *
 * Task bar / Sidebar are NOT here: in CapCut they live in the "…"
 * menu (FULL-WALKTHROUGH), so they are toggle items in the editor
 * Menu dropdown (TopBar.tsx). Feature usage is a Menu item too.
 * Esc closes the dialog (App.tsx also handles Esc).
 */
export default function SettingsDialog() {
  const open = useProjectStore((s) => s.settingsOpen);
  const setOpen = useProjectStore((s) => s.setSettingsOpen);
  const locale = useProjectStore((s) => s.locale);
  const setLocale = useProjectStore((s) => s.setLocale);
  const theme = useProjectStore((s) => s.theme);
  const setTheme = useProjectStore((s) => s.setTheme);
  const inputPreference = useProjectStore((s) => s.inputPreference);
  const setInputPreference = useProjectStore((s) => s.setInputPreference);
  const previewQuality = useProjectStore((s) => s.previewQuality);
  const setPreviewQuality = useProjectStore((s) => s.setPreviewQuality);
  const proxyEnabled = useProjectStore((s) => s.proxyEnabled);
  const setProxyEnabled = useProjectStore((s) => s.setProxyEnabled);
  const proxyResolution = useProjectStore((s) => s.proxyResolution);
  const setProxyResolution = useProjectStore((s) => s.setProxyResolution);
  const hardwareEncoding = useProjectStore((s) => s.hardwareEncoding);
  const setHardwareEncoding = useProjectStore((s) => s.setHardwareEncoding);
  const hardwareDecoding = useProjectStore((s) => s.hardwareDecoding);
  const setHardwareDecoding = useProjectStore((s) => s.setHardwareDecoding);
  const autoRender = useProjectStore((s) => s.autoRender);
  const audioBufferSize = useProjectStore((s) => s.audioBufferSize);
  const setAudioBufferSize = useProjectStore((s) => s.setAudioBufferSize);
  const setAutoRender = useProjectStore((s) => s.setAutoRender);
  const autosaveIntervalSec = useProjectStore((s) => s.autosaveIntervalSec);
  const setAutosaveIntervalSec = useProjectStore((s) => s.setAutosaveIntervalSec);
  const defaultFrameRate = useProjectStore((s) => s.defaultFrameRate);
  const setDefaultFrameRate = useProjectStore((s) => s.setDefaultFrameRate);
  const defaultResolution = useProjectStore((s) => s.defaultResolution);
  const setDefaultResolution = useProjectStore((s) => s.setDefaultResolution);
  const cacheLimit = useProjectStore((s) => s.cacheLimit);
  const setCacheLimit = useProjectStore((s) => s.setCacheLimit);
  const shortcuts = useProjectStore((s) => s.shortcuts);
  const resetShortcuts = useProjectStore((s) => s.resetShortcuts);
  const setShortcutsOpen = useProjectStore((s) => s.setShortcutsOpen);
  const resetSettings = useProjectStore((s) => s.resetSettings);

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
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, setOpen]);

  // The updates popup's "Go to Settings" opens General; reset the tab
  // whenever the dialog opens so it never re-opens on a stale tab.
  useEffect(() => {
    if (open) {
      setTab('general');
      setCacheCount(cacheEntryCount());
      setCacheNote(null);
      setConfirmReset(false);
    }
  }, [open ]);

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

  const rowCls = 'flex items-center justify-between gap-3 py-2';
  const labelCls = 'text-sm text-zinc-200';
  const noteCls = 'mt-0.5 text-xs leading-relaxed text-zinc-500';
  const selectCls = 'rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-sm';

  return (
    <div className="vex-settings fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" dir={locale === 'ur' || isRtl(locale) ? 'rtl' : 'ltr'} lang={locale} role="dialog" aria-modal="true" aria-labelledby="settings-heading" onClick={() => setOpen(false)}>
      <div
        className="flex max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-xl border border-[#3D3D3D] bg-[#0A0A0A] text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left nav — CapCut's settings window has a section rail. */}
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
              {t(locale, tb.labelKey)}
            </button>
          ))}
          <p className="mt-4 px-2 text-[11px] leading-relaxed text-zinc-600">
            Language, theme and updates live in General. Performance and Project hold preview, proxy and project defaults.
          </p>
        </nav>

        <div className="min-w-0 flex-1 overflow-y-auto p-5">
          {tab === 'general' && (
            <div className="space-y-4">
              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.language')}</h3>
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
                <p className={noteCls}>Menus, dashboard and settings are translated. Effect and panel names stay in English. Applies at once — no restart needed.</p>
              </section>

              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.theme')}</h3>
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
              </section>

              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.updates')}</h3>
                <label className={rowCls}>
                  <span className={labelCls}>{t(locale, 'settings.autoUpdates')}</span>
                  <input type="checkbox" checked={autoUpdates} onChange={(e) => toggleAutoUpdates(e.target.checked)} aria-label="Automatic updates" />
                </label>
                <p className={noteCls}>Automatic updates are on, giving you early access to the latest features. The web app updates on reload.</p>
              </section>

              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.input')}</h3>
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
                <p className={noteCls}>Left-handed mouse: timeline scroll direction is reversed (the wheel still zooms with Ctrl held).</p>
              </section>
            </div>
          )}

          {tab === 'performance' && (
            <div className="space-y-4">
              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.previewQuality')}</h3>
                <div className={rowCls}>
                  <span className={labelCls}>{t(locale, 'settings.previewMode')}</span>
                  <select
                    value={previewQuality}
                    onChange={(e) => setPreviewQuality(e.target.value as 'quality' | 'performance')}
                    className={selectCls}
                    aria-label="Preview mode"
                  >
                    <option value="quality">Quality</option>
                    <option value="performance">Performance</option>
                  </select>
                </div>
                <p className={noteCls}>Performance renders the preview at half resolution so playback stays smooth on slower machines. Export quality is never affected.</p>
              </section>

              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.proxy')}</h3>
                <label className={rowCls}>
                  <span className={labelCls}>Use proxy files while editing</span>
                  <input type="checkbox" checked={proxyEnabled} onChange={(e) => setProxyEnabled(e.target.checked)} aria-label="Use proxy files while editing" />
                </label>
                <div className={rowCls}>
                  <span className={labelCls}>Proxy resolution</span>
                  <select
                    value={proxyResolution}
                    disabled={!proxyEnabled}
                    onChange={(e) => setProxyResolution(Number(e.target.value) as 540 | 720 | 1080)}
                    className={`${selectCls} disabled:opacity-40`}
                    aria-label="Proxy resolution"
                  >
                    <option value={540}>540p</option>
                    <option value={720}>720p</option>
                    <option value={1080}>1080p</option>
                  </select>
                </div>
                <p className={noteCls}>With proxy on, the preview renders at the proxy resolution and the full-quality file is used at export — the same swap professional editors do.</p>
              </section>

              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.acceleration')}</h3>
                <label className={rowCls}>
                  <span className={labelCls}>Speed up hardware encoding</span>
                  <input type="checkbox" checked={hardwareEncoding} onChange={(e) => setHardwareEncoding(e.target.checked)} aria-label="Speed up hardware encoding" />
                </label>
                <label className={rowCls}>
                  <span className={labelCls}>Speed up hardware decoding</span>
                  <input type="checkbox" checked={hardwareDecoding} onChange={(e) => setHardwareDecoding(e.target.checked)} aria-label="Speed up hardware decoding" />
                </label>
                <p className={noteCls}>Encoding is the hardware hint given to the video encoder at export. Decoding off skips the GPU (WebGL) effects pass in the preview — 2D effects still apply, and export always renders full quality.</p>
              </section>

              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.rendering')}</h3>
                <label className={rowCls}>
                  <span className={labelCls}>Auto-render while editing</span>
                  <input type="checkbox" checked={autoRender} onChange={(e) => setAutoRender(e.target.checked)} aria-label="Auto-render while editing" />
                </label>
                <p className={noteCls}>On, effect tiles render their applied look in the background. Off, tiles show the plain photo and no background renders run.</p>
              </section>

              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.audio')}</h3>
                <div className={rowCls}>
                  <span className={labelCls}>Audio buffer size</span>
                  <select
                    value={audioBufferSize}
                    onChange={(e) => setAudioBufferSize(Number(e.target.value))}
                    className={selectCls}
                    aria-label="Audio buffer size"
                  >
                    {[256, 512, 1024, 2048, 4096].map((frames) => (
                      <option key={frames} value={frames}>{frames} frames</option>
                    ))}
                  </select>
                </div>
                <p className={noteCls}>Sets the preview audio engine&apos;s latency: 256–512 frames respond fastest, 2048–4096 are steadier on slower machines. Applies from the next play; export is unaffected.</p>
              </section>
            </div>
          )}

          {tab === 'project' && (
            <div className="space-y-4">
              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.defaults')}</h3>
                <div className={rowCls}>
                  <span className={labelCls}>Default frame rate</span>
                  <select
                    value={defaultFrameRate}
                    onChange={(e) => setDefaultFrameRate(Number(e.target.value))}
                    className={selectCls}
                    aria-label="Default frame rate"
                  >
                    {[24, 25, 30, 50, 60].map((fps) => (
                      <option key={fps} value={fps}>{fps} fps</option>
                    ))}
                  </select>
                </div>
                <div className={rowCls}>
                  <span className={labelCls}>Default resolution</span>
                  <select
                    value={defaultResolution}
                    onChange={(e) => setDefaultResolution(e.target.value as '720p' | '1080p' | '4K')}
                    className={selectCls}
                    aria-label="Default resolution"
                  >
                    <option value="720p">720p</option>
                    <option value="1080p">1080p</option>
                    <option value="4K">4K</option>
                  </select>
                </div>
                <p className={noteCls}>Applies to the next project you create. The open project keeps its own frame rate and resolution (change those in the preview&apos;s Modify panel).</p>
              </section>

              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.autosave')}</h3>
                <div className={rowCls}>
                  <span className={labelCls}>Autosave interval</span>
                  <select
                    value={autosaveIntervalSec}
                    onChange={(e) => setAutosaveIntervalSec(Number(e.target.value))}
                    className={selectCls}
                    aria-label="Autosave interval"
                  >
                    {AUTOSAVE_OPTIONS.map((o) => (
                      <option key={o.seconds} value={o.seconds}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <p className={noteCls}>Your work is saved automatically while you edit. Closing the tab always saves first, whatever the interval.</p>
              </section>

              <section>
                <h3 className="text-sm font-semibold">{t(locale, 'settings.cache')}</h3>
                <div className={rowCls}>
                  <span className={labelCls}>Cache size (entries)</span>
                  <select
                    value={cacheLimit}
                    onChange={(e) => setCacheLimit(Number(e.target.value))}
                    className={selectCls}
                    aria-label="Cache size"
                  >
                    <option value={100}>100</option>
                    <option value={200}>200</option>
                    <option value={500}>500</option>
                  </select>
                </div>
                <div className={rowCls}>
                  <span className={labelCls}>Cached thumbnails &amp; probes: {cacheCount}</span>
                  <button type="button" onClick={clearCache} className="rounded-md border border-zinc-700 px-3 py-1.5 text-sm hover:border-[#00D9D9]">
                    {t(locale, 'settings.clearCache')}
                  </button>
                </div>
                {cacheNote && <p className="text-xs text-emerald-400">{cacheNote}</p>}
                <p className={noteCls}>Vexora&apos;s cache lives in memory for this session only — thumbnails and media probes, nothing on disk. There is no cache folder to move and no auto-delete timer to set.</p>
              </section>
            </div>
          )}

          {tab === 'shortcuts' && (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-zinc-400">
                Every editor shortcut, in order. Click “Customize shortcuts” to rebind a key, or reset them all to the defaults.
              </p>
              <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {SHORTCUT_ORDER.map((action) => (
                  <li key={action} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-zinc-300">{SHORTCUT_LABELS[action]}</span>
                    <span className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-xs">{formatCombo(shortcuts[action])}</span>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => { setShortcutsOpen(true); }}
                  className="rounded-lg bg-[#00D9D9] px-4 py-2 text-sm font-semibold text-[#062A2A]"
                >
                  {t(locale, 'settings.customize')}
                </button>
                <button type="button" onClick={resetShortcuts} className="rounded-lg border border-zinc-700 px-4 py-2 text-sm">
                  Reset to defaults
                </button>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#2E2E2E] pt-4">
            {confirmReset ? (
              <span className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-zinc-300">Reset every setting to its default?</span>
                <button
                  type="button"
                  onClick={() => {
                    resetSettings();
                    // v1.0.35 (B36): resetting must not close Settings.
                    setOpen(true);
                    setTab('general');
                    setConfirmReset(false);
                  }}
                  className="rounded-lg bg-red-500 px-3 py-2 text-sm font-semibold text-white"
                >
                  Yes, reset all
                </button>
                <button type="button" onClick={() => setConfirmReset(false)} className="rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-300">
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-300"
              >
                {t(locale, 'settings.resetAll')}
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg bg-[#00D9D9] px-4 py-2 text-sm font-semibold text-[#062A2A]">
              {t(locale, 'settings.done')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
