import { useState, type CSSProperties } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip } from '../lib/timeline';
import { LOOP_ANIMATION_LABELS, TEXT_STYLE_PRESETS, aiTextFxVariants, type TextStylePreset } from '../lib/text';
import { tileIsPro, tilePreviewSeed } from '../lib/tileLibrary';
import { tileSceneDataUrl } from '../lib/tileScene';
import CapCutTile, { DeferredTileImg } from './CapCutTile';
import { animationKindSchema, type LoopAnimationKind, type TextStyle } from '../schema/project';
import PanelShell, { PanelSearch, SectionHeading, SubNavItem, panelFilterMatches, type PanelFilter } from './PanelShell';
import { FONT_CATALOG } from '../lib/fonts';

/**
 * Text panel — CapCut DESKTOP rail shape (v1.0.35 G6, v03 evidence):
 * Add text / Yours / Text effects / Text template / Trending /
 * Black Friday / Christmas / Classic / Auto captions. Existing Vexora
 * preset categories map into those slots (Titles+Minimal → Add text,
 * Effects+3D+Textures → Text effects, Seasonal → Black Friday /
 * Christmas, Titles+Subtitles+Retro+Minimal → Classic, Social+Titles
 * → Trending). Auto captions jumps to the Captions tab. AI text FX
 * (G5) lives at the top of Text effects: variants generated on-device
 * from the selected text's own words. All style names are ORIGINAL
 * Vexora names.
 *
 * v1.0.45 tiles round (audit + behavior research 2026-12-14): the
 * full-width list rows are gone — presets are 2-column CapCutTile
 * visual tiles (styled sample text over a seeded original scene,
 * name BELOW the tile, Pro diamond ~82% via tileIsPro, heart
 * favourite, download-to-library circle, "+" hover-only). Click =
 * preview/select (styled sample banner above the grid); "+" adds a
 * clip at the playhead or applies to the selected text clip; drag
 * (kind 'text') drops at the timeline position. No file download.
 */
type TextSection =
  | 'add-text'
  | 'yours'
  | 'text-effects'
  | 'text-template'
  | 'trending'
  | 'black-friday'
  | 'christmas'
  | 'classic'
  | 'basic' | 'wordart' | 'social-media' | 'sports' | 'technology' | 'vlog' | 'aesthetic';

const RAIL: { id: TextSection; label: string }[] = [
  { id: 'add-text', label: 'Add text' },
  { id: 'yours', label: 'Yours' },
  { id: 'text-effects', label: 'Text effects' },
  { id: 'text-template', label: 'Text template' },
  { id: 'trending', label: 'Trending' },
  { id: 'black-friday', label: 'Black Friday' },
  { id: 'christmas', label: 'Christmas' },
  { id: 'classic', label: 'Classic' },
  // v1.0.41: evidenced desktop text-template categories.
  { id: 'basic', label: 'Basic' },
  { id: 'wordart', label: 'WordArt' },
  { id: 'social-media', label: 'Social Media' },
  { id: 'sports', label: 'Sports' },
  { id: 'technology', label: 'Technology' },
  { id: 'vlog', label: 'Vlog' },
  { id: 'aesthetic', label: 'Aesthetic' },
];

function presetsFor(section: TextSection): TextStylePreset[] {
  const byCat = (...cats: string[]) => TEXT_STYLE_PRESETS.filter((p) => cats.includes(p.category));
  switch (section) {
    case 'add-text':
      return byCat('Titles', 'Minimal');
    case 'text-effects':
      return byCat('Effects', '3D', 'Textures');
    case 'text-template':
      return TEXT_STYLE_PRESETS;
    case 'trending':
      return [...byCat('Social'), ...byCat('Titles').slice(0, 8)];
    case 'black-friday':
      return TEXT_STYLE_PRESETS.filter(
        (p) => p.category === 'Seasonal' && /friday|deal|sale|gold/i.test(`${p.id} ${p.name}`),
      ).concat(byCat('Social').slice(0, 4));
    case 'christmas':
      return TEXT_STYLE_PRESETS.filter(
        (p) => p.category === 'Seasonal' && /christmas|new-year|winter|snow/i.test(`${p.id} ${p.name}`),
      ).concat(byCat('Handwritten'));
    case 'classic':
      return byCat('Titles', 'Subtitles', 'Retro', 'Minimal');
    case 'basic': return byCat('Basic');
    case 'wordart': return byCat('WordArt');
    case 'social-media': return byCat('Social Media', 'Social');
    case 'sports': return byCat('Sports');
    case 'technology': return byCat('Technology');
    case 'vlog': return byCat('Vlog');
    case 'aesthetic': return byCat('Aesthetic');
    default:
      return [];
  }
}

/** CSS for a preset's styled sample word on its tile / preview banner. */
function sampleTextStyle(style: TextStyle, fontSize: number | string): CSSProperties {
  const shadows: string[] = [];
  if (style.shadow.enabled) {
    shadows.push(`${style.shadow.offsetX}px ${style.shadow.offsetY}px ${style.shadow.blur}px ${style.shadow.color}`);
  }
  if (style.glow.enabled) shadows.push(`0 0 ${style.glow.blur}px ${style.glow.color}`);
  const gradient = style.fillGradient
    ? {
        backgroundImage: style.fillGradient,
        WebkitBackgroundClip: 'text' as const,
        backgroundClip: 'text' as const,
        color: 'transparent',
      }
    : { color: style.fill === 'transparent' ? '#FFFFFF' : style.fill };
  return {
    ...gradient,
    fontFamily: style.fontFamily,
    fontSize,
    fontWeight: style.bold ? 800 : 500,
    fontStyle: style.italic ? 'italic' : 'normal',
    lineHeight: 1.15,
    textAlign: 'center',
    textDecoration: style.underline ? 'underline' : 'none',
    textShadow: shadows.length ? shadows.join(', ') : '0 1px 6px rgba(0,0,0,0.65)',
    WebkitTextStroke: style.strokeWidth > 0 ? `${Math.min(2, style.strokeWidth / 3)}px ${style.strokeColor}` : undefined,
  };
}

function sampleWords(style: TextStyle, fallback: string): string {
  const words = (style.content || fallback).trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).join(' ') || fallback;
}

export default function TextPanel() {
  const project = useProjectStore((s) => s.project);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const addTextClip = useProjectStore((s) => s.addTextClip);
  const setAnimation = useProjectStore((s) => s.setAnimation);
  const updateSelectedClip = useProjectStore((s) => s.updateSelectedClip);
  const setActiveTab = useProjectStore((s) => s.setActiveTab);
  const playhead = useProjectStore((s) => s.playhead);
  const [section, setSection] = useState<TextSection>('add-text');
  const [query, setQuery] = useState('');
  const [textFilter, setTextFilter] = useState<PanelFilter>('all');
  const [commercial, setCommercial] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vidora.text-favorites.v1') ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const [fxNote, setFxNote] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  // v1.0.36 fonts (EVIDENCE-WEB.md §5, official desktop help): font
  // gallery with search, "Commercial Use" filter and "My Favorites".
  // No category taxonomy (desktop category list NOT FOUND — invented
  // Sans/Serif/Mono/Display/Handwriting headings removed from this
  // list); families are original open-license fonts in the slot.
  const [fontQuery, setFontQuery] = useState('');
  const [fontFavorites, setFontFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vidora.font-favorites.v1') ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const toggleFontFavorite = (id: string) => {
    setFontFavorites((f) => {
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      localStorage.setItem('vidora.font-favorites.v1', JSON.stringify(next));
      return next;
    });
  };

  const toggleFavorite = (id: string) => {
    setFavorites((f) => {
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      localStorage.setItem('vidora.text-favorites.v1', JSON.stringify(next));
      return next;
    });
  };

  const clip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  const isText = clip?.type === 'text';

  const applyPreset = (presetId: string) => {
    if (isText) {
      const preset = TEXT_STYLE_PRESETS.find((p) => p.id === presetId);
      if (!preset || !clip?.text) return;
      updateSelectedClip({ text: { ...clip.text, style: { ...preset.style, content: clip.text.style.content } }, textPresetId: preset.id });
    } else {
      // Explicit playhead: new text lands AT the playhead, not at the
      // end of the timeline (v1.0.35).
      addTextClip(presetId, playhead);
    }
  };

  const loopKind = (clip?.animationLoop?.kind ?? 'none') as LoopAnimationKind;

  const q = query.trim().toLowerCase();
  const sectionPresets = (section === 'yours'
    ? TEXT_STYLE_PRESETS.filter((p) => favorites.includes(p.id))
    : presetsFor(section)
  ).filter(
    (p) =>
      (!q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) &&
      panelFilterMatches(textFilter, {
        favorite: favorites.includes(p.id),
        pro: tileIsPro(`text:${p.id}`, p.pro ? true : undefined),
      }),
  );

  const previewPreset = TEXT_STYLE_PRESETS.find((p) => p.id === previewId) ?? null;

  const presetTile = (preset: TextStylePreset, index: number) => (
    <CapCutTile
      key={preset.id}
      testId={`text-tile-${preset.id}`}
      name={preset.name}
      title={`${preset.name} — ${preset.description}`}
      pro={tileIsPro(`text:${preset.id}`, preset.pro ? true : undefined)}
      selected={previewId === preset.id}
      favorite={favorites.includes(preset.id)}
      onFavorite={() => toggleFavorite(preset.id)}
      downloadKey={`text:${preset.id}`}
      onClick={() => setPreviewId(preset.id)}
      onApply={() => applyPreset(preset.id)}
      applyLabel={isText ? `Apply ${preset.name} to selected text` : `Add text ${preset.name} at playhead`}
      dragPayload={{ id: preset.id, kind: 'text' }}
    >
      <span className="relative block h-full w-full">
        <DeferredTileImg
          cacheKey={`text:${preset.id}`}
          make={() => tileSceneDataUrl(tilePreviewSeed('text', preset.id, index), 160, 160)}
        />
        <span className="absolute inset-0 flex items-center justify-center bg-black/25 px-[7cqw] pb-[20cqw] pt-[7cqw]">
          <span
            className="max-w-full break-words transition-transform duration-500 group-hover:-translate-y-1 group-hover:scale-110"
            style={{
              ...sampleTextStyle(preset.style, '14.5cqw'),
              ...(preset.style.backgroundColor !== 'transparent'
                ? { backgroundColor: preset.style.backgroundColor, borderRadius: 6, padding: '2px 8px' }
                : {}),
            }}
          >
            {sampleWords(preset.style, preset.name)}
          </span>
        </span>
      </span>
    </CapCutTile>
  );

  const fxVariants = isText && clip?.text ? aiTextFxVariants(clip.text.content, clip.textPresetId) : [];

  return (
    <PanelShell
      subNav={
        <>
          {RAIL.map((item) => (
            <SubNavItem key={item.id} active={section === item.id} onClick={() => setSection(item.id)}>
              {item.label}
            </SubNavItem>
          ))}
          <SubNavItem onClick={() => setActiveTab('Captions')}>Auto captions</SubNavItem>
        </>
      }
    >
      <PanelSearch value={query} onChange={setQuery} placeholder="People are searching text styles" filter={textFilter} onFilterChange={setTextFilter} />

      {section === 'add-text' && (
        <section className="mt-3 space-y-2">
          <h3 className="text-xs font-semibold text-zinc-300">Basic</h3>
          <div className="flex gap-2">
            <button type="button" onClick={() => addTextClip('bold-title', playhead)} className="flex-1 rounded-md border border-zinc-700 px-2 py-1.5 text-xs hover:border-zinc-500">
              Add heading
            </button>
            <button type="button" onClick={() => addTextClip('clean-subtitle', playhead)} className="flex-1 rounded-md border border-zinc-700 px-2 py-1.5 text-xs hover:border-zinc-500">
              Add body text
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-500">
            Adds a 3-second text clip at the playhead ({playhead.toFixed(2)}s), centred on the preview. Select it to edit the text in the right panel.
          </p>
        </section>
      )}

      {section === 'text-effects' && (
        <section className="mt-3 space-y-2 border-t border-zinc-800 pt-3" aria-label="AI text FX">
          <h3 className="text-xs font-semibold text-zinc-300">AI text FX</h3>
          {isText && clip?.text ? (
            <>
              <p className="text-[11px] leading-relaxed text-zinc-500">
                Style variants generated on this device from your text “{clip.text.content.slice(0, 40)}” — hover a tile and tap + to apply it to the selected clip. No hosted AI model; the looks come from Vexora&apos;s own style engine.
              </p>
              <div className="grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
                {fxVariants.map((variant, index) => (
                  <CapCutTile
                    key={variant.id}
                    testId={`text-fx-tile-${variant.id}`}
                    name={variant.name}
                    title={`${variant.name} — ${variant.description}`}
                    pro={tileIsPro(`text:${variant.id}`)}
                    selected={previewId === variant.id}
                    downloadKey={`text:${variant.id}`}
                    onClick={() => setPreviewId(variant.id)}
                    onApply={() => {
                      updateSelectedClip({
                        text: { ...clip.text!, style: { ...variant.style, content: clip.text!.style.content } },
                        textPresetId: variant.id.replace('ai-fx-', ''),
                      });
                      setFxNote(`Applied “${variant.name}” to the selected text.`);
                    }}
                    applyLabel={`Apply ${variant.name} to selected text`}
                  >
                    <span className="relative block h-full w-full">
                      <DeferredTileImg
                        cacheKey={`text:${variant.id}`}
                        make={() => tileSceneDataUrl(tilePreviewSeed('text', variant.id, index), 160, 160)}
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/25 p-2">
                        <span className="max-w-full break-words transition-transform duration-500 group-hover:-translate-y-1 group-hover:scale-110" style={sampleTextStyle(variant.style, '13cqw')}>
                          {sampleWords(variant.style, variant.name)}
                        </span>
                      </span>
                    </span>
                  </CapCutTile>
                ))}
              </div>
              {fxNote && <p role="status" className="text-[11px] text-emerald-400">{fxNote}</p>}
            </>
          ) : (
            <p className="text-[11px] leading-relaxed text-zinc-500">
              Select a text clip on the timeline and AI text FX generates style variants from its own words here — click a variant to apply it.
            </p>
          )}
        </section>
      )}

      <section className="mt-4 space-y-2 border-t border-zinc-800 pt-3">
        <SectionHeading>{RAIL.find((r) => r.id === section)?.label}</SectionHeading>
        {previewPreset && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[#2E2E2E] bg-[#1B1B1B] px-3 py-2.5" role="status">
            <span className="min-w-0 truncate" style={sampleTextStyle(previewPreset.style, 20)}>
              {isText && clip?.text ? clip.text.content : sampleWords(previewPreset.style, previewPreset.name)}
            </span>
            <span className="shrink-0 text-[11px] text-zinc-500">
              {previewPreset.name} — tap + on its tile to {isText ? 'apply it to the selected text' : 'add it at the playhead'}, or drag the tile.
            </span>
          </div>
        )}
        {section === 'yours' && favorites.length === 0 ? (
          <p className="text-[11px] text-zinc-500">No favorites yet — tap the heart on a style tile to pin it here under Yours.</p>
        ) : sectionPresets.length === 0 ? (
          <p className="text-[11px] text-zinc-500">
            No text styles match{q ? ` “${query}”` : ''}{textFilter !== 'all' ? ` with the ${textFilter} filter` : ''}.{' '}
            <button type="button" className="text-[#00D9D9]" onClick={() => { setQuery(''); setTextFilter('all'); }}>Clear</button>
          </p>
        ) : (
          <div className="grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
            {sectionPresets.map(presetTile)}
          </div>
        )}
      </section>

      <section className="mt-4 space-y-2 border-t border-zinc-800 pt-3" aria-label="Fonts">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-zinc-300">Fonts</h3>
          <button type="button" onClick={() => setCommercial((v) => !v)} aria-pressed={commercial} className={`rounded-full border px-2.5 py-0.5 text-[11px] ${commercial ? 'border-[#00D9D9] bg-[#00D9D9]/10 text-[#00D9D9]' : 'border-[#3D3D3D] text-[#A8A8A8]'}`}>Commercial Use</button>
        </div>
        <input
          value={fontQuery}
          onChange={(e) => setFontQuery(e.target.value)}
          placeholder="Search fonts"
          aria-label="Search fonts"
          className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100"
        />
        {(() => {
          const fq = fontQuery.trim().toLowerCase();
          // v1.0.38: desktop help evidences search + Commercial Use +
          // My Favorites in this gallery (P18/P19), so search stays
          // here; the no-search rule is the right-rail dropdown's
          // (live check 2026-12-13). Every shipped family is
          // open-license (SIL OFL / Apache — commercially usable), so
          // the Commercial Use filter honestly keeps the full list;
          // the flat list sits under "Vexora preset" like the
          // dropdown heading.
          const visible = FONT_CATALOG.filter((f) => !fq || f.family.toLowerCase().includes(fq));
          const mine = visible.filter((f) => fontFavorites.includes(f.id));
          const fontRow = (f: (typeof FONT_CATALOG)[number]) => (
            <div key={f.id} className="flex items-stretch gap-1">
              <button
                type="button"
                disabled={!isText}
                onClick={() => {
                  if (clip?.text) updateSelectedClip({ text: { ...clip.text, style: { ...clip.text.style, fontFamily: f.stack } } });
                }}
                className="block min-w-0 flex-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-left hover:border-zinc-600 disabled:opacity-50"
                style={{ fontFamily: f.stack }}
              >
                <span className="block truncate text-xs">{f.family}</span>
              </button>
              <button
                type="button"
                onClick={() => toggleFontFavorite(f.id)}
                aria-pressed={fontFavorites.includes(f.id)}
                aria-label={`Favorite ${f.family}`}
                className={`shrink-0 rounded-md border border-zinc-800 px-1.5 ${fontFavorites.includes(f.id) ? 'text-[#FFD34D]' : 'text-zinc-500'}`}
              >
                ★
              </button>
            </div>
          );
          return (
            <>
              <h4 className="text-[11px] font-semibold text-zinc-400">My Favorites</h4>
              {mine.length === 0 ? (
                <p className="text-[11px] text-zinc-500">No favorite fonts yet — star a font to pin it here.</p>
              ) : (
                <div className="space-y-1">{mine.map(fontRow)}</div>
              )}
              <h4 className="text-[11px] font-semibold text-zinc-400">Vexora preset</h4>
              {commercial && (
                <p className="text-[11px] text-zinc-500">Commercial Use on — every font below is open-license and commercially usable, so the full list stays.</p>
              )}
              <div className="space-y-1">{visible.map(fontRow)}</div>
            </>
          );
        })()}
      </section>

      {isText && clip && (
        <section className="mt-4 space-y-2 border-t border-zinc-800 pt-3">
          <h3 className="text-xs font-semibold text-zinc-300">Animation</h3>
          <div className="grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
            <label className="block text-[11px] text-zinc-400">
              In
              <select
                value={clip.animationIn.kind}
                onChange={(e) => setAnimation('in', e.target.value as never, clip.animationIn.duration)}
                className="mt-0.5 w-full rounded-md border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs"
                aria-label="Animation in kind"
              >
                {animationKindSchema.options.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </label>
            <label className="block text-[11px] text-zinc-400">
              Out
              <select
                value={clip.animationOut.kind}
                onChange={(e) => setAnimation('out', e.target.value as never, clip.animationOut.duration)}
                className="mt-0.5 w-full rounded-md border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs"
                aria-label="Animation out kind"
              >
                {animationKindSchema.options.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-[11px] text-zinc-400">
            Loop animation
            <select
              value={loopKind}
              onChange={(e) => updateSelectedClip({ animationLoop: { duration: clip.animationLoop?.duration ?? 2, kind: e.target.value as LoopAnimationKind } })}
              className="mt-0.5 w-full rounded-md border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs"
              aria-label="Loop animation kind"
            >
              {(Object.keys(LOOP_ANIMATION_LABELS) as LoopAnimationKind[]).map((k) => (
                <option key={k} value={k}>{LOOP_ANIMATION_LABELS[k]}</option>
              ))}
            </select>
          </label>
          {loopKind !== 'none' && (
            <label className="flex items-center gap-2 text-xs">
              Loop duration (s)
              <input
                type="number"
                min={0.2}
                max={10}
                step={0.1}
                value={clip.animationLoop?.duration ?? 2}
                onChange={(e) => updateSelectedClip({ animationLoop: { duration: Number(e.target.value) || 2, kind: loopKind } })}
                className="w-20 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs"
                aria-label="Loop animation duration"
              />
            </label>
          )}
          <p className="text-[11px] leading-relaxed text-zinc-500">Loop animations run for the whole clip and are evaluated per frame in the preview.</p>
        </section>
      )}
    </PanelShell>
  );
}
