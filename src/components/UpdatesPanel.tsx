import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  APP_VERSION,
  dispatchUpdater,
  getAppVersion,
  getSharedUpdaterState,
  getUpdaterBridge,
  subscribeUpdater,
  updaterStatusText,
  wireUpdaterBridge,
} from '../lib/updater';
import { makeUpdateBackup } from '../lib/updateGuard';

/**
 * Updates section (v1.0.13, BUG-CF-076): in-app auto-update.
 * Desktop: talks to the Electron updater through the preload bridge —
 * Check for updates → Update Now (download, with progress) → Restart to
 * install. Web: no bridge — the section says updates belong to the
 * desktop app and the button reports that instead of crashing.
 */
export default function UpdatesPanel({ onClose }: { onClose?: () => void } = {}) {
  const bridge = getUpdaterBridge();
  const [version, setVersion] = useState(APP_VERSION);
  // v1.0.44: shared store — downloaded/available state survives
  // Help Center close/reopen instead of resetting to idle.
  const state = useSyncExternalStore(subscribeUpdater, getSharedUpdaterState, getSharedUpdaterState);
  const dispatch = dispatchUpdater;
  const busyRef = useRef(false);

  // v1.0.35: Escape closes the Updates dialog (when the host passes
  // onClose); capture phase so App's global Escape does not also fire.
  useEffect(() => {
    if (!onClose) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  useEffect(() => {
    let alive = true;
    getAppVersion().then((v) => {
      if (alive) setVersion(v);
    });
    wireUpdaterBridge();
    return () => {
      alive = false;
    };
  }, [bridge]);

  const onCheck = async () => {
    if (busyRef.current) return;
    if (!bridge) {
      dispatch({
        type: 'unavailable',
        message: 'You are using Vexora on the web — install the desktop app to get in-app updates.',
      });
      return;
    }
    dispatch({ type: 'check-start' });
    try {
      const result = await bridge.check();
      dispatch({ type: 'check-result', result });
    } catch (err) {
      dispatch({ type: 'event', event: { type: 'error', message: String((err as Error)?.message ?? err) } });
    }
  };

  const onDownload = async () => {
    if (!bridge || busyRef.current || getSharedUpdaterState().status !== 'available') return;
    busyRef.current = true;
    // Immediate feedback BEFORE the await: button flips to
    // "Downloading… 0%" on the first click (v1.0.44).
    dispatch({ type: 'download-start' });
    try {
      await bridge.download();
    } catch (err) {
      dispatch({ type: 'event', event: { type: 'error', message: String((err as Error)?.message ?? err) } });
    } finally {
      busyRef.current = false;
    }
  };

  const onInstall = async () => {
    if (!bridge || busyRef.current || getSharedUpdaterState().status !== 'downloaded') return;
    busyRef.current = true;
    // Show "Installing…" and let it PAINT before quitAndInstall
    // freezes/closes the window (v1.0.44).
    dispatch({ type: 'install-start' });
    // v1.0.48 item 1: snapshot accounts/settings/projects BEFORE the
    // installer runs; first launch after update health-checks and
    // offers restore if anything is wrong.
    const toVersion = getSharedUpdaterState().availableVersion ?? 'next';
    makeUpdateBackup(version, toVersion);
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60)));
    try {
      await bridge.install(toVersion);
    } catch (err) {
      dispatch({ type: 'event', event: { type: 'error', message: String((err as Error)?.message ?? err) } });
    }
  };

  return (
    <div data-testid="updates-section" className="mt-1 rounded-md border border-[#2E2E2E] px-3 py-2">
      <p data-testid="updates-version" className="text-[13px] text-[#F2F2F2]">
        Current version: v{version}
      </p>
      <p data-testid="updates-status" className="mt-0.5 text-[13px] leading-relaxed text-[#A8A8A8]">
        {updaterStatusText(state, version)}
      </p>
      {(state.status === 'available' || state.status === 'downloaded') && (
        <p className="mt-1 text-[12px] leading-relaxed text-[#8A8A8A]">
          Install se pehle aap ke account, settings aur projects ka backup ban jayega. Update ke baad app khud check karegi ke sab theek hai.
          {state.sha512 ? ' Download ki file hash se check hoti hai.' : ''}
        </p>
      )}
      {state.status === 'downloading' && (
        <div
          data-testid="updates-progress"
          role="progressbar"
          aria-valuenow={state.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Update download progress"
          className="mt-2 h-2 overflow-hidden rounded-full bg-[#2E2E2E]"
        >
          <div className="h-full rounded-full bg-[#00D9D9]" style={{ width: `${state.percent}%` }} />
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {(state.status === 'idle' || state.status === 'up-to-date' || state.status === 'error' || state.status === 'unavailable') && (
          <button
            type="button"
            onClick={onCheck}
            data-testid="updates-check"
            className="rounded-md bg-[#00D9D9] px-3 py-1.5 text-[13px] font-semibold text-[#062A2A]"
          >
            Check for updates
          </button>
        )}
        {state.status === 'checking' && (
          <button type="button" disabled data-testid="updates-checking" className="rounded-md bg-[#2E2E2E] px-3 py-1.5 text-[13px] font-semibold text-[#A8A8A8]">
            Checking…
          </button>
        )}
        {state.status === 'available' && (
          <button
            type="button"
            onClick={onDownload}
            data-testid="updates-download"
            className="rounded-md bg-[#00D9D9] px-3 py-1.5 text-[13px] font-semibold text-[#062A2A]"
          >
            Update Now
          </button>
        )}
        {(state.status === 'available' || state.status === 'downloaded') && (
        <p className="mt-1 text-[12px] leading-relaxed text-[#8A8A8A]">
          Install se pehle aap ke account, settings aur projects ka backup ban jayega. Update ke baad app khud check karegi ke sab theek hai.
          {state.sha512 ? ' Download ki file hash se check hoti hai.' : ''}
        </p>
      )}
      {state.status === 'downloading' && (
          <button type="button" disabled data-testid="updates-downloading" className="rounded-md bg-[#2E2E2E] px-3 py-1.5 text-[13px] font-semibold text-[#A8A8A8]">
            Downloading… {state.percent}%
          </button>
        )}
        {state.status === 'installing' && (
          <button type="button" disabled data-testid="updates-installing" className="rounded-md bg-[#2E2E2E] px-3 py-1.5 text-[13px] font-semibold text-[#A8A8A8]">
            Installing… Vexora will restart
          </button>
        )}
        {state.status === 'downloaded' && (
          <button
            type="button"
            onClick={onInstall}
            data-testid="updates-install"
            className="rounded-md bg-[#00D9D9] px-3 py-1.5 text-[13px] font-semibold text-[#062A2A]"
          >
            Restart to install
          </button>
        )}
      </div>
    </div>
  );
}
