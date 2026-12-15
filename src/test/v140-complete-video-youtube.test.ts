import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION } from '../lib/updater';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');

describe('v1.0.41 complete video + YouTube desktop audit (P22)', () => {
  it('version pins agree on 1.0.45', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    expect(pkg.version).toBe('1.0.45');
    expect(APP_VERSION).toBe('1.0.45');
    expect(read('src/components/HelpCenter.tsx')).toContain('What’s new in v1.0.45');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.45'");
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.45');
  });

  it('video: cream offer banner with countdown pill + BEST DEAL + Get offer', () => {
    const s = read('src/components/home/AIStudios.tsx');
    expect(s).toContain('BEST DEAL');
    expect(s).toContain('Get offer ↗');
    expect(s).toContain('#F7E8C3');
  });

  it('video: Create header Unlimited/Upgrade/Sign in', () => {
    const s = read('src/components/home/AIStudios.tsx');
    expect(s).toContain('Unlimited');
    expect(s).toContain('⚡ Upgrade');
    expect(s).toContain('>Sign in<');
  });

  it('video: Marketing Studio headline, placeholder, model, cards', () => {
    const s = read('src/components/home/AIStudios.tsx');
    expect(s).toContain('Make a hit with');
    expect(s).toContain('Describe your video. Example: Unbox the product and show it off in a 15-second video.');
    expect(s).toContain('Vexora Marketing');
    expect(s).toContain('My generations');
    expect(s).toContain('Video recreator');
    expect(s).toContain('Ready-to-list product images.');
  });

  it('video: Drama Popular features + serif better stories', () => {
    const s = read('src/components/home/AIStudios.tsx');
    expect(s).toContain('Popular features');
    expect(s).toContain('better stories');
  });

  it('video: home top-right help/feedback/settings', () => {
    const d = read('src/components/Dashboard.tsx');
    expect(d).toContain('aria-label="Help"');
    expect(d).toContain('aria-label="Send feedback"');
    expect(d).toContain('aria-label="Settings"');
  });

  it('youtube: editor labels Auto/Custom removal, Color picker, Strength/Shadow', () => {
    const s = read('src/components/PropertiesPanel.tsx');
    expect(s).toContain('Auto removal');
    expect(s).toContain('Custom removal');
    expect(s).toContain('aria-label="Color picker"');
    expect(s).toContain('Strength');
    expect(s).toContain('Shadow');
  });

  it('youtube: Jump out, Reduce noise, Normalize loudness', () => {
    const s = read('src/components/PropertiesPanel.tsx');
    expect(s).toContain("label: 'Jump out'");
    expect(s).toContain("toggle('Reduce noise'");
    expect(s).toContain('Normalize loudness');
  });

  it('youtube partA: Export Title + AAC, Settings Save to + Proxy Resolution, Create compound clip', () => {
    const e = read('src/components/ExportPanel.tsx');
    expect(e).toContain('aria-label="Title"');
    expect(e).toContain('<option value="aac">AAC</option>');
    const st = read('src/components/SettingsDialog.tsx');
    expect(st).toContain('Save to');
    expect(st).toContain('Proxy Resolution');
    expect(st).toContain('540P');
    expect(read('src/components/TimelineShell.tsx')).toContain('Create compound clip');
  });

  it('no third-party brand names as features in changed surfaces', () => {
    const s = (read('src/components/home/AIStudios.tsx') + read('src/components/Dashboard.tsx')).split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join('\n');
    for (const brand of ['Dreamina', 'Pippit', 'Seedance', 'HappyWan', 'ChatGPT']) {
      expect(s).not.toContain(brand);
    }
  });
});
