# P23 — Tiles exactly like CapCut (v1.0.41)

Date: 2026-12-14. User order (with Effects-panel screenshot): the
tiles in Text, Stickers, Effects, Transitions, Captions, Filters
etc. must be exactly as in desktop CapCut, built from YouTube
desktop videos, nothing left out. Sources:
`docs/reference/capcut/TILES-CHECK-2026-12-14.md`. Original artwork
and names in the same slots; no proprietary tiles copied.

## Per-panel before → after
- **Effects**: video rail keeps screenshot order (Trending, New
  Year, Classic, Magic cutout, NEW, Hits, Intro & Outro, Wild Pics,
  Party, Motion, 3D, Light, Edits) + YouTube-evidenced Christmas,
  Retro, Glitch, Distortion, Decor. Tiles 152 → 360 (GLSL 138 → 346); Classic 1 → 13, 3D 4 → 12, body Clone/Stroke/Glowing lines
  filled. 2-col photo tiles, + apply, download, Pro diamond,
  favorites, search (existing shape kept).
- **Transitions**: 95 → 133 tiles; every row ≥ 14; branded row
  renamed to original **Cartoon** in the same slot (Hits → Cartoon
  → Overlay). New ids added to the project schema so every tile
  applies.
- **Filters**: 39 → 99 LUTs; Christmas/NEW/Hits/Landscape/Portrait/
  Mono rows filled to 14 each; Christmas looks Pro (evidenced);
  Featured stays the curated 8.
- **Text**: presets 78 → 134; new rail sections Basic, WordArt,
  Social Media, Sports, Technology, Vlog, Aesthetic (evidenced
  desktop template categories) after the existing desktop rail.
- **Stickers**: bases 49 → 161 (tiles 392 → 1,288); rail now
  Featured first + full evidenced category list (Basic, Love,
  Emoji, Reaction, Arrow, Comic Style, Speech Bubble, Countdown,
  Overlay, Shape, Cute, Bling, Social, Decoration, Music, Sport,
  3D, Cartoon, Animals, Birthday, Weather, Travel, Retro, Neon,
  Frames, Interface, Gaming). Generated original SVG bases.
- **Captions**: styles 23 → 41; new groups Glow, Frame, Aesthetic,
  Monoline, Multiline after Favorites/Trending/Classic/NEW/Hits/Word.
- **Animation**: In/Out/Combo + categories already evidenced;
  added search box and Combo **Cam Motion** category.
- **Media / Audio / AI / Adjustment**: panel shapes already match
  (Import/Media/Timeline/Yours/Generate; Music/SFX/voice rows;
  AI tools; adjustment presets) — catalogs are original/procedural
  in the same slots; licensed stock/music not copied (labelled).
- Tile hover lift on panel cards (hover state).

Generator: `tools/gen-tiles-v141.py` (deterministic, idempotent).
New tiles carry `vx-` ids and are excluded from the template
generator, so templates stay 4,407.

## Verification
- `src/test/v141-tiles-exact.test.ts`: nav orders, per-row tile
  floors, counts, every transition id in schema, caption groups,
  no third-party brand names in catalogs, version pins.
- Full suite + Playwright screenshots of every tile panel in
  `audit/capcut-fix/v141/`.
