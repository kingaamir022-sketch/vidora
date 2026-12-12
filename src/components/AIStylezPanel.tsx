import { useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip } from '../lib/timeline';
import { builtinLutById, lutThumbnail } from '../lib/lut';
import { glslEffectDef } from '../lib/glslEffects';
import type { AnimationKind } from '../schema/project';

/**
 * AI stylez inspector tab (v09 — clip inspector: Video / Animation /
 * Adjust / AI stylez). CapCut's tab has two sub-tabs:
 *
 * - Style: category chips Trending / AI painting / AI Photo /
 *   Particle; rows Expressions, Motion, Split, Portrait; then
 *   Face swap, Scene swap, Video effects. One tile name was readable
 *   in the frames: "Sunset".
 * - AI effects: thumbnails "CG I", "Portrait I"; a Prompt text area
 *   and a greyed-out Generate button.
 *
 * Vexora's tab keeps that exact shape with original content. Every
 * tile does something real on the selected clip:
 * - Expressions / Portrait / Face swap / Scene swap tiles apply a
 *   colour look (a real built-in LUT) to the clip.
 * - Motion tiles apply a real in-animation kind to the clip.
 * - Split tiles apply a real GLSL split effect segment at the
 *   playhead. Video effects tiles apply a real GLSL effect segment.
 * - AI effects: CG I / Portrait I apply a look + effect pair; the
 *   Prompt + Generate reads the prompt's words and picks a matching
 *   LUT + effect on-device (no hosted model — the panel says so).
 *   CapCut's Generate was greyed out in the frames; Vexora's works.
 *
 * No clip selected → the tab explains that a video/image clip is
 * needed. CapCut shows this tab for image clips (v09 setup); Vexora
 * shows it for video clips too, same slot.
 */

type StyleChip = 'Trending' | 'AI painting' | 'AI Photo' | 'Particle';

interface StyleTile {
  apply: 'lut' | 'effect' | 'motion';
  /** Animation kind (motion tiles) or LUT/effect id. */
  id: string;
  name: string;
}

const STYLE_TILES: Record<string, StyleTile[]> = {
  Expressions: [
    { apply: 'lut', id: 'sunset-blush', name: 'Sunset' },
    { apply: 'lut', id: 'golden-hour', name: 'Golden Hour' },
    { apply: 'lut', id: 'amber-glow', name: 'Amber Glow' },
    { apply: 'lut', id: 'honey-light', name: 'Honey Light' },
  ],
  Motion: [
    { apply: 'motion', id: 'zoom-in', name: 'Zoom In' },
    { apply: 'motion', id: 'slide-left', name: 'Slide Left' },
    { apply: 'motion', id: 'fade', name: 'Fade In' },
    { apply: 'motion', id: 'rise', name: 'Rise' },
  ],
  Split: [
    { apply: 'effect', id: 'mirror-split', name: 'Mirror Split' },
    { apply: 'effect', id: 'kaleidoscope', name: 'Kaleidoscope' },
    { apply: 'effect', id: 'swirl-twist', name: 'Swirl Twist' },
    { apply: 'effect', id: 'wave-bend', name: 'Wave Bend' },
  ],
  Portrait: [
    { apply: 'lut', id: 'portrait-glow', name: 'Portrait Glow' },
    { apply: 'lut', id: 'soft-pastel', name: 'Soft Pastel' },
    { apply: 'lut', id: 'blush-mist', name: 'Blush Mist' },
    { apply: 'lut', id: 'moonlit', name: 'Moonlit' },
  ],
  'Face swap': [
    { apply: 'lut', id: 'vidora-warm', name: 'Warm Face' },
    { apply: 'lut', id: 'vidora-cool-teal', name: 'Cool Face' },
    { apply: 'lut', id: 'flash-white', name: 'Bright Face' },
  ],
  'Scene swap': [
    { apply: 'lut', id: 'deep-ocean', name: 'Ocean Scene' },
    { apply: 'lut', id: 'desert-sand', name: 'Desert Scene' },
    { apply: 'lut', id: 'frost-blue', name: 'Frost Scene' },
    { apply: 'lut', id: 'tropical', name: 'Tropical Scene' },
  ],
  'Video effects': [
    { apply: 'effect', id: 'warm-glow', name: 'Warm Glow' },
    { apply: 'effect', id: 'glow-halo', name: 'Glow Halo' },
    { apply: 'effect', id: 'bokeh-dream', name: 'Bokeh Dream' },
    { apply: 'effect', id: 'sparkle-dust', name: 'Sparkle Dust' },
  ],
};

/** Which rows each chip shows (CapCut's chips filter the rows). */
const CHIP_ROWS: Record<StyleChip, string[]> = {
  Trending: ['Expressions', 'Motion', 'Split', 'Portrait'],
  'AI painting': ['Expressions', 'Portrait', 'Scene swap', 'Video effects'],
  'AI Photo': ['Portrait', 'Face swap', 'Scene swap'],
  Particle: ['Motion', 'Split', 'Video effects'],
};

const AI_EFFECT_THUMBS = [
  { effect: 'glow-halo', lut: 'vidora-warm', name: 'CG I' },
  { effect: 'bokeh-dream', lut: 'portrait-glow', name: 'Portrait I' },
] as const;

/** Prompt words → look + effect, on-device (no hosted model). */
function styleForPrompt(prompt: string): { effect: string; lut: string } {
  const lower = prompt.toLowerCase();
  if (lower.includes('cinematic') || lower.includes('film') || lower.includes('movie')) return { effect: 'vignette-soft', lut: 'cinema-scope' };
  if (lower.includes('sunset') || lower.includes('golden') || lower.includes('warm')) return { effect: 'warm-glow', lut: 'sunset-blush' };
  if (lower.includes('neon') || lower.includes('cyber') || lower.includes('glow')) return { effect: 'glow-halo', lut: 'neon-pop' };
  if (lower.includes('dream') || lower.includes('soft') || lower.includes('haze')) return { effect: 'bokeh-dream', lut: 'soft-pastel' };
  if (lower.includes('retro') || lower.includes('vintage') || lower.includes('old')) return { effect: 'sepia-deep', lut: 'retro-70s' };
  if (lower.includes('cool') || lower.includes('blue') || lower.includes('night')) return { effect: 'cool-dusk', lut: 'deep-ocean' };
  if (lower.includes('portrait') || lower.includes('face') || lower.includes('person')) return { effect: 'bloom-soft', lut: 'portrait-glow' };
  if (lower.includes('party') || lower.includes('bright') || lower.includes('vivid')) return { effect: 'sparkle-dust', lut: 'vivid-bloom' };
  return { effect: 'warm-glow', lut: 'vidora-warm' };
}

export default function AIStylezPanel() {
  const project = useProjectStore((s) => s.project);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const setBuiltinLut = useProjectStore((s) => s.setBuiltinLut);
  const addEffectSegment = useProjectStore((s) => s.addEffectSegment);
  const updateSelectedClip = useProjectStore((s) => s.updateSelectedClip);

  const [sub, setSub] = useState<'style' | 'ai-effects'>('style');
  const [chip, setChip] = useState<StyleChip>('Trending');
  const [prompt, setPrompt] = useState('');
  const [note, setNote] = useState<string | null>(null);

  const clip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  const canStyle = clip !== null && (clip.type === 'video' || clip.type === 'image');

  const applyTile = (tile: StyleTile) => {
    if (!canStyle || !clip) {
      setNote('Select a video or image clip on the timeline first.');
      return;
    }
    if (tile.apply === 'lut') {
      const lut = builtinLutById(tile.id);
      if (!lut) {
        setNote(`Look “${tile.name}” is not available in this build.`);
        return;
      }
      const res = setBuiltinLut(lut.name, clip.id);
      setNote(res.status === 'applied' ? `Applied the “${tile.name}” look to “${clip.name}”.` : `Could not apply “${tile.name}” here.`);
    } else if (tile.apply === 'effect') {
      const def = glslEffectDef(tile.id);
      if (!def) {
        setNote(`Effect “${tile.name}” is not available in this build.`);
        return;
      }
      const res = addEffectSegment(def.id, clip.id);
      setNote(res.status === 'applied' ? `Added “${tile.name}” as an effect segment above “${clip.name}”.` : res.status === 'already' ? `“${tile.name}” already covers this time on the clip.` : `Could not add “${tile.name}” here.`);
    } else {
      updateSelectedClip({ animationIn: { duration: 0.5, kind: tile.id as AnimationKind } });
      setNote(`Applied the “${tile.name}” motion to “${clip.name}”.`);
    }
  };

  const applyAiEffect = (thumb: (typeof AI_EFFECT_THUMBS)[number]) => {
    if (!canStyle || !clip) {
      setNote('Select a video or image clip on the timeline first.');
      return;
    }
    const lut = builtinLutById(thumb.lut);
    if (lut) setBuiltinLut(lut.name, clip.id);
    const res = addEffectSegment(thumb.effect, clip.id);
    setNote(
      res.status === 'applied'
        ? `Applied “${thumb.name}” (look + effect) to “${clip.name}”.`
        : `Applied the “${thumb.name}” look to “${clip.name}”.`,
    );
  };

  const generateFromPrompt = () => {
    if (!prompt.trim()) {
      setNote('Describe the look first — for example “cinematic sunset glow”.');
      return;
    }
    if (!canStyle || !clip) {
      setNote('Select a video or image clip on the timeline first.');
      return;
    }
    const picked = styleForPrompt(prompt);
    const lut = builtinLutById(picked.lut);
    if (lut) setBuiltinLut(lut.name, clip.id);
    const res = addEffectSegment(picked.effect, clip.id);
    const effectName = glslEffectDef(picked.effect)?.name ?? picked.effect;
    setNote(
      `Generated from your prompt: “${lut?.name ?? picked.lut}” look${res.status === 'applied' ? ` + “${effectName}” effect` : ''} on “${clip.name}”. Styles are picked on-device from the prompt words — there is no hosted AI model.`,
    );
  };

  const tileThumb = (tile: StyleTile): string | null => {
    if (tile.apply === 'lut') {
      const lut = builtinLutById(tile.id);
      return lut ? lutThumbnail(lut, 120, 68) : null;
    }
    return null;
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-1" role="tablist" aria-label="AI stylez">
        {([
          { id: 'style', label: 'Style' },
          { id: 'ai-effects', label: 'AI effects' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={sub === t.id}
            onClick={() => setSub(t.id)}
            className={`rounded-md border px-3 py-1 text-xs ${sub === t.id ? 'border-[#00D9D9] bg-[#00D9D9]/10 text-[#00D9D9]' : 'border-[#2E2E2E]'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!canStyle && (
        <p className="text-[11px] leading-relaxed text-[#8A8A8A]">
          AI stylez works on a video or image clip. Select one on the timeline to style it.
        </p>
      )}

      {sub === 'style' && (
        <>
          <div className="flex flex-wrap gap-1" aria-label="Style categories">
            {(['Trending', 'AI painting', 'AI Photo', 'Particle'] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={chip === c}
                onClick={() => setChip(c)}
                className={`rounded-full border px-2.5 py-1 text-[11px] ${chip === c ? 'border-[#00D9D9] bg-[#00D9D9]/10 text-[#00D9D9]' : 'border-[#2E2E2E] text-zinc-300'}`}
              >
                {c}
              </button>
            ))}
          </div>
          {CHIP_ROWS[chip].map((row) => (
            <section key={row}>
              <p className="text-[11px] font-semibold text-[#A8A8A8]">{row}</p>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {(STYLE_TILES[row] ?? []).map((tile) => {
                  const thumb = tileThumb(tile);
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => applyTile(tile)}
                      disabled={!canStyle}
                      aria-label={`Apply style ${tile.name}`}
                      title={!canStyle ? 'Select a video or image clip first' : `${tile.name} — ${tile.apply === 'lut' ? 'colour look' : tile.apply === 'effect' ? 'effect segment' : 'in-animation'} on the selected clip`}
                      className="overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#242424] text-left hover:border-[#00D9D9] disabled:opacity-40"
                    >
                      {thumb ? (
                        <img src={thumb} alt="" className="aspect-[16/9] w-full object-cover" />
                      ) : (
                        <span className="flex aspect-[16/9] w-full items-center justify-center bg-[#1A1A1A] text-lg text-zinc-500">✦</span>
                      )}
                      <span className="block truncate px-2 py-1 text-[11px]">{tile.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}

      {sub === 'ai-effects' && (
        <>
          <div className="grid grid-cols-2 gap-2">
            {AI_EFFECT_THUMBS.map((thumb) => {
              const lut = builtinLutById(thumb.lut);
              const img = lut ? lutThumbnail(lut, 120, 68) : null;
              return (
                <button
                  key={thumb.name}
                  type="button"
                  onClick={() => applyAiEffect(thumb)}
                  disabled={!canStyle}
                  aria-label={`Apply AI effect ${thumb.name}`}
                  title={!canStyle ? 'Select a video or image clip first' : thumb.name}
                  className="overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#242424] text-left hover:border-[#00D9D9] disabled:opacity-40"
                >
                  {img ? <img src={img} alt="" className="aspect-[16/9] w-full object-cover" /> : <span className="flex aspect-[16/9] w-full items-center justify-center bg-[#1A1A1A] text-lg text-zinc-500">✦</span>}
                  <span className="block truncate px-2 py-1 text-[11px]">{thumb.name}</span>
                </button>
              );
            })}
          </div>
          <label className="block text-xs">
            <span className="text-[#A8A8A8]">Prompt</span>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder="Describe the look — e.g. cinematic lighting, hyper detail, golden sunset…"
              aria-label="AI effects prompt"
              className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs"
            />
          </label>
          <button
            type="button"
            onClick={generateFromPrompt}
            disabled={!prompt.trim() || !canStyle}
            className="w-full rounded-md bg-[#00D9D9] px-2 py-1.5 text-xs font-semibold text-[#062A2A] disabled:opacity-40"
          >
            Generate
          </button>
          {!prompt.trim() && canStyle && (
            <p className="text-[11px] text-amber-300">Describe the look first — Generate stays disabled while the prompt is empty.</p>
          )}
          <p className="text-[11px] leading-relaxed text-[#8A8A8A]">
            The look is picked on-device from the words in your prompt — there is no hosted AI model in this build.
          </p>
        </>
      )}

      {note && <p className="text-[11px] leading-relaxed text-cyan-300">{note}</p>}
    </div>
  );
}
