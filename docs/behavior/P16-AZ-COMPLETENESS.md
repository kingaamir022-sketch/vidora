# P16 A-Z completeness (v1.0.34)

User order 2026-12-11: "phir sy check karo orignal capcut ko ur is
ko A sy Z tak har ek jo reh gai hy usy bnao kuch bi nhi rehna
chahiya har ek chiz ho capcut ki is mein" — re-check original
CapCut and Vexora A to Z; build everything that remains; nothing of
CapCut's must be left out.

Audit list with evidence per item: `audit/capcut-fix/v134/AUDIT.md`.
Evidence order: user's desktop screenshots/videos
(`docs/reference/capcut/`) first; CapCut Web public pages/help only
where desktop evidence is missing. Unobserved behaviour is recorded
ASSUMED, never guessed silently. Only the Vexora name/logo are
original; everything else matches CapCut Desktop slots/flow with
our own original code/content — never copied assets.

## Built in v1.0.34

- **Compound tabs (B-GROUP)** — data-model change: `makeCompound`
  now preserves inner clips as `clip.compoundTracks` (normalised to
  the compound start) instead of flattening/discarding them.
  Double-click or Arrange ▸ Open compound opens the compound as its
  own timeline tab (breadcrumb bar, nested compounds stack); edits
  write back on close and the compound duration recomputes. Break
  apart (Alt+Shift+G / menu) restores inner clips at the compound
  offset. Preview renders inner timeline recursively (depth guard
  4); export mix and preview audio flatten inner sounding clips
  (`flattenSoundingClips`); Pro-content detection recurses inside.
  Autosave reconstructs the full project — the inner timeline is
  never saved as the whole project. Undo history is per-tab by
  design. Old compounds made before v1.0.34 have no preserved inner
  tracks and cannot be opened/broken apart (UI disables, honestly).
- **Multi-stem separation (K-VOCAL)** — Vocals / Instruments /
  Drums / Bass / All stems next to Keep vocal / Remove vocal
  (`src/lib/stems.ts`). On-device centre-channel + frequency-band +
  transient-energy approximation, labelled in UI as not ML with
  bleed. CapCut's engine is hosted ML; zero-budget/no-server rule
  makes hosted ML impossible, so this is the closest real version.
  Mono input works for stem modes; Keep/Remove still needs stereo.
- **73 text animations (N-TEXTANIM)** — 27 new kinds (19 whole-clip
  + 8 per-letter) take the named-kind count 46 → 73, distributed
  across CapCut categories Trending/Basic/Light/Glitch/Mask/3D/
  Vibration. Every kind animates distinctly (test-pinned pairwise
  motion signatures). Exact CapCut per-name motion was never
  observed (names/categories only) — motion is Vexora-original and
  ASSUMED. Template generator consequently grows 4,218 → 4,407
  (621 catalog items × 7 + 60 built-ins); counts updated, not faked.
- **Per-tile Pro rule (ASSUMED)** — stickers: row-based rule already
  consistent (Vision Board / Pumpkin Spice rows = Pro). Text
  presets: decorative categories (3D / Seasonal / Textures /
  Handwritten) are Pro, everyday categories free; badge shown in
  TextPanel, `textPresetId` stored on the clip, export gating via
  `proContentUsed` (including compound-inner clips). CapCut tiles
  are image-only with no correspondence to our originals, so exact
  per-tile attribution is unprovable — the rule is consistent and
  recorded ASSUMED.
- **Shortcuts (B-SHORTCUTS)** — J/K/L shuttle (repeat taps ±1→±2→±4,
  K stops, shuttle indicator in preview), A select mode, B split
  mode (click cuts at click point; toolbar A/B buttons), `[`/`]`
  select prev/next, V activate/deactivate clip (disabled clips are
  dimmed, skipped in preview/export/audio), Alt+K keyframe panel,
  Alt+G / Alt+Shift+G compound, Ctrl+R speed panel, Shift+B curve
  speed, Alt+M marker with new colour, Shift+Enter play from In,
  Ctrl+, / Ctrl+. volume, Ctrl+Shift+C/V copy/paste attributes,
  Ctrl+E export. V no longer means Move (CapCut: V = activate/
  deactivate; A covers select/move). Bindings cross-checked against
  public CapCut shortcut references (installed 9.9.0 Shortcuts panel
  transcription + desktop guides).
- **GLSL leftovers (N-GLSL)** — 12 pure Colour-grade effects removed
  from Body rows (they padded Body Trending; each stays reachable
  via Video Trending; `warm-glow` kept as a glow). Body-effect mask
  gating now dilates the person mask (~12–14 px neighbour max) so
  glow/stroke art outside the silhouette is not clipped, while far
  background stays gated. Gradient thumbnails were already fixed in
  v1.0.26 (shader over procedural photo scene). Body nav order
  Trending / Pro / Clone / Glowing lines / Stroke already matches
  desktop evidence.
- **Dead controls wired** — Open compound / Break apart (were
  "not built yet"), track-menu Duck under voice (ducking shipped in
  v1.0.33; menu now toggles it with ✓ state), Align right/top/
  middle/bottom, Color match (grey-world white balance) and Color
  correction (auto levels + saturation) in ColorPanel + pixel
  engine, Stabilize checkbox applies analysed `aiStabilize` motion,
  speed-curve presets now render (integral pacing; total source
  consumption stays duration × speed; preview + export audio rate
  automation; Custom plays Hero shape, ASSUMED — no point-editor
  evidence), Remove flicker renders (mean-luminance deflicker in
  compositor). Stale "not rendered" notes removed.
- **Audio buffer size (M-SETTINGS)** — Settings → Performance select
  256/512/1024/2048/4096 frames, persisted, with a real consumer:
  `AudioEngine` creates its AudioContext with
  `latencyHintForBufferSize` (≤512 interactive, 1024 balanced,
  ≥2048 playback) and PreviewArea recreates the engine when the
  setting changes. No dead toggle.
- **HelpCenter** — stale "There are no accounts" replaced: local
  accounts on this PC, owner Muhammad Aamir lifetime Ultra/owner
  tools, social sign-in/QR need a server, Drive registry shares
  only hashed email/plan/expiry. Shortcut topic fixed Shift+F →
  Shift+Z plus new bindings. What's new in v1.0.34.

## Still open — honest reasons

1. **CF-143** two "✦23" timeline-toolbar icons: re-searched public
   sources 2026-12-11; still unidentified. Record-only; functions
   not invented. Needs a live CapCut hover/tooltip check by the user.
2. **Proprietary CapCut content** (effects art, fonts, music,
   stickers, templates) — originals in the same slots by design.
3. **Server accounts/cloud** — zero budget; local accounts + Drive
   registry. Social OAuth / cross-device QR / Free Schedule need a
   server.
4. **Exact CapCut text-animation motion + per-tile Pro** — names/
   slots matched; motion and attribution ASSUMED (see above).
5. **ML stem separation** — approximation shipped and labelled;
   hosted ML blocked by no-server rule.
6. **Unobserved desktop surfaces** — Export dialog, Audio tab
   contents, font list/order, login screens: Web + observed slots,
   ASSUMED where unobserved.
7. **ffi-napi native rebuild** — proof only on the user's PC.
8. Music section order / 8 s loops and internal no-counterpart rows
   unchanged from P10.

## Tests

`src/test/v134-az.test.ts` (26 tests): 73 kinds + category coverage
+ distinct motion, stem separation on synthetic signals, speed
curve math, compound make/open/edit/close/break/flatten, shortcuts
+ store actions, Pro rule + detection, GLSL rows + mask dilation,
colour match/correction/deflicker, buffer mapping, version/template
count/help copy, dead-control labels gone.
