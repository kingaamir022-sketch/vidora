# P6-RESOLUTION-FPS — Native export resolution (360p–4K) and frame rate (24–60 fps)

- **Phase:** 6
- **Reference behaviour:** CapCut Web Export > Download offers Resolution 360p, 480p, 720p ("Recommended on TikTok Ads Manager"), 1080p ("Recommended on TikTok"), 2K, 4K; Frame rate 24, 25, 30 (selected), 50, 60 fps. Vidora already offers exactly this set (Phase 8) and Phase 6 changes nothing the user picks: the native path honours every resolution and fps through the same `exportSizeFor` (aspect-ratio aware, even dimensions) and the same ffmpeg `-s:v` / `-r` flags. [ASSUMED] The desktop dialog's exact resolution labels are unobserved; the Web labels are used (they are the only evidence).
- **Desktop evidence (2026-11-23):** CapCut Web Export > Download: "Resolution: 360p, 480p, 720p (selected; Recommended on TikTok Ads Manager), 1080p (Recommended on TikTok), 2k, 4k. Frame rate: 24fps, 25fps, 30fps (selected), 50fps, 60fps." Vidora's panel shows the same options with the same TikTok notes. The desktop Export dialog was never observed.
- **Where it lives:** Resolution + Frame rate selects (`src/components/ExportPanel.tsx`); size math `exportSizeFor` (`src/lib/exportEngine.ts`, reused); ffmpeg flags in `electron/ffmpegArgs.cjs` (`buildVideoArgs`: `-s:v WxH -r FPS`).

## Controls
| Type | Label | Options | Default | Notes |
|---|---|---|---|---|
| Select | Resolution | 360p, 480p, 720p, 1080p, 2K (1440p), 4K (2160p) | 720p | 4K shows the slowness warning (3840×2160 canvas) |
| Select | Frame rate | 24, 25, 30, 50, 60 fps | 30 fps | All five work natively (25/50 fps included — they were missing before Phase 8) |

## Interactions
Change Resolution or Frame rate, then Export: the size line under the file name updates (`WxH · N fps · FORMAT · about X (estimate)`), and the native job renders at exactly that size and fps. Portrait (9:16) projects keep their ratio (height follows width).

## States
4K selected: amber warning "4K renders a 3840×2160 canvas — slow on long projects. Use 1080p for a quick check." (unchanged from the web path).

## Result
Output file probes to the selected WxH (even dimensions) and fps; frame count = ceil(duration × fps). A 9:16 project at 1080p exports 1080×1920.

## Edge cases
Odd project dimensions are rounded to even (H.264 needs even WxH). Duration 0: Export disabled. Very long 4K projects are slow — the warning says so; the queue keeps the editor usable while it runs.

## Evidence
`src/components/ExportPanel.tsx`, `src/lib/exportEngine.ts` (`exportSizeFor`), `electron/ffmpegArgs.cjs` · CapCut Web check `docs/reference/capcut/WEB-CHECK-2026-11-23.md` §3 · Audit: `audit/capcut-fix/v121/`

## Status
MATCH
