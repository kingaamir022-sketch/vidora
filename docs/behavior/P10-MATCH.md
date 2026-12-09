# P10-MATCH — match CapCut by checking, not guessing (v1.0.25)

Date: 2026-12-08. User order: "sab ko capcut sy match karky bnao andazy
sy nhi" + "rakho same lakin apna orignal bnao" + "yah bi capcut ky same
ho lakin bas apny orignal bno". Rule applied: same slot / category
order / panel placement / flow / behaviour / visual result as CapCut as
far as evidence + original implementation allow; content, artwork,
fonts, music, backgrounds, effect code/art, stickers, templates,
voices and branding stay Vidora-original or openly licensed. Nothing
is copied from CapCut. Where exact matching is impossible without
copying, or the evidence does not exist, the remaining difference is
recorded honestly instead of guessed.

Evidence order: alison's CapCut Desktop screenshots/videos in
`docs/reference/capcut/` first, CapCut Web / official CapCut pages
second. Desktop wins conflicts.

## 1. J-BEAT (was DIFF)

What the evidence actually proves (corrects P9-AUDIT/PARITY wording):
- Desktop screenshots/videos never opened the Audio tab or beat flow;
  only the timeline Voiceover button is desktop-proven.
- Official CapCut (AI Music Generator page): "Auto mark beats" places
  beat points on the track for timing cuts/transitions.
- Desktop guides (NotJustOk, EditAtEase, Life2Film): select/right-click
  the music clip → "Add Beat Markers" / "Auto mark beats" / "Beats";
  markers appear along the waveform; clip edges snap to them.
- Marker colour is NOT proven for current desktop (yellow dots vs blue
  marks conflict across guides). Vidora uses yellow dots as one easily
  changed token; recorded as unproven.
- **No sensitivity slider is proven for desktop beat markers.** Desktop
  guides describe **Beats 1 / Beats 2** density options (Beats 2 =
  more markers). Light–Intense is mobile; official "sensitivity"
  belongs to Auto Cut. Vidora therefore ships Beats 1 / Beats 2 density
  instead of claiming a CapCut sensitivity slider.
- Manual add: CapCut Web officially has "Add beat"; a desktop guide
  says M adds beat markers, but M is also the ordinary marker shortcut
  and ownership is unproven. Vidora: "Add beat at playhead" button on
  the selected audio clip; M keeps its existing project-marker job.
- Exact desktop delete gesture unproven. Vidora: "Remove nearest beat"
  + "Clear beats" buttons in the same panel.

Build: `beatMarkers` (clip-local seconds) stored per clip in the
schema (additive default []), rendered as dots on the waveform in
TimelineShell, Beats 1/2 density in `detectBeats`, manual add/remove,
split/trim/speed keep markers consistent, Cut at beats uses the stored
markers. Verdict after build: MATCH (flow) with colour/delete-gesture
caveats recorded above.

## 2. Voiceover carried gap (J-VOICEOVER sub-gap)

Official CapCut desktop resource pages (Voice Recorder for Laptop /
Windows): Input device, **Volume 0–200**, Echo reduction, **Mute
project**, Enhance voice; Mute project silences other timeline clips
during the take only. Defaults/step/persistence unproven.
Build: Volume slider 0–200 (default 100 = neutral, gain baked into the
take via a GainNode, fallback to raw stream), Mute project toggle
(default off; transient store flag zeroes preview gain + TTS during
recording, restored on stop/error; project data untouched).
Enhance voice: no web equivalent — stays unbuilt, recorded.

## 3. Text "In" animations (carried gap)

Corrected counts: v120 Web check lists **73 names including None**
(lower bound, "include"); P9-ANIM's "12 mappings / ~58 unmapped" is
wrong — its own tables claim 23 mappings, 2 wipes, 48 DIFF incl. None
(50 unmapped excl. None). An earlier check saw 7 more names (80+
distinct): the catalog drifts. No desktop text-animation evidence
exists (v09 categories are the clip inspector's, not text). No
animation was applied/previewed in Check 5, so exact motion per name
is unobservable without a live CapCut check applying each preset —
name-based mapping is family-level only and is labelled as such.
P9 mapping defects fixed in code: slide direction was inverted vs its
own explanation; Wipe Left cannot be a slide; scale-x was uniform;
flip-y was rotation, not a hinge.

Build (original kinds in the same slots, Vidora labels):
- AnimationState gains scaleX/scaleY, revealX/revealY, blur. True
  wipes (wipe-left/right/up), true Wide-Expand-style scale-x, hinge
  flip-x/flip-y via cos scale, blur kind really blurs.
- Per-letter engine (`src/lib/textAnim.ts` + renderTextFrame): stagger
  per grapheme, kinds letters-rise/drop/fade/pop/wave/type/gather/
  flip/spin/zoom/slide/glitter/karaoke. Preview and export share the
  renderer. RTL/combining text falls back to whole-line rendering.
- Remaining honest diff: particle/shard/handwriting names (Diagonal
  Glitter family etc.) are evoked by letters-glitter, not matched
  1:1; exact CapCut motion per name stays unproven until a live check.

## 4. Per-tile Pro (stickers / text presets)

Impossible in principle, not just unreadable: Vidora's 49×8 sticker
tiles and 78 text presets are originals with no name/artwork
correspondence to any CapCut tile, so there is nothing to attribute.
Proven only: CapCut mixes Pro/free within rows (disproves a pure
row rule); purple diamond = Pro. No flag is changed without proof;
code comments reframed to "Vidora-original Pro marking in CapCut's
slot", never CapCut attribution. Diamond stays cosmetic (no gating),
matching the look with original content.

## 5. Seven ASSUMED rows — resolved by evidence

- **K-MOVEMENT → MATCH (flow) after fix.** Counterpart proven: local
  Web evidence Smart tools → "AI movement (dynamic camera movements)";
  official CapCut AI-movement page: right panel → enable AI movement →
  **dynamic / soft / zoom / shake** → adjust **scale, rotation,
  distance**. Vidora's Zoom/Pan/Tilt/Dolly set + fixed strength did
  not match. Build: Dynamic/Soft/Zoom/Shake + Scale/Rotation/Distance
  sliders writing ordinary keyframes (engine honestly labelled; legacy
  move ids still render for old projects).
- **K-VOCAL → MATCH (flow) with engine caveat.** Counterpart proven on
  official CapCut pages: audio clip right panel **Basic** (video clip:
  Audio tab) → **Vocal isolation** → **Keep vocal / Remove vocal**
  (a newer multi-stem "Separate audio" variant also exists:
  Vocals/Instruments/Drums/Guitar/Bass/Strings/Others — Vidora does
  not have those stems; recorded). Build: Audio→Basic entry row +
  Keep vocal / Remove vocal wording; centre-channel engine honestly
  labelled (not ML). Multi-stem remains a recorded diff.
- **N-ASSETS → INTENTIONAL-DIFF.** Build tooling; CapCut's Library
  (Generated assets/Elements, sync) is a different, already-covered
  surface. No counterpart to a build script exists.
- **K-PROVIDERS → INTENTIONAL-DIFF.** CapCut's counterpart is a hosted
  model picker, not bring-your-own API keys; no official flow to
  configure OpenAI/Stability/Replicate keys exists. Adapter registry
  is internal architecture.
- **M-ACCESS → INTENTIONAL-DIFF (non-parity).** No CapCut accessibility
  statement/WCAG target/audit found in official help; focus rings/ARIA
  are standard practice, not a matched flow.
- **M-CI → INTENTIONAL-DIFF.** Internal pipeline; no user-facing
  CapCut counterpart.
- **M-DOCKER → INTENTIONAL-DIFF.** Internal deployment option; CapCut
  desktop ships Windows/macOS, no Docker counterpart. Image still
  never built on this VM (docker absent) — unverified, recorded.

## 6. Nine INTENTIONAL-DIFF rows — same slot/flow, original content

- **N-GLSL:** nav row order already matches desktop. Shader results
  improved toward documented counterparts with original code: Smear
  (multi-tap directional), Chroma Shift (offset ghost copies),
  Sketch Pencil / Comic Ink (Sobel both axes), CRT Screen (barrel
  curvature + aperture grille), VHS Tape (tracking band + dropouts),
  Halftone Dots (colour dots), Star Burst (bloom + gold sparkles),
  Disco Lights (hanging faceted ball + moving spots), Neon
  Silhouette (flame-coloured flickering outline). Recorded remaining
  diffs: body-row padding with colour grades, mask gating clipping
  outside-silhouette art (clones/outlines/glow), gradient thumbnails,
  download-↓ PNG behaviour, row contents/order vs CapCut slots —
  data/segment-origin changes deferred to avoid breaking verified
  row snapshots this round; listed honestly in PARITY.md.
- **N-FONTS:** font picker grouped by category (Sans/Serif/Display/
  Mono/Handwriting) in the same slot; list/order of CapCut's own
  fonts unprovable (never observed). Content stays open-license.
- **N-MUSIC:** search placeholder matched to observed "Search music";
  section/category order and 8 s loop length recorded as remaining
  diffs (desktop Audio tab never observed). Content stays original.
- **N-BACKGROUNDS:** all 30 backgrounds now reachable (was slice(0,8)
  = 22 unreachable), grouped by category in Media, and the inspector
  Background → Image mode gains the catalog picker beside the URL
  field. Artwork stays Vidora-original.
- **L-EXPORT-QUEUE / L-EXPORT-AUDIO:** primary Download flow already
  first (settings → Export); extras/queue stay below it. Desktop
  Export never observed; no queue proven or disproven. No change.
- **L-CLOUD:** Spaces slot already mirrors CapCut's; bundle-to-Drive
  by the user's no-server rule. Media-excluded bundle recorded.
- **M-PERF:** default stays dark (CapCut editor is dark); light theme
  stays a Vidora extra in Settings → Theme slot.
- **M-LENS:** CapCut Web has no lens correction; Vidora's stays
  off-by-default in the analogous Cleanup slot, honestly labelled.

## File list for this round

Docs: docs/behavior/P10-MATCH.md (this card), docs/PARITY.md,
docs/MASTER-PROMPT.md, CHANGELOG.md.
Schema/lib: src/schema/project.ts (beatMarkers + new animation kinds),
src/lib/audio.ts (density + voiceover gain), src/lib/timeline.ts
(beat partition on split/trim/speed), src/lib/keyframes.ts
(scaleX/Y, reveal, blur, slide direction, wipes), src/lib/textAnim.ts
(new per-letter engine), src/lib/compositor.ts (anim axes/reveal/blur
+ clip rect), src/lib/renderFrame.ts (per-letter text + wipe clip),
src/lib/aiTools.ts (Dynamic/Soft/Zoom/Shake + scale/rotation/distance),
src/lib/stickers.ts (honest Pro comments), src/lib/updater.ts (1.0.25),
src/data/glsl-effects.json (shader bodies).
Store/UI: src/store/projectStore.ts (transient voiceover mute flag),
src/components/AudioPanel.tsx (Beats 1/2, markers, manual add/remove,
voiceover Volume + Mute project), src/components/TimelineShell.tsx
(beat dots), src/components/PreviewArea.tsx (mute-project gain/TTS),
src/components/PropertiesPanel.tsx (animation categories, font groups,
background catalog, vocal entry), src/components/AIToolsPanel.tsx
(movement sliders, Keep/Remove vocal), src/components/MediaBrowser.tsx
(all 30 backgrounds), src/components/KeyframesPanel.tsx (all kinds),
src/components/HelpCenter.tsx (What's new 1.0.25).
Version/tests: package.json, audit/run-audit-phase9.mjs pin,
src/test/v111-electron.test.ts, src/test/v113-updater.test.ts,
src/test/phase5.test.ts (kind count), new src/test/v125-*.test.ts,
audit/capcut-fix/v125/verify.mjs.
Not touched: .github/workflows/* (v124 test keeps the 1.0.24 artifact
name expectation until the parent pipeline bumps the workflow).
