# P3-CATS — CapCut-style categories: every catalog's rows aligned to CapCut Desktop

- **Phase:** 3 (Master Build Prompt Phase 3; Known Mistake #5 + the COMPLETE PROJECT MAP §3)
- **Reference behaviour:** each CapCut tab shows its own rows, in CapCut's order. Vidora's panels already show CapCut-style NAV lists in most tabs — but the ASSIGNMENT of items to rows is hard-coded in the panels with regex keyword filters, first-N/last-N slices, and switch statements over Vidora's own internal categories. Phase 3 moves the assignment INTO the data files: every entry carries its CapCut `rows`, and the panels render rows from data. Nothing about the assignment lives in panel code afterwards.
- **Where it lives:** row lists in `src/data/*.json` (see `P3-DATA.md`); panels `src/components/EffectsPanel.tsx`, `TransitionsPanel.tsx`, `StickersPanel.tsx`, `FiltersPanel.tsx`, `TemplatesPanel.tsx`, `home/TemplatesPage.tsx` render from data.

## CapCut rows (verified — strongest evidence first)

| Tab | CapCut rows (desktop, latest) | Sources |
|---|---|---|
| Effects — Video | Favorites / Trending, New Year, Classic, Magic cutout, NEW, Hits, Intro & Outro, Wild Pics, Party, Motion, 3D, Light, Edits | v15 f012–f019 (frames + analysis); Web check 2026-11-25 §2/§5; capcut.com effects guides (Trending, Classic, New, Hits, Retro, Wild Pics, Party, Motion, Light); analyticsinsight (same list) |
| Effects — Body | Trending, Pro, Clone, Glowing lines, Stroke | v15 f012–f019; Web check §2 (Body rows: Favorites, Trending, Pro, Hits, Clone, Glowing lines, Stroke, Hallucination, Superpowers, Role, Mood — desktop shows the 5-row subset; desktop wins) |
| Transitions | Favorites / Trending, Classic, NEW, Hits, B.Duck, Overlay, Light | v15 f020–f022; desktop #25 rail; Web check §4 (14 rows incl. Movement, 3D, Blur, Basic, Mask, Slide, Glitch, Distortion — desktop rail shows 7; desktop wins) |
| Stickers | Yours (Favorites) / Trending, Black Friday, Christmas, Vision Board (Pro), Classic, NEW, Plog, Cyber, Stylish, Food, Pumpkin Spice (Pro), Shapes / GIPHY (GIFs, Stickers) | v15 f001–f011; capecutapks 2026 guide (Trending, Emoji, HOT/GIFs, Decorations free; premium packs carry a Pro badge; GIPHY searchable in-panel); aifordigitalmarketing (Basic/Emoji/Meme/Text/GIFs-Giphy) |
| Filters | Favorites / Featured, Christmas (Pro), NEW, Hits, Life (Natural, Creamy, Digital, Mobile, Film, Sundown, Beach, Action, Early 2000s, Finish, Flash), Landscape, Portrait, Mono | v15 f023–f027 + v11/f001 (Life subs confirmed twice); capcut.com filter guide (Featured, New, Hits, Life, Photo Booth, Pet, Landscape, Movies, Mono, Portrait, Retro, Night, Alternative, Food); modpapa (same family) |
| Templates | Chips: For you, Pro, Daily life, Selfie, Velocity, AI, Lyrics, Relationship, Friendship, Family, Meme, School life, Travel, Anniversary, Fashion, Sports, Motivation | v17 (chips observed; Pro chip reloads the grid); Vidora already mirrors these chips — CapCut's exact template CATEGORY list (as opposed to chips) was never observed → ASSUMED |

## What changes per catalog

- **Effects (76):** delete `keywordFilter` + the first-12/last-12 slices + the `category === 'Light'/'Motion'` fallbacks from `EffectsPanel.tsx`. Each GLSL entry gets `rows.video: [...]` and `rows.body: [...]` in `glsl-effects.json`; each classic entry gets `rows.video: ["Classic"]` (+ any other row it genuinely belongs to — default: Classic only). Migration rule: run the CURRENT panel filters once and emit the resulting row lists into the JSON, then hand-review every row (the regex matches are the thing being replaced — a wrong regex match must not be baked into the data). Every effect must appear in at least one video row (loader enforces it); Body rows are a subset (an effect may appear in zero body rows).
- **Transitions (32):** delete `transitionNavFilter` from `TransitionsPanel.tsx`. Each entry gets `rows: [...]` in `transitions.json` — its home row + `"Trending"` where it belongs to the Trending slice. Migration rule: current mapping is Trending = first 12, Classic = Fade (5), NEW = Camera (7), Hits = Slide (6), B.Duck = Shape (6), Overlay = Wipe (5), Light = Pixel (3) — 5+6+5+6+7+3 = 32, each in exactly one home row. The internal `category` (Fade/Slide/…) is replaced by `rows`; check every usage of `TransitionCategory` before removing it (panel, store, tests) and keep it as a type alias if anything still imports it. The Web-only extended rows (Movement, 3D, Blur, Basic, Mask, Slide, Glitch, Distortion) are NOT added to the panel — desktop rail shows 7 rows; desktop wins. Recorded as ASSUMED for a future "View all".
- **Stickers (29 bases):** delete `stickerNavFilter` from `StickersPanel.tsx`. Each base design gets `rows: [...]` in `stickers.json` (assignment is per BASE, palettes inherit it). Migration rule: current mapping is Trending = Faces+Badges, Black Friday = Badges+Celebration, Christmas = Celebration+Nature, Vision Board = Symbols+Faces, Classic = Faces+Symbols, NEW = Celebration+Nature, Plog = Nature+Faces, Cyber = Symbols+Arrows, Stylish = Badges+Speech, Food = Nature+Celebration, Pumpkin Spice = Celebration+Badges, Shapes = Shapes. That mapping moves verbatim into data (it is the best current approximation of CapCut's rows); the seasonal rows (Black Friday, Christmas, Pumpkin Spice, Food) contain re-used generic designs, NOT seasonal art — that is a content gap for Phase 5, recorded in the card, not hidden. GIPHY Stickers = Faces/Shapes bases → `giphySticker: true` flag on those bases in data (replaces the panel's hard-coded category check).
- **Filters (39 LUTs + 7 tools):** `LUT_CATEGORIES` / `LIFE_SUBCATEGORIES` / `FEATURED_LUT_IDS` / `LANDSCAPE_LUT_IDS` / `PORTRAIT_LUT_IDS` move into `luts.json` as per-entry fields (`category`, `featured`, `landscape`, `portrait`). ADD the missing **Mono** row to the panel nav (CapCut rail has it; Vidora's `FILTER_NAV` lacks it) and map the mono looks to it (`vidora-mono`, `graphite`, `silver-mono`, `charcoal`). Tools keep their Tools group; their 7 entries move to `filter-tools.json` with `rows: ["Tools"]`.
- **Templates (46):** `TEMPLATE_CATEGORIES` (14 Vidora categories) + `FEATURED_TEMPLATE_IDS` move into `templates.json` as `category` + `featured: true` on the 8. CapCut's exact template category list is ASSUMED (only the chips were observed) — Vidora's 14 categories stay, and the gap is recorded for Phase 9.
- **Backgrounds / fonts / text presets / avatars:** no CapCut row alignment applies (their groupings are Vidora's own: Gradients/Patterns/Grain & Dust/Frames; Sans/Serif/Mono/Display/Handwriting; Titles/Subtitles/Effects; My avatars/Trending/Marketing). They move to JSON unchanged.

## Rules for the panels after Phase 3

- Row lists come from data. A row with zero items is OMITTED from the panel (CapCut never shows an empty row in any observed evidence) and the omission is listed as a Phase 5 content gap.
- No regex, slice, or switch in panel code may decide which items a row shows. Search, Favorites and the Trending slice are the only panel-side filters — and Trending itself is a data field (`rows` contains `"Trending"`), not a slice.
- The `PRO_NOTE` behaviour is unchanged: clicking a Pro nav item shows the honest note (see `P3-PRO.md`).

## Interactions
Open any tab → the sub-nav shows CapCut's rows in CapCut's order → each row shows exactly the items whose data lists that row. Search still searches name/category/description across the whole catalog. Favorites still filter by the local-storage favourite ids.

## States
A row that exists in data but has no items is omitted (not shown empty). A data entry with an empty `rows` array fails loudly at load (loader rule, see `P3-DATA.md`).

## Result
Effects, Transitions, Stickers, Filters, Templates panels render CapCut's rows from data; the panel code no longer contains any row-assignment logic; counts per row match the pre-move panel behaviour (verified by the Playwright script comparing row contents before/after at 1920).

## Edge cases
- An entry listed in a row that the panel does not render (e.g. a typo'd row name) → loader throws (unknown row).
- The "Trending" row for effects currently = first 12 GLSL: after the move it is the explicit `rows` field — the migration must preserve exactly those 12, verified by the snapshot test.
- Filters Mono row is NEW in the panel — its items are the 4 mono looks; the row must not be empty.

## Evidence
v15 frames f001–f027 + `docs/reference/capcut/VIDEOS-2026-12-03.md` v15 section · `docs/reference/capcut/WEB-CHECK-2026-11-25.md` §2/§3/§4 · capcut.com resource pages (effects / transitions / filters / stickers) · justcreative.com (transitions: diamond = premium) · capecutapks.com 2026 stickers guide · analyticsinsight.net (effects rows) · modpapa.com (filter rows) · MASTER-PROMPT.md §4.4–4.7, GAP-01/04/05

## Status
ASSUMED (design written, not yet implemented — implementation waits for the v1.0.17 push to land)
