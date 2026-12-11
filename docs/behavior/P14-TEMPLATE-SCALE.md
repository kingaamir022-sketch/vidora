# P14 — Template scale: 7 videos per effect & feature (v1.0.30)

User order 2026-12-10: "har effect har ek features ki mukhtalif
triqon sy kam sy kam 7 7 7 videos hoh lakin ek dosri sy mukhtalif hon
agr total 1000 videos yani template bnny pady to bna na" — every
effect and every feature needs at least 7 videos, each different from
the others, even if that means 1000+ templates.

## What shipped

4,218 templates: the 60 curated built-ins plus 4,158 generated ones
(594 catalog items × 7 variants):

| Group | Items | Templates |
|---|---|---|
| Effects (14 classic + 138 GLSL) | 152 | 1,064 |
| Transitions | 95 | 665 |
| Filters / LUTs | 39 | 273 |
| Filter tools | 7 | 49 |
| Text animations | 46 | 322 |
| Text presets | 78 | 546 |
| Stickers (49 bases + 24 GIFs + 10 shapes) | 83 | 581 |
| AI avatars | 24 | 168 |
| Backgrounds | 30 | 210 |
| Fonts | 40 | 280 |
| **Total generated** | **594** | **4,158** |

## How it works

- **Generator, not a data dump** (`src/lib/templateGenerator.ts`).
  Hand-writing 4,158 defs in JSON would be an unreviewable file, so
  the catalog is built deterministically at runtime from the existing
  feature catalogs. Same code + same catalogs → same templates on
  every install. The 60 built-ins stay the curated set.
- **Each variant really uses its feature** (`feature` on the def).
  The preview (`TemplateThumb.tsx`) applies it to the scene and
  `applyTemplateDef` bakes it into the new project — effect id in the
  effect segment (GLSL or classic), filter tool as a `'tool'` segment,
  transition on the slot clip, LUT attached to the slot clip, text
  animation/preset on the title clip, sticker/GIF/shape/avatar/
  background as a clip item, font on the title. A generated template
  is never a title-only relabel of the same video.
- **Distinctness by construction** (asserted by the suite, not just
  claimed): scene kind steps by 7 over the 25 v1.0.29 kinds from flat
  index 60, so no two cards within 5 share a kind — flat order and
  inside every rows-filtered view. The first Intro/Outro cards get a
  small kind shift (`FIRST_KIND_SHIFTS`) so they never repeat those
  rows' last built-ins. Grade, camera move, sun position and
  foreground rotate per variant; no two templates share the same
  (sceneKind, grade, cameraMove, feature, title) tuple; shot B is
  always a different kind from shot A. Generated scene specs live on
  the def (`scene`) and are read by `sceneForDef` /
  `templateSceneSeedFor` (`templateScenes.ts`).
- **Performance**: both Templates views paginate — 48 cards per page
  in the editor panel, 60 on the home page — so only one page of
  animated canvas previews ever mounts. Canvases already animate
  on-screen only (IntersectionObserver, ~30 fps). Search finds an
  effect's 7 variants by name; a Source filter (All / Curated /
  Generated) and per-group counts are shown in both views.
  **Bake (v1.0.30 fix, probe 2026-12-10)**: the first version
  re-rendered both shots every frame (~130 canvas ops each) and the
  60-card page measured 2 fps with a 35 s page switch. Each shot is
  now baked once per size (static scene + feature grade, scene at
  half resolution, upscaled) and moved per frame with a cheap
  drawImage push-in / pan / sway (`sceneCamera`); the bake is lazy
  (first animation tick, never in mount/resize). After the fix:
  ~28–42 fps steady state, 22 ms evaluate round-trip, 1.8 s page
  switch. Trade: the scene's internal motion (shimmer, rain, dust)
  is frozen in the baked shot; the card still moves (camera,
  crossfade, title, overlay bob).
- **Labels**: generated templates are labelled "Generated" on their
  cards, next to the owner credit; the curated 60 keep the Featured
  set and their order first.
- **Fixes found in verification (2026-12-10)**: (1) the title rule
  line struck through the subtitle on every subtitled card — it now
  sits between title and subtitle, both positioned from the title's
  bottom edge; (2) Use template opened the editor with the player
  black while paused (same black frame was already in v129's verify
  shot) — the v1.0.2 sticker-redraw workaround never fired for fresh
  SVGs (`stickerElementFor` returns null while loading) and the
  background-image loader only set a ref; both now bump state so
  the draw re-runs (`PreviewArea.tsx`). Verified: seek while paused
  shows the template frame (mean [86,129,226]) and it persists.

## Honest limits

- Scenes are the same procedural original canvas environments as
  v1.0.28/v1.0.29 — not real footage, no people. A generated template
  is a starting project, not a finished video: its one media slot
  still needs the user's own clip.
- LUT previews grade once per baked shot (the grade itself is the
  exact 3D LUT).
- The rgb-split / glitch classic effects in previews are slice-offset
  approximations, not the compositor's pixel pipeline. Everything
  else in the preview is the real engine (GLSL shader, CSS filter,
  `drawTransition`, LUT).
- Text-animation kinds are Vexora-original kinds in CapCut's
  animation slots (see `textAnim.ts`): the preview shows the motion
  family (slide/zoom/spin/rise/drop/wipe/per-letter reveal), not a
  frame-exact copy of a named CapCut animation.
- The editor player at playhead 0.0 s shows black by design (the
  template's background clip fades in from opacity 0 over 0.8 s),
  and at the 5 s end (no clips visible). The still frame renders
  once the playhead is inside a clip.
