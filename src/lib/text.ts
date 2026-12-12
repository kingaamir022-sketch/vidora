import { type LoopAnimationKind, type TextStyle } from '../schema/project';
import { FONT_CATALOG } from './fonts';
import { evaluateMotionLoop } from './stickerAnim';
import textPresetsJson from '../data/text-presets.json';
import { loadTextPresetsCatalog } from './catalog';

/**
 * Text styles, presets and loop animations (Phase 3, SPEC H; Phase 5
 * adds 36 presets, 40 open-license fonts and the `motion-*` loop kinds).
 * All preset names, colours and styles are ORIGINAL Vexora work — no
 * reference-app template or animation names are copied.
 * Fonts: the 4 legacy system stacks stay first (existing presets index
 * them), then the 40 open-license families from `src/lib/fonts.ts`
 * (downloaded by `npm run build:assets`; system fallback when missing).
 *
 * The 50 presets live in src/data/text-presets.json (Phase 3) as full
 * TextStyle objects (the old `preset()` builder merged a patch over
 * `defaultTextStyle(name)` — the JSON stores the merged result).
 */

export const FONT_STACKS: { id: string; label: string; stack: string }[] = [
  { id: 'sans', label: 'Vexora Sans (system)', stack: 'Inter, system-ui, sans-serif' },
  { id: 'serif', label: 'Classic Serif (Georgia)', stack: 'Georgia, "Times New Roman", serif' },
  { id: 'mono', label: 'Mono (system)', stack: 'ui-monospace, "Cascadia Mono", Consolas, monospace' },
  { id: 'hand', label: 'Handwritten (cursive)', stack: '"Segoe Script", "Comic Sans MS", cursive' },
  ...FONT_CATALOG.map((f) => ({ id: f.id, label: `${f.family} (${f.category})`, stack: f.stack })),
];

/** Look a font stack up by id; falls back to the system sans stack. */
export function fontStackFor(id: string): string {
  return FONT_STACKS.find((f) => f.id === id || f.stack === id)?.stack ?? FONT_STACKS[0].stack;
}

/** One original text style preset: a full TextStyle plus display metadata. */
export interface TextStylePreset {
  category: string;
  description: string;
  id: string;
  name: string;
  /** ◆ Pro diamond on the tile (v1.0.34 per-tile Pro rule, ASSUMED:
   * CapCut text tiles are image-only with no name/artwork
   * correspondence to Vexora originals, so the consistent rule is
   * category-based — the decorative categories 3D / Seasonal /
   * Textures / Handwritten are Pro, the everyday ones are free.
   * Same shape as stickers, where Pro = the Vision Board / Pumpkin
   * Spice row bases. Preview free, export gated like CapCut. */
  pro: boolean;
  style: TextStyle;
}

export const TEXT_PRESET_PRO_CATEGORIES: readonly string[] = ['3D', 'Seasonal', 'Textures', 'Handwritten'];

export function isProTextPreset(preset: { category: string }): boolean {
  return TEXT_PRESET_PRO_CATEGORIES.includes(preset.category);
}

/** 50 original text style presets (Phase 3 + Phase 5). The loader
 *  validates each entry's shape; the `style` cast is safe because the
 *  migration verified every preset's style deep-equal to the
 *  pre-Phase-3 `preset()` output. */
export const TEXT_STYLE_PRESETS: TextStylePreset[] = loadTextPresetsCatalog(textPresetsJson).map((p) => ({
  category: p.category,
  description: p.description,
  id: p.id,
  name: p.name,
  pro: isProTextPreset(p),
  style: p.style as TextStyle,
}));

export const TEXT_PRESET_CATEGORIES = [...new Set(TEXT_STYLE_PRESETS.map((p) => p.category))];

/** Apply a preset on top of a clip's current style (keeps its content). */
export function applyPreset(style: TextStyle, presetId: string): TextStyle {
  const found = TEXT_STYLE_PRESETS.find((p) => p.id === presetId);
  if (!found) return style;
  return { ...found.style, content: style.content };
}

/** Loop animation state at a clip-local time (seconds). Returns the
 * per-frame transform/opacity multipliers the compositor applies. */
export interface LoopAnimationState {
  opacity: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  scale: number;
}

const LOOP_BASE: LoopAnimationState = { offsetX: 0, offsetY: 0, opacity: 1, rotation: 0, scale: 1 };

export function evaluateLoopAnimation(kind: LoopAnimationKind, localTime: number, duration = 2): LoopAnimationState {
  if (kind === 'none' || duration <= 0) return { ...LOOP_BASE };
  // Phase 5 (N-TEXTANIM): `motion-*` kinds delegate to the sticker motion
  // evaluator (one spec per base design), shared by text and stickers.
  if (kind.startsWith('motion-')) {
    const m = evaluateMotionLoop(kind, localTime);
    return { offsetX: m.offsetX, offsetY: m.offsetY, opacity: m.opacity, rotation: m.rotation, scale: m.scale };
  }
  const phase = (localTime % duration) / duration; // 0..1, loops forever
  const t = phase * Math.PI * 2;
  switch (kind) {
    case 'pulse':
      return { ...LOOP_BASE, scale: 1 + 0.08 * Math.sin(t) };
    case 'wiggle':
      return { ...LOOP_BASE, rotation: 4 * Math.sin(t) };
    case 'float':
      return { ...LOOP_BASE, offsetY: -10 * Math.sin(t) };
    case 'blink':
      return { ...LOOP_BASE, opacity: phase < 0.5 ? 1 : 0.15 };
    case 'spin-slow':
      return { ...LOOP_BASE, rotation: phase * 360 };
    case 'shimmer':
      return { ...LOOP_BASE, opacity: 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t)) };
    case 'bounce-loop':
      return { ...LOOP_BASE, offsetY: -Math.abs(Math.sin(t)) * 24, scale: 1 + Math.abs(Math.sin(t)) * 0.04 };
    default:
      return { ...LOOP_BASE };
  }
}

export const LOOP_ANIMATION_LABELS: Record<LoopAnimationKind, string> = {
  'bounce-loop': 'Bounce loop',
  blink: 'Blink',
  float: 'Float',
  // Phase 5: one `motion-*` label per base sticker design (28 specs).
  'motion-arrow': 'Motion: Arrow Nudge',
  'motion-bell': 'Motion: Bell Ring',
  'motion-bubble': 'Motion: Bubble Rise',
  'motion-camera': 'Motion: Shutter Snap',
  'motion-check': 'Motion: Check Pop',
  'motion-clapper': 'Motion: Clap Snap',
  'motion-crown': 'Motion: Royal Float',
  'motion-drop': 'Motion: Drop Fall',
  'motion-flame': 'Motion: Flicker',
  'motion-flower': 'Motion: Bloom Turn',
  'motion-gift': 'Motion: Gift Wiggle',
  'motion-heart': 'Motion: Heartbeat',
  'motion-leaf': 'Motion: Leaf Drift',
  'motion-lightning': 'Motion: Flash Zap',
  'motion-mic': 'Motion: Mic Pulse',
  'motion-moon': 'Motion: Moon Sway',
  'motion-music-note': 'Motion: Note Dance',
  'motion-party': 'Motion: Party Pop',
  'motion-pause': 'Motion: Pause Fade',
  'motion-play': 'Motion: Play Pulse',
  'motion-rocket': 'Motion: Rocket Lift',
  'motion-shield': 'Motion: Shield Guard',
  'motion-smile': 'Motion: Happy Bounce',
  'motion-sparkle': 'Motion: Sparkle Pulse',
  'motion-star': 'Motion: Twinkle Spin',
  'motion-sun': 'Motion: Sun Spin',
  'motion-thumbs-up': 'Motion: Thumbs Rock',
  'motion-warning': 'Motion: Warn Blink',
  none: 'None',
  pulse: 'Pulse',
  shimmer: 'Shimmer',
  'spin-slow': 'Slow spin',
  wiggle: 'Wiggle',
};

/**
 * Word-wrap helper (pure): splits `text` into lines that fit `maxWidth`
 * when measured by `measure(text)`. Newlines in the text force a break.
 */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter((w) => w.length > 0);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines.length > 0 ? lines : [''];
}

/** Canvas font string for a text style (used by the preview renderer). */
export function canvasFontFor(style: TextStyle): string {
  const weight = style.bold ? '700' : '400';
  const slant = style.italic ? 'italic ' : '';
  return `${slant}${weight} ${style.fontSize}px ${style.fontFamily}`;
}

/** AI text FX variants (v1.0.35 G5): style variants generated FROM the
 * selected text — deterministic on-device derivations of the existing
 * preset catalogue (no hosted model, labelled as such in the panel).
 * Each variant keeps the clip's words and re-skins them; clicking one
 * applies it to the selected text clip. Variants are picked by hashing
 * the content so the same text always offers the same set, and the
 * current preset (if any) is excluded. */
export interface AiTextFxVariant {
  id: string;
  name: string;
  description: string;
  style: TextStyle;
}

export function aiTextFxVariants(content: string, currentPresetId?: string | null, count = 8): AiTextFxVariant[] {
  const text = content.trim() || 'Your text';
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  // Prefer the decorative categories for FX looks, then fill from the rest.
  const fxFirst = TEXT_STYLE_PRESETS.filter((p) => ['Effects', '3D', 'Textures', 'Seasonal'].includes(p.category));
  const rest = TEXT_STYLE_PRESETS.filter((p) => !fxFirst.includes(p));
  const pool = [...fxFirst, ...rest].filter((p) => p.id !== currentPresetId);
  if (pool.length === 0) return [];
  const out: AiTextFxVariant[] = [];
  const seen = new Set<string>();
  for (let i = 0; out.length < Math.min(count, pool.length); i += 1) {
    const preset = pool[(hash + i * 7) % pool.length];
    if (seen.has(preset.id)) continue;
    seen.add(preset.id);
    out.push({
      description: `${preset.category} look generated for “${text.slice(0, 24)}”`,
      id: `ai-fx-${preset.id}`,
      name: preset.name,
      style: { ...preset.style, content: text },
    });
  }
  return out;
}
