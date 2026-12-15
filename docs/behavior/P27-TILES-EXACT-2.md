# P27 — Tiles exact 2: look + behavior, all panels (v1.0.45)

Date: 2026-12-14. User orders: tiles exactly like CapCut desktop via
YouTube, nothing left (2026-12-14); "yaar apny tiles abi bi jis trha
kaha tha wasi nhi bnai" + "Sab panels ki tiles" (17:40 PST); how tiles
apply in videos — try every tile: download, favourite, drag-drop or
plus sign (17:47 PST); more YouTube — which tile goes where and in
which ways each applies (17:53 PST).

Gate documents: `~/workspace/tiles-audit-2026-12-14.md` (LOOK gaps,
all panels), `~/workspace/tiles-behavior-research-2026-12-14.md`
(hover/click/+/drag/download/favourite), `~/workspace/tiles-placement-
research-2026-12-14.md` (15 kinds placement builder checklist).
Honesty: YouTube playback unavailable here; evidence = titles/
descriptions/chapters/transcripts + official help + reference
screenshots. Legal line: tile artwork/names original, same
slot/category/order/size/badges; no branded names/characters.

## Root cause (audit)
v1.0.41 matched category names and tile COUNTS, not tile LOOK:
portrait procedural landscapes (same scene recolored), name + teal "+"
inside the tile, hint boxes, plain-text rails, flat purple stickers
(4 bases × 8 palettes per category), Text as list rows, Captions wide
cards with meta, Filters text cards first, Pro diamond on a minority.

## Shared tile system (all panels)
`src/components/CapCutTile.tsx` + `src/lib/tileLibrary.ts`:
square 128×128 preview, name BELOW tile outside (truncated; omitted
for stickers/captions), purple Pro diamond top-left (~82% of tiles,
explicit catalog Pro wins — `tileIsPro`), download circle
bottom-right, "+" hover-only after download, heart favourite
top-right (star stays on audio rows), category rail grey pills with
teal selected text, hint boxes removed. Distinct original preview
per tile (`tilePreviewSeed`: neighbour-different scene kind + grade/
camera/sun/foreground), effect/filter/transition actually applied to
the preview, deferred idle/IntersectionObserver rendering with cache
(no startup long task). Blank Dip/Flash tiles now show mid-fade scene.

## Behavior (placement checklist)
- Hover: preview animates (zoom/sheen), "+" appears.
- Library click = preview only (Effects/Transitions/Filters/Stickers/
  Text templates/Media); inspector click = apply (Animation, Caption
  template). Transitions click-apply and Stickers/Text instant-add
  fixed.
- "+": applies at playhead on the correct track; transition "+" at
  join of two touching clips nearest playhead, one per cut, re-pick
  replaces, gap = cannot apply (status note).
- Drag: effect/filter onto clip = that clip; onto empty track above =
  layer over everything below (filter/adjustment layer now real:
  `activeAdjustmentLayers`/`applyAdjustmentLayers` in timeline.ts,
  composited in renderFrame for preview + export, top layer wins);
  transition drag snaps to nearest cut; sticker/text/audio/media/
  background/adjustment land at drop time (lane-background drop added;
  adjustment preset/LUT payload ids resolve their look onto the layer).
- Download circle = download asset into local library (progress %,
  persisted `vexora.downloadedTiles.v1`), then "+"/click/drag applies;
  never auto-applies, never saves a file to PC (old PNG/.cube/SVG/SRT
  tile downloads removed). Audio: download arrow first, then "+".
  Animation: first click downloads, click again applies.
- Favourite: heart on tiles, star on audio, Favorites rail top.
- Pro: free preview + apply; export banner "◆ This content requires
  Pro" lists all Pro items (effects/transitions/stickers/text/
  filters/captions/animation, canonical tileIsPro keys), owner/Pro/
  Ultra bypass, click never hard-blocked.
- Captions: click applies style to selected caption; Apply-to-all
  tick (default on); Reset style; no "+"/drag.
- Animation: In+Out (+Loop text/sticker) stack, Combo own slot,
  None removes, duration slider ~0.5s default.
- AI tiles are workflow entries (select → generate), not drag-apply.
- Panel/search/rail stay open after apply.

## Per-panel look before → after
- Text: list rows → 2-col visual styled-sample tiles, name below.
- Stickers: 161 bases/59 unique flat purple → 352 bases/2,816 tiles,
  352 unique themed artworks, every row 10+ distinct, palette
  rotation, Trending before Featured, ids stable (161 kept in order).
- Effects 360 / Transitions 189 / Filters 183: portrait recolored
  scene → square distinct scene with effect/LUT/transition applied;
  Filters photo-first, rail Featured/NEW/Hits/Life/Landscape/
  Portrait/Mono then extras, Enhance tools below grid.
- Captions: 41 wide meta cards → 81 square dark styled-word tiles,
  Trending 9, no meta.
- Media/AI/Adjustment: flat/wide/huge cards → square photo-style
  tiles, diamond not pill, Add adjustment pill, paragraphs removed.
- Audio: rows kept, distinct cover art, download-then-+, drag.
- Animation: text chips → preview tiles + diamond, paragraph removed.

## No-evidence — not invented
Right-click tile menu; exact download-progress look; exact default
durations (existing store defaults kept); double-click (except
sticker single-source route + LUT double-click, both built);
drag-to-canvas; Combo+In/Out stacking; transition Apply-to-All
(single source — not built); text/animation favourite parity;
caption hover/download parity (downloadKey shown, click still
applies); exact rotating category order/counts.

## Known limits (honest)
- On-clip click preview for Effects/Filters/Transitions: no store
  temporary-preview API; preview is the tile's rendered still +
  status (nothing written to project).
- Background "+" lands via existing store route (sticker track), not
  main/lower track; media "+" appends via store route.
- Background/avatar/stock/adjustment-preset Pro diamonds are
  cosmetic at export (land as plain clips, not detectable).
- Real Windows drag/install unverifiable on Linux; user PC test pending.

## Verification
Tests `src/test/v145-tiles-exact-2.test.ts` (12) + updated pins;
full suite + tsc; Playwright `audit/v145-shots.mjs`, screenshots
`audit/v145/` (all panels desktop 1920, hover/+, download, apply,
favourite, drag payload, mobile 390).
