import { useEffect, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip } from '../lib/timeline';
import { CURVE_PRESETS, curvePreset, moveCurvePoint } from '../lib/color';
import { BUILTIN_LUTS } from '../lib/lut';
import { saveAdjustmentPreset } from '../lib/adjustmentPresets';
import type { Adjustment, BlendMode, ColorWheel, CurvePoint, HslColor } from '../schema/project';
import { newId } from '../schema/project';
import ScopesPanel from './ScopesPanel';
import MaskPanel from './MaskPanel';
import { addKeyframe, isAdjustmentKeyframeField, removeKeyframe } from '../lib/keyframes';

const CURVE_PRESET_LABELS: Record<string, string> = {
  contrast: 'Contrast',
  cool: 'Cool tone',
  custom: 'Custom',
  darken: 'Darken',
  fade: 'Fade',
  lighten: 'Lighten',
  vintage: 'Vintage',
  warm: 'Warm tone',
};

const TEAL = '#00D9D9';

/** CapCut's blend-mode dropdown (Basic panel): Normal, Overlay, Screen,
 * Darken, Brighten, Hard light, Multiply, Soft light, Linear burn,
 * Color burn, Color dodge. Linear burn has no canvas/CSS equivalent and
 * is omitted (see docs/behavior/F-BLEND.md). */
const BLEND_OPTIONS: { label: string; value: BlendMode }[] = [
  { label: 'Normal', value: 'normal' },
  { label: 'Overlay', value: 'overlay' },
  { label: 'Screen', value: 'screen' },
  { label: 'Darken', value: 'darken' },
  { label: 'Brighten', value: 'lighten' },
  { label: 'Hard light', value: 'hard-light' },
  { label: 'Multiply', value: 'multiply' },
  { label: 'Soft light', value: 'soft-light' },
  { label: 'Color burn', value: 'color-burn' },
  { label: 'Color dodge', value: 'color-dodge' },
  { label: 'Difference', value: 'difference' },
];

type AdjustTab = 'basic' | 'hsl' | 'curves' | 'wheel' | 'mask';
const ADJUST_TABS: { id: AdjustTab; label: string }[] = [
  { id: 'basic', label: 'Basic' },
  { id: 'hsl', label: 'HSL' },
  { id: 'curves', label: 'Curves' },
  { id: 'wheel', label: 'Color wheel' },
  { id: 'mask', label: 'Mask' },
];

/** HSL colour circles (BUG-CF-130), in CapCut's order. */
const HSL_COLORS: { hex: string; name: string }[] = [
  { hex: '#FF3B30', name: 'red' },
  { hex: '#FF7A00', name: 'orange' },
  { hex: '#FFD800', name: 'yellow' },
  { hex: '#00C853', name: 'green' },
  { hex: '#00D9D9', name: 'teal' },
  { hex: '#2962FF', name: 'blue' },
  { hex: '#7C3AED', name: 'purple' },
  { hex: '#FF00AA', name: 'magenta' },
];

const DEFAULT_HSL_COLOR: HslColor = { brightness: 0, hue: 0, saturation: 0 };

const GRADIENTS = {
  brightness: 'linear-gradient(90deg, #000000, #FFFFFF)',
  clarity: 'linear-gradient(90deg, #3D3D3D, #9CA3AF)',
  fade: 'linear-gradient(90deg, #000000, #FFFFFF)',
  hue: 'linear-gradient(90deg, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
  lightness: 'linear-gradient(90deg, #000000, #FFFFFF)',
  neutral: 'linear-gradient(90deg, #3D3D3D, #9CA3AF)',
  particles: 'linear-gradient(90deg, #3D3D3D, #9CA3AF)',
  saturation: 'linear-gradient(90deg, #6B7280, #A855F7)',
  sharpen: 'linear-gradient(90deg, #3D3D3D, #9CA3AF)',
  temp: 'linear-gradient(90deg, #3B82F6, #F59E0B)',
  vignette: 'linear-gradient(90deg, #FFFFFF, #000000)',
} as const;

/**
 * Adjust inspector (v1.0.14, BUG-CF-120/125–132). CapCut's right-panel
 * Adjust tab: Basic / HSL / Curves / Color wheel / Mask. Basic shows
 * CapCut's exact slider list (Temp, Hue, Saturation, Lightness,
 * Brightness, Sharpen, Clarity, Particles, Fade, Vignette) in
 * CapCut's row format — gradient track, value box with up/down
 * steppers, per-row reset, keyframe diamond at the right edge.
 */
export default function ColorPanel() {
  const project = useProjectStore((s) => s.project);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const updateAdjustment = useProjectStore((s) => s.updateAdjustment);
  const updateSelectedClip = useProjectStore((s) => s.updateSelectedClip);
  const setBuiltinLut = useProjectStore((s) => s.setBuiltinLut);
  const setLut = useProjectStore((s) => s.setLut);
  const addKeyframeAtPlayhead = useProjectStore((s) => s.addKeyframeAtPlayhead);
  const playhead = useProjectStore((s) => s.playhead);
  void addKeyframeAtPlayhead;
  const [tab, setTab] = useState<AdjustTab>('basic');
  // BUG-CF-125: CapCut shows "Loading..." spinners briefly when
  // switching Adjust tabs — mirror the beat (300 ms) so the switch
  // reads the same way instead of popping instantly.
  const [loading, setLoading] = useState(false);
  const loadingTimer = useRef<number | null>(null);
  const [curveChannel, setCurveChannel] = useState<'r' | 'g' | 'b'>('r');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ channel: 'r' | 'g' | 'b'; index: number } | null>(null);
  const suppressClickRef = useRef(false);
  const [note, setNote] = useState<string | null>(null);
  const [presetNote, setPresetNote] = useState<string | null>(null);
  const [hslColor, setHslColor] = useState('red');
  const [hslBasic, setHslBasic] = useState(true);
  const [lutPickerOpen, setLutPickerOpen] = useState(false);
  const [proNote, setProNote] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (loadingTimer.current !== null) window.clearTimeout(loadingTimer.current);
    };
  }, []);

  const switchTab = (next: AdjustTab) => {
    if (next === tab) return;
    setLoading(true);
    setTab(next);
    if (loadingTimer.current !== null) window.clearTimeout(loadingTimer.current);
    loadingTimer.current = window.setTimeout(() => setLoading(false), 300);
  };

  // Dragging a curve point: window-level pointer tracking so a fast drag
  // outside the point still moves it. moveCurvePoint clamps the point
  // between its neighbours, so the sorted order (and the index) stay valid.
  useEffect(() => {
    if (dragIndex === null) return;
    const onMove = (e: PointerEvent) => {
      const svg = svgRef.current;
      const d = dragRef.current;
      if (!svg || !d) return;
      const store = useProjectStore.getState();
      const clip = store.project && store.selectedClipIds[0] ? findClip(store.project, store.selectedClipIds[0])?.clip ?? null : null;
      const adj = clip?.adjustment;
      if (!adj) return;
      const rect = svg.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const y = Math.min(1, Math.max(0, 1 - (e.clientY - rect.top) / rect.height));
      const next = moveCurvePoint(adj.curves[d.channel], d.index, x, y);
      suppressClickRef.current = true;
      store.updateAdjustment({ curves: { ...adj.curves, [d.channel]: next } });
    };
    const onUp = () => {
      dragRef.current = null;
      setDragIndex(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragIndex]);

  const clip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  const adj: Adjustment | null = clip?.adjustment ?? null;

  /** CapCut-format slider row (BUG-CF-127): gradient track, value box
   * with up/down steppers, per-row reset, keyframe diamond at the
   * right edge. `display` is the value shown in the box (percent for
   * -1…1 / 0…1 sliders, degrees for hue); `fromDisplay` converts a
   * typed/stepped display value back to the stored unit. */
  const adjustRow = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    key: keyof Adjustment,
    gradient: string,
    display: number,
    fromDisplay: (n: number) => number,
    /** HSL tab override: write the selected colour's triple instead of
     * the clip-level field (BUG-CF-130). */
    onValue?: (v: number) => void,
  ) => {
    const clamp = (v: number) => Math.min(max, Math.max(min, v));
    // v1.0.35 (G14): every Basic row is keyframe-able. The diamond
    // stores a keyframe named after the adjustment field; the preview
    // evaluates it per frame (adjustmentAtKeyframes). HSL rows write
    // through onValue but keyframe the mirrored global field.
    const keyframeable = isAdjustmentKeyframeField(String(key));
    const localTime = clip ? Math.max(0, Math.min(clip.duration, playhead - clip.start)) : 0;
    const kfAtPlayhead = clip?.keyframes.find(
      (k) => k.property === String(key) && Math.abs(k.time - localTime) < 0.05,
    );
    const write = (v: number) => {
      if (onValue) onValue(v);
      else if (adj) updateAdjustment({ [key]: v } as Partial<Adjustment>);
      // Dragging a slider with a keyframe at the playhead moves that
      // keyframe's value too (CapCut behaviour).
      if (clip && kfAtPlayhead) {
        updateSelectedClip({ keyframes: addKeyframe(clip.keyframes, String(key), kfAtPlayhead.time, v) });
      }
    };
    return (
      <div className="flex items-center gap-1.5 text-xs" key={String(key)}>
        <span className="w-20 shrink-0 text-[#D8D8D8]">{label}</span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => write(Number(e.target.value))}
          className="v114-adjust-range min-w-0 flex-1"
          style={{ background: gradient }}
          aria-label={label}
        />
        <span className="flex shrink-0 items-center">
          <input
            type="number"
            value={display}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n)) write(clamp(fromDisplay(n)));
            }}
            aria-label={`${label} value`}
            className="w-11 rounded-l-md border border-[#3D3D3D] bg-[#242424] px-1 py-1 text-center text-xs outline-none"
          />
          <span className="flex flex-col rounded-r-md border border-l-0 border-[#3D3D3D] bg-[#242424]">
            <button
              type="button"
              onClick={() => write(clamp(value + step))}
              aria-label={`Increase ${label}`}
              className="px-1 text-[8px] leading-[11px] text-[#A8A8A8] hover:text-[#F2F2F2]"
            >
              ▲
            </button>
            <button
              type="button"
              onClick={() => write(clamp(value - step))}
              aria-label={`Decrease ${label}`}
              className="px-1 text-[8px] leading-[11px] text-[#A8A8A8] hover:text-[#F2F2F2]"
            >
              ▼
            </button>
          </span>
        </span>
        <button
          type="button"
          onClick={() => write(0)}
          title={`Reset ${label}`}
          aria-label={`Reset ${label}`}
          className="shrink-0 rounded-md p-1 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]"
        >
          ↻
        </button>
        <button
          type="button"
          aria-pressed={Boolean(kfAtPlayhead)}
          onClick={() => {
            if (!clip || !keyframeable) return;
            if (kfAtPlayhead) {
              updateSelectedClip({ keyframes: removeKeyframe(clip.keyframes, kfAtPlayhead.id) });
              setNote(`Removed the ${label} keyframe at the playhead.`);
            } else {
              updateSelectedClip({ keyframes: addKeyframe(clip.keyframes, String(key), localTime, value) });
              setNote(`Keyframe added for ${label} at the playhead (${localTime.toFixed(2)}s into the clip). Move the playhead, change ${label}, and add another to animate it.`);
            }
          }}
          title={kfAtPlayhead ? `Remove the ${label} keyframe at the playhead` : `Add a ${label} keyframe at the playhead`}
          aria-label={`Keyframe ${label}`}
          className={`shrink-0 rounded-md p-1 hover:bg-[#242424] ${kfAtPlayhead ? 'text-[#00D9D9]' : 'text-[#A8A8A8] hover:text-[#00D9D9]'}`}
        >
          ◆
        </button>
      </div>
    );
  };

  const pct = (v: number) => Math.round(v * 100);
  const fromPct = (n: number) => n / 100;
  const deg = (v: number) => Math.round(v);

  const onCurveClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (!adj || !clip) return;
    const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, 1 - (e.clientY - rect.top) / rect.height));
    const pts = adj.curves[curveChannel];
    const next: CurvePoint[] = [...pts, { x, y }].sort((a, b) => a.x - b.x);
    updateAdjustment({ curves: { ...adj.curves, [curveChannel]: next } });
  };

  const onCurvePointDown = (e: React.PointerEvent, index: number) => {
    e.stopPropagation();
    dragRef.current = { channel: curveChannel, index };
    setDragIndex(index);
  };

  const curvePointsAttr = (pts: CurvePoint[]) => pts.map((p) => `${(p.x * 100).toFixed(1)},${((1 - p.y) * 100).toFixed(1)}`).join(' ');

  const savePreset = () => {
    if (!adj) return;
    const name = `Adjust preset ${new Date().toLocaleTimeString('en-GB')}`;
    saveAdjustmentPreset({ adjustment: adj, id: newId('preset'), name });
    setPresetNote(`Saved as preset “${name}” — find it in the Adjustment tab → Yours.`);
  };

  const hslSelected: HslColor = adj?.hslPerColor?.[hslColor] ?? DEFAULT_HSL_COLOR;
  const setHslSelected = (patch: Partial<HslColor>) => {
    if (!adj) return;
    const next = { ...hslSelected, ...patch };
    // Mirror the selected colour into the legacy global HSL fields so
    // the existing preview pass shows this colour's values.
    updateAdjustment({
      hslHue: next.hue,
      hslLightness: next.brightness,
      hslPerColor: { ...(adj.hslPerColor ?? {}), [hslColor]: next },
      hslSaturation: next.saturation,
    });
  };

  return (
    <div className="space-y-3" aria-label="Adjust">
      <style>{`.v114-adjust-range{-webkit-appearance:none;appearance:none;height:4px;border-radius:9999px;outline:none;cursor:pointer}.v114-adjust-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:14px;height:14px;border-radius:9999px;background:#fff;border:1px solid #6E6E6E;cursor:pointer}.v114-adjust-range::-moz-range-thumb{width:14px;height:14px;border-radius:9999px;background:#fff;border:1px solid #6E6E6E;cursor:pointer}.v114-adjust-range:disabled{opacity:.4;cursor:default}`}</style>
      <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Adjust tabs">
        {ADJUST_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => switchTab(t.id)}
            className={`shrink-0 rounded-md border px-2.5 py-1 text-xs ${tab === t.id ? 'border-[#00D9D9] bg-[#00D9D9]/10 text-[#00D9D9]' : 'border-[#2E2E2E] text-[#A8A8A8] hover:text-[#F2F2F2]'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!clip && <p className="mt-2 text-xs text-[#A8A8A8]">Select a clip on the timeline to adjust its colour.</p>}
      {clip && !adj && <p className="mt-2 text-xs text-[#A8A8A8]">This clip has no colour adjustment.</p>}

      {loading && clip && adj && (
        <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#A8A8A8]" role="status" aria-label="Loading">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#3D3D3D] border-t-[#00D9D9]" aria-hidden="true" />
          Loading...
        </div>
      )}

      {!loading && clip && adj && tab === 'basic' && (
        <div className="space-y-3">
          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold text-[#D8D8D8]">Color</h3>
            {adjustRow('Contrast', adj.contrast, -1, 1, 0.05, 'contrast', GRADIENTS.brightness, pct(adj.contrast), fromPct)}
            {adjustRow('Highlight', adj.highlights, -1, 1, 0.05, 'highlights', GRADIENTS.brightness, pct(adj.highlights), fromPct)}
            {adjustRow('Shadow', adj.shadows, -1, 1, 0.05, 'shadows', GRADIENTS.brightness, pct(adj.shadows), fromPct)}
            {adjustRow('Whites', adj.whites ?? 0, -1, 1, 0.05, 'whites', GRADIENTS.brightness, pct(adj.whites ?? 0), fromPct)}
            {adjustRow('Blacks', adj.blacks ?? 0, -1, 1, 0.05, 'blacks', GRADIENTS.brightness, pct(adj.blacks ?? 0), fromPct)}
            {adjustRow('Brilliance', adj.brilliance ?? 0, -1, 1, 0.05, 'brilliance', GRADIENTS.saturation, pct(adj.brilliance ?? 0), fromPct)}
            {adjustRow('Temp', adj.temperature, -1, 1, 0.05, 'temperature', GRADIENTS.temp, pct(adj.temperature), fromPct)}
            {adjustRow('Hue', adj.hue, -180, 180, 1, 'hue', GRADIENTS.hue, deg(adj.hue), (n) => n)}
            {adjustRow('Saturation', adj.saturation, -1, 1, 0.05, 'saturation', GRADIENTS.saturation, pct(adj.saturation), fromPct)}
            {adjustRow('Lightness', adj.lightness, -1, 1, 0.05, 'lightness', GRADIENTS.lightness, pct(adj.lightness), fromPct)}
            {adjustRow('Brightness', adj.brightness, -1, 1, 0.05, 'brightness', GRADIENTS.brightness, pct(adj.brightness), fromPct)}
            {adjustRow('Sharpen', adj.sharpen, 0, 1, 0.05, 'sharpen', GRADIENTS.sharpen, pct(adj.sharpen), fromPct)}
            {adjustRow('Clarity', adj.clarity, 0, 1, 0.05, 'clarity', GRADIENTS.clarity, pct(adj.clarity), fromPct)}
            {adjustRow('Particles', adj.particles, 0, 1, 0.05, 'particles', GRADIENTS.particles, pct(adj.particles), fromPct)}
            {adjustRow('Fade', adj.fade, 0, 1, 0.05, 'fade', GRADIENTS.fade, pct(adj.fade), fromPct)}
            {adjustRow('Vignette', adj.vignette, 0, 1, 0.05, 'vignette', GRADIENTS.vignette, pct(adj.vignette), fromPct)}
            {note && <p className="text-[11px] leading-relaxed text-[#8A8A8A]">{note}</p>}
            <p className="text-[11px] leading-relaxed text-[#6E6E6E]">
              Lightness, Clarity, Particles, Fade and Vignette render live in the preview and in export.
            </p>
          </section>

          {/* BUG-CF-128: bottom sections of the Basic tab. */}
          <section className="space-y-2 border-t border-[#2E2E2E] pt-3">
            <label className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2">
                Color match
                <span title="Included in this build — nothing is charged." className="rounded bg-[#7C3AED] px-1 py-0.5 text-[10px] leading-none text-white">◆ Pro</span>
              </span>
              <input
                type="checkbox"
                checked={adj.colorMatch ?? false}
                onChange={(e) => { updateAdjustment({ colorMatch: e.target.checked }); setProNote(e.target.checked ? 'Color match on: grey-world white balance neutralises the colour cast, on this device.' : null); }}
                aria-label="Color match"
                className="accent-[#00D9D9]"
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2">
                Color correction
                <span title="Included in this build — nothing is charged." className="rounded bg-[#7C3AED] px-1 py-0.5 text-[10px] leading-none text-white">◆ Pro</span>
              </span>
              <input
                type="checkbox"
                checked={adj.colorCorrection ?? false}
                onChange={(e) => { updateAdjustment({ colorCorrection: e.target.checked }); setProNote(e.target.checked ? 'Color correction on: auto levels + saturation lift, on this device.' : null); }}
                aria-label="Color correction"
                className="accent-[#00D9D9]"
              />
            </label>
            {proNote && <p className="text-[11px] leading-relaxed text-[#8A8A8A]">{proNote}</p>}
            <div className="space-y-1.5">
              <label className="flex items-center justify-between gap-2 text-xs">
                <span>LUT</span>
                <input
                  type="checkbox"
                  checked={Boolean(clip.lut) || lutPickerOpen}
                  onChange={(e) => {
                    // Honest state: checked means a LUT is applied (or
                    // the picker is open to choose one); unchecking
                    // clears the applied LUT.
                    setLutPickerOpen(e.target.checked);
                    if (!e.target.checked) setLut(null);
                  }}
                  aria-label="LUT"
                  className="accent-[#00D9D9]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-xs">
                Name
                <select
                  value={clip.lut?.name ?? 'None'}
                  disabled={!clip.lut && !lutPickerOpen}
                  onChange={(e) => {
                    if (e.target.value === 'None') setLut(null);
                    else setBuiltinLut(e.target.value);
                  }}
                  className="rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 disabled:opacity-40"
                  aria-label="LUT name"
                >
                  <option value="None">None</option>
                  {BUILTIN_LUTS.map((l) => (
                    <option key={l.id} value={l.name}>{l.name}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs">
                <span className="w-20 shrink-0">Strength</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={clip.lut?.intensity ?? 1}
                  disabled={!clip.lut}
                  onChange={(e) => clip.lut && setLut({ ...clip.lut, intensity: Number(e.target.value) })}
                  className="v114-adjust-range min-w-0 flex-1"
                  style={{ background: GRADIENTS.neutral }}
                  aria-label="LUT strength"
                />
                <span className="w-10 text-right font-mono">{clip.lut ? `${Math.round(clip.lut.intensity * 100)}%` : '—'}</span>
              </label>
            </div>
          </section>

          <section className="space-y-1.5 border-t border-[#2E2E2E] pt-3">
            <h3 className="text-xs font-semibold text-[#D8D8D8]">Cleanup</h3>
            <label className="block text-xs">
              <span className="flex items-center justify-between gap-2">
                <span>Reduce image noise</span>
                <span className="font-mono">{Math.round(adj.denoise * 100)}%</span>
              </span>
              <input type="range" min={0} max={1} step={0.05} value={adj.denoise} onChange={(e) => updateAdjustment({ denoise: Number(e.target.value) })} className="mt-1 w-full" aria-label="Reduce image noise" />
            </label>
            <p className="text-[11px] text-[#6E6E6E]">CapCut calls this “Reduce image noise” (Free). Applies a light spatial soften in the preview.</p>
            <label className="flex items-center gap-2 text-xs" title="Applies the analysed motion correction">
              <input type="checkbox" checked={clip.aiStabilize} onChange={(e) => updateSelectedClip({ aiStabilize: e.target.checked })} aria-label="Stabilize" className="accent-[#00D9D9]" />
              Stabilize <span className="text-[11px] text-[#8A8A8A]">{clip.aiStabilization.length > 0 ? '— motion correction analysed' : '— run Smart tools → Stabilize to analyse first'}</span>
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={adj.lensCorrection} onChange={(e) => updateAdjustment({ lensCorrection: e.target.checked })} />
              Lens correction
            </label>
            {adj.lensCorrection && (
              <label className="flex items-center gap-2 text-xs">
                Strength
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={adj.lensStrength ?? 0}
                  onChange={(e) => updateAdjustment({ lensStrength: Number(e.target.value) })}
                  className="flex-1"
                  aria-label="Lens correction strength"
                />
                <span className="w-10 text-right font-mono">{(adj.lensStrength ?? 0).toFixed(2)}</span>
              </label>
            )}
            <p className="text-[11px] text-[#6E6E6E]">
              Generic correction — no camera profile; adjust by eye. Negative straightens bulging (barrel) lines, positive fixes pinched (pincushion) lines. Applies in the preview and in export.
            </p>
            <button
              type="button"
              onClick={() => {
                const clean: Adjustment = {
                  blendMode: 'normal', brightness: 0, clarity: 0, contrast: 0,
                  curves: { b: [{ x: 0, y: 0 }, { x: 1, y: 1 }], g: [{ x: 0, y: 0 }, { x: 1, y: 1 }], r: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
                  denoise: 0, exposure: 0, fade: 0, gain: { b: 0, g: 0, r: 0 }, gamma: { b: 0, g: 0, r: 0 },
                  highlights: 0, hslHue: 0, hslLightness: 0, hslSaturation: 0, hslPerColor: {}, hue: 0, lensCorrection: false, lensStrength: 0,
                  colorCorrection: false, colorMatch: false,
                  lift: { b: 0, g: 0, r: 0 }, lightness: 0, particles: 0, saturation: 0, shadows: 0, sharpen: 0, stabilization: false, temperature: 0, tint: 0,
                  vignette: 0, whites: 0, blacks: 0, brilliance: 0,
                };
                updateAdjustment(clean);
              }}
              className="rounded-md border border-[#3D3D3D] px-2 py-1 text-[11px]"
            >
              Reset all adjustments
            </button>
            <label className="flex items-center justify-between gap-2 text-xs">
              Blend mode
              <select
                value={adj.blendMode}
                onChange={(e) => updateAdjustment({ blendMode: e.target.value as BlendMode })}
                className="rounded-md border border-[#3D3D3D] bg-[#242424] px-2 py-1"
              >
                {BLEND_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
            <p className="text-[11px] text-[#6E6E6E]">Blend mode applies live in the preview (and in export, which records the preview canvas). Linear burn has no canvas equivalent and is not offered.</p>
          </section>

          <ScopesPanel />
        </div>
      )}

      {!loading && clip && adj && tab === 'hsl' && (
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={hslBasic} onChange={(e) => setHslBasic(e.target.checked)} className="accent-[#00D9D9]" />
            Basic
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNote('Colour sampling from the preview is not in this build — pick a colour circle instead.')}
              title="Pick a colour from the preview (not in this build)"
              aria-label="Eyedropper — pick a colour from the preview"
              className="shrink-0 rounded-md border border-[#2E2E2E] p-1.5 text-[#A8A8A8] hover:text-[#F2F2F2]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 13l-7-7 4-4 7 7-4 4z" />
                <path d="M11 6L4 13l7 7 7-7" />
                <path d="M4 20l3-3" />
              </svg>
            </button>
            <div className="flex flex-1 items-center justify-between" role="radiogroup" aria-label="HSL colour">
              {HSL_COLORS.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  role="radio"
                  aria-checked={hslColor === c.name}
                  aria-label={`HSL ${c.name}`}
                  title={c.name}
                  onClick={() => setHslColor(c.name)}
                  className={`h-6 w-6 shrink-0 rounded-full border-2 ${hslColor === c.name ? 'border-white ring-2 ring-white/60' : 'border-transparent'}`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>
          <div className={hslBasic ? 'space-y-1.5' : 'space-y-1.5 opacity-40'}>
            {adjustRow('Hue', hslSelected.hue, -180, 180, 1, 'hslHue', GRADIENTS.hue, deg(hslSelected.hue), (n) => n, (v) => setHslSelected({ hue: v }))}
            {adjustRow('Saturation', hslSelected.saturation, -1, 1, 0.05, 'hslSaturation', GRADIENTS.saturation, pct(hslSelected.saturation), fromPct, (v) => setHslSelected({ saturation: v }))}
            {adjustRow('Brightness', hslSelected.brightness, -1, 1, 0.05, 'hslLightness', GRADIENTS.brightness, pct(hslSelected.brightness), fromPct, (v) => setHslSelected({ brightness: v }))}
          </div>
          <p className="text-[11px] leading-relaxed text-[#6E6E6E]">
            Each colour circle keeps its own Hue / Saturation / Brightness. The preview applies the selected colour&apos;s values.
          </p>
          {note && <p className="text-[11px] leading-relaxed text-[#8A8A8A]">{note}</p>}
        </div>
      )}

      {!loading && clip && adj && tab === 'curves' && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-[#D8D8D8]">RGB curves — click to add a point, drag a point to move it</h3>
          <div className="flex gap-1">
            {(['r', 'g', 'b'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setCurveChannel(ch)}
                className={`rounded-md border px-2 py-0.5 text-[11px] uppercase ${curveChannel === ch ? 'border-[#00D9D9] bg-[#00D9D9]/10' : 'border-[#3D3D3D]'}`}
              >
                {ch}
              </button>
            ))}
            <button
              type="button"
              onClick={() => updateAdjustment({ curves: { ...adj.curves, [curveChannel]: [{ x: 0, y: 0 }, { x: 1, y: 1 }] } })}
              className="ml-auto rounded-md border border-[#3D3D3D] px-2 py-0.5 text-[11px]"
            >
              Reset curve
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {CURVE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => updateAdjustment({ curves: { ...adj.curves, [curveChannel]: curvePreset(preset) } })}
                className="rounded-md border border-[#3D3D3D] px-2 py-0.5 text-[11px]"
                title={`Apply the ${CURVE_PRESET_LABELS[preset]} preset to the ${curveChannel.toUpperCase()} curve`}
              >
                {CURVE_PRESET_LABELS[preset]}
              </button>
            ))}
          </div>
          <svg ref={svgRef} viewBox="0 0 100 100" onClick={onCurveClick} className="h-28 w-full cursor-crosshair rounded-md border border-[#3D3D3D] bg-[#242424]" aria-label="RGB curves editor">
            <line x1="0" y1="100" x2="100" y2="0" stroke="#3f3f46" strokeWidth="0.5" />
            <polyline points={curvePointsAttr(adj.curves[curveChannel])} fill="none" stroke={curveChannel === 'r' ? '#f87171' : curveChannel === 'g' ? '#4ade80' : '#60a5fa'} strokeWidth="1.5" />
            {adj.curves[curveChannel].map((p, i) => (
              <circle
                key={i}
                cx={p.x * 100}
                cy={(1 - p.y) * 100}
                r="4.5"
                fill="#fff"
                stroke="#00d9d9"
                strokeWidth="1"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => onCurvePointDown(e, i)}
                onClick={(e) => e.stopPropagation()}
              />
            ))}
          </svg>
          <p className="text-[11px] text-[#6E6E6E]">{adj.curves[curveChannel].length} point(s) on the {curveChannel.toUpperCase()} curve. Presets apply to the active channel.</p>
        </section>
      )}

      {!loading && clip && adj && tab === 'wheel' && (
        <div className="space-y-4">
          <p className="text-[11px] leading-relaxed text-[#8A8A8A]">
            Drag a wheel&apos;s point to shift red (left–right) and green (up–down); the slider below it sets blue. The wheels lift shadows (Lift), midtones (Gamma) and highlights (Gain).
          </p>
          {([
            { key: 'lift', label: 'Lift' },
            { key: 'gamma', label: 'Gamma' },
            { key: 'gain', label: 'Gain' },
          ] as const).map(({ key, label }) => (
            <ColorWheelControl
              key={key}
              label={label}
              value={adj[key]}
              onChange={(next: ColorWheel) => updateAdjustment({ [key]: next } as Partial<Adjustment>)}
            />
          ))}
        </div>
      )}

      {!loading && clip && tab === 'mask' && (
        <MaskPanel />
      )}

      {clip && adj && (
        <div className="flex items-end justify-between gap-2 border-t border-[#2E2E2E] pt-3">
          <span className="min-w-0 flex-1 text-[11px] leading-relaxed text-[#8A8A8A]">{presetNote ?? ''}</span>
          <button
            type="button"
            onClick={savePreset}
            className="shrink-0 rounded-md px-4 py-1.5 text-xs font-semibold"
            style={{ backgroundColor: TEAL, color: '#062A2A' }}
          >
            Save as preset
          </button>
        </div>
      )}
    </div>
  );
}

/** One lift/gamma/gain wheel (BUG-CF-131): drag the point inside the
 * circle — x is red, y is green — plus a blue slider underneath. */
function ColorWheelControl({ label, onChange, value }: { label: string; onChange: (next: ColorWheel) => void; value: ColorWheel }) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragging = useRef(false);

  const fromEvent = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const nx = Math.min(1, Math.max(-1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.min(1, Math.max(-1, 1 - ((e.clientY - rect.top) / rect.height) * 2));
    onChange({ ...value, g: Math.round(ny * 100) / 100, r: Math.round(nx * 100) / 100 });
  };

  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[#D8D8D8]">{label}</h3>
        <button
          type="button"
          onClick={() => onChange({ b: 0, g: 0, r: 0 })}
          title={`Reset ${label}`}
          aria-label={`Reset ${label}`}
          className="rounded-md p-1 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]"
        >
          ↻
        </button>
      </div>
      <div className="flex items-center gap-3">
        <svg
          ref={svgRef}
          viewBox="0 0 100 100"
          className="h-24 w-24 shrink-0 cursor-crosshair rounded-full border border-[#3D3D3D] bg-[#242424] touch-none"
          role="slider"
          aria-label={`${label} wheel — red and green`}
          aria-valuetext={`R ${value.r.toFixed(2)}, G ${value.g.toFixed(2)}, B ${value.b.toFixed(2)}`}
          onPointerDown={(e) => {
            dragging.current = true;
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
            fromEvent(e);
          }}
          onPointerMove={(e) => {
            if (dragging.current) fromEvent(e);
          }}
          onPointerUp={() => {
            dragging.current = false;
          }}
        >
          <circle cx="50" cy="50" r="48" fill="none" stroke="#3D3D3D" strokeWidth="1" />
          <line x1="50" y1="2" x2="50" y2="98" stroke="#2E2E2E" strokeWidth="1" />
          <line x1="2" y1="50" x2="98" y2="50" stroke="#2E2E2E" strokeWidth="1" />
          <circle cx={50 + value.r * 46} cy={50 - value.g * 46} r="6" fill="#fff" stroke="#00d9d9" strokeWidth="1.5" />
        </svg>
        <div className="min-w-0 flex-1 space-y-1.5 text-xs">
          <p className="font-mono text-[#A8A8A8]">
            R {value.r >= 0 ? '+' : ''}{value.r.toFixed(2)} · G {value.g >= 0 ? '+' : ''}{value.g.toFixed(2)} · B {value.b >= 0 ? '+' : ''}{value.b.toFixed(2)}
          </p>
          <label className="flex items-center gap-2">
            <span className="w-6 shrink-0 text-[#A8A8A8]">B</span>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={value.b}
              onChange={(e) => onChange({ ...value, b: Number(e.target.value) })}
              className="v114-adjust-range min-w-0 flex-1"
              style={{ background: 'linear-gradient(90deg, #000000, #3B82F6)' }}
              aria-label={`${label} blue`}
            />
            <span className="w-10 text-right font-mono">{Math.round(value.b * 100)}</span>
          </label>
          <p className="text-[11px] leading-relaxed text-[#6E6E6E]">Applies live in the preview via the colour wheels.</p>
        </div>
      </div>
    </section>
  );
}
