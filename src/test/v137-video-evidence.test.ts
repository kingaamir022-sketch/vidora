/**
 * v1.0.37 — Dec 13 video evidence round (P19). Pins only wording /
 * order actually observed in v20-v22 frames
 * (docs/reference/capcut/videos-2026-12-13/VIDEOS-2026-12-13.md).
 * Export dialog, Settings interior, login screen, font list and
 * CF-143 hover names were NOT shown and stay NEEDS-SCREENSHOT.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../lib/updater';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json')) as { version: string };

describe('v1.0.37 Details panel (v20 frames 001-013)', () => {
  const src = read('src/components/PropertiesPanel.tsx');
  const dl = src.slice(src.indexOf('<dl'), src.indexOf('</dl>'));

  it('rows in CapCut order with colon labels', () => {
    const rows = ['Name:', 'Path:', 'Imported media:', 'Arrange layers', 'Proxy:', 'Aspect ratio:', 'Resolution:'];
    const idx = rows.map((r) => dl.indexOf(r));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
  });

  it('evidenced values; superseded wording gone', () => {
    expect(dl).toContain('Stay in original location');
    expect(dl).toContain("arrangeLayers ? 'Turned on' : 'Turned off'");
    expect(dl).toContain("proxyEnabled ? 'Turned on' : 'Turned off'");
    expect(dl).toContain('>Adapted</dd>');
    expect(dl).toContain('detailsAspectLabel(aspectRatio)');
    expect(dl).not.toContain('Import material');
    expect(dl).not.toContain('Free layer');
    expect(dl).not.toContain('Keep in original place');
    // Aspect value has no "(16:9)" suffix any more (v20: just "Original").
    expect(dl).not.toContain('(${aspectRatio})');
  });

  it('inspector tab order Video/Audio/Speed/Animation/Adjust (v20 ~26s+)', () => {
    expect(src).toContain("return ['video', 'audio', 'speed', 'animation', 'adjust', 'stylez']");
  });
});

describe('v1.0.37 top bar (v20)', () => {
  const src = read('src/components/TopBar.tsx');

  it('"Unlock for -" pill before Share/Export, no bare "Pro" label', () => {
    expect(src).toContain('Unlock for -');
    expect(src.indexOf('Unlock for -')).toBeLessThan(src.indexOf('title="Share"'));
    expect(src).not.toContain('\n        Pro\n');
  });

  it('Auto saved with teal check, real time only', () => {
    expect(src).toContain('Auto saved: {lastSavedLabel}');
    expect(src).toContain('rounded-full bg-[#00D9D9]');
    expect(src).toContain('✓');
  });
});

describe('v1.0.37 Media panel + previewing (v20 frames 001-049)', () => {
  const media = read('src/components/MediaBrowser.tsx');
  const preview = read('src/components/PreviewArea.tsx');
  const store = read('src/store/projectStore.ts');

  it('empty Import card + three tool cards, exact wording, no descriptions', () => {
    expect(media).toContain('Drag and drop videos, photos, and audio files here');
    expect(media).toContain('No media? Create with these tools');
    for (const label of ['Generate', 'AI avatars', 'Record']) expect(media).toContain(`label: '${label}'`);
    expect(media).toContain('grid grid-cols-3');
    expect(media).not.toContain('— No media? Create with these tools —');
  });

  it('post-import Import/Record/sort/filter + All + Added + hover plus', () => {
    expect(media).toContain('aria-label="Sort media"');
    expect(media).toContain('aria-label="Filter media"');
    expect(media).toContain('>All</p>');
    expect(media).toContain('>Added</span>');
    expect(media).toContain('aria-label={`Add ${m.name} to timeline`}');
    expect(media).toContain('grid grid-cols-1 gap-2');
  });

  it('click previews, plus adds and clears preview; header wording exact', () => {
    expect(media).toContain('onClick={() => setPreviewingMediaId(m.id)}');
    expect(media).toContain('addMediaToTimeline(m.id); setPreviewingMediaId(null);');
    expect(store).toContain('previewingMediaId: string | null');
    expect(preview).toContain('Previewing — ${previewingMedia.kind}');
    expect(preview).toContain("'Player-Timeline 01'");
  });

  it('import lands previewing the first imported item, no invented note', () => {
    expect(media).toContain('setPreviewingMediaId(fresh[0].id)');
    expect(media).not.toContain('click one to add it to the timeline');
  });
});

describe('v1.0.37 Home (v21/v22)', () => {
  const src = read('src/components/Dashboard.tsx');

  it('six AI tiles in order with exact subtitles', () => {
    const tiles: [string, string][] = [
      ['AI video', 'Set ideas into motion'],
      ['AI image', 'Turn ideas into imagery'],
      ['Extend video', 'Seamlessly extend any clip'],
      ['AI edit', 'Edit clips by describing it'],
      ['Enhance quality', 'Get sharper results instantly'],
      ['AI remove', 'Remove anything unwanted'],
    ];
    const idx = tiles.map(([t]) => src.indexOf(`title: '${t}'`));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
    for (const [, sub] of tiles) expect(src).toContain(`sub: '${sub}'`);
    expect(src).toContain('lg:grid-cols-6');
    // CapCut model names never rendered; original pill in the slot.
    expect(src).not.toContain("badge: 'HappyWan'");
    expect(src).not.toContain('>HappyWan<');
    expect(src).not.toContain('Seedance 2.5');
    expect(src).toContain("badge: 'Vexora Video'");
  });

  it('creative suite order/titles/subtitles', () => {
    const cards = ['Video generation', 'Video Studio', 'Design Studio', 'AI ad maker'];
    const idx = cards.map((t) => src.indexOf(`title: '${t}'`));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
    expect(src).toContain("sub: 'Create sounds, voiceovers, dubbing, and more.'");
    expect(src).toContain("sub: 'Bring your imagination to life in the easiest way.'");
    expect(read('src/lib/i18n.ts')).toContain("'home.suite': 'AI-powered creative suite'");
    expect(read('src/lib/i18n.ts')).toContain("'home.createProject': 'Create project'");
  });

  it('sidebar order wording present (Sign in/Join Pro/Home/Templates/studios/More tools/Invite)', () => {
    const i18n = read('src/lib/i18n.ts');
    for (const s of ["'auth.signIn': 'Sign in'", "'nav.joinPro': 'Join Pro'", "'nav.invite': 'Invite friends'", "'nav.marketing': 'Marketing tools'"]) {
      expect(i18n).toContain(s);
    }
  });
});

describe('v1.0.37 honesty: not-shown surfaces stay NEEDS-SCREENSHOT', () => {
  it('PARITY keeps M-SETTINGS + X-EXPORT as NEEDS-SCREENSHOT and cites v20-v22', () => {
    const parity = read('docs/PARITY.md');
    expect(parity).toContain('VIDEOS-2026-12-13');
    const settings = parity.split('\n').find((l) => l.includes('(M-SETTINGS)'));
    const exp = parity.split('\n').find((l) => l.includes('(X-EXPORT)'));
    expect(settings).toContain('NEEDS-SCREENSHOT');
    expect(exp).toContain('NEEDS-SCREENSHOT');
  });

  it('evidence doc records what is NOT shown', () => {
    const doc = read('docs/reference/capcut/videos-2026-12-13/VIDEOS-2026-12-13.md');
    for (const s of ['Export dialog', 'Settings', 'Sign-in', 'font list', 'CF-143', 'NOT shown', 'Previewing — video', 'Stay in original location', 'Unlock for -']) {
      expect(doc).toContain(s);
    }
  });
});

describe('v1.0.37 official cross-check (Export AV1 + 8K)', () => {
  it('AV1 codec option with honest block; 8K resolution option', () => {
    const panel = read('src/components/ExportPanel.tsx');
    expect(panel).toContain('<option value="av1">AV1</option>');
    expect(panel).toContain('AV1 is not available in this build');
    expect(panel).toContain("'8K'");
    expect(read('src/lib/exportEngine.ts')).toContain('2160, 4320');
  });
});

describe('v1.0.37 version pins', () => {
  it('version pins agree on 1.0.40', () => {
    expect(pkg.version).toBe('1.0.40');
    expect(APP_VERSION).toBe('1.0.40');
    expect(read('src/components/HelpCenter.tsx')).toContain('What’s new in v1.0.40');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.40'");
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.40');
  });
});
