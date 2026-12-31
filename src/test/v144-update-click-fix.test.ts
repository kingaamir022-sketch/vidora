import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  APP_VERSION,
  dispatchUpdater,
  getSharedUpdaterState,
  initialUpdaterState,
  resetSharedUpdaterForTest,
  updaterReducer,
  updaterStatusText,
} from '../lib/updater';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');
const pkg = JSON.parse(read('package.json')) as { version: string; build?: { nsis?: { oneClick?: boolean } } };

describe('v1.0.49 update/install click freeze fix (user PC report 2026-12-14)', () => {
  beforeEach(() => resetSharedUpdaterForTest());

  it('version pins agree on 1.0.49', () => {
    expect(pkg.version).toBe('1.0.49');
    expect(APP_VERSION).toBe('1.0.49');
    expect(read('src/components/HelpCenter.tsx')).toContain('What’s new in v1.0.49');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.49'");
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.49');
    expect(read('.github/workflows/build-apk.yml')).toContain('Vexora-Mobile-1.0.49.apk');
    expect(read('android/app/build.gradle')).toContain('versionCode 149');
    expect(read('android/app/build.gradle')).toContain('versionName "1.0.49"');
  });

  it('single-instance lock: second launch focuses existing window', () => {
    const main = read('electron/main.cjs');
    expect(main).toContain('app.requestSingleInstanceLock()');
    expect(main).toContain("app.on('second-instance'");
    expect(main).toContain('mainWin.focus()');
    expect(main).toContain('if (!gotSingleInstanceLock) return;');
  });

  it('main guards double download and double quitAndInstall, defers install', () => {
    const main = read('electron/main.cjs');
    expect(main).toContain('updateDownloadInFlight');
    expect(main).toContain('updateInstallStarted');
    expect(main).toContain('setTimeout(() => autoUpdater.quitAndInstall(false, true), 250)');
  });

  it('download-start gives immediate busy state; second click is a no-op', () => {
    const available = updaterReducer(initialUpdaterState(), {
      type: 'event',
      event: { type: 'available', version: '1.0.49' },
    });
    const downloading = updaterReducer(available, { type: 'download-start' });
    expect(downloading.status).toBe('downloading');
    expect(downloading.percent).toBe(0);
    expect(updaterReducer(downloading, { type: 'download-start' })).toBe(downloading);
    expect(updaterReducer(initialUpdaterState(), { type: 'download-start' }).status).toBe('idle');
  });

  it('install-start gives immediate installing state; double install no-op', () => {
    const downloaded = updaterReducer(initialUpdaterState(), {
      type: 'event',
      event: { type: 'downloaded', version: '1.0.49' },
    });
    const installing = updaterReducer(downloaded, { type: 'install-start' });
    expect(installing.status).toBe('installing');
    expect(updaterStatusText(installing, '1.0.49')).toContain('Installing update');
    expect(updaterReducer(installing, { type: 'install-start' })).toBe(installing);
    // a late error event must not wipe the installing state
    expect(
      updaterReducer(installing, { type: 'event', event: { type: 'error', message: 'x' } }),
    ).toBe(installing);
  });

  it('shared store: downloaded state survives panel remount', () => {
    dispatchUpdater({ type: 'event', event: { type: 'downloaded', version: '1.0.49' } });
    // a fresh mount reads the same shared snapshot, not idle
    expect(getSharedUpdaterState().status).toBe('downloaded');
    expect(getSharedUpdaterState().availableVersion).toBe('1.0.49');
  });

  it('panel dispatches busy state before await and guards re-entry', () => {
    const panel = read('src/components/UpdatesPanel.tsx');
    expect(panel).toContain('useSyncExternalStore(subscribeUpdater, getSharedUpdaterState');
    expect(panel).toContain("dispatch({ type: 'download-start' })");
    expect(panel).toContain("dispatch({ type: 'install-start' })");
    expect(panel).toContain('busyRef.current');
    expect(panel).toContain('updates-installing');
    expect(panel.indexOf("dispatch({ type: 'download-start' })")).toBeLessThan(panel.indexOf('await bridge.download()'));
    expect(panel.indexOf("dispatch({ type: 'install-start' })")).toBeLessThan(panel.indexOf('await bridge.install(toVersion)'));
  });

  it('Home card scenes are deferred to idle, not synchronous first paint', () => {
    const dash = read('src/components/Dashboard.tsx');
    expect(dash).not.toContain('tileSceneDataUrl(');
    expect(dash).toContain('DeferredSceneImg');
    expect(read('src/components/DeferredSceneImg.tsx')).toContain('requestIdleCallback');
  });

  it('NSIS stays assisted so installer progress is visible', () => {
    expect(pkg.build?.nsis?.oneClick).toBe(false);
  });
});
