import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { MORE_TOOLS_TILES } from '../components/home/MoreToolsPage';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');

describe('v1.0.14 Home / Dashboard (BUG-CF-077…093)', () => {
  const dash = () => read('src/components/Dashboard.tsx');

  it('CF-077: ONE scrollable Home — dark top section, then light My projects + Showroom below on scroll', () => {
    const src = dash();
    expect(src).toContain("bg-[#141414]");
    expect(src).toContain('bg-white px-4 py-6 text-[#111111]');
    expect(src).toContain('Dark top: banner + AI tiles + creative suite');
    expect(src).toContain('Light below the fold: My projects + Showroom');
    // The all-white Home main from v1.0.12 is gone.
    expect(src).not.toContain("view === 'home' ? 'min-w-0 flex-1 overflow-y-auto bg-white");
  });

  it('CF-078 (v1.0.15, BUG-CF-174/175/176/177): CapCut-sized "+ Create project" banner — 21.4vh tall, one-way gradient, dark badge, big bold text', () => {
    const src = dash();
    expect(src).toContain('+ Create project');
    // v1.0.15: CapCut's banner is 21.4% of the window height (v13/v14),
    // not a 60 px strip; one-way light-cyan -> deep-teal gradient
    // (measured from the full-res v13 crop), NOT the old symmetric
    // teal -> cyan -> teal. (The first-run splash "New project" button
    // keeps the old symmetric gradient — different element, out of
    // scope — so this is asserted on the banner button itself, below.)
    expect(src).toContain("height: '21.4vh'");
    expect(src).toContain('linear-gradient(90deg,#69E3E2 0%,#39C9CA 100%)');
    expect(src).not.toContain("py-4 text-center text-lg font-bold text-[#062A2A]");
    // Dark-navy badge with a teal "+" and large bold dark-navy text.
    expect(src).toContain("background: '#0A1C21'");
    expect(src).toContain("color: '#39CBCD'");
    expect(src).toContain("color: '#01626D'");
    // v1.0.35 (B16): banner + create-new labels come from i18n.
    expect(src).toContain("t(locale, 'home.createProject')");
    expect(src).toContain("t(locale, 'home.createNew')");
    const i18n = read('src/lib/i18n.ts');
    expect(i18n).toContain("'home.createProject': 'Create project'");
    expect(i18n).toContain("'home.createNew': 'Create new project'");
  });

  it('CF-079 SUPERSEDED v1.0.37: six AI tiles in v21/v22 order with exact subtitles; original badge on AI video', () => {
    const src = dash();
    for (const [title, sub] of [
      ['AI video', 'Set ideas into motion'],
      ['AI image', 'Turn ideas into imagery'],
      ['Extend video', 'Seamlessly extend any clip'],
      ['AI edit', 'Edit clips by describing it'],
      ['Enhance quality', 'Get sharper results instantly'],
      ['AI remove', 'Remove anything unwanted'],
    ]) {
      expect(src).toContain(title);
      expect(src).toContain(sub);
    }
    expect(src).toContain("badge: 'Vexora Video'");
    expect(src).not.toContain("badge: 'Vexora Image'");
    expect(src).not.toContain("badge: 'HappyWan'");
    expect(src).not.toContain('>HappyWan<');
    expect(src).not.toContain('GPT Image');
    expect(src).not.toContain('GPT');
  });

  it('CF-080: every AI tile is wired — image → Create image tab, edit → ScriptDialog, others → real editor AI tools (v1.0.35, G2/B11)', () => {
    const src = dash();
    expect(src).toContain("openCreate('image')");
    expect(src).toContain('setShowScript(true)');
    // v1.0.35: Extend/Enhance/AI-remove open the closest real editor
    // tool instead of the old "not available" note.
    expect(src).toContain("openEditorAiTool('optical-flow')");
    expect(src).toContain("openEditorAiTool('enhance')");
    expect(src).toContain("openEditorAiTool('background-removal')");
    expect(src).not.toContain("notAvailableNote('Extend video')");
    expect(src).not.toContain("notAvailableNote('Enhance quality')");
    expect(src).not.toContain("notAvailableNote('AI remove')");
  });

  it('CF-081/082: "AI-powered creative suite" carousel with the v13 cards, ">" chevron that scrolls, each card wired to an AIStudios view', () => {
    const src = dash();
    // v1.0.35 (B16/B23): heading via i18n; Video Studio subtitle
    // corrected to the reference wording.
    expect(src).toContain("t(locale, 'home.suite')");
    expect(read('src/lib/i18n.ts')).toContain("'home.suite': 'AI-powered creative suite'");
    for (const [title, sub] of [
      ['Video generation', 'Vexora video models available'],
      ['Video Studio', 'Create sounds, voiceovers, dubbing, and more.'],
      ['Design Studio', 'Bring your imagination to life in the easiest way.'],
      ['AI ad maker', 'Create winning ads, scale fast with variants'],
      ['Long video to shorts…', 'Turn a long video into short clips'],
      ['Text to speech', 'Turn text into natural speech'],
    ]) {
      expect(src).toContain(title);
      expect(src).toContain(sub);
    }
    expect(src).toContain('aria-label="Scroll creative suite"');
    expect(src).toContain('scrollBy({ behavior: ');
    expect(src).toContain("setView('video-studio')");
    expect(src).toContain("setView('design-studio')");
    expect(src).toContain("setView('marketing')");
    expect(src).toContain("openCreate('video')");
    expect(src).toContain("openCreate('audio')");
  });

  it('CF-083: sidebar "Create with AI" has its own view id (no duplicate video-studio nav item)', () => {
    const src = dash();
    expect(src).toContain("'create-ai'");
    expect(src).toContain("navItem('create-ai', t(locale, 'nav.createAI')");
    expect(read('src/lib/i18n.ts')).toContain("'nav.createAI': 'Create with AI'");
    // Only one navItem call may target video-studio.
    expect(src.match(/navItem\('video-studio'/g)?.length).toBe(1);
    expect(src).toContain("'create-ai': 'create'");
  });

  it('CF-084 SUPERSEDED v1.0.35 (B8): Templates renders at once — no fake "Loading…" pill or artificial delay', () => {
    const src = read('src/components/home/TemplatesPage.tsx');
    expect(src).not.toContain('Loading…');
    expect(src).not.toContain('setLoading');
    expect(src).not.toContain('animate-spin');
    expect(src).toContain('no fake loading pill');
    expect(src).toContain('bg-[#141414]');
    expect(src).toContain('bg-[#242424]');
  });

  it('CF-085: no My projects filter pills and no Grid/List toggle', () => {
    const src = dash();
    expect(src).not.toContain('projectFilter');
    expect(src).not.toContain('setProjectFilter');
    expect(src).not.toContain('gridView');
    expect(src).not.toContain('Switch to list view');
    expect(src).not.toContain('Switch to grid view');
    for (const pill of ["'All'", "'Video'", "'Image'", "'Effects'"]) {
      expect(src).not.toContain(pill);
    }
  });

  it('CF-086: Showroom is TWO rows (Short films + AI drama) reusing AIStudios ShowroomRow, plus the floating prompt bar', () => {
    const src = dash();
    expect(src).toContain('ShowroomRow heading="Short films"');
    expect(src).toContain('ShowroomRow heading="AI drama"');
    expect(src).toContain('SHOWROOM_SHORT');
    expect(src).toContain('SHOWROOM_DRAMA');
    expect(src).toContain('<FloatingPromptBar');
    expect(src).toContain("openCreate('video', prompt)");
    const studios = read('src/components/home/AIStudios.tsx');
    expect(studios).toContain('export function ShowroomRow');
    expect(studios).toContain('export function FloatingPromptBar');
    expect(studios).toContain('export const SHOWROOM_SHORT');
    expect(studios).toContain('export const SHOWROOM_DRAMA');
    // No portrait 9:16 showroom cards remain on Home.
    expect(src).not.toContain('aspect-[9/16]');
  });

  it('CF-087: bottom sidebar has one promo card (Video Studio), no rotating fake offers', () => {
    const src = dash();
    expect(src).not.toContain('promoIndex');
    expect(src).toContain('Try Video Studio');
    expect(src).toContain('Generate videos');
    expect(src).not.toContain('Generate 4K videos');
    expect(src).not.toContain('Try Vexora Voice');
    // The rendered promo cards carry original names only ("Seed Audio"
    // appears solely in the code comment naming the slot it replaces).
    expect(src).not.toContain('>Seed Audio<');
  });

  it('CF-088: Updates notice is a non-modal bottom-right popup — OK teal LEFT, Go to Settings grey RIGHT, × close, new Settings wording', () => {
    const src = read('src/components/home/HomeDialogs.tsx');
    expect(src).toContain('fixed right-4 bottom-4');
    expect(src).toContain('aria-label="Manage software updates"');
    expect(src).toContain('aria-label="Close updates notice"');
    expect(src).toContain('You can change this anytime in\n        Settings.');
    expect(src).not.toContain('Settings &gt; General');
    // OK comes before Go to Settings in the markup (left → right).
    expect(src.indexOf('>OK<')).toBeLessThan(src.indexOf('>Go to Settings<'));
    // No centred modal wrapper for this dialog.
    const dialog = src.slice(src.indexOf('export function UpdatesDialog'));
    expect(dialog).not.toContain('<HomeModal>');
  });

  it('CF-089: Home top bar with window controls and an update icon whose tooltip uses getAppVersion() (never hardcoded)', () => {
    const src = dash();
    expect(src).toContain('aria-label="Check for updates"');
    expect(src).toContain("You're up to date");
    expect(src).toContain('Your current version: ${appVersion}');
    expect(src).toContain('getAppVersion()');
    expect(src).toContain('aria-label="Minimise"');
    expect(src).toContain('aria-label="Maximise"');
    expect(src).toContain('aria-label="Close"');
  });

  it('CF-090: sidebar nav buttons carry a visible amber :focus-visible outline', () => {
    const src = dash();
    expect(src).toContain('focus-visible:outline-amber-400');
    expect(src).toContain('FOCUS_RING');
  });

  it('CF-091: first-run onboarding splash (once only) — dimmed Home, teal "New project" banner, centred teal text, "Close" pill top-left', () => {
    const src = dash();
    expect(src).toContain('vidora.onboarding.v1');
    expect(src).toContain('Get started with our professional and AI-powered video editor');
    expect(src).toContain('New project');
    expect(src).toContain('aria-label="Welcome to Vexora"');
    expect(src).toContain('bg-black/70');
    // Terms dialog is untouched and separate.
    expect(src).toContain('<TermsDialog');
  });

  it('CF-092: More tools page has the 7 v14 tiles in order, each wired to a real tool or an honest note', () => {
    expect(MORE_TOOLS_TILES.map((t) => t.label)).toEqual([
      'Video translator',
      'Long video to shorts',
      'AI ad maker',
      'AI dialogue scene',
      'Text to speech',
      'AI fashion model',
      'AI video',
    ]);
    for (const t of MORE_TOOLS_TILES) {
      expect(t.target).toBeTruthy();
    }
    const src = dash();
    expect(src).toContain("view === 'more-tools'");
    expect(src).toContain('<MoreToolsPage');
    expect(src).toContain("setView('more-tools')");
    // The tile labels themselves carry no third-party brand names
    // ("CapCut v14" appears only in the file's evidence comment).
    expect(MORE_TOOLS_TILES.map((t) => t.label).join(' ')).not.toMatch(/Seedance|Seedream|GPT Image/);
  });

  it('CF-093: AIStudios header comment no longer says it is NOT wired into the Dashboard', () => {
    const src = read('src/components/home/AIStudios.tsx');
    expect(src).not.toContain('NOT wired into the Dashboard yet');
    expect(src).toContain('Wired into the Dashboard');
  });

  it('Record-only items are untouched: logo row, Sign in / Pro notes, Library under Management, no Invite "New" badge, update pill, project "…" menu', () => {
    const src = dash();
    expect(src).toContain('Vexora');
    // v1.0.35 (B16): sidebar labels come from i18n; English strings
    // are pinned in the dictionary instead.
    expect(src).toContain("t(locale, 'auth.signIn')");
    expect(src).toContain("t(locale, 'nav.joinPro')");
    expect(src).toContain('Management');
    expect(src).toContain("navItem('library', t(locale, 'nav.library')");
    expect(src).toContain("t(locale, 'nav.invite')");
    const i18n = read('src/lib/i18n.ts');
    expect(i18n).toContain("'auth.signIn': 'Sign in'");
    expect(i18n).toContain("'nav.joinPro': 'Join Pro'");
    expect(i18n).toContain("'nav.library': 'Library'");
    expect(i18n).toContain("'nav.invite': 'Invite friends'");
    expect(src).not.toContain('>New<');
    expect(src).toContain('data-testid="update-available-pill"');
    expect(src).toContain('More options for');
    expect(src).toContain('role="menu"');
    // No "Video editing" section label on the steady-state sidebar (v14 first-run only).
    expect(src).not.toContain('Video editing');
  });

  it('No CapCut brand names or artwork references in the new Home code', () => {
    for (const p of ['src/components/Dashboard.tsx', 'src/components/home/MoreToolsPage.tsx']) {
      const src = read(p);
      expect(src).not.toMatch(/Seedance|Seedream|Dreamina|Pippit|GPT Image/);
    }
  });
});
