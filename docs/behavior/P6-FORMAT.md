# P6-FORMAT — Native export format: MP4 / MOV (desktop FFmpeg)

- **Phase:** 6
- **Reference behaviour:** The Download panel offers MP4 and MOV (CapCut Web, signed-in, 2026-11-23: Format MP4 selected, MOV). WebM is NOT a CapCut format — Vidora offers it as a web-engine extra. On the desktop app, MP4 and MOV are encoded by the bundled FFmpeg (`libx264` video + `aac` audio); on the web build they are encoded by mediabunny/WebCodecs. The choice the user sees never changes — only the engine behind it does. [ASSUMED] CapCut's desktop encoder settings are not observable; Vidora uses libx264 CRF + AAC 128k (see P6-QUALITY).
- **Desktop evidence (2026-11-23):** CapCut Web Export > Download shows Format MP4 (selected) / MOV only — no WebM. The desktop Export dialog was never observed (videos/screenshots list: "Export dialog" in NOT-shown), so the desktop format list is ASSUMED to match Web's. Vidora keeps WebM available on the web engine (it is a real, working option there), but the native path handles MP4/MOV only — a WebM job on desktop still runs through the web engine, exactly as before.
- **Where it lives:** Format select in the Download panel (`src/components/ExportPanel.tsx`); engine choice in `src/lib/nativeExport.ts` (`shouldUseNative`); ffmpeg command lines in `electron/ffmpegArgs.cjs` (`buildVideoArgs`).

## Controls
| Type | Label | Options | Default | Notes |
|---|---|---|---|---|
| Select | Format | MP4 (H.264 + AAC), MOV (H.264 + AAC), WebM (VP9/VP8 + Opus) | MP4 | MP4/MOV go native on desktop when FFmpeg is available; WebM always uses the web engine |
| Note | Desktop export | — | — | Shown only in the desktop app when FFmpeg probed OK: "Desktop export — saves a real file with FFmpeg" |

## Interactions
Pick MP4 or MOV in the desktop app and press Export: the native Save dialog opens (see P6-SAVE-DIALOG); frames render through the shared compositor and stream to FFmpeg; the finished file appears at the chosen path. Pick WebM: the existing web export runs (browser download), unchanged.

## States
Native unavailable (web build, or FFmpeg probe failed): no badge, MP4/MOV run through the web engine with the existing browser-capability notes ("H.264 is not available…" etc.). Native available: badge shown; browser-capability notes hidden for MP4/MOV (FFmpeg guarantees H.264/AAC).

## Result
A real `.mp4` (H.264 + AAC, `+faststart`) or `.mov` (H.264 + AAC) file on disk, at the project's aspect ratio, with the same frames and audio mix as the preview. Probed with ffprobe in the integration test (codec, WxH, fps, duration).

## Edge cases
Empty project: Export stays disabled ("Project is empty and cannot be exported"). User cancels the Save dialog: job is cancelled, no partial file, no error. FFmpeg exits non-zero: job fails with the last stderr lines shown. H.265 is not offered anywhere (no encoder for it in Phase 6 — honestly labelled).

## Evidence
`src/components/ExportPanel.tsx`, `src/lib/nativeExport.ts`, `electron/ffmpegArgs.cjs` (`buildVideoArgs`) · CapCut Web check `docs/reference/capcut/WEB-CHECK-2026-11-23.md` §3 · Audit: `audit/capcut-fix/v121/`

## Status
MATCH (options) / ASSUMED (native engine internals — not observable in CapCut)
