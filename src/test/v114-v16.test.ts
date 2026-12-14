import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');

describe('v1.0.14 v16 — Dreamina / Pippit-shape parity (BUG-CF-144…167)', () => {
  const src = () => read('src/components/home/AIStudios.tsx');
  const dash = () => read('src/components/Dashboard.tsx');

  it('CF-144: rail carries every v16 item in order, including Drama Studio and Canvases', () => {
    const s = src();
    for (const label of [
      'Create', 'Explore', 'Marketing Studio', 'Drama Studio', 'All studios',
      'AI Image', 'AI Video', 'Vexora Audio 1.5', 'Vexora Image 5.5', 'Video recreator', 'Canvas',
      'All tools', 'MCP & CLI', 'Assets & Elements', 'Generative sessions', 'Canvases',
    ]) {
      expect(s).toContain(`label: '${label}'`);
    }
  });

  it('CF-145: badges corrected — Canvas Pro, AI Audio New, Vexora Image New; Marketing / Influencer / Motion carry no badge', () => {
    const s = src();
    expect(s).toContain("{ badge: 'Hot', icon: '▦', id: 'canvas', label: 'Canvas' }");
    expect(s).toContain("{ badge: 'New', icon: '♪', id: 'ai-audio', label: 'Vexora Audio 1.5' }");
    expect(s).toContain("{ badge: 'New', icon: '🖼', id: 'vidora-image', label: 'Vexora Image 5.5' }");
    expect(s).toContain("{ icon: '🛒', id: 'marketing', label: 'Marketing Studio' }");
    expect(s).toContain("label: 'Influencer Studio'");
    expect(s).toContain("label: 'Motion Studio'");
    expect(s).not.toContain("badge: 'Beta'");
  });

  it('CF-146/150: every rail item maps to its own view; the shell renders all eight new pages', () => {
    const s = src();
    for (const v of ['drama', 'influencer', 'motion', 'recreator', 'all-tools', 'assets', 'sessions', 'canvases']) {
      expect(s).toContain(`onNavigate('${v}')`);
      expect(s).toContain(`| '${v}'`);
      expect(s).toContain(`view === '${v}'`);
    }
    expect(s).toContain('<DramaStudioPage onNavigate={navigate} />');
    expect(s).toContain('<InfluencerStudioPage onNavigate={navigate} />');
    expect(s).toContain('<MotionStudioPage onNavigate={navigate} />');
    expect(s).toContain('<RecreatorPage onNavigate={navigate} />');
    expect(s).toContain('<AllToolsPage onNavigate={navigate} />');
    expect(s).toContain('<AssetsPage onNavigate={navigate} />');
    expect(s).toContain('<SessionsPage onNavigate={navigate} />');
    expect(s).toContain('<CanvasesPage onNavigate={navigate} />');
  });

  it('CF-147: CreatePage syncs tab/prompt props when they change while already on Create', () => {
    const s = src();
    expect(s).toContain('if (initialTab) setTab(initialTab as CreateTab)');
    expect(s).toContain('if (initialPrompt) setPrompt(initialPrompt)');
  });

  it('CF-148: rail highlight follows the active item, not a fixed Create tab', () => {
    const s = src();
    expect(s).toContain("active === it.id ? 'bg-[#242424] font-medium text-white'");
  });

  it('CF-149: gated empty states show the sign-in prompt instead of faking a list', () => {
    const s = src();
    expect(s).toContain('Sign in to start creating');
    expect(s).not.toContain('Vexora has no accounts yet');
    expect(s).toContain('GatedEmptyState');
  });

  it('CF-152: no fake promo offers banner on Create (v1.0.36 invented-UI removal)', () => {
    const s = src();
    expect(s).not.toContain('CreatePromoBanner');
    expect(s).not.toContain('Creator Week');
    expect(s).not.toContain('Vexora Voice 1.5');
    expect(s).not.toContain('no credits');
  });

  it('CF-153: dark pages carry the product header — name + tagline + avatar, no fake pills/notifications', () => {
    const s = src();
    expect(s).toContain('function DarkHeader');
    expect(s).toContain('✦ Vexora AI');
    expect(s).not.toContain('Pro included');
    expect(s).not.toContain('Local · no credits');
    expect(s).not.toContain('aria-label="Notifications"');
    expect(s).toContain('Create anything you imagine');
    expect(s).toContain('tagline="Hot templates"');
    expect(s).toContain('Your creative workspace');
    expect(s).not.toContain('DarkTopRight');
  });

  it('CF-154: Hot templates live on the Create page, not only on Explore', () => {
    const s = src();
    expect(s).toContain('Hot templates</p>');
    expect(s).toContain('<HotTemplatesGrid limit={6} onNavigate={onNavigate} />');
  });

  it('CF-155/156/157/158: Hot templates grid — 3 large cards per row, creator names, Use template on hover, More tile', () => {
    const s = src();
    expect(s).toContain('grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3');
    expect(s).not.toContain('xl:grid-cols-6');
    expect(s).toContain("'Vexora Originals'");
    expect(s).not.toContain("'studio.north'");
    expect(s).toContain('Use template');
    expect(s).toContain('>More</span>');
    expect(s).toContain("onNavigate('explore')");
  });

  it('CF-159: Marketing Studio has no fake announcement ticker (v1.0.36)', () => {
    expect(src()).not.toContain('vidora-ticker-track');
    expect(src()).not.toContain('Dismiss announcement');
  });

  it('CF-160 SUPERSEDED v1.0.39 (P21): Marketing Studio is the evidenced dark studio; Marketing tools is its own page', () => {
    const s = src();
    expect(s).toContain('function MarketingStudioPage');
    expect(s).toContain("'General Video'");
    expect(s).toContain('My generations');
    expect(s).toContain('Listing images');
    expect(s).not.toContain('Pippit AI');
    const m = read('src/components/home/MarketingToolsPage.tsx');
    expect(m).toContain('Vexora Marketing AI');
    expect(m).toContain('Start for free');
    expect(m).toContain('Anything to Video');
    expect(m).toContain('Try It Now ↗');
  });

  it('CF-164: Dashboard shell is a fixed-height app (h-screen + overflow-hidden) so the sidebar scrolls on its own', () => {
    const d = dash();
    expect(d).toContain('flex h-screen overflow-hidden bg-[#0A0A0A]');
    expect(d).not.toContain("flex min-h-screen bg-[#0A0A0A]");
  });

  it('CF-165 SUPERSEDED v1.0.39 (P21): sidebar promo card rotates between two original cards', () => {
    const d = dash();
    expect(d).toContain('(i + 1) % 2');
    expect(d).toContain('Vexora Audio');
    expect(d).toContain('New models. More voices');
    expect(d).toContain('Vexora plugin');
  });

  it('CF-166 SUPERSEDED v1.0.35 (B8): no fake app-level "Loading... N%" screen blocking navigation', () => {
    const d = dash();
    expect(d).not.toContain('loadingPct');
    expect(d).not.toContain('Loading... {');
  });

  it('CF-167: studio sidebar items RESET the studio when clicked while already there (Marketing Studio has no rail, so a plain setView was a no-op)', () => {
    const d = dash();
    // openStudio remounts AIStudios via the nonce (the key already includes it).
    expect(d).toContain('const openStudio = (id: DashboardView)');
    expect(d).toContain('setAiNavNonce((n) => n + 1)');
    expect(d).toContain("openCreate('agent')");
    // All four studio sidebar items route through openStudio, not plain setView.
    // v1.0.35 (B16): labels via i18n, routing unchanged.
    expect(d).toContain("navItem('video-studio', t(locale, 'nav.videoStudio'), '▶', () => openStudio('video-studio'))");
    expect(d).toContain("navItem('design-studio', t(locale, 'nav.designStudio'), '✦', () => openStudio('design-studio'))");
    expect(d).toContain("navItem('create-ai', t(locale, 'nav.createAI'), '✦', () => openStudio('create-ai'))");
    expect(d).toContain("navItem('marketing', t(locale, 'nav.marketing'), '◈', () => openStudio('marketing'))");
    // navItem honours an explicit onClick override.
    expect(d).toContain('onClick?: () => void');
    expect(d).toContain('onClick ? onClick() : setView(id)');
  });
});
