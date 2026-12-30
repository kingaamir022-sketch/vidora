import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  APP_VERSION,
  getUpdaterBridge,
  initialUpdaterState,
  updaterReducer,
  updaterStatusText,
} from '../lib/updater';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');
const pkg = JSON.parse(read('package.json')) as {
  version: string;
  repository?: { type?: string; url?: string };
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  build?: {
    publish?: { provider?: string; owner?: string; repo?: string; releaseType?: string };
  };
};

describe('v1.0.13 in-app auto-update (BUG-CF-076)', () => {
  it('version is 1.0.48', () => {
    expect(pkg.version).toBe('1.0.48');
    expect(APP_VERSION).toBe('1.0.48');
  });

  it('electron-updater is a runtime dependency (the main process requires it)', () => {
    expect(pkg.dependencies?.['electron-updater']).toMatch(/^\^6\./);
  });

  it('repository field points at the vidora repo (electron-builder feed fallback)', () => {
    expect(pkg.repository?.type).toBe('git');
    expect(pkg.repository?.url).toBe('https://github.com/kingaamir022-sketch/vidora.git');
  });

  it('build.publish is the GitHub provider for kingaamir022-sketch/vidora, real release (not draft)', () => {
    expect(pkg.build?.publish?.provider).toBe('github');
    expect(pkg.build?.publish?.owner).toBe('kingaamir022-sketch');
    expect(pkg.build?.publish?.repo).toBe('vidora');
    // Draft releases are invisible to the updater — it must be a published release.
    expect(pkg.build?.publish?.releaseType).toBe('release');
  });

  it('main process wires electron-updater with a quiet startup check', () => {
    const src = read('electron/main.cjs');
    expect(src).toContain("require('electron-updater')");
    expect(src).toContain('autoUpdater.autoDownload = false');
    expect(src).toContain("ipcMain.handle('vidora:update-check'");
    expect(src).toContain("ipcMain.handle('vidora:update-download'");
    expect(src).toContain("ipcMain.handle('vidora:update-install'");
    expect(src).toContain('autoUpdater.quitAndInstall');
    expect(src).toContain('autoUpdater.checkForUpdates');
    // The updater only runs in the packaged app — dev has no app-update.yml.
    expect(src).toContain('app.isPackaged');
    // Still the secure localhost shell from v1.0.11.
    expect(src).toContain('contextIsolation: true');
    expect(src).toContain('sandbox: true');
  });

  it('preload exposes ONLY the minimal updater API (no raw IPC, no Node)', () => {
    const src = read('electron/preload.cjs');
    expect(src).toContain('contextBridge.exposeInMainWorld');
    expect(src).toContain("'vidoraDesktop'");
    expect(src).toContain('updates');
    expect(src).toContain("ipcRenderer.invoke('vidora:update-check')");
    expect(src).toContain("ipcRenderer.invoke('vidora:update-download')");
    expect(src).toContain("ipcRenderer.invoke('vidora:update-install', toVersion)");
    expect(src).toContain("ipcRenderer.on('vidora:update-event'");
    expect(src).toContain("ipcRenderer.removeListener('vidora:update-event'");
    expect(src).not.toContain('nodeIntegration');
    expect(src).not.toContain("require('node:");
    // Phase 6 (v1.0.21): exactly ONE ipcRenderer.send exists — the
    // fire-and-forget frame stream ('vidora:ffmpeg-frame'). Everything
    // else is invoke/on, and the raw ipcRenderer is never exposed.
    expect(src).toContain("ipcRenderer.send('vidora:ffmpeg-frame'");
    // v1.0.35: +3 window-control sends (minimise/maximise/close).
    expect(src.split('ipcRenderer.send(').length - 1).toBe(4);
    expect(src).toContain("ipcRenderer.send('vidora:window-minimise')");
    expect(src).toContain("ipcRenderer.send('vidora:window-maximise')");
    expect(src).toContain("ipcRenderer.send('vidora:window-close')");
    expect(src).not.toContain('ipcRenderer:');
  });

  it('HelpCenter has the Updates section and says what is new in v1.0.32', () => {
    const src = read('src/components/HelpCenter.tsx');
    expect(src).toContain('UpdatesPanel');
    expect(src).toContain('What’s new in v1.0.48');
    expect(src).not.toContain('Vexora-Setup-');
  });

  it('Updates panel shows version, status, progress and the Update Now / Restart buttons', () => {
    const src = read('src/components/UpdatesPanel.tsx');
    expect(src).toContain('data-testid="updates-version"');
    expect(src).toContain('data-testid="updates-status"');
    expect(src).toContain('data-testid="updates-progress"');
    expect(src).toContain('Check for updates');
    expect(src).toContain('Update Now');
    expect(src).toContain('Restart to install');
    expect(src).toContain('role="progressbar"');
  });

  it('Menu has a Check for updates item and the update pill exists', () => {
    const topBar = read('src/components/TopBar.tsx');
    expect(topBar).toContain('Check for updates');
    expect(topBar).toContain('data-testid="update-available-pill"');
    const dashboard = read('src/components/Dashboard.tsx');
    expect(dashboard).toContain('data-testid="update-available-pill"');
  });

  it('workflow file (website-managed) publishes the release and keeps the artifact upload', () => {
    const src = read('.github/workflows/build-exe.yml');
    expect(src).toContain('--publish always');
    expect(src).not.toContain('--publish never');
    expect(src).toContain('GH_TOKEN: ${{ github.token }}');
    expect(src).toContain('permissions:');
    expect(src).toContain('contents: write');
    // v1.0.15: the artifact NAME carries a version and is bumped per
    // release via the website (the local copy is synced after); pin
    // the SHAPE (a versioned name), not one stale version, so the test
    // stays green across the website bump. The glob path must stay a
    // glob so a stale version never breaks the upload again (run #4).
    expect(src).toMatch(/name: Vexora-Setup-1\.0\.\d+/);
    expect(src).toContain('path: release/Vexora-Setup-*.exe');
  });

  it('CHANGELOG has the v1.0.13 entry', () => {
    const src = read('CHANGELOG.md');
    expect(src).toContain('## [1.0.13]');
    expect(src).toContain('Vidora-Setup-1.0.13.exe');
  });

  it('audit version expectation is 1.0.48', () => {
    const src = read('audit/run-audit-phase9.mjs');
    expect(src).toContain("pkg.version === '1.0.48'");
  });
});

describe('updater state machine (src/lib/updater.ts)', () => {
  it('check-start → checking; not-available → up-to-date', () => {
    let s = updaterReducer(initialUpdaterState(), { type: 'check-start' });
    expect(s.status).toBe('checking');
    s = updaterReducer(s, { type: 'event', event: { type: 'not-available', version: '1.0.13' } });
    expect(s.status).toBe('up-to-date');
  });

  it('available event carries the new version; check-result agrees', () => {
    let s = updaterReducer(initialUpdaterState(), { type: 'event', event: { type: 'available', version: '1.0.14' } });
    expect(s.status).toBe('available');
    expect(s.availableVersion).toBe('1.0.14');
    s = updaterReducer(initialUpdaterState(), { type: 'check-result', result: { status: 'available', version: '1.0.14' } });
    expect(s.status).toBe('available');
    s = updaterReducer(initialUpdaterState(), { type: 'check-result', result: { status: 'up-to-date', version: '1.0.13' } });
    expect(s.status).toBe('up-to-date');
  });

  it('progress clamps to 0–100 and flips to downloading', () => {
    let s = updaterReducer(initialUpdaterState(), { type: 'event', event: { type: 'progress', percent: 42 } });
    expect(s.status).toBe('downloading');
    expect(s.percent).toBe(42);
    s = updaterReducer(s, { type: 'event', event: { type: 'progress', percent: 137 } });
    expect(s.percent).toBe(100);
    s = updaterReducer(s, { type: 'event', event: { type: 'progress', percent: -5 } });
    expect(s.percent).toBe(0);
  });

  it('downloaded → downloaded at 100% with the new version', () => {
    const s = updaterReducer(
      { status: 'downloading', availableVersion: '1.0.14', percent: 88 },
      { type: 'event', event: { type: 'downloaded', version: '1.0.14' } },
    );
    expect(s.status).toBe('downloaded');
    expect(s.percent).toBe(100);
    expect(s.availableVersion).toBe('1.0.14');
  });

  it('error keeps its message; reset returns to idle', () => {
    let s = updaterReducer(initialUpdaterState(), { type: 'event', event: { type: 'error', message: 'no network' } });
    expect(s.status).toBe('error');
    expect(s.message).toBe('no network');
    s = updaterReducer(s, { type: 'reset' });
    expect(s.status).toBe('idle');
  });

  it('status text covers every state (up-to-date case is the Playwright mock)', () => {
    expect(updaterStatusText({ status: 'up-to-date', percent: 0 }, '1.0.13')).toContain("You're up to date (v1.0.13)");
    expect(updaterStatusText({ status: 'available', availableVersion: '1.0.14', percent: 0 }, '1.0.13')).toContain('v1.0.14');
    expect(updaterStatusText({ status: 'downloading', percent: 42 }, '1.0.13')).toContain('42%');
    expect(updaterStatusText({ status: 'downloaded', availableVersion: '1.0.14', percent: 100 }, '1.0.13')).toContain('restart');
    expect(updaterStatusText({ status: 'error', percent: 0, message: 'boom' }, '1.0.13')).toContain('boom');
  });

  it('getUpdaterBridge is null without the desktop bridge (web build)', () => {
    vi.stubGlobal('window', undefined as never);
    try {
      expect(getUpdaterBridge()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
