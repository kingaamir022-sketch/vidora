# P6-AUDIO — Audio-only export: WAV + MP3 (native)

- **Phase:** 6
- **Reference behaviour:** The Export panel's "More export kinds" offers Audio only. On the web engine it is a 48 kHz stereo WAV (the full mix: volume, fades, keyframed volume, ducking, mute/solo, master volume, 3-band EQ — the same `buildAudioMix` the video export uses). The panel honestly said "MP3 is not offered — no MP3 encoder is bundled." Phase 6 adds MP3 on desktop only, via FFmpeg's libmp3lame (192 kbps): the same mix, encoded to MP3, saved through the native Save dialog. [ASSUMED] No CapCut audio-only UI was ever observed (PARITY L-EXPORT-AUDIO = ASSUMED); WAV + MP3 are the standard audio-export kinds.
- **Desktop evidence:** None observed for audio-only export in CapCut. The mix contents (volume/fades/ducking/EQ) match the preview and the video export's audio — verified by the existing audio tests.
- **Where it lives:** Audio-only buttons in `src/components/ExportPanel.tsx` ("More export kinds"); mix `buildAudioMix` + WAV `encodeWav` in `src/lib/exportEngine.ts` (reused); MP3 transcode `buildAudioArgs` in `electron/ffmpegArgs.cjs`; orchestration `exportAudioNative` in `src/lib/nativeExport.ts`.

## Controls
| Type | Label | Notes |
|---|---|---|
| Button | Audio only (WAV) | Always available — 48 kHz stereo mix. On desktop saves via the Save dialog; on web downloads the WAV |
| Button | Audio only (MP3) | Desktop app with FFmpeg only — 192 kbps MP3 of the same mix. Hidden on the web build (note still says MP3 needs the desktop app) |

## Interactions
Press "Audio only (MP3)" in the desktop app: Save dialog opens (default name `<project>.mp3`); the mix renders, FFmpeg encodes it, the queue row shows Done with the file path and "Show in folder". Press "Audio only (WAV)": same flow, `.wav` file (direct copy of the encoded WAV — no re-encode).

## States
Project with no audio: export fails with "This project has no audio to export." (same message as the web path).

## Result
A `.mp3` (MPEG Layer III, 192 kbps, 48 kHz stereo) or `.wav` (48 kHz 16-bit stereo) file containing exactly the project's audio mix, same length as the project. Probed with ffprobe in the integration test.

## Edge cases
Reversed clips are silent in the mix (same as preview — kept in parity). Live narration (speechSynthesis) has no audio file and is silent unless rendered first (same honest limit as the web path). Voice-changer presets export with their base audio (preview-only).

## Evidence
`src/components/ExportPanel.tsx`, `src/lib/exportEngine.ts` (`buildAudioMix`, `encodeWav`), `electron/ffmpegArgs.cjs` (`buildAudioArgs`), `src/lib/nativeExport.ts` · Audit: `audit/capcut-fix/v121/`

## Status
MATCH (mix) / ASSUMED (no CapCut audio-only UI observed; MP3 is a desktop-only addition)
