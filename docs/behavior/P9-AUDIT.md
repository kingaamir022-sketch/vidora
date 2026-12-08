# P9-AUDIT — Phase 9 final audit of the 32 ASSUMED parity rows (v1.0.24)

Date: 2026-12-07. Auditor: Phase 9 coordinator (local).
Scope: every ASSUMED row in `docs/PARITY.md` (32 rows) is checked against
CapCut evidence in this order: her desktop screenshots + CapCut videos in
`docs/reference/capcut/` FIRST, CapCut Web SECOND (desktop wins conflicts).
Public CapCut help pages and third-party guides that cite them are used
only where no screenshot/video evidence exists, and are labelled as such.

## Verdicts

### MATCH (flow) — 15 rows
The flow shape matches CapCut's documented flow; the engine is Vidora's
own and is honestly labelled in the UI. "MATCH (flow)" means the user's
job is done the same way, not that the engine is CapCut's.

| Row | CapCut evidence | Vidora flow | Engine note |
|---|---|---|---|
| J-VOICEOVER | Desktop help: mic icon on the timeline toolbar → panel with Input device, Volume 0–200, Echo reduction / Mute project / Enhance voice → 3 s countdown → record while video plays → new audio clip at the playhead. | Timeline toolbar mic button opens the Audio tab (already existed); this phase adds the 3 s countdown, a microphone picker, and preview playback during recording; stop adds the clip at the playhead. | MediaRecorder; echo cancellation + noise suppression on by default. Volume slider and Mute-project toggle are NOT built — recorded as the remaining sub-gap. |
| N-CAPTIONPRESETS | capcut.com: "Generate AI captions and choose a style"; guides: "Apply to all captions carries one style across every line". | Captions tab → language → Generate → timed cues → edit; one project-level style (`captionStyleId`) governs ALL cues — CapCut's apply-to-all is Vidora's default. 23 Vidora-original presets; SRT/VTT import + export. | Styles are Vidora Originals (no name match to CapCut's). |
| K-STT | CapCut help (via guides): Captions → Auto captions → pick spoken language → Generate/Create/Recognize → caption blocks on a track above the video → edit text/timing/style, split with Ctrl+B. | Captions tab → language dropdown → Generate → word-timed cues on the caption track → edit, split, merge. | Vosk offline STT, English model only; the language picker is a UI choice for now (panel says so). |
| K-TTS | Guide: select a text layer → inspector → voice synthesis library → narration. | AI Tools → Narration → type text → pick voice → Render → narration audio clip on the timeline. | Piper offline TTS, Lessac voice only. |
| K-SMARTCUT | CapCut AutoCut (official help): Beat Sync, Speech Pause Detection, AI Script Mode. | AI Tools → Smart Cut: RMS silence + filler-word ranges → Analyse → review → Cut; nothing is deleted without confirmation. | Thresholds + filler list are Vidora's own. |
| K-REFRAME | CapCut auto-reframing adapts the aspect ratio (16:9, 9:16, 4:3) without rearranging the subject. | AI Tools → Auto Reframe: pick ratio → subject stays framed (motion + saliency heuristic, per-second crop windows). | Subject finder is Vidora's own heuristic. |
| K-BGREMOVE | Guide: select video clip → inspector Video tab → Cutout / Remove BG → automatic human-body segmentation or chroma key. | AI Tools → Background Removal: Person (ML) cutout or Edge heuristic → subject isolated, background replaceable. | MediaPipe person mask (Phase 7); heuristic on the web build. |
| K-TRACK | Guide: inspector Basic tab → tracking locks text/stickers/masks to moving subjects; optical-flow motion tracking. | AI Tools → Object Tracking: manual tracking points + automatic NCC template matching + Seed from person (ML). | Tracker is Vidora's own NCC matcher; fast motion / occlusion can lose lock (panel says so). |
| K-STABILIZE | CapCut: "intelligent stabilization analyzes camera shake and applies sophisticated smoothing". | AI Tools → Stabilize: toggle → steadier footage. | FFT phase-correlation, translation-only; rotation/scale NOT corrected (panel says so). |
| K-ENHANCE | CapCut: "relight videos, enhance voices", AI enhance. | AI Tools → Enhance: Low-light / Retouch / Relight with gamma, histogram, skin-mask. | Engines are Vidora's own. |
| K-OPTFLOW | CapCut Speed panel: "Smooth slow-mo" (optical-flow interpolation). | AI Tools → Smooth Slow Motion: renders a 2× frame-rate copy. | 16×16 block matcher, not a neural flow model (panel says so). |
| K-HIGHLIGHTS | CapCut AutoCut "identifies the most engaging segments, creating short-form content". | AI Tools → Auto Highlights: 2 s segments scored by loudness + motion + speech → reel builder. | Scoring weights are Vidora's own. |
| K-SCRIPT | CapCut: "full video generation from text prompts"; AutoCut script mode (type a natural-language instruction). | AI Tools → Script to Video: script → scenes + visuals + text overlays + narration cues. | Assembly is Vidora's own composition. |
| K-UPSCALE | CapCut: "video upscaler uses AI to enhance resolution quality, transforming lower-resolution footage into sharper output suitable for 4K". | AI Tools → Upscale: renders a 2K/4K copy. | Canvas resample + unsharp mask — NOT AI upscaling; the panel says so honestly. |
| L-TEMPLATES-SLOTS | Walkthrough: right-click clip → Replace (Choose File — replaces the clip with a file from the device); videos show a "Clip to be replaced" overlay. | Template slot pickers: choose media for each slot; unfilled slots keep the placeholder clip. | Same job (swap in your own media), different UI location. |

### INTENTIONAL-DIFF — 9 rows
Deliberate by design; the feature is Vidora's own, honestly labelled.

| Row | Reason |
|---|---|
| N-GLSL | Vidora's own GLSL effect engine by design (152 effects); the looks are MATCH per E-FX. Cannot ship CapCut's proprietary shaders. |
| N-FONTS | Vidora's own open-license font catalogue by design; cannot ship CapCut's proprietary fonts. |
| N-MUSIC | Vidora's own procedural music library by design; cannot ship CapCut's licensed music. |
| N-BACKGROUNDS | Vidora's own background artwork by design. |
| L-EXPORT-QUEUE | Vidora extra (no CapCut queue UI was ever observed); honestly labelled — web jobs are memory-only, native jobs save to disk. |
| L-EXPORT-AUDIO | Vidora extra (CapCut export is video-only; no audio-only/GIF/frames/cover UI observed); honestly labelled with its limits. |
| L-CLOUD | CapCut HAS cloud project sync (Pro). Vidora has a `.vidora` bundle download instead — by the user's rule: cloud is her Google Drive, no rented server, no paid service. Not a bug; the bundle + Drive IS the design. |
| M-PERF | The full light editor theme is a Vidora extra (CapCut's editor is dark); the cache is standard practice and noted as such. |
| M-LENS | CapCut Web has NO lens correction (WEB-CHECK-2026-11-22 §9). Vidora's lens correction is an extra, honestly labelled, with no camera profile. |

### DIFF — 1 row
| Row | Difference | Fixable in this phase? |
|---|---|---|
| J-BEAT | Core works: detect beats (energy-onset) → "Cut at beats" splits the clip. Missing vs CapCut: no beat markers on the waveform, no sensitivity slider, no manual beat add (M key). | NO — markers need beat times stored per clip + rendering in TimelineShell (medium feature, schema change). Recorded as the fix plan; the cut-at-beats core works today. |

### Stays ASSUMED — 7 rows (specific reason each)
| Row | Why no evidence exists |
|---|---|
| N-ASSETS | Build tooling (asset pre-generation), not a user-facing feature — there is no CapCut behaviour to match. |
| K-MOVEMENT | No CapCut camera-move flow was observed in the screenshots/videos or documented in the sources checked this phase. |
| K-VOCAL | No CapCut vocal-isolation UI was observed in the screenshots/videos or documented in the sources checked this phase. |
| K-PROVIDERS | No CapCut provider UI exists to match (Vidora infra); the Local provider works and makes no cloud call. |
| M-ACCESS | No CapCut accessibility audit exists to compare against; standard practice followed, focus rings audit-verified. |
| M-CI | Vidora's own pipeline; no reference behaviour. Playwright self-audits are NOT run in CI (documented in ci.yml). |
| M-DOCKER | No reference behaviour; the Docker image was never built on this VM — Docker is not installed here. |

## Score after Phase 9
- MATCH 81/98 (was 66), ASSUMED 7/98 (was 32), INTENTIONAL-DIFF 9/98, DIFF 1/98.
- Resolved: 25 of 32 ASSUMED rows (15 MATCH + 9 INTENTIONAL-DIFF + 1 DIFF).

## Exact Pro sets — fixes applied this phase
Evidence: `audit/capcut-fix/v119/WEB-CHECK-2026-12-05.md` (named tiles;
Video 38 Pro of 197, Body 9 Pro of 153, Transitions 15 Pro of 150).

GLSL effects (`src/data/glsl-effects.json`, net pro count stays 19):
- pro=false → true (7, CapCut analogue is Pro): `star-burst` ← Gold Star
  Bloom (New Year, Pro); `disco-lights` ← Disco Ball Hang (Party, Pro);
  `ripple-pond` ← Ripples Clear (Distortion, Pro); `smear` ← Horizontal
  Smudge (Distortion, Pro); `clone-trail` ← Fragment Clone (Pro row, Pro);
  `twin-frame` ← Glowing Doubles (Favorites, Pro); `neon-silhouette` ←
  Flame Outline 2 (Pro row, Pro) — weakest of the seven, a kind-match.
  Flag only; body rows unchanged (their CapCut analogues are Video tiles,
  except the three body-only effects, which are NOT added to the Body Pro
  row — see below).
- pro=true → false (7, CapCut analogue is FREE): `sketch-pencil` ← B&W
  Sketch (Comics, FREE) — body rows `['Pro']` → `['Stroke']`;
  `film-grain` ← Noise 1/2 (Retro, FREE), Gravelly Grain (Texture, FREE);
  `crt-screen` ← Old DV/Betamax/VCR (Screen row, all FREE); `vhs-tape` ←
  same; `halftone-dots` ← Dot Silkscreen (Texture, FREE); `comic-ink` ←
  B&W Comic 2 (Comics, FREE); `oil-canvas` ← Painting (Texture, FREE) —
  body rows `['Pro']` → `[]` for all six.
- Kept pro=true (no CapCut evidence either way, recorded as ASSUMED):
  `edge-ink`, `emboss`, `tilt-shift`, `scanlines`; `chroma-shift` stays
  true — supported by CapCut "Offcolor Copies" (3D, Pro).
- After the fixes the Body "Pro" row holds 5 tiles (edge-ink, emboss,
  tilt-shift, scanlines, chroma-shift) — a coincidental count match with
  CapCut's 5-tile Pro row (Flame Outline 2, Paper Stroke, Fan Out,
  Fragment Clone, Infinite Echoes), NOT the same items; recorded honestly.
- Transitions: NO additional confident fixes. The other 13 CapCut Pro
  transitions have no confident Vidora equivalent. Vidora's Pixel Burst
  stays ← Radial Confetti on observed motion.
- Stickers: 14/49 bases pro=true; 8 in Vision Board, 6 in Pumpkin Spice.
  v120 check: Vision Board tiles 2–4 Pro, 1st and 5th free — row-based Pro
  is only a rough match, but tile names are unreadable (image-only tiles),
  so NO individual fix is possible; recorded honestly.
- Text presets: 78 presets, no `pro` field anywhere. v120 check: presets
  DO carry Pro per-tile, names unreadable — no fix possible; recorded.
- Templates: 8 pro=true; only product-launch is in the Promo row. v120
  check observed no Pro on the first 6 Outro/Promo tiles only — cannot
  prove product-launch wrong (Vidora templates are originals, no name
  match); left as-is, recorded.

## Carried items resolved this phase
- Promo durations (Phase 5): CapCut Promo first-6 durations (v120 check):
  10, 39, 28, 39, 34, 34 s — floor 10 s. Vidora's 4 below-floor templates
  are scaled proportionally to 10 s (items scaled by the same factor, and
  `duration: 10`): flash-sale ×1.25, event-invite ×1.25, launch-teaser
  ×1.25 (slot `product` 8 s → 10 s too), coupon-promo ×(10/6). Outro
  5–8 s matches CapCut's Outro 5–8 s band — no fix.
- "In" animations: see `docs/behavior/P9-ANIM.md` (mapping table; ~12
  confident mappings to existing Vidora kinds, no new kinds; ~58 unmapped
  names are DIFF — they need a per-letter animation engine Vidora lacks).
- Node 20 actions deprecation: actions/checkout@v4, setup-node@v4,
  upload-artifact@v4 are forced onto Node 24 (GitHub retired the Node 20
  action runtime 2026-09-23). Bumped to v5 (setup-node v5 release notes:
  "Upgraded action from node20 to node24"; checkout v5 and
  upload-artifact v5 likewise) in the EXE workflow (prepared file
  `~/workspace/vidora-workflow-v1024.yml` + local
  `.github/workflows/build-exe.yml`), `ci.yml`, and `pages.yml`
  (checkout/setup-node only; upload-pages-artifact@v3 and deploy-pages@v4
  are untouched — not in the warning, versions unverified). The workflow's
  Node.js application runtime stays Node 20 (`node-version: 20`) — the
  deprecation is about the action runtime, not the app runtime.
