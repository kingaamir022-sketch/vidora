# Vidora Phase 6 — RESEARCH: native FFmpeg export in Electron (v1.0.21)

**Date:** 2026-12-05/06 · **Version target:** 1.0.21 · **Scope:** GAP-11 (export) — native FFmpeg engine for the desktop app.
**Canonical spec:** `docs/MASTER-PROMPT.md` §7.2 + GAP-11 + §10. **Parity rows:** L-EXPORT (MATCH), L-EXPORT-QUEUE (ASSUMED), L-EXPORT-AUDIO (ASSUMED).

## §0 — What Phase 6 is (and is not)

Phase 6 adds a **native FFmpeg export engine that only runs in the Electron desktop app**. It does NOT change what the Export panel offers — CapCut's option set (360p–4K, 24/25/30/50/60 fps, High/Recommended/Fast, MP4/MOV) is already matched option-for-option by the web engine (Phase 8, PARITY L-EXPORT = MATCH). What changes is **how the file is made on desktop**:

| | Web engine (today, stays) | Native engine (Phase 6, desktop only) |
|---|---|---|
| Encoder | mediabunny / WebCodecs in the browser | Bundled FFmpeg binary (`libx264` + `aac`, `libmp3lame`) |
| File delivery | Browser download (Blob) | Real Save dialog — the file lands on disk |
| After reload | Finished queue files are GONE (memory-only blobs) | Finished files stay on disk |
| MP4/MOV audio | AAC only when the browser has it (headless Chromium: often NOT — video-only fallback + warning) | AAC always available |
| Audio-only | WAV only ("MP3 is not offered — no MP3 encoder is bundled") | WAV + **MP3** (libmp3lame) |
| H.265 | Not offered (no browser encoder) | Still not offered (kept honest — no H.265 in Phase 6) |

The web build (GitHub Pages) is unchanged: no bridge there, so the mediabunny path runs exactly as before and the panel degrades honestly.

## §1 — CapCut evidence (what was checked first)

- **CapCut Web export panel — VERIFIED, signed-in, 2026-11-23** (`docs/reference/capcut/WEB-CHECK-2026-11-23.md` §3): Export menu = Share for review / Share as presentation / Share on social (TikTok, TikTok Ads Manager, YouTube, YouTube Shorts, Facebook Page, Instagram Reels, Free Schedule) / Download. Download panel: auto-generated name + cover thumbnail; Resolution 360p / 480p / 720p ("Recommended on TikTok Ads Manager") / 1080p ("Recommended on TikTok") / 2K / 4K; Quality High / Recommended (selected) / Fast exporting; Frame rate 24 / 25 / 30 (selected) / 50 / 60 fps; Format MP4 (selected) / MOV. **Vidora already matches this option-for-option** (L-EXPORT = MATCH). No option changes in Phase 6.
- **CapCut DESKTOP export dialog — NEVER observed.** The 30 desktop screenshots and all 17 videos never show the Export dialog (MASTER-PROMPT §11.1 "What the videos do NOT show: Export dialog"). Desktop export behaviour stays **ASSUMED**. Phase 6 therefore changes no visible option: the native path is an engine swap behind the same panel.
- **Export queue / audio-only in CapCut — NEVER observed.** No reference queue UI and no reference audio-only UI were found in any check (PARITY L-EXPORT-QUEUE, L-EXPORT-AUDIO = ASSUMED). Phase 6 keeps the standard-editor shape (one job at a time, cancel, re-run, background while editing) and labels it honestly.
- **CapCut's export internals are not observable** (no desktop binary behaviour is visible from screenshots/videos). The native engine is judged by its OUTPUT: a valid MP4/MOV/MP3 file on disk, with the right resolution, fps, codecs, and the same frames/audio the preview shows — verified by probing real files with ffprobe (see §8).

## §2 — What Vidora already has (no rework)

- `src/lib/exportEngine.ts` (573 lines): offline frame-by-frame render through the shared compositor (`renderTimelineFrame`), full audio mix (`buildAudioMix`, 48 kHz stereo, volume/fades/keyframes/ducking/mute/solo/master/EQ), `exportSizeFor` (360–2160 honouring aspect ratio), `qualityBitrate` tiers, `estimateFileSizeBytes`, `exportVideo` / `exportAudioWav` / `exportGif` / `exportFrames` / `exportCoverFrame`. **Reuse as-is**: the native path reuses the frame renderer and the audio mix; only the encoder changes.
- `src/lib/exportQueue.ts` (200 lines): one job at a time, cancel, re-run, background while editing, metadata persisted in localStorage, finished blobs memory-only. **Extend**: add `engine` + `filePath` to the job, add a native branch.
- `src/components/ExportPanel.tsx` (546 lines) + `ExportMenu.tsx` (84 lines): the CapCut-shaped menu and panel. **Extend**: native badge + MP3 option + file-path job rows; no layout/option changes.
- `electron/main.cjs` + `electron/preload.cjs`: localhost server + updater bridge (`vidoraDesktop.updates`). **Extend**: same pattern for `vidoraDesktop.nativeExport` (narrow IPC, no Node in the renderer, `sandbox: true` kept).
- `src/lib/updater.ts`: `VidoraDesktop` interface + `window.vidoraDesktop` typing (`src/vite-env.d.ts`). **Extend**: add the `nativeExport` bridge type next to `updates`.

## §3 — The one hard fact: FFmpeg binary supply

- **npm registry is reachable** from this VM (`npm view ffmpeg-static version` → 5.3.0).
- **`ffmpeg-static`'s postinstall download is BLOCKED here** (verified 2026-12-06: `npm install ffmpeg-static@5.3.0` in /tmp hung on the GitHub-releases download and failed — exec has no route to github.com, 403). The binary can therefore NOT be installed on this VM.
- **Consequence (decision):** `ffmpeg-static@^5.3.0` goes in **`optionalDependencies`**, not `dependencies`. An optional dep whose install script fails does NOT fail `npm ci` (npm warns and continues), so local installs keep working. On the GitHub Actions EXE runner (windows-latest, full internet) `npm ci` downloads the Windows binary normally.
- **Binary resolution order (main process, first working wins):** `VIDORA_FFMPEG_PATH` env → packaged `resources/ffmpeg/ffmpeg(.exe)` (electron-builder `extraResources`) → `node_modules/ffmpeg-static/ffmpeg(.exe)` (dev) → `ffmpeg` on PATH (dev fallback; this VM's system ffmpeg 8.1.2 is what the tests and local verification use).
- **Packaging:** `build.extraResources: [{ from: 'node_modules/ffmpeg-static', to: 'ffmpeg', filter: ['ffmpeg', 'ffmpeg.exe'] }]` — extraResources are copied as plain files beside the asar, so the main process can spawn them. Verified on EXE run #14 (parent's pipeline step), not locally.

## §4 — Architecture (renderer renders, main encodes)

The renderer has no Node/fs access (contextIsolation + sandbox). The main process owns the binary, the file dialog, and the temp files. The protocol is five narrow IPC calls plus progress events (same shape as the updater bridge):

1. `nativeExport.probe()` → `{ available, version, path }` — runs `ffmpeg -version` on the resolved candidate; cached.
2. `nativeExport.start(spec)` → `{ jobId, filePath }` or `{ cancelled: true }` — main shows the native Save dialog (default folder = user Videos, default name = project name, filters by format); no ffmpeg spawned yet.
3. `nativeExport.sendAudio(jobId, wavBytes)` → main writes a temp WAV, returns ok. (Audio goes via a temp file: 48 kHz stereo 16-bit ≈ 11.5 MB/min — small. Video never touches disk.)
4. `nativeExport.begin(jobId)` → main spawns ffmpeg with the audio temp path (or video-only). Video arrives on **stdin as raw RGBA frames — streamed, never stored** (1 min of 1080p30 RGBA ≈ 11 GB; a temp file is impossible).
5. Renderer loop (same as `exportVideo`): `renderExportFrame` → `getImageData` RGBA → `nativeExport.sendFrame(jobId, rgba)` (fire-and-forget `ipcRenderer.send`) + `nativeExport.checkpoint(jobId, i)` every 16th frame (invoke — the backpressure valve: it resolves only when main has drained stdin, so the renderer can never outrun ffmpeg's stdin buffer).
6. `nativeExport.finish(jobId)` → main ends stdin, awaits ffmpeg exit, returns `{ ok, filePath, size }` or `{ ok: false, error }` (last stderr lines included). Temp audio deleted either way.
7. `nativeExport.cancel(jobId)` → main kills ffmpeg, deletes the partial output + temp audio.
8. Progress: main parses ffmpeg stderr `time=HH:MM:SS.xx` → `vidora:native-export-progress` `{ jobId, percent }`. Cancel also fires on renderer AbortSignal.
9. `nativeExport.reveal(filePath)` → `shell.showItemInFolder` (queue "Show in folder"). All ffmpeg children are killed on `before-quit`.

**Audio-only MP3:** single invoke — `nativeExport.transcodeAudio({ wavBytes, format: 'mp3'|'wav', fileName })` — main shows the Save dialog, writes the temp WAV, runs `ffmpeg -i audio.wav -c:a libmp3lame -b:a 192k out.mp3` (or copies the WAV for `wav`), returns `{ filePath, size }`.

## §5 — ffmpeg command lines (pure builders in `electron/ffmpegArgs.cjs`)

Shared by main.cjs and unit-tested from vitest (CJS require, no TS import). Quality tiers map to libx264 CRF + preset (CRF = constant quality — the honest mapping of CapCut's three tiers):

| Quality | preset | crf |
|---|---|---|
| fast | veryfast | 28 |
| recommended | medium | 23 |
| high | slow | 18 |

- **Video MP4:** `ffmpeg -y -f rawvideo -pix_fmt rgba -s:v WxH -r FPS -i pipe:0 [-i AUDIO.wav] -map 0:v:0 [-map 1:a:0] -c:v libx264 -preset P -crf C -pix_fmt yuv420p -r FPS [-c:a aac -b:a 128k -shortest] -movflags +faststart OUT.mp4`
- **Video MOV:** same, output `OUT.mov`, no `+faststart` (QuickTime container; `-movflags +faststart` is MP4-only).
- **Audio MP3:** `ffmpeg -y -i AUDIO.wav -c:a libmp3lame -b:a 192k OUT.mp3`. **Audio WAV:** direct file copy, no ffmpeg.
- **Progress parse:** `time=HH:MM:SS.xx` → seconds → `percent = 100 * seconds / duration` (duration from the job spec).
- **Honest limits (kept, labelled in the panel):** H.265 not offered; voice-changer presets preview-only; reversed clips silent; live narration silent unless rendered first; GIF/frames/cover stay on the web engine (frames-to-folder is a future native win, not Phase 6).

## §6 — Engine selection (which jobs go native)

`shouldUseNative(job, native)` — native when ALL hold: bridge present + ffmpeg probed available + kind is `video` or `audio` + (video format is `mp4`/`mov` | audio format is `mp3`/`wav`). Everything else (WebM video, GIF, frames, cover, or web build) uses the existing web engine. The panel shows a "Desktop export — saves a real file with FFmpeg" note when native is active, and the MP3 audio option only appears then. Browser-capability warnings ("H.264 is not available…") are hidden for native-handled formats.

## §7 — Behaviour cards (docs/behavior/)

- `P6-FORMAT.md` — MP4/MOV via libx264+aac; WebM stays web-only.
- `P6-RESOLUTION-FPS.md` — 360p–4K, 24/25/30/50/60 fps (unchanged option set; native honours all).
- `P6-QUALITY.md` — High/Recommended/Fast → CRF 18/23/28 + preset slow/medium/veryfast.
- `P6-QUEUE.md` — queue with native jobs: real file on disk, Show in folder, cancel kills ffmpeg, partial file deleted, re-run.
- `P6-AUDIO.md` — audio-only WAV + MP3 (native only); mix identical to the web WAV.
- `P6-SAVE-DIALOG.md` — native Save dialog: default name/folder/filters, cancel = job cancelled, overwrite handled by the OS dialog.

## §8 — Verification plan (v121)

- **Unit** (`src/test/v121-native-export.test.ts`): arg builders (MP4/MOV/MP3, all quality tiers, with/without audio, portrait sizes), progress-line parsing (incl. malformed lines), save-filter mapping, engine selection. **Integration (same file, skipped when no ffmpeg):** spawn the system ffmpeg with the built args — synthetic rawvideo frames + a generated WAV — and probe the outputs with ffprobe: real MP4 (H.264 + AAC, right WxH/fps/duration), real MOV, real MP3 (192k). This proves the arg pipeline produces valid files.
- **tsc + build + vitest** (expect 773 + new tests, all passing).
- **Playwright** (`audit/capcut-fix/v121/verify.mjs`, 5 sizes): Export panel options unchanged (all resolutions/fps/qualities/formats); native UI degrades honestly in the web build (no fake FFmpeg badge, MP3 option absent, web queue still works); a real web export still downloads; queue row renders; 0 page errors. The true native end-to-end (real MP4 via ffmpeg) is covered by the integration test + the EXE build on the parent's pipeline (Electron app on Windows, where ffmpeg-static lands).
- **Regressions:** v117/v118/v119/v120 verify re-runs (v116 with regenerated /tmp fixtures).

## §9 — File list (what changes)

| File | Change |
|---|---|
| `electron/ffmpegArgs.cjs` | NEW — pure builders: video/audio args, quality→preset/crf, progress parse, save filters, ffmpeg resolution |
| `electron/main.cjs` | ADD — ffmpeg job manager (probe/start/sendAudio/begin/frame/finish/cancel/reveal, progress events, quit cleanup) |
| `electron/preload.cjs` | ADD — `vidoraDesktop.nativeExport` bridge |
| `src/lib/nativeExport.ts` | NEW — renderer client: probe, `exportVideoNative`, `exportAudioNative`, engine selection, progress/cancel |
| `src/lib/updater.ts` | EDIT — `VidoraDesktop.nativeExport: NativeExportBridge`; `APP_VERSION` 1.0.20 → 1.0.21 |
| `src/vite-env.d.ts` | (no change — VidoraDesktop type already imported) |
| `src/lib/exportQueue.ts` | EDIT — `engine` + `filePath` on jobs; native branch in `runQueue`; `revealJobFile` |
| `src/components/ExportPanel.tsx` | EDIT — native probe/badge, MP3 option, engine routing, native job rows (Show in folder) |
| `package.json` | EDIT — version 1.0.21; `optionalDependencies: { "ffmpeg-static": "^5.3.0" }`; `build.extraResources` ffmpeg |
| `package-lock.json` | EDIT — via `npm install --package-lock-only` (registry reachable; no binary download) |
| `src/components/HelpCenter.tsx` | EDIT — "What's new in v1.0.21" |
| `audit/run-audit-phase9.mjs` | EDIT — version pin 1.0.20 → 1.0.21 |
| `src/test/v121-native-export.test.ts` | NEW — unit + ffmpeg integration tests |
| `src/test/v111-electron.test.ts` | EDIT — version 1.0.21, ffmpeg-static optionalDep, extraResources assertions |
| `audit/capcut-fix/v121/verify.mjs` | NEW — Playwright verify (5 sizes) |
| `docs/behavior/P6-*.md` | NEW — 6 behaviour cards (§7) |
| `docs/PARITY.md` | EDIT — L-EXPORT-QUEUE / L-EXPORT-AUDIO rows (native facts; verdicts stay ASSUMED — no CapCut evidence) + Phase 6 note |
| `docs/MASTER-PROMPT.md` | EDIT — GAP-11 verdict update (v1.0.21: native engine; options already MATCH) |

## §10 — ASSUMED rows (honest)

- Desktop Export dialog layout/behaviour — never observed (ASSUMED; panel unchanged).
- CapCut queue/audio-only UI — never observed (ASSUMED; standard shape, honestly labelled).
- Native engine internals — not observable in CapCut at all (ASSUMED by nature; judged by output files).
- `ffmpeg-static` installs on the EXE runner — not verifiable on this VM (ASSUMED until EXE run #14; optionalDep design means a failure there warns, it cannot break the build).
- CRF 18/23/28 + preset mapping for CapCut's three tiers — CapCut's exact encoder settings are not published (ASSUMED; standard libx264 values, labelled as estimates in code comments).

## §11 — Out of scope (not Phase 6)

- H.265/HEVC, VP9-in-MP4, ProRes — not offered.
- Frames-to-folder (PNG sequence to a directory) — future native win; frames stay web (one-by-one download).
- Direct social posting / scheduling — Phase 9 (needs connected accounts).
- Cloud render / server export — never (Drive is the user's cloud; no rented server).
- GAP-21 — never guessed.
