import { useEffect, useMemo, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { projectDuration } from '../lib/timeline';
import {
  EXPORT_FPS,
  EXPORT_RESOLUTIONS,
  defaultExportOptions,
  probeExportCapabilities,
  resolveExportPlan,
  type ExportCapabilities,
  type ExportFps,
  type ExportOptions,
  type ExportResolution,
} from '../lib/exportEngine';
import { loadJobs, newExportJob, pickEngine, runQueue, saveJobs, type ExportJob } from '../lib/exportQueue';
import { probeNativeExport, type NativeExportProbe } from '../lib/nativeExport';
import { canUsePro, currentUser } from '../lib/auth';
import { proContentUsed } from '../lib/proContent';

/**
 * Export dialog (v1.0.36, evidence: audit/capcut-fix/v136/
 * EVIDENCE-WEB.md §3 — official CapCut desktop help/resource).
 * Evidenced fields only: cover, title, destination, Resolution
 * (up to 4K), Frame rate (up to 60fps), Bit rate (Lower /
 * Recommended / Higher / Custom + Kbps), Codec (H.264 / HEVC
 * (H.265)), Format (MP4 / MOV), "Export audio" checkbox with an
 * audio format (MP3 / WAV / FLAC), Export button.
 *
 * Honest limits, not faked: HEVC (H.265) has no encoder in this
 * build (browser or desktop FFmpeg path), and FLAC / web MP3 have
 * no audio encoder here — selecting one shows an unavailable note
 * and blocks Export instead of silently writing another codec.
 * "Run a copyright check" is evidenced but omitted: there is no
 * real check behind it in this build (NEEDS USER SCREENSHOT).
 * Removed invented UI: export queue list, review comments /
 * .vidora package, presentation page, social caption flow, Web
 * "Quality" tiers, custom resolution, range-export rows, More
 * export kinds (GIF / frames / cover). The queue still runs
 * internally; only the latest job's status line is shown.
 */
type BitRateTier = 'lower' | 'recommended' | 'higher' | 'custom';
type CodecChoice = 'h264' | 'hevc' | 'av1';
type AudioChoice = 'mp3' | 'wav' | 'flac';

const TIER_QUALITY = { higher: 'high', lower: 'fast', recommended: 'recommended' } as const;

export default function ExportPanel() {
  const project = useProjectStore((s) => s.project);
  const exportOpen = useProjectStore((s) => s.exportOpen);
  const setExportOpen = useProjectStore((s) => s.setExportOpen);
  const exportRange = useProjectStore((s) => s.exportRange);
  const hardwareEncoding = useProjectStore((s) => s.hardwareEncoding);

  const [options, setOptions] = useState<ExportOptions>(defaultExportOptions());
  const [bitRate, setBitRate] = useState<BitRateTier>('recommended');
  const [customKbps, setCustomKbps] = useState(8000);
  const [codec, setCodec] = useState<CodecChoice>('h264');
  const [exportAudio, setExportAudio] = useState(false);
  const [audioFormat, setAudioFormat] = useState<AudioChoice>('mp3');
  const [caps, setCaps] = useState<ExportCapabilities | null>(null);
  const [native, setNative] = useState<NativeExportProbe | null>(null);
  const [jobs, setJobs] = useState<ExportJob[]>([]);
  const [status, setStatus] = useState('');
  const [cover, setCover] = useState<string | null>(null);

  const duration = project ? projectDuration(project) : 0;

  useEffect(() => {
    if (!exportOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setExportOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [exportOpen, setExportOpen]);

  useEffect(() => {
    if (!exportOpen) return;
    setJobs(loadJobs());
    void probeExportCapabilities().then(setCaps);
    void probeNativeExport().then(setNative);
    const canvas = document.querySelector<HTMLCanvasElement>('#vidora-export-canvas');
    if (canvas) {
      const tmp = document.createElement('canvas');
      const scale = Math.min(1, 320 / canvas.width);
      tmp.width = Math.max(1, Math.round(canvas.width * scale));
      tmp.height = Math.max(1, Math.round(canvas.height * scale));
      const tctx = tmp.getContext('2d');
      if (tctx) {
        tctx.drawImage(canvas, 0, 0, tmp.width, tmp.height);
        setCover(tmp.toDataURL('image/png'));
      }
    }
  }, [exportOpen]);

  const plan = useMemo(() => (caps ? resolveExportPlan(options.format, caps) : null), [caps, options.format]);
  const willUseNative = Boolean(native?.available) && bitRate !== 'custom';
  const videoBlocked = willUseNative
    ? null
    : !caps
      ? 'Checking what this browser can encode…'
      : !caps.videoEncoder
        ? 'This browser has no WebCodecs VideoEncoder — video export is unavailable here.'
        : plan && !plan.videoCodec
          ? plan.videoNote
          : null;
  // v1.0.37: AV1 is listed by official CapCut resource pages as a
  // desktop export codec (P19); no AV1 encoder here, honest block
  // exactly like HEVC.
  const codecBlocked =
    codec === 'hevc'
      ? 'HEVC (H.265) is not available in this build — choose H.264 to export.'
      : codec === 'av1'
        ? 'AV1 is not available in this build — choose H.264 to export.'
        : null;
  const audioBlocked =
    exportAudio && audioFormat === 'flac'
      ? 'FLAC is not available in this build — choose MP3 or WAV.'
      : exportAudio && audioFormat === 'mp3' && !native?.available
        ? 'MP3 is not available here — choose WAV.'
        : null;

  if (!exportOpen || !project) return null;

  const runJobs = () => {
    void runQueue(
      (id) => (useProjectStore.getState().project?.id === id ? useProjectStore.getState().project : null),
      caps ?? { aac: false, h264: false, mediaRecorder: false, notes: [], opus: false, videoEncoder: false, vp8: false, vp9: false },
      setJobs,
    );
  };

  const startExport = () => {
    if (duration <= 0) {
      setStatus('Project is empty and cannot be exported.');
      return;
    }
    const proUsed = proContentUsed(project);
    if (proUsed.length > 0 && !canUsePro(currentUser())) {
      setStatus(
        `This project uses Pro content (${proUsed.slice(0, 3).join(', ')}). Sign in with a Pro or Ultra plan to export it, or remove the Pro content.`,
      );
      return;
    }
    const base: ExportOptions = {
      ...options,
      customHeight: undefined,
      customWidth: undefined,
      fileName: options.fileName ?? project.name,
      hardwareAcceleration: hardwareEncoding ? 'prefer-hardware' : 'prefer-software',
      includeAudio: true,
      kind: 'video',
      quality: bitRate === 'custom' ? 'recommended' : TIER_QUALITY[bitRate],
      videoBitrateKbps: bitRate === 'custom' ? Math.max(100, Math.round(customKbps) || 100) : undefined,
      ...(exportRange ? { rangeEnd: exportRange.end, rangeStart: exportRange.start } : { rangeEnd: undefined, rangeStart: undefined }),
    };
    // Custom Kbps is honoured by the web encoder; the desktop FFmpeg
    // path uses CRF tiers, so a custom bit rate runs on the web engine.
    const videoJob = newExportJob(project, 'video', base, bitRate === 'custom' ? 'web' : pickEngine('video', base, native));
    const queued = [videoJob];
    if (exportAudio && (audioFormat === 'mp3' || audioFormat === 'wav')) {
      const audioOpts: ExportOptions = { ...base, audioFormat, kind: 'audio' };
      queued.push(newExportJob(project, 'audio', audioOpts, pickEngine('audio', audioOpts, native)));
    }
    const all = [...queued, ...loadJobs()];
    saveJobs(all);
    setJobs(all);
    setStatus('');
    runJobs();
  };

  const latest = jobs[0];
  const selectClass = 'rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Export">
      <div className="flex max-h-[calc(100vh-32px)] w-full max-w-lg flex-col rounded-xl border border-[#3D3D3D] bg-[#0A0A0A] p-5 text-zinc-100">
        <div className="flex shrink-0 items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">Export</h2>
          <button type="button" onClick={() => setExportOpen(false)} className="rounded-md border border-zinc-700 px-3 py-1 text-sm" aria-label="Close export">
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="mt-4 flex gap-3">
            {cover && <img src={cover} alt="Video cover" className="h-16 w-28 rounded object-cover" />}
            <label className="block min-w-0 flex-1 text-xs text-zinc-400">
              Title
              <input
                value={options.fileName ?? project.name}
                aria-label="Title"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-100"
                onChange={(e) => setOptions({ ...options, fileName: e.target.value })}
              />
            </label>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 text-sm">
            <span>Destination</span>
            <span className="text-xs text-zinc-400">{native?.available ? 'Chosen in the save dialog' : 'Downloads'}</span>
          </div>

          <div className="mt-4 space-y-3 text-sm">
            <label className="flex items-center justify-between gap-3">
              Resolution
              <select
                value={options.resolution}
                onChange={(e) => setOptions({ ...options, resolution: Number(e.target.value) as ExportResolution })}
                className={selectClass}
              >
                {EXPORT_RESOLUTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r >= 4320 ? '8K' : r >= 2160 ? '4K' : r >= 1440 ? '2K' : `${r}p`}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-3">
              Frame rate
              <select value={options.fps} onChange={(e) => setOptions({ ...options, fps: Number(e.target.value) as ExportFps })} className={selectClass}>
                {EXPORT_FPS.map((f) => (
                  <option key={f} value={f}>
                    {f}fps
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-3">
              Bit rate
              <select value={bitRate} onChange={(e) => setBitRate(e.target.value as BitRateTier)} className={selectClass} aria-label="Bit rate">
                <option value="lower">Lower</option>
                <option value="recommended">Recommended</option>
                <option value="higher">Higher</option>
                <option value="custom">Custom</option>
              </select>
            </label>
            {bitRate === 'custom' && (
              <label className="flex items-center justify-between gap-3">
                Kbps
                <input
                  type="number"
                  min={100}
                  step={100}
                  value={customKbps}
                  aria-label="Bit rate in Kbps"
                  onChange={(e) => setCustomKbps(Number(e.target.value) || 0)}
                  className="w-28 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5"
                />
              </label>
            )}
            <label className="flex items-center justify-between gap-3">
              Codec
              <select value={codec} onChange={(e) => setCodec(e.target.value as CodecChoice)} className={selectClass} aria-label="Codec">
                <option value="h264">H.264</option>
                <option value="hevc">HEVC (H.265)</option>
                <option value="av1">AV1</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-3">
              Format
              <select
                value={options.format}
                onChange={(e) => setOptions({ ...options, format: e.target.value as 'mp4' | 'mov' })}
                className={selectClass}
                aria-label="Format"
              >
                <option value="mp4">MP4</option>
                <option value="mov">MOV</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={exportAudio} onChange={(e) => setExportAudio(e.target.checked)} />
              Export audio
            </label>
            {exportAudio && (
              <label className="flex items-center justify-between gap-3">
                Format
                <select value={audioFormat} onChange={(e) => setAudioFormat(e.target.value as AudioChoice)} className={selectClass} aria-label="Audio format">
                  <option value="mp3">MP3</option>
                  <option value="wav">WAV</option>
                  <option value="flac">FLAC</option>
                </select>
              </label>
            )}
          </div>

          {codecBlocked && <p className="mt-3 text-xs text-amber-300">{codecBlocked}</p>}
          {audioBlocked && <p className="mt-3 text-xs text-amber-300">{audioBlocked}</p>}
          {videoBlocked && <p className="mt-3 text-xs text-amber-300">{videoBlocked}</p>}
          {status && <p className="mt-3 text-xs text-zinc-300">{status}</p>}
          {latest && (latest.status === 'running' || latest.status === 'queued') && (
            <p className="mt-3 text-xs text-zinc-300" role="status">
              {latest.step}
              {latest.progress > 0 ? ` — ${latest.progress}%` : ''}
            </p>
          )}
          {latest?.status === 'failed' && latest.error && <p className="mt-3 text-xs text-red-300">{latest.error}</p>}
          {latest?.status === 'done' && (
            <p className="mt-3 text-xs text-zinc-300" role="status">
              Exported{latest.fileName ? `: ${latest.fileName}` : ''}.
            </p>
          )}
        </div>

        <div className="sticky bottom-0 mt-4 flex shrink-0 gap-2 border-t border-zinc-800 bg-[#0A0A0A] pt-3">
          <button
            type="button"
            disabled={duration <= 0 || Boolean(videoBlocked) || Boolean(codecBlocked) || Boolean(audioBlocked)}
            onClick={startExport}
            className="flex-1 rounded-lg bg-[#00D9D9] px-4 py-2 text-sm font-semibold text-[#062A2A] disabled:opacity-40"
          >
            Export
          </button>
          <button type="button" onClick={() => setExportOpen(false)} className="rounded-lg border border-zinc-700 px-4 py-2 text-sm">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
