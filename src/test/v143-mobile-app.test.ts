import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  isMobileWidth,
  MOBILE_AI_TOOLS,
  MOBILE_EDITOR_TOOLS,
  MOBILE_MAX_WIDTH,
  MOBILE_TABS,
} from '../lib/mobile';
import { APP_VERSION } from '../lib/updater';
import pkg from '../../package.json';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('v1.0.46 mobile shell', () => {
  it('activates at phone widths only, desktop unchanged', () => {
    expect(isMobileWidth(390)).toBe(true);
    expect(isMobileWidth(MOBILE_MAX_WIDTH)).toBe(true);
    expect(isMobileWidth(1280)).toBe(false);
    expect(isMobileWidth(1920)).toBe(false);
  });

  it('bottom tabs are Home/Templates/Create/Projects/Me', () => {
    expect([...MOBILE_TABS]).toEqual(['Home', 'Templates', 'Create', 'Projects', 'Me']);
  });

  it('editor tool rail order matches evidenced mobile order', () => {
    expect([...MOBILE_EDITOR_TOOLS]).toEqual([
      'Edit', 'Audio', 'Text', 'Stickers', 'Effects', 'Transitions',
      'Filters', 'Captions', 'Animation', 'Adjust', 'Media', 'Templates',
    ]);
  });

  it('AI tools row matches desktop home six', () => {
    expect(MOBILE_AI_TOOLS).toHaveLength(6);
    expect(MOBILE_AI_TOOLS[0]).toBe('AI video');
  });

  it('mobile shell reuses account, templates, plans, JazzCash, owner panel', () => {
    const src = read('src/components/MobileShell.tsx');
    for (const needle of [
      'AuthDialog', 'OwnerPanel', 'useTemplate', 'createProject',
      'loadOwnerState', 'submitPayment', 'New project', 'Use template',
      'Pay via Easypaisa/JazzCash/Bank', 'safe-area-inset-bottom',
    ]) {
      expect(src).toContain(needle);
    }
  });

  it('App routes mobile dashboard and editor, desktop paths intact', () => {
    const src = read('src/App.tsx');
    expect(src).toContain('MobileShell');
    expect(src).toContain('mobile-editor');
    expect(src).toContain('<Dashboard');
    expect(src).toContain('<TopBar');
    expect(src).toContain('MOBILE_EDITOR_TOOLS');
  });

  it('capacitor config keeps app id and name', () => {
    const src = read('capacitor.config.ts');
    expect(src).toContain("appId: 'com.vidora.app'");
    expect(src).toContain("appName: 'Vexora'");
    expect(src).toContain("webDir: 'dist'");
  });

  it('APK workflow builds installable artifact', () => {
    const src = read('.github/workflows/build-apk.yml');
    expect(src).toContain('assembleDebug');
    expect(src).toContain('Vexora-Mobile-1.0.46.apk');
    expect(src).toContain('cap sync android');
  });

  it('android version matches app version', () => {
    const gradle = read('android/app/build.gradle');
    expect(gradle).toContain('versionName "1.0.46"');
    expect(pkg.version).toBe('1.0.46');
    expect(APP_VERSION).toBe('1.0.46');
  });

  it('no third-party brand names in mobile shell', () => {
    const src = read('src/components/MobileShell.tsx') + read('src/lib/mobile.ts');
    for (const brand of ['CapCut', 'TikTok', 'Dreamina', 'Pippit', 'Seedance']) {
      expect(src).not.toContain(brand);
    }
  });
});
