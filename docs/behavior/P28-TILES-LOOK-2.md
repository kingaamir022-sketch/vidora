# P28 — Tiles look 2: text fits every tile, all panels/categories (v1.0.46)

Date: 2026-12-15. User PC screenshot Captions > Hits ("Your captio"
cropped, download circles over text) + "yaar tiles abi bi thek nhi
bni hin same cap cut ki trha" + "sab ki tiles ko phir sy check karro
ur jo galt lagy set karo". Gate: tiles-audit-2026-12-14.md,
tiles-behavior-research-2026-12-14.md,
tiles-placement-research-2026-12-14.md, P27. Legal: artwork/names
original, same slot/category/order/size/badges.

## Root cause (verified in code + reproduced)
Tile grid column is `clamp(72px,6.8vw,130px)` — tile shrinks with
viewport/display scaling (130px at 1920 CSS px, 85px at 1280, which
is the user's 150%-scaled PC). Caption preview font was fixed px
(`style.fontSize*0.62`, 15–24px) and Text sample fixed 19px, so at
small tile widths the word overflowed and `overflow-hidden` cropped
it. v1.0.45 verification only screenshot the first category at 1920,
where it fits — the class of gap the verify skill warns about.

Reproduced: Captions > Hits at 1280×720, tile 85px, text overflow
up to 29px (`audit/v146/captions-hits-1280-before.png`).

## Audit (every panel, every rail category, programmatic)
`audit/v146-audit.mjs` clicks every rail category in Media, Audio,
Text, Stickers, Effects, Transitions, Captions, Filters, Adjustment,
AI and asserts no tile descendant overflows the tile box.
- 1920×1080 before: 0 violations (fits — why it was missed).
- 1280×720 before: **224 violations** — Captions every category
  (Trending 25, Hits 25, Word 27, Glow/Frame 24, NEW 21, Classic 15,
  Multiline 14, Monoline 10, Aesthetic 8), Text template 3, Classic/
  Technology/Aesthetic 1 each, Text>Auto captions 25.
- Visual: sticker artwork full-bleed cropped at tile edges with
  download circle over artwork; Effects/Transitions/Filters tiles
  often blank dark while deferred preview generated (256px canvas +
  900ms idle timeout); Media backgrounds flat gradients (evidenced
  slot, original art — kept).

## Fixes
- Tile preview is a CSS size container (`containerType:
  inline-size` in CapCutTile); caption/text preview fonts and
  padding in `cqw` units scale with tile width, bottom padding
  clears the download circle. Fits at 1280/1366/1920 (overflow 0).
- Sticker/GIF artwork padded inside tile (`object-contain`, dark
  tile, 9% padding) like CapCut sticker tiles.
- Deferred previews: 160px canvases (was 256/192), prefetch margin
  720px, idle timeout 250ms, seeded colourful gradient placeholder
  per tile instead of blank dark box.
- No behavior change: hover +/click preview/apply/drag/download/
  heart paths unchanged from P27, re-tried scripted.

## MATCH / DIFF / NO-EVIDENCE per panel (look)
- MATCH (shape/label/badges/rail vs evidence): Media, Audio, Text,
  Stickers, Effects, Transitions, Captions, Filters, Adjustment, AI
  tile anatomy (square, name below where evidenced, Pro diamond,
  download circle, heart, pill rail) + text now fits all categories.
- DIFF (named, remaining): preview artwork is original procedural
  scenes, not CapCut's licensed photo catalog (legal line — same
  slot/size/result, original content); Media background tiles are
  gradient art in the evidenced background slot.
- NO-EVIDENCE (not invented): right-click tile menu, exact
  download-progress look, exact default durations, drag-to-canvas,
  Combo+In/Out stacking, transition Apply-to-All, rotating
  category order/counts.

## Verification
Screenshots `audit/v146/` (captions-hits before/after at
1280/1366/1920, per-panel before/after, violations JSON/logs).
Regression tests `src/test/v146-tiles-look-2.test.ts`.
