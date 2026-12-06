# P6-QUALITY — Native export quality tiers (High / Recommended / Fast)

- **Phase:** 6
- **Reference behaviour:** CapCut Web Export > Download offers Quality: High quality, Recommended quality (selected), Fast exporting. Vidora shows the same three tiers. On the web engine they map to mediabunny bitrates; on the native engine they map to libx264 constant-quality settings (CRF + preset). [ASSUMED] CapCut's exact encoder settings are not published anywhere — the CRF/preset values below are standard libx264 practice, chosen so the three tiers are visibly ordered (Fast = smallest file, High = largest/best). The mapping is recorded in code, not hidden.
- **Desktop evidence (2026-11-23):** CapCut Web Export > Download: "Quality: High quality, Recommended quality (selected), Fast exporting." No bitrate/CRF numbers are shown in CapCut's UI.
- **Where it lives:** Quality select (`src/components/ExportPanel.tsx`); mapping `qualityToPresetCrf` in `electron/ffmpegArgs.cjs`; web bitrate mapping `qualityBitrate` in `src/lib/exportEngine.ts` (unchanged).

## Controls
| Type | Label | Options | Default | Notes |
|---|---|---|---|---|
| Select | Quality | High quality, Recommended quality, Fast exporting | Recommended quality | Native: CRF 18/23/28 + preset slow/medium/veryfast; Web: bitrate ×1.6 / ×1.0 / ×0.5 |

## Interactions
Pick a tier and Export: the file-size estimate under the file name updates (same `estimateFileSizeBytes` as the web path). The finished file's size orders Fast < Recommended < High for the same project.

## States
No tier-specific UI beyond the select and the estimate line.

## Result
Same frames, same audio, different file size/quality: High keeps the most detail (CRF 18, slow preset), Fast finishes first with the smallest file (CRF 28, veryfast preset). The integration test asserts the size ordering on a synthetic clip.

## Edge cases
A still-only project at High quality is still small (CRF adapts to content). 4K + High is the slowest combination — the 4K warning covers it.

## Evidence
`electron/ffmpegArgs.cjs` (`qualityToPresetCrf`), `src/lib/exportEngine.ts` (`qualityBitrate`), `src/components/ExportPanel.tsx` · CapCut Web check `docs/reference/capcut/WEB-CHECK-2026-11-23.md` §3 · Audit: `audit/capcut-fix/v121/`

## Status
MATCH (tiers) / ASSUMED (exact CRF/preset values — CapCut publishes none)
