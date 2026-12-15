import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION } from '../lib/updater';

/**
 * v1.0.26 — new ultra-level logo/icon + owner name (user order 2026-12-09:
 * "ek best ur ultra level ka logo ur icon bi bna kar lagao ur owner ka
 * name bi add Muhammad Aamir"). Final round same day: app renamed
 * Vidora -> Vexora (display name only) and the final logo artwork
 * supplied by the owner (generated via ChatGPT at the owner's
 * request; neon violet/blue glass V + play triangle on black) is
 * embedded as PNG base64 in every logo slot. Owner name in the Home
 * footer, Help Center About, and the owner panel. Addenda same day:
 * all tiles fixed to CapCut-style picture previews (tileScene).
 */

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');
const pkg = JSON.parse(read('package.json')) as {
  version: string;
  author?: string;
  build?: { appId?: string; productName?: string; artifactName?: string; copyright?: string; publish?: { repo?: string } };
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
    // v1.0.44: scene art still used, rendered on idle via DeferredSceneImg
    expect(read('src/components/Dashboard.tsx')).toContain('DeferredSceneImg seed={p.id}');
    expect(read('src/components/DeferredSceneImg.tsx')).toContain('tileSceneDataUrl(seed');
    expect(read('src/components/Dashboard.tsx')).not.toContain('gradientFor');
  });

  it('sticker rows interleave base designs', () => {
    expect(read('src/components/StickersPanel.tsx')).toContain('interleave base designs');
  });

  it('scene generator is original procedural code with 7 realistic scene kinds', () => {
    const src = read('src/lib/realScene.ts');
    for (const kind of ['valley', 'cityNight', 'ocean', 'mist', 'neon', 'desert', 'forest']) expect(src).toContain(`'${kind}'`);
  });
});

describe('v1.0.26 logo + owner name', () => {
  it('version pins agree on 1.0.44', () => {
    expect(pkg.version).toBe('1.0.44');
    expect(APP_VERSION).toBe('1.0.44');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.44'");
  });

  it('every logo slot embeds the owner-supplied Vexora artwork', () => {
    for (const f of LOGO_FILES) {
      expect(existsSync(path.join(process.cwd(), f)), f).toBe(true);
      const svg = read(f);
      expect(svg, f).toContain('Vexora — Create. Cut. Shine.');
      expect(svg, f).toContain('data:image/png;base64,');
      expect(svg, f).toContain('Muhammad Aamir');
      expect(svg, f).not.toContain('Vidora');
    }
  });

  it('rename is display-only: appId, repo and keys unchanged', () => {
    expect(pkg.build?.productName).toBe('Vexora');
    expect(pkg.build?.artifactName).toBe('Vexora-Setup-${version}.${ext}');
    expect(pkg.build?.appId).toBe('com.vidora.app');
    expect(pkg.build?.publish?.repo).toBe('vidora');
    expect(read('index.html')).toContain('<title>Vexora — Create. Cut. Shine.</title>');
    expect(read('src/components/TopBar.tsx')).toContain('alt="Vexora logo"');
    // Internal identifiers / storage keys keep the old name on purpose.
    expect(read('src/schema/project.ts')).toContain('VidoraProject');
    expect(read('src/lib/i18n.ts')).toContain("'vidora.locale.v1'");
    expect(read('src/lib/auth.ts')).toContain("'VIDORA-'");
  });

  it('logo.svg keeps the width/height convention build-assets rewrites', () => {
    expect(read('public/logo.svg')).toContain('width="96" height="96"');
    expect(read('public/favicon.svg')).toContain('width="32" height="32"');
  });

  it('wordmark carries the name and tagline', () => {
    const svg = read('public/wordmark.svg');
    expect(svg).toContain('>Vexora</text>');
    expect(svg).toContain('CREATE. CUT. SHINE.');
  });

  it('desktop icon script embeds the new art', () => {
    const script = read('scripts/make-icon.mjs');
    expect(script).toContain('Vexora desktop icon generator');
    expect(script).toContain('Muhammad Aamir');
    const b64 = script.match(/const PNG_BASE64 = `([^`]+)`;/)?.[1] ?? '';
    expect(b64.length).toBeGreaterThan(10000);
    // PNG magic bytes.
    expect(Buffer.from(b64.slice(0, 16), 'base64').subarray(1, 4).toString()).toBe('PNG');
  });

  it('owner name Muhammad Aamir shows in the three places, gated to the owner account on Home/Help (v1.0.36)', () => {
    // v1.0.32: the owner panel moved out of the dialog into its own
    // OwnerPanel component (rendered inside the dialog for the owner
    // AND from the sidebar Owner entry), so the name lives there now.
    expect(read('src/components/Dashboard.tsx')).toContain("accountUser?.isOwner ? ' · Owner: Muhammad Aamir' : ''");
    expect(read('src/components/HelpCenter.tsx')).toContain("currentUser()?.isOwner ? ' Owner: Muhammad Aamir.' : ''");
    expect(read('src/components/OwnerPanel.tsx')).toContain('Owner: Muhammad Aamir');
    expect(read('src/components/AuthDialog.tsx')).toContain('{user.isOwner && <OwnerPanel user={user} />}');
  });

  it('package.json author + builder copyright name the owner', () => {
    expect(pkg.author).toBe('Muhammad Aamir');
    expect(pkg.build?.copyright).toContain('Muhammad Aamir');
  });

  it('HelpCenter carries no internal release notes or installer claims (v1.0.36)', () => {
    const src = read('src/components/HelpCenter.tsx');
    expect(src).not.toContain('WHATS_NEW');
    expect(src).not.toContain('Vexora-Setup-');
  });
});
