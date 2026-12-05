# P3-PRO — Pro badge and download icon: consistent on every tile, driven by data

- **Phase:** 3 (Master Build Prompt Phase 3; COMPLETE PROJECT MAP §3 + §4.5–4.7)
- **Reference behaviour:** in CapCut Desktop, a tile that is premium shows a purple diamond (Pro) top-left, and a tile whose content downloads on first use shows a download arrow (↓) bottom-right. Observed in v15: Effects tiles ("Pro diamond top-left, download ↓ bottom-right", f012–f019), Transitions tiles (same, f020–f022), Stickers tiles (same, f001–f011), Filters tiles (CapCut #27: "Pro diamond top-left, download ↓ bottom-right"; Tools tiles: "Some Tools tiles carry a purple-diamond Pro badge (e.g. 4K)", Web check §3). Template cards show views + clip count + a ◆ Pro badge, and the hover popup shows "Use template" (teal) + "Edit more" (gray, Pro badge) — no download arrow was observed on template cards (v17).
- **Where it lives:** `pro` flag per entry in `src/data/*.json` (see `P3-DATA.md`); rendering in `src/components/EffectsPanel.tsx`, `TransitionsPanel.tsx`, `StickersPanel.tsx`, `FiltersPanel.tsx`, `TemplatesPanel.tsx`, `home/TemplatesPage.tsx`; the shared diamond is `ProDiamond` in `src/components/PanelShell.tsx` (purple pill with `IconPro` + "Pro", title "Included in this build — nothing is charged").

## Current state (v1.0.17) — what is inconsistent

| Panel | Pro diamond today | Download arrow today |
|---|---|---|
| Effects — Video tiles | NONE on any tile | ⭳ bottom-right, REAL (downloads the tile's PNG still) |
| Effects — Body "Pro" row | ALL tiles (category-level `isBodyPro`) | ⭳ bottom-right, REAL (PNG still) |
| Transitions | NONE — deliberate comment: "There is NO Pro badge — Vidora has no paid tier and every transition is included, so a Pro diamond would be misleading" | ⭳ bottom-right, REAL (downloads the mid-transition PNG still) |
| Stickers | ALL tiles when the CATEGORY is in `STICKER_PRO_NAV` (Vision Board, Pumpkin Spice) | ⭳ bottom-right, REAL (downloads the sticker SVG) |
| Filters — LUTs | Per-item `lut.pro` (Christmas looks) | ⭳ bottom-right, REAL (downloads the look as .cube) |
| Filters — Tools | NONE (text-only buttons) | NONE |
| Templates (Home + editor) | "Edit more" in the hover popup carries ◆ Pro on every card; Pro chip filters to the 8 featured | NONE on cards |

## Design (decided in research; implement exactly this)

1. **One mechanism:** every catalog entry carries `pro?: boolean` in its data file. Panels render `<ProDiamond />` (or the `pro` prop of the shared `PanelCard`) top-left when — and only when — the entry's `pro` is true. Category-level Pro (`isBodyPro`, `STICKER_PRO_NAV`, `n === 'Christmas'`) is DELETED and replaced by the per-item flag. The Pro nav item itself keeps its diamond (that is the nav, not a tile).
2. **Pro is display-only, everywhere.** Vidora has no paid tier and nothing is charged. The existing `PRO_NOTE` pattern stays: selecting a Pro row shows the honest note ("Included in this build — nothing is charged"). A Pro badge never blocks, never opens a paywall.
3. **Initial `pro` values — evidence-backed ONLY.** Nothing is guessed:
   - LUTs: keep the existing flags (Christmas looks `pro: true`).
   - Filter Tools: `4K` → `pro: true` (Web check §3 names it). The other 6 tools → `pro: false` (their Pro status is unverified — ASSUMED).
   - Effects Body "Pro" row: the entries in that row → `pro: true` (preserves current behaviour; the row IS the Pro row).
   - Stickers: entries in Vision Board / Pumpkin Spice rows → `pro: true` (v15: both rows carry "(Pro badge)"; preserves `STICKER_PRO_NAV` behaviour).
   - Templates: the 8 featured → `pro: true` (the Home Pro chip currently filters to `FEATURED_TEMPLATE_IDS`; preserves that behaviour).
   - Effects video rows + Transitions rows: `pro: false` by default. The v15 frames DO show diamonds on the visible Trending tiles, but at 640w the diamond cannot be attributed to individual tiles by name — so the exact per-item Pro set for these two catalogs is UNVERIFIED and stays ASSUMED (needs a higher-resolution CapCut check; Phase 9). The structural fix (per-item flag + rendering) is the Phase 3 deliverable; the values are corrected when evidence arrives. Do NOT set `pro: true` on all video effects / all transitions to "match the screenshot" — that would be inventing data.
4. **Download arrow — every downloadable item, bottom-right, REAL (not decorative):** Effects (PNG still) ✓ already, Transitions (PNG still) ✓ already, Stickers (SVG) ✓ already, Filters LUTs (.cube) ✓ already. Tools tiles: NO download arrow — tools are built-in, not downloadable content in CapCut (ASSUMED). Templates: NO download arrow on cards — none was observed on CapCut template cards (v17 shows views + clip count + Pro badge only; ASSUMED). GIPHY GIF tiles: no download arrow (they add to media via the + button; keep as-is).
5. **Transitions panel comment fix:** the "NO Pro badge" comment in `TransitionsPanel.tsx` is REVERSED by this card — the reason is CapCut evidence (v15 f020–f022: Pro diamond on transition tiles; GAP-05; justcreative.com: "Premium transitions are marked with a diamond"). Update the comment to say Pro diamonds are display-only and driven by the data flag.
6. **Positions (already correct everywhere, verify in Playwright):** Pro diamond top-left, download arrow bottom-right, + apply button bottom-left, favourite star top-right (hidden until hover). The tile must not shift when the badge appears.

## Interactions
Hover a tile → favourite star appears top-right (existing). Click a Pro tile → it applies exactly like a free tile (no paywall, no extra dialog). Click a Pro nav row → the honest `PRO_NOTE` appears above the grid (existing pattern). Click the download arrow → the real file downloads (PNG still / SVG / .cube) — the arrow is never decorative.

## States
No tile shows a Pro diamond unless its data entry says `pro: true`. No tile shows a download arrow unless the item is downloadable (effects / transitions / stickers / LUTs). A data entry with `pro: true` but no rendering in its panel is a bug — the Playwright script checks every panel's tiles against the data flags.

## Result
All five panels + the Templates hover popup render Pro diamonds and download arrows consistently from the data flags; the Transitions panel gains Pro diamonds (reversing its old no-Pro rule); the Tools tiles gain a Pro diamond on 4K only.

## Edge cases
- A tile with BOTH a Pro diamond (top-left) and a favourite star (top-right) must not overlap either — the star sits top-right, the diamond top-left (existing layout, verify at 1024px).
- The download button must stay clickable when the tile is disabled (no clip selected) only where the download does not need a clip — today the PNG/SVG/.cube downloads work without a clip; keep that.
- The "Edit more" ◆ Pro badge on template cards is unconditional in the popup (CapCut shows it on every card) — it is NOT driven by the per-template `pro` flag; the flag drives only the Pro chip filter.

## Evidence
v15 frames f001–f027 (viewed: frame_013 Effects, frame_021 Transitions — diamonds/arrows visible on the shown tiles, per-item attribution impossible at 640w) · `docs/reference/capcut/VIDEOS-2026-12-03.md` v15 section · WEB-CHECK-2026-11-25.md §3 (4K Pro) · justcreative.com ("Premium transitions are marked with a diamond") · capecutapks.com 2026 ("Premium packs … may carry a Pro badge") · MASTER-PROMPT.md GAP-01/04/05 · `src/components/PanelShell.tsx` (`ProDiamond`, `PanelCard`)

## Status
ASSUMED (design written, not yet implemented — implementation waits for the v1.0.17 push to land)
