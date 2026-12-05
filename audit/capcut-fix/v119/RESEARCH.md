# Phase 4 RESEARCH — Effects + Transitions expansion (v1.0.19 target)

Research only — no app code changed, no version bump, no packaging.
Date: 2026-12-05. Researcher: Phase 4 research coordinator.
Target (Master Build Prompt, Phase 4): **150+ effects, 80+ transitions,
all working in preview AND export.**

## 1. Verdict up front

| Area | Vidora today (v1.0.18) | CapCut (evidence) | Phase 4 target | Verdict |
|---|---|---|---|---|
| Effects | 76 (14 classic CSS/pixel + 62 GLSL) | Video rows: 13; Body rows: 5–6; named looks incl. Planets Orbit, Thorn Frame, Glass Collapse/Fracture, Light Fall, Smoky Glitch, Cobweb zoom | **152 effects** (+76 GLSL, all data-only shader bodies) | DIFF (GAP-01) — kinds missing |
| Body effects | 27 GLSL entries carry a body row, but ALL are whole-frame shaders — no person tracking exists | Person-centred: Clone duplicates the person, Glowing lines outline the figure, Face Glitch glitches the face, Lightning Eyes, Groovy, Mosaic | **12 honest approximations** (edge/region shaders, labelled as approximations) + true tracking deferred to Phase 7 | DIFF (GAP-01) — kind missing; approximated honestly |
| Transitions | 32 types, 30 patterns, 6 Vidora categories | 13 categories (official): Trending, Basic, Camera, Overlay, Light Effect, Split, Distortion, Glitch, Blur, Social Media, Slide, MG, Mask; named Overlay + Light lists | **95 types** (+63: P1 49 core + P2 14 stretch; 29 new patterns) | DIFF (GAP-05) — kinds missing |
| Apply models | Effects: segment model (GAP-02 MATCH). Transitions: drag between 2 consecutive clips + toast (GAP-05 apply MATCH) | Same (drag to segment; drag between clips; toast) | Unchanged | MATCH — no apply-model work in Phase 4 |

GAP-01 and GAP-05 stay DIFF until implementation lands. GAP-04
(stickers) is Phase 5 scope, untouched here. No MASTER-PROMPT.md gap
verdict was changed by this research.

## 2. Sources (≥3 independent sources per area)

### Effects
1. **User's own CapCut videos, v15 frames** (`docs/reference/capcut/
   videos-2026-12-03/v15/`, f012–f019, re-viewed 2026-12-05): Video
   effects rows Trending / New Year / Classic / Magic cutout / NEW /
   Hits / Intro & Outro / Wild Pics / Party / Motion / 3D / Light /
   Edits; Body rows Trending / Pro / Clone / Glowing lines / Stroke.
   Named tiles read directly: Planets Orbit, Thorn Frame, New Year Wrap,
   Sparkle Frame, Glass Collapse, Glass Fracture, Light Fall, Cross
   Pulse, Smoky Glitch, Cobweb zoom, Vignette flash, Halo Blur, Diamond
   zoom, White Flash, Snowfall Blast (partial), Grid Manga (partial);
   Body: Groovy…, Mosaic…, Glowing lines, Lightning Eyes, Clone
   variants (Glowing Double, Mosaic Clone, Frozen Clone, Fragment
   Clone), Pro row tiles (names unreadable at 640w).
2. **CapCut Web check 2026-11-25 §2** (live capcut.com/editor): Video
   effects + Body effects sub-tabs; Body rows Favorites / Trending /
   Pro / Hits / Clone / Glowing lines / Stroke / Hallucination /
   Superpowers / Role (only "Unfair") / Mood; Body tiles show the effect
   on the person's body/face only; click does NOT apply, drag does.
3. **capcut.com AI-effects guide** (`capcut.com/resource/ai-effect`,
   read 2026-12-05): "Video effects library, including different types
   of effects, such as classic, party, motion, light, and so on";
   "Body effects library … including stroke, portrait, mood, and funny
   faces"; Body effects "use smart motion tracking to add glowing
   outlines, particle bursts, and velocity lines".
4. **capcutguide.com effects guide** (`capcutguide.com/capcut-effects/`,
   read 2026-12-05): Desktop drag onto clip or effect track; "Body
   effects are built around a detected person or body area"; "If the
   preset can't separate the person you want … try a cleaner shot";
   catalogue is cloud-delivered and items can be retired.
5. **sheetly.org CapCut cheat sheet**: Overlay effects = light leaks,
   bokeh, dust, rain, snow; Body effects = beauty/portrait; Video
   effects = glitch, VHS, chromatic, film grain.

### Transitions
1. **User's own CapCut videos, v15 frames** (f020–f022, re-viewed
   2026-12-05): rail Favorites / Transitions / Trending / Classic /
   NEW / Hits / B.Duck / Overlay / Light; tab opens with a "Loading..."
   spinner; Trending tiles Rainbow Gift, Crooked Slide, Mosaic Swap,
   Rotate Blocks, Cave Scroll, Liquid Mutation; download ↓ bottom-right
   on tiles.
2. **CapCut Web check 2026-11-25 §4** (live capcut.com/editor): 14
   rows Trending, Classic, Hits, B.Duck, Overlay, Light, Movement, 3D,
   Blur, Basic, Mask, Slide, Glitch, Distortion. Overlay named:
   Christmas Wipe, Negative Blend, Smooth Spin, Snow Veil Wipe,
   Dissolve, Oil Ripple, Center Expand, Diagonal Flash, Dissolve II,
   Color Ghosting. Light named: Firework Spiral, Prism Flash, Stroke
   Wipe, Molten Rift, Glare, Emoji Burst, Neon Ring Grow, Neon Slash
   Wipe, Glowburst, Blue Flare Wipe. Toast: "Transitions can only be
   added between 2 consecutive clips".
3. **capcut.com transitions page** (`capcut.com/tools/free-video-
   transitions`, read 2026-12-05): 13 categories — Trending, Basic,
   Camera, Overlay, Light Effect, Split, Distortion, Glitch, Blur,
   Social Media, Slide, MG, Mask. Confirmed again on
   `capcut.com/resource/add-video-transition-online` (same 13).
4. **cepctapk.com transitions guide**: categories Basic / Slide / Zoom /
   Blur / Glitch / Spin-Rotate / Light Effects / Distortion / 3D /
   Shake / Split-Slice / Mask-Shape / Speed / Liquid-Water; "Fade,
   blur, basic, glitch, slide … listed in the categories".
5. **sheetly.org CapCut cheat sheet**: Basic (Dissolve, Fade, Cross
   Fade, Wipe), Zoom, Slide, 3D (Cube, Flip, Rotate, Fold), Blur,
   Glitch (RGB Split, Digital Glitch, Shake), Light (Flash, Light Leak,
   Rays), Mask (Circle, Heart, Star).
6. **createthat.ai / aifordigitalmarketing.com**: film burns + light
   leaks, zoom, slide, overlays, glitch, distortion, whip pan, light
   leak, pixelate, dissolve — same families, no new categories.

### Vidora today (read from `src/data/`, 2026-12-05)
- `effects.json`: 14 classic, all `rows.video: [Classic]`, `pro: false`.
  Engines: 17 CSS formulas + 4 pixel pipelines (`pixelate`,
  `vignette`, `rgb-split`, `glitch`).
- `glsl-effects.json`: 62 entries; categories Colour 12, Light 10,
  Distort 12, Stylize 12, Retro 8, Motion 8. `pro: true` on 12 (all
  Stylize, all with a `Pro` body row). `proRows: ['Pro']`. **10 entries
  have empty video AND body rows** (pixel-mosaic, wave-bend,
  ripple-pond, barrel-bend, pinch, stretch-warp, wobble, eight-mm,
  cross-process, lomo-pop) — the Phase 3 "Phase 5 content gap".
- `transitions.json`: 32 entries; Vidora categories Fade 5, Slide 6,
  Wipe 5, Shape 6, Pixel 3, Camera 7; 30 patterns (fade used twice);
  `pro: false` on all 32. Rows: Trending/Classic/NEW/Hits/B.Duck/
  Overlay/Light.
- `catalog.ts`: loader validates `engine` against
  `CSS_EFFECT_ENGINES`, `pattern` against `TRANSITION_PATTERNS` (30),
  `category` (GLSL) against 6 categories, rows against the nav lists.
  `drawTransition` (`src/lib/transitions.ts`) has one `case` per
  pattern; `transitionTypeSchema` (`src/schema/project.ts`) enumerates
  the 32 ids. Panels filter by nav `rows` (no category chips on either
  panel — the `category` field is search/display text only).
- Compositor order (`src/lib/compositor.ts`): CSS → pixel → GLSL;
  `renderFrame.ts` gates effects to the segment span and calls
  `drawTransition` for export with the same pattern/progress/direction.

## 3. Gap analysis

### 3.1 Effects — missing kinds
| CapCut kind (evidence) | Vidora today | Phase 4 answer |
|---|---|---|
| Frame effects: Thorn Frame, Sparkle Frame (v15) | None | Thorn Border, Sparkle Border (GLSL edge-mask shaders) |
| Orbit: Planets Orbit (v15) | None | Orbit Rings (GLSL particles) |
| Glass: Glass Collapse / Fracture (v15) | None | Glass Shatter, Glass Refract (GLSL refraction) |
| Light falls / flash zooms: Light Fall, Halo Blur, Diamond zoom, White Flash, Vignette flash (v15) | Partial (glow-halo, light-leak, lens-flare exist) | Light Cascade, Diamond Flash, White Burst, Flash Zoom, Flash Frame |
| Smoke / pulse / web: Smoky Glitch, Cross Pulse, Cobweb zoom (v15) | Partial (glitch, pulse-zoom exist) | Smoke Glitch, Pulse Cross, Web Zoom |
| Particle overlays: rain, snow, dust, bokeh, light leaks (sheetly; capcut.com) | None | Snowfall, Confetti Burst, Firework Burst, Rain Veil, Dust Motes, Bokeh Drift, Ember Drift |
| 3D row (v15 nav) | Only tilt-shift sits in the 3D row | Perspective Tilt, Depth Tilt, Card Flip |
| Distortion family | 12 Distort shaders, but no warp/stretch/bulge/twirl/melt/shatter/slice/pixel-sort | 7 new Distort shaders |
| Colour family | 12 Colour shaders | 8 new grades (Teal Orange, Golden Hour, Frost Blue, Rose Tint, Infrared, Night Vision, X-Ray, Pop Art) |
| Stylize family | 12 Stylize shaders | 11 new (incl. Watercolor, Charcoal, Mosaic Tile, Stained Glass, Neon Sign, ASCII Art, Grid Manga) |
| Retro / Motion / Light families | 8 / 8 / 10 | +6 Retro, +12 Motion, +14 Light (incl. particle overlays) |
| Body effects: Clone, Glowing lines, Stroke, Neon Figure, Sketch Border, Face Glitch, Lightning Eyes, Groovy, Mosaic, Hallucination, Superpowers, Mood (v15 + Web §2 + capcut.com) | 27 entries carry a body row but ALL are whole-frame shaders; zero person tracking | 12 honest approximations (P4-FX-NEW.md) + true tracking deferred to Phase 7 (needs a segmentation model; cannot be faked) |
| Magic cutout row (v15 nav) | 12 Stylize shaders assigned to the row; none isolates a subject | Cutout Glow, Cutout Outline — labelled approximations; true cutout = Phase 7 |
| Row-less GLSL (10) | No nav row reaches them (Search / 'For you' only) | Rows assigned in the same data edit (see §5) |

### 3.2 Transitions — missing kinds
| CapCut category / kind (evidence) | Vidora today | Phase 4 answer |
|---|---|---|
| Basic (official list; cepctapk; sheetly) | Fade/Dissolve/Dip/Flash cover the basics, but no named Basic variants | Crossfade II, Soft Dissolve, Fade Through Black/White (reuse fade/dip) |
| Camera: whip pan, page turn, fold, zoom (official; cepctapk; aifordigitalmarketing) | zoom, spin, blur, zoom-rotate, ripple, wave, glitch-cut | Whip Pan, Page Turn, Fold, Zoom In/Out, Camera Roll |
| Overlay named list (Web §4, 10 items) | 5 wipe-family entries in the Overlay row; NO blend-mode overlays | Negative Blend, Color Ghosting (new `blend` pattern), Oil Ripple (new `oil-ripple`), Center Expand, Diagonal Flash, Smooth Spin, Snow Veil Wipe, Christmas Wipe, Dissolve II |
| Light named list (Web §4, 10 items) | 3 entries in the Light row — and they are pixel/shape patterns, not light looks | Firework Spiral, Prism Flash, Stroke Wipe, Glowburst, Glare, Blue Flare Wipe, Neon Ring Grow, Neon Slash Wipe, Light Leak, Molten Rift (6 new patterns) |
| Split (official list) | One `split` pattern | Slice, Split Screen, Split Blur |
| Distortion (official; cepctapk) | wave/ripple/glitch-cut only | Warp, Stretch (+ Ripple/Liquid/Mosaic row entries) |
| Glitch (official; sheetly) | glitch-cut only | RGB Split, TV Static, Shake, Digital Glitch |
| Blur (official; sheetly) | blur + slide-blur | Radial Blur, Motion Blur, Blur In |
| Social Media (official list) | None | Emoji Burst (+ Sticker/Heart/Star Pop, P2) |
| Slide (official list) | slide, push, slide-blur | Slide Rotate, Slide Zoom, Push Blur (directions do NOT count — the Direction control already covers them) |
| MG (official list) | None | MG Wipe (+ MG Slide/Pop, P2) |
| Mask (official; sheetly) | Shape category covers circle/diamond/clock/iris/heart/star | Triangle, Hexagon, Cross (P2) |
| Movement / 3D rows (Web §4) | cube, flip cover 3D partially; no Movement row | Whip Pan (Movement), Page Turn + Fold (3D) |
| Trending named tiles (v15 f021–f022) | None of the six | Rainbow Gift, Crooked Slide, Mosaic Swap, Rotate Blocks, Cave Scroll, Liquid Mutation (P2, reuse-only, looks ASSUMED) |
| B.Duck row | 6 shape patterns assigned to the row | No B.Duck content added — B.Duck is a licensed character brand; Vidora must not copy it. The row keeps original shapes. (INTENTIONAL-DIFF, recorded.) |

### 3.3 What is NOT missing
- Effects apply model (segment) — MATCH, unchanged.
- Transitions apply model (drag between 2 clips + toast) — MATCH, unchanged.
- Filters Tools (7) — not Phase 4 scope.
- Classic CSS effects — the 14 cover basic grades; no new classic entries planned (new looks go GLSL).

## 4. Target lists (full)

### 4.1 Effects — 76 new GLSL entries → 152 total
Full per-item table (name, category, rows, CapCut kind, engine) is in
`docs/behavior/P4-FX-NEW.md`. Counts by base category (the 12 Body
entries carry a base category each): Colour +9, Light +18, Distort
+15, Stylize +14, Retro +6, Motion +14 = 76. (By kind: frame 2, orbit
1, glass 2, light-fall/flash 4, smoke/pulse/web 3, particles 7, 3D 3,
distortion 7, colour 8, stylize 9, retro 6, motion 7, light 5, body 12
= 76.) Every new entry: `pro: false`, `p1`/`p2` where the shader needs
a parameter (Strength / Amount / Radius / Speed), description carries
the approximation note for the 12 Body entries and the 2 cutout
entries.
Plus the 10 row-less GLSL entries get rows (data-only fix):
pixel-mosaic / wave-bend / ripple-pond → Wild Pics; barrel-bend /
pinch / stretch-warp / wobble → NEW; eight-mm / cross-process /
lomo-pop → NEW (+ Intro & Outro for eight-mm).

### 4.2 Transitions — 63 new entries → 95 total (P1 49 + P2 14)
Full per-item table is in `docs/behavior/P4-TRANS-NEW.md`. P1 alone
reaches the target (32 + 49 = 81 ≥ 80). 29 new patterns:
whip-pan, page-turn, fold, zoom-out, blend, oil-ripple, firework,
prism-flash, stroke-wipe, glowburst, neon-ring, light-leak, slice,
split-screen, warp, stretch, rgb-split, tv-static, shake, radial-blur,
motion-blur, emoji-burst, slide-rotate, slide-zoom, push-blur, mg-wipe,
triangle, hexagon, cross-wipe.
`category` values on new entries use CapCut's category names (Basic,
Camera, Overlay, Light, Split, Distortion, Glitch, Blur, Social Media,
Slide, MG, Mask) so search matches them. Existing 32 keep their Vidora
categories (Fade/Slide/Wipe/Shape/Pixel/Camera) — remapping them is
optional polish, not required for the target; if the implementation
remaps, it must update `TRANSITION_CATEGORIES` and the search tests in
the same change.

## 5. File-change plan (for the Phase 4 implementation coordinator)

### Step 0 — Scaffolding + tests first
- New test files: `src/test/v119-effects.test.ts` (loader accepts all
  76 new GLSL entries; rows resolve against the nav lists; every shader
  body compiles in the headless GL context; thumbnails render),
  `src/test/v119-transitions.test.ts` (loader accepts all 63 new
  entries; every pattern is in TRANSITION_PATTERNS; schema accepts every
  new id; every pattern draws without throwing on a 2-frame canvas).
- Snapshot: record the current catalog counts (76 / 32) before the edit.

### Step 1 — Effects (data only)
- `src/data/glsl-effects.json`: +76 entries (bodies written by the
  implementation coordinator — each body must be original shader code,
  never copied from anywhere), + rows for the 10 row-less entries.
- No code change needed for GLSL effects (the loader + renderer already
  take `body` as data). `src/lib/glslEffects.ts` / `src/lib/glsl.ts` /
  `src/components/EffectsPanel.tsx` unchanged.
- `src/data/effects.json`: unchanged.

### Step 2 — Transitions (data + engine)
- `src/data/transitions.json`: +63 entries (P1 49 first, then P2 14).
- `src/lib/transitions.ts`: +29 `case` branches in `drawTransition`
  (each 10–40 lines of canvas-2D code; deterministic per progress;
  must handle `from === null` like the existing cases).
- `src/lib/catalog.ts`: `TRANSITION_PATTERNS` 30 → 59 entries.
- `src/schema/project.ts`: `transitionTypeSchema` enum 32 → 95 ids.
- `src/components/TransitionsPanel.tsx`: unchanged (nav rows + drag
  apply already exist). Thumbnails: the existing mid-transition-still
  generator covers new patterns automatically — verify per pattern.

### Step 3 — Docs + version
- `docs/BUGS.md`: new CF numbers for anything the verify finds.
- `docs/PARITY.md`: Phase 4 section; score update only if rows move
  (GAP-01/GAP-05 move to MATCH only when every P1 item is verified in
  preview AND export — a partial P1 keeps them DIFF).
- `docs/CAPCUT-FIX-2026-11-25.md`: v1.0.19 section.
- `docs/behavior/E-FX.md` / `E-TRANS.md`: counts updated (76→152,
  32→95); E-TRANS apply-model paragraph corrected (see §7).
- Version 1.0.19: package.json + package-lock.json + CHANGELOG +
  HelpCenter + `src/lib/updater.ts` APP_VERSION +
  `audit/run-audit-phase9.mjs`.
- `docs/MASTER-PROMPT.md`: GAP-01/GAP-05 verdicts change ONLY when the
  implementation verifies — not in this research.

### Step 4 — Verify (per-phase loop)
- tsc clean, build pass, unit tests (new files above + full suite).
- Playwright `audit/capcut-fix/v119/verify.mjs` at 5 sizes, 0 page
  errors: every new effect tile renders + applies as a segment (drag
  AND "+") + Basic panel shows Intensity/p1/p2 + preview changes inside
  the span only + export MP4 frames prove the span gating for at least
  one GLSL effect per category; every new transition tile renders +
  drags between two clips + refuses a single clip (toast) + plays across
  the cut + export MP4 frames prove the blend for at least one pattern
  per new-pattern family.
- Re-run v117 + v118 verifies (no regressions).
- Package as v1.0.19 (delta manifest, zip → Drive, workflow file
  v1019). Do NOT push / touch workflow / message the user.

## 6. Pro / download

- **Effects video rows + Transitions rows: Pro stays ASSUMED.**
  Evidence reviewed 2026-12-05: v15 frames f012–f022 at 640w show
  what may be small purple diamonds on some NEW-row effect tiles
  (f015) and Trending transition tiles (f021–f022), but at 640w a
  diamond cannot be attributed to a NAMED tile — the tile names are
  only just readable and the diamonds are 2–3 px. The Web check
  (2026-11-25 §5) confirms tiles generally carry a Pro diamond
  top-left and that some Tools tiles are Pro (4K), but it does not name
  which effect/transition tiles are Pro. capcutguide.com confirms Pro
  is per-asset ("Check the badge on the exact preset") and that the
  catalogue changes over time. **UPDATE 2026-12-05 — Web check
  WEB-CHECK-2026-12-05.md (live, per-tile Y/N lists) SUPERSEDES the
  `pro: false` default: 9 new items match a named CapCut Pro tile by
  look/kind and ship with `pro: true` — effects Whip Pan (Whiplash),
  Zoom Punch (Throb), Spotlight (Super-large Spot), Light Sweep
  (Horizontal Flash), Figure Sketch (Paper Stroke), Echo Clone
  (Infinite Echoes), Outline Pop (Electro Border 2); transitions
  Firework Spiral (Confetti Rush) and Pixel Burst (Radial Confetti).
  The other 67 effects + 61 transitions stay `pro: false` (no confident
  kind-match — see the §J table).** Phase 9 re-checks the remaining
  Pro flags at higher resolution (see §8).
- **Download arrows:** already REAL on effects/transitions/stickers/
  LUTs (Phase 3). New tiles get the same arrow automatically (panel
  behaviour, unchanged).
- **Body Pro row:** the nav diamond comes from `proRows: ['Pro']`
  (unchanged). No new entry gets a `Pro` body row — the v15 f018 Pro
  row tile names are unreadable at 640w, so no evidence-backed
  assignment exists.

## 7. Stale cards corrected during this research

- `docs/behavior/E-TRANS.md`: the "Interactions" paragraph described
  the old Phase 2 model ("select the incoming clip, click a type, set
  duration/direction") and the "Categories" control row listed panel
  chips (All, Fade, Slide, Wipe, Shape, Pixel, Camera, Light) that the
  panel never had — the panel filters by nav `rows`, and applying is
  drag-and-drop between two consecutive clips (GAP-05 MATCH, v1.0.16).
  Corrected to the current behaviour. The 32 → 95 count update is left
  to implementation.
- `docs/behavior/E-FX.md`: "Effect cards (62)" is now stale (76 total
  effects in v1.0.18: 14 classic + 62 GLSL). Corrected to 76; the
  152 count update is left to implementation.

## 8. Open checks for the parent (CapCut Web, before/during implementation)

Run these in the cloud browser (capcut.com, signed-in session) and file
the results in `audit/capcut-fix/v119/` before the implementation
coordinator finishes:

1. **Effects tab, desktop width:** open the Effects tab; for each Video
   row (Trending, New Year, Classic, Magic cutout, NEW, Hits, Intro &
   Outro, Wild Pics, Party, Motion, 3D, Light, Edits) record the first
   6 tile names + which named tiles carry a Pro diamond. Same for each
   Body row (Trending, Pro, Clone, Glowing lines, Stroke). This settles
   the Pro set for named tiles (Phase 9 input) and checks the row lists
   against `EFFECT_VIDEO_ROWS` / `EFFECT_BODY_ROWS`.
2. **Transitions tab, desktop width:** for each row (Trending, Classic,
   NEW, Hits, B.Duck, Overlay, Light) record the first 6 tile names +
   which named tiles carry a Pro diamond. This settles the Transitions
   Pro set and checks `TRANSITION_ROWS`.
3. **Body effect motion check:** drag one Body effect (e.g. a Clone
   variant) onto a clip with a moving person and note whether the effect
   follows the person or the whole frame — this confirms the tracking
   behaviour Vidora cannot yet do (Phase 7 input).
4. **Overlay / Light transition motion check:** drag one Overlay
   transition (e.g. Negative Blend) and one Light transition (e.g.
   Neon Ring Grow) between two clips and describe what the blend looks
   like across the cut — this validates the new `blend` / `neon-ring`
   patterns against the real motion (the v15 frames only show stills).

**DONE 2026-12-05 — filed as `WEB-CHECK-2026-12-05.md`.** Check 1: Video
effects 21 rows / 197 tiles / 38 Pro; Body effects 17 rows / 153 tiles /
9 Pro (full per-tile Y/N lists in the file). Check 2: 15 rows / 150 tiles /
15 Pro. Check 3: NOT OBSERVABLE — three body effects (Clone Snap, Totem,
Glowing Doubles) placed markers but the preview never changed; no clones,
no glowing outline, no tracking visible. This CONFIRMS the
honest-approximation decision: body effects stay whole-frame shaders
labelled as approximations; true person tracking is deferred to Phase 7,
never faked. Check 4: Confetti Rush (Overlay, Pro) = angular triangular
golden/crystal shards bursting outward like a shattered mirror + golden
flares, both clips fragmented and overlapping; Radial Confetti (Light,
Pro) = small square pixel blocks (pink/magenta/gold/white/purple)
scattering outward, centre stays relatively clear — clearly different
looks. The `firework` pattern was reshaped to the Confetti Rush look and
`emoji-burst` to the Radial Confetti look (tile renamed Pixel Burst);
9 new items got `pro: true` from the kind-matches (see §6).

## 9. §J per-item report (research)

| ID | CapCut behaviour + sources | Vidora today | Verdict |
|---|---|---|---|
| P4-FX-FRAME | Thorn/Sparkle Frame tiles (v15 f012–f013) | No frame effects | DIFF — 2 new GLSL (P4-FX-NEW.md) |
| P4-FX-ORBIT | Planets Orbit tile (v15 f012) | No orbit effect | DIFF — 1 new GLSL |
| P4-FX-GLASS | Glass Collapse/Fracture tiles (v15 f013) | No glass effect | DIFF — 2 new GLSL |
| P4-FX-LIGHTFALL | Light Fall, Halo Blur, Diamond zoom, White Flash, Vignette flash (v15 f014–f016) | Partial (glow-halo, light-leak, lens-flare) | DIFF — 5 new GLSL |
| P4-FX-SMOKE | Smoky Glitch, Cross Pulse, Cobweb zoom (v15 f015–f016) | Partial (glitch, pulse-zoom) | DIFF — 3 new GLSL |
| P4-FX-PARTICLES | Rain/snow/dust/bokeh/light-leak overlays (sheetly; capcut.com) | None | DIFF — 7 new GLSL |
| P4-FX-3D | 3D nav row (v15) | Only tilt-shift in the row | DIFF — 3 new GLSL |
| P4-FX-DISTORT | Distortion family (capcutguide; sheetly) | 12 Distort shaders, missing warp/stretch/bulge/twirl/melt/shatter/slice/pixel-sort | DIFF — 7 new GLSL |
| P4-FX-COLOUR | Colour grades (capcut.com: classic/party/motion/light) | 12 Colour shaders | DIFF — 8 new GLSL |
| P4-FX-STYLIZE | Stylize family (comic/oil/sketch kinds) | 12 Stylize shaders | DIFF — 11 new GLSL |
| P4-FX-RETRO | Retro family (VHS/film kinds) | 8 Retro shaders | DIFF — 6 new GLSL |
| P4-FX-MOTION | Motion family | 8 Motion shaders | DIFF — 12 new GLSL |
| P4-FX-LIGHT | Light family | 10 Light shaders | DIFF — 14 new GLSL |
| P4-FX-BODY | Person-tracked Clone/Glowing lines/Stroke/Neon Figure/Face Glitch/Lightning Eyes/Groovy/Mosaic/Hallucination/Superpowers/Mood (v15 f017–f019; Web §2; capcut.com; capcutguide) | 27 body-row entries, all whole-frame shaders; no tracking | DIFF — 12 honest approximations; true tracking = Phase 7 (ASSUMED until a segmentation model is bundled) |
| P4-FX-CUTOUT | Magic cutout row (v15 nav) | 12 Stylize shaders in the row; none isolates a subject | DIFF — 2 labelled approximations; true cutout = Phase 7 |
| P4-FX-ROWLESS | — (Vidora-internal gap) | 10 GLSL entries have no nav row | DIFF — rows assigned in the data edit |
| P4-TR-BASIC | Basic category (capcut.com 13; cepctapk; sheetly) | Basics covered by fade/dip, no named variants | DIFF — 4 new (reuse) |
| P4-TR-CAMERA | Camera category; whip pan, page turn, fold (official; cepctapk; aifordigitalmarketing) | zoom/spin/blur/zoom-rotate/ripple/wave/glitch-cut | DIFF — 6 new (4 new patterns) |
| P4-TR-OVERLAY | Overlay named list, 10 items (Web §4) | 5 wipe-family entries; no blend overlays | DIFF — 9 new (2 new patterns) |
| P4-TR-LIGHT | Light named list, 10 items (Web §4) | 3 pixel/shape entries in the Light row; no light looks | DIFF — 10 new (6 new patterns) |
| P4-TR-SPLIT | Split category (official list) | One `split` pattern | DIFF — 3 new (2 new patterns) |
| P4-TR-DISTORT | Distortion category (official; cepctapk) | wave/ripple/glitch-cut only | DIFF — 5 new (2 new patterns) |
| P4-TR-GLITCH | Glitch category (official; sheetly) | glitch-cut only | DIFF — 4 new (3 new patterns) |
| P4-TR-BLUR | Blur category (official; sheetly) | blur + slide-blur | DIFF — 3 new (2 new patterns) |
| P4-TR-SOCIAL | Social Media category (official list) | None | DIFF — 4 new (1 new pattern; 3 P2) |
| P4-TR-SLIDE | Slide category (official list) | slide/push/slide-blur | DIFF — 3 new (3 new patterns; directions do not count) |
| P4-TR-MG | MG category (official list) | None | DIFF — 3 new (1 new pattern; 2 P2) |
| P4-TR-MASK | Mask category (official; sheetly) | Shape covers 6 shapes | DIFF — 3 new (3 new patterns; P2) |
| P4-TR-TREND | Trending named tiles (v15 f021–f022) | None of the six | DIFF — 6 new (reuse-only; looks ASSUMED; P2) |
| P4-TR-BDUCK | B.Duck row (v15 nav) | 6 shape patterns in the row | INTENTIONAL-DIFF — B.Duck is a licensed character brand; no B.Duck content is added |
| P4-PRO | Pro diamonds on named effect/transition tiles | `pro: true` on the 9 Web-check kind-matches (7 effects + Firework Spiral + Pixel Burst); `pro: false` on the other 130 new items | MATCH for the 9 (Web check 2026-12-05, live per-tile lists); the remaining 130 stay ASSUMED — no confident kind-match; Phase 9 re-check at higher resolution (see §6, §8) |

## 10. ASSUMED (carried into implementation)

1. **Effects video + Transitions Pro sets** — cannot attribute diamonds
   to named tiles at 640w (§6). All new items `pro: false`.
2. **Trending transition looks** (Rainbow Gift, Crooked Slide, Cave
   Scroll) — stills only, never observed in motion; reuse-only
   approximations, flagged in the cards.
3. **Snow Veil / Christmas Wipe looks** — plain-wipe approximations;
   the seasonal/particle dressing is unobserved in motion.
4. **Body-effect approximations** — the 12 Body entries mimic the look
   without tracking; labelled as approximations, never described as
   tracking.
5. **2 s default segment length** (Phase 1) — still unobserved in
   CapCut; unchanged by Phase 4.
6. **Template categories, Tools download arrow, template Pro flags,
   snap-line look, B-SEGLINK split rule** — carried from Phase 3.
7. **CapCut's catalogue changes over time** (capcutguide.com: items can
   be retired/replaced; cloud-delivered). The target lists are a
   2026-12-05 snapshot — if the implementation finds a CapCut name
   retired, it substitutes the nearest same-kind look and notes it.

## 11. Deliverables of this research

- `audit/capcut-fix/v119/RESEARCH.md` (this file)
- `docs/behavior/P4-FX-NEW.md` (76 new effects + 10 row-less fixes)
- `docs/behavior/P4-TRANS-NEW.md` (63 new transitions, 29 new patterns)
- `docs/behavior/E-TRANS.md` + `E-FX.md`: stale paragraphs corrected
  (§7). No app source file touched; no version bump; no push; no
  workflow change; no user message.
