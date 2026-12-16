import { useEffect, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { SPEED_PRESETS, findSegment } from '../lib/timeline';
import { anyEffectDef } from '../lib/effects';
import { findClip } from '../lib/timeline';
import { FONT_STACKS, LOOP_ANIMATION_LABELS, TEXT_STYLE_PRESETS } from '../lib/text';
import { FONT_CATALOG } from '../lib/fonts';
import { BACKGROUND_CATALOG, BACKGROUND_CATEGORIES, backgroundThumbnail } from '../lib/backgrounds';
import type { AnimationKind, AspectRatio, BlendMode, Clip, LoopAnimationKind, TextStyle, VidoraProject } from '../schema/project';
import { formatDb, VOICE_PRESETS } from '../lib/audio';
import CapCutTile, { DeferredTileImg } from './CapCutTile';
import { downloadTile, isTileDownloaded, tileIsPro, tilePreviewSeed } from '../lib/tileLibrary';
import { brightTileDataUrl } from '../lib/brightTile';
import KeyframesPanel from './KeyframesPanel';
import MaskPanel from './MaskPanel';
import ColorPanel from './ColorPanel';
import AIStylezPanel from './AIStylezPanel';
import {
  IconAdjustment,
  IconAudio,
  IconClock,
  IconClose,
  IconEffects,
  IconFlip,
  IconFreeze,
  IconMedia,
  IconSparkles,
  IconVolume,
} from './icons';

/**
 * Right inspector (v1.0.14, BUG-CF-120). CapCut's tab set: Video /
 * Audio / Speed / Animation / Adjust, plus "AI stylez" for video and
 * image clips (v09 — Style / AI effects sub-tabs; v1.0.33). Under
 * Video the sub-tabs Basic / Cutout / Mask / Enhance. Nothing
 * selected → "Details" panel. Clip selected → top tabs with ONE
 * sub-panel at a time.
 * The old Basic / Background / Smart tools rails are re-homed, not
 * deleted: Background lives under Video → Basic, Smart tools under
 * Video → Enhance, the colour sliders under the Adjust tab.
 * Near-black surfaces, teal #00D9D9 accent.
 */

type RailId = 'video' | 'audio' | 'speed' | 'animation' | 'adjust' | 'stylez';
type VideoSub = 'basic' | 'cutout' | 'mask' | 'enhance';

const TEAL = '#00D9D9';
const BG = '#141414';
const PANEL = '#1E1E1E';
const BORDER = '#2E2E2E';

const btnCls = `rounded-md border border-[${BORDER}] px-2 py-1 text-xs hover:border-[#00D9D9]`;
const inputCls = `rounded-md border border-[${BORDER}] bg-[#242424] px-2 py-1 text-xs`;
const activeCls = 'border-[#00D9D9] bg-[#00D9D9]/10 text-[#00D9D9]';
const inactiveCls = `border-[${BORDER}]`;

/** Original Vexora animation kinds (animationKindSchema, minus 'none'),
 * grouped into CapCut's category chips. The grouping is ASSUMED — the
 * videos only showed the category names, never which preset sits where. */
const ANIM_CATEGORIES = ['Trending', 'Basic', 'Light', 'Glitch', 'Mask', '3D', 'Vibration', 'Cam Motion'] as const;
type AnimCategory = (typeof ANIM_CATEGORIES)[number];
export const ANIM_BY_CATEGORY: Record<AnimCategory, AnimationKind[]> = {
  Trending: ['fade', 'letters-pop', 'letters-type', 'letters-wave', 'pop', 'bounce', 'zoom-in', 'letters-rise', 'rise', 'float-up', 'fade-zoom', 'elastic-pop', 'letters-bounce', 'letters-elastic'],
  Basic: ['slide-left', 'slide-right', 'slide-up', 'slide-down', 'letters-fade', 'letters-drop', 'letters-slide', 'slide-diagonal', 'zoom-out', 'drop', 'sway', 'tilt-in', 'stretch-in', 'squash-in', 'letters-stretch'],
  Light: ['blur', 'letters-glitter', 'letters-karaoke', 'swing', 'elastic', 'rubber', 'scale-x', 'scale-y', 'blur-zoom', 'slide-blur', 'letters-blur', 'wave-in'],
  Glitch: ['jitter', 'skew', 'wobble', 'spin', 'glitch-shift', 'rgb-split-in', 'shake-in', 'letters-shake'],
  Mask: ['wipe-right', 'wipe-left', 'wipe-up', 'letters-gather', 'scale-x', 'scale-y', 'zoom-rotate', 'flip-x', 'mask-circle', 'mask-diamond', 'curtain-in', 'fold-in'],
  '3D': ['flip-x', 'flip-y', 'letters-flip', 'letters-spin', 'letters-zoom', 'roll', 'rotate', 'zoom-rotate', 'spin', 'heartbeat', 'rotate-flip', 'spiral-in', 'letters-rotate', 'letters-spiral', 'swing-drop'],
  Vibration: ['jitter', 'wobble', 'heartbeat', 'sway', 'swing', 'vibrate', 'shake-in', 'letters-swing'],
  // v1.0.41: Combo 'Cam Motion' category (desktop evidence).
  'Cam Motion': ['zoom-in', 'zoom-out', 'slide-left', 'slide-right', 'slide-up', 'slide-down', 'float-up', 'sway', 'tilt-in', 'roll'],
};
const animLabel = (k: AnimationKind) =>
  k === 'none' ? 'None' : k.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

/** v1.0.45 animation tile preview glyph (motion family at a glance;
 * the tile scene behind it animates on hover via CapCutTile). */
const animGlyph = (k: AnimationKind): string => {
  if (k === 'none') return '∅';
  if (k.includes('letters')) return 'Aa';
  if (k.includes('slide') || k.includes('wipe') || k.includes('curtain')) return '→';
  if (k.includes('zoom') || k.includes('scale') || k.includes('stretch') || k.includes('squash')) return '◎';
  if (k.includes('spin') || k.includes('rotate') || k.includes('roll') || k.includes('spiral') || k.includes('flip')) return '↻';
  if (k.includes('bounce') || k.includes('pop') || k.includes('drop') || k.includes('rise') || k.includes('float')) return '⤒';
  if (k.includes('blur') || k.includes('fade')) return '◐';
  if (k.includes('glitch') || k.includes('rgb') || k.includes('jitter') || k.includes('shake') || k.includes('vibrate') || k.includes('wobble')) return '▦';
  if (k.includes('mask') || k.includes('fold')) return '◧';
  return '✦';
};

const BLEND_OPTIONS: { label: string; value: BlendMode }[] = [
  { label: 'Normal', value: 'normal' },
  { label: 'Overlay', value: 'overlay' },
  { label: 'Screen', value: 'screen' },
  { label: 'Darken', value: 'darken' },
  { label: 'Lighten', value: 'lighten' },
  { label: 'Soft light', value: 'soft-light' },
  { label: 'Hard light', value: 'hard-light' },
  { label: 'Multiply', value: 'multiply' },
  { label: 'Difference', value: 'difference' },
  { label: 'Color burn', value: 'color-burn' },
  { label: 'Color dodge', value: 'color-dodge' },
];

const SPEED_CURVE_PRESETS = [
  { id: 'none', label: 'None' },
  { id: 'custom', label: 'Custom' },
  { id: 'montage', label: 'Montage' },
  { id: 'hero', label: 'Hero' },
  { id: 'bullet', label: 'Bullet' },
  { id: 'jump-cut', label: 'Jump out' },
  { id: 'flash-in', label: 'Flash In' },
  { id: 'flash-out', label: 'Flash Out' },
] as const;

const RECOMMENDED_COLORS = [
  '#000000', '#FFFFFF', '#1E1E1E', '#3D3D3D', '#00D9D9', '#06B6D4', '#7C3AED',
  '#F97316', '#F43F5E', '#EC4899', '#F59E0B', '#84CC16', '#10B981', '#3B82F6',
  '#FDE68A', '#F9A8D4', '#A7F3D0', '#BFDBFE',
];

const RATIO_OPTIONS: AspectRatio[] = ['16:9', '9:16', '1:1', '4:5', '4:3', '2:1', '21:9', '3:4'];

/** v1.0.2 D5(a): CapCut shows the "Color space" row only once the
 * project has at least one clip (v05/v06 frames with a clip show
 * "Rec. 709 SDR"; the empty project in #19/#04 shows no such row). */
export function projectHasClips(project: VidoraProject | null | undefined): boolean {
  return (project?.tracks ?? []).some((t) => t.clips.length > 0);
}

/** v1.0.2 D5(d): CapCut's Details panel shows "Original" for the
 * default 16:9 ratio and the raw ratio otherwise. */
export function detailsAspectLabel(aspectRatio: AspectRatio): string {
  return aspectRatio === '16:9' ? 'Original' : aspectRatio === 'custom' ? 'Custom' : aspectRatio;
}

function railFor(clip: Clip): RailId[] {
  if (clip.type === 'adjustment') return ['adjust'];
  if (clip.type === 'audio') return ['audio', 'speed'];
  // v1.0.37 (v20 ~26s+): inspector tabs read Video / Audio / Speed /
  // Animation / Adjust (then overflow) — Speed before Animation.
  if (clip.type === 'text') return ['video', 'speed', 'animation'];
  if (clip.type === 'image' || clip.type === 'sticker') return ['video', 'speed', 'animation', 'adjust', 'stylez'];
  return ['video', 'audio', 'speed', 'animation', 'adjust', 'stylez'];
}

const RAIL_META: { id: RailId; label: string; icon: (p: { size?: number }) => React.ReactElement }[] = [
  { id: 'video', label: 'Video', icon: IconMedia },
  { id: 'audio', label: 'Audio', icon: IconAudio },
  { id: 'speed', label: 'Speed', icon: IconClock },
  { id: 'animation', label: 'Animation', icon: IconEffects },
  { id: 'adjust', label: 'Adjust', icon: IconAdjustment },
  // v1.0.33 (AI stylez, v09): the inspector tab CapCut shows for
  // video/image clips — Style / AI effects.
  { id: 'stylez', label: 'AI stylez', icon: IconSparkles },
];

export default function PropertiesPanel() {
  const project = useProjectStore((s) => s.project);
  const aspectRatio = useProjectStore((s) => s.aspectRatio);
  const arrangeLayers = useProjectStore((s) => s.arrangeLayers);
  const setArrangeLayers = useProjectStore((s) => s.setArrangeLayers);
  const proxyEnabled = useProjectStore((s) => s.proxyEnabled);
  const proxyResolution = useProjectStore((s) => s.proxyResolution);
  const setProxyEnabled = useProjectStore((s) => s.setProxyEnabled);
  const setAspectRatio = useProjectStore((s) => s.setAspectRatio);
  const updateProjectSettings = useProjectStore((s) => s.updateProjectSettings);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const selectClip = useProjectStore((s) => s.selectClip);
  const selectedSegmentId = useProjectStore((s) => s.selectedSegmentId);
  const updateEffectSegment = useProjectStore((s) => s.updateEffectSegment);
  const removeEffectSegment = useProjectStore((s) => s.removeEffectSegment);
  const updateSelectedClip = useProjectStore((s) => s.updateSelectedClip);
  const updateChromaKey = useProjectStore((s) => s.updateChromaKey);
  const addKeyframeAtPlayhead = useProjectStore((s) => s.addKeyframeAtPlayhead);
  const updateAdjustment = useProjectStore((s) => s.updateAdjustment);
  const setClipSpeed = useProjectStore((s) => s.setClipSpeed);
  const setClipDuration = useProjectStore((s) => s.setClipDuration);
  const updateTextStyle = useProjectStore((s) => s.updateTextStyle);
  const applyTextStyleToAll = useProjectStore((s) => s.applyTextStyleToAll);
  const setTracking = useProjectStore((s) => s.setTracking);
  const trackingMode = useProjectStore((s) => s.trackingMode);
  const setTrackingMode = useProjectStore((s) => s.setTrackingMode);
  const clearTrackPoints = useProjectStore((s) => s.clearTrackPoints);
  const detachAudio = useProjectStore((s) => s.detachAudio);
  const normalizeSelectedClip = useProjectStore((s) => s.normalizeSelectedClip);
  const setMixer = useProjectStore((s) => s.setMixer);
  const applyVoiceToAll = useProjectStore((s) => s.applyVoiceToAll);
  const setAiToolsOverlay = useProjectStore((s) => s.setAiToolsOverlay);
  const setBackground = useProjectStore((s) => s.setBackground);
  const inspectorRequest = useProjectStore((s) => s.inspectorRequest);
  const keyframesPanelOpen = useProjectStore((s) => s.keyframesPanelOpen);
  const applyBackgroundToAll = useProjectStore((s) => s.applyBackgroundToAll);

  const [openPanel, setOpenPanel] = useState<RailId>('video');
  const [videoSub, setVideoSub] = useState<VideoSub>('basic');
  const [transformOpen, setTransformOpen] = useState(true);
  const [animTab, setAnimTab] = useState<'in' | 'out' | 'combo'>('in');
  const [animCategory, setAnimCategory] = useState<AnimCategory>('Trending');
  const [animQuery, setAnimQuery] = useState('');
  const [speedTab, setSpeedTab] = useState<'normal' | 'curve'>('normal');
  const [audioTab, setAudioTab] = useState<'basic' | 'voice'>('basic');
  const [bgMode, setBgMode] = useState<'color' | 'blur' | 'image'>('color');
  const [recents, setRecents] = useState<string[]>([]);
  const [brandColor, setBrandColor] = useState('#00D9D9');
  const [modifyOpen, setModifyOpen] = useState(false);
  const [modifyRatio, setModifyRatio] = useState<AspectRatio>('16:9');
  const [modifyW, setModifyW] = useState(1920);
  const [modifyH, setModifyH] = useState(1080);
  const [modifyFps, setModifyFps] = useState(30);
  const [normalizeNote, setNormalizeNote] = useState<string | null>(null);
  const [customFonts, setCustomFonts] = useState<string[]>([]);
  // v1.0.36: flat font list (desktop category list NOT FOUND in
  // evidence — invented Sans/Serif/Mono/Display/Handwriting groupings
  // removed). "My Favorites" mirrors the Text tab font gallery
  // (official desktop help: search + "Commercial Use" filter +
  // "My Favorites"); same storage key, so stars stay in sync.
  const [fontFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vidora.font-favorites.v1') ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const [fontError, setFontError] = useState<string | null>(null);
  // v1.0.38 (live check 2026-12-13, LIVE-CHECK-2026-12-13.md §Text +
  // fonts): the right-rail Basic font dropdown reads "Default", opens
  // a flat list under the heading "Vexora preset" (CapCut preset in
  // the evidence; name is the standing original), and ends with a
  // "Commercial use" toggle footer. No search inside the dropdown.
  // Desktop font list was never shown (v20 NOT shown; P19), so the
  // web shape fills the gap; families stay our original open-license
  // catalog in the slots. The toggle really filters: every catalog /
  // system font is commercial-usable (SIL OFL / Apache / system), an
  // uploaded custom font's licence is unknown, so it leaves the list
  // while the toggle is on.
  const [fontMenuOpen, setFontMenuOpen] = useState(false);
  const [commercialUseOnly, setCommercialUseOnly] = useState(false);
  const [detachConfirm, setDetachConfirm] = useState(false);

  const clip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  const clipId = clip?.id ?? null;
  /** v1.0.16 (GAP-02/03): the selected effect / tool segment, if any.
   * Segment selection is exclusive with clip selection, so `clip` is
   * null while a segment is selected — the panel below shows its
   * Basic panel (CapCut: selecting a segment shows only Basic). */
  const segment = project && selectedSegmentId ? findSegment(project, selectedSegmentId)?.segment ?? null : null;
  const segmentTarget = segment && project ? findClip(project, segment.targetClipId)?.clip ?? null : null;

  // v1.0.34: Ctrl+R opens Speed, Shift+B opens Speed → Curve.
  useEffect(() => {
    if (!inspectorRequest) return;
    if (inspectorRequest.rail === 'speed') { setOpenPanel('speed'); setSpeedTab('normal'); }
    if (inspectorRequest.rail === 'curve-speed') { setOpenPanel('speed'); setSpeedTab('curve'); }
  }, [inspectorRequest]);

  // When the selection changes, open the first rail item for that clip type.
  useEffect(() => {
    if (!clip) return;
    setOpenPanel(railFor(clip)[0]);
    setVideoSub('basic');
  }, [clipId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cross-worker dependency (TimelineShell Crop button): open the Video
  // → Basic sub-panel for the selected clip when it fires.
  useEffect(() => {
    const openBasic = () => {
      setOpenPanel('video');
      setVideoSub('basic');
    };
    window.addEventListener('vidora:open-inspector-basic', openBasic);
    return () => window.removeEventListener('vidora:open-inspector-basic', openBasic);
  }, []);

  const isText = clip?.type === 'text';
  const isAudioClip = clip?.type === 'audio';
  const isVideoClip = clip?.type === 'video';
  const hasAudio = isVideoClip || isAudioClip;
  const style: TextStyle | null = clip?.text?.style ?? null;
  const adj = clip?.adjustment ?? null;

  const patchStyle = (patch: Partial<TextStyle>) => {
    if (style) updateTextStyle(patch);
  };

  const onCustomFont = async (file: File | undefined) => {
    if (!file) return;
    const family = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[^A-Za-z0-9 _-]/g, '') || 'Custom font';
    try {
      const face = new FontFace(family, await file.arrayBuffer());
      await face.load();
      document.fonts.add(face);
      setCustomFonts((f) => (f.includes(family) ? f : [...f, family]));
      patchStyle({ fontFamily: family });
      setFontError(null);
    } catch {
      setFontError('Could not load that font file — try a .ttf, .otf or .woff2 file.');
    }
  };

  const trackTargets = project
    ? project.tracks.flatMap((t) => t.clips).filter((c) => c.id !== clip?.id && (c.type === 'video' || c.type === 'image'))
    : [];

  const num = (label: string, value: number, min: number, max: number, step: number, onChange: (v: number) => void) => (
    <label className="flex items-center justify-between gap-2 text-xs">
      {label}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-20 rounded-md border border-[${BORDER}] bg-[#242424] px-2 py-1 text-xs`}
      />
    </label>
  );

  const toggle = (label: string, checked: boolean, onChange: (v: boolean) => void, note?: string) => (
    <div>
      <label className="flex items-center justify-between gap-2 text-xs">
        <span>{label}</span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          onClick={() => onChange(!checked)}
          className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-[${TEAL}]' : 'bg-[#3D3D3D]'}`}
        >
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
        </button>
      </label>
      {note && <p className="mt-1 text-[11px] leading-relaxed text-[#8A8A8A]">{note}</p>}
    </div>
  );

  const openModify = () => {
    if (!project) return;
    setModifyRatio(project.aspectRatio);
    setModifyW(project.resolution.width);
    setModifyH(project.resolution.height);
    setModifyFps(project.fps);
    setModifyOpen(true);
  };

  /* ---------------- Segment Basic panel (v1.0.16, GAP-02/03) ---------------- */
  // CapCut: selecting an effect/filter segment shows only "Basic".
  // Effects show Intensity + their parameters (same controls as the
  // applied-effect UI); Tools show Intensity ONLY.
  if (segment && !clip) {
    const def = anyEffectDef(segment.effect.name);
    const params = def && 'params' in def ? def.params : undefined;
    const glslParams: { p1?: { default: number; label: string; max: number; min: number; step: number }; p2?: { default: number; label: string; max: number; min: number; step: number } } | undefined =
      def && 'body' in def ? { p1: def.p1, p2: def.p2 } : undefined;
    const isTool = segment.kind === 'tool';
    return (
      <aside
        className="w-[min(520px,28vw)] shrink-0 overflow-y-auto border-l text-[#F2F2F2]"
        style={{ backgroundColor: BG, borderColor: BORDER }}
        aria-label="Basic"
      >
        <div className="p-4">
          <h2 className="text-sm font-semibold" style={{ color: TEAL }}>Basic</h2>
          <p className="mt-1 text-xs font-semibold text-[#D8D8D8]">{def?.name ?? segment.effect.name}</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-[#8A8A8A]">
            {isTool ? 'Filter tool' : 'Effect'} segment · {segment.start.toFixed(2)}s – {(segment.start + segment.duration).toFixed(2)}s
            {segmentTarget ? ` on “${segmentTarget.name}”` : ''} · applies only inside its span. Drag the segment’s edges on the timeline to change the span.
          </p>
          <label className="mt-3 flex items-center gap-2 text-xs">
            Intensity
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={segment.effect.intensity}
              onChange={(e) => updateEffectSegment(segment.id, { intensity: Number(e.target.value) })}
              className="flex-1"
              aria-label={`${def?.name ?? segment.effect.name} intensity`}
            />
            <span className="w-10 text-right font-mono">{Math.round(segment.effect.intensity * 100)}%</span>
          </label>
          {isTool && (
            <p className="mt-2 text-[11px] leading-relaxed text-[#8A8A8A]">Intensity only — tools have no other settings.</p>
          )}
          {!isTool && params &&
            Object.entries(params).map(([key, p]) => (
              <label key={key} className="mt-2 flex items-center gap-2 text-xs">
                {p.label}
                <input
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={typeof segment.effect.params[key] === 'number' ? (segment.effect.params[key] as number) : p.default}
                  onChange={(e) => updateEffectSegment(segment.id, { params: { [key]: Number(e.target.value) } })}
                  className="flex-1"
                  aria-label={p.label}
                />
                <span className="w-10 text-right font-mono">{typeof segment.effect.params[key] === 'number' ? (segment.effect.params[key] as number) : p.default}</span>
              </label>
            ))}
          {!isTool && glslParams &&
            (['p1', 'p2'] as const).map((key) => {
              const p = glslParams[key];
              if (!p) return null;
              return (
                <label key={key} className="mt-2 flex items-center gap-2 text-xs">
                  {p.label}
                  <input
                    type="range"
                    min={p.min}
                    max={p.max}
                    step={p.step}
                    value={typeof segment.effect.params[key] === 'number' ? (segment.effect.params[key] as number) : p.default}
                    onChange={(e) => updateEffectSegment(segment.id, { params: { [key]: Number(e.target.value) } })}
                    className="flex-1"
                    aria-label={p.label}
                  />
                  <span className="w-10 text-right font-mono">{typeof segment.effect.params[key] === 'number' ? (segment.effect.params[key] as number) : p.default}</span>
                </label>
              );
            })}
          {!isTool && !params && !glslParams?.p1 && !glslParams?.p2 && (
            <p className="mt-2 text-[11px] leading-relaxed text-[#8A8A8A]">No additional settings — Intensity only.</p>
          )}
          <button
            type="button"
            onClick={() => removeEffectSegment(segment.id)}
            className="mt-4 rounded-md border border-[#3D3D3D] px-2 py-1 text-xs text-red-300 hover:border-red-400"
            aria-label={`Delete ${def?.name ?? segment.effect.name} segment`}
          >
            Delete segment
          </button>
        </div>
      </aside>
    );
  }

  /* ---------------- Details panel (nothing selected) ---------------- */
  // v1.0.2 D5(a): CapCut shows "Color space — Rec. 709 SDR" only once a
  // clip exists on the timeline (v05/v06 frames); the empty project has
  // no Color space row.
  const hasClips = projectHasClips(project);
  if (!clip) {
    return (
      <aside
        className="w-[min(520px,28vw)] shrink-0 overflow-y-auto border-l text-[#F2F2F2]"
        style={{ backgroundColor: BG, borderColor: BORDER }}
        aria-label="Details"
      >
        <div className="p-4">
          <h2 className="text-sm font-semibold" style={{ color: TEAL }}>Details</h2>
          <dl className="mt-4 space-y-3 text-xs">
            {/* v1.0.37: rows/order/values from v20 — see P19. */}
            <div className="flex items-center justify-between gap-2 pb-1">
              <dt className="text-[#A8A8A8]">Name:</dt>
              <dd className="truncate font-medium">{project?.name ?? 'Untitled Project'}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 pb-1">
              <dt className="text-[#A8A8A8]">Path:</dt>
              <dd className="truncate" title="Projects are stored in this browser on this computer">Browser storage (this computer)</dd>
            </div>
            <div className="flex items-center justify-between gap-2 pb-1">
              <dt className="text-[#A8A8A8]">Imported media:</dt>
              <dd>Stay in original location</dd>
            </div>
            <div className="flex items-center justify-between gap-2 pb-1">
              <dt className="text-[#A8A8A8]">
                Arrange layers{' '}
                <span title="When on, clips can be dragged freely between tracks; when off, the layer order is locked." className="cursor-help text-[#6E6E6E]">ⓘ</span>:
              </dt>
              <dd>
                <button
                  type="button"
                  role="switch"
                  aria-checked={arrangeLayers}
                  aria-label="Arrange layers"
                  title={arrangeLayers ? 'Arrange layers on — clips can be dragged freely between tracks' : 'Arrange layers off — layer order is locked'}
                  onClick={() => setArrangeLayers(!arrangeLayers)}
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${arrangeLayers ? 'bg-[#00D9D9]' : 'bg-[#3D3D3D]'}`}
                >
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${arrangeLayers ? 'left-[18px]' : 'left-0.5'}`} />
                </button>
                <span className="ml-2">{arrangeLayers ? 'Turned on' : 'Turned off'}</span>
              </dd>
            </div>
            <div className="border-b pb-3" style={{ borderColor: BORDER }}>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#A8A8A8]">
                  Proxy:{' '}
                  <span title="Proxy preview caps the preview render height for smoother playback (Settings → Performance). Export always uses full resolution." className="cursor-help text-[#6E6E6E]">ⓘ</span>
                </dt>
                <dd>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={proxyEnabled}
                    aria-label="Proxy"
                    title={proxyEnabled ? `Proxy on — preview capped at ${proxyResolution}p` : 'Proxy off — preview renders at full resolution'}
                    onClick={() => setProxyEnabled(!proxyEnabled)}
                    className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${proxyEnabled ? 'bg-[#00D9D9]' : 'bg-[#3D3D3D]'}`}
                  >
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${proxyEnabled ? 'left-[18px]' : 'left-0.5'}`} />
                  </button>
                  <span className="ml-2">{proxyEnabled ? 'Turned on' : 'Turned off'}</span>
                </dd>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 pb-1">
              <dt className="text-[#A8A8A8]">Aspect ratio:</dt>
              <dd>{detailsAspectLabel(aspectRatio)}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 pb-1">
              <dt className="text-[#A8A8A8]">Resolution:</dt>
              <dd title={project ? `${project.resolution.width} × ${project.resolution.height}` : undefined}>Adapted</dd>
            </div>
            {hasClips && (
              <div className="flex items-center justify-between gap-2 pb-1">
                <dt className="text-[#A8A8A8]">Color space:</dt>
                <dd>Rec. 709 SDR</dd>
              </div>
            )}
          </dl>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={openModify}
              className="rounded-md bg-[#3D3D3D] px-4 py-1.5 text-xs font-semibold text-[#F2F2F2]"
            >
              Modify
            </button>
          </div>
        </div>
        {modifyOpen && project && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" role="dialog" aria-label="Project settings">
            <div className="w-80 max-w-[calc(100vw-32px)] space-y-3 rounded-lg p-4" style={{ backgroundColor: PANEL, border: `1px solid ${BORDER}` }}>
              <h3 className="text-sm font-semibold">Project settings</h3>
              <label className="flex items-center justify-between gap-2 text-xs">
                Aspect ratio
                <select value={modifyRatio} onChange={(e) => setModifyRatio(e.target.value as AspectRatio)} className={inputCls} aria-label="Aspect ratio">
                  {RATIO_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center justify-between gap-2 text-xs">
                Resolution width
                <input type="number" min={16} max={7680} value={modifyW} onChange={(e) => setModifyW(Number(e.target.value) || 1920)} className="w-24 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs" />
              </label>
              <label className="flex items-center justify-between gap-2 text-xs">
                Resolution height
                <input type="number" min={16} max={7680} value={modifyH} onChange={(e) => setModifyH(Number(e.target.value) || 1080)} className="w-24 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs" />
              </label>
              <label className="flex items-center justify-between gap-2 text-xs">
                Frame rate (fps)
                <input type="number" min={1} max={120} value={modifyFps} onChange={(e) => setModifyFps(Number(e.target.value) || 30)} className="w-24 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs" />
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setModifyOpen(false)} className={btnCls}>Cancel</button>
                <button
                  type="button"
                  onClick={() => {
                    setAspectRatio(modifyRatio);
                    updateProjectSettings({ fps: modifyFps, resolution: { height: modifyH, width: modifyW } });
                    setModifyOpen(false);
                  }}
                  className="rounded-md px-4 py-1.5 text-xs font-semibold"
                  style={{ backgroundColor: TEAL, color: '#062A2A' }}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}
      </aside>
    );
  }

  /* ---------------- Clip inspector: icon rail + one sub-panel ---------------- */
  const rail = railFor(clip);
  const resetTransform = () => updateSelectedClip({ positionX: 0, positionY: 0, rotation: 0, scale: 1, scaleX: 1, scaleY: 1 });

  const backgroundPanel = (
          <div className="mt-4 space-y-4">
            <div className="flex gap-2">
              {([
                { id: 'color', label: 'Color' },
                { id: 'blur', label: 'Blur' },
                { id: 'image', label: 'Image' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={bgMode === m.id && clip.background.type === m.id}
                  onClick={() => {
                    setBgMode(m.id);
                    setBackground({ type: m.id });
                  }}
                  className={`flex-1 rounded-md border px-2 py-2 text-xs ${clip.background.type === m.id ? activeCls : inactiveCls}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] leading-relaxed text-[#8A8A8A]">
              The background fills the clip&apos;s letterbox area (the canvas around the clip when it does not fill the frame).
            </p>
            {clip.background.type === 'image' ? (
              <div className="space-y-3">
                {BACKGROUND_CATEGORIES.map((cat) => (
                  <div key={cat}>
                    <p className="text-[11px] font-semibold text-[#A8A8A8]">{cat}</p>
                    <div className="mt-1 grid grid-cols-4 gap-1">
                      {BACKGROUND_CATALOG.filter((b) => b.category === cat).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          title={`${b.name} — ${b.description}`}
                          aria-label={`Background ${b.name}`}
                          aria-pressed={clip.background.imageSrc === backgroundThumbnail(b)}
                          onClick={() => setBackground({ imageSrc: backgroundThumbnail(b), type: 'image' })}
                          className="overflow-hidden rounded border border-[#2E2E2E] hover:border-[#00D9D9]"
                        >
                          <img src={backgroundThumbnail(b)} alt={b.name} className="h-8 w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <label className="block text-xs">
                  <span className="text-[#A8A8A8]">Background image URL</span>
                  <input
                    type="text"
                    value={clip.background.imageSrc?.startsWith('data:') ? '' : clip.background.imageSrc ?? ''}
                    onChange={(e) => setBackground({ imageSrc: e.target.value || undefined })}
                    placeholder="https://… or media URL"
                    className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs"
                  />
                </label>
              </div>
            ) : (
              <label className="flex items-center justify-between gap-2 text-xs">
                Background color
                <span className="flex items-center gap-2">
                  <input
                    type="color"
                    value={clip.background.color}
                    onChange={(e) => applyBgColor(e.target.value)}
                    aria-label="Background colour"
                    className="h-6 w-10 cursor-pointer rounded border border-[#2E2E2E] bg-[#242424]"
                  />
                  <span className="font-mono">{clip.background.color}</span>
                </span>
              </label>
            )}
            {recents.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-[#A8A8A8]">Recents</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {recents.map((c) => (
                    <button key={c} type="button" title={c} aria-label={`Recent colour ${c}`} onClick={() => applyBgColor(c)} className="h-7 w-7 rounded border border-[#2E2E2E]" style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="text-[11px] font-semibold text-[#A8A8A8]">Brand Color</p>
              <button
                type="button"
                title="Brand colour — applies as the background colour"
                onClick={() => applyBgColor(brandColor)}
                className="mt-1 flex items-center gap-2 rounded-md border border-[#2E2E2E] px-2 py-1.5 text-xs"
              >
                <span className="h-6 w-6 rounded" style={{ backgroundColor: brandColor }} />
                <span className="font-mono">{brandColor}</span>
              </button>
              <input
                type="color"
                value={brandColor}
                onChange={(e) => setBrandColor(e.target.value)}
                aria-label="Brand colour"
                className="mt-1 h-6 w-10 cursor-pointer rounded border border-[#2E2E2E] bg-[#242424]"
              />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[#A8A8A8]">Recommended</p>
              <div className="mt-1 grid grid-cols-6 gap-1">
                {RECOMMENDED_COLORS.map((c) => (
                  <button key={c} type="button" title={c} aria-label={`Recommended colour ${c}`} onClick={() => applyBgColor(c)} className="h-8 w-full rounded border border-[#2E2E2E]" style={{ backgroundColor: c }} />
                ))}
              </div>
            </div>
            <button type="button" onClick={() => applyBackgroundToAll(clip.background)} className={`w-full rounded-md border px-2 py-1.5 text-xs ${inactiveCls}`}>
              Apply to all
            </button>
          </div>
        );

  const smartPanel = (
          <div className="mt-4 space-y-2">
            {([
              { id: 'auto-reframe', label: 'Auto reframe', pro: true, note: 'Change aspect ratios' },
              { id: 'enhance', label: 'Retouch', pro: false, note: 'Beauty enhancement' },
              { id: 'background-removal', label: 'Remove background', pro: true, note: 'Cut the subject out of the frame' },
              { id: 'camera-tracking', label: 'Camera tracking', pro: true, note: 'Camera follows a selected subject' },
              { id: 'enhance', label: 'Relight', pro: false, note: 'Enhance lighting' },
              { id: 'ai-movement', label: 'AI movement', pro: false, note: 'Dynamic camera movements' },
              { id: 'optical-flow', label: 'Optical flow', pro: false, note: 'Smoother motion with intermediate frames' },
            ] as const).map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={() => setAiToolsOverlay(row.id)}
                className="flex w-full items-center justify-between gap-2 rounded-md border border-[#2E2E2E] bg-[#1E1E1E] px-3 py-2.5 text-left text-xs hover:border-[#00D9D9]"
              >
                <span>
                  <span className="block font-medium">{row.label}</span>
                  <span className="block text-[11px] text-[#8A8A8A]">{row.note}</span>
                </span>
                {row.pro && (
                  <span title="Pro feature — export needs a Pro or Ultra plan. Join Pro to use it in exports." className="shrink-0 text-[#00D9D9]" aria-label="Pro feature">◆</span>
                )}
              </button>
            ))}
            <section className="space-y-2 border-t pt-3" style={{ borderColor: BORDER }}>
              <h3 className="text-xs font-semibold text-[#D8D8D8]">Camera tracking — manual track points</h3>
              <p className="text-[11px] leading-relaxed text-[#8A8A8A]">
                Manual tracking points — automatic detection is not in this build. Attach this clip to a video clip, then click “Add track points” and click on the preview at different playhead times; the clip’s position interpolates between your points.
              </p>
              <label className="block text-xs">
                <span className="text-[#A8A8A8]">Follow clip</span>
                <select
                  value={clip.tracking?.targetClipId ?? ''}
                  onChange={(e) => setTracking(e.target.value || null)}
                  className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs"
                  aria-label="Tracking target clip"
                >
                  <option value="">Not attached</option>
                  {trackTargets.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </label>
              {clip.tracking && (
                <>
                  <button
                    type="button"
                    onClick={() => setTrackingMode(!trackingMode)}
                    aria-pressed={trackingMode}
                    className={`w-full rounded-md border px-2 py-1.5 text-xs ${trackingMode ? activeCls : inactiveCls}`}
                  >
                    {trackingMode ? 'Stop adding points (click again)' : 'Add track points'}
                  </button>
                  {trackingMode && <p className="text-[11px] text-[#8A8A8A]">Click on the preview to add a point at the current playhead time.</p>}
                  {clip.tracking.points.length > 0 && (
                    <ul className="space-y-0.5 text-[11px] text-[#A8A8A8]">
                      {clip.tracking.points.map((pt, i) => (
                        <li key={`${pt.time}-${i}`} className="font-mono">
                          {pt.time.toFixed(2)}s → x {pt.x.toFixed(2)}, y {pt.y.toFixed(2)}
                        </li>
                      ))}
                    </ul>
                  )}
                  <button type="button" onClick={clearTrackPoints} className={btnCls}>Clear track points</button>
                </>
              )}
            </section>
          </div>
        );
  const applyBgColor = (color: string) => {
    setBackground({ color, type: 'color' });
    setRecents((r) => [color, ...r.filter((c) => c !== color)].slice(0, 8));
  };

  /** CapCut-format value box with up/down steppers (BUG-CF-127/133). */
  const stepperBox = (value: number, onCommit: (v: number) => void, ariaLabel: string, decimals = 0) => (
    <span className="flex shrink-0 items-center">
      <input
        type="number"
        value={decimals > 0 ? value.toFixed(decimals) : value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onCommit(n);
        }}
        aria-label={ariaLabel}
        className="w-14 rounded-l-md border border-[#2E2E2E] bg-[#242424] px-1 py-1 text-center text-xs outline-none"
      />
      <span className="flex flex-col rounded-r-md border border-l-0 border-[#2E2E2E] bg-[#242424]">
        <button type="button" onClick={() => onCommit(value + 1)} aria-label={`Increase ${ariaLabel}`} className="px-1 text-[8px] leading-[11px] text-[#A8A8A8] hover:text-[#F2F2F2]">▲</button>
        <button type="button" onClick={() => onCommit(value - 1)} aria-label={`Decrease ${ariaLabel}`} className="px-1 text-[8px] leading-[11px] text-[#A8A8A8] hover:text-[#F2F2F2]">▼</button>
      </span>
    </span>
  );

  /** Uniform scale ON (default) moves scale/scaleX/scaleY together;
   * OFF, the Scale slider drives scale + scaleX and the Scale Y row
   * drives scaleY alone; the preview renders both axes (Phase 8). */
  const setScale = (v: number) => {
    const clamped = Math.min(10, Math.max(0.05, v));
    if (!clip) return;
    if (clip.uniformScale) updateSelectedClip({ scale: clamped, scaleX: clamped, scaleY: clamped });
    else updateSelectedClip({ scale: clamped, scaleX: clamped });
  };

  const flipBtnCls = (active: boolean) =>
    `flex h-8 w-8 items-center justify-center rounded-md border ${active ? 'border-[#00D9D9] bg-[#00D9D9]/10 text-[#00D9D9]' : 'border-[#2E2E2E] text-[#A8A8A8] hover:text-[#F2F2F2]'}`;

  return (
    <aside
      className="flex w-[min(520px,28vw)] shrink-0 overflow-hidden border-l text-[#F2F2F2]"
      style={{ backgroundColor: BG, borderColor: BORDER }}
      aria-label="Properties"
    >
      {/* Vertical icon rail */}
      <nav className="flex w-14 shrink-0 flex-col items-center gap-1 border-r py-2" style={{ borderColor: BORDER, backgroundColor: PANEL }} aria-label="Inspector panels">
        {RAIL_META.filter((m) => rail.includes(m.id)).map((m) => {
          const Icon = m.icon;
          const active = openPanel === m.id;
          // v1.0.35: the first rail item is named after the clip type
          // (Text / Sticker / Image), not always "Video".
          const label = m.id === 'video'
            ? clip.type === 'text' ? 'Text' : clip.type === 'sticker' ? 'Sticker' : clip.type === 'image' ? 'Image' : m.label
            : m.label;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={active}
              aria-label={label}
              title={label}
              onClick={() => setOpenPanel(m.id)}
              className={`flex w-12 flex-col items-center gap-0.5 rounded-md px-1 py-1.5 text-[10px] leading-tight ${active ? 'text-[#00D9D9]' : 'text-[#A8A8A8] hover:text-[#F2F2F2]'}`}
            >
              <Icon size={20} />
              <span className="text-center">{label}</span>
            </button>
          );
        })}
        <button
          type="button"
          aria-label="Close inspector"
          title="Close inspector"
          onClick={() => selectClip(null)}
          className="mt-auto flex w-12 flex-col items-center gap-0.5 rounded-md px-1 py-1.5 text-[10px] text-[#A8A8A8] hover:text-[#F2F2F2]"
        >
          <IconClose size={18} />
          <span>Close</span>
        </button>
      </nav>

      {/* One sub-panel at a time */}
      <div className="min-w-0 flex-1 overflow-y-auto p-4">
        <h2 className="truncate text-sm font-semibold" style={{ color: TEAL }}>{clip.name}</h2>
        <p className="mt-0.5 truncate text-[11px] text-[#8A8A8A]">
          {clip.type} · {clip.duration.toFixed(2)}s · start {clip.start.toFixed(2)}s
        </p>

        {openPanel === 'video' && (
          <div className="mt-4 space-y-4">
            {!isText && !isAudioClip && (
              <div className="flex gap-1" role="tablist" aria-label="Video sub-tabs">
                {([
                  ['basic', 'Basic'],
                  ['cutout', 'Remove BG'],
                  ['mask', 'Mask'],
                  ['enhance', 'Retouch'],
                ] as const).map(([sub, label]) => (
                  <button
                    key={sub}
                    type="button"
                    role="tab"
                    aria-selected={videoSub === sub}
                    aria-label={label}
                    onClick={() => setVideoSub(sub)}
                    className={`rounded-md border px-3 py-1 text-xs ${videoSub === sub ? activeCls : inactiveCls}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {videoSub === 'basic' && isText && style && clip.text && (
              <section className="space-y-2">
                <h3 className="text-xs font-semibold text-[#D8D8D8]">Text</h3>
                <label className="block text-xs">
                  <span className="text-[#A8A8A8]">Text</span>
                  <textarea
                    value={style.content}
                    onChange={(e) => patchStyle({ content: e.target.value })}
                    rows={2}
                    aria-label="Text content"
                    className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs"
                  />
                </label>
                <div className="relative block text-xs">
                  <span className="text-[#A8A8A8]">Font</span>
                  <button
                    type="button"
                    onClick={() => setFontMenuOpen((v) => !v)}
                    aria-haspopup="listbox"
                    aria-expanded={fontMenuOpen}
                    aria-label="Font family"
                    className="mt-1 flex w-full items-center justify-between rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-left text-xs"
                    style={{ fontFamily: style.fontFamily }}
                  >
                    <span className="truncate">
                      {customFonts.includes(style.fontFamily)
                        ? `${style.fontFamily} (uploaded)`
                        : style.fontFamily === FONT_STACKS[0].stack
                          ? 'Default'
                          : (FONT_CATALOG.find((f) => f.stack === style.fontFamily)?.family ??
                            FONT_STACKS.slice(1, 4).find((f) => f.stack === style.fontFamily)?.label ??
                            'Default')}
                    </span>
                    <span aria-hidden="true" className="text-[#8A8A8A]">⌄</span>
                  </button>
                  {fontMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setFontMenuOpen(false)} />
                      <div role="listbox" aria-label="Font family" className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] shadow-2xl">
                        <div className="max-h-64 overflow-y-auto py-1">
                          {fontFavorites.length > 0 && (
                            <>
                              <p className="px-3 pb-0.5 pt-1.5 text-[11px] font-semibold text-[#8A8A8A]">My Favorites</p>
                              {FONT_CATALOG.filter((f) => fontFavorites.includes(f.id)).map((f) => (
                                <button key={`fav-${f.id}`} type="button" role="option" aria-selected={style.fontFamily === f.stack} onClick={() => { patchStyle({ fontFamily: f.stack }); setFontMenuOpen(false); }} className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-[#2E2E2E] ${style.fontFamily === f.stack ? 'text-[#00D9D9]' : ''}`} style={{ fontFamily: f.stack }}>
                                  {f.family}
                                </button>
                              ))}
                            </>
                          )}
                          <p className="px-3 pb-0.5 pt-1.5 text-[11px] font-semibold text-[#8A8A8A]">Vexora preset</p>
                          <button type="button" role="option" aria-selected={style.fontFamily === FONT_STACKS[0].stack} onClick={() => { patchStyle({ fontFamily: FONT_STACKS[0].stack }); setFontMenuOpen(false); }} className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-[#2E2E2E] ${style.fontFamily === FONT_STACKS[0].stack ? 'text-[#00D9D9]' : ''}`} style={{ fontFamily: FONT_STACKS[0].stack }}>
                            Default
                          </button>
                          {FONT_CATALOG.map((f) => (
                            <button key={f.id} type="button" role="option" aria-selected={style.fontFamily === f.stack} onClick={() => { patchStyle({ fontFamily: f.stack }); setFontMenuOpen(false); }} className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-[#2E2E2E] ${style.fontFamily === f.stack ? 'text-[#00D9D9]' : ''}`} style={{ fontFamily: f.stack }}>
                              {f.family}
                            </button>
                          ))}
                          {FONT_STACKS.slice(1, 4).map((f) => (
                            <button key={f.id} type="button" role="option" aria-selected={style.fontFamily === f.stack} onClick={() => { patchStyle({ fontFamily: f.stack }); setFontMenuOpen(false); }} className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-[#2E2E2E] ${style.fontFamily === f.stack ? 'text-[#00D9D9]' : ''}`} style={{ fontFamily: f.stack }}>
                              {f.label}
                            </button>
                          ))}
                          {!commercialUseOnly &&
                            customFonts.map((f) => (
                              <button key={f} type="button" role="option" aria-selected={style.fontFamily === f} onClick={() => { patchStyle({ fontFamily: f }); setFontMenuOpen(false); }} className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-[#2E2E2E] ${style.fontFamily === f ? 'text-[#00D9D9]' : ''}`} style={{ fontFamily: f }}>
                                {f} (uploaded)
                              </button>
                            ))}
                        </div>
                        <div className="flex items-center justify-between border-t border-[#2E2E2E] px-3 py-2">
                          <span className="text-xs text-[#D8D8D8]">Commercial use</span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={commercialUseOnly}
                            aria-label="Commercial use"
                            onClick={() => setCommercialUseOnly((v) => !v)}
                            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${commercialUseOnly ? 'bg-[#00D9D9]' : 'bg-[#3D3D3D]'}`}
                          >
                            <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${commercialUseOnly ? 'left-[18px]' : 'left-0.5'}`} />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
                <label className="block text-xs">
                  <span className="text-[#A8A8A8]">Upload a custom font (.ttf / .otf / .woff2)</span>
                  <input type="file" accept=".ttf,.otf,.woff,.woff2" onChange={(e) => void onCustomFont(e.target.files?.[0])} className="mt-1 block w-full text-[11px] text-[#A8A8A8]" />
                </label>
                {fontError && <p className="text-[11px] text-red-400">{fontError}</p>}
                <p className="text-[11px] leading-relaxed text-[#8A8A8A]">Commercial Use: the 40 fonts in the list above are open-license (SIL OFL / Apache), plus the system stacks, so the Commercial use toggle keeps them all and hides uploaded fonts, whose licence is unknown. An uploaded font works in this session; reload the page and it must be uploaded again (the project keeps only the font name).</p>
                {num('Size', style.fontSize, 8, 200, 1, (v) => patchStyle({ fontSize: Math.min(200, Math.max(8, v)) }))}
                <div className="flex gap-1">
                  {(['bold', 'italic', 'underline'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-label={k}
                      title={k}
                      aria-pressed={style[k]}
                      onClick={() => patchStyle({ [k]: !style[k] })}
                      className={`flex-1 rounded-md border px-2 py-1 text-xs capitalize ${style[k] ? activeCls : inactiveCls}`}
                    >
                      {k === 'bold' ? 'B' : k === 'italic' ? 'I' : 'U'}
                    </button>
                  ))}
                  {(['left', 'center', 'right'] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      aria-label={`Align ${a}`}
                      aria-pressed={style.align === a}
                      onClick={() => patchStyle({ align: a })}
                      className={`flex-1 rounded-md border px-2 py-1 text-[11px] capitalize ${style.align === a ? activeCls : inactiveCls}`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                {num('Line spacing', style.lineSpacing, 0.8, 3, 0.1, (v) => patchStyle({ lineSpacing: Math.min(3, Math.max(0.8, v)) }))}
                <label className="flex items-center justify-between gap-2 text-xs">
                  Fill
                  <input type="color" value={style.fill === 'transparent' ? '#ffffff' : style.fill} onChange={(e) => patchStyle({ fill: e.target.value, fillGradient: null })} aria-label="Fill colour" className="h-6 w-10 cursor-pointer rounded border border-[#2E2E2E] bg-[#242424]" />
                </label>
                <label className="flex items-center justify-between gap-2 text-xs">
                  Fill gradient
                  <select
                    value={style.fillGradient ?? ''}
                    onChange={(e) => patchStyle({ fillGradient: e.target.value || null })}
                    className="rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1"
                    aria-label="Fill gradient"
                  >
                    <option value="">Solid fill</option>
                    <option value="linear-gradient(90deg, #00D9D9 0%, #06B6D4 100%)">Teal → Cyan</option>
                    <option value="linear-gradient(90deg, #F97316 0%, #FDE68A 100%)">Sunset</option>
                    <option value="linear-gradient(90deg, #F43F5E 0%, #EC4899 100%)">Rose</option>
                  </select>
                </label>
                <label className="flex items-center justify-between gap-2 text-xs">
                  Stroke colour
                  <input type="color" value={style.strokeColor} onChange={(e) => patchStyle({ strokeColor: e.target.value })} aria-label="Stroke colour" className="h-6 w-10 cursor-pointer rounded border border-[#2E2E2E] bg-[#242424]" />
                </label>
                {num('Stroke width', style.strokeWidth, 0, 20, 1, (v) => patchStyle({ strokeWidth: Math.min(20, Math.max(0, v)) }))}
                <label className="flex items-center justify-between gap-2 text-xs">
                  Background box
                  <input type="color" value={style.backgroundColor === 'transparent' ? '#000000' : style.backgroundColor} onChange={(e) => patchStyle({ backgroundColor: e.target.value })} aria-label="Background box colour" className="h-6 w-10 cursor-pointer rounded border border-[#2E2E2E] bg-[#242424]" />
                </label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => patchStyle({ backgroundColor: 'transparent' })} className={btnCls}>No background</button>
                  {num('Box padding', style.backgroundPadding, 0, 60, 1, (v) => patchStyle({ backgroundPadding: Math.min(60, Math.max(0, v)) }))}
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={style.shadow.enabled} onChange={(e) => patchStyle({ shadow: { ...style.shadow, enabled: e.target.checked } })} />
                  Shadow
                </label>
                {style.shadow.enabled && (
                  <>
                    <label className="flex items-center justify-between gap-2 text-xs">
                      Shadow colour
                      <input type="color" value={style.shadow.color} onChange={(e) => patchStyle({ shadow: { ...style.shadow, color: e.target.value } })} aria-label="Shadow colour" className="h-6 w-10 cursor-pointer rounded border border-[#2E2E2E] bg-[#242424]" />
                    </label>
                    {num('Shadow blur', style.shadow.blur, 0, 50, 1, (v) => patchStyle({ shadow: { ...style.shadow, blur: v } }))}
                    {num('Shadow offset X', style.shadow.offsetX, -50, 50, 1, (v) => patchStyle({ shadow: { ...style.shadow, offsetX: v } }))}
                    {num('Shadow offset Y', style.shadow.offsetY, -50, 50, 1, (v) => patchStyle({ shadow: { ...style.shadow, offsetY: v } }))}
                  </>
                )}
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={style.glow.enabled} onChange={(e) => patchStyle({ glow: { ...style.glow, enabled: e.target.checked } })} />
                  Glow
                </label>
                {style.glow.enabled && (
                  <>
                    <label className="flex items-center justify-between gap-2 text-xs">
                      Glow colour
                      <input type="color" value={style.glow.color} onChange={(e) => patchStyle({ glow: { ...style.glow, color: e.target.value } })} aria-label="Glow colour" className="h-6 w-10 cursor-pointer rounded border border-[#2E2E2E] bg-[#242424]" />
                    </label>
                    {num('Glow blur', style.glow.blur, 0, 60, 1, (v) => patchStyle({ glow: { ...style.glow, blur: v } }))}
                  </>
                )}
                <label className="block text-xs">
                  <span className="text-[#A8A8A8]">Loop animation</span>
                  <select
                    value={clip.animationLoop?.kind ?? 'none'}
                    onChange={(e) => updateSelectedClip({ animationLoop: { duration: clip.animationLoop?.duration ?? 2, kind: e.target.value as LoopAnimationKind } })}
                    className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs"
                    aria-label="Loop animation"
                  >
                    {(Object.keys(LOOP_ANIMATION_LABELS) as LoopAnimationKind[]).map((k) => (
                      <option key={k} value={k}>{LOOP_ANIMATION_LABELS[k]}</option>
                    ))}
                  </select>
                </label>
                <div>
                  <p className="text-[11px] font-semibold text-[#A8A8A8]">Presets</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {TEXT_STYLE_PRESETS.map((p) => (
                      <button key={p.id} type="button" onClick={() => patchStyle({ ...p.style, content: style.content })} title={p.description} className={btnCls}>
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
                <button type="button" onClick={applyTextStyleToAll} className={`w-full rounded-md border px-2 py-1.5 text-xs ${inactiveCls}`}>
                  Apply to all text clips
                </button>
                <p className="text-[11px] leading-relaxed text-[#8A8A8A]">
                  {clip.text?.tts
                    ? `Narration clip — speaks once with voice "${clip.text.tts.voice || 'default'}" at ${clip.text.tts.rate}× rate when the playhead enters it.`
                    : 'Text-to-speech narration is added from the Captions / narration tools; a narration clip speaks once when the playhead enters it.'}
                </p>
              </section>
            )}

            {videoSub === 'basic' && !isText && !isAudioClip && (
              <>
                <section className="min-w-0 space-y-2 border-t pt-3" style={{ borderColor: BORDER }}>
                  <h3 className="text-xs font-semibold text-[#D8D8D8]">Blend</h3>
                  <label className="flex min-w-0 items-center justify-between gap-2 text-xs">
                    Mode
                    <select
                      value={adj?.blendMode ?? 'normal'}
                      onChange={(e) => updateAdjustment({ blendMode: e.target.value as BlendMode })}
                      className="min-w-0 shrink-0 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1"
                      aria-label="Blend mode"
                    >
                      {BLEND_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex min-w-0 items-center gap-2 text-xs">
                    <span className="w-16 shrink-0">Opacity</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={clip.opacity}
                      onChange={(e) => updateSelectedClip({ opacity: Number(e.target.value) })}
                      className="min-w-0 flex-1"
                      aria-label="Opacity"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={Math.round(clip.opacity * 100)}
                      onChange={(e) => updateSelectedClip({ opacity: Math.min(1, Math.max(0, Number(e.target.value) / 100)) })}
                      aria-label="Opacity percent"
                      className="w-16 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs"
                    />
                    <span className="text-[#A8A8A8]">%</span>
                    <button type="button" onClick={() => updateSelectedClip({ opacity: 1 })} title="Reset opacity to 100%" className={btnCls}>Reset</button>
                  </label>
                  {adj && (
                    <>
                      {toggle('Stabilize', clip.aiStabilize, (v) => updateSelectedClip({ aiStabilize: v }), clip.aiStabilization.length > 0 ? 'Motion correction from the analysed trajectory.' : 'Run Smart tools → Stabilize first to analyse motion, then this applies it.')}
                      {toggle('Reduce image noise', adj.denoise > 0, (v) => updateAdjustment({ denoise: v ? 0.5 : 0 }), 'Applies a light spatial soften in the preview.')}
                      {toggle('Remove flicker', clip.removeFlicker, (v) => updateSelectedClip({ removeFlicker: v }), 'Damps frame-to-frame brightness flicker in preview and export.')}
                    </>
                  )}
                </section>

                <section className="space-y-2 border-t pt-3" style={{ borderColor: BORDER }}>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setTransformOpen((v) => !v)}
                      aria-expanded={transformOpen}
                      className="flex items-center gap-1 text-xs font-semibold text-[#D8D8D8]"
                    >
                      <span className={`inline-block text-[#A8A8A8] transition-transform ${transformOpen ? 'rotate-90' : ''}`}>›</span>
                      Position &amp; Size
                    </button>
                    <span className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          addKeyframeAtPlayhead('positionX');
                          addKeyframeAtPlayhead('positionY');
                          addKeyframeAtPlayhead('scale');
                          addKeyframeAtPlayhead('rotation');
                        }}
                        title="Add keyframes for position, scale and rotation at the playhead"
                        aria-label="Add transform keyframes"
                        className={btnCls}
                      >
                        ◆
                      </button>
                      <button type="button" onClick={resetTransform} title="Reset scale, position and rotation" className={btnCls}>↻ Reset</button>
                    </span>
                  </div>
                  {transformOpen && (
                    <>
                      <label className="flex items-center gap-2 text-xs">
                        <span className="w-16 shrink-0">Scale</span>
                        <input
                          type="range"
                          min={0.05}
                          max={10}
                          step={0.05}
                          value={clip.scale}
                          onChange={(e) => setScale(Number(e.target.value))}
                          className="flex-1"
                          aria-label="Scale"
                        />
                        {stepperBox(Math.round(clip.scale * 100), (n) => setScale(Math.min(10, Math.max(0.05, n / 100))), 'Scale percent')}
                        <span className="text-[#A8A8A8]">%</span>
                      </label>
                      <label className="flex items-center justify-between gap-2 text-xs">
                        <span>Uniform scale</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={clip.uniformScale}
                          aria-label="Uniform scale"
                          onClick={() => {
                            if (clip.uniformScale) updateSelectedClip({ uniformScale: false });
                            else updateSelectedClip({ scaleX: clip.scale, scaleY: clip.scale, uniformScale: true });
                          }}
                          className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${clip.uniformScale ? 'bg-[#00D9D9]' : 'bg-[#3D3D3D]'}`}
                        >
                          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${clip.uniformScale ? 'left-[18px]' : 'left-0.5'}`} />
                        </button>
                      </label>
                      {!clip.uniformScale && (
                        <>
                          <label className="flex items-center gap-2 text-xs">
                            <span className="w-16 shrink-0">Scale X</span>
                            <input type="range" min={0.05} max={10} step={0.05} value={clip.scaleX} onChange={(e) => updateSelectedClip({ scale: Number(e.target.value), scaleX: Number(e.target.value) })} className="flex-1" aria-label="Scale X" />
                            {stepperBox(Math.round(clip.scaleX * 100), (n) => updateSelectedClip({ scale: Math.min(10, Math.max(0.05, n / 100)), scaleX: Math.min(10, Math.max(0.05, n / 100)) }), 'Scale X percent')}
                            <span className="text-[#A8A8A8]">%</span>
                          </label>
                          <label className="flex items-center gap-2 text-xs">
                            <span className="w-16 shrink-0">Scale Y</span>
                            <input type="range" min={0.05} max={10} step={0.05} value={clip.scaleY} onChange={(e) => updateSelectedClip({ scaleY: Number(e.target.value) })} className="flex-1" aria-label="Scale Y" />
                            {stepperBox(Math.round(clip.scaleY * 100), (n) => updateSelectedClip({ scaleY: Math.min(10, Math.max(0.05, n / 100)) }), 'Scale Y percent')}
                            <span className="text-[#A8A8A8]">%</span>
                          </label>
                        </>
                      )}
                      <div className="flex items-center gap-2 text-xs">
                        <span className="w-16 shrink-0">Position</span>
                        <span className="flex items-center gap-1">
                          <span className="text-[#A8A8A8]">X</span>
                          {stepperBox(clip.positionX, (n) => updateSelectedClip({ positionX: n }), 'Position X')}
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="text-[#A8A8A8]">Y</span>
                          {stepperBox(clip.positionY, (n) => updateSelectedClip({ positionY: n }), 'Position Y')}
                        </span>
                        <button type="button" onClick={() => addKeyframeAtPlayhead('positionX')} title="Add a Position keyframe at the playhead" aria-label="Keyframe position" className="rounded-md p-1 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#00D9D9]">◆</button>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="w-16 shrink-0">Rotate</span>
                        <span className="flex shrink-0 items-center">
                          <input
                            type="number"
                            value={clip.rotation.toFixed(2)}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              if (Number.isFinite(n)) updateSelectedClip({ rotation: Math.min(360, Math.max(-360, n)) });
                            }}
                            aria-label="Rotate degrees"
                            className="w-16 rounded-l-md border border-[#2E2E2E] bg-[#242424] px-1 py-1 text-center text-xs outline-none"
                          />
                          <span className="flex flex-col rounded-r-md border border-l-0 border-[#2E2E2E] bg-[#242424]">
                            <button type="button" onClick={() => updateSelectedClip({ rotation: Math.min(360, clip.rotation + 1) })} aria-label="Increase rotation" className="px-1 text-[8px] leading-[11px] text-[#A8A8A8] hover:text-[#F2F2F2]">▲</button>
                            <button type="button" onClick={() => updateSelectedClip({ rotation: Math.max(-360, clip.rotation - 1) })} aria-label="Decrease rotation" className="px-1 text-[8px] leading-[11px] text-[#A8A8A8] hover:text-[#F2F2F2]">▼</button>
                          </span>
                        </span>
                        <span className="text-[#A8A8A8]">°</span>
                        <button type="button" onClick={() => updateSelectedClip({ rotation: 0 })} title="Reset rotation to 0°" aria-label="Reset rotation" className="rounded-md p-1 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]">↻</button>
                        <button type="button" onClick={() => addKeyframeAtPlayhead('rotation')} title="Add a Rotation keyframe at the playhead" aria-label="Keyframe rotation" className="rounded-md p-1 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#00D9D9]">◆</button>
                      </div>
                      <label className="flex items-center justify-between gap-2 text-xs">
                        Fit / fill
                        <select value={clip.fit} onChange={(e) => updateSelectedClip({ fit: e.target.value as 'fit' | 'fill' })} className="rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1">
                          <option value="fit">Fit</option>
                          <option value="fill">Fill</option>
                        </select>
                      </label>
                      <div className="flex items-center gap-1 border-t pt-2" style={{ borderColor: BORDER }}>
                        <button type="button" onClick={() => updateSelectedClip({ flipH: !clip.flipH })} aria-pressed={clip.flipH} title="Flip horizontal" aria-label="Flip horizontal" className={flipBtnCls(clip.flipH)}>
                          <IconFlip size={16} />
                        </button>
                        <button type="button" onClick={() => updateSelectedClip({ flipV: !clip.flipV })} aria-pressed={clip.flipV} title="Flip vertical" aria-label="Flip vertical" className={flipBtnCls(clip.flipV)}>
                          <span className="inline-block rotate-90"><IconFlip size={16} /></span>
                        </button>
                        <button type="button" onClick={() => updateSelectedClip({ positionX: -50 })} title="Align left" aria-label="Align left" className={flipBtnCls(false)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="3" y1="4" x2="3" y2="20" /><rect x="7" y="7" width="12" height="10" rx="1" /></svg>
                        </button>
                        <button type="button" onClick={() => updateSelectedClip({ positionX: 0 })} title="Align center" aria-label="Align center" className={flipBtnCls(false)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="12" y1="4" x2="12" y2="20" /><rect x="6" y="7" width="12" height="10" rx="1" /></svg>
                        </button>
                        <button type="button" onClick={() => updateSelectedClip({ positionX: 50 })} title="Align right" aria-label="Align right" className={flipBtnCls(false)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="21" y1="4" x2="21" y2="20" /><rect x="5" y="7" width="12" height="10" rx="1" /></svg>
                        </button>
                        <span className="mx-1 h-5 w-px bg-[#2E2E2E]" aria-hidden="true" />
                        <button type="button" onClick={() => updateSelectedClip({ positionY: -50 })} title="Align top" aria-label="Align top" className={flipBtnCls(false)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="4" y1="3" x2="20" y2="3" /><rect x="7" y="7" width="10" height="12" rx="1" /></svg>
                        </button>
                        <button type="button" onClick={() => updateSelectedClip({ positionY: 0 })} title="Align middle" aria-label="Align middle" className={flipBtnCls(false)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="4" y1="12" x2="20" y2="12" /><rect x="7" y="6" width="10" height="12" rx="1" /></svg>
                        </button>
                        <button type="button" onClick={() => updateSelectedClip({ positionY: 50 })} title="Align bottom" aria-label="Align bottom" className={flipBtnCls(false)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="4" y1="21" x2="20" y2="21" /><rect x="7" y="5" width="10" height="12" rx="1" /></svg>
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span>Freeze frame</span>
                        <button type="button" onClick={() => updateSelectedClip({ frozen: !clip.frozen })} aria-pressed={clip.frozen} className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs ${clip.frozen ? activeCls : inactiveCls}`}>
                          <IconFreeze size={14} />
                          {clip.frozen ? 'Unfreeze' : 'Freeze'}
                        </button>
                      </div>
                      {keyframesPanelOpen && <KeyframesPanel />}
                    </>
                  )}
                </section>
                <section className="space-y-2 border-t pt-3" style={{ borderColor: BORDER }}>
                  <h3 className="text-xs font-semibold text-[#D8D8D8]">Crop (0–1)</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {(['x', 'y', 'width', 'height'] as const).map((k) => (
                      <label key={k} className="flex items-center gap-1 text-xs capitalize">
                        {k}
                        <input
                          type="number"
                          min={0}
                          max={1}
                          step={0.05}
                          value={clip.crop?.[k] ?? (k === 'width' || k === 'height' ? 1 : 0)}
                          onChange={(e) => updateSelectedClip({ crop: { ...(clip.crop ?? { height: 1, width: 1, x: 0, y: 0 }), [k]: Number(e.target.value) } })}
                          className="w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button type="button" onClick={() => updateSelectedClip({ crop: undefined })} className={btnCls}>Clear crop</button>
                    <button type="button" onClick={() => updateSelectedClip({ reversed: !clip.reversed })} className={btnCls}>
                      {clip.reversed ? 'Un-reverse' : 'Reverse'}
                    </button>
                  </div>
                </section>
                <section className="space-y-2 border-t pt-3" style={{ borderColor: BORDER }}>
                  <h3 className="text-xs font-semibold text-[#D8D8D8]">Background</h3>
                  {backgroundPanel}
                </section>
              </>
            )}

            {videoSub === 'cutout' && !isText && !isAudioClip && (
              <div className="space-y-3">
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#D8D8D8]">Chroma key</h3>
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={clip.chromaKey.enabled} onChange={(e) => updateChromaKey({ enabled: e.target.checked })} /> Enable
                    <input type="color" value={clip.chromaKey.color} onChange={(e) => updateChromaKey({ color: e.target.value })} aria-label="Color picker" className="h-6 w-8 rounded border border-[#2E2E2E] bg-[#242424]" />
                    <span className="font-mono">{clip.chromaKey.color}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs">
                    Strength
                    <input type="range" min={0} max={1} step={0.05} value={clip.chromaKey.tolerance} onChange={(e) => updateChromaKey({ tolerance: Number(e.target.value) })} className="flex-1" aria-label="Chroma tolerance" />
                    <span className="w-10 text-right font-mono">{Math.round(clip.chromaKey.tolerance * 100)}%</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs">
                    Shadow
                    <input type="range" min={0} max={1} step={0.05} value={clip.chromaKey.smoothness} onChange={(e) => updateChromaKey({ smoothness: Number(e.target.value) })} className="flex-1" aria-label="Chroma smoothness" />
                    <span className="w-10 text-right font-mono">{Math.round(clip.chromaKey.smoothness * 100)}%</span>
                  </label>
                </section>
                <section className="space-y-2 border-t pt-3" style={{ borderColor: BORDER }}>
                  <h3 className="text-xs font-semibold text-[#D8D8D8]">Auto removal</h3>
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={clip.aiBgRemove} onChange={(e) => updateSelectedClip({ aiBgRemove: e.target.checked })} />
                    Auto removal (heuristic)
                  </label>
                  {clip.aiBgRemove && (
                    <label className="flex items-center gap-2 text-xs">
                      Custom removal
                      <input type="range" min={5} max={80} step={1} value={clip.aiBgThreshold} onChange={(e) => updateSelectedClip({ aiBgThreshold: Number(e.target.value) })} className="flex-1" aria-label="Background removal tolerance" />
                      <span className="w-10 text-right font-mono">{clip.aiBgThreshold}</span>
                    </label>
                  )}
                  <p className="text-[11px] leading-relaxed text-[#8A8A8A]">Heuristic background removal — it keys on the frame edges, so it works best on a plain background.</p>
                </section>
              </div>
            )}

            {videoSub === 'mask' && !isText && !isAudioClip && (
              <MaskPanel />
            )}

            {videoSub === 'enhance' && !isText && !isAudioClip && (
              <div className="space-y-3">
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#D8D8D8]">Enhance</h3>
                  {([['aiLowLight', 'Low light'], ['aiRetouch', 'Retouch'], ['aiRelight', 'Relight']] as const).map(([field, label]) => (
                    <label key={field} className="flex items-center gap-2 text-xs">
                      <span className="w-20 shrink-0">{label}</span>
                      <input type="range" min={0} max={1} step={0.05} value={clip[field]} onChange={(e) => updateSelectedClip({ [field]: Number(e.target.value) } as Partial<Clip>)} className="flex-1" aria-label={label} />
                      <span className="w-10 text-right font-mono">{Math.round(clip[field] * 100)}%</span>
                    </label>
                  ))}
                  <p className="text-[11px] leading-relaxed text-[#8A8A8A]">Enhance amounts apply in the preview. Retouch smooths skin tones; Relight lifts the lighting.</p>
                </section>
                {smartPanel}
              </div>
            )}

            {isAudioClip && (
              <p className="text-[11px] leading-relaxed text-[#8A8A8A]">
                Audio clips are edited under the Audio rail item. Transform, colour and mask controls apply to video, image and text clips.
              </p>
            )}
          </div>
        )}

        {openPanel === 'adjust' && (
          <div className="mt-4">
            <ColorPanel />
          </div>
        )}

        {openPanel === 'audio' && hasAudio && (
          <div className="mt-4 space-y-4">
            <div className="flex gap-1" role="tablist" aria-label="Audio mode">
              {(['basic', 'voice'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={audioTab === tab}
                  onClick={() => setAudioTab(tab)}
                  className={`rounded-md border px-3 py-1 text-xs capitalize ${audioTab === tab ? activeCls : inactiveCls}`}
                >
                  {tab === 'basic' ? 'Basic' : 'Voice changer'}
                </button>
              ))}
            </div>
            {audioTab === 'basic' ? (
              <div className="space-y-3">
                <label className="block text-xs">
                  <span className="flex items-center justify-between text-[#A8A8A8]">
                    <span>Volume</span>
                    <span className="font-mono">{formatDb(clip.volume)}</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={0.05}
                    value={clip.volume}
                    onChange={(e) => updateSelectedClip({ volume: Number(e.target.value) })}
                    aria-label="Clip volume"
                    className="mt-1 w-full"
                  />
                </label>
                <button type="button" onClick={() => updateSelectedClip({ volume: 1 })} title="Reset volume to 0 dB" className={btnCls}>Reset volume</button>
                <p className="text-[11px] text-[#8A8A8A]">Volume keyframes live under Basic → Keyframes.</p>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={clip.muted} onChange={(e) => updateSelectedClip({ muted: e.target.checked })} />
                  Mute this clip
                </label>
                <div>
                  <p className="text-[11px] font-semibold text-[#A8A8A8]">Fade in and out</p>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    {num('Fade in (s)', clip.fadeIn, 0, 10, 0.1, (v) => updateSelectedClip({ fadeIn: Math.min(10, Math.max(0, v)) }))}
                    {num('Fade out (s)', clip.fadeOut, 0, 10, 0.1, (v) => updateSelectedClip({ fadeOut: Math.min(10, Math.max(0, v)) }))}
                  </div>
                </div>
                {toggle('Reduce noise', clip.noiseReduction, (v) => updateSelectedClip({ noiseReduction: v }), 'Noise reduction removes low rumble and evens out loud peaks. It does not remove background voices or room noise.')}
                {isAudioClip && (
                  <>
                    <label className="flex items-center justify-between gap-2 text-xs">
                      Role
                      <select
                        value={clip.audioRole}
                        onChange={(e) => updateSelectedClip({ audioRole: e.target.value as 'music' | 'voice' | 'sfx' })}
                        className="rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1"
                        aria-label="Audio role"
                      >
                        <option value="music">Music</option>
                        <option value="voice">Voice</option>
                        <option value="sfx">Sound effect</option>
                      </select>
                    </label>
                    <div className="space-y-1">
                      <span className="text-xs text-[#A8A8A8]">Equalizer (dB)</span>
                      {(['low', 'mid', 'high'] as const).map((band) => (
                        <label key={band} className="flex items-center justify-between gap-2 text-xs capitalize">
                          {band}
                          <input
                            type="range"
                            min={-12}
                            max={12}
                            step={1}
                            value={clip.eq[band]}
                            onChange={(e) => updateSelectedClip({ eq: { ...clip.eq, [band]: Number(e.target.value) } })}
                            aria-label={`EQ ${band}`}
                            className="w-32"
                          />
                          <span className="w-10 text-right font-mono">{clip.eq[band] > 0 ? '+' : ''}{clip.eq[band]} dB</span>
                        </label>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const gain = normalizeSelectedClip();
                        setNormalizeNote(gain === null ? 'Could not normalize — the clip has no loudness data yet.' : `Volume set to ${formatDb(gain)} (peak at −1 dB).`);
                      }}
                      className={`w-full rounded-md border px-2 py-1.5 text-xs ${inactiveCls}`}
                    >
                      Normalize loudness
                    </button>
                    {normalizeNote && <p className="text-[11px] text-[#8A8A8A]">{normalizeNote}</p>}
                  </>
                )}
                {/* v1.0.33 (timeline sub-gaps — ducking): the mixer
                    ducking was computed in the gain math but had no UI.
                    CapCut ducks music under voice; the toggle + amount
                    live here in Audio → Basic. Project-wide: any
                    music-role clip dips by this amount while a
                    voice-role clip is sounding. */}
                {toggle(
                  'Duck music under voice',
                  project?.mixer?.ducking ?? false,
                  (v) => setMixer({ ducking: v }),
                  'While a voice clip is playing, music clips drop by the duck amount below.',
                )}
                {(project?.mixer?.ducking ?? false) && (
                  <label className="block text-xs">
                    <span className="flex items-center justify-between text-[#A8A8A8]">
                      <span>Duck amount</span>
                      <span className="font-mono">−{project?.mixer?.duckAmountDb ?? 12} dB</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={24}
                      step={1}
                      value={project?.mixer?.duckAmountDb ?? 12}
                      onChange={(e) => setMixer({ duckAmountDb: Number(e.target.value) })}
                      aria-label="Duck amount in decibels"
                      className="mt-1 w-full"
                    />
                  </label>
                )}
                {isVideoClip && !clip.audioDetached && !detachConfirm && (
                  <button type="button" onClick={() => setDetachConfirm(true)} className={`w-full rounded-md border px-2 py-1.5 text-xs ${inactiveCls}`} title="Move this video's audio onto its own track (Ctrl+Shift+S)">
                    Separate audio (Ctrl+Shift+S)
                  </button>
                )}
                {isVideoClip && !clip.audioDetached && detachConfirm && (
                  <div className="space-y-2 rounded-md border border-amber-900 bg-amber-950/40 p-2" role="alertdialog" aria-label="Confirm separate audio">
                    <p className="text-[11px] leading-relaxed text-amber-200">
                      Separate this video&apos;s audio onto its own track? The video clip will be muted and the audio becomes its own clip you can move and trim. Undo (Ctrl+Z) brings it back.
                    </p>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => { setDetachConfirm(false); detachAudio(); }} className="flex-1 rounded-md bg-[#00D9D9] px-2 py-1.5 text-xs font-semibold text-[#062A2A]">
                        Separate audio
                      </button>
                      <button type="button" onClick={() => setDetachConfirm(false)} className={`flex-1 rounded-md border px-2 py-1.5 text-xs ${inactiveCls}`}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
                {isVideoClip && clip.audioDetached && (
                  <p className="text-[11px] text-[#8A8A8A]">This video&apos;s audio was separated onto its own track and the video is muted.</p>
                )}
                {/* v1.0.25 (K-VOCAL, P10-MATCH): CapCut puts Vocal
                    isolation in Audio → Basic (Keep vocal / Remove
                    vocal). The entry lives here; the separation runs
                    in the AI tools overlay. */}
                <button
                  type="button"
                  onClick={() => setAiToolsOverlay('vocal-isolation')}
                  className={`flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-left text-xs hover:border-[#00D9D9] ${inactiveCls}`}
                >
                  <span>
                    <span className="block font-medium">Vocal isolation</span>
                    <span className="block text-[11px] text-[#8A8A8A]">Keep vocal or remove vocal</span>
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {VOICE_PRESETS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={clip.voice === v.id}
                      onClick={() => updateSelectedClip({ voice: v.id })}
                      title={`${v.blurb} Preview it in the timeline.`}
                      className={`flex items-center justify-between gap-1 rounded-md border px-2 py-2 text-left text-xs ${clip.voice === v.id ? activeCls : inactiveCls}`}
                    >
                      <span>
                        <span className="block font-medium">{v.name}</span>
                        <span className="block text-[10px] text-[#8A8A8A]">{v.blurb}</span>
                      </span>
                      <IconVolume size={16} />
                    </button>
                  ))}
                </div>
                <p className="text-[11px] leading-relaxed text-[#8A8A8A]">Voice effects apply during timeline playback. Pick one, then play the timeline to hear it.</p>
                <button type="button" onClick={() => applyVoiceToAll(clip.voice)} className={`w-full rounded-md border px-2 py-1.5 text-xs ${inactiveCls}`}>
                  Apply to all
                </button>
              </div>
            )}
          </div>
        )}

        {openPanel === 'animation' && (
          <div className="mt-4 space-y-3">
            <div className="flex gap-1" role="tablist" aria-label="Animation phase">
              {(['in', 'out', 'combo'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={animTab === tab}
                  onClick={() => setAnimTab(tab)}
                  className={`rounded-md border px-3 py-1 text-xs capitalize ${animTab === tab ? activeCls : inactiveCls}`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="flex gap-1 overflow-x-auto pb-1">
              {ANIM_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAnimCategory(cat)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-[11px] ${animCategory === cat ? activeCls : inactiveCls}`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <input type="search" value={animQuery} onChange={(e) => setAnimQuery(e.target.value)} placeholder="Search animations" aria-label="Search animations" className="w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1.5 text-xs" />
            <p className="text-[11px] text-[#8A8A8A]">People are searching Rock Vertically</p>
            <div className="grid grid-cols-4 gap-2">
              {(['none', ...ANIM_BY_CATEGORY[animCategory]] as AnimationKind[]).filter((kind) => !animQuery || animLabel(kind).toLowerCase().includes(animQuery.toLowerCase())).map((kind, i) => {
                const current =
                  animTab === 'in' ? clip.animationIn.kind : animTab === 'out' ? clip.animationOut.kind : clip.animationCombo?.kind ?? 'none';
                const selected = current === kind;
                const downloadKey = kind === 'none' ? undefined : `animation:${kind}`;
                return (
                  <CapCutTile
                    key={`${animTab}-${kind}`}
                    name={animLabel(kind)}
                    pro={kind !== 'none' && tileIsPro(`animation:${kind}`)}
                    selected={selected}
                    downloadKey={downloadKey}
                    testId={`animation-tile-${kind}`}
                    onClick={() => {
                      // Evidenced: a preset downloads the first time
                      // it is used — wait, then click again to apply.
                      // Download never auto-applies.
                      if (downloadKey && !isTileDownloaded(downloadKey)) {
                        void downloadTile(downloadKey);
                        return;
                      }
                      if (animTab === 'in') updateSelectedClip({ animationIn: { duration: clip.animationIn.duration, kind } });
                      else if (animTab === 'out') updateSelectedClip({ animationOut: { duration: clip.animationOut.duration, kind } });
                      else updateSelectedClip({ animationCombo: { duration: clip.animationCombo?.duration ?? 0.5, kind } });
                    }}
                  >
                    <span className="relative block h-full w-full">
                      {kind === 'none' ? (
                        <span className="flex h-full w-full items-center justify-center bg-[#242424] text-lg text-[#8A8A8A]">∅</span>
                      ) : (
                        <>
                          <DeferredTileImg
                            cacheKey={`animation:${kind}`}
                            make={() => brightTileDataUrl(tilePreviewSeed('animation', kind, i), 160, 160)}
                          />
                          <span className="absolute inset-0 flex items-center justify-center text-base font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] transition-transform duration-500 group-hover:scale-125">
                            {animGlyph(kind)}
                          </span>
                        </>
                      )}
                    </span>
                  </CapCutTile>
                );
              })}
            </div>
            <label className="flex items-center justify-between gap-2 text-xs">
              Duration (s)
              <input
                type="number"
                min={0.05}
                max={5}
                step={0.05}
                value={animTab === 'in' ? clip.animationIn.duration : animTab === 'out' ? clip.animationOut.duration : clip.animationCombo?.duration ?? 0.5}
                onChange={(e) => {
                  const d = Math.min(5, Math.max(0.05, Number(e.target.value) || 0.5));
                  if (animTab === 'in') updateSelectedClip({ animationIn: { duration: d, kind: clip.animationIn.kind } });
                  else if (animTab === 'out') updateSelectedClip({ animationOut: { duration: d, kind: clip.animationOut.kind } });
                  else updateSelectedClip({ animationCombo: { duration: d, kind: clip.animationCombo?.kind ?? 'none' } });
                }}
                aria-label="Animation duration in seconds"
                className="w-20 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs"
              />
            </label>
          </div>
        )}

        {openPanel === 'speed' && (
          <div className="mt-4 space-y-4">
            <div className="flex gap-1" role="tablist" aria-label="Speed mode">
              {(['normal', 'curve'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={speedTab === tab}
                  onClick={() => setSpeedTab(tab)}
                  className={`rounded-md border px-3 py-1 text-xs capitalize ${speedTab === tab ? activeCls : inactiveCls}`}
                >
                  {tab}
                </button>
              ))}
            </div>
            {speedTab === 'normal' ? (
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-xs">
                  <span className="w-12 shrink-0">Speed</span>
                  <input type="range" min={0.1} max={100} step={0.1} value={clip.speed} onChange={(e) => setClipSpeed(Number(e.target.value))} className="flex-1" aria-label="Speed" />
                  <input
                    type="number"
                    min={0.1}
                    max={100}
                    step={0.1}
                    value={clip.speed}
                    onChange={(e) => setClipSpeed(Number(e.target.value) || 1)}
                    aria-label="Exact speed"
                    className="w-16 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs"
                  />
                  <span className="text-[#A8A8A8]">×</span>
                  <button type="button" onClick={() => setClipSpeed(1)} title="Reset speed to 1×" className={btnCls}>Reset</button>
                </label>
                <label className="flex items-center justify-between gap-2 text-xs">
                  Duration (s)
                  <input
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={Number(clip.duration.toFixed(2))}
                    onChange={(e) => setClipDuration(Number(e.target.value) || clip.duration)}
                    aria-label="Clip duration in seconds"
                    className="w-20 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs"
                  />
                </label>
                <div className="flex flex-wrap gap-1">
                  {SPEED_PRESETS.map((p) => (
                    <button key={p} type="button" onClick={() => setClipSpeed(p)} className={`rounded-md border px-2 py-0.5 text-[11px] ${clip.speed === p ? activeCls : inactiveCls}`}>
                      {p}×
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs" title={clip.speed <= 0.1 || clip.speed >= 100 ? 'Pitch is unavailable at the extreme speeds (0.1× / 100×)' : 'Keep the original pitch when the speed changes'}>
                  <input
                    type="checkbox"
                    checked={clip.pitchPreserved}
                    disabled={clip.speed <= 0.1 || clip.speed >= 100}
                    onChange={(e) => updateSelectedClip({ pitchPreserved: e.target.checked })}
                  />
                  Pitch
                </label>
                <label className="flex items-center gap-2 text-xs" title="Smooth slow motion">
                  <input type="checkbox" checked={clip.smoothSlowMo} onChange={(e) => updateSelectedClip({ smoothSlowMo: e.target.checked })} />
                  Smooth slow-mo
                </label>
                <p className="text-[11px] leading-relaxed text-[#8A8A8A]">
                  Speed is clamped to 0.1×–100×. Pitch is kept by the browser&apos;s pitch-preserving playback while the Pitch switch is on. Smooth slow-mo is a flag for the optical-flow engine.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-4 gap-2">
                  {SPEED_CURVE_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={clip.speedCurve === p.id}
                      onClick={() => updateSelectedClip({ speedCurve: p.id as Clip['speedCurve'] })}
                      className={`rounded-md border px-2 py-2 text-xs ${clip.speedCurve === p.id ? activeCls : inactiveCls}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={clip.smoothSlowMo} onChange={(e) => updateSelectedClip({ smoothSlowMo: e.target.checked })} />
                  Smooth slow-mo
                </label>
                <p className="text-[11px] leading-relaxed text-[#8A8A8A]">
                  Curve presets render in preview and export: pacing changes inside the clip, total length stays the same. Custom plays the Hero shape.
                </p>
                {clip.speedCurve === 'custom' && (
                  <div>
                    <p className="mb-2 text-[11px] text-[#8A8A8A]">Curve editing opens the keyframes graph:</p>
                    {keyframesPanelOpen && <KeyframesPanel />}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        {/* v1.0.33 (AI stylez): its own inspector rail tab, not part of
            Speed — CapCut v09 shows it beside Video/Animation/Adjust. */}
        {openPanel === 'stylez' && (
          <AIStylezPanel />
        )}
      </div>
    </aside>
  );
}
