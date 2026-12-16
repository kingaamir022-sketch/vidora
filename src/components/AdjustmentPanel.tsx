import { useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip } from '../lib/timeline';
import { BUILTIN_LUTS, lutThumbnail } from '../lib/lut';
import { deleteAdjustmentPreset, loadAdjustmentPresets, saveAdjustmentPreset } from '../lib/adjustmentPresets';
import { newId } from '../schema/project';
import PanelShell, { SectionHeading, SubNavGroup, SubNavItem } from './PanelShell';
import CapCutTile, { DeferredTileImg } from './CapCutTile';
import { downloadTile, isTileDownloaded, tileIsPro, tilePreviewSeed } from '../lib/tileLibrary';
import { brightTileDataUrl } from '../lib/brightTile';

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
  // v1.0.45 tiles: click = preview/select, hover "+" creates the
  // adjustment layer above (preset/LUT applied to that layer/clip).
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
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

  // "+" on a preset: create/select the adjustment layer above the
  // clips, then put the preset's grade on that layer.
  const addPresetLayer = (id: string) => {
    const preset = presets.find((p) => p.id === id);
    if (!preset) return;
    if (addAdjustmentClip()) updateAdjustment(preset.adjustment);
  };

  // "+" on a built-in look: with a clip selected it applies there;
  // otherwise it creates the adjustment layer first (the store
  // redirects the LUT to the top video clip under the playhead).
  const addLutLayer = (name: string) => {
    if (!clip) addAdjustmentClip();
    setBuiltinLut(name);
  };

  const presetGrade = (a: (typeof presets)[number]['adjustment']) =>
    `brightness(${1 + (a.brightness ?? 0) * 0.6 + (a.exposure ?? 0) * 0.15}) contrast(${1 + (a.contrast ?? 0) * 0.6}) saturate(${1 + (a.saturation ?? 0) * 0.8}) hue-rotate(${a.hue ?? 0}deg)`;

  return (
    <PanelShell
      subNav={<>
        <button
          type="button"
          onClick={() => addAdjustmentClip()}
          title="Add an adjustment clip to the timeline (or select the one already there)"
          className="mb-1 flex w-full items-center gap-1.5 whitespace-nowrap rounded-full bg-[#2B2B2B] px-2.5 py-1.5 text-left text-[11px] font-semibold text-[#F2F2F2] hover:bg-[#333333]"
        >
          <span aria-hidden="true">+</span> Add adjustment
        </button>
        <SubNavGroup title="Yours">
          <SubNavItem active={section === 'yours'} onClick={() => setSection('yours')}>Brand presets</SubNavItem>
        </SubNavGroup>
        <SubNavItem active={section === 'lut'} onClick={() => setSection('lut')}>LUT</SubNavItem>
      </>}
    >
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setSaving((v) => !v)}
          title="Save the selected clip's current colour adjustment as a named preset"
          className="text-[11px] text-[#A8A8A8] hover:text-[#F2F2F2]"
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

      {/* v1.0.45: Custom is a small square tile like CapCut's preset
          tiles (was one huge grey card). Click / "+" creates the
          adjustment layer; drag does the same at the drop point. */}
      <div className="mt-3 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
        <CapCutTile
          name="Custom adjustment"
          selected={selectedTileId === 'custom'}
          onClick={() => { setSelectedTileId('custom'); addAdjustmentClip(); }}
          onApply={() => addAdjustmentClip()}
          applyLabel="Add adjustment layer"
          dragPayload={{ id: 'custom', kind: 'adjustment' }}
          testId="adjustment-custom-tile"
        >
          <span className="relative block h-full w-full">
            <DeferredTileImg
              cacheKey="adjustment-custom"
              make={() => brightTileDataUrl(tilePreviewSeed('adjustment', 'custom', 0), 160, 160)}
            />
            <span className="absolute bottom-1 left-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-sm font-bold text-white" aria-hidden="true">+</span>
          </span>
        </CapCutTile>
      </div>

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
            <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
              {visiblePresets.map((preset, i) => (
                <div key={preset.id} className="relative min-w-0">
                  <CapCutTile
                    name={preset.name}
                    selected={selectedTileId === preset.id}
                    onClick={() => setSelectedTileId(preset.id)}
                    onApply={() => addPresetLayer(preset.id)}
                    applyLabel={`Add ${preset.name} adjustment layer`}
                    dragPayload={{ id: `preset:${preset.id}`, kind: 'adjustment' }}
                    title={clip ? `${preset.name} — + adds an adjustment layer with this grade` : `${preset.name} — + adds an adjustment layer with this grade`}
                  >
                    <span className="block h-full w-full" style={{ filter: presetGrade(preset.adjustment) }}>
                      <DeferredTileImg
                        cacheKey={`adjustment-preset:${preset.id}`}
                        make={() => brightTileDataUrl(tilePreviewSeed('adjustment', preset.id, i), 160, 160)}
                      />
                    </span>
                  </CapCutTile>
                  <button type="button" onClick={() => setPresets(deleteAdjustmentPreset(preset.id))} aria-label={`Delete preset ${preset.name}`} title="Delete preset" className="absolute right-1 top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-black/55 text-[11px] text-zinc-200 hover:text-white">×</button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {section === 'lut' && (
        <>
          <SectionHeading>LUT</SectionHeading>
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
          {lutError && <p role="alert" className="mt-2 text-[11px] text-red-400">{lutError}</p>}
          {lutNote && <p role="status" className="mt-2 text-[11px] text-emerald-400">{lutNote}</p>}
          <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => lutFileRef.current?.click()}
                title="Import a LUT file (.cube or .3dl)"
                className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#3D3D3D] bg-[#242424] text-[#A8A8A8] hover:border-[#00D9D9] hover:text-[#00D9D9]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2B2B2B] text-base font-bold text-[#F2F2F2]">+</span>
                <span className="text-[11px]">.cube/.3dl</span>
              </button>
              <p className="mt-1 truncate text-[11px] leading-tight text-[#A8A8A8]">Import</p>
            </div>
            {BUILTIN_LUTS.map((lut, i) => (
              <div
                key={lut.id}
                className="min-w-0"
                title={`${lut.name} — click previews, + adds a layer, double-click applies to the selected clip`}
                onDoubleClick={() => {
                  if (!isTileDownloaded(`filter:${lut.id}`)) {
                    void downloadTile(`filter:${lut.id}`);
                    return;
                  }
                  if (clip) setBuiltinLut(lut.name);
                }}
              >
              <CapCutTile
                name={lut.name}
                pro={tileIsPro(`filter:${lut.id}`, lut.pro || undefined)}
                selected={selectedTileId === lut.id || clip?.lut?.name === lut.name}
                downloadKey={`filter:${lut.id}`}
                onClick={() => setSelectedTileId(lut.id)}
                onApply={() => addLutLayer(lut.name)}
                applyLabel={`Add ${lut.name} adjustment layer`}
                dragPayload={{ id: `lut:${lut.id}`, kind: 'adjustment' }}
                testId={`adjustment-lut-${lut.id}`}
              >
                <DeferredTileImg
                  cacheKey={`adjustment-lut:${lut.id}`}
                  make={() => lutThumbnail(lut, 160, 160) || brightTileDataUrl(tilePreviewSeed('adjustment', lut.id, i), 160, 160)}
                />
              </CapCutTile>
              </div>
            ))}
          </div>
          {clip?.lut && (
            <button type="button" onClick={() => setLut(null)} className="mt-2 rounded-lg border border-[#2E2E2E] px-2 py-1 text-[11px]">
              Clear LUT
            </button>
          )}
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
        </>
      )}
    </PanelShell>
  );
}
