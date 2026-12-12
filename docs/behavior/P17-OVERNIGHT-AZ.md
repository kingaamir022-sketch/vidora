# P17 — Overnight A-Z round (v1.0.35)

User order 2026-12-11 (overnight): deep exhaustive A-Z re-check of
CapCut vs Vexora, fix everything found, report in the morning.
Four read-only audits ran first, then three fix waves, then a
finishing wave. Audit summary: `audit/capcut-fix/v135/AUDIT.md`.
Screenshots: `audit/capcut-fix/v135/*.png`.

## Inventory

764 named controls/slots inventoried from the CapCut evidence set
(30 desktop screenshots, v01–v19 videos, Web checks) across 22
surfaces: Home chrome 38, Templates page 28, Studios 64,
Library/Spaces/More-tools 42, top bar + preview 34, Media 30,
Audio 26, Text 30, Stickers 18, Effects 30, Transitions 16,
Captions 30, Filters 24, Adjustment 14, editor Templates 24,
AI avatar 34, inspector 96, Details 10, timeline 58,
Export/Share 34, Settings/login/Pro 48, shortcuts 36.
Catalogue tiles count as one slot each, not per tile.

## Findings

- **A (evidence vs code): 28 gaps** — 7 High, 13 Medium, 8 Low
  (G1–G28). Headlines: CF-143 icons unidentified (G1), dead Home
  AI tiles (G2), missing Adjust sliders (G3), dead Subprojects
  (G4), dead AI text FX (G5), Text rail followed Web not desktop
  (G6), social login needs a server (G7).
- **B (Home walk, every control clicked): 38 findings** — 9 High,
  17 Medium, 12 Low (B1–B38). Headlines: dead Showroom cards,
  prompt "+", Settings→Shortcuts dead from Home, owner grant with
  empty email succeeded, three empty template categories, light
  theme broken, pagination scroll, fake multi-second "Loading…"
  overlay, dead window Min/Max/Close.
- **C (editor rails + inspector): 1,411 logged checks**, 0 page
  errors. Critical: **preview canvas pure black during playback**.
  High: panel Filter funnel dead everywhere, Record buried,
  Media Spaces/Library exited the editor, preview options menu
  never closed. Medium: transitions/filters applied to nothing
  or 0.1 s segments, no caption track on the timeline, import
  with no confirmation, LUT import unverified.
- **D (timeline/menus/export): ~170 assertions**, 0 console
  errors. Clip context menu clipped off-screen at both viewports,
  "Add track" looked dead (empty tracks hidden), TopBar/Export
  menus ignored outside click, in/out range unclamped, clip ops
  not type-gated, Freeze was a flag toggle, three toolbar icons
  were plain tab switches, Cover dead for template tracks,
  export had no audio-bitrate/custom-size/range controls.

## Fixes per wave

### Fix wave 1 — Home (B + G2/G9/G18)
Showroom cards open real templates; prompt "+" attaches media;
Settings→Shortcuts works from Home; owner grant + registry URL
validation (empty/invalid email, bad days, non-URL rejected, no
stale key left behind); every template chip returns a distinct
non-empty set (Relationship/Friendship/Family/Velocity mapped to
real categories; finishing wave: Friendship no longer duplicates
Selfie exactly); light theme applies to Home/Settings; templates
pagination scrolls to top; fake loading overlay + Templates
loading pill removed (local data renders at once); Home top bar
gains upload/feedback/settings-gear; AI tiles and More-tools
translator/dialogue route to the real editor tools; More-tools
chevron is its own target; Esc closes dialogs consistently;
AuthDialog stale errors cleared, Plans gains feature lists +
honest price line; user-visible rival-brand strings removed;
first-run stacking fixed (desktop-only environment check first);
suite cards are photo-style with title/subtitle below and the
corrected Video Studio subtitle; studio shell slimmed; sidebar
owner hint line removed, promo rotation pauses on hover; Spaces
storage/backup/sort wired; ScriptDialog empty-script disabled;
Home project search added.

### Fix wave 2 — Editor (C + G3/G4/G5/G6/G10/G12/G13/G14/G15)
Black-playback preview fixed (draw path). Panel Filter funnel is
a real All/Free/Pro/Favorites menu. Record scrolls the recorder
into view. Media Spaces/Library are in-editor sections; import
lands on Media with a count. Preview menus close on Esc/outside
click; Web floating pill added when a clip is selected. Adjust
gains Contrast/Highlights/Shadows/Whites/Blacks/Brilliance
(schema + render + rows); **every** Basic adjustment row is
keyframe-able. Text rail rebuilt to the desktop order (Add text /
Yours / Text effects / Text template / Trending / Black Friday /
Christmas / Classic / Auto captions) with AI text FX variants
generated on-device from the selected text. Subprojects entry
backed by compound clips. Inspector sub-tab labels renamed
(Remove BG / Retouch); first rail item named after the clip type.
Details panel matches ref 19/28 (Path, Resolution, Imported
media) and Free layer / Proxy are real switches reflecting real
state. Transitions/filters guard empty timeline and end-of-clip
0.1 s segments. Captions generate confirms and says where cues
live. Adjustment LUT import reports success/failure. 1280 rail
label fade.

### Fix wave 3 — Timeline / menus / export (D + G11)
Context menu measured and clamped inside the viewport (1280 and
1920). Empty tracks always show; new track scrolls into view;
Effects/Adjustment track kinds added. TopBar Menu and Export
menu close on outside click + Escape. In/out range and seek
clamp to the project. Clip ops type-gated in toolbar + context
menu. Freeze inserts a real 3 s freeze-frame clip at the
playhead (video only), pushing the rest of the track later.
Transcript / Create-from-reference / Voiceover open real
surfaces (transcript view, reference picker, recorder), not bare
tab switches. Track Cover works for template/procedural clips.
Export: selected-range export (whole timeline / in-out / one
clip / one track), custom size, audio bitrate; range honoured by
video, GIF, frames, WAV and native paths. Shortcuts panel Esc
cancels capture only. PlaceholderPanel dead code deleted.

### Finishing wave
- Electron window controls: `vidoraDesktop.window.{minimise,
  maximise,close}` preload bridge + main-process IPC (minimize,
  maximize/restore toggle, close on the sender's window). Web
  build shows no buttons (bridge absent), so no dead controls.
- Export adjustment keyframes: the compositor now evaluates
  **all** adjustment keyframe fields via `adjustmentAtKeyframes`
  (CSS filter, pixel pass and sharpen), not only brightness —
  preview and export share one evaluation, so keyframed colour
  no longer flattens in exported files.
- exportQueue audio path passes options to `exportAudioWav`
  (range/bitrate fields apply to WAV); native audio/video export
  also honour the selected range and custom size.
- Captions timeline lane: cues render as a lane under the tracks
  (header + count, active cue highlighted); click a cue to seek
  to it and open the Captions panel. **Honest limit:** no
  drag/trim of cues in the lane yet — editing stays in the
  Captions panel.
- Friendship template chip de-duplicated from Selfie.
- Test pins updated to the intentional new behaviour (i18n
  labels, tiles routing to tools, corrected subtitle, loading
  pill/overlay removed, owner hint removed, Details rows/toggles,
  preload send count) — assertions kept or strengthened, never
  weakened to pass.
- New `src/test/v135-overnight-az.test.ts` (22 tests): grant
  validation, chip categories non-empty/distinct, whites/blacks/
  brilliance render, all-field adjustment keyframes, freeze
  insert, range clamp, export range/bitrate, text rail/AI text
  FX, filter-menu logic, window controls, captions lane, version.
- Version 1.0.35 everywhere (package.json, updater, HelpCenter
  What's new with no rival-brand strings, audit pin, workflow
  artifact, test pins).

## Still open (honest list)

- **CF-143**: the two `✦23` timeline-toolbar icons are still
  unidentified — no tooltip/label in any of the 322 evidence
  frames, never clicked on camera, web search inconclusive
  (bracket-`+` = extend / wand = edit is a hypothesis only).
  Needs **one user hover screenshot in real CapCut** (hover each
  icon, capture the tooltip), then implement to match. Not
  implemented on a guess.
- **Server/OAuth**: Google/TikTok/Facebook/Apple sign-in,
  cross-device QR, phone SMS, Free Schedule and direct social
  posting need a server / connected accounts (zero budget).
  Email + phone-demo + same-PC QR work; honest "coming soon"
  labels stay. Drive remains the shared store until budget.
- **Unobserved surfaces stay ASSUMED**: desktop Export dialog
  layout (Web evidence + superset), Settings layout (third-party
  guides), login screen method order, font list/order, desktop
  Audio tab contents, Animation Out/Combo grids and exact
  per-name motion, per-tile Pro attribution. One user screenshot
  tour of each would settle them; until then the ASSUMED label
  is the truth, not a MATCH claim.
- Proprietary content (effects/fonts/music/stickers/template
  art) stays originals in the same slots — legal, by design.
- ML-grade engines (stem separation, avatar lip-sync, translator,
  stylez) are on-device approximations, labelled not-ML.
- Captions lane: click-to-seek/edit only; no drag/trim yet.
- ffi-napi native rebuild + Docker image: proof only on the
  user's PC / a Docker host, unverified on this VM.
- Template card art is procedural scenes, not real footage;
  use-counts are real local counts, not view counts.
