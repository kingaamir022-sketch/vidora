# P13 — Template video diversity (v1.0.29)

## Trigger

User feedback 2026-12-10, with a PC screenshot of the Templates page:
"taqrebn sab thek hy lakin mukhtalf honi chahiyin thin apny taqrebn
same same video hi use ki hin" — almost all OK, but the videos should
have been different; I used almost the same video everywhere.

## Root cause

v1.0.28 rendered realistic scenes but only had **7 scene kinds** for
**60 templates**, assigned by hashing the template id. The valley-lake
sunset alone covered Quote Reel, Story Promo, Tutorial Reel, Meme Reel,
Flash Sale, Our Story, You Are Invited and Download Now; city-night
covered Sale Reel and Introducing. Seeded variation inside one kind
(palette variant, sun jitter) was too subtle to read as different at
card size.

## Fix

- **25 scene kinds** in `src/lib/realScene.ts`, each with its own
  palette, composition, time of day, weather and focal subject:
  valley, cityNight, ocean, mist, neon, desert, forest (v1.0.28) +
  snowPeaks, autumnRoad, tropicalBeach, cityRain, canyon, waterfall,
  lavender, aurora, starryDesert, foggyBridge, lighthouse,
  riceTerraces, cherryBlossom, balloons, marketDusk, rooftop, iceCave,
  volcano. New helpers: aurora curtains, hot-air balloons, converging
  road, suspension bridge, rice terraces.
- **Deterministic assignment** in `src/lib/templateScenes.ts` over
  catalog order (greedy, least-used allowed kind wins). Shots walk
  interleaved — A0, B0, A1, B1, … — so both shots obey the rules:
  1. No two neighbouring cards share a kind — a kind may not repeat
     within the previous 5 cards' shots in flat order. The grid is 2
     cols (base), 3 (sm), 4 (lg), 5 (xl via `.tpl-grid-5`), so a
     5-card window covers same-row (i±1) and same-column (i±2..i±5)
     neighbours at every width, for both the main shot and the
     mid-loop crossfade shot (a screenshot catches cards at any loop
     phase, so B neighbours matter as much as A neighbours).
  2. No two neighbours on the same category page share a kind — a
     kind may not repeat within the previous 5 cards of the same
     category (category pages filter the same catalog order).
  3. Cap: each kind appears at most 3 times as an A shot and at most
     3 times as a B shot across the 60 (25 × 3 = 75 ≥ 60). Real
     distribution: every kind used 2–3 times per shot.
  4. Shot B (mid-loop crossfade) is always a different kind from its
     own shot A.
  5. Same-kind repeats still read differently: colour grade
     (warm/teal/cool/violet), camera move (push-in / pull-back /
     left pan / right pan), sun/moon position and foreground layer
     (foliage/bokeh/sparse) vary per template, encoded in the seed
     (`template:<id>:kind:<kind>:grade:<grade>:cam:<cam>:sun:<x>x<y>:
     fg:<fg>`) and parsed by `realScene.ts`.
- **Composition fixes after the first visual check** (Playwright
  screenshots showed canyon's shot B repeating across neighbours and
  the ridge kinds converging on the same warm "mountains + sun"
  look): canyon now renders flat-top mesas and buttes with a winding
  river (new `mesa()` helper) instead of sawtooth peaks; mist is
  heavier fog over low faint ridges, pale and low-contrast; ocean's
  far headland is lower so the water and sun-path are the subject.
- `TemplateThumb.tsx` uses `templateSceneSeed(id, 'a' | 'b')`.
  Picture tiles (`tileScene.ts`) hash into the full 25-kind set, so
  tiles diversify too. Owner-uploaded templates not in the catalog
  get a hash-derived spec (varied, never a fixed default).
- Unchanged: on-screen-only ~30 fps animation, reduced-motion static
  frame, owner credit, hover Use template / Edit more, editor
  portrait cards, owner upload flow.

## Honest gap

Still procedural canvas paintings, not real footage, and no people —
same as v1.0.28. Diversity is in scene kind + grade + camera + sun +
foreground, not in filmed content.

## Tests

- `src/test/v129-template-diversity.test.ts` (7 tests): kind count
  (25), palette + scene branch per new kind, seed-spec parsing,
  assignment rules (cap 3, flat-window and same-category windows,
  shot B ≠ shot A, same-kind repeats vary), TemplateThumb wiring,
  version pins on 1.0.29.
- `audit/capcut-fix/v129/verify.mjs`: Templates page at 1920×1080 —
  full grid + scrolled second page screenshots, per-card mean-colour
  diversity check between neighbours, hover Use template → editor.
