import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION } from '../lib/updater';

/**
 * v1.0.26 — new ultra-level logo/icon + owner name (user order 2026-12-09:
 * "ek best ur ultra level ka logo ur icon bi bna kar lagao ur owner ka
 * name bi add Muhammad Aamir"). Original SVG artwork: bold geometric V
 * fused with a play triangle and a shine sparkle on a deep-violet to
 * cyan glass tile. Applied to every logo slot; owner name in the Home
 * footer, Help Center About, and the owner panel. Addenda same day:
 * all tiles fixed to CapCut-style picture previews (tileScene).
 */

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');
const pkg = JSON.parse(read('package.json')) as {
  version: string;
  author?: string;
  build?: { copyright?: string };
};

const LOGO_FILES = [
  'public/logo.svg',
  'public/logo-dark.svg',
  'public/logo-light.svg',
  'public/favicon.svg',
  'public/wordmark.svg',
  'public/splash.svg',
  'public/icons/icon-16.svg',
  'public/icons/icon-32.svg',
  'public/icons/icon-48.svg',
  'public/icons/icon-192.svg',
  'public/icons/icon-512.svg',
];

describe('v1.0.26 tiles (CapCut-style picture previews)', () => {
  it('no test-gradient / big-circle thumbnail code remains', () => {
    const glsl = read('src/lib/glsl.ts');
    expect(glsl).not.toContain('makeTestGradient');
    expect(glsl).not.toContain('glslThumbnail');
    expect(read('src/components/EffectsPanel.tsx')).not.toContain('glslThumbnail');
  });

  it('effects, filters and transitions render scenes through the real effect', () => {
    expect(read('src/components/EffectsPanel.tsx')).toContain('tileSceneCanvas(def.id');
    expect(read('src/components/EffectsPanel.tsx')).toContain('renderGlslFrame');
    expect(read('src/components/FiltersPanel.tsx')).toContain('tileSceneCanvas(lut.id');
    expect(read('src/components/TransitionsPanel.tsx')).toContain('tileSceneCanvas(`${type}-from`');
    expect(read('src/lib/lut.ts')).toContain('tileSceneCanvas(lut.id');
  });

  it('music covers and project cards use scene art, not flat colour/letter tiles', () => {
    expect(read('src/components/AudioPanel.tsx')).toContain('tileSceneDataUrl(id');
    expect(read('src/components/AudioPanel.tsx')).not.toContain('swatchFor');
    expect(read('src/components/Dashboard.tsx')).toContain('tileSceneDataUrl(p.id');
    expect(read('src/components/Dashboard.tsx')).not.toContain('gradientFor');
  });

  it('sticker rows interleave base designs', () => {
    expect(read('src/components/StickersPanel.tsx')).toContain('interleave base designs');
  });

  it('scene generator is original procedural code with 4 scene kinds', () => {
    const src = read('src/lib/tileScene.ts');
    for (const kind of ['landscape', 'portrait', 'city', 'beach']) expect(src).toContain(`function ${kind}`);
  });
});

describe('v1.0.26 logo + owner name', () => {
  it('version pins agree on 1.0.26', () => {
    expect(pkg.version).toBe('1.0.26');
    expect(APP_VERSION).toBe('1.0.26');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.26'");
  });

  it('every logo slot carries the new original mark', () => {
    for (const f of LOGO_FILES) {
      expect(existsSync(path.join(process.cwd(), f)), f).toBe(true);
      const svg = read(f);
      // The v1.0.26 mark: geometric V + play triangle + shine sparkle.
      expect(svg, f).toContain('M24 24 H40 L48 55.5 L56 24 H72 L48 76 Z');
      expect(svg, f).toContain('M44.8 34 L44.8 46 L54.2 40 Z');
      expect(svg, f).toContain('#5B21B6');
      expect(svg, f).toContain('#22D3EE');
    }
  });

  it('logo.svg keeps the width/height convention build-assets rewrites', () => {
    expect(read('public/logo.svg')).toContain('width="96" height="96"');
    expect(read('public/favicon.svg')).toContain('width="32" height="32"');
  });

  it('wordmark carries the name and tagline', () => {
    const svg = read('public/wordmark.svg');
    expect(svg).toContain('>Vidora</text>');
    expect(svg).toContain('CREATE. CUT. SHINE.');
  });

  it('desktop icon script embeds the new art', () => {
    const script = read('scripts/make-icon.mjs');
    expect(script).toContain('v1.0.26');
    expect(script).toContain('Owner: Muhammad Aamir');
    const b64 = script.match(/const PNG_BASE64 = `([^`]+)`;/)?.[1] ?? '';
    expect(b64.length).toBeGreaterThan(10000);
    // PNG magic bytes.
    expect(Buffer.from(b64.slice(0, 16), 'base64').subarray(1, 4).toString()).toBe('PNG');
  });

  it('owner name Muhammad Aamir shows in the three places', () => {
    expect(read('src/components/Dashboard.tsx')).toContain('Owner: Muhammad Aamir');
    expect(read('src/components/HelpCenter.tsx')).toContain('Owner: Muhammad Aamir');
    expect(read('src/components/AuthDialog.tsx')).toContain('Owner: Muhammad Aamir');
  });

  it('package.json author + builder copyright name the owner', () => {
    expect(pkg.author).toBe('Muhammad Aamir');
    expect(pkg.build?.copyright).toContain('Muhammad Aamir');
  });

  it('HelpCenter says what is new in v1.0.26', () => {
    const src = read('src/components/HelpCenter.tsx');
    expect(src).toContain('What’s new in v1.0.26');
    expect(src).toContain('Vidora-Setup-1.0.26.exe');
  });
});
