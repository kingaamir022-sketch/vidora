import { useEffect, useState } from 'react';
import Dashboard from './components/Dashboard';
import AudioPanel from './components/AudioPanel';
import AIAvatarPanel from './components/AIAvatarPanel';
import AIToolsPanel from './components/AIToolsPanel';
import CaptionsPanel from './components/CaptionsPanel';
import EffectsPanel from './components/EffectsPanel';
import ExportPanel from './components/ExportPanel';
import ExportMenu from './components/ExportMenu';
import FeatureUsageDialog from './components/FeatureUsageDialog';
import FiltersPanel from './components/FiltersPanel';
import AdjustmentPanel from './components/AdjustmentPanel';
import HelpCenter from './components/HelpCenter';
import StickersPanel from './components/StickersPanel';
import TextPanel from './components/TextPanel';
import TemplatesPanel from './components/TemplatesPanel';
import TransitionsPanel from './components/TransitionsPanel';
import LeftTabs from './components/LeftTabs';
import MediaBrowser from './components/MediaBrowser';
import PreviewArea from './components/PreviewArea';
import PropertiesPanel from './components/PropertiesPanel';
import ShortcutsPanel from './components/ShortcutsPanel';
import TimelineShell from './components/TimelineShell';
import TopBar from './components/TopBar';
import SettingsDialog from './components/SettingsDialog';
import { startAutosave, useProjectStore } from './store/projectStore';
import { projectDuration } from './lib/timeline';
import { APP_VERSION, getUpdaterBridge } from './lib/updater';
import { restoreUpdateBackup, runPostUpdateHealthCheck, type HealthRecord } from './lib/updateGuard';
import { actionForCombo, eventToCombo } from './lib/shortcuts';
import { isRtl } from './lib/i18n';
import { flagStateSnapshot, refreshRemoteFlags } from './lib/featureFlags';
import { allSloReports, installErrorMetrics, recordMetric, worstBudgetState } from './lib/observability';
import MobileShell from './components/MobileShell';
import { MOBILE_EDITOR_TOOLS, useIsMobile, type MobileEditorTool } from './lib/mobile';

/**
 * Vexora editor shell (CapCut-fix 2026-11-25, v1.0.1).
 * Layout: 48px TopBar, then a row — left column (horizontal 64px tab
 * rail on top + active panel; NO keyboard icon at the bottom — CapCut
 * has none, shortcuts open from Menu → Shortcuts), preview,
 * Details inspector — then the timeline. The 11th tab is "AI avatar".
 * v1.0.2 (D1): left column is min(610px, 32vw) so the 610/520 widths
 * measured at 1920 stay exact there but the layout survives narrower
 * viewports (at 1280 CSS px: 410px left, preview ~512px).
 * The onboarding tour and the 10-step user guide are REMOVED (Y1/Y2);
 * Help Center replaces the guide. Local auth is REMOVED (Y3) — no
 * account chip and no read-only gate anywhere in this shell.
 */
export default function App() {
  const view = useProjectStore((s) => s.view);
  const theme = useProjectStore((s) => s.theme);
  const locale = useProjectStore((s) => s.locale);
  const activeTab = useProjectStore((s) => s.activeTab);
  const presentMode = useProjectStore((s) => s.presentMode);
  const setPresentMode = useProjectStore((s) => s.setPresentMode);
  const setPlaying = useProjectStore((s) => s.setPlaying);
  const showSidebar = useProjectStore((s) => s.showSidebar);
  const setShowSidebar = useProjectStore((s) => s.setShowSidebar);
  const aiToolsOverlay = useProjectStore((s) => s.aiToolsOverlay);
  const setAiToolsOverlay = useProjectStore((s) => s.setAiToolsOverlay);
  const setShortcutsOpen = useProjectStore((s) => s.setShortcutsOpen);
  const setSettingsOpen = useProjectStore((s) => s.setSettingsOpen);
  const setActiveTab = useProjectStore((s) => s.setActiveTab);

  const isMobile = useIsMobile();
  const [mobileTool, setMobileTool] = useState<MobileEditorTool | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [featureUsageOpen, setFeatureUsageOpen] = useState(false);
  const [exportMenu, setExportMenu] = useState<'main' | 'share' | null>(null);
  const [timelineVisible, setTimelineVisible] = useState(true);
  // v1.0.13 (BUG-CF-076): version string when the quiet startup check
  // found an update — the pill shows in the TopBar and the Dashboard.
  const [updateAvailable, setUpdateAvailable] = useState<string | null>(null);
  // v1.0.48 item 1: first launch after an update health-checks itself.
  const [health, setHealth] = useState<HealthRecord | null>(null);
  const [healthNotice, setHealthNotice] = useState<string | null>(null);
  // v1.0.50 item 1: privacy-safe local metrics (fixed labels only,
  // no PII/secrets, nothing leaves this device).
  const [budgetAlert, setBudgetAlert] = useState<string | null>(null);
  useEffect(() => {
    const started = performance.now();
    const t = setTimeout(() => {
      recordMetric({ durationMs: performance.now() - started, flags: flagStateSnapshot(), kind: 'launch', outcome: 'success', version: APP_VERSION });
      const reports = allSloReports();
      if (worstBudgetState(reports) === 'exhausted') {
        const worst = reports.find((r) => r.state === 'exhausted');
        if (worst) setBudgetAlert(`${worst.label} ka error budget khatam ho gaya hai. ${worst.budgetAction}`);
      }
    }, 800);
    const cleanupErrors = installErrorMetrics(APP_VERSION, flagStateSnapshot);
    return () => {
      clearTimeout(t);
      cleanupErrors();
    };
  }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      const record = runPostUpdateHealthCheck(APP_VERSION, true);
      if (record) {
        recordMetric({ errorClass: record.ok ? undefined : 'update', flags: flagStateSnapshot(), kind: 'update', outcome: record.ok ? 'success' : 'failure', version: APP_VERSION });
      }
      if (record && !record.ok) setHealth(record);
    }, 800);
    return () => clearTimeout(t);
  }, []);
  const healthBanner = health ? (
    <div role="alert" className="fixed inset-x-0 top-0 z-[90] flex flex-wrap items-center justify-center gap-3 bg-[#5A1F1F] px-4 py-2 text-[13px] text-[#FFE3E3]">
      <span>Update ke baad kuch theek nahi laga ({health.detail}). Aap ka purana data backup mein mehfooz hai.</span>
      <button
        type="button"
        className="rounded-md bg-[#F2F2F2] px-3 py-1 font-semibold text-[#5A1F1F]"
        onClick={() => {
          const r = restoreUpdateBackup();
          setHealthNotice(r.detail + (r.ok ? ' App band karke dobara kholein.' : ''));
          if (r.ok) setHealth(null);
        }}
      >
        Purana data wapas lao
      </button>
      <button type="button" className="rounded-md border border-[#FFE3E3] px-3 py-1" onClick={() => setHealth(null)}>
        Rehne do
      </button>
      {healthNotice && <span>{healthNotice}</span>}
    </div>
  ) : healthNotice ? (
    <div role="status" className="fixed inset-x-0 top-0 z-[90] bg-[#14402F] px-4 py-2 text-center text-[13px] text-[#D8FFE9]">{healthNotice}</div>
  ) : null;

  useEffect(() => startAutosave(), []);
  // v1.0.49: remote feature flags (flags.json) on launch; offline or
  // invalid data keeps last-good cache / bundled defaults.
  useEffect(() => { void refreshRemoteFlags(); }, []);

  // v1.0.13 (BUG-CF-076): listen for the updater's 'available' event
  // (from the main process quiet startup check). Only an actual update
  // ever notifies — nothing shows when the app is up to date.
  useEffect(() => {
    const bridge = getUpdaterBridge();
    if (!bridge) return undefined;
    return bridge.onEvent((event) => {
      if (event.type === 'available' && event.version) setUpdateAvailable(event.version);
    });
  }, []);

  // Global keyboard shortcuts (CapCut defaults, W1). Ignored while
  // typing in a field. Esc closes dialogs first, then presentation mode.
  useEffect(() => {
    if (view !== 'editor') return;
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
      const s = useProjectStore.getState();
      if (e.key === 'Escape') {
        if (exportMenu) {
          setExportMenu(null);
          return;
        }
        if (s.aiToolsOverlay) {
          s.setAiToolsOverlay(null);
          return;
        }
        if (s.shortcutsOpen) {
          s.setShortcutsOpen(false);
          return;
        }
        if (s.settingsOpen) {
          s.setSettingsOpen(false);
          return;
        }
        if (s.exportOpen) {
          s.setExportOpen(false);
          return;
        }
        if (helpOpen) {
          setHelpOpen(false);
          return;
        }
        if (featureUsageOpen) {
          setFeatureUsageOpen(false);
          return;
        }
        if (s.presentMode) {
          s.setPresentMode(false);
          return;
        }
        // v1.0.17 (B-SELECT): Esc clears the timeline selection once
        // every overlay is closed.
        s.clearSelection();
        return;
      }
      const action = actionForCombo(s.shortcuts, eventToCombo(e));
      if (!action) return;
      e.preventDefault();
      const fps = s.project?.fps ?? 30;
      if (action === 'togglePlay') { if (s.shuttleRate !== 0) s.shuttle(0); else s.setPlaying(!s.playing); }
      else if (action === 'split') s.splitAtPlayhead();
      else if (action === 'splitAll') s.splitAllAtPlayhead();
      else if (action === 'trimStartToPlayhead') s.trimToPlayhead('start');
      else if (action === 'trimEndToPlayhead') s.trimToPlayhead('end');
      else if (action === 'delete') s.deleteSelected();
      else if (action === 'rippleDelete') s.rippleDeleteSelected();
      else if (action === 'copy') s.copySelected();
      else if (action === 'paste') s.pasteClipboard();
      else if (action === 'cut') {
        s.copySelected();
        s.deleteSelected();
      } else if (action === 'undo') s.undo();
      else if (action === 'redo' || action === 'redoAlt') s.redo();
      else if (action === 'selectAll') s.selectAllClips();
      else if (action === 'clearSelection') s.clearSelection();
      else if (action === 'duplicate') s.duplicateSelected();
      else if (action === 'group') s.groupSelected();
      else if (action === 'ungroup') s.ungroupSelected();
      else if (action === 'insertText') s.addTextClip();
      else if (action === 'toggleTrackLock') s.toggleSelectedTrackLock();
      else if (action === 'separateAudio') s.detachAudio();
      else if (action === 'zoomIn') s.setZoom(Math.min(200, (s.zoom ?? 100) + 10));
      else if (action === 'zoomOut') s.setZoom(Math.max(10, (s.zoom ?? 100) - 10));
      // v1.0.17 (B-SHORTCUTS): frame step is on the bare arrows now;
      // Shift = 5 frames.
      else if (action === 'frameStepPrev') s.setPlayhead(Math.max(0, s.playhead - (e.shiftKey ? 5 : 1) / fps));
      else if (action === 'frameStepNext') s.setPlayhead(Math.min(s.project ? projectDuration(s.project) : 0, s.playhead + (e.shiftKey ? 5 : 1) / fps));
      else if (action === 'prevEdit') s.prevEditPoint();
      else if (action === 'nextEdit') s.nextEditPoint();
      else if (action === 'goToStart') s.setPlayhead(0);
      else if (action === 'goToEnd') s.setPlayhead(s.project ? projectDuration(s.project) : 0);
      else if (action === 'addMarker') s.toggleMarkerAtPlayhead();
      else if (action === 'nextMarker') s.nextMarker();
      else if (action === 'prevMarker') s.prevMarker();
      // v1.0.33 (range — I/O, Shift+X, Alt+X): in/out points on the
      // ruler; Shift+X selects the selected clip's span.
      else if (action === 'markIn') s.setInPoint(s.playhead);
      else if (action === 'markOut') s.setOutPoint(s.playhead);
      else if (action === 'selectByClip') s.selectRangeByClip();
      else if (action === 'clearRange') s.clearRange();
      else if (action === 'toggleMainTrackMagnet') s.setMainTrackMagnet(!s.mainTrackMagnet);
      else if (action === 'toggleLinkage') s.setLinkage(!s.linkage);
      else if (action === 'previewAxis') s.setPreviewAxis(!s.previewAxis);
      else if (action === 'attachToggle') s.setMagnetic(!s.magnetic);
      else if (action === 'handTool') s.setPreviewTool('hand');
      // v1.0.34 (P16 shortcuts — CapCut 9.9.0 panel bindings).
      else if (action === 'shuttleLeft') s.shuttle(-1);
      else if (action === 'shuttleStop') s.shuttle(0);
      else if (action === 'shuttleRight') s.shuttle(1);
      else if (action === 'selectMode') { s.setTimelineTool('select'); s.setPreviewTool('move'); }
      else if (action === 'splitMode') s.setTimelineTool('split');
      else if (action === 'selectLeftward') s.selectAdjacentClip(-1);
      else if (action === 'selectRightward') s.selectAdjacentClip(1);
      else if (action === 'toggleClipActive') s.toggleSelectedClipActive();
      else if (action === 'toggleKeyframePanel') s.setKeyframesPanelOpen(!s.keyframesPanelOpen);
      else if (action === 'makeCompound') s.makeCompoundSelected();
      else if (action === 'breakCompound') s.breakApartSelected();
      else if (action === 'showSpeedPanel') s.requestInspectorRail('speed');
      else if (action === 'curveSpeed') s.requestInspectorRail('curve-speed');
      else if (action === 'markerNewColor') s.addMarkerNewColor();
      else if (action === 'playFromIn') { s.setPlayhead(s.inPoint ?? 0); s.setPlaying(true); }
      else if (action === 'volumeDown') s.adjustSelectedVolume(-1);
      else if (action === 'volumeUp') s.adjustSelectedVolume(1);
      else if (action === 'copyAttributes') s.copyAttributes();
      else if (action === 'pasteAttributes') s.pasteAttributes();
      else if (action === 'exportProject') { s.setExportTab('download'); s.setExportOpen(true); }
      else if (action === 'zoomToFit') window.dispatchEvent(new CustomEvent('vidora:zoom-to-fit'));
      else if (action === 'fullscreen') window.dispatchEvent(new CustomEvent('vidora:preview-fullscreen'));
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [view, exportMenu, helpOpen, featureUsageOpen]);

  const dir = isRtl(locale) ? 'rtl' : 'ltr';

  // Phase 9 (M-LOCALE): dir/lang belong on <html> so the browser lays
  // out scrollbars, form controls and text natively in RTL languages.
  // The app root div carries the same attributes as a fallback.
  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = locale;
  }, [dir, locale]);

  if (view === 'dashboard') {
    if (isMobile) {
      return (
        <div data-theme={theme} dir={dir} lang={locale}>
          <MobileShell />
          <SettingsDialog />
          <ShortcutsPanel />
          {helpOpen && <HelpCenter onClose={() => setHelpOpen(false)} />}
        </div>
      );
    }
    return (
      <div data-theme={theme} dir={dir} lang={locale}>
        {healthBanner}
      {budgetAlert && (
        <div role="alert" className="fixed inset-x-0 bottom-0 z-[90] flex flex-wrap items-center justify-center gap-3 bg-[#5A4A1F] px-4 py-2 text-[13px] text-[#FFE8B4]">
          <span>{budgetAlert}</span>
          <button type="button" className="rounded-md border border-[#FFE8B4] px-3 py-1" onClick={() => setBudgetAlert(null)}>Samajh gaya</button>
        </div>
      )}
            {budgetAlert && (
        <div role="alert" className="fixed inset-x-0 bottom-0 z-[90] flex flex-wrap items-center justify-center gap-3 bg-[#5A4A1F] px-4 py-2 text-[13px] text-[#FFE8B4]">
          <span>{budgetAlert}</span>
          <button type="button" className="rounded-md border border-[#FFE8B4] px-3 py-1" onClick={() => setBudgetAlert(null)}>Samajh gaya</button>
        </div>
      )}
              <Dashboard updateAvailable={updateAvailable} onShowUpdates={() => setHelpOpen(true)} />
        <SettingsDialog />
        {/* v1.0.35 (B3): Settings → Shortcuts → Customize must work
            from Home too, not only in the editor. */}
        <ShortcutsPanel />
        {helpOpen && <HelpCenter onClose={() => setHelpOpen(false)} />}
      </div>
    );
  }

  // Phase 8 (L-SHARE): presentation mode — fullscreen playback only,
  // no editing UI. Esc or the button exits.
  if (presentMode) {
    return (
      <div data-theme={theme} dir={dir} lang={locale} className="flex h-screen flex-col overflow-hidden bg-black text-zinc-100">
        <div className="flex flex-1 items-center justify-center overflow-hidden">
          <PreviewArea />
        </div>
        <div className="flex h-12 shrink-0 items-center justify-center gap-3 border-t border-zinc-800 bg-zinc-950 px-2">
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setPresentMode(false);
            }}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm"
          >
            Exit presentation (Esc)
          </button>
          <span className="text-xs text-zinc-500">Presentation — watch only, no editing.</span>
        </div>
      </div>
    );
  }

  // v1.0.43 mobile editor: preview top, timeline middle, tool rail
  // bottom (CapCut-mobile order); tools open existing panels as sheets.
  if (isMobile) {
    const project = useProjectStore.getState().project;
    return (
      <div
        data-theme={theme}
        dir={dir}
        lang={locale}
        data-testid="mobile-editor"
        className="flex h-[100dvh] flex-col overflow-hidden bg-[#141414] text-[#F2F2F2]"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <button
            type="button"
            aria-label="Back to home"
            onClick={() => useProjectStore.getState().openDashboard()}
            className="min-h-11 rounded-lg border border-[#3D3D3D] px-3 text-sm"
          >
            ←
          </button>
          <span className="min-w-0 flex-1 truncate text-center text-sm font-semibold">
            {project?.name ?? 'Untitled Project'}
          </span>
          <button
            type="button"
            onClick={() => setExportMenu(exportMenu === 'main' ? null : 'main')}
            className="min-h-11 rounded-lg bg-[#00D9D9] px-4 text-sm font-bold text-black"
          >
            Export
          </button>
        </div>
        {exportMenu && <ExportMenu section={exportMenu} onClose={() => setExportMenu(null)} />}
        <div className="flex min-h-0 flex-1">
          <PreviewArea />
        </div>
        <TimelineShell />
        {mobileTool && (
          <div
            role="dialog"
            aria-label={`${mobileTool} panel`}
            className="max-h-[45dvh] shrink-0 overflow-y-auto border-t border-[#2E2E2E] bg-[#141414]"
          >
            <div className="sticky top-0 flex items-center justify-between bg-[#141414] px-3 py-2">
              <span className="text-sm font-semibold">{mobileTool}</span>
              <button
                type="button"
                aria-label="Close panel"
                onClick={() => setMobileTool(null)}
                className="min-h-11 rounded-md border border-[#3D3D3D] px-3"
              >
                ×
              </button>
            </div>
            {(mobileTool === 'Edit' || mobileTool === 'Animation') && <PropertiesPanel />}
            {mobileTool === 'Audio' && <AudioPanel />}
            {mobileTool === 'Text' && <TextPanel />}
            {mobileTool === 'Stickers' && <StickersPanel />}
            {mobileTool === 'Effects' && <EffectsPanel />}
            {mobileTool === 'Transitions' && <TransitionsPanel />}
            {mobileTool === 'Filters' && <FiltersPanel />}
            {mobileTool === 'Captions' && <CaptionsPanel />}
            {mobileTool === 'Adjust' && <AdjustmentPanel />}
            {mobileTool === 'Media' && <MediaBrowser onSelectTab={setActiveTab} />}
            {mobileTool === 'Templates' && <TemplatesPanel />}
          </div>
        )}
        <nav
          aria-label="Editor tools"
          className="flex shrink-0 gap-1 overflow-x-auto border-t border-[#2E2E2E] bg-[#101010] px-2"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {MOBILE_EDITOR_TOOLS.map((tool) => (
            <button
              key={tool}
              type="button"
              aria-pressed={mobileTool === tool}
              onClick={() => setMobileTool(mobileTool === tool ? null : tool)}
              className={`min-h-14 shrink-0 px-3 text-xs ${mobileTool === tool ? 'font-bold text-[#00D9D9]' : 'text-[#A8A8A8]'}`}
            >
              {tool}
            </button>
          ))}
        </nav>
        <ExportPanel />
        <ShortcutsPanel />
        <SettingsDialog />
        {helpOpen && <HelpCenter onClose={() => setHelpOpen(false)} />}
      </div>
    );
  }

  return (
    <div data-theme={theme} dir={dir} lang={locale} className="relative flex h-screen flex-col overflow-hidden bg-[#141414] text-[#F2F2F2]">
      {healthBanner}
      <TopBar
        onExport={() => setExportMenu(exportMenu === 'main' ? null : 'main')}
        onShare={() => setExportMenu(exportMenu === 'share' ? null : 'share')}
        onNewProject={() => useProjectStore.getState().createProject('Untitled Project')}
        onShowFeatureUsage={() => setFeatureUsageOpen(true)}
        onShowHelp={() => setHelpOpen(true)}
        onShowSettings={() => setSettingsOpen(true)}
        onShowShortcuts={() => setShortcutsOpen(true)}
        onToggleSidebar={() => setShowSidebar(!showSidebar)}
        onToggleTimeline={() => setTimelineVisible((v) => !v)}
        sidebarVisible={showSidebar}
        timelineVisible={timelineVisible}
        updateAvailable={updateAvailable}
      />
      {exportMenu && <ExportMenu section={exportMenu} onClose={() => setExportMenu(null)} />}
      <div className="flex min-h-0 flex-1">
        {showSidebar && (
          <div className="flex w-[min(610px,32vw)] shrink-0 flex-col border-r border-[#2E2E2E] bg-[#141414]">
            <LeftTabs activeTab={activeTab} onSelect={setActiveTab} />
            <div className="min-h-0 flex-1">
              {activeTab === 'Media' && <MediaBrowser onSelectTab={setActiveTab} />}
              {activeTab === 'Audio' && <AudioPanel />}
              {activeTab === 'Text' && <TextPanel />}
              {activeTab === 'Stickers' && <StickersPanel />}
              {activeTab === 'Effects' && <EffectsPanel />}
              {activeTab === 'Transitions' && <TransitionsPanel />}
              {activeTab === 'Captions' && <CaptionsPanel />}
              {activeTab === 'Filters' && <FiltersPanel />}
              {activeTab === 'Adjustment' && <AdjustmentPanel />}
              {activeTab === 'Templates' && <TemplatesPanel />}
              {activeTab === 'AI avatar' && <AIAvatarPanel />}
            </div>
          </div>
        )}
        <PreviewArea />
        <PropertiesPanel />
      </div>
      {timelineVisible && <TimelineShell />}
      <ExportPanel />
      <ShortcutsPanel />
      <SettingsDialog />
      {helpOpen && <HelpCenter onClose={() => setHelpOpen(false)} />}
      {featureUsageOpen && <FeatureUsageDialog onClose={() => setFeatureUsageOpen(false)} />}
      {/* v1.0.7 (BUG-CF-041, auto-fit): the AI tools overlay is fluid —
          right edge clamp(16px,28vw,540px) (540px at 1920, hugging the
          Details panel) and width capped at the viewport, so it can
          never run past the left edge on narrow screens. */}
      {aiToolsOverlay && (
        <div role="dialog" aria-modal="false" aria-label="AI tools" className="absolute bottom-[300px] right-[clamp(16px,28vw,540px)] z-40 max-h-[calc(100vh-420px)] w-[min(480px,calc(100vw-32px))] overflow-y-auto rounded-lg border border-[#3D3D3D] bg-[#1E1E1E] shadow-2xl">
          <div className="sticky top-0 flex items-center justify-between border-b border-[#2E2E2E] bg-[#1E1E1E] px-4 py-2">
            <span className="text-sm font-semibold">AI tools</span>
            <button type="button" onClick={() => setAiToolsOverlay(null)} aria-label="Close AI tools" className="rounded-md border border-[#3D3D3D] px-2 py-0.5 text-[#A8A8A8] hover:text-[#F2F2F2]">×</button>
          </div>
          <AIToolsPanel focusTool={aiToolsOverlay} />
        </div>
      )}
    </div>
  );
}
