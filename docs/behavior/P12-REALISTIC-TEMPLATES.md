# P12 — Realistic template videos (v1.0.28)

User order 2026-12-10: "realistic videos lagin us hisab sy bnao".
The v1.0.27 template previews were flat cartoon scenes with
illustrated faces and shape stickers; CapCut template cards
(reference #05/#06/#29) show real camera footage. Owner rejected
the cartoon look.

## What changed
- `src/lib/realScene.ts` — original photorealistic-style
  environments, seeded per template, canvas only (no binary assets):
  golden-hour valley lake, city night (bokeh, wet-street
  reflections, light trails), ocean sunset, misty mountains, neon
  rain street, desert dunes, forest light.
- Realism cues: multi-stop skies, layered sun glow + lens-flare
  ghosts, soft radial clouds with shaded undersides, atmospheric
  haze/fog between layers, fractal ridges with slope texture and
  snow speckle, jittered sun-reflection column + animated shimmer,
  wet reflections, blurred foreground depth of field, slow push-in
  with layer parallax + handheld sway, film grain, vignette,
  warm/teal grade, breathing light leak, dust/rain particles.
- Template cards (Templates page + editor panel) play scene A,
  crossfade to scene B mid-loop with a light-leak flash, cinematic
  tracking-in uppercase title + rule line + subtitle. No sticker/
  shape mark. On-screen only (~30 fps), reduced-motion static,
  owner credit @Muhammad Aamir, hover Use template / Edit more and
  owner upload flow unchanged.
- Picture tiles share the engine: `tileScene.ts` delegates to
  `realScene.ts`, so Effects / Filters / Transitions / Adjustment
  tiles, music covers and Home project cards show the realistic
  scenes through their real effect/filter. Tile sizes/labels/badges
  unchanged.

## Honest remaining gap
These are procedural canvas paintings with photographic cues, not
real footage: no real people (CapCut templates often feature
creators), no true photographic texture detail at large sizes, and
motion is camera-move/shimmer/rain rather than subject motion.
Within the zero-budget, original-content, text-pushable constraints
this is the closest honest approximation; real stock footage would
need licensed clips shipped as binaries.
