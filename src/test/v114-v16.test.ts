import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');

describe('v1.0.14 v16 — Dreamina / Pippit-shape parity (BUG-CF-144…167)', () => {
  const src = () => read('src/components/home/AIStudios.tsx');
  const dash = () => read('src/components/Dashboard.tsx');
  const css = () => read('src/index.css');

  it('CF-144: rail carries every v16 item in order, including Drama Studio and Canvases', () => {
    const s = src();
    for (const label of [
      'Create', 'Explore', 'Marketing Studio', 'Influencer Studio', 'Motion Studio', 'Drama Studio',
      'AI Image', 'AI Video', 'AI Audio', 'Vexora Image 2.0', 'Video recreator', 'Canvas',
      'All tools', 'Assets & Elements', 'Generative sessions', 'Canvases',
    ]) {
      expect(s).toContain(`label: '${label}'`);
    }
  });

  it('CF-145: badges corrected — Canvas Pro, AI Audio New, Vexora Image 2.0 New; Marketing / Influencer / Motion carry no badge', () => {
    const s = src();
    expect(s).toContain("{ badge: 'Pro', icon: '▦', id: 'canvas', label: 'Canvas' }");
    expect(s).toContain("{ badge: 'New', icon: '♪', id: 'ai-audio', label: 'AI Audio' }");
    expect(s).toContain("{ badge: 'New', icon: '🖼', id: 'vidora-image', label: 'Vexora Image 2.0' }");
    expect(s).toContain("{ icon: '🛒', id: 'marketing', label: 'Marketing Studio' }");
    expect(s).toContain("{ icon: '◉', id: 'influencer', label: 'Influencer Studio' }");
    expect(s).toContain("{ icon: '〰', id: 'motion', label: 'Motion Studio' }");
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

  it('CF-149: gated empty states say sign-in is unavailable instead of faking a list', () => {
    const s = src();
    expect(s).toContain('Sign in to start creating');
    expect(s).toContain('Vexora has no accounts yet');
    expect(s).toContain('GatedEmptyState');
  });

  it('CF-152: Create promo banner rotates two original offers, first with a live countdown', () => {
    const s = src();
    expect(s).toContain('CreatePromoBanner');
    expect(s).toContain('Creator Week');
    expect(s).toContain('Ends in {countdown}');
    expect(s).toContain('Browse templates');
    expect(s).toContain('Try a voice');
    expect(s).toContain('Vexora Voice 1.5');
  });

  it('CF-153: dark pages carry the product header — name + tagline, Pro pill, local pill, avatar', () => {
    const s = src();
    expect(s).toContain('function DarkHeader');
    expect(s).toContain('✦ Vexora Create');
    expect(s).toContain('Pro included');
    expect(s).toContain('Pro features are included in this build. Nothing is charged.');
    expect(s).toContain('Local · no credits');
    expect(s).toContain('Create anything you imagine');
    expect(s).toContain('Hot templates, made on this computer');
    expect(s).toContain('Your creative work…');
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
    expect(s).toContain("'studio.north'");
    expect(s).toContain("'startrail.studio'");
    expect(s).toContain('Use template');
    expect(s).toContain('>More</span>');
    expect(s).toContain("onNavigate('explore')");
  });

  it('CF-159: Marketing Studio ticker banner scrolls and is dismissible', () => {
    expect(src()).toContain('vidora-ticker-track');
    expect(src()).toContain('Dismiss announcement');
    expect(css()).toContain('@keyframes vidora-ticker');
    expect(css()).toContain('.vidora-ticker-track');
  });

  it('CF-160: hero tagline rotates between the two original taglines, never Pippit copy', () => {
    const s = src();
    expect(s).toContain('✦ The Simplest Video Agent');
    expect(s).toContain('✦ Ideas in, videos out');
    expect(s).not.toContain('Your Intelligent Content Engine');
    // 'Pippit AI' appears nowhere as copy; the file header comment only
    // names the forbidden brands for the originality rule.
    expect(s).not.toContain('Pippit AI');
  });

  it('CF-161: idea cards are distinct, the first shows its prompt box, each has its own CTA', () => {
    const s = src();
    expect(s).toContain('Use this prompt');
    expect(s).toContain('Create similar');
    expect(s).toContain('A product spotlight for a new lipstick shade: close-up, soft light, 15 seconds.');
    expect(s).toContain("go('create', 'video', idea.prompt)");
  });

  it('CF-162: pill-nav dropdowns work — Solutions / Products lists, Templates → Explore, Pricing → honest note', () => {
    const s = src();
    expect(s).toContain('For small shops');
    expect(s).toContain('For creators');
    expect(s).toContain('For agencies');
    expect(s).toContain('Vexora Video 2.5');
    expect(s).toContain("go('explore')");
    expect(s).toContain('Vexora has no paid plans — Pro features are included free.');
  });

  it('CF-163: navigation shows a brief dark loading overlay', () => {
    const s = src();
    expect(s).toContain('setNavLoading(true)');
    expect(s).toContain('window.setTimeout(() => onNavigate(v, tab, prompt), 300)');
    expect(s).toContain('Loading...</span>');
  });

  it('CF-164: Dashboard shell is a fixed-height app (h-screen + overflow-hidden) so the sidebar scrolls on its own', () => {
    const d = dash();
    expect(d).toContain('flex h-screen overflow-hidden bg-[#0A0A0A]');
    expect(d).not.toContain("flex min-h-screen bg-[#0A0A0A]");
  });

  it('CF-165: sidebar promo rotates three cards, including Marketing Studio', () => {
    const d = dash();
    expect(d).toContain('(i + 1) % 3');
    expect(d).toContain('Try Marketing Studio');
    expect(d).toContain('Create ads that sell');
    expect(d).toContain("setView('marketing')");
  });

  it('CF-166: app-level loading screen on navigation — logo + Loading... N%, sidebar-width offset, below the splash', () => {
    const d = dash();
    expect(d).toContain('loadingPct');
    expect(d).toContain('Loading... {loadingPct}%');
    expect(d).toContain("left: 'clamp(232px, 22vw, 290px)'");
    expect(d).toContain('fixed inset-y-0 right-0 z-30');
  });

  it('CF-167: studio sidebar items RESET the studio when clicked while already there (Marketing Studio has no rail, so a plain setView was a no-op)', () => {
    const d = dash();
    // openStudio remounts AIStudios via the nonce (the key already includes it).
    expect(d).toContain('const openStudio = (id: DashboardView)');
    expect(d).toContain('setAiNavNonce((n) => n + 1)');
    expect(d).toContain("openCreate('agent')");
    // All four studio sidebar items route through openStudio, not plain setView.
    expect(d).toContain("navItem('video-studio', 'Video Studio', '▶', () => openStudio('video-studio'))");
    expect(d).toContain("navItem('design-studio', 'Design Studio', '✦', () => openStudio('design-studio'))");
    expect(d).toContain("navItem('create-ai', 'Create with AI', '✦', () => openStudio('create-ai'))");
    expect(d).toContain("navItem('marketing', 'Marketing tools', '◈', () => openStudio('marketing'))");
    // navItem honours an explicit onClick override.
    expect(d).toContain('onClick?: () => void');
    expect(d).toContain('onClick ? onClick() : setView(id)');
  });
});
