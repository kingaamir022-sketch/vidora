# Vexora v1.0.33 audit — Settings like CapCut + parity sweep

User order 2026-12-10: "setting bi capcut ki trha karo balky abi bi
kafi chijin capcut jasi nhi hin sab thek karo". Ships as **1.0.33**:
the sibling v1.0.32 round (owner tools + CapCut-style login) landed
first; per the merge decision (MEMORY.md) v130+v131+v132+this sweep
ship as ONE combined release, renumbered 1.0.33 — no partial deltas.

Verify: `node audit/capcut-fix/v133/verify.mjs` — **34/34 checks
passed** at 1920×1080 (dev server :5200, headless shell).
Unit tests: `src/test/v133-parity-sweep.test.ts` (18 tests).
Full suite + tsc + production build: see the round report.

## What was checked per panel

- **Settings / Preferences** — NEVER opened in any CapCut evidence
  (30 screenshots, 17 videos, walkthroughs). Only observed facts:
  capcut.com/help/how-to-switch-languages-in-capcut (Settings →
  General → Language), FULL-WALKTHROUGH-2026-11-23.md § top bar
  ("…" menu: Feature usage, Task bar, Sidebar, Help, Settings
  Language/Theme/Input preferences), VIDEOS-2026-12-03.md v14
  ("Manage software updates" popup → "change this anytime in
  Settings"). Performance/Project layout is ASSUMED from third-party
  desktop guides (theeditflows.com, blog.moviezoo.me) — recorded as
  ASSUMED in PARITY.md, never guessed silently.
- **Captions rail** — VIDEOS-2026-11-25.md v03: rail items Spoken
  language, Bilingual captions, Auto captions, Local captions,
  Generate AI font; Auto captions content (Spoken language dropdown,
  Bilingual dropdown None, "Identify filler words" OFF, "Delete
  current captions", "Generate captions"); second rail state (Auto
  captions, Templates, Auto lyrics, Add captions).
- **AI stylez** — VIDEOS-2026-11-25.md v09: inspector tabs Video /
  Animation / Adjust / AI stylez; sub-tabs Style / AI effects; chips
  Trending / AI painting / AI Photo / Particle; rows Expressions /
  Motion / Split / Portrait; Face swap / Scene swap / Video effects;
  one readable tile "Sunset"; AI effects thumbnails "CG I",
  "Portrait I", Prompt textarea, greyed-out Generate button.
- **Timeline toolbar / shortcuts** — inputzen.com/shortcuts/capcut
  (CapCut 9.9.0 panel): "Select by clip Shift+X", "Deselect Alt+X",
  "In point I", "Out point O". Bare "/" is NOT in that panel — stays
  unbound.
- **Top bar "…" menu** — FULL-WALKTHROUGH-2026-11-23.md § top bar.
- **P10-COMPLETENESS.md** (68 lines) gaps, in order; **PARITY.md**
  (758 lines) MATCH/ASSUMED rows re-read.

## Fixed in this round (evidence source per item)

1. **Settings rebuilt** (`SettingsDialog.tsx`) — General /
   Performance / Project / Shortcuts; Task bar/Sidebar/Feature usage
   moved to the "…" menu where the walkthrough puts them. Every
   control wired to real state (see tests). Sources: CapCut help
   (Language), walkthrough top bar, third-party guides (ASSUMED
   Performance/Project layout).
2. **AI stylez inspector tab** (`AIStylezPanel.tsx`, PropertiesPanel
   rail "stylez") — Style / AI effects, chips, rows, tiles mapped to
   real LUT/GLSL ids (Sunset = sunset-blush etc.). Source: v09.
3. **Captions rail complete** (`CaptionsPanel.tsx`) — Local captions
   (import SRT/VTT, export SRT/VTT), Generate AI font (on-device
   keyword style, deterministic id, registry), Add captions (manual
   cues, split at playhead, per-cue bilingual line), Bilingual
   captions dropdown + Identify filler words + one-click removal.
   Source: v03. Note: the rail restructure truncated the file tail
   (lyrics/manual/local/aifont views + close); reconstructed from the
   store actions and verified by tsc + tests + Playwright.
4. **Markers window + clip markers** (`TimelineShell.tsx`) — dialog
   with seek/rename/delete + Add clip marker; amber diamonds on the
   clip; re-timed by `syncClipMarkerTimes`, dropped when the clip is
   gone. Source: P10 sub-gap (no CapCut screenshot of the window;
   placement follows the M/add-marker flow).
5. **In/out range** (`shortcuts.ts`, `App.tsx`, `TimelineShell.tsx`)
   — I/O, Shift+X (select clip span), Alt+X (clear), teal band on
   the ruler. Source: CapCut 9.9.0 Shortcuts panel.
6. **Sync-slip warning** (`timeline.ts` `findSyncSlips`, TimelineShell
   amber strip + "Snap audio to video", store `fixSyncSlip`).
   Source: P10 sub-gap.
7. **Enhance voice** (`audio.ts` `enhanceVoiceAudio` /
   `applyVoiceEnhancement`, AudioPanel toggle) — on-device high-pass
   + presence + compressor + normalise to −1 dBFS, honestly labelled
   (no hosted ML). Source: CapCut voiceover panel (J-VOICEOVER).
8. **Ducking UI** (PropertiesPanel Audio → Basic) — "Duck music under
   voice" + 0–24 dB, wired to the existing mixer ducking math.
   Source: P10 sub-gap.
9. **Settings wiring** — preview quality + proxy cap (PreviewArea),
   GLSL off when decoding off (compositor/renderFrame), hardware
   acceleration in export (exportEngine), auto-render gates
   effect-tile renders (EffectsPanel), autosave interval re-read per
   tick, default frame rate/resolution on new projects, cache limit
   live + Clear cache (mediaCache). Source: functional-parity rule.
10. **Version pins** — package.json, updater.ts, HelpCenter
    ("What's new in v1.0.33"), audit pin, EXE workflow artifact name,
    CHANGELOG [1.0.33] entry.

## Screenshots (1920×1080, audit/capcut-fix/v133/)

- `settings-general.png`, `settings-performance.png`,
  `settings-project.png`, `settings-shortcuts.png` — rebuilt dialog.
- `captions-rail.png` — sub-nav with all rail items; Templates view.
- `captions-aifont.png` — Generate AI font, prompt filled, generated
  style applied and reported.
- `captions-local.png` — Local captions import/export view.
- `ai-stylez.png` — AI stylez tab (Style / AI effects, Trending /
  AI painting / AI Photo / Particle, Expressions Sunset/Golden Hour,
  Motion Zoom In/Slide Left).
- `markers-window.png` — Markers window dialog.
- `timeline-range.png` — in/out range band on the ruler.
- `editor.png` — editor after Templates → Use template.

## Remains open (and why)

- **CF-143**: two "✦23" timeline toolbar icons — functions still
  unidentified; record-only, NOT implemented.
- **Multi-stem audio separation** (Vocals/Instruments/Drums) — needs
  ML; only Keep/Remove centre-channel exists.
- **Exact per-name motion of 73 CapCut text-animation names** —
  unproven without a live check.
- **Per-tile Pro attribution** for stickers/text presets — unprovable
  from evidence (original catalog).
- **Compound tabs** — `makeCompound` flattens clips; inner content is
  discarded, so tabs need a data-model change.
- **Desktop Export dialog / Audio tab contents / font list order /
  login screens** — never observed; placement follows Web + slots.
- **GLSL leftovers**: body-row grade padding, mask clipping outside
  silhouette, gradient thumbnails, row contents/order vs CapCut slots.
- **J/K/L shuttle, A/B tool modes, [ ] select left/right, V
  activate/deactivate, Alt+K keyframes panel** — in the CapCut 9.9.0
  panel but not built this round (V needs a clip `enabled` field).
- **Audio buffer-size setting** — mentioned in guides but no code path
  consumes it; omitted rather than adding a dead toggle.
- **Cache auto-delete-days / cache folder** — not applicable: Vexora
  cache is in-memory only; documented honestly in Settings.

## Conflicts with sibling work

- None by overwrite: the sibling v1.0.32 round (owner tools +
  CapCut-style login) landed while this sweep was running. This round
  ships one version higher (1.0.33) and did not touch
  `AuthDialog.tsx`, owner-panel files, login flow files,
  `templateGenerator.ts`, `templates.ts`, `templateScenes.ts`,
  `realScene.ts`, `auth.ts`. Two full-suite failures the sibling saw
  were this round's (a stale `capSection` union expectation in
  v112-parity + a non-deterministic AI-font id); both are fixed here.
- The CaptionsPanel tail was truncated by this round's own
  restructure and reconstructed (see item 3 above) — verified by
  tsc, tests, and Playwright.
