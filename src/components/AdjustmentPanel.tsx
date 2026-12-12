import { useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip } from '../lib/timeline';
import { BUILTIN_LUTS, lutThumbnail } from '../lib/lut';
import { deleteAdjustmentPreset, loadAdjustmentPresets, saveAdjustmentPreset } from '../lib/adjustmentPresets';
import { newId } from '../schema/project';
import PanelShell, { SectionHeading, SubNavGroup, SubNavItem } from './PanelShell';

/**
 * Adjustment tab (v1.0.14, BUG-CF-121/122/123). CapCut behaviour:
 * "Add adjustment" and the "Custom adjustment" tile create/select an
 * amber adjustment clip on the timeline (the colour sliders live in
 * the inspector's Adjust tab). Saving the current colours as a named
 * preset is a separate button. Yours lists saved presets (Brand
 * presets = the brand kit on the Spaces page); LUT holds the .cube /
 * .3dl import tile + the built-in Vexora looks.
 */
export default function AdjustmentPanel() {
  const project = useProjectStore((s) => s.project);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const setBuiltinLut = useProjectStore((s) => s.setBuiltinLut);
  const setLut = useProjectStore((s) => s.setLut);
  const importLutFile = useProjectStore((s) => s.importLutFile);
  const updateAdjustment = useProjectStore((s) => s.updateAdjustment);
  const addAdjustmentClip = useProjectStore((s) => s.addAdjustmentClip);
  const setSettingsOpen = useProjectStore((s) => s.setSettingsOpen);
  const [section, setSection] = useState<'yours' | 'lut'>('yours');
  const [presets, setPresets] = useState(() => loadAdjustmentPresets());
  const [presetName, setPresetName] = useState('');
  const [saving, setSaving] = useState(false);
  const [lutError, setLutError] = useState<string | null>(null);
  const [lutNote, setLutNote] = useState<string | null>(null);
  const [adjustSettingsOpen, setAdjustSettingsOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const lutFileRef = useRef<HTMLInputElement>(null);

  const clip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  const spaceName = `${project?.name ?? 'Untitled'}'s space`;

  const visiblePresets = useMemo(() => presets, [presets, refreshTick]);

  const savePreset = () => {
    if (!clip) return;
    const name = presetName.trim() || `Adjust ${presets.length + 1}`;
    setPresets(saveAdjustmentPreset({ adjustment: clip.adjustment, id: newId('preset'), name }));
    setPresetName('');
    setSaving(false);
  };

  const onImportLut = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(cube|3dl)$/i.test(file.name)) {
      setLutNote(null);
      setLutError(`“${file.name}” is not a .cube or .3dl LUT file — pick a LUT file to import.`);
      return;
    }
    const err = await importLutFile(file);
    setLutError(err);
    // v1.0.35: import always reports back — success names the file
    // and where it landed; failure shows the parser's reason.
    setLutNote(err ? null : `✓ Imported “${file.name}”${clip ? ` and applied it to “${clip.name}”` : ''}. Pick a clip and use the LUT list below to change it.`);
  };

  const applyPreset = (id: string) => {
    const preset = presets.find((p) => p.id === id);
    if (!preset || !clip) return;
    updateAdjustment(preset.adjustment);
  };

  return (
    <PanelShell
      subNav={<>
        <SubNavGroup title="Yours">
          <SubNavItem active={section === 'yours'} onClick={() => setSection('yours')}>Brand presets</SubNavItem>
        </SubNavGroup>
        <SubNavItem active={section === 'lut'} onClick={() => setSection('lut')}>LUT</SubNavItem>
      </>}
    >
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => addAdjustmentClip()}
          title="Add an adjustment clip to the timeline (or select the one already there)"
          className="rounded-full border border-[#2E2E2E] bg-[#242424] px-3 py-1.5 text-xs text-[#F2F2F2] hover:bg-[#2E2E2E]"
        >
          + Add adjustment
        </button>
        <button
          type="button"
          onClick={() => setSaving((v) => !v)}
          title="Save the selected clip's current colour adjustment as a named preset"
          className="rounded-full border border-[#2E2E2E] bg-[#242424] px-3 py-1.5 text-xs text-[#A8A8A8] hover:bg-[#2E2E2E]"
        >
          Save current as preset
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <h3 className="truncate text-sm font-semibold" title={spaceName}>{spaceName}</h3>
        <span className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => { setPresets(loadAdjustmentPresets()); setRefreshTick((t) => t + 1); }} aria-label="Refresh presets" title="Refresh" className="rounded-md p-1.5 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]">↻</button>
          <button type="button" onClick={() => setAdjustSettingsOpen((v) => !v)} aria-expanded={adjustSettingsOpen} aria-label="Adjustment settings" title="Adjustment settings" className="rounded-md p-1.5 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]">⚙</button>
        </span>
      </div>

      {adjustSettingsOpen && (
        <div className="mt-2 space-y-2 rounded-md border border-[#2E2E2E] bg-[#242424] p-2.5" aria-label="Adjustment settings">
          <p className="text-[11px] font-semibold text-[#F2F2F2]">Adjustment settings</p>
          <p className="text-[11px] leading-relaxed text-[#A8A8A8]">
            Space: {spaceName} · {presets.length} saved preset{presets.length === 1 ? '' : 's'} · {BUILTIN_LUTS.length} built-in looks.
            Colour sliders live in the inspector: select a clip → Adjust.
          </p>
          <div className="flex flex-wrap gap-1">
            <button type="button" onClick={() => { setSection('yours'); setAdjustSettingsOpen(false); }} className="rounded-md border border-[#3D3D3D] px-2 py-1 text-[11px]">Brand presets</button>
            <button type="button" onClick={() => { setSection('lut'); setAdjustSettingsOpen(false); }} className="rounded-md border border-[#3D3D3D] px-2 py-1 text-[11px]">LUT import</button>
            <button type="button" onClick={() => { setPresets(loadAdjustmentPresets()); setRefreshTick((t) => t + 1); }} className="rounded-md border border-[#3D3D3D] px-2 py-1 text-[11px]">Refresh presets</button>
            <button type="button" onClick={() => setSettingsOpen(true)} className="rounded-md border border-[#3D3D3D] px-2 py-1 text-[11px]">App settings…</button>
          </div>
        </div>
      )}

      {/* BUG-CF-121: the "Custom adjustment" tile is the FIRST content
          tile — a grey tile with a teal + that opens the Adjust panel
          and creates the timeline adjustment clip. */}
      <button
        type="button"
        onClick={() => addAdjustmentClip()}
        title="Open the Adjust panel and add an adjustment clip to the timeline"
        className="mt-3 flex h-28 w-full flex-col items-center justify-center gap-2 rounded-lg bg-[#3D3D3D] text-[#A8A8A8] hover:bg-[#454545] hover:text-[#F2F2F2]"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00D9D9] text-xl font-bold text-[#062A2A]">+</span>
        <span className="text-xs font-semibold">Custom adjustment</span>
      </button>

      {saving && (
        <div className="mt-3 rounded-md border border-[#2E2E2E] bg-[#242424] p-2">
          <p className="text-[11px] leading-relaxed text-[#A8A8A8]">
            {clip
              ? `Save “${clip.name}”’s current colour adjustment as a preset.`
              : 'Select a clip on the timeline first — the preset saves that clip’s colour adjustment.'}
          </p>
          <div className="mt-2 flex gap-1">
            <input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Preset name"
              aria-label="Preset name"
              className="min-w-0 flex-1 rounded-md border border-[#2E2E2E] bg-[#1E1E1E] px-2 py-1 text-xs outline-none"
            />
            <button type="button" onClick={savePreset} disabled={!clip} className="shrink-0 rounded-md bg-[#00D9D9] px-2.5 py-1 text-xs font-semibold text-[#062A2A] disabled:opacity-40">Save</button>
          </div>
        </div>
      )}

      {section === 'yours' && (
        <>
          <SectionHeading>Brand presets</SectionHeading>
          {visiblePresets.length === 0 ? (
            <p className="mt-2 text-xs text-zinc-500">No presets yet — tune a clip's colours, then save it here.</p>
          ) : (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {visiblePresets.map((p) => (
                <div key={p.id} className="relative overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#242424]">
                  <button type="button" onClick={() => applyPreset(p.id)} disabled={!clip} title={clip ? `Apply “${p.name}” to “${clip.name}”` : 'Select a clip first'} className="block w-full text-left disabled:opacity-60">
                    <span
                      className="block h-14 w-full"
                      style={{
                        background: `linear-gradient(135deg, hsl(${Math.round(((p.adjustment.hue ?? 0) + 360) % 360)}, 60%, ${Math.round(30 + (p.adjustment.brightness ?? 0) * 30)}%), hsl(${Math.round(((p.adjustment.hue ?? 0) + 120) % 360)}, 55%, 35%))`,
                      }}
                    />
                    <span className="block truncate px-2 py-1 text-[11px]" title={p.name}>{p.name}</span>
                  </button>
                  <button type="button" onClick={() => setPresets(deleteAdjustmentPreset(p.id))} aria-label={`Delete preset ${p.name}`} className="absolute right-1 top-1 rounded bg-black/50 px-1 text-[11px] text-zinc-300 hover:text-white">×</button>
                </div>
              ))}
            </div>
          )}
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
            Brand presets from the Spaces page’s Brand kit appear here too. Colour sliders live in the inspector: select a clip → Adjust tab.
          </p>
        </>
      )}

      {section === 'lut' && (
        <>
          <SectionHeading>LUT</SectionHeading>
          <p className="mt-1 text-[11px] text-zinc-500">Import a .cube or .3dl file or pick a built-in Vexora look. Intensity blends the look in.</p>
          {/* BUG-CF-123: the large grey Import tile, first in the LUT view. */}
          <input
            ref={lutFileRef}
            type="file"
            accept=".cube,.3dl"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              void onImportLut(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => lutFileRef.current?.click()}
            title="Import a LUT file (.cube or .3dl)"
            className="mt-2 flex h-28 w-full flex-col items-center justify-center gap-2 rounded-lg bg-[#3D3D3D] text-[#A8A8A8] hover:bg-[#454545] hover:text-[#F2F2F2]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00D9D9] text-xl font-bold text-[#062A2A]">+</span>
            <span className="text-xs font-semibold">Import</span>
            <span className="text-[11px]">Supports .cube/.3dl</span>
          </button>
          {lutError && <p role="alert" className="mt-2 text-[11px] text-red-400">{lutError}</p>}
          {lutNote && <p role="status" className="mt-2 text-[11px] text-emerald-400">{lutNote}</p>}
          <div className="mt-2 grid grid-cols-2 gap-2">
            {BUILTIN_LUTS.map((lut) => {
              const thumb = lutThumbnail(lut);
              return (
                <button
                  key={lut.id}
                  type="button"
                  onClick={() => clip && setBuiltinLut(lut.name)}
                  disabled={!clip}
                  title={lut.name}
                  className={`overflow-hidden rounded-lg border text-left text-[11px] disabled:opacity-60 ${clip?.lut?.name === lut.name ? 'border-[#00D9D9]' : 'border-[#2E2E2E] hover:border-[#3D3D3D]'} bg-[#242424]`}
                >
                  {thumb && <img src={thumb} alt="" className="h-12 w-full object-cover" />}
                  <span className="block truncate px-2 py-1">{lut.name}</span>
                </button>
              );
            })}
            {clip?.lut && (
              <button type="button" onClick={() => setLut(null)} className="rounded-lg border border-[#2E2E2E] px-2 py-1 text-[11px]">
                Clear LUT
              </button>
            )}
          </div>
          {clip?.lut && (
            <label className="mt-3 flex items-center gap-2 text-xs">
              LUT intensity
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={clip.lut.intensity}
                onChange={(e) => setLut({ ...clip.lut!, intensity: Number(e.target.value) })}
                className="flex-1"
                aria-label="LUT intensity"
              />
              <span className="w-10 text-right font-mono">{clip.lut.name} · {Math.round(clip.lut.intensity * 100)}%</span>
            </label>
          )}
          {!clip && <p className="mt-2 text-[11px] text-zinc-500">Select a clip on the timeline to apply a LUT.</p>}
        </>
      )}
    </PanelShell>
  );
}
