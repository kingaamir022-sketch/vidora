/**
 * v1.0.41 — live-check round (P20). Pins the surfaces aligned to the
 * live CapCut Web check of 2026-12-13
 * (docs/reference/capcut/LIVE-CHECK-2026-12-13.md), with desktop
 * evidence winning conflicts: login order/heading/footer, Export
 * drawer + honest Coming soon labels, Export settings fields +
 * Quality tiers + resolution subtexts (desktop Bit rate/Codec kept),
 * font dropdown (Vexora preset, flat list, Commercial use toggle,
 * no search, no AI fonts button), Audio sections (no Trending),
 * timeline tooltips + selected-only Download clip, Settings tabs
 * unchanged (web account settings NOT adopted), version pins.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import { APP_VERSION } from '../lib/updater';
import { EXPORT_FPS, EXPORT_RESOLUTIONS, qualityBitrate } from '../lib/exportEngine';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');
/** Source with comments removed, so evidence notes don't count as UI. */
const ui = (p: string) =>
  read(p)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

const inOrder = (src: string, labels: string[]) => {
  const at = labels.map((label) => src.indexOf(label));
  expect(at.every((i) => i >= 0), labels.join(' | ')).toBe(true);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
};

describe('v1.0.41 login (live web order; desktop exact still NEEDS USER SCREENSHOT)', () => {
  const auth = ui('src/components/AuthDialog.tsx');

  it('methods are Google, email, TikTok, Facebook, Continue with Vexora Mobile — in that order', () => {
    inOrder(auth, [
      'Continue with Google',
      'Continue with email',
      'Continue with TikTok',
      'Continue with Facebook',
      'Continue with Vexora Mobile',
    ]);
    expect(auth).not.toContain('Use QR code');
    expect(auth).not.toContain('Continue with CapCut Mobile');
  });

  it('heading, subheading and Terms footer match the live check (name original)', () => {
    expect(auth).toContain('Welcome to Vexora');
    expect(auth).toContain('Sign up to unlock all features');
    expect(auth).toContain('By clicking Continue, you accept our Terms of Service and Privacy Policy.');
  });
});

describe('v1.0.41 Export drawer (live web, honest Coming soon)', () => {
  const menu = ui('src/components/ExportMenu.tsx');

  it('entries: Share for review, Share as presentation, Share on social grid, Download', () => {
    inOrder(menu, ['Share for review', 'Share as presentation', 'Share on social']);
    inOrder(menu, [
      'TikTok',
      'TikTok Ads Manager',
      'YouTube',
      'YouTube Shorts',
      'Facebook Page',
      'Instagram Reels',
      'Free Schedule',
    ]);
    expect(menu.indexOf('Download')).toBeGreaterThan(menu.indexOf('Free Schedule'));
  });

  it('share/social entries carry visible Coming soon labels and post nothing', () => {
    expect(menu).toContain('Coming soon');
    expect(menu).toContain('needs a connected account and a server — coming soon');
    expect(menu).toContain('Nothing was posted or shared');
    // Download is the real path into Export settings.
    expect(menu).toContain("setExportTab('download')");
    expect(menu).toContain('setExportOpen(true)');
  });
});

describe('v1.0.41 Export settings (live web fields + desktop Bit rate/Codec)', () => {
  const panel = ui('src/components/ExportPanel.tsx');

  it('fields in order: Video cover, Title (desktop, supersedes web Name v1.0.41), Destination, Resolution, Quality, Frame rate, Format, Bit rate, Codec', () => {
    inOrder(panel, [
      'Video cover',
      'aria-label="Title"',
      'Destination',
      'aria-label="Resolution"',
      'aria-label="Quality"',
      'aria-label="Frame rate"',
      'aria-label="Format"',
      'aria-label="Bit rate"',
      'aria-label="Codec"',
    ]);
    expect(panel).toContain('Export settings');
  });

  it('Resolution is 360p–4k plus desktop 8K, with the live recommended subtexts', () => {
    expect([...EXPORT_RESOLUTIONS]).toEqual([360, 480, 720, 1080, 1440, 2160, 4320]);
    for (const label of ['8K', '4k', '2k', '1080p (Recommended on TikTok)', '720p (Recommended on TikTok Ads Manager)']) {
      expect(panel).toContain(label);
    }
  });

  it('Quality tiers are High quality / Recommended quality / Fast exporting and really drive the encoder', () => {
    inOrder(panel, ['High quality', 'Recommended quality', 'Fast exporting']);
    // Synced with the desktop Bit rate tiers instead of being dead.
    expect(panel).toContain("fast: 'lower'");
    expect(panel).toContain("recommended: 'recommended'");
    expect(panel).toContain("high: 'higher'");
    expect(qualityBitrate('fast', 1080)).toBeLessThan(qualityBitrate('recommended', 1080));
    expect(qualityBitrate('recommended', 1080)).toBeLessThan(qualityBitrate('high', 1080));
    expect(qualityBitrate('fast', 1080)).toBe(4_000_000);
    expect(qualityBitrate('high', 1080)).toBe(12_800_000);
  });

  it('Frame rate is 24/25/30/50/60 and Format is MP4/MOV; desktop Bit rate + Codec kept', () => {
    expect([...EXPORT_FPS]).toEqual([24, 25, 30, 50, 60]);
    expect(panel).toContain('>MP4</option>');
    expect(panel).toContain('>MOV</option>');
    for (const label of ['Lower', 'Recommended', 'Higher', 'Custom', 'Kbps', 'H.264', 'HEVC (H.265)', 'AV1']) {
      expect(panel).toContain(label);
    }
  });
});

describe('v1.0.41 font dropdown (live web shape, original catalogue)', () => {
  const props = ui('src/components/PropertiesPanel.tsx');
  const text = ui('src/components/TextPanel.tsx');

  it('flat list under "Vexora preset" with a Commercial use toggle footer and no search', () => {
    expect(props).toContain('role="listbox"');
    expect(props).toContain('aria-label="Font family"');
    expect(props).toContain('Vexora preset');
    expect(props).toContain('FONT_CATALOG.map');
    expect(props).toContain('role="option"');
    expect(props).toContain('Commercial use');
    expect(props).toContain('role="switch"');
    expect(props).toContain('aria-label="Commercial use"');
    const dropdown = props.slice(props.indexOf('role="listbox"'), props.indexOf('Upload a custom font'));
    expect(dropdown).not.toContain('Search');
    expect(dropdown).not.toContain('AI fonts');
    expect(props).not.toContain('CapCut preset');
  });

  it('Text gallery heading is "Vexora preset" too', () => {
    expect(text).toContain('Vexora preset');
    expect(text).not.toContain('CapCut preset');
  });
});

describe('v1.0.41 Audio (live web sections; Trending omitted honestly)', () => {
  const audio = ui('src/components/AudioPanel.tsx');

  it('Music / Sound effects tabs with search, chips, Favorites, Categories, Recommended', () => {
    for (const label of ['Music', 'Sound effects', 'Search music', 'Search sound effects', 'Favorites', 'Categories', 'Recommended']) {
      expect(audio).toContain(label);
    }
  });

  it('SFX sections are All/Favorites/Recommended/Social/Transition/Whoosh/Cartoon/Click/Bubble/Animal/Game/Meme — no Trending', () => {
    const start = audio.indexOf('SFX_SECTIONS');
    const slice = audio.slice(start, audio.indexOf('];', start));
    const labels = [...slice.matchAll(/label: '([^']+)'/g)].map((m) => m[1]);
    expect(labels).toEqual([
      'All',
      'Favorites',
      'Recommended',
      'Social',
      'Transition',
      'Whoosh',
      'Cartoon',
      'Click',
      'Bubble',
      'Animal',
      'Game',
      'Meme',
    ]);
    expect(audio).not.toContain('Trending');
  });
});

describe('v1.0.41 timeline toolbar (live web tooltips, desktop volume binding kept)', () => {
  const shell = ui('src/components/TimelineShell.tsx');

  it('tooltips: Split Ctrl B, Turn off Attach N, Zoom out/in Ctrl -/+, Full screen Shift Ctrl F, Hide/Show timeline', () => {
    for (const title of [
      'title="Split (Ctrl B)"',
      "'Turn off Attach (N)'",
      'title="Zoom out (Ctrl -)"',
      'title="Zoom in (Ctrl +)"',
      'title="Full screen (Shift Ctrl F)"',
      'title="Hide timeline"',
      'title="Show timeline"',
    ]) {
      expect(shell).toContain(title);
    }
    // Desktop binds Ctrl+. to volume, so Hide timeline carries no
    // Ctrl+. tooltip even though the web toolbar shows one.
    expect(shell).not.toContain('Hide timeline (Ctrl .)');
  });

  it('Download clip appears only when a clip is selected', () => {
    const at = shell.indexOf('title="Download clip"');
    expect(at).toBeGreaterThan(0);
    expect(shell.slice(Math.max(0, at - 200), at)).toContain('{selectedClip && (');
  });
});

describe('v1.0.41 Settings unchanged (desktop wins over web account settings)', () => {
  it('tabs stay General, Draft, Performance, Version, Shortcuts — web tabs not adopted', () => {
    const settings = ui('src/components/SettingsDialog.tsx');
    inOrder(settings, ["id: 'general'", "id: 'draft'", "id: 'performance'", "id: 'version'", "id: 'shortcuts'"]);
    expect(settings).not.toContain('Account information');
    expect(settings).not.toContain('Deactivate account');
  });
});

describe('v1.0.41 version pins', () => {
  it('version pins agree on 1.0.44', () => {
    expect(pkg.version).toBe('1.0.44');
    expect(APP_VERSION).toBe('1.0.44');
    expect(read('src/components/HelpCenter.tsx')).toContain('What’s new in v1.0.44');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.44'");
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.44');
    expect(read('CHANGELOG.md')).toContain('## [1.0.41]');
  });
});
