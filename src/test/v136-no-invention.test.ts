/**
 * v1.0.36 — no-invention round (P18). Pins the evidence-aligned
 * surfaces: login method order with no Apple / no phone, Settings
 * tabs, Export fields with no queue UI / no .vidora package, Audio
 * tabs, official Plans pricing, flat font list with Commercial Use /
 * My Favorites, and no fake model versions or notifications.
 * Evidence: audit/capcut-fix/v136/EVIDENCE-WEB.md.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import { APP_VERSION } from '../lib/updater';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');
/** Source with comments removed, so removal notes don't count as UI. */
const ui = (p: string) =>
  read(p)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

describe('v1.0.36 login (official web order; desktop order NEEDS USER SCREENSHOT)', () => {
  const auth = ui('src/components/AuthDialog.tsx');

  it('methods are Google, email, TikTok, Facebook, Vexora Mobile — in that order (v1.0.40 live check)', () => {
    const order = [
      'Continue with Google',
      'Continue with email',
      'Continue with TikTok',
      'Continue with Facebook',
      'Continue with Vexora Mobile',
    ].map((label) => auth.indexOf(label));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(auth).toContain('Welcome to Vexora');
    expect(auth).toContain('Sign up to unlock all features');
  });

  it('no Apple sign-in and no phone sign-in / demo code', () => {
    expect(auth).not.toContain('Apple');
    expect(auth.toLowerCase()).not.toContain('phone');
    expect(auth.toLowerCase()).not.toContain('demo code');
  });
});

describe('v1.0.36 Settings tabs (official help labels)', () => {
  const settings = ui('src/components/SettingsDialog.tsx');

  it('tabs are General, Draft, Performance, Version, Shortcuts — no Project tab', () => {
    const order = ["id: 'general'", "id: 'draft'", "id: 'performance'", "id: 'version'", "id: 'shortcuts'"].map(
      (id) => settings.indexOf(id),
    );
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(settings).not.toContain("id: 'project'");
  });

  it('evidenced rows only: Language, Draft Cache Size/Clear Cache, Proxy, hardware encoding/decoding, Check for updates', () => {
    for (const label of [
      'Cache Size',
      'Clear Cache',
      'Proxy',
      'Hardware-accelerated encoding',
      'Hardware-accelerated decoding',
    ]) {
      expect(settings).toContain(label);
    }
    expect(settings).toContain('<UpdatesPanel />');
    expect(ui('src/components/UpdatesPanel.tsx')).toContain('Check for updates');
    for (const invented of ['Auto-render', 'Audio buffer', 'Proxy resolution', 'Reset all']) {
      expect(settings).not.toContain(invented);
    }
  });
});

describe('v1.0.36 Export (evidenced desktop fields)', () => {
  const panel = ui('src/components/ExportPanel.tsx');
  const menu = ui('src/components/ExportMenu.tsx');

  it('fields: Name, Destination, Resolution, Frame rate, Bit rate, Codec, Format, Export audio', () => {
    for (const label of ['Name', 'Destination', 'Resolution', 'Frame rate', 'Bit rate', 'Codec', 'Format', 'Export audio']) {
      expect(panel).toContain(label);
    }
    for (const option of ['Lower', 'Recommended', 'Higher', 'Custom', 'Kbps', 'H.264', 'HEVC (H.265)', 'MP4', 'MOV', 'MP3', 'WAV', 'FLAC']) {
      expect(panel).toContain(option);
    }
  });

  it('no queue UI, no .vidora package, no invented kinds; share entries are live-web evidenced with honest Coming soon labels (v1.0.40)', () => {
    for (const invented of ['Export queue', '.vidora', 'More export kinds']) {
      expect(panel).not.toContain(invented);
      expect(menu).not.toContain(invented);
    }
    // LIVE-CHECK-2026-12-13 (live CapCut Web, signed in): the Export
    // drawer really has these entries; without connected accounts /
    // a server they must carry visible Coming soon labels and say
    // nothing was posted or shared.
    for (const entry of ['Share for review', 'Share as presentation', 'Share on social', 'TikTok', 'TikTok Ads Manager', 'YouTube', 'YouTube Shorts', 'Facebook Page', 'Instagram Reels', 'Free Schedule', 'Download']) {
      expect(menu).toContain(entry);
    }
    expect(menu).toContain('Coming soon');
    expect(menu).toContain('Nothing was posted or shared');
    expect(menu).toContain('Export');
  });
});

describe('v1.0.36 Audio tab (Music / Sound effects)', () => {
  const audio = ui('src/components/AudioPanel.tsx');

  it('Music and Sound effects tabs with Favorites, Categories, Recommended', () => {
    for (const label of ['Music', 'Sound effects', 'Favorites', 'Categories', 'Recommended', 'View all']) {
      expect(audio).toContain(label);
    }
  });

  it('no invented AI music / AI sound effects / Tools sections', () => {
    for (const invented of ['AI music', 'AI sound effects', 'Your imported audio', 'Open mixer', 'Cut at beats']) {
      expect(audio).not.toContain(invented);
    }
  });
});

describe('v1.0.36 Plans (official pricing display)', () => {
  const auth = ui('src/components/AuthDialog.tsx');

  it('Free $0, Pro $19.99/month, Ultra $79/month, Team $12.49/month per seat', () => {
    for (const price of ['$0', '$19.99/month', '$79/month', '$12.49/month per seat']) {
      expect(auth).toContain(price);
    }
    for (const line of [
      'Start for free with the basics you need to create.',
      '1200 monthly AI credits',
      '8645 monthly AI credits',
      'All premium templates',
      '1 TB of space storage',
      'Join Pro',
    ]) {
      expect(auth).toContain(line);
    }
  });
});

describe('v1.0.36 fonts (flat list, Commercial Use, My Favorites)', () => {
  it('PropertiesPanel dropdown is flat — no invented category groupings', () => {
    const props = ui('src/components/PropertiesPanel.tsx');
    expect(props).not.toContain('FONT_CATEGORIES');
    expect(props).not.toContain('fontsByCategory');
    expect(props).toContain('FONT_CATALOG.map');
    expect(props).toContain('My Favorites');
    expect(props).toContain('Commercial Use');
  });

  it('Text tab gallery has search, Commercial Use filter and My Favorites', () => {
    const text = ui('src/components/TextPanel.tsx');
    expect(text).toContain('Commercial Use');
    expect(text).toContain('My Favorites');
    expect(text).toContain('Search fonts');
  });
});

describe('v1.0.36 no fake model versions or notifications', () => {
  it('studios and home carry no invented model versions or promo notices (SUPERSEDED v1.0.40 P21: evidenced model slots carry Vexora-original names)', () => {
    const studios = ui('src/components/home/AIStudios.tsx');
    const dash = ui('src/components/Dashboard.tsx');
    for (const fake of [
      'Seedance',
      'Seedream',
      'HappyWan',
      'Image 2.0',
      'Voice 1.5',
      'Creator Week',
      'free all week',
      'sharper motion',
      'Included in this build',
    ]) {
      expect(studios).not.toContain(fake);
      expect(dash).not.toContain(fake);
    }
  });

  it('no "Included in this build" wording anywhere in components', () => {
    for (const file of [
      'src/components/AIAvatarPanel.tsx',
      'src/components/FeatureUsageDialog.tsx',
      'src/components/PanelShell.tsx',
      'src/components/TopBar.tsx',
    ]) {
      expect(read(file)).not.toContain('Included in this build');
      expect(read(file)).not.toContain('included in this build');
    }
  });
});

describe('v1.0.36 version', () => {
  it('version pins agree on 1.0.40', () => {
    expect(pkg.version).toBe('1.0.40');
    expect(APP_VERSION).toBe('1.0.40');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.40'");
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.40');
    const help = read('src/components/HelpCenter.tsx');
    expect(help).toContain('What’s new in v1.0.40');
    expect(help).not.toContain('Vexora-Setup-');
  });
});
