import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8');

describe('v1.0.12 CapCut-parity fix round (BUG-CF-052…075)', () => {
  it('CF-052/055: Transitions search has no filter funnel (PanelSearch showFilter={false}) so the placeholder fits at 150%', () => {
    const src = read('src/components/TransitionsPanel.tsx');
    expect(src).toContain('showFilter={false}');
    expect(src).toContain('People are searching transitions');
  });

  it('CF-053: no instruction paragraphs under the headings (Transitions/Effects/Filters/Stickers)', () => {
    expect(read('src/components/TransitionsPanel.tsx')).not.toContain('Click a tile or its +');
    expect(read('src/components/EffectsPanel.tsx')).not.toContain('Click a tile or its +');
    expect(read('src/components/FiltersPanel.tsx')).not.toContain('Click a tile or its +');
    expect(read('src/components/StickersPanel.tsx')).not.toContain('Click a sticker (or its +)');
  });

  it('CF-054: no "Select a clip on the timeline" hint lines (Effects/Filters)', () => {
    expect(read('src/components/EffectsPanel.tsx')).not.toContain('Select a clip on the timeline to add effects');
    expect(read('src/components/FiltersPanel.tsx')).not.toContain('Select a clip on the timeline to apply a filter');
  });

  it('CF-055: PanelSearch hides the filter funnel only where CapCut has none (Transitions/Effects); keeps it on Stickers/Captions/Filters', () => {
    const shell = read('src/components/PanelShell.tsx');
    expect(shell).toContain('showFilter = true');
    expect(read('src/components/EffectsPanel.tsx')).toContain('showFilter={false}');
    expect(read('src/components/StickersPanel.tsx')).not.toContain('showFilter={false}');
    expect(read('src/components/CaptionsPanel.tsx')).not.toContain('showFilter={false}');
    expect(read('src/components/FiltersPanel.tsx')).not.toContain('showFilter={false}');
  });

  it('CF-056: tile stars are hidden until hover (Transitions/Effects/Filters/Stickers) — CapCut shows no star on those tiles', () => {
    for (const f of ['src/components/TransitionsPanel.tsx', 'src/components/EffectsPanel.tsx', 'src/components/FiltersPanel.tsx', 'src/components/StickersPanel.tsx']) {
      const src = read(f);
      expect(src).toContain('group-hover:opacity-100');
      expect(src).toContain('opacity-0');
    }
  });

  it('CF-057: panel tiles scale with the viewport (130px at 1920, ~87px at 1280 CSS)', () => {
    for (const f of ['src/components/TransitionsPanel.tsx', 'src/components/EffectsPanel.tsx', 'src/components/FiltersPanel.tsx', 'src/components/StickersPanel.tsx', 'src/components/CaptionsPanel.tsx', 'src/components/TextPanel.tsx']) {
      expect(read(f)).toContain('clamp(72px,6.8vw,130px)');
    }
  });

  it('CF-063/064/065: Captions opens on Templates, star sits bottom-right next to download, footer bar exists', () => {
    const src = read('src/components/CaptionsPanel.tsx');
    expect(src).toContain("useState<'auto' | 'templates' | 'lyrics'>('templates')");
    expect(src).toContain('absolute bottom-1 right-8');
    expect(src).toContain('Delete current captions');
    expect(src).toContain('Generate captions');
    expect(src).not.toContain('Active style:');
  });

  it('CF-066/067/068: Adjustment has no search; "+ Add adjustment" is a gray pill at the content top; empty state is one short line', () => {
    const src = read('src/components/AdjustmentPanel.tsx');
    expect(src).not.toContain('PanelSearch');
    expect(src).toContain('rounded-full border border-[#2E2E2E] bg-[#242424]');
    expect(src).toContain("+ Add adjustment");
    expect(src).not.toContain('bg-[#00D9D9] px-2.5 py-1.5 text-left text-xs font-semibold');
    expect(src).toContain("No presets yet — tune a clip's colours, then save it here.");
  });

  it('CF-069: Media sub-nav has no "Create" row (CapCut #04/#19)', () => {
    expect(read('src/components/MediaBrowser.tsx')).not.toContain('>Create ⌄<');
  });

  it('CF-070: Details rows have no info icons (CapCut #04)', () => {
    const src = read('src/components/PropertiesPanel.tsx');
    expect(src).not.toContain('ⓘ');
    expect(src).toContain('Arrange layers');
    expect(src).toContain('Proxy');
  });

  it('CF-071: Stickers heading has no count; no Pro diamond on free stickers', () => {
    const src = read('src/components/StickersPanel.tsx');
    expect(src).not.toContain('(results.length)');
    expect(src).not.toContain("category === 'Trending' &&");
    expect(src).toContain('Trending');
  });

  it('CF-073: Effects heading is the category alone; Body effects is collapsible and closed by default', () => {
    const src = read('src/components/EffectsPanel.tsx');
    expect(src).not.toContain('Video effects —');
    expect(src).not.toContain('Body effects —');
    expect(src).toContain('<SubNavGroup title="Body effects" collapsible defaultOpen={effectNav.group === \'body\'}>');
    expect(read('src/components/PanelShell.tsx')).toContain('collapsible');
  });

  it('CF-074: AI avatar Next/Back/Done live in a fixed PanelShell footer; the hint line is gone', () => {
    const src = read('src/components/AIAvatarPanel.tsx');
    expect(src).toContain('footer={section === \'library\'');
    expect(src).not.toContain('Pick an avatar, then press Next');
    expect(read('src/components/PanelShell.tsx')).toContain('footer?: ReactNode');
  });

  it('CF-061/062: editor Templates tab dropdowns wrap; no instruction paragraph; no card star; no Favorites sub-nav', () => {
    const src = read('src/components/TemplatesPanel.tsx');
    expect(src).toContain('flex flex-wrap gap-1');
    expect(src).not.toContain('Original Vidora layouts');
    expect(src).not.toContain('onToggleFavorite');
    expect(src).not.toContain("title=\"Yours\"");
  });

  it('CF-058/060: Templates grid goes 5-col at 1200px (scrollbar-proof); the star lives only inside the hover popup (CapCut #06)', () => {
    const src = read('src/components/home/TemplatesPage.tsx');
    expect(src).toContain('tpl-grid-5');
    expect(read('src/index.css')).toContain('@media (min-width: 1200px)');
    // The popup star (inside the hovered block) stays; no star on the grid card itself.
    expect(src).toContain('☆');
    expect(src).toMatch(/hovered\?\.id === t\.id[\s\S]*?☆/);
  });

  it('CF-075: Home is light (CapCut #08) — white content, "Create new project" dashed card, Vidora Showroom; no AI tool cards or AI-suite sections', () => {
    const src = read('src/components/Dashboard.tsx');
    expect(src).toContain("view === 'home' ? 'min-w-0 flex-1 overflow-y-auto bg-white");
    expect(src).toContain('Create new project');
    expect(src).toContain('border-dashed');
    expect(src).toContain('Vidora Showroom');
    expect(src).not.toContain('AI_CARDS');
    expect(src).not.toContain('SUITE_CARDS');
    expect(src).not.toContain('>AI-powered creative suite<');
    expect(src).not.toContain('handleAiCard');
  });
});
