import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CATEGORY_CHIPS, chipMatches } from '../components/home/TemplatesPage';
import { MARKETING_SECTIONS } from '../components/home/MarketingToolsPage';
import { allTemplates } from '../lib/templates';
import { APP_VERSION } from '../lib/updater';

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');
const dash = () => read('src/components/Dashboard.tsx');
const studios = () => read('src/components/home/AIStudios.tsx');

describe('v1.0.41 desktop home tour (P21)', () => {
  it('version pins agree on 1.0.42', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    expect(pkg.version).toBe('1.0.42');
    expect(APP_VERSION).toBe('1.0.42');
    expect(read('src/components/HelpCenter.tsx')).toContain('What’s new in v1.0.42');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.42'");
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.42');
  });

  it('rail: Spaces expandable, signed-in ID + switch account, rotating original promo', () => {
    const d = dash();
    expect(d).toContain('Invite member');
    expect(d).toContain('Create or join');
    expect(d).toContain("accountUser.email.split('@')[0]}'s space");
    expect(d).toContain('Switch account');
    expect(d).toContain('ID {');
    expect(d).toContain('Vexora Audio');
    expect(d).toContain('New models. More voices');
    expect(d).toContain('Vexora plugin');
    expect(d).toContain('For your browser');
    // Join Pro gradient pink -> teal stays.
    expect(d).toContain('linear-gradient(90deg,#F9A8D4 0%,#67E8F9 100%)');
  });

  it('home: six AI tiles in evidenced order + suite carousel both arrows', () => {
    const d = dash();
    const order = ['AI video', 'AI image', 'Extend video', 'AI edit', 'Enhance quality', 'AI remove'];
    const idx = order.map((t) => d.indexOf(`title: '${t}'`));
    expect(idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1]))).toBe(true);
    for (const sub of [
      'Set ideas into motion', 'Turn ideas into imagery', 'Seamlessly extend any clip',
      'Edit clips by describing it', 'Get sharper results instantly', 'Remove anything unwanted',
    ]) expect(d).toContain(sub);
    expect(d).toContain('aria-label="Scroll creative suite back"');
    expect(d).toContain("title: 'Long video to shorts'");
    expect(d).toContain("title: 'Text to speech'");
  });

  it('templates: evidenced chips, every chip matches real templates', () => {
    expect([...CATEGORY_CHIPS]).toEqual([
      'For you', 'Pro', 'Daily life', 'Selfie', 'Velocity', 'AI', 'Lyrics', 'Relationship',
      'Friendship', 'Family', 'Meme', 'School life', 'Travel', 'Anniversary', 'Fashion',
      'Sports', 'Motivation',
    ]);
    const all = allTemplates();
    expect(all.length).toBeGreaterThan(4000);
    for (const chip of CATEGORY_CHIPS) {
      expect(all.some((t) => chipMatches(t, chip)), chip).toBe(true);
    }
    const page = read('src/components/home/TemplatesPage.tsx');
    expect(page).toContain('placeholder="Search for templates"');
    expect(page).toContain('Featured');
    expect(page).toContain('Use template');
  });

  it('video studio: evidenced headline, rotating placeholder, chips, tabs, showroom', () => {
    const s = studios();
    expect(s).toContain('Direct your videos, all in one canvas.');
    expect(s).toContain('Brainstorm with Vexora AI');
    expect(s).toContain('Create with Vexora Video 2.5 Mini with lower credit cost');
    expect(s).toContain('45-second videos with up to 45 seconds of reference clips');
    expect(s).toContain("'Try Vexora Video 2.5', 'AI drama', 'Knowledge', 'Marketing', 'Character design', 'TikTok trends'");
    expect(s).toContain('Vexora Showroom');
    expect(s).toContain('Standard mode');
    expect(s).toContain('buildScriptProject(prompt.trim()');
  });

  it('design studio: headline, badge, evidenced model chips', () => {
    const s = studios();
    expect(s).toContain('Imagine it. Design it.');
    expect(s).toContain('Vexora Image 2. Try now!');
    expect(s).toContain('Enter your ideas or upload images to get started');
    for (const m of ['Vexora Image 5.0 Pro', 'Vexora Image 2', 'Presentation', 'Social media', 'Branding', 'Product', 'Vexora Banana Pro', 'Promotion', 'E-commerce', 'Graphics']) {
      expect(s).toContain(`'${m}'`);
    }
    for (const f of ['All', 'Social media', 'Posters', 'Recap', 'Brand', 'Pets', 'Business', 'Work', 'Photos', 'Graduation']) {
      expect(s).toContain(`'${f}'`);
    }
  });

  it('create with AI: exact menu order, flyouts, tabs, model, skill chips, promo', () => {
    const s = studios();
    const labels = [
      'Create', 'Explore', 'Marketing Studio', 'Drama Studio', 'All studios', 'AI Image',
      'AI Video', 'Vexora Audio 1.5', 'Vexora Image 5.5', 'Video recreator', 'Canvas',
      'All tools', 'MCP & CLI', 'Assets & Elements', 'Generative sessions', 'Canvases',
    ];
    const idx = labels.map((l) => s.indexOf(`label: '${l}'`));
    expect(idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1]))).toBe(true);
    expect(s).toContain('Sign in to start creating');
    for (const f of ['Influencer Studio', 'Motion Studio', 'Creative remix', 'Motion transfer', 'Object swap',
      'Edit segment', 'Video upscale', 'Visual to prompt', 'Video dubbing', 'Create avatar', 'Clay renderer']) {
      expect(s).toContain(f);
    }
    expect(s).toContain('Create <span style={SERIF}>anything</span> you imagine');
    for (const t of ['AI Agent', 'AI Image', 'AI Audio', 'AI Music', '3D Model']) expect(s).toContain(`label: '${t}'`);
    expect(s).toContain('Start with an idea, a script, or upload references. Use @ to mention elements, or type / for skills.');
    expect(s).toContain('Vexora Seed 2.0 Lite');
    expect(s).toContain('/Iconic film style');
    expect(s).toContain('/Cinematic long take');
    expect(s).toContain('/Film storyboard');
    expect(s).toContain('More skills ›');
    expect(s).toContain('Get offer');
    expect(s).toContain('Your creative workspace');
    expect(s).toContain('Template: Video playground');
    expect(s).toContain('Template: Image showcase');
  });

  it('explore + marketing studio + drama studio evidenced surfaces', () => {
    const s = studios();
    for (const t of ['Hot templates', 'Films', 'Marketing', 'Design', 'E-Commerce', 'Cartoon',
      'Short Films', 'Short Dramas', 'Music Videos', 'Concept Art', 'Post video']) {
      expect(s).toContain(t);
    }
    for (const t of ['General Video', 'Product', 'Avatar', 'Reference', '16:9', '720P', '15s',
      'My generations', 'Listing images', 'Short drama ad', 'Social Media', 'Product Showcases',
      'Creative Ads', 'Marketplace', 'Posters', 'Branding']) {
      expect(s).toContain(t);
    }
    for (const t of ['Create better stories', 'Upload script', 'AI scriptwriter', 'Remake',
      'Creative canvas', 'Upload reference script', 'Docx file', 'Describe your script ideas',
      'Aspect ratio', 'Episodes:']) {
      expect(s).toContain(t);
    }
  });

  it('marketing tools page: nav, serif name, prompt card, three sections', () => {
    const m = read('src/components/home/MarketingToolsPage.tsx');
    expect(m).toContain('Vexora Marketing AI');
    expect(m).toContain('Start for free');
    expect(m).toContain('Generate a professional marketing video for my product.');
    expect(m).toContain('Try It Now ↗');
    expect(MARKETING_SECTIONS.map((x) => x.title)).toEqual([
      'Anything to Video', 'Reference Video', 'Video Translation',
    ]);
    expect(dash()).toContain('<MarketingToolsPage');
  });

  it('library: signed-out state, info bar, yellow tooltip; spaces: named space + brand kit', () => {
    const lib = read('src/components/home/LibraryPage.tsx');
    expect(lib).toContain('Your AI-generated assets and elements live here. Sign in to manage and reuse them.');
    expect(lib).toContain('Your generated assets sync across Vexora web, mobile, and desktop.');
    expect(lib).toContain('Create characters, locations, props, and styles to keep generations consistent.');
    expect(lib).toContain('Got it');
    expect(lib).toContain('No assets yet');
    expect(lib).toContain('Start creating');
    const sp = read('src/components/home/SpacesPage.tsx');
    expect(sp).toContain("`${userName}'s space`");
    expect(sp).toContain('Upgrade ↗');
    expect(sp).toContain('/ 5.0GB');
    expect(sp).toContain('Brand colours');
    expect(sp).toContain('Brand font');
    expect(sp).toContain('Auto upload');
    expect(sp).toContain('Show all (');
  });

  it('no third-party brand names as features in the new surfaces', () => {
    const all = dash() + studios() + read('src/components/home/MarketingToolsPage.tsx')
      + read('src/components/home/LibraryPage.tsx') + read('src/components/home/SpacesPage.tsx');
    for (const brand of ['Dreamina', 'Pippit', 'Seedance', 'Seedream', 'HappyWan', 'ElevenLabs', 'ChatGPT', 'GPT Image', 'Nano Banana', 'Dola Seed']) {
      // Header comments may name forbidden brands for the originality
      // rule; rendered copy must not. Check quoted JSX text only.
      expect(all).not.toContain(`>${brand}`);
      expect(all).not.toContain(`'${brand}`);
    }
  });
});
