import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');
const pkg = JSON.parse(read('package.json')) as {
  version: string;
  main?: string;
  scripts?: Record<string, string>;
  devDependencies?: Record<string, string>;
  build?: {
    appId?: string;
    productName?: string;
    artifactName?: string;
    directories?: { output?: string };
    files?: string[];
    win?: { target?: string; icon?: string };
    nsis?: { oneClick?: boolean; shortcutName?: string };
  };
};

describe('v1.0.11 Windows desktop EXE (Electron wrapper)', () => {
  it('version is 1.0.35', () => {
    expect(pkg.version).toBe('1.0.35');
  });

  it('electron + electron-builder are devDependencies (house pattern)', () => {
    expect(pkg.devDependencies?.electron).toMatch(/^\^33\./);
    expect(pkg.devDependencies?.['electron-builder']).toMatch(/^\^25\./);
  });

  it('main entry points at the Electron main process', () => {
    expect(pkg.main).toBe('electron/main.cjs');
  });

  it('dist:win builds the web app then the NSIS installer', () => {
    expect(pkg.scripts?.['dist:win']).toContain('npm run build');
    expect(pkg.scripts?.['dist:win']).toContain('electron-builder --win nsis');
  });

  it('packaging contract: original Vexora id, product name, installer name', () => {
    expect(pkg.build?.appId).toBe('com.vidora.app');
    expect(pkg.build?.productName).toBe('Vexora');
    expect(pkg.build?.artifactName).toBe('Vexora-Setup-${version}.${ext}');
    expect(pkg.build?.directories?.output).toBe('release');
    expect(pkg.build?.win?.target).toBe('nsis');
    expect(pkg.build?.win?.icon).toBe('build/icon.ico');
    expect(pkg.build?.nsis?.shortcutName).toBe('Vexora');
    expect(pkg.build?.nsis?.oneClick).toBe(false);
  });

  it('packaged files are the built app + the shell (no source, no dev files)', () => {
    expect(pkg.build?.files).toContain('dist/**');
    expect(pkg.build?.files).toContain('electron/**');
    expect(pkg.build?.files).toContain('package.json');
    expect(pkg.build?.files).not.toContain('src/**');
    expect(pkg.build?.files).not.toContain('node_modules/**');
  });

  it('main process exists and serves dist/ over localhost (never file://)', () => {
    expect(existsSync(path.join(process.cwd(), 'electron', 'main.cjs'))).toBe(true);
    const src = read('electron/main.cjs');
    expect(src).toContain("path.join(__dirname, '..', 'dist')");
    // v1.0.31: the port is PINNED (17843–17845, fallback 0) so the
    // origin — and localStorage — is stable across launches; the old
    // listen(0) random port wiped the saved login every restart.
    expect(src).toContain("server.listen(port, '127.0.0.1'");
    expect(src).toContain('win.loadURL(url)');
    expect(src).not.toContain('loadFile');
  });

  it('main process is secure: context isolation on, no node integration, sandboxed', () => {
    const src = read('electron/main.cjs');
    expect(src).toContain('contextIsolation: true');
    expect(src).toContain('nodeIntegration: false');
    expect(src).toContain('sandbox: true');
    expect(src).toContain('autoHideMenuBar: true');
    expect(src).toContain("Menu.setApplicationMenu(null)");
  });

  it('preload exists and exposes only read-only facts + the narrow updater API', () => {
    expect(existsSync(path.join(process.cwd(), 'electron', 'preload.cjs'))).toBe(true);
    const src = read('electron/preload.cjs');
    expect(src).toContain('contextBridge.exposeInMainWorld');
    expect(src).toContain("'vidoraDesktop'");
    expect(src).toContain('isDesktop: true');
    // v1.0.13 (BUG-CF-076): the updater bridge uses invoke/on only —
    // the raw ipcRenderer object is never exposed to the page.
    // Phase 6 (v1.0.21): exactly ONE ipcRenderer.send exists — the
    // fire-and-forget frame stream ('vidora:ffmpeg-frame').
    expect(src).toContain("ipcRenderer.invoke('vidora:update-check')");
    expect(src).toContain("ipcRenderer.on('vidora:update-event'");
    expect(src).toContain("ipcRenderer.send('vidora:ffmpeg-frame'");
    // v1.0.35: +3 window-control sends (minimise/maximise/close).
    expect(src.split('ipcRenderer.send(').length - 1).toBe(4);
    expect(src).toContain("ipcRenderer.send('vidora:window-minimise')");
    expect(src).toContain("ipcRenderer.send('vidora:window-maximise')");
    expect(src).toContain("ipcRenderer.send('vidora:window-close')");
    expect(src).not.toContain('ipcRenderer:');
    expect(src).not.toContain("require('node:");
    expect(src).not.toContain('nodeIntegration');
  });

  it('icon generator exists and embeds the Vexora logo PNG', () => {
    expect(existsSync(path.join(process.cwd(), 'scripts', 'make-icon.mjs'))).toBe(true);
    const src = read('scripts/make-icon.mjs');
    expect(src).toContain('PNG_BASE64');
    expect(src).toContain('build/icon.ico');
    expect(src).toContain('build/icon.png');
    expect(pkg.scripts?.['dist:win']).toContain('node scripts/make-icon.mjs');
  });

  it('HelpCenter says what is new in v1.0.35', () => {
    const src = read('src/components/HelpCenter.tsx');
    expect(src).toContain('What’s new in v1.0.35');
    expect(src).toContain('Vexora-Setup-1.0.35.exe');
  });

  it('ffmpeg-static is an optionalDependency (its install download must never fail npm ci)', () => {
    const raw = read('package.json');
    const full = JSON.parse(raw) as { optionalDependencies?: Record<string, string>; dependencies?: Record<string, string> };
    expect(full.optionalDependencies?.['ffmpeg-static']).toMatch(/^\^5\./);
    expect(full.dependencies?.['ffmpeg-static']).toBeUndefined();
  });

  it('extraResources bundles the ffmpeg binary into the installed app', () => {
    const resources = (pkg as { build?: { extraResources?: { filter?: string[]; from?: string; to?: string }[] } }).build?.extraResources ?? [];
    const entry = resources.find((r) => r.from === 'node_modules/ffmpeg-static' && r.to === 'ffmpeg');
    expect(entry).toBeDefined();
    expect(entry?.filter).toContain('ffmpeg.exe');
    expect(entry?.filter).toContain('ffmpeg');
  });

  it('main process + preload expose the native export bridge', () => {
    const main = read('electron/main.cjs');
    expect(main).toContain('vidora:ffmpeg-probe');
    expect(main).toContain('vidora:ffmpeg-start');
    expect(main).toContain('vidora:ffmpeg-finish');
    expect(main).toContain('vidora:ffmpeg-cancel');
    expect(main).toContain('vidora:ffmpeg-transcode-audio');
    expect(main).toContain('before-quit');
    const preload = read('electron/preload.cjs');
    expect(preload).toContain('nativeExport');
    expect(preload).toContain('vidora:ffmpeg-frame');
  });

  it('CHANGELOG has the v1.0.13 entry', () => {
    const src = read('CHANGELOG.md');
    expect(src).toContain('## [1.0.13]');
    expect(src).toContain('Vidora-Setup-1.0.13.exe');
  });
});
