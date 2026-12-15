import { useEffect, useMemo, useRef, useState } from 'react';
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
  type ExportQuality,
  type ExportResolution,
} from '../lib/exportEngine';
import { loadJobs, newExportJob, pickEngine, runQueue, saveJobs, type ExportJob } from '../lib/exportQueue';
import { probeNativeExport, type NativeExportProbe } from '../lib/nativeExport';
import { canUsePro, currentUser } from '../lib/auth';
import { proContentUsed } from '../lib/proContent';
import { checkLimits, loadOwnerState, recordExport } from '../lib/ownerPanel';

/**
 * Export settings dialog (Download in the Export drawer).
 *
 * v1.0.38 alignment, two evidence sources kept separate:
 * - Live CapCut Web (docs/reference/capcut/LIVE-CHECK-2026-12-13.md):
 *   "Export settings" with Video cover, Name, Resolution (360p,
 *   480p, 720p "Recommended on TikTok Ads Manager", 1080p
 *   "Recommended on TikTok", 2k, 4k), Quality (High quality /
 *   Recommended quality / Fast exporting), Frame rate (24/25/30/
 *   50/60fps), Format (MP4 / MOV), cyan Export button. The Web
 *   dialog has NO Bit rate and NO Codec field.
 * - Desktop evidence (docs/behavior/P18-NO-INVENTION.md and the
 *   official-resource cross-check in docs/reference/capcut/
 *   videos-2026-12-13/VIDEOS-2026-12-13.md): official CapCut
 *   resource pages list the desktop export fields as Title /
 *   destination folder / Resolution / Bit rate (Lower /
 *   Recommended / Higher / Custom) / Codec (H.264, HEVC (H.265),
 *   AV1) / Format (MP4, MOV) / Frame rate, resolution up to 8K.
 *   Desktop wins, so Bit rate, Codec, Destination, the 8K option
 *   and the "Export audio" checkbox (MP3 / WAV / FLAC, P18) stay,
 *   after the Web-evidenced fields. Exact desktop field order is
 *   still NEEDS USER SCREENSHOT (v20 never opens Export).
 *
 * Quality really drives the encoder: it is ExportOptions.quality —
 * web export maps it to a concrete bitrate via qualityBitrate()
 * (exportEngine.ts: fast = 0.5x, recommended = 1x, high = 1.6x of
 * the per-resolution base) and the desktop FFmpeg path maps it to
 * libx264 preset/CRF (electron/ffmpegArgs.cjs qualityToPresetCrf:
 * fast = veryfast/CRF 28, recommended = medium/CRF 23, high =
 * slow/CRF 18). Bit rate Lower/Recommended/Higher is the desktop
 * name for the same three encoder tiers, so the two fields stay
 * in sync (Lower = Fast exporting, Recommended = Recommended
 * quality, Higher = High quality) instead of one being dead.
 * Bit rate Custom (+ Kbps) overrides the tier bitrate on the web
 * encoder, as before; the desktop FFmpeg path uses CRF tiers, so
 * Custom runs on the web engine.
 *
 * Honest limits, not faked: HEVC (H.265) and AV1 have no encoder
 * in this build (browser or desktop FFmpeg path), and FLAC / web
 * MP3 have no audio encoder here — selecting one shows an
 * unavailable note and blocks Export instead of silently writing
 * another codec. "Run a copyright check" is evidenced but
 * omitted: there is no real check behind it in this build.
 * No queue list / review package / social caption flow is shown;
 * the queue still runs internally and only the latest job's
 * status line is shown.
 */
type BitRateTier = 'lower' | 'recommended' | 'higher' | 'custom';
type CodecChoice = 'h264' | 'hevc' | 'av1';
type AudioChoice = 'mp3' | 'wav' | 'aac' | 'flac';

const TIER_QUALITY = { higher: 'high', lower: 'fast', recommended: 'recommended' } as const;
const QUALITY_TIER: Record<ExportQuality, BitRateTier> = { fast: 'lower', high: 'higher', recommended: 'recommended' };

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
      ? 'FLAC/AAC is not available in this build — choose MP3 or WAV.'
      : exportAudio && audioFormat === 'mp3' && !native?.available
        ? 'MP3 is not available here — choose WAV.'
        : null;

  if (!exportOpen || !project) return null;

  // v1.0.42: video jobs started here, recorded to Owner Panel
  // analytics exactly once when they finish or fail.
  const pendingRecords = useRef(new Map<string, { email: string; title: string }>());
  const runJobs = () => {
    void runQueue(
      (id) => (useProjectStore.getState().project?.id === id ? useProjectStore.getState().project : null),
      caps ?? { aac: false, h264: false, mediaRecorder: false, notes: [], opus: false, videoEncoder: false, vp8: false, vp9: false },
      (next) => {
        setJobs(next);
        for (const job of next) {
          const meta = pendingRecords.current.get(job.id);
          if (!meta || (job.status !== 'done' && job.status !== 'failed')) continue;
          pendingRecords.current.delete(job.id);
          try {
            recordExport({
              email: meta.email,
              error: job.status === 'failed' ? job.error : undefined,
              sizeMb: job.size ? job.size / (1024 * 1024) : undefined,
              status: job.status,
              title: job.fileName ?? meta.title,
            });
          } catch { /* analytics must never break exporting */ }
        }
      },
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
        `This content requires Pro ◆ (${proUsed.join(', ')}). Upgrade to a Pro or Ultra plan to export it, or remove the Pro content.`,
      );
      return;
    }
    // v1.0.42: Owner Panel limits (daily exports / export quality /
    // video length). The owner bypasses them so a tight limit can
    // never lock the owner out of their own app.
    const exportUser = currentUser();
    if (!exportUser?.isOwner) {
      const ownerState = loadOwnerState();
      const email = exportUser?.email;
      const qualityValue =
        options.resolution >= 2160 ? '4k' : options.resolution >= 1440 ? '2k' : `${options.resolution}p`;
      const lengthSec = exportRange ? Math.max(0, exportRange.end - exportRange.start) : duration;
      const blocked =
        [checkLimits(ownerState, 'dailyExports', 1, email),
         checkLimits(ownerState, 'exportQuality', qualityValue, email),
         checkLimits(ownerState, 'videoLength', lengthSec, email)].find((r) => !r.ok);
      if (blocked) {
        setStatus(blocked.reason);
        return;
      }
    }
    const base: ExportOptions = {
      ...options,
      customHeight: undefined,
      customWidth: undefined,
      fileName: options.fileName ?? project.name,
      hardwareAcceleration: hardwareEncoding ? 'prefer-hardware' : 'prefer-software',
      includeAudio: true,
      kind: 'video',
      // Quality (kept in sync with Bit rate Lower/Recommended/
      // Higher) is the encoder tier for both engines; Custom
      // Kbps overrides the web bitrate below.
      quality: options.quality,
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
    pendingRecords.current.set(videoJob.id, {
      email: currentUser()?.email ?? '',
      title: base.fileName ?? project.name,
    });
    const all = [...queued, ...loadJobs()];
    saveJobs(all);
    setJobs(all);
    setStatus('');
    runJobs();
  };

  const latest = jobs[0];
  // v1.0.45: export-time Pro prompt (banner below) — free users
  // preview/apply Pro tiles freely; only export asks to upgrade.
  // Owner / Pro / Ultra bypass via canUsePro (owner plan is Ultra).
  const proUsedNow = proContentUsed(project);
  const proBlocked = proUsedNow.length > 0 && !canUsePro(currentUser());
  const selectClass = 'rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5';

  // Quality and Bit rate name the same three encoder tiers (Web
  // vs desktop wording) — keep them in sync so neither is dead.
  const onQualityChange = (quality: ExportQuality) => {
    setOptions({ ...options, quality });
    setBitRate(QUALITY_TIER[quality]);
  };
  const onBitRateChange = (tier: BitRateTier) => {
    setBitRate(tier);
    if (tier !== 'custom') setOptions({ ...options, quality: TIER_QUALITY[tier] });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Export settings">
      <div className="flex max-h-[calc(100vh-32px)] w-full max-w-lg flex-col rounded-xl border border-[#3D3D3D] bg-[#0A0A0A] p-5 text-zinc-100">
        <div className="flex shrink-0 items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">Export settings</h2>
          <button type="button" onClick={() => setExportOpen(false)} className="rounded-md border border-zinc-700 px-3 py-1 text-sm" aria-label="Close export">
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="mt-4 flex gap-3">
            <div className="shrink-0">
              <p className="text-xs text-zinc-400">Video cover</p>
              {cover ? (
                <img src={cover} alt="Video cover" className="mt-1 h-16 w-28 rounded object-cover" />
              ) : (
                <div aria-hidden="true" className="mt-1 flex h-16 w-28 items-center justify-center rounded bg-zinc-900 text-[10px] text-zinc-500">
                  No cover frame
                </div>
              )}
            </div>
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
                aria-label="Resolution"
              >
                {EXPORT_RESOLUTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r >= 4320
                      ? '8K'
                      : r >= 2160
                        ? '4k'
                        : r >= 1440
                          ? '2k'
                          : r === 1080
                            ? '1080p (Recommended on TikTok)'
                            : r === 720
                              ? '720p (Recommended on TikTok Ads Manager)'
                              : `${r}p`}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-3">
              Quality
              <select
                value={options.quality}
                onChange={(e) => onQualityChange(e.target.value as ExportQuality)}
                className={selectClass}
                aria-label="Quality"
              >
                <option value="high">High quality</option>
                <option value="recommended">Recommended quality</option>
                <option value="fast">Fast exporting</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-3">
              Frame rate
              <select value={options.fps} onChange={(e) => setOptions({ ...options, fps: Number(e.target.value) as ExportFps })} className={selectClass} aria-label="Frame rate">
                {EXPORT_FPS.map((f) => (
                  <option key={f} value={f}>
                    {f}fps
                  </option>
                ))}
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
            <label className="flex items-center justify-between gap-3">
              Bit rate
              <select value={bitRate} onChange={(e) => onBitRateChange(e.target.value as BitRateTier)} className={selectClass} aria-label="Bit rate">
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
            <p className="text-xs text-zinc-500">Quality and Bit rate set the same encoder tier; Custom bit rate overrides it.</p>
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
                  <option value="aac">AAC</option>
                  <option value="flac">FLAC</option>
                </select>
              </label>
            )}
          </div>

          {proBlocked && (
            <div role="alert" className="mt-3 rounded-lg border border-[#7C3AED]/60 bg-[#7C3AED]/15 px-3 py-2 text-xs leading-relaxed text-zinc-100">
              <span className="font-semibold text-[#C4B5FD]">◆ This content requires Pro</span>
              <span className="mt-0.5 block">
                {proUsedNow.join(', ')}. You can preview and edit with Pro content on the Free plan — upgrade to Pro or Ultra to export, or remove the Pro content.
              </span>
            </div>
          )}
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
