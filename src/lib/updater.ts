// In-app auto-update client (v1.0.13, BUG-CF-076).
//
// The desktop shell (Electron) exposes a minimal updater bridge on
// window.vidoraDesktop.updates (see electron/preload.cjs): check for a
// newer GitHub Release, download it, restart to install — plus progress
// events. The web build has NO bridge, so every call here degrades
// gracefully instead of crashing: the Updates UI says updates belong to
// the desktop app.
//
// The state machine is pure (updaterReducer) so the UI and the tests share
// exactly the same transitions. One rule: only the 'available' event (or
// a check result) ever notifies the user — the quiet startup check in the
// main process stays silent when there is nothing new.

export const APP_VERSION = '1.0.49';

export type UpdaterStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'installing'
  | 'error'
  | 'unavailable';

export interface UpdaterEvent {
  type: 'checking' | 'available' | 'not-available' | 'progress' | 'downloaded' | 'error';
  version?: string;
  percent?: number;
  /** v1.0.49: sha512 from the release manifest (electron-updater verifies the download against it). */
  sha512?: string;
  message?: string;
}

export interface UpdaterCheckResult {
  status: 'available' | 'up-to-date' | 'error';
  version?: string;
  message?: string;
}

export interface UpdaterBridge {
  check: () => Promise<UpdaterCheckResult>;
  download: () => Promise<void>;
  install: (toVersion?: string) => Promise<void>;
  backupInfo?: () => Promise<unknown>;
  getVersion: () => Promise<string>;
  onEvent: (cb: (e: UpdaterEvent) => void) => () => void;
}

import type { NativeExportBridge } from './nativeExport';
import type { AiBridge } from './aiEngines';

export interface VidoraDesktop {
  platform: string;
  isDesktop: true;
  getVersion: () => Promise<string>;
  updates: UpdaterBridge;
  /** Phase 6 (v1.0.21): native FFmpeg export — desktop app only, absent on the web build. */
  nativeExport: NativeExportBridge;
  /** Phase 7 (v1.0.22): offline AI engines (Vosk + Piper) — desktop app only, absent on the web build. */
  ai: AiBridge;
}

export function getUpdaterBridge(): UpdaterBridge | null {
  if (typeof window === 'undefined') return null;
  return window.vidoraDesktop?.updates ?? null;
}

export async function getAppVersion(): Promise<string> {
  try {
    const v = await window.vidoraDesktop?.getVersion();
    if (typeof v === 'string' && v) return v;
  } catch {
    // No bridge (web build) — fall through to the bundled version.
  }
  return APP_VERSION;
}

export interface UpdaterState {
  status: UpdaterStatus;
  availableVersion?: string;
  percent: number;
  sha512?: string;
  message?: string;
}

export function initialUpdaterState(): UpdaterState {
  return { status: 'idle', percent: 0 };
}

export type UpdaterAction =
  | { type: 'check-start' }
  | { type: 'download-start' }
  | { type: 'install-start' }
  | { type: 'event'; event: UpdaterEvent }
  | { type: 'check-result'; result: UpdaterCheckResult }
  | { type: 'unavailable'; message?: string }
  | { type: 'reset' };

export function updaterReducer(state: UpdaterState, action: UpdaterAction): UpdaterState {
  switch (action.type) {
    case 'check-start':
      if (state.status === 'checking' || state.status === 'downloading' || state.status === 'installing') return state;
      return { status: 'checking', percent: 0 };
    case 'download-start':
      // v1.0.44: immediate busy state on the FIRST click (before any
      // await) so one click visibly works and a second click is a no-op.
      if (state.status !== 'available') return state;
      return { ...state, status: 'downloading', percent: 0 };
    case 'install-start':
      if (state.status !== 'downloaded') return state;
      return { ...state, status: 'installing', percent: 100 };
    case 'check-result': {
      const r = action.result;
      if (r.status === 'available') return { status: 'available', availableVersion: r.version, percent: 0 };
      if (r.status === 'up-to-date') return { status: 'up-to-date', percent: 0 };
      return { status: 'error', percent: 0, message: r.message ?? 'Update check failed.' };
    }
    case 'event': {
      const e = action.event;
      if (e.type === 'checking') return { status: 'checking', percent: 0 };
      if (e.type === 'available') return { status: 'available', availableVersion: e.version, percent: 0, sha512: e.sha512 };
      if (e.type === 'not-available') return { status: 'up-to-date', percent: 0 };
      if (e.type === 'progress') {
        const pct = Math.max(0, Math.min(100, Math.round(e.percent ?? 0)));
        return { ...state, status: 'downloading', percent: pct };
      }
      if (e.type === 'downloaded') {
        return { status: 'downloaded', availableVersion: e.version ?? state.availableVersion, percent: 100, sha512: e.sha512 ?? state.sha512 };
      }
      if (state.status === 'installing') return state;
      return { status: 'error', percent: 0, message: e.message ?? 'Update failed.' };
    }
    case 'unavailable':
      return { status: 'unavailable', percent: 0, message: action.message };
    case 'reset':
      return initialUpdaterState();
    default:
      return state;
  }
}

export function updaterStatusText(state: UpdaterState, version: string): string {
  switch (state.status) {
    case 'idle':
      return `You're on Vexora ${version}.`;
    case 'checking':
      return 'Checking for updates…';
    case 'up-to-date':
      return `You're up to date (v${version}).`;
    case 'available':
      return `Update available: v${state.availableVersion ?? '?'}.`;
    case 'downloading':
      return `Downloading update… ${state.percent}%`;
    case 'downloaded':
      return `Update v${state.availableVersion ?? ''} downloaded — restart Vexora to install it.`;
    case 'installing':
      return 'Installing update… Vexora will restart by itself. Please wait.';
    case 'error':
      return `Update check failed: ${state.message ?? 'unknown error'}`;
    case 'unavailable':
      return state.message ?? 'Updates work in the desktop app.';
  }
}

/**
 * v1.0.44 (user PC report: one click = nothing, double-click = freeze):
 * the updater state now lives in ONE module-level store shared by every
 * UpdatesPanel mount (Help Center, Settings, top bar). Before, each
 * mount reset to 'idle', so reopening Help Center after a download
 * showed "Check for updates" again and the first click looked dead.
 * The bridge event listener is registered once for the whole session,
 * so progress/downloaded events are never missed while a panel is
 * closed.
 */
let sharedState: UpdaterState = initialUpdaterState();
const sharedListeners = new Set<() => void>();
let bridgeWired = false;

export function getSharedUpdaterState(): UpdaterState {
  return sharedState;
}

export function dispatchUpdater(action: UpdaterAction): UpdaterState {
  const next = updaterReducer(sharedState, action);
  if (next !== sharedState) {
    sharedState = next;
    sharedListeners.forEach((fn) => fn());
  }
  return sharedState;
}

export function subscribeUpdater(fn: () => void): () => void {
  sharedListeners.add(fn);
  return () => sharedListeners.delete(fn);
}

export function wireUpdaterBridge(): void {
  if (bridgeWired) return;
  const bridge = getUpdaterBridge();
  if (!bridge) return;
  bridgeWired = true;
  bridge.onEvent((event) => dispatchUpdater({ type: 'event', event }));
}

/** Test hook: reset the shared store between cases. */
export function resetSharedUpdaterForTest(): void {
  sharedState = initialUpdaterState();
  bridgeWired = false;
}
