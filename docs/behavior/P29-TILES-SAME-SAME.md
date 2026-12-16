# P29 — Tiles same-same (v1.0.47)

Trigger: user 2026-12-16 "yaar abi bi same nhi hin" + "Screenshot
nahi, khud check karo". Audit: `~/workspace/tiles-samesame-audit-2026-12-16.md`
+ crops `~/workspace/tiles-samesame-2026-12-16/ref-*-crop.png` vs ours.

## Root cause

Geometry already matched CapCut desktop (panel 609~610px, tile
128~130, 2 cols, rail 172). CONTENT differed: CapCut tiles are
bright high-key photos (woman on peach, sunglasses/car/tower/
building, house/autumn/mountains/portraits); Vexora tiles were dark
moody procedural landscapes. Grid read dark vs CapCut bright.

## Fixes (ranked audit diffs)

1. Bright photo-style previews (`src/lib/brightTile.ts`, original
   canvas art, no CapCut assets): portraits for Effects/AI avatar,
   varied daylight subjects for Transitions/Filters/Media/
   Adjustment/Text/Audio; effect/LUT/transition look applied on
   top; lazy/idle + cache 160px; bright placeholder, no blank dark.
2. Download circle 20% of tile via cqw (was 33% at 85px scaling).
3. Heart hover-only; Captions star+download pair bottom-right.
4. Sticker/Caption filled #2B2B2B tile, no border, artwork ~92%.
5. Captions one glow word on grey; Apply-to-all/Reset below grid
   (function kept; CapCut grid header shows neither).
6. Explanatory paragraphs/row-cards removed (Media/Text/Audio).
7. Adjustment rail "Add adjustment" + photo preset tile; pill pair
   and teal-plus tile removed.
8. AI avatar photo-style portraits (cartoon overlay removed).
9. Muted labels; Filters/Effects grid gap consistent 128/2col.
10. Behavior unchanged from P27/P28, re-tried scripted.

## MATCH / DIFF / NO-EVIDENCE

- MATCH: geometry, anatomy (square, name below where evidenced,
  Pro diamond, download, hover +), bright grid read, behavior.
- DIFF (named, legal): preview people/scenes are original
  illustrations in CapCut slots, not CapCut's licensed photos;
  Media stock grid has no local CapCut frame evidence.
- NO-EVIDENCE (not invented): Text/Audio/Animation exact tile
  look, Media stock grid, right-click menu, download-progress
  exact look, exact default durations, drag-to-canvas.

## Verification

Playwright 1280x720 + 1920, every panel screenshot + crop vs audit
ref crops, text-overflow audit zero all categories at 1280,
tile-grid luminance before/after, behavior checks, mobile 390.
Screenshots `audit/v147/`, tests
`src/test/v147-tiles-same-same.test.ts`.

## Photo thumbnails amendment (2026-12-16, pre-push)
Parent inspected effects-crop: procedural portraits read cartoon. Replaced
with REAL photo-style thumbnails: two original AI contact sheets sliced
to 22 cells (256x256 JPEG q72, src/lib/tilePhotos.ts, 378KB data URIs;
excluded white sports car = branded look, tall tower = landmark).
Effects/AI/animation use 11 portraits; Transitions/Filters/Media/
Adjustment/Text/Audio use 11 scenes + portraits, per-tile crop offset/
scale + grade (hue/saturate/sepia/mono/duotone) so neighbours distinct
and effect/LUT look sits on the photo. DeferredTileImg waits for photo
decode (no procedural fallback cached); preview rootMargin 720->240px
and JPEG encode so Filters grid is not starved. Verified: 1280 shots
23/23, overflow audit 0 violations, crops read bright photo tiles,
tsc clean, vitest 1148 pass / 2 skip.
