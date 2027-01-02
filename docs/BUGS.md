# Vidora — Bugs Log (Rule 12.6, correction loop)

Every difference the self-audit finds goes here first, then gets
fixed, re-audited, and marked FIXED. If the user later writes "this
works differently in the reference", that report is the source of
truth: the behaviour card is updated, a failing test is added, the fix
is made, the audit is re-run, and the entry is logged here.

Format: `BUG-<n> | <phase> | <area> | status | summary`.

## Open

(none — see "Fixed" and "Deferred" below.)

## Fixed

- BUG-V150 | v1.0.50 | Observability/SLO + undo-first trash/version history | FIXED
  2027-01-02 — user approved ("kro") two Search Team notes. Local
  privacy-safe metrics (fixed labels, redaction, SLO 99/98/95,
  error budget + burn rate, Owner Panel health card, redacted
  export; single-device limit stated). Project delete/archive =
  soft-delete Trash 30 din + Undo toast, permanent delete only
  from Trash with specific confirmation, retention purge erases
  versions too; version history cap 20, restore = new current
  version, pre-restore snapshot kept. Record:
  `docs/behavior/P32-OBSERVABILITY-UNDO.md`.
- BUG-V148 | v1.0.48 | Search Team software points (7) | FIXED
  2026-12-30 — user approved ("ok karo"). Update transaction
  backup+health+restore, scaling/keyboard gate (0 violations
  1024–1920, audit/v148/), perf budgets measured (VM prod home
  5.4s/worst long task 1025ms vs 3s/200ms target — over budget on
  this 1.5-CPU VM, SBOM lazy-loaded), verified restore
  (checksum+counts), passkey device unlock (cross-device needs
  server), signed SBOM, AI kill switch/approval/hash-chained
  audit. Record: `docs/behavior/P30-SOFTWARE-POINTS.md`.

- BUG-V147 | v1.0.47 | Tiles same-same, bright previews | FIXED
  2026-12-16 — user "yaar abi bi same nhi hin", no screenshot, check
  yourself. Audit vs CapCut reference crops: geometry matched
  (panel/tile/cols/rail) but content was dark moody procedural vs
  CapCut bright high-key photos; download circle 33% of tile, heart
  at rest, black bordered sticker/caption tiles, two-line caption
  pill, explanatory paragraphs, Adjustment pills/teal-plus, cartoon
  AI avatars. Fix: original bright portrait/daylight preview
  renderer all panels, 20cqw download, hover-only heart, Captions
  star pair + one glow word on #2B2B2B, filled sticker tiles with
  mixed-category first screen, paragraphs/row-cards removed, rail
  Add adjustment + photo tile. Record:
  `docs/behavior/P29-TILES-SAME-SAME.md`, tests
  `src/test/v147-tiles-same-same.test.ts`, shots `audit/v147/`.

- BUG-V146 | v1.0.46 | Tiles look 2, all panels/categories | FIXED
  2026-12-15 — user PC screenshot Captions > Hits cropped "Your
  captio" + "sab ki tiles ko phir sy check karro ur jo galt lagy set
  karo". Root cause: tile width scales with viewport/display scaling
  (85px at 1280 CSS px) but caption/text preview font was fixed px;
  v1.0.45 verified only first category at 1920 where it fits. Audit
  every panel/category: 224 text-overflow violations at 1280 before
  (Captions all categories, Text some), zero after. Fix: cqw
  scale-to-fit preview text + download-clear padding, sticker
  artwork padded/contained, faster 160px previews with seeded colour
  placeholder. Record: `docs/behavior/P28-TILES-LOOK-2.md`, tests
  `src/test/v146-tiles-look-2.test.ts`, shots `audit/v146/`.

- BUG-V145 | v1.0.45 | Tiles look + behavior, all panels | FIXED
  2026-12-14 — user: "yaar apny tiles abi bi jis trha kaha tha wasi
  nhi bnai" + "Sab panels ki tiles" + try every tile (download/
  favourite/drag/plus) + which tile goes where. Audit: v1.0.41
  matched counts/names, not look (portrait recolored scenes, name/+
  inside tile, hint boxes, flat purple stickers, Text list rows,
  download icon saved files to PC, Transitions click applied).
  Fix: shared CapCutTile system + tileLibrary download state,
  distinct previews, click=preview library / click=apply inspector,
  drag scope (clip vs layer vs cut), filter/adjustment layers
  composited, heart favourites, Pro export banner. Record:
  `docs/behavior/P27-TILES-EXACT-2.md`, tests
  `src/test/v145-tiles-exact-2.test.ts`, shots `audit/v145/`.

- BUG-V144 | v1.0.44 | Updater/install click freeze | FIXED
  2026-12-14 — user PC report: one click on update/install did
  nothing visible, double-click froze Vexora "(Not Responding)".
  Causes: no single-instance lock (second Electron instance per
  double-click), no immediate busy feedback + no double-click guard
  in UpdatesPanel, updater state reset on panel remount,
  quitAndInstall synchronous before paint, synchronous Home card
  scene rendering (981 ms long task measured). Fixes + evidence:
  `docs/behavior/P26-UPDATE-CLICK-FIX.md`, tests
  `src/test/v144-update-click-fix.test.ts`. Real Windows
  install/quitAndInstall unverifiable on Linux — user PC test pending.

- BUG-CF-008 | CapCut-fix v1.0.1 | Asset manifest | FIXED
  2026-11-25 — `assets/manifest.json` was stale: it still listed 20
  caption presets after the Word category added 3 (word-pop,
  word-karaoke, word-bounce; `CAPTION_STYLE_PRESETS` = 23). The
  manifest is generated from the code, so it had silently drifted.
  Found by the Phase 5 audit port (its floor check still passed, so
  the drift was invisible to the suite). Fix: regenerated the
  manifest from the current library code (only the 3 Word entries
  added, nothing removed); `LICENSES/PROVENANCE.md`,
  `docs/behavior/N-CAPTIONPRESETS.md` and the PARITY.md caption row
  updated 20 → 23 to match.
- BUG-CF-009 | CapCut-fix v1.0.1 | Asset build script | FIXED
  2026-11-25 — `npm run build:assets` crashed under plain node:
  `src/lib/aiLibrary.ts` reads `import.meta.env.BASE_URL` at module
  load, but `import.meta.env` is undefined outside Vite/Vitest, so
  importing the library (via `assetLibrary.ts`) threw before the
  script did anything. Fix: optional-chain it
  (`import.meta.env?.BASE_URL ?? '/'`); the manifest regeneration
  above then ran clean. The app itself was unaffected (Vite always
  defines `import.meta.env`).
- BUG-CF-010 | CapCut-fix v1.0.1 | AI library in-editor add | FIXED
  2026-11-25 — Deleting the AI Library panel removed the only
  in-editor way to add the AI catalog to a timeline: the 100 AI
  music tracks, 100 AI SFX, 100 AI clips and 110 AI images could only
  be browsed on the dashboard Library page. The diff list's O3
  redistribution had promised them to the Audio tab / Media tab /
  Library page, but only the Library page half had landed. Fix:
  `src/lib/aiLibrary.ts` gained MediaItem builders
  (`aiMusicToMediaItem`, `aiSfxToMediaItem`, `aiClipToMediaItem`,
  `aiImageToMediaItem`); the Audio tab now has "AI music" and "AI
  sound effects" sections (play + "+" rows; music renders in-browser
  when the MP3 is absent) and the Media tab has "AI clips" and "AI
  images" sections (click a card to add); both honour the panel
  search and Favorites, and show an honest note when the library
  files are not in the install. New tests `src/test/aiLibrary.test.ts`
  (6 tests); Phase 6 audit gained 6 checks (AI music "+", AI clip
  card, AI image card) and now passes 15/15.
- BUG-CF-011 | CapCut-fix v1.0.2 | Effects applied-options below fold | FIXED
  2026-11-25 — Applying an effect looked like nothing happened: the
  "Applied effects" card rendered after the full tile grid, below the
  panel fold (rect y 836–938, panel visible area ends ~792;
  scrollHeight 838 vs clientHeight 680). Reproduced with Playwright
  (probe-d14b). Fix: the card now renders ABOVE the grid with
  scroll-into-view on apply (Blur card bottom 268 after apply);
  param-less GLSL effects note honestly "No additional settings —
  Intensity only". Same fix for the applied-filter card.
- BUG-CF-012 | CapCut-fix v1.0.2 | Effects applied to the wrong clip | FIXED
  2026-11-25 — User report: four effect tiles showed ✓ at once on a
  selected sticker and nothing visibly changed. Cause: `addEffect`
  applied to `selectedClipIds[0]` with no kind guard, so effects
  stacked silently on sticker/text clips, and the compositor's effect
  passes run only for video/image frames. Fix: tile click with a
  sticker/text/audio clip selected redirects to the topmost video clip
  under the playhead and says so; explicit drops on sticker/text clips
  are refused with a hint, never stacked. `addEffect` /
  `setBuiltinLut` / `setTransition` return a status
  (`applied | already | blocked | no-clip | redirected`).
- BUG-CF-013 | CapCut-fix v1.0.2 | No drag-and-drop / "+" apply | FIXED
  2026-11-25 — User report: in CapCut an effect applies by
  drag-and-drop onto the clip, and tiles have a "+" option — Vidora
  had neither (zero draggable handlers in the panels; tiles showed
  only a star). Fix: new `lib/panelDrag.ts` payload
  (`application/x-vidora-panel-drag`); effect/filter tiles drag onto
  timeline clips and the preview; transitions drag onto clip
  boundaries; stickers/text drag to add; every effect/filter/
  transition tile has a visible "+" apply button.
- BUG-CF-014 | CapCut-fix v1.0.2 | Template items piled on one track | FIXED
  2026-11-25 — Applying Bold Opening put all 3 items (background,
  text, sticker) on a single "Text 1" track, overlapping in time.
  Fix: `applyTemplate` now splits by kind — background → Video 1,
  text → Text 1, sticker/shape → new "Stickers 1" track (new
  `'sticker'` kind in `trackKindSchema`); manual sticker/shape/
  background adds use the same sticker track (`addClipToStickerTrack`).
  Phase 5 test updated to the 4-track Bold Opening.
- BUG-CF-015 | CapCut-fix v1.0.2 | First-frame race after template apply | FIXED
  2026-11-25 — A freshly applied template showed a black paused
  preview until the next state change: the first draw ran before a
  procedural SVG image finished loading (`stickerElementFor` returns
  null until complete) and nothing re-triggered the draw. Fix: a
  one-time `load` listener re-triggers the draw when the image
  arrives, guarded per-SVG so it cannot loop. Verified: paused t=0
  canvas non-black fraction 1.0 at 300 ms and 1500 ms after apply.
- BUG-CF-016 | CapCut-fix v1.0.2 | Manual sticker adds on Text 1 | FIXED
  2026-11-25 — `addStickerClip` called `addClipToTextTrack`, so a
  sticker added by hand showed as "S." on the Text 1 track (seen in
  the user's screenshot). Fix: stickers/shapes/backgrounds now land
  on "Stickers N" tracks; the store's `addTrack` maps `'sticker'` →
  `'Stickers'` for the name.
- BUG-CF-017 | CapCut-fix v1.0.2 | Flat / letter tile thumbnails | FIXED
  2026-11-25 — User report: filter tiles were flat gradients and
  transition tiles a single big letter; CapCut's are real photo
  thumbnails (#25). Fix: filter tiles render a sample photo with the
  LUT actually applied (per-pixel, `lib/tileThumbs.ts`); transition
  tiles render a real mid-transition still via the existing transition
  engine. Download icons are real (`.cube` LUT / PNG still); no Pro
  badge — Vidora has no paid tier.
- BUG-CF-018 | CapCut-fix v1.0.2 | Template thumbnails blank | FIXED
  2026-11-25 — Found by the final self-audit: the editor Templates
  panel drew a slot-diagram SVG (black for templates with no media
  slots) and the dashboard page used a flat per-category gradient.
  Fix: new shared `src/components/TemplateThumb.tsx` renders each
  template's real first frame (procedural background + title text in
  its preset fill + sticker/shape at its position) in both places;
  `resolveSticker` (base design id → first palette variant) exported
  from `lib/templates.ts`.
- BUG-CF-019 | CapCut-fix v1.0.2 | Empty preview drew slate text | FIXED
  2026-11-25 — Found by the coordinator's final comparison: the empty
  preview canvas drew the project name + "Import media and add it to
  the timeline to preview it here." CapCut's empty preview is plain
  dark. Fix: the no-clip branch in `renderFrame.ts` draws nothing
  (captions still draw). Verified: 0 non-black pixels in the canvas
  centre sample.
- BUG-CF-020 | CapCut-fix v1.0.2 | Effects grid hidden with no clip | FIXED
  2026-11-25 — Found by the final self-audit: the whole Effects grid
  lived inside `{clip && …}`, so opening the panel with no clip
  selected showed only "Select a clip…" and no library — unlike
  Filters/Transitions/Stickers, which are always browsable. Fix: the
  grid always renders; tiles are disabled until a clip is selected,
  with an honest hint.
- BUG-CF-021 | CapCut-fix v1.0.2 | Import box overflow at 1280 | FIXED
  2026-11-25 — At 1280×800 the Import box stuck 175px past the
  410px left column. Root cause was not MediaBrowser (its button was
  already `w-full`) but `PanelShell.tsx`'s fixed `w-[400px]` content
  column. Fix: fluid `min-w-0 w-full flex-1 max-w-[400px]`; Import
  right edge 397 inside the 410 column at 1280, unchanged 400px at
  1920.
- BUG-CF-022 | CapCut-fix v1.0.2 | Audit harness stale selectors | FIXED
  2026-11-25 — Harness, not app: Phase 5/6/7 scripts used the stale
  `div.w-[610px]` left-column selector (now `min(610px,32vw)`); Phase
  5's manifest expectation was stale at 1099 (real total 1102 —
  caption presets grew 20 → 23 in v1.0.1) and its transition/music
  counters predated the "+" / download buttons and the AI sections
  sharing the Audio row component. All updated to count the right
  things; Phase 5 audit passes 39/39 again.
- BUG-CF-023 | CapCut-fix v1.0.3 | HelpCenter "What's new" stale | FIXED
  2026-11-25 — The Help Center still said "What's new in v1.0.1"
  after v1.0.2 shipped. Fix: the heading now says v1.0.2 and lists
  the D1–D16 fixes in plain words (`HelpCenter.tsx`).
- BUG-CF-024 | CapCut-fix v1.0.3 | Transitions "Pals" is not a CapCut category | FIXED
  2026-11-25 — Vidora's Transitions nav had a "Pals" category. The
  CapCut Web check (§4) lists 14 real categories with no Pals, and
  desktop screenshot #25's rail has no Pals either. Fix: "Pals"
  removed from `TRANSITION_NAV` and its filter case; the 'Shape'
  family stays reachable via search + Trending.
- BUG-CF-025 | CapCut-fix v1.0.3 | Filters Tools opened a dialog instead of applying | FIXED
  2026-11-25 — Clicking a Filters Tools item (Enhance, 4K, HD Upscale,
  Quality Restoration, Night-view Color, HD Cam 2, HD Pet) opened the
  AI-tools overlay. CapCut Web (§3) applies on a single click: marker
  above the clip at the playhead, preview changes, Basic panel with
  ONLY an Intensity slider. Fix: each tool is now a clip effect
  (`tool-*` in `lib/effects.ts`, CSS lift, Intensity only) applied
  directly to the selected video clip, with an "Applied tools" card
  (Intensity slider + Remove) above the grid. Documented divergence:
  Web's marker segment on a track above the clip is not reproduced —
  Vidora applies to the whole clip (clip-level effects).
- BUG-CF-026 | CapCut-fix v1.0.3 | Tiles were wide strips, not ~70px squares | FIXED
  2026-11-25 — CapCut Web tiles are square ~70×70 photo thumbnails;
  Vidora's effect/filter/transition tiles were 184×56 wide strips.
  Fix: all three grids are `repeat(auto-fill, minmax(68px, 1fr))`
  with square thumbnails (~70px at 1920, 2 columns on narrow panels).
  Note: desktop #25/#27 show larger 2-column tiles — this round
  follows the Web measurement per the task.
- BUG-CF-027 | CapCut-fix v1.0.3 | "CC" button in the preview toolbar is not CapCut's | FIXED
  2026-11-25 — Vidora's floating preview toolbar had a "CC" button.
  CapCut Web has no CC around the preview (§1), and CapCut desktop
  doesn't either — v09 frame_010 (clip selected) shows a clean preview
  with no floating pill and no CC, and none of the 30 desktop
  screenshots shows one. Fix: the CC button is removed; Captions stay
  in the left tab rail.
- BUG-CF-033 | CapCut-fix v1.0.5 | Dashboard template cards are black/empty (no preview, no title) | FIXED
  2026-11-26 — The user's own live screenshot S1 showed all 5 cards as
  black rectangles (only the Featured badge + counts strip visible).
  Root cause: `TemplateThumb`'s root div had BOTH `relative` (its own
  className) and `absolute inset-0` (passed by the dashboard callers) —
  Tailwind's `relative` wins the cascade, so the div was
  `position: relative` with ZERO height (every child absolutely
  positioned) and `overflow-hidden` clipped everything. The background
  SVG data-URI imgs DID load (naturalWidth 320) and the title spans
  existed — they were just invisible. Fix: the component root no
  longer hard-codes `relative` (`overflow-hidden ${className}` —
  positioning comes from callers only); `TemplatesPanel.tsx:212` now
  passes `relative` explicitly. Verified by
  `audit/capcut-fix/v105/verify.mjs` (thumbs 300×534, position
  absolute, bg imgs loaded, titles visible) + `pixel-check.py` (PIL
  sampling of each thumb: Bold Opening 100% non-black, Minimal Intro
  100%, Neon Intro 96.4%, Retro Intro 89.9%, Sunset Intro 5.2% — a
  dark slot template, orange sun + "SUNSET" text visible). Editor
  Templates panel thumbs fixed by the same change (358×201).
- BUG-CF-034 | CapCut-fix v1.0.5 | S2 preview canvas looks small (250×141) | PROBE ARTIFACT — NOT AN APP BUG
  2026-11-26 — S2's canvas measured 250×141 px (PIL). Recomputed
  honestly: the screenshot is at 150% browser zoom (tab rail shows
  ~4.5 tabs with "Effe" cut off, exactly as a 150% emulation shows)
  and her Chrome window's app area is ~825 physical px tall (top bar
  y≈185 to timeline bottom y≈1010), i.e. 550 CSS at 150% — which
  leaves a 94 px-high fit area, so the correct contain-fit is 167×94
  CSS = 250×141 physical, exactly what S2 shows. Locally the canvas
  fills its container at both zooms (756×424 at 100% against 758×624
  available; 206×115 at an emulated 150% short window against 480×117
  available). At 100% zoom it matches CapCut #04's big preview. The
  user-facing fix is Ctrl+0 for 100% zoom — no 16:9 sizing change was
  needed. (The fit computation itself WAS incomplete — see the
  BUG-CF-030 v1.0.5 note below.)
- BUG-CF-035 | CapCut-fix v1.0.5 | Tab rail shows fewer tabs than CapCut #04 | FIXED
  2026-11-26 — Vidora always rendered a disabled left chevron,
  wasting 24 px; CapCut #04 has NO left chevron until scrolled and
  ~75 px spacing, showing ~7.5 tabs ("Fi" ~25–35 px visible). Fix:
  chevrons in `LeftTabs.tsx` now render only when `canLeft` /
  `canRight`. Verified: Media…Captions fully visible (80 px each) +
  Filters peeking 25 px, no left chevron until scrolled, right
  chevron present.
- BUG-CF-036 | CapCut-fix v1.0.5 | Top-bar Pro button is a purple star button, CapCut's is gray with a lavender ◆ | FIXED
  2026-11-26 — CapCut #04 DOES have a Pro button, sampled with PIL:
  bg #4F4F4F (79,79,79), white "Pro" text, lavender ◆ diamond
  (~#997BFF, e.g. rgb(153,123,255)). Vidora's was a purple-outline
  button with a STAR glyph. Fix: `IconPro` in `icons.tsx` is now the
  diamond path (`M12 2 L22 12 L12 22 L2 12 Z` — fixes the TopBar
  button, the `PanelShell` PanelCard badge and the `AIAvatarPanel`
  badge at once); the top-bar button is `bg-[#4F4F4F] text-white
  hover:bg-[#5A5A5A]` with the icon in `text-[#A78BFA]`; the PanelCard
  and AI-avatar badges now read "◆ Pro" (text added) like CapCut
  #25/#27. Verified: computed bg rgb(79,79,79), white text, path
  starts "M12 2"; the hover popup "Edit more" carries the ◆ Pro
  badge.
- BUG-CF-037 | CapCut-fix v1.0.6 | Video Studio hero images broken on the live site (3 empty frames + broken-image icons) | FIXED
  2026-11-26 — Found during the v1.0.5 live check: on the live Pages
  site the three hero images behind "VIDORA VIDEO 2.5" all failed to
  load. Root cause: `withBase` was applied TWICE — once in
  `baseEntries` (`src/lib/aiLibrary.ts`, which bases every manifest
  entry's file/poster at module load) and again at the call sites
  (`AIStudios.tsx` ×9, `LibraryPage.tsx` ×2). Locally the deploy base
  is '/', so the second application is a no-op and nothing looks
  wrong; on GitHub Pages the base is '/vidora/', so the second
  application produced '/vidora/vidora/ai-library/...' — a 404 (the
  server answers with its HTML error page, which an <img> cannot
  decode, hence the broken-image icon). The poster files themselves
  are fine (valid JPEGs, 1920×1080, present in `public/` and
  `dist/`). Fix: `withBase` is now idempotent — a path that already
  starts with the deploy base passes through untouched. The same
  one-line fix repairs every AI-studio/library image on the live
  site (Inspiration, Design, Explore, Create, Canvas, Marketing,
  Library), all of which double-applied it. Verified by
  `audit/capcut-fix/v106/verify.mjs` (12/12 PASS) against a
  Pages-faithful static server (dist/ mounted under /vidora/, built
  with VITE_BASE=/vidora/): hero 3/3 loaded (naturalWidth 1920),
  srcs single-based, 0 broken imgs across all studio views + Library
  (304 imgs total), 0 page errors; dev-server hero check 3/3 at
  1920×1080. Regression test in `src/test/pages.test.ts` pins the
  idempotency (fails on the old code with '/vidora/vidora/...',
  passes on the fix).
- BUG-CF-038 | CapCut-fix v1.0.7 | Tab rail shows too few tabs on narrow screens / active tab hidden off-screen | FIXED
  2026-11-26 — User request: the app must look right on every screen
  automatically (her screenshots were at 150% zoom = CSS 1280×720).
  Baseline (`audit/capcut-fix/v107/baseline/baseline.mjs`): at 1280
  CSS px the rail showed 4 tabs + a cut-off "Effe" (80 px buttons in
  a 410 px column); at 1024, 3 tabs + a peeking "Stickers". Worse,
  the ACTIVE tab could sit hidden off-screen with no visible
  highlight — her S2 screenshot showed Captions active while the
  rail showed Media..Effects. Fix: tab buttons are fluid —
  `clamp(60px,5vw,80px)` in `LeftTabs.tsx` — exactly 80 px at 1920
  (CapCut #04: 7 tabs + "Fi" + ">"), 64 px at 1280 (6 tabs fully
  visible), 60 px at 1024 (5 tabs); labels are 10 px below 1440 px
  viewports; and the active tab scrolls itself into view on every
  change (`scrollIntoView`, `inline: 'nearest'`). Verified in
  `audit/capcut-fix/v107/verify.mjs` (80/80 PASS): 7 / 6 / 6 / 6 / 5
  fully visible tabs at 1920 / 150% / 1366 / 1280 / 1024, and the
  AI-avatar tab scrolls fully into view at every size.
- BUG-CF-039 | CapCut-fix v1.0.7 | Panel content squeezes card tiles to ~55–80 px slivers on narrow screens | FIXED
  2026-11-26 — Baseline: at 1280 CSS px the panel content column was
  225 px (143 px at 1024) because the sub-nav was a fixed 185 px, so
  2-column card grids squeezed tiles to ~55–80 px. Fix: the sub-nav
  is fluid — `clamp(120px,10vw,185px)` in `PanelShell.tsx` — exactly
  185 px at 1920, 128 px at 1280, 120 px at 1024 (content 208 px at
  1024, was 143 px); and the content column is a CSS container
  (`.panel-content`, `container-type: inline-size` in
  `src/index.css`) whose two-column card grids collapse to one wide
  column when narrow — Effects/Filters/Transitions tiles are 183 px
  wide at 1024 instead of ~79 px. Only two-column card grids
  collapse (selector covers both `grid-cols-2` and the arbitrary
  `grid-cols-[repeat(2,minmax(0,130px))]`); the Stickers 5-column
  shape picker and Audio 3-column category buttons keep their
  columns. Threshold lesson: container queries measure the
  CONTENT-BOX width (clientWidth minus the 24 px p-3 padding), so the
  first threshold (260 px) wrongly collapsed the 1280 tiles
  (content-box 257 px); the threshold is now 240 px (≈264 px
  clientWidth, viewports narrower than ~1200 CSS px). Verified in
  `verify.mjs`: tiles 130 px 2-col at 1920, 116 px 2-col at 1280,
  183 px 1-col at 1024.
- BUG-CF-040 | CapCut-fix v1.0.7 | Fixed 288 px timeline eats the preview on short screens | FIXED
  2026-11-26 — The timeline was a fixed `h-72` (288 px) at every
  viewport height, so on a 720 px-tall screen the middle row had only
  384 px left. Fix: `h-[clamp(200px,26.7vh,288px)]` in
  `TimelineShell.tsx` — exactly 288 px at 1080 px viewport height
  (CapCut), 200 px on 720 px-tall screens. Verified in `verify.mjs`:
  timeline 288 / 200 / 205 / 200 / 205 px at 1920 / 150% / 1366 /
  1280 / 1024, toolbar + empty box visible at every size. Side
  benefit: the Details panel no longer needs its 3 px of internal
  scroll at 1280×720 (baseline showed scrollHeight 387 vs
  clientHeight 384).
- BUG-CF-041 | CapCut-fix v1.0.7 | AI tools overlay + Shortcuts dialog can run off-screen on narrow/short screens | FIXED
  2026-11-26 — The AI tools overlay was fixed at `right-[540px]
  w-[480px]` (left edge at 4 px on a 1024 px-wide screen), and the
  Shortcuts dialog (~900 px tall list) had no scroll container, so it
  overflowed viewports shorter than itself. Fix: the overlay is fluid
  — `right-[clamp(16px,28vw,540px)] w-[min(480px,calc(100vw-32px))]`
  in `App.tsx` (540 px at 1920, hugging the Details panel); the
  Shortcuts and Feature-usage dialogs now cap at `max-h-[85vh]` with
  their own scroll. Export already scrolled in its overlay; Help
  Center and Settings already capped at 85vh. Verified in
  `verify.mjs`: the Shortcuts dialog opens and fits (scrolling
  inside) at 720 px height.
- BUG-CF-042 | CapCut-fix v1.0.7 | Dashboard sidebar fixed 290 px + px-8 padding squeeze narrow screens | FIXED
  2026-11-26 — The dashboard sidebar was a fixed 290 px and the main
  content had px-8 padding at every width. Fix: sidebar
  `clamp(232px,22vw,290px)` in `Dashboard.tsx` — exactly 290 px at
  1920, 232 px at 1024; main padding px-4 below xl, px-8 at 1280+
  (exactly as before at 1920). Templates/projects grids were already
  responsive (sm/lg/xl breakpoints: 5 cols → 4 at 1024). Verified in
  `verify.mjs`: no horizontal overflow on the dashboard or Templates
  page at any size, cards never cut off at the right edge.
- BUG-CF-043 | CapCut-fix v1.0.8 | Tab rail clips a label mid-word after scrolling right ("Template") | FIXED
  2026-11-26 — Live check of v1.0.7: after one ">" click the last tab
  read "Template" (final "s" cut off). Reproduced locally
  (`audit/capcut-fix/v108/repro.mjs`, 1920×1080/100%): the ">" step
  was a fixed 220 px (2.75 tabs), so one click landed at scrollLeft
  220 and "Templates" showed 48/54 px of its label; the raw max
  scroll (295) is not tab-aligned either, so at full-right "Stickers"
  showed a 6 px fragment; and the chevrons' 24 px of layout space
  flips clientWidth 585↔561 mid-scroll. Fix (`LeftTabs.tsx`, new
  `src/lib/tabRail.ts`): CSS scroll-snap (mandatory, align start) so
  any scroll settles on a tab boundary; chevron steps of exactly 3
  tabs; a measured end spacer (25 px at 1920, 4 px at 1024) so max
  scroll IS a tab boundary; chevron visibility judged against that
  aligned max; active tab revealed with a tab-aligned scrollTo
  instead of the old nearest-scroll (which stopped 21 px short at
  1366 once the left chevron shrank the viewport). Verified in
  `audit/capcut-fix/v108/verify.mjs` (37/37 PASS, 0 page errors):
  full-right clean at all 5 sizes (AI avatar fully visible, right
  chevron gone), one-click clean at 1920 (scrollLeft 240, Templates
  54/54), initial tab counts unchanged (7/6/6/6/5). Known residual,
  measured: after the FIRST ">" click at 150%/1366/1280/1024 one
  label still clips ("Adjustment" 35–39/53 px, "Filters" 23/28 px at
  1024) — the viewport remainder (40–47 px with both chevrons) lands
  inside a label there; the 2nd click (full-right) is clean
  everywhere. Needs a geometry change (viewport-dividing tab widths
  or a paged rail) — follow-up, not silently redesigned here.
  v1.0.8 COMPLETION (same version — residual CLOSED): stepping alone
  cannot fix the remainder (at any tab-aligned scrollLeft the right
  edge shows exactly (railWidth − 48) mod tabWidth of the next tab,
  whatever the step), so the geometry changed — the tab width is now
  measured so it divides the viewport, tabWidth = (railWidth − 48) /
  pageTabs (80.14 / 64.69 / 60.10 / 55.73 px at 1920/1366/1280/1024;
  pageTabs = the v1.0.7 counts 7/6/6/6/5, unchanged), and the
  chevrons step exactly one page per click (`src/lib/tabRail.ts`:
  `clampTabWidth`, `initialFullTabs`, `dividingTabWidth`;
  `LeftTabs.tsx` measures in `useLayoutEffect`, clamp class stays as
  the pre-measure fallback). The both-chevrons viewport now holds
  exactly pageTabs whole tabs (remainder 0) at every rest position;
  the initial peek is exactly 24 px (Filters 0.6 px of label at
  1920, Captions 12–14 px at 1366/1280/150%, Transitions ~21 px at
  1024 — each a prefix of its label, the CapCut #04 hint). The
  completion also fixed a pre-existing truncation the first-pass
  verify missed: at 1024 "Adjustment" rendered as "Adjustmen…"
  (span scrollWidth 53 > clientWidth 52) even when fully visible —
  the button padding is now responsive (px-0 < 1100 px, px-0.5 <
  1440 px, px-1 above). Verified in
  `audit/capcut-fix/v108/verify-paged.mjs`: 183/183 PASS, 0 page
  errors — every rest position walked at all 5 sizes (initial, each
  ">" to the end, each "<" back to 0, AI avatar, back to Media,
  explicit full-right): zero clipped labels, zero truncated label
  text, zero partial tabs at any non-initial position, every rest
  scrollLeft a multiple of the tab width (1920: 0 → 320 → 0; 1024:
  0 → 279 → 335 → 56 → 0), full-right clean everywhere, 1920
  regression unchanged. Tests: `v108-rail.test.ts` +12 (419 suite).
  `verify.mjs` is superseded (its width expectations encode the old
  clamp widths) and stays as the first-pass record.
- BUG-CF-044 | CapCut-fix v1.0.9 | Template hover preview is ~2x the card and its buttons run off the viewport | FIXED
  2026-11-26 — User report (live site, hovering "Retro Intro"): in
  CapCut the card does NOT get this big on hover. Her screenshot:
  popup ~510×830 px over a ~250×420 px card, neighbours' titles cut
  to "NEO" / "NSET", buttons invisible below the fold. CapCut truth,
  measured on #06 (visual grounding): card image ~253 px, popup image
  ~321 px (ratio ~1.27x), popup vertically CENTRED on the card
  (centres y 559 vs 562), buttons ~12 px beneath the image, ending at
  y 891 inside the viewport. Vidora baseline
  (`audit/capcut-fix/v109/baseline.mjs`): FIXED 360 px popup, aligned
  to the card top — ratio 1.20x at 1920 (buttons visible) but 2.07x
  at the user's 150% zoom (card 174 px), popup bottom 918 vs viewport
  720, buttons 198 px off-screen. Fix (`TemplatesPage.tsx`, new
  `src/lib/templateHover.ts`): popup = 125% of the card width,
  centred on the card both ways, whole unit clamped inside the
  viewport (8 px margin), re-measured on scroll/resize while open.
  Second-pass fix inside the fix: the vertical clamp first used an
  arithmetic 44 px buttons row and missed by 12 px at 1024 (row-2
  popup bottom 780 > 768) because the buttons wrap to two lines at
  narrow widths (56 px tall) — the clamp now reads the MEASURED
  `offsetHeight`, and narrow popups (< 280 px) get compact
  single-line buttons (13 px, 8×12 px padding; new optional `style`
  prop on `TealButton`/`GrayButton`). Verified in
  `audit/capcut-fix/v109/verify.mjs`: 157/157 PASS, 0 page errors —
  all 5 sizes, all 5 first-row templates + one row-2 template per
  size: ratio 1.25x everywhere, popup + both buttons fully inside the
  viewport, buttons single-line, neighbour titles ≥ 88% visible,
  1920 regression unchanged. Tests: `v109-hover.test.ts` (8); suite
  427.
- BUG-CF-046 | CapCut-fix v1.0.12 | Preview click does not select the clicked element's timeline clip | FIXED
  2026-12-03 — User (Neon Intro applied): clicking the lightning-bolt
  sticker in the preview did nothing — no hit-testing existed; the
  default move tool ignored canvas pointerdown. CapCut behaviour:
  clicking a canvas element selects its timeline clip. Fix: new
  `src/lib/previewHitTest.ts` (`hitTestPreview`, `clipFrameRect`,
  `visibleClipRects`) mirrors the compositor exactly (keyframes, in/out
  + loop animation, motion tracking, split/pip layouts, text measure,
  sticker/video/image rects, reverse draw order, rotated-rect test);
  `PreviewArea.tsx` hit-tests on pointerdown, selects clip + track,
  and draws a teal selection box with corner handles; empty space
  deselects. Tests: `src/test/v112-preview.test.ts` (7).
- BUG-CF-047 | CapCut-fix v1.0.12 | Preview drag does not move the selected element | FIXED
  2026-12-03 — Same user report: dragging the sticker on the video did
  nothing; positionX/Y were only editable in the inspector. Fix: the
  canvas drag in `PreviewArea.tsx` moves the selected clip live
  (normalised delta x100, clamped to [-75, 75], 2 decimals) via the new
  store action `moveSelectedClipPosition` (transient, no undo entry per
  pointer-move; one `snapshot()` on first move past 3 CSS px, so one
  undo undoes the whole drag). Cursor becomes `move` over an element.
  Tests: `src/test/v112-preview.test.ts` (7).
- BUG-CF-048 | CapCut-fix v1.0.12 | Timeline clip drag along its track | VERIFIED (no fix needed)
  2026-12-03 — Same user report ("video par vi agy pichy drag and drop
  kar sakon"). The move mode already existed in `TimelineShell.tsx`
  (`onClipPointerDown` mode 'move' -> `moveSelected(snap(...))`,
  `snapshot()` at drag start, transient `applyProject(next, false)`).
  Verified by Playwright in `audit/capcut-fix/v112/verify.mjs`: dragging
  a timeline clip changes its start / left px; no code change.
- BUG-CF-049 | CapCut-fix v1.0.12 | Tab rail active tab has a teal underline bar | FIXED
  2026-12-03 — User screenshot 1. CapCut #04: active tab = teal
  icon+label, NO underline. Vidora's active tab had
  `border-b-2 border-[#00D9D9]`. Fix: underline removed in
  `LeftTabs.tsx`; active = teal text only. Tests: v108-rail updated.
- BUG-CF-050 | CapCut-fix v1.0.12 | Tab rail shows 6 tabs + "Cap" at 150% | FIXED
  2026-12-03 — User screenshot 1; CapCut #04 shows 7 whole tabs +
  Filters peek "Fi" + chevron at 1920, pitch ~77px (~4.0vw). Vidora
  pitch was ~93px (clamp 60px,5vw,80px) so only 6 tabs + "Cap" fit at
  150% (CSS 1280x720). Fix: `clampTabWidth` -> `min(80, max(48,
  vw*0.04))` and the tab class `w-[clamp(48px,4vw,80px)]`, responsive
  label sizes (8px below 1100px, 9px to 1440px, 11px above, px-0 below
  1440px so "Adjustment" fits). Page counts now 7/7/7/6 at
  1920/1366/1280/1024. Tests: `v108-rail.test.ts` updated (30).
- BUG-CF-051 | CapCut-fix v1.0.12 | Rail chevron is a plain ">" | FIXED
  2026-12-03 — CapCut: chevrons sit in small rounded-square buttons.
  Fix: 24px rounded squares (`rounded-md bg-[#242424]`, vertically
  centred) in `LeftTabs.tsx`; CHEVRON_W unchanged so geometry holds.
- BUG-CF-052 | CapCut-fix v1.0.12 | Transitions search placeholder truncated at 150% | FIXED
  2026-12-03 — User screenshot 2: "People are searching transitio"
  (final "s" cut) at 150%. The filter funnel button beside the input
  stole width. Fix: the funnel is removed on Transitions (CF-055), so
  the input widens and the placeholder fits; verified by screenshot
  in `audit/capcut-fix/v112/verify.mjs` (scrollWidth does not measure
  placeholder overflow — the screenshot is the truth).
- BUG-CF-053 | CapCut-fix v1.0.12 | Instruction paragraphs under panel headings | FIXED
  2026-12-03 — Transitions ("Click a tile or its + ..."), Effects,
  Filters ("Click a tile or its + to apply it ..."), Stickers ("Click a
  sticker (or its +) ..."). CapCut #22/#23/#25/#27 have no such text.
  Fix: all four paragraphs removed.
- BUG-CF-054 | CapCut-fix v1.0.12 | "Select a clip on the timeline..." hint lines | FIXED
  2026-12-03 — Effects and Filters showed the hint when no clip was
  selected. CapCut has no such line. Fix: both removed (the
  contextual "can't show effects" notice on a non-video clip stays —
  it is feedback, not a hint).
- BUG-CF-055 | CapCut-fix v1.0.12 | Filter funnel button on Transitions/Effects search | FIXED
  2026-12-03 — CapCut #23/#25: search is full width with NO filter
  button (the funnel appears only on Stickers/Captions/Filters).
  `PanelSearch` always rendered one. Fix: new `showFilter` prop
  (default true); Transitions + Effects pass `showFilter={false}`.
- BUG-CF-056 | CapCut-fix v1.0.12 | Tile star always visible | FIXED
  2026-12-03 — Transitions/Effects/Filters/Stickers tiles showed a
  star at top-right on every tile; CapCut has NO star on those tiles
  (star only on Captions tiles, bottom-right). Fix: the star is
  hidden until hover (`opacity-0 group-hover:opacity-100
  focus-visible:opacity-100`, tile container gains `group`); a
  favourited (gold) star stays visible. The favourite function is
  unchanged.
- BUG-CF-057 | CapCut-fix v1.0.12 | Panel tiles too wide at 150% | FIXED
  2026-12-03 — Vidora tiles were fixed 130 CSS px; at 150% that is
  ~50% wider than CapCut's (~87 CSS px — CapCut is a native app, its
  130 px tiles shrink with the display scale). Fix: all 2-col tile
  grids use `repeat(2,minmax(0,clamp(72px,6.8vw,130px)))` — 130px at
  1920, ~87px at 1280 CSS, floor 72px. Applied to Transitions,
  Effects, Filters, Stickers, Captions, Text grids and the shared
  `CardGrid` in `PanelShell.tsx`.
- BUG-CF-058 | CapCut-fix v1.0.12 | Templates grid drops to 4 columns at ~1265 layout width | FIXED
  2026-12-03 — Her EXE (classic 15px scrollbar, layout ~1265px) fell
  below Tailwind's `xl:` 1280px breakpoint, so the grid showed 4
  columns of ~223 CSS px cards and the popup could not centre
  (CF-059). First fix (`min-[1200px]:grid-cols-5`) did NOT work: in
  Tailwind v4 the arbitrary variant sorts BEFORE the named `lg:`
  breakpoint in the stylesheet, so `lg:grid-cols-4` (later in the
  sheet, same specificity) won at every width — the grid stayed 4
  columns at 1920, caught by `audit/capcut-fix/v112/verify.mjs`.
  Real fix: plain CSS in `src/index.css` — `.tpl-grid-5` under
  `@media (min-width: 1200px)` (repeat(5, minmax(0, 1fr)), 28px
  column gap); unlayered author CSS beats Tailwind's layered
  utilities. Tests: `v110-titles.test.ts` + `v112-parity.test.ts`.
- BUG-CF-059 | CapCut-fix v1.0.12 | Hover popup not vertically centred at 150% | FIXED
  2026-12-03 — User screenshot 3: popup centre 367 CSS vs card centre
  460 CSS (~93px up). Root cause: the unit (~540 CSS tall) could not
  centre in her ~672 CSS viewport, so the clamp shoved it up. Fix:
  `hoverPopupGeometry()` now SHRINKS the popup to fit centred
  (widest centred unit = 2x the smaller distance from the card centre
  to a viewport edge; floor 0.9x the card width, below which the clamp
  takes over with a bounded shift). Her case now renders 204.75px wide
  with its centre exactly on the card centre. Tests:
  `v109-hover.test.ts` (+2 CF-059 cases).
- BUG-CF-060 | CapCut-fix v1.0.12 | Templates grid-card star | NOT A BUG (investigated)
  2026-12-03 — The star at `TemplatesPage.tsx:347` sits INSIDE the
  hover popup (bottom-right of the popup image, next to "00:05, 3"),
  exactly where CapCut #06 puts it. The grid cards themselves have no
  star. No change.
- BUG-CF-061 | CapCut-fix v1.0.12 | Editor Templates tab dropdowns truncated on one row | FIXED
  2026-12-03 — "Clips No l" + "Duration" squeezed on one row; CapCut
  #29 wraps them to two rows. Fix: the dropdown row is now `flex
  flex-wrap` in `TemplatesPanel.tsx` — and each label got
  `min-w-[160px]`, because the `flex-1 min-w-0` labels just shrank to
  fit one row instead of wrapping (caught by
  `audit/capcut-fix/v112/verify.mjs`: all three labels sat at top 162).
  Now 1920 wraps 2+1 like CapCut #29 and 150% stacks them one per
  row, never truncated.
- BUG-CF-062 | CapCut-fix v1.0.12 | Editor Templates tab: instruction paragraph, card star, dead Favorites row | FIXED
  2026-12-03 — CapCut #29 has no instruction paragraph and no star on
  template cards. Fix: the paragraph and the card star (with its
  `favorite`/`onToggleFavorite` props and the now-unused
  `toggleFavorite`) are removed. The "Yours > Favorites" sub-nav row
  went with them: with no star to favourite from, it could only ever
  be empty. The dashboard Templates page keeps its own favourites.
- BUG-CF-063 | CapCut-fix v1.0.12 | Captions opens on "Auto captions" | FIXED
  2026-12-03 — CapCut #26 opens on Templates. Fix: default
  `capSection` 'auto' -> 'templates' in `CaptionsPanel.tsx`.
- BUG-CF-064 | CapCut-fix v1.0.12 | Captions tile star is top-right | FIXED
  2026-12-03 — CapCut #26 has the star + download BOTH at the
  bottom-right of the tile. Fix: the star moved to `bottom-1 right-8`,
  next to the download at `bottom-1 right-1`. (Unlike CF-056, the
  Captions star stays always visible — CapCut shows it.)
- BUG-CF-065 | CapCut-fix v1.0.12 | Captions footer bar | VERIFIED PRESENT (minor cleanup)
  2026-12-03 — The footer already existed in the Templates view
  ("Delete current captions" + "Generate captions", `CaptionsPanel.tsx`
  header comment K3 documented it). Cleanup only: the "☐" glyph
  before "Delete current captions" removed (CapCut's label is plain
  text), and the "Active style: ..." hint line under the grid removed.
- BUG-CF-066 | CapCut-fix v1.0.12 | Adjustment has a search box | FIXED
  2026-12-03 — CapCut #28 has no search. Fix: the `PanelSearch` and
  its now-dead query filter removed from `AdjustmentPanel.tsx`.
- BUG-CF-067 | CapCut-fix v1.0.12 | "+ Add adjustment" is a teal button in the sub-nav | FIXED
  2026-12-03 — CapCut #28: a gray pill at the top of the content.
  Fix: the button moved to the content top as a gray pill
  (`rounded-full border bg-[#242424]`).
- BUG-CF-068 | CapCut-fix v1.0.12 | Adjustment empty state is two paragraphs | FIXED
  2026-12-03 — Trimmed to one short line: "No presets yet — tune a
  clip's colours, then save it here."
- BUG-CF-069 | CapCut-fix v1.0.12 | Media sub-nav has an extra "Create" row | FIXED
  2026-12-03 — CapCut #04/#19 sub-nav ends at "Library". Fix: the
  "Create" row removed from `MediaBrowser.tsx`.
- BUG-CF-070 | CapCut-fix v1.0.12 | Details "Arrange layers"/"Proxy" have info icons | FIXED
  2026-12-03 — CapCut #04 has no icons there. Fix: both "ⓘ" removed
  in `PropertiesPanel.tsx`.
- BUG-CF-071 | CapCut-fix v1.0.12 | Stickers heading "Trending (32)" + Pro diamond on free stickers | FIXED
  2026-12-03 — CapCut #22: just "Trending". Fix: the count dropped
  from the heading, and the purple ◆ badge removed from Trending
  tiles — every Vidora sticker is free, so the badge mislabelled them
  as Pro (the Effects panel already follows this rule: no badge on
  free items).
- BUG-CF-072 | CapCut-fix v1.0.12 | Stickers sub-nav "Favorites" row | NOT CHANGED (intentional)
  2026-12-03 — CapCut #22 has no Favorites row in Stickers, but the
  favourites feature is deliberate and present in every panel
  (Transitions/Effects/Filters have it in CapCut's own sub-nav too);
  removing it would delete a working feature for a one-row ordering
  difference. Kept.
- BUG-CF-073 | CapCut-fix v1.0.12 | Effects heading "Video effects — Trending"; Body effects expanded | FIXED
  2026-12-03 — CapCut #23: heading is just "Trending", and "Body
  effects" is a COLLAPSED row. Fix: the heading is now the category
  alone; `SubNavGroup` gained an optional `collapsible` + `defaultOpen`
  (PanelShell) and Body effects uses it, closed by default (opens
  automatically when a body category is active).
- BUG-CF-074 | CapCut-fix v1.0.12 | AI avatar "Next" button scrolls away + hint line | FIXED
  2026-12-03 — CapCut #30: "Next" is fixed at the bottom-right.
  Vidora's Next/Back/Done were in-flow at the bottom of the scroll
  content. Fix: `PanelShell` gained a `footer` prop rendered as a
  fixed bottom bar; the AI avatar footers moved into it; the hint
  line under the stepper ("Pick an avatar, then press Next ...")
  removed (CapCut has none).
- BUG-CF-075 | CapCut-fix v1.0.12 | Home is a dark marketing page, not CapCut desktop | FIXED
  2026-12-03 — Vidora's Home was dark with a giant teal "Create
  project" banner, 6 AI tool cards and "AI-powered creative suite"
  gradient cards. CapCut #08: LIGHT content (white bg, black text,
  sidebar stays dark), "My projects" with a "Create new project"
  dashed-border card first, then "CapCut Showroom" carousels. Fix:
  the home main is now `bg-white text-[#111111]`; the banner, AI
  cards and suite sections are gone (AI tools stay reachable from
  the sidebar "Create with AI"); the projects grid/list is restyled
  light with the dashed "Create new project" card first (grid and
  list); a "Vidora Showroom" carousel of our own templates (title +
  author "Vidora", click opens it in the editor) replaces the suite.
  The sidebar "Try Video Studio" promo is kept — CapCut #08 has a
  promo at the sidebar bottom too.
- BUG-CF-076 | CapCut-fix v1.0.13 | Every update means re-downloading the Setup EXE from Drive | FIXED
  2026-12-03 — User (Roman Urdu): "bar bar download karna padta hy"
  — she is fed up with downloading the installer for every update and
  wants Update Now inside the app. Fix: in-app auto-update via
  electron-updater (GitHub provider, kingaamir022-sketch/vidora).
  Main process (`electron/main.cjs`): autoUpdater with autoDownload
  false (the user starts the download), a quiet startup check that
  only notifies when an update exists, IPC handlers
  vidora:update-check / -download / -install. Preload exposes only
  that minimal API. Renderer (`src/lib/updater.ts` pure state machine
  + `src/components/UpdatesPanel.tsx`): current version, check status,
  available version, download progress %, "Restart to install".
  Entry points: Help Center → Updates, Menu → Check for updates,
  "Update available" pill (TopBar + Dashboard sidebar). Packaging:
  `build.publish` (github, releaseType "release" — a draft is
  invisible to the updater) + repository field; the workflow now
  publishes to GitHub Releases (--publish always, GH_TOKEN, job
  permissions contents: write) and still uploads the EXE artifact for
  Drive. Honest limit: v1.0.13 is installed manually one last time
  (v1.0.12 has no updater); end-to-end proof waits for v1.0.14.

- BUG-CF-045 | CapCut-fix v1.0.10 | Template hover popup covers "Su" of the next card's title | FIXED
  2026-11-26 — Found by the v1.0.9 live check (1919×998): hovering
  "Retro Intro" showed the popup at the right size (~374 px vs card
  ~298 px = 1.25x, centred, both buttons visible) but hid the "Su" of
  "Sunset Intro", leaving "nset Intro". CapCut truth, measured on #06
  (visual grounding): card ~252 px, popup ~309 px (1.23x), grid gap
  ~21 px, titles start ~5-10 px inside the card edge, popup overhang
  ~29 px — it ends ~4 px BEFORE the next title's first glyph, so 0 px
  of any neighbour title is covered (the v1.0.9 "~96%" note was wrong:
  it measured the title <p> BOX area, which hid a 21 px cover as
  "88% visible"). Vidora baseline (`audit/capcut-fix/v110/baseline.mjs`,
  per-character Range rects): cards 300.4 px, gap 16 px, inset 0,
  popup 375.5 px, overhang 37.5 px — intrusion 21.5 px covered "S",
  "u" and part of "n" of "Sunset Intro" at 1920; at 150% zoom it
  covered the "S" (5.8 of 9 px). Fix (`TemplatesPage.tsx`, new
  `neighbourTitleOverlap()` in `src/lib/templateHover.ts`): xl grid
  gap 16 -> 28 px (`xl:gap-x-7`) + title inset 12 px (`pl-3`) —
  clearance = overhang - gap - inset = -3.65 px at 1920, so every
  neighbour title is fully clear at every size. Popup ratio (1.25x),
  centred anchoring and card sizes unchanged. Verified in
  `audit/capcut-fix/v110/verify.mjs`: strict per-character checks
  (0 covered characters in BOTH neighbours' titles) at all 5 sizes:
  217/217 PASS, 0 page errors. Tests: `v110-titles.test.ts` (5);
  suite 432.
- BUG-CF-029 | CapCut-fix v1.0.4 | Ratio menu unclickable — clipped by the bottom bar's overflow-hidden group | FIXED
  2026-11-25 — The baseline probe (`audit/capcut-fix/v104/baseline.mjs`)
  crashed clicking a Ratio menu item (Playwright timeout — canvas
  intercepts pointer events). Dedicated probe
  (`audit/capcut-fix/v104/probe-ratio-menu.mjs` + `ratio-menu-open.png`):
  the "16:9" menu button exists in the DOM at (1213, 549) but
  `elementFromPoint` at its centre returns the preview CANVAS; the
  clipping ancestor is the bottom bar's right button group div
  (`flex min-w-0 shrink-0 items-center gap-1 overflow-hidden
  whitespace-nowrap`). Root cause: the Ratio menu sat inside the bottom
  bar's `overflow-hidden` group, so it was clipped entirely — no ratio
  option could ever be clicked. This is why Ratio was a "human
  click-through" carry-over. Fix: the menu is a direct child of the
  preview section (`absolute right-3 bottom-14 z-40` in
  `PreviewArea.tsx`). Verified: every menu item clickable via
  `elementFromPoint` (16:9, 4:3, 2:1, 9:16, 1:1, 3:4, Original).
- BUG-CF-030 | CapCut-fix v1.0.4 | 1:1 ratio renders as a rectangle (756×622), not a square | FIXED
  2026-11-25 — `verify.mjs` measured the 1:1 canvas at 756×622 (ratio
  1.215, expected 1.000). Root cause: CSS alone cannot keep the ratio —
  `width: 100%` + `max-height: 100%` caps the height for near-square
  ratios without shrinking the width (any landscape ratio with R <
  availW/availH breaks the same way; 16:9/4:3/2:1 fit by luck). Fix:
  the fitted box is computed in JS from the container size + ratio
  (`fitSize` state + `ResizeObserver` in `PreviewArea.tsx`,
  `ratioValue()` parses 'W:H' or the custom ratio). Verified: 1:1
  canvas is square (622×622) and every ratio option lands within 0.06
  of its target aspect.
  v1.0.5 COMPLETION (2026-11-26): the v1.0.4 fix was incomplete — the
  `fitSize` state and the style fallback existed, but `setFitSize` was
  NEVER called (grep finds only the state declaration + the fallback);
  the ResizeObserver that computes the box was never wired, so the
  wrapper still fell back to CSS sizing. Added `ratioNumber()` +
  a `useEffect` with `ResizeObserver` on `containerRef` (available =
  client size − 32 px padding, prev-compare guard). Verified in
  `audit/capcut-fix/v105/verify.mjs`: 1:1 = 622×622 square, 16:9 =
  756×424 at 100%, 150% short-window canvas is the exact fit.
- BUG-CF-031 | CapCut-fix v1.0.4 | Change made <3 s before reload is lost (autosave gap) | FIXED
  2026-11-25 — `verify.mjs`: after picking 9:16 and reloading ~600 ms
  later, the project came back 16:9. Root cause: `applyProject` only
  sets `dirty: true` in memory; persistence runs on a 3 s interval
  (`startAutosave`), and there was no flush on unload — so a change
  made inside the 3 s window never reached `vidora.projects.v1` (the
  per-option "stored" reads lagged exactly one step behind for the
  same reason). Fix: `startAutosave` now also flushes on
  `beforeunload` and `pagehide` (`src/store/projectStore.ts`).
  Verified: 9:16 persists across an immediate reload; all ratio
  options are stored.
- BUG-CF-032 | CapCut-fix v1.0.4 | Full (cover) leaves a ~3 px gap | FIXED
  2026-11-25 — `verify.mjs`: Full gave a 1107×621 canvas against a
  758×624 available area (height 3 px short of covering). Root cause:
  `applyFull` measured the WRAPPER's offset size, but the wrapper has
  a 1 px border, so its offset size is 2 px larger than the canvas in
  each dimension (border-box) and the computed zoom was ~0.5% too
  small — 756×1.4648 = 1107 × 424×1.4648 = 621, exactly the measured
  values. Fix: `applyFull` measures the CANVAS
  (`canvasRef.current.offsetWidth/Height`, falling back to the
  wrapper). Verified: Full canvas covers the available area on both
  axes; Fit restores the fit geometry exactly.
- BUG-CF-028 | CapCut-fix v1.0.3 | Verify probe: Tools preview hash unchanged on the sample project | PROBE ARTIFACT — NOT AN APP BUG
  2026-11-25 — `verify.mjs` asserted the preview canvas hash changes
  after applying HD Cam 2 to the sample project's first clip; the hash
  was identical (`eed4a407dfc3`) both times. Root cause: the sample
  project's clip has NO media — it is a procedural gradient background
  (`SAMPLE_PROJECT`, `media: []`), so the preview shows the clip name
  as text and `renderClipFrame`'s `ctx.filter` (which carries the tool
  CSS) has no source frame to affect. No app change needed. Proof the
  tool CSS reaches the preview: `audit/capcut-fix/v103/probe-tools-preview.mjs`
  imports a real image, adds it to the timeline, applies HD Cam 2 —
  preview hash `8f2013c340b4` → `1fa1b14b7a26`, Applied tools card
  present, 0 page errors. The hash check now lives in that probe;
  `verify.mjs` keeps the card/slider checks (15/15 PASS).
- BUG-CF-001 | CapCut-fix v1.0.1 | Audio / Cut at beats | FIXED
  2026-11-25 — "Cut at beats" silently did nothing whenever the
  selected audio clip did not start at 0: `AudioPanel.tsx` passed
  clip-relative beat times straight to `splitSelectedAtTimes`, but
  `splitClipAtTimes` (`src/lib/timeline.ts`) expects absolute timeline
  times and skips every time outside the clip, so a beats clip placed
  after another audio clip (start 8s) produced 0 splits. Found by the
  ported Phase 4 audit (J-BEAT: clips 3 -> 3). Fix: offset the times
  by the selected clip's start in `AudioPanel.tsx`. Re-run: J-BEAT
  passes, clips 3 -> 8. Phase 4 audit 26/26.
- BUG-CF-002 | CapCut-fix v1.0.1 | Preview / Crop | FIXED 2026-11-25
  — The preview floating toolbar's Crop button and the clip "…"
  menu's Crop dispatched `vidora:inspector-basic`, but
  `PropertiesPanel.tsx` listens for `vidora:open-inspector-basic`,
  so Crop did nothing. Found in the screenshot comparison pass.
  Fix: both dispatches now use `vidora:open-inspector-basic`.
  Verified with a Playwright probe (`audit/capcut-fix/probe-crop.mjs`):
  click Crop → inspector Basic sub-panel opens (Basic, Transform,
  Color adjustment visible), 0 page errors.
- BUG-CF-003 | CapCut-fix v1.0.1 | Preview empty state | FIXED
  2026-11-25 — The "Click to upload / Or drag and drop file here"
  prompt showed whenever the project had no *media items*, even with
  a text-only timeline (the sample project's title card rendered
  behind the prompt). Fix: `PreviewArea.tsx` now shows the prompt
  only when the timeline has no clips at all. Verified in the
  screenshot pass (`audit/capcut-fix/after/editor-details.png`).
- BUG-CF-004 | CapCut-fix v1.0.1 | Timeline ruler | FIXED
  2026-11-25 — The ruler labelled every second ("0s 1s 2s…");
  CapCut labels every 5 seconds ("00:00, 00:05, 00:10…"). Fix:
  `TimelineShell.tsx` labels every 5 s in mm:ss with a minor tick
  each second. Verified in the screenshot pass.
- BUG-CF-005 | CapCut-fix v1.0.1 | Dashboard AI cards | FIXED
  2026-11-25 — Only 5 AI cards showed; CapCut's home (video v02)
  shows 6, the first "AI video — Set ideas into motion". The grid
  was `lg:grid-cols-5`, so the 6th card wrapped to a second row.
  Fix: added the AI video card first (routes to Video Studio) and
  changed the grid to `lg:grid-cols-6`. Verified in the screenshot
  pass (all 6 in one row).
- BUG-CF-006 | CapCut-fix v1.0.1 | AI avatar tab | FIXED
  2026-11-25 — The avatar library showed frame/texture images with
  frame names ("Thin Line Frame 1") — borders, not avatars. Fix:
  `src/lib/avatars.ts` (24 original stylised portrait tiles:
  gradient + person silhouette as inline SVG data URIs) and
  `AIAvatarPanel.tsx` now uses them (Trending = first 12, Marketing
  = last 12, Fashion model = middle 12); `ensureMediaItem` skips
  the file-availability probe for data: URIs; the download link
  uses a .svg extension for tiles. New tests
  `src/test/avatars.test.ts` (3 tests). Verified in the screenshot
  pass.
- BUG-CF-007 | CapCut-fix v1.0.1 | Timeline empty state | FIXED
  2026-11-25 — The dashed "Drag material here and start to create"
  box was narrow (~580px, left-aligned) because its container was
  sized to `totalWidth`, which is small for an empty project.
  CapCut's box spans most of the timeline width. Fix: the tracks
  container now has `minWidth: '100%'` and the box is `max-w-6xl`
  (1152px), centred. Verified in the screenshot pass.
- BUG-001 | Phase 2 retrofit | Left tabs | FIXED 2026-11-22 — Tabs
  Audio, Text, Stickers, Captions, Templates, AI Tools rendered no
  left panel at all (App.tsx only rendered a panel for Media, Effects,
  Filters, Transitions, Adjustment). Fix: added
  `src/components/PlaceholderPanel.tsx`, wired in `App.tsx`; each tab
  now opens a panel that honestly names its phase. Verified in the
  audit (screenshots `audit/phase2/P0-SHELL/`).
- BUG-002 | Phase 2 retrofit | Timeline | FIXED 2026-11-22 — No
  right-click context menu on timeline clips (reference editors all
  have one). Fix: `onContextMenu` on clip elements in
  `TimelineShell.tsx` opens a menu with Split, Duplicate, Copy, Paste,
  Freeze, Reverse, Ripple delete, Delete. Verified in the audit
  (screenshots `audit/phase2/B-EDIT/`).
- BUG-003 | Phase 2 retrofit | Preview | FIXED 2026-11-22 — Transport
  bar had only Play/Pause + seek + timecode; no frame step, loop,
  fullscreen, safe zones or grid. Fix: added −1f/+1f frame-step
  buttons, Loop toggle (playhead driver restarts at 0), Fullscreen
  button, Safe-zones overlay (90% action-safe / 80% title-safe) and
  thirds-grid overlay in `PreviewArea.tsx`. Verified in the audit
  (screenshots `audit/phase2/X-PREVIEW/`).
- BUG-004 | Phase 2 retrofit | Timeline | FIXED 2026-11-22 — Timeline
  clips showed only a name; no thumbnails, although every imported
  media item already carries a probed thumbnail (`MediaItem.thumbnail`,
  `src/lib/media.ts`). Fix: `TimelineShell.tsx` uses the media
  thumbnail as the clip background image when present. Verified in
  the audit (screenshots `audit/phase2/B-TRACKS/`).
- BUG-005 | Phase 2 | Masks | FIXED 2026-11-22 (found by the masks
  test during Phase 2) — Heart-mask polygon points overshot the unit
  square (y up to 1.003). Formula corrected; tests re-run green.
- BUG-006 | Phase 2 retrofit | Timeline | FIXED 2026-11-22 (found by
  the Playwright audit) — The red playhead line spans (ruler, per-track
  and container-level) intercepted pointer events, so a click on the
  centre of a clip under the playhead was blocked. Fix: added
  `pointer-events-none` to the playhead and marker overlay spans in
  `TimelineShell.tsx` (decorative overlays must never intercept
  clicks). Re-audit passed.
- BUG-007 | Correction round v0.3.2 | Shortcuts | FIXED 2026-11-22
  (live CapCut Web check §4) — Ctrl+A selected only the first clip
  on the first track. Fix: `src/lib/timeline.ts` gained `allClipIds`
  and `src/store/projectStore.ts` gained a `selectAllClips` action;
  `src/App.tsx` now calls it. Verified by
  `src/test/shortcuts.test.ts` (Ctrl+A → selectAll, new label) and
  `src/test/timeline.test.ts` (allClipIds across tracks).
- BUG-008 | Correction round v0.3.2 | Timeline | FIXED 2026-11-22
  (live CapCut Web check §1) — Snapping was a 0.25s threshold and the
  toggle was labelled "Snap"; CapCut snaps frame-level (project fps,
  default 30) with a magnet toggle called "Attach", on by default.
  Fix: `src/lib/timeline.ts` gained `frameDuration`/`snapToFrame`/
  `snapTime` (frame quantization + 0.25s magnet to edges/playhead/
  markers); `src/components/TimelineShell.tsx` uses `snapTime` for
  drags and quantizes ruler seeks; the toggle is now "Attach", on by
  default. Verified by `src/test/timeline.test.ts`.
- BUG-009 | Correction round v0.3.2 | Speed | FIXED 2026-11-22 (live
  CapCut Web check §5) — The speed slider stopped at 8× and there was
  no Duration field; CapCut's slider runs 0.1–100× with a numeric
  field and a Duration field (0.05 clamps to 0.10×, 200 clamps to
  100×). Fix: `PropertiesPanel.tsx` Speed section has Normal/Curve
  tabs, a 0.1–100 slider, a Duration field backed by
  `speedForDuration` in `src/lib/timeline.ts`, and the store's
  `setClipDuration` action. Verified by `src/test/timeline.test.ts`.
- BUG-010 | Correction round v0.3.2 | Speed | FIXED 2026-11-22 (live
  CapCut Web check §6) — The Speed panel had only a "Pitch preserved"
  flag and no Smooth slow-mo switch; CapCut has a Pitch on/off
  toggle (disabled at 0.1×/100×) and a Smooth slow-mo switch. Fix:
  `PropertiesPanel.tsx` now shows both toggles (Pitch disabled at the
  extremes); the schema gained `smoothSlowMo` (default false).
  Pitch-preserving playback stays Phase 4 and the UI says so.
  Verified by `src/test/projectSchema.test.ts`.
- BUG-011 | Correction round v0.3.2 | Colour | FIXED 2026-11-22
  (live CapCut Web check §7) — Curve points were add-only; CapCut
  lets you drag points and offers presets (Custom, Lighten, Darken,
  Fade, Contrast, Cool tone, Warm tone, Vintage). Fix:
  `src/lib/color.ts` gained `moveCurvePoint` (clamped between
  neighbours) and `curvePreset`/`CURVE_PRESETS`; `ColorPanel.tsx`
  wires pointer drag on the SVG circles and renders preset buttons.
  Verified by `src/test/color.test.ts`.
- BUG-012 | Correction round v0.3.2 | Colour | FIXED 2026-11-22
  (live CapCut Web check §8) — Blend mode was export-only; CapCut's
  Blend dropdown applies live in the preview (plus opacity). Fix:
  `src/components/PreviewArea.tsx` gained a `drawBlended` helper
  that wraps every clip draw with
  `globalCompositeOperation = canvasBlendMode(clip.adjustment.blendMode)`;
  `src/lib/color.ts` gained `canvasBlendMode` (Linear burn omitted —
  no canvas equivalent) and the schema now accepts `color-burn` /
  `color-dodge`; the Blend dropdown lists CapCut's modes and the
  panel explains opacity lives under Transform. Verified by
  `src/test/color.test.ts` and `src/test/projectSchema.test.ts`.
- BUG-013 | Correction round v0.3.2 | Colour | FIXED 2026-11-22
  (live CapCut Web check §9) — The Cleanup panel called denoise
  "Denoise" and stabilization "(deferred)"; CapCut calls denoise
  "Reduce image noise" (Free) and shows a "Stabilize" toggle (Pro).
  Fix: `ColorPanel.tsx` renames the slider to "Reduce image noise"
  and the checkbox to "Stabilize"; the real motion engine stays
  Phase 7 and the UI says so (BUG-D1 unchanged). Lens correction was
  not found in CapCut Web either, so its note now says that too.
- BUG-P3-001 | Phase 3 | Timeline | FIXED 2026-11-23 — Overlay clips
  (text, sticker, shape, drawing) all landed on the first text track
  at the playhead, so clips added at the same time stacked on top of
  each other and the covered ones could not be clicked to select (the
  Phase 3 audit crashed trying to re-select the text clip under the
  drawing clip). Fix: `addClipToTextTrack` moved to `src/lib/timeline.ts`
  as a pure function — it now picks the first unlocked text track where
  the clip's time range does not overlap an existing clip, and opens a
  new text track otherwise (CapCut puts overlays on their own tracks).
  Unit-tested (4 new tests in `src/test/timeline.test.ts`); re-audited
  31/31 with the text clip selectable again.
- BUG-P3-002 (audit harness, not an app bug) | Phase 3 | Audit | FIXED
  2026-11-23 — The Phase 3 audit's `seekRuler` assumed 36px per second
  and never scrolled the ruler into view: after clicking clips on low
  tracks the timeline container had scrolled, the ruler was out of
  view, and the seek clicks missed — so the playhead stayed at 0s and
  the split-cue check failed (2 → 2). Fix: the audit now scrolls the
  ruler into view first and reads the live zoom from the zoom slider
  (default 24px/s — the Phase 2 audit's 36px guess only passed because
  its check accepted any 00:00:01:xx timecode). Re-run: split works
  (2 → 3), transcript word-click genuinely seeks (02:00 → 00:00).
- BUG-P9-001 | Phase 9 | Settings / Diagnostics | FIXED 2026-11-24
  (v1.0.0) — After enabling "Count how I use Vidora", the usage list
  stayed empty until Settings was closed and reopened: the dialog
  loaded telemetry only when it opened, so the event it had just
  logged was never shown. Fix: the opt-in toggle now refreshes the
  dialog's telemetry state right after logging (`setTelemetry(
  loadTelemetry())`). Verified by the Phase 9 audit (M-TELEMETRY,
  66/66).
- BUG-P9-002 | Phase 9 | Captions (.ass) | FIXED 2026-11-24
  (v1.0.0) — `parseAss` joined every column from the Text column
  onward as the cue text, so a Format line with a column AFTER Text
  (e.g. `Format: Start, End, Text, Layer`) produced "Reordered,0"
  instead of "Reordered". Fix: join the remainder only when Text is
  the last column; otherwise take the Text column exactly. Regression
  test added in `src/test/phase9.test.ts`.
- BUG-P9-003 | Phase 9 | Localization | FIXED 2026-11-24 (v1.0.0) —
  Arabic set `dir="rtl"` only on the app root div, so the browser
  itself never knew the page was RTL (scrollbars, form controls and
  native text direction stayed LTR). Fix: `App.tsx` now also sets
  `document.documentElement.dir` and `.lang` from the locale.
  Verified by the Phase 9 audit (M-LOCALE, `dir=rtl` on `<html>`).
- BUG-P9-004 | Phase 9 | Audit harnesses (regression, not a product
  bug) | FIXED 2026-11-24 (v1.0.0) — The Phase 9 first-run tour is a
  full-screen modal on a fresh profile, so the Phase 3–8 audits (all
  written before the tour existed) crashed on their first dashboard
  click: "…tour-heading… intercepts pointer events". The app behaved
  as designed — the tour is meant to be dismissed first. Fix: every
  older audit script now dismisses the tour ("Skip tour") right after
  loading the dashboard when it is present. Re-ran the full sweep
  after the fix (see SPEC.md Phase 9 verification).

- BUG-CF-077 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 —
  Vidora's Home was still the v1.0.12 all-light page; CapCut's current
  Home (Dec 3 videos v13/v14) is ONE scrollable page: dark top, light
  bottom. The v1.0.12 all-light rebuild was wrong — it followed only
  screenshot #08, which shows the page scrolled down. Fix: Home is
  dark at the top (banner + AI tiles + creative suite) and light below
  the fold ("My projects" + Showroom). The Home conflict decision and
  its evidence are recorded in
  `docs/reference/capcut/VIDEOS-2026-12-03.md`.
- BUG-CF-078 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — No
  "+ Create project" banner: v13 shows a full-width teal-gradient
  "+ Create project" banner spanning the content width. Fix: banner
  added at the top of the dark section, same action as the dashed
  "Create new project" card below.
- BUG-CF-079 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — The
  AI tools row was missing. v13 shows FIVE tiles in order: AI image
  "Turn ideas into imagery" (orange "GPT Image" pill badge), Extend
  video "Seamlessly extend any clip", AI edit "Edit videos by
  describing it", Enhance quality "Get sharper results instantly", AI
  remove "Remove anything unwanted". (v02, Nov 25, had SIX tiles
  including "AI video" first — Dec 3 wins, 5 tiles.) Fix: five tiles
  with the exact subtitles; the badge reads the original "Vidora
  Image", never "GPT Image".
- BUG-CF-080 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — The
  AI tiles were unwired/dead. Fix: AI image opens the Create image
  tab, AI edit opens the ScriptDialog, Extend video / Enhance quality
  / AI remove show an honest NoteDialog (those engines are not in
  this build).
- BUG-CF-081/082 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 —
  The "AI-powered creative suite" carousel was missing. Fix: carousel
  with Video Studio, Design Studio, AI ad maker, Long video to shorts,
  Text to speech, a ">" chevron at the right edge that scrolls, the
  4th card cut off at the edge, each card wired to its AIStudios view.
- BUG-CF-083 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — The
  sidebar "Create with AI" item reused the `video-studio` view id, so
  two nav items highlighted at once. Fix: it has its own view id
  `'create-ai'`.
- BUG-CF-084 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 —
  Clicking Templates showed the content instantly with no loading
  state; v13 frame_020 shows a dark content area with a centred
  "Loading..." pill. Fix: Templates shows the loading pill first
  (350 ms simulated).
- BUG-CF-085 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — The
  "My projects" filter pills and the grid/list toggle are Vidora-only
  (CapCut has neither). Fix: both removed.
- BUG-CF-086 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — The
  Showroom was a single portrait row; CapCut #08/v13 shows two 16:9
  rows, "Short films" and "AI drama", with a clip-count badge, a
  chevron, and a floating prompt bar. Fix: two rows reusing the
  exported `ShowroomRow` + `FloatingPromptBar` from AIStudios; the
  prompt opens the Create video tab prefilled.
- BUG-CF-087 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — The
  bottom sidebar promo was a static button; CapCut rotates promo
  cards. Fix: rotating slot (6 s): "Try Video Studio" + the original
  "Try Vidora Voice" card (CF-165 adds the third card).
- BUG-CF-088 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — The
  Updates notice was a centred modal; CapCut (v14) shows a
  bottom-right popup "Manage software updates — Automatic updates are
  on…" with OK on the LEFT, "Go to Settings" on the RIGHT, and a ×.
  Fix: non-modal bottom-right popup, OK-left / Go-to-Settings-right +
  ×, text "in Settings".
- BUG-CF-089 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — No
  "You're up to date" tooltip and no window controls on the Home top
  bar (v10 shows the update-check tooltip "You're up to date / Your
  current version: 9.8.0"). Fix: Home top bar with window controls
  and an update icon whose tooltip comes from `getAppVersion()`
  (never hardcoded).
- BUG-CF-090 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — The
  sidebar nav buttons had no visible keyboard focus outline (v13
  frames 013–014 show a yellow/amber focus outline on "Video
  Studio"). Fix: amber `:focus-visible` outline on sidebar buttons.
- BUG-CF-091 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — No
  first-run splash; v14 frame_001 shows the onboarding splash "Get
  started with our professional and AI-powered video editor" + big
  teal "New project" button + "Close" top-left. Fix: first-run splash
  shown once (via `vidora.onboarding.v1`), after Terms + Updates are
  dismissed.
- BUG-CF-092 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — No
  7-tile More tools destination (v14 shows Video translator, Long
  video to shorts, AI ad maker, AI dialogue scene, Text to speech, AI
  fashion model, AI video). Fix: new `MoreToolsPage.tsx` with the 7
  tiles in order; 5 wired to real tools, 2 show an honest NoteDialog.
- BUG-CF-093 | CapCut-fix v1.0.14 | Home | FIXED 2026-12-03 — The
  AIStudios header comment still said "NOT wired into the Dashboard
  yet" (it is wired). Fix: comment corrected; `ShowroomRow`,
  `FloatingPromptBar`, `SHOWROOM_SHORT`/`DRAMA` exported for the Home
  Showroom; `initialTab`/`initialPrompt` threading through so Home
  tiles land prefilled. (The v1.0.12 light Home work — the "My
  projects" heading and the dashed "Create new project" card — is
  kept as the light section below the fold; the correction is dark top
  + light bottom, not dark instead of light.)

- BUG-CF-094 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Sub-nav group headers were grey static text; CapCut shows them teal
  and collapsible (^). Fix: teal collapsible `^` group headers in
  `PanelShell.tsx`, expanded by default for the active group.
- BUG-CF-095 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  The selected sub-nav item rendered as a white-on-grey pill; CapCut
  shows teal text. Fix: active item is teal text, no pill.
- BUG-CF-096 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 — No
  Pro diamonds anywhere. Fix: purple ◆ `ProDiamond` on Pro tiles +
  Pro badge on Pro nav items; clicking a Pro item shows the honest
  note (Pro features are included free in this build).
- BUG-CF-097 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 — No
  "Loading..." state when switching panel categories; CapCut shows
  one (Templates, Transitions, Filters category switch, Adjust tab
  switch). Fix: 250 ms `PanelLoading` on Filters / Transitions /
  Templates switches. (Stickers/Effects show none in CapCut — none
  added there.)
- BUG-CF-098 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Filters nav was missing "Christmas" (Pro, v15) and had an extra
  "Mono" (not a CapCut category). Fix: "Christmas" added, "Mono"
  removed.
- BUG-CF-099 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Filters "Life" was a flat category; v15 shows it EXPANDING into
  Natural / Creamy / Digital / Mobile / Film / Sundown / Beach /
  Action / Early 2000s / Finish / Flash. Fix: expandable group with
  the 11 sub-items in CapCut order ("Finish", not "Fresh" — the 640w
  frames misread it; the full-res crop settles it).
- BUG-CF-100 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  LUTs were mapped to invented categories and "Featured" was a
  first-12 slice. Fix: LUTs re-curated to CapCut categories (7 new
  originals, 39 total); `FEATURED_LUT_IDS` is an explicit 8-id curated
  set.
- BUG-CF-101 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Search placeholders were generic; CapCut shows per-tab trending
  hints. Fix: exact placeholders — Filters "People are searching 8k",
  Stickers "People are searching follow", Effects "People are
  searching Retro", Transitions "People are searching terrible zoom",
  Templates "Search for templates".
- BUG-CF-102 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Filter tiles shared one sample photo. Fix: per-tile sample photos
  via `tileSampleSrc` (deterministic hash over 12 own posters), so
  each tile shows a different image with the filter applied.
- BUG-CF-103/104 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Filters had a Vidora-only "Tools" group, an "Applied tools" card
  and a ".cube import" section (CapCut has none of these in Filters).
  Fix: all three removed (the tool defs stay in `lib/effects.ts` for
  Video → Enhance); the "Applied filter" intensity card is KEPT as an
  accepted extra.
- BUG-CF-105 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Stickers had no GIPHY group at all; v15 shows GIPHY expanded into
  GIFs / Stickers with a "Search GIPHY" box at the content top. Fix:
  GIPHY group added (GIF tiles are 12 original Vidora AI-library
  posters; clicking one fetches it into the media library).
- BUG-CF-106 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Sticker categories were wrong per v15: "Sale" should be "Black
  Friday"; Christmas, Vision Board (Pro), Plog, Cyber, Stylish, Food,
  Pumpkin Spice (Pro) were missing; "Animal Meme" and "Squad" are not
  CapCut categories. Fix: renamed/added/removed to match v15.
- BUG-CF-107 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Sticker tiles were small centred SVGs with a 64-item cap and
  duplicate Shapes picker + Draw + Motion sections below the grid.
  Fix: full-bleed tiles, 64-cap removed, Shapes picker / Draw /
  Motion sections removed.
- BUG-CF-108 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Effects categories were missing 8 (New Year, Intro & Outro, Wild
  Pics, Party, Motion, 3D, Light, Edits), "Cutout" should be "Magic
  cutout", and "Sale" is not a CapCut category. Fix: categories in
  CapCut order, "Magic cutout" renamed, "Sale" removed.
- BUG-CF-109 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Body effects had an extra "Hits" sub-tab and keyword-guessed GLSL
  tiles instead of person thumbnails. Fix: sub-tabs are Trending /
  Pro / Clone / Glowing lines / Stroke; `BodyEffectThumb` renders the
  GLSL over varied own-poster photos with an honest no-detection
  note. CAVEAT: person content per poster was NOT verified — the
  posters are Vidora's own AI-library images, not verified to show a
  person.
- BUG-CF-110 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Effects Trending / NEW / Hits were arbitrary slices. Fix: kept and
  pinned by tests — Trending = first 12 GLSL, NEW = last 12, Hits =
  Light category. CapCut's specific effect names are content, not
  reproducible, so the slices are the honest equivalent; recorded
  here, not hidden.
- BUG-CF-111 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Transitions nav was missing "B.Duck" (v15: Favorites / Transitions
  / Trending / Classic / NEW / Hits / B.Duck / Overlay / Light). Fix:
  "B.Duck" added between Hits and Overlay.
- BUG-CF-112 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Transition tiles showed raw hyphenated ids. Fix: every one of the
  32 types now renders its display `name` field.
- BUG-CF-113 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Transitions could be dropped anywhere; CapCut applies them only
  between 2 consecutive clips (drag-and-drop) with a toast otherwise.
  Fix: `canApplyTransitionAt(project, clipId)` exported — true only
  when the clip directly follows another on the same track with no
  gap and is not first; the click path refuses with a note, and the
  drag paths in TimelineShell/PreviewArea can use the helper.
- BUG-CF-114 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Transitions had a Vidora-only "None" tile. Fix: removed. The
  Duration / Direction controls are kept as an accepted extra.
- BUG-CF-115 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Editor Templates nav was missing 7 categories + Favorites (v11:
  Favorites / Templates / For you / Pro / Daily life / Selfie /
  Velocity / AI / Lyrics / Meme / School life / Travel / Anniversary
  / Fashion / Sports / Motivation). Fix: nav in CapCut order with
  Favorites (★ toggle, localStorage).
- BUG-CF-116 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  The Templates "AI" category was empty by construction. Fix: 3 real
  AI templates added (AI Avatar Intro, AI Voiceover Reel, AI Story
  Remix); templates total 46 (11 new, 7 recategorized).
- BUG-CF-117 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Templates dropdowns rendered the label outside the select; CapCut
  runs label and value together ("OrientationAll"). Fix: each dropdown
  is a single pill with label+value run together.
- BUG-CF-118 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  "Featured" was stamped on the first 3 cards in list order. Fix:
  "Featured" = curated `FEATURED_TEMPLATE_IDS` 8-id set.
- BUG-CF-119 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  Template category filtering used an invented Intro/Outro/Promo/
  Social/Vlog map. Fix: `templateNavFilter` follows the CapCut
  categories.

- BUG-CF-120 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  The Adjustment panel had no "Custom adjustment" tile; v11 shows it
  first (Yours / LUT rows, "Custom adjustment" tile). Fix: the tile is
  first in the Adjustment panel and creates/selects a timeline
  adjustment clip.
- BUG-CF-121 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  "+ Add adjustment" saved a preset instead of creating a timeline
  clip. Fix: rewired to `addAdjustmentClip()`; preset-saving is a
  separate action.
- BUG-CF-122 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  The LUT view had no big Import tile. Fix: Import tile reading
  "Supports.cube/.3dl", wired through the store import path.
- BUG-CF-123 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  `.3dl` LUT files could not be imported at all. Fix: new parser
  `src/lib/lutImport.ts` (`parse3dl`, 10-bit/12-bit detection).
- BUG-CF-124 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  No adjustment clip existed on the timeline at all; v11/v12 show an
  amber "Adjust1" clip above the video clip once an adjustment exists.
  Fix: `clipTypeSchema`/`trackKindSchema` gained 'adjustment';
  `addAdjustmentClip()` creates an amber `#C9A227` "Adjust1" clip on
  an "Adjustment" track at `tracks[0]` and re-selects an existing clip
  spanning the same range instead of duplicating it. The compositor
  safely skips adjustment clips (`frameFor` returns null for type
  'adjustment').
- BUG-CF-125 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  The inspector rail was Basic / Background / Smart tools / Audio /
  Animation / Speed; CapCut's is Video / Audio / Speed / Animation /
  Adjust, with Video sub-tabs Basic / Cutout / Mask / Enhance. Fix:
  rail restructured; Background / Smart-tools re-homed, nothing
  deleted; Adjust is a top-level tab, no longer buried in a collapsed
  accordion.
- BUG-CF-126 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  Switching into the Adjust tab showed no loading state; CapCut shows
  "Loading..." spinners when switching in. Fix: 300 ms "Loading..."
  spinners on Adjust tab switches. (Schema fields added in this round:
  `scaleX`/`scaleY`/`uniformScale`, `hslPerColor`.)
- BUG-CF-127 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  "Transform" should be "Position & Size" (v11), with per-section
  reset/keyframe icons. Fix: renamed, with collapse chevron +
  per-section reset ↻ and keyframe ◆ icons.
- BUG-CF-128 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  No Uniform scale toggle and no scaleX/scaleY. Fix: Scale + "100%" +
  "Uniform scale" toggle ON, backed by `scaleX`/`scaleY`/
  `uniformScale` schema fields. Approximation: non-uniform scale
  preview renders X scale only (the compositor does not do per-axis
  scale in this build).
- BUG-CF-129 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  Position/Rotate lacked steppers, "0.00°" formatting and per-row
  reset/keyframe diamonds. Fix: Position X/Y boxes with steppers + ◆,
  Rotate "0.00°" + stepper + ◆.
- BUG-CF-130 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  Flip was text buttons; CapCut shows a 6-icon row with the last 2
  disabled. Fix: icon-only flip/align row (Flip H, Flip V, Align
  left/center → positionX −50/0, last 2 disabled). Approximation:
  Align uses Vidora's own positionX units.
- BUG-CF-131 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  The Basic sliders were the wrong set and the new ones were not
  applied in the preview at all. Fix: exact CapCut order — Temp, Hue,
  Saturation, Lightness, Brightness, Sharpen, Clarity, Particles,
  Fade, Vignette; the 5 extras (Contrast/Exposure/Highlights/Shadows/
  Tint) were removed from the UI ONLY (kept in the schema because
  `lib/color.ts` still applies them for old projects/presets); the
  color worker then made the new fields real in the preview —
  `isAdjustmentIdentity` accounts for them, `cssFilterForAdjustment`
  maps lightness→brightness, clarity→contrast, fade→contrast+
  brightness, and `applyAdjustmentToPixels` applies lightness,
  clarity, fade, particles (deterministic grain) and vignette
  (compositor passes the frame width so vignette has coordinates).
  Honest approximations: clarity is contrast-only (no
  micro-sharpening); particles ±8% chosen; fade/vignette curves
  chosen, not measured; vignette is skipped when called without a
  width (only the compositor passes one).
- BUG-CF-132 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  Slider rows had no value box, steppers or keyframe diamond. Fix:
  `adjustRow` helper — gradient tracks, value box + ▲▼ steppers,
  per-row reset ↻, keyframe diamond ◆ (keyframe works only for
  Brightness).
- BUG-CF-133 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  The "Color match" / "Color correction" / "LUT" sections were missing
  and there was no "Save as preset" in Adjust. Fix: Color match (Pro
  ◆, unchecked), Color correction (Pro ◆, unchecked), LUT (default on,
  teal, Name dropdown "None" + greyed Strength) sections added; teal
  "Save as preset" bottom-right wired to `saveAdjustmentPreset`.
- BUG-CF-134 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  HSL had no colour circles, eyedropper or per-colour targeting (v11:
  "Basic" checkbox checked, eyedropper + 8 colour circles with red
  selected, per-colour Hue/Saturation/Brightness sliders with
  gradient tracks + value boxes + keyframe diamonds). Fix: "Basic"
  checkbox, eyedropper (colour sampling from the preview is not in
  this build — the button is present and labelled), 8 colour circles
  (red default, white ring), per-colour HSL in `adj.hslPerColor[color]`
  mirrored into the legacy fields. The color worker applies
  `hslPerColor` in pixels with hue centres from the ColorPanel hex
  values and a 60° falloff (chosen, not measured); grey pixels are
  untouched.
- BUG-CF-135 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  The Color wheel tab had a schema but no UI. Fix: Color wheel tab UI
  (Lift/Gamma/Gain, SVG drag point, B slider, readout, reset).
- BUG-CF-136 | CapCut-fix v1.0.14 | Adjustment | FIXED 2026-12-03 —
  Mask was not under Adjust. Fix: the Mask tab renders the existing
  `<MaskPanel />` under Adjust.
- BUG-CF-137 | CapCut-fix v1.0.14 | Details | FIXED 2026-12-03 —
  Details rows used old labels: "Path" (CapCut: "Saved"), "Imported
  media" / "Stay in original location" (CapCut: "Import material" /
  "Keep in original place"), "Arrange layers" (Dec 3: "Free layer" +
  ⓘ), no ⓘ on Free layer or Proxy, "Aspect ratio" (CapCut: "Ratio"),
  and a "Resolution: Adapted" row that CapCut does not show. Fix: all
  renames applied; Resolution row removed. (This intentionally broke
  2 stale tests — `v102-panels.test.ts` and `v112-parity.test.ts` —
  updated to the Dec 3 evidence.)
- BUG-CF-138 | CapCut-fix v1.0.14 | TopBar | FIXED 2026-12-03 —
  "Auto saved: HH:MM:SS" was missing entirely from the top bar (v11
  shows it next to the project title), and "Check for updates" called
  onShowHelp instead of opening Updates. Fix: "Auto saved: HH:MM:SS"
  from `lastSavedAt` (only when set; `saveNow` stamps it); "Check for
  updates" opens the local Updates dialog.
- BUG-CF-139 | CapCut-fix v1.0.14 | AI avatar | FIXED 2026-12-03 —
  No "Talk or sing" / "React" pills; the dialogue section was a
  different two-avatar scripted flow. Fix: pills added; dialogue
  rebuilt to CapCut's layout (Upload character photo tile, "Enter
  dialogue *", voice dropdown, "Or add audio", "Loading..." /
  "Preview voice", "Join Pro to use this voice" + teal Generate,
  disabled until photo+text); the two-avatar scripted flow is gone;
  the React pill shows an honest note (its content was never shown on
  video).
- BUG-CF-140 | CapCut-fix v1.0.14 | AI avatar | FIXED 2026-12-03 —
  The translator was a different feature: no "Detect source language",
  no "Translate to" dropdown defaulting to Arabic, no Lip sync toggle,
  and the button did not translate. Fix: rebuilt — Detect source
  language + Translate-to default Arabic + Lip sync ON +
  disabled-until-ready Translate. Honest fallback: it adds the text
  as narration in the target voice, labelled as such (no real
  translation engine in this build).
- BUG-CF-141 | CapCut-fix v1.0.14 | Panels | FIXED 2026-12-03 —
  The step header showed on all AI avatar sections (CapCut shows it
  only in the library section), and the preview timecode was joined
  with " / " (CapCut: space-separated). Fix: step header only in the
  library section; preview timecodes space-separated, teal `#00D9D9`.
- BUG-CF-142 | CapCut-fix v1.0.14 | Timeline | FIXED 2026-12-03 —
  Track headers lacked lock/eye/Cover/"…", and clips were dark-grey
  with a single thumbnail; CapCut shows teal clip bodies with
  filmstrip thumbnails and a white name/duration label. Fix: headers
  wired to `setTrackProp` (hidden/locked/muted/solo/name) +
  `deleteTrack` + `coverSrc`; clips are teal `#0F766E` with
  filmstrip thumbnails (repeat-x) and a white name/duration label.
  Dead buttons fixed in the same pass: the link toggle (display-only)
  is REMOVED, "Download clip" is now one honest "Export project
  (whole timeline)" entry, and Stabilize + "Remove flicker" are greyed
  with an honest "not rendered in this build" label.
- BUG-CF-143 | CapCut-fix v1.0.14 | Timeline toolbar | RECORD ONLY
  2026-12-03 — The full-res toolbar crops show TWO sparkle icons
  each with an "✦23" badge (first looks like a bracket/expand icon,
  second like a magic wand/pen) in the left cluster. Their functions
  could NOT be identified from the frames. NOT implemented — do not
  guess. Also recorded: NO ">>" overflow chevron is visible in the
  full-res crop — do not add one.
  v1.0.34 (2026-12-11): public sources re-searched for these two
  timeline-toolbar icons; still unidentified — record-only stands.
  Needs a live CapCut hover/tooltip check to identify.

- BUG-CF-144 | CapCut-fix v1.0.14 | AI Studios rail | FIXED
  2026-12-03 — The dark left rail was missing "Drama Studio" and
  "Canvases" and did not follow the v16 order. Fix: rail items in the
  v16 order (Create, Explore, Marketing Studio, Influencer Studio,
  Motion Studio, Drama Studio [New, 🎭], AI Image, AI Video, AI Audio
  [New], Vidora Image 2.0 [New], Video recreator [New], Canvas [Pro],
  All tools, Assets & Elements, Generative sessions, Canvases), each
  mapping to its own destination.
- BUG-CF-145 | CapCut-fix v1.0.14 | AI Studios rail | FIXED
  2026-12-03 — Badges were wrong: Canvas had no Pro badge, Marketing
  carried "New", Influencer and Motion carried "Beta" (CapCut: none),
  and AI Audio had no "New" (its Seedream equivalent, Vidora Image
  2.0, has one). Fix: Canvas "◆ Pro" (purple), AI Audio "New",
  Vidora Image 2.0 "New"; Marketing / Influencer / Motion carry no
  badge; no "Beta" anywhere.
- BUG-CF-146 | CapCut-fix v1.0.14 | AI Studios rail | FIXED
  2026-12-03 — Five rail items (Influencer, Motion, All tools, Assets
  & Elements, Generative sessions) dead-ended to the Create agent tab.
  Fix: each maps to its own view with its own content
  (`DarkStudioPage` shell + dedicated pages).
- BUG-CF-147 | CapCut-fix v1.0.14 | AI Studios | FIXED 2026-12-03 —
  Rail tab switches did nothing while already on Create: the initial
  tab/prompt were props, read once at mount. Fix: `useEffect` syncs in
  `CreatePage` (`if (initialTab) setTab(...)`, `if (initialPrompt)
  setPrompt(...)` — a prompt is only applied when one is actually
  passed, so a draft the user is typing is never cleared).
- BUG-CF-148 | CapCut-fix v1.0.14 | AI Studios rail | FIXED
  2026-12-03 — The rail highlight lied after a dead-end navigation
  (it showed Create). Fix: the highlight follows `active === it.id`,
  and every item now has its own `active` value.
- BUG-CF-149 | CapCut-fix v1.0.14 | AI Studios | FIXED 2026-12-03 —
  "Generative sessions" had no "Sign in to start creating" gating and
  opened Create instead of a gated list (v16: the rail shows the sub
  "Sign in to start creating" under both Generative sessions and
  Canvases). Fix: `GatedEmptyState` — "Sign in to start creating" +
  "Vidora has no accounts yet — anything you generate on this computer
  will appear here." + "Start creating" → Create.
- BUG-CF-150 | CapCut-fix v1.0.14 | AI Studios | FIXED 2026-12-03 —
  The eight new dark studio views had no shell branches (the union
  had the ids, nothing rendered them). Fix: `AIStudios` renders
  DramaStudioPage, InfluencerStudioPage, MotionStudioPage,
  RecreatorPage, AllToolsPage, AssetsPage, SessionsPage and
  CanvasesPage, and the `dark` shell check includes all of them.
- BUG-CF-151 | CapCut-fix v1.0.14 | AI Studios | FIXED 2026-12-03 —
  The shell's `navigate(v, tab?)` could not carry a prompt, so
  template/idea-card CTAs could not prefill Create. Fix:
  `navigate(v, tab?, prompt?)` with `createPrompt` state; CreatePage
  gets `initialPrompt={createPrompt}` and a remount key
  `${createTab}:${createPrompt}`.
- BUG-CF-152 | CapCut-fix v1.0.14 | Create page | FIXED 2026-12-03 —
  No rotating promo banner; CapCut shows one (Black Friday countdown
  ↔ Seed Audio deal). Fix: `CreatePromoBanner` above the header — two
  original offers rotating every 6 s (offer A "Creator Week — new
  templates and voices, free all week." with a live DD:HH:MM:SS
  countdown + "Browse templates" → Explore; offer B "Vidora Voice
  1.5 — new voices, more tones, still free." + "Try a voice" → Create
  audio), × dismiss.
- BUG-CF-153 | CapCut-fix v1.0.14 | AI Studios | FIXED 2026-12-03 —
  No product header; CapCut shows logo + "Create in your AI agent" +
  "70% OFF Upgrade" + avatar + Sign in, while Vidora's `DarkTopRight`
  had only the "Local · no credits" pill + bell + "V" avatar. Fix:
  `DarkHeader({tagline})` — "✦ Vidora Create" + tagline on the left;
  "◆ Pro included" informational pill (tooltip: "Pro features are
  included in this build. Nothing is charged."), the local pill, bell
  and avatar on the right. `DarkTopRight` is gone.
- BUG-CF-154 | CapCut-fix v1.0.14 | Create page | FIXED 2026-12-03 —
  Hot templates lived only on Explore; CapCut shows them on the
  Create page itself. Fix: a "Hot templates" section after Recent
  generations (`<HotTemplatesGrid limit={6} />`).
- BUG-CF-155 | CapCut-fix v1.0.14 | Explore grid | FIXED 2026-12-03 —
  Density was wrong: up to 6 narrow cards per row at 1792 px, while
  CapCut shows 3 large cards. Fix: shared `HotTemplatesGrid` —
  `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` (cap 3 large cards/row).
- BUG-CF-156 | CapCut-fix v1.0.14 | Explore grid | FIXED 2026-12-03 —
  No creator names under the titles; CapCut shows a creator name
  under each template. Fix: 18 original creator handles
  ('studio.north', 'cut.and.co', … 'startrail.studio') under the
  titles.
- BUG-CF-157 | CapCut-fix v1.0.14 | Explore grid | FIXED 2026-12-03 —
  No "Use template" button on hover; CapCut shows it bottom-right on
  hover. Fix: "Use template" teal button, bottom-right, appears on
  hover (also keyboard-focusable), → Create video tab.
- BUG-CF-158 | CapCut-fix v1.0.14 | Explore grid | FIXED 2026-12-03 —
  No "More >" tile. Fix: when the grid is truncated (`limit` set and
  templates exceed it), a "More" tile (› + More) → Explore.
- BUG-CF-159 | CapCut-fix v1.0.14 | Marketing Studio | FIXED
  2026-12-03 — No scrolling ticker; CapCut (Pippit page) has a purple
  scrolling ticker ("Meet Dreamina Seedance 2.5… Try Now! ×"). Fix:
  purple ticker banner above the pill nav with original copy
  (repeating, × dismiss), driven by `@keyframes vidora-ticker` +
  `.vidora-ticker-track` in `src/index.css`.
- BUG-CF-160 | CapCut-fix v1.0.14 | Marketing Studio | FIXED
  2026-12-03 — The hero tagline was static ("✦ The Simplest Video
  Agent"); CapCut rotates two taglines. Fix: rotates every 6 s
  between '✦ The Simplest Video Agent' and '✦ Ideas in, videos out'
  (original — NOT "Your Intelligent Content Engine", which is Pippit
  copy).
- BUG-CF-161 | CapCut-fix v1.0.14 | Marketing Studio | FIXED
  2026-12-03 — Idea cards were uniform with no prompt box or per-card
  CTA; CapCut shows distinct cards (Sale Handbag with a prompt box,
  Reference Video, Image Agent). Fix: cards restructured — the first
  shows its prompt box, each has its own CTA ("Use this prompt" /
  "Try it now" / "Create similar") → Create video with the prompt
  prefilled.
- BUG-CF-162 | CapCut-fix v1.0.14 | Marketing Studio | FIXED
  2026-12-03 — Solutions / Products / Templates / Pricing nav items
  were dead (only Home + Vidora Video 2.5 had onClick). Fix: working
  pill-nav dropdowns — Solutions (For small shops / For creators /
  For agencies → Create), Products (Vidora Video 2.5 → video, Vidora
  Image 2.0 → Create image, Vidora Voice → Create audio), Templates
  → Explore, Pricing → local dismissible note ("Vidora has no paid
  plans — Pro features are included free.").
- BUG-CF-163 | CapCut-fix v1.0.14 | Marketing Studio | FIXED
  2026-12-03 — No dark/empty transition while navigating; CapCut's
  content area goes dark/empty while navigating. Fix: `go` helper
  with a 300 ms dark loading overlay ("✦ Vidora" + "Loading..."),
  timer cleared on unmount.
- BUG-CF-164 | CapCut-fix v1.0.14 | Dashboard | FIXED 2026-12-03 —
  The sidebar did not scroll independently: `<aside>` had
  `overflow-y-auto` but no height constraint (parent was `flex
  min-h-screen`). Fix: outer div is now `flex h-screen
  overflow-hidden`, so the sidebar scrolls on its own (the main
  already had overflow-y-auto for home/other views, overflow-hidden
  for studio views).
- BUG-CF-165 | CapCut-fix v1.0.14 | Dashboard | FIXED 2026-12-03 —
  The rotating sidebar promo had only two cards ("Try Video Studio" +
  "Try Vidora Voice"); CapCut's promo slot also rotates a
  Marketing-Studio (Pippit-equivalent) card. Fix: rotation `% 2` →
  `% 3` with a third card ("Try Marketing Studio" / "Create ads that
  sell", ◈ icon, → `setView('marketing')`).
- BUG-CF-166 | CapCut-fix v1.0.14 | Dashboard | FIXED 2026-12-03 —
  No app-level "Loading... N%" screen on navigation (only the
  TemplatesPage 350 ms pill); v16 shows the CapCut loading screen
  (dark content + centred logo + "Loading... N%"). Fix: `loadingPct`
  state + `useEffect` on `view` (climbs +9 every 60 ms to 100, then
  dismisses after 120 ms; cleanup clears the interval; no side
  effects inside a state updater — StrictMode double-invokes them);
  overlay `fixed inset-y-0 right-0 z-30` with
  `left: 'clamp(232px, 22vw, 290px)'` (sidebar stays visible),
  centred logo + "Loading... {pct}%". z-30 sits below the first-run
  splash (z-40) and modals; content stays mounted underneath (visual
  only).

- BUG-CF-167 | CapCut-fix v1.0.14 | Dashboard / AI studios | FIXED 2026-12-03 —
  Found by the v1.0.14 Playwright verify (not in the videos): from
  Marketing Studio, the Dashboard sidebar "Create with AI" did
  NOTHING — the user stayed on the Marketing page. Cause: the
  sidebar items called plain `setView(id)`, a no-op when already on
  that view, while AIStudios keeps its own internal `view` state;
  Marketing Studio has no left rail, so there was no way back except
  the shell's top "Create" tab. Same trap for Video Studio, Design
  Studio and Marketing tools when entered from inside the studio.
  Fix: new `openStudio(id)` in `Dashboard.tsx` — 'create-ai' routes
  through `openCreate('agent')`, the others bump `aiNavNonce`, which
  remounts AIStudios at its initial view (the key already includes
  the nonce); all four studio sidebar items now pass an explicit
  onClick to `navItem` (which honours an override). Test:
  `src/test/v114-v16.test.ts` CF-167 (source-level) + verify
  check "sidebar Create with AI returns from Marketing".

- BUG-CF-168 | CapCut-fix v1.0.14 | Updater | FIXED 2026-12-03 —
  The v1.0.14 version bump missed `APP_VERSION` in
  `src/lib/updater.ts` (still '1.0.13' while package.json was
  '1.0.14'), so the Updates panel would have shown the wrong
  current version and the updater's version comparison would have
  been off by one release. Fix: bumped to '1.0.14'; the per-release
  version tests in `v111-electron.test.ts` / `v113-updater.test.ts`
  (current-version, HelpCenter, audit expectation) bumped to
  1.0.14 as well. The workflow-file assertion ('name:
  Vidora-Setup-1.0.13') and the CHANGELOG v1.0.13 entry stay
  1.0.13 — the workflow is updated via the website at EXE ship
  time, and the CHANGELOG entry is history.

- BUG-CF-169 | CapCut-fix v1.0.14 | Timeline trim (user's own
  recording v18) | FIXED 2026-12-03 — The user dragged a clip's
  right edge left to shorten it, then dragged it right again — it
  only got shorter, never longer. Same for a sticker: it applied
  but could not be stretched to the point she wanted. Root cause:
  `trimClip` in `src/lib/timeline.ts` capped the end edge at
  `clip.sourceDuration ?? clip.duration` — and template
  background/sticker/text items (e.g. `bgItem('violet-dusk', 0, 5)`)
  never set `sourceDuration`, so the cap fell back to the CURRENT
  duration and shrank with every trim. The same bake-the-current-
  duration pattern was in `splitClipAt` (timeline.ts:122) and
  `setClipSpeed` / `setClipDuration` / `baseClip` /
  `addMediaToTimeline` / `addAiMediaClip` / `buildScriptProject` in
  `src/store/projectStore.ts`, and `applyTemplateWithSlots` in
  `src/lib/templates.ts`. Fix: new `isFreeClip(clip)` (text /
  sticker / adjustment / image, or video/audio with no mediaId —
  no real timed source, never capped) and `clipSourceLength(project,
  clip)` (true source length: `clip.sourceDuration`, else the media
  item's duration via `mediaId`, else null = fail open; NEVER the
  current duration). `trimClip` rewritten: free clips have no cap on
  either edge; real media caps at
  `(sourceCap − sourceStart)/speed` (the old formula ignored
  `sourceStart`, so a start-trimmed real clip kept its full end
  room); the start edge clamps so `sourceStart` never goes below 0
  (max left-extension = current `sourceStart / speed`); each edge
  trims INDEPENDENTLY — dragging the end never moves the start and
  vice versa (user clarification 2026-12-03). `setClipSpeed` /
  `splitClipAt` no longer bake a source length onto free clips.
  Tests: `src/test/v114-trim.test.ts` (12 tests: 5s Violet Dusk
  5→2→5→8, sticker 3→2→7, text 4→2→8, image 5→15, real video caps
  at its true source length, media-duration lookup, start-edge stop
  at sourceStart 0, per-edge independence both ways, start-trimmed
  real video loses that much end room, split/speed bake nothing)
  + Playwright trim round-trip in `audit/capcut-fix/v114/verify.mjs`
  at all 5 sizes.

- BUG-CF-170 | CapCut-fix v1.0.14 | Video Studio "📖 Skills"
  button dead | FIXED 2026-12-03 — On the Video Studio page the
  "📖 Skills" button in the prompt row had NO onClick — it did
  nothing at all (found by the v17 probe; the functional-parity
  rule says dead buttons are a failure). Fix: it now scrolls the
  page to the new Skills section (CF-171).

- BUG-CF-171 | CapCut-fix v1.0.14 | Video Studio has no Skills
  section | FIXED 2026-12-03 — CapCut v17 f019–f024 shows "Skills |
  Inspiration" tabs on the Video Studio page: category chips (All /
  Productivity / Marketing / Education / Filmmaking / Lifestyle),
  a "Search skills" box, skill cards (image, title, description,
  creator, count) and a dark detail overlay with a preview, title /
  creator / count, "Use skill", prev/next chevrons and an error
  state ("Something went wrong. Try again." + Retry). Vidora had
  none of it — only a "📖 Skills" button (CF-170) and a separate
  Inspiration rail view. Fix: new `src/lib/skills.ts` (9 Vidora
  Original skills — original titles, descriptions and creator
  names, never CapCut's; `filterSkills` + real local use counts
  in localStorage, starting at 0, same rule as Templates) and a
  Skills section in `VideoStudioPage` (tabs Skills | Inspiration —
  Inspiration navigates to the Inspiration page; chips; search;
  cards; dark detail overlay with prev/next and "Use skill", which
  really works: it records the use, fills the prompt with the
  skill and generates locally; the share button copies the skill
  to the clipboard; if the preview image fails to load, the
  overlay shows the error state with a Retry button — a real
  trigger, not a fake). Tests: `src/test/v114-v17.test.ts`
  (8 tests) + Playwright checks in `verify.mjs`.

- BUG-CF-172 | CapCut-fix v1.0.14 | Design Studio has no Recents
  section | FIXED 2026-12-03 — CapCut v17 f025 shows a "Recents"
  section between the model chips and Inspiration: a "Create new"
  dashed card plus recent design cards. Vidora's Design Studio
  jumped straight from the model chips to Inspiration. Fix: a
  Recents section in `DesignStudioPage` — "Create new" dashed card
  (creates a new project and opens the editor) plus up to 4 recent
  project cards from the store (name + edited date; clicking one
  opens it in the editor), or an honest empty note when there are
  none. Verified in `verify.mjs` at all 5 sizes.

- BUG-CF-173 | CapCut-fix v1.0.14 | Loading overlay is dark for
  light pages | FIXED 2026-12-03 — CapCut v17 f016 shows a WHITE
  loading screen ("Loading... 40%") when opening the (light)
  Video Studio page, while v16's Dreamina (dark) page loads dark —
  the loading screen matches the destination. Vidora's app-level
  "Loading... N%" overlay (CF-166) was always dark. Fix: in
  `Dashboard.tsx` the overlay is now light (`#F5F7F8`, dark text)
  when the destination view is Video Studio or Design Studio, dark
  otherwise (Inspiration is reached inside the studio shell, where
  the Dashboard view stays video-studio, so it is light too).
  Verified in `verify.mjs` (overlay background read mid-load) at
  all 5 sizes.
- BUG-CF-174 | CapCut-fix v1.0.15 | Home "+ Create project" banner
  is a short strip, not CapCut's tall banner | FIXED 2026-12-03 —
  User screenshot (image-f2705068.png, 2026-12-03 07:04 PST) + her
  words "yah bi check kro". Measured: Vidora's banner was 60 px at
  1080 (5.6% of the viewport); CapCut's is 72 px of a 336 px frame
  = 21.4% of the window height, consistent across v13 frames 001–005
  AND v14 frames 001–020 (two independent videos agree). Fix:
  `Dashboard.tsx` banner height is now `21.4vh` (~231 px at 1080,
  ~154 px at 150% zoom), so the proportion holds at every window
  size. NOTE — the parent brief said ~15% (~165 px at 1080); the
  re-measurement says 21.4% (~231 px). The fix follows the measured
  evidence (two videos, 25+ frames); if a live CapCut check says
  otherwise, the height is one number (`21.4vh`) to change.
  Verified in `audit/capcut-fix/v115/verify.mjs` (banner height in
  px + % of viewport) at all 5 sizes.
- BUG-CF-175 | CapCut-fix v1.0.15 | Home banner "+" has no dark
  badge | FIXED 2026-12-03 — CapCut's "+" sits inside a dark-navy
  rounded-square badge (teal "+" inside); Vidora had a plain "+"
  character. Measured from the full-res v13 crop
  (`capcut_banner.png`, 1380×180): badge 41×41 px of a 180 px
  banner (22.8% of the banner height), colour ~(10,28,33) =
  `#0A1C21`, corner radius ~25% of the badge, "+" teal (57,203,205)
  = `#39CBCD`. Fix: the banner now renders the badge span (size
  `calc(21.4vh * 0.228)`, radius `calc(21.4vh * 0.055)`) with the
  teal "+" inside. Evidence note: the user's own screenshot crop
  shows a PLAIN dark "+" with NO badge — but that crop is Vidora's
  own banner (60 px tall at 150% zoom = the 90 px teal strip in her
  1444×166 crop), i.e. she sent a picture of the PROBLEM, not of
  CapCut; the v13 video crop is the CapCut evidence and it has the
  badge. Verified in `verify.mjs` (badge present, dark, square, teal
  "+" inside) at all 5 sizes.
- BUG-CF-176 | CapCut-fix v1.0.15 | Home banner text too small and
  thin | FIXED 2026-12-03 — Vidora's "Create project" was 18 px
  cap height, weight 700; CapCut's is bigger and bolder. Measured
  from the v13 crop: text spans y 92–126 (35 px incl. the "p"
  descender) of a 180 px banner; cap height ≈ 15% of the banner
  height, colour (1,98,109) = `#01626D`, weight 800. Fix: text is
  now `fontSize: calc(21.4vh * 0.21)`, weight 800, colour `#01626D`,
  gap badge→text `calc(21.4vh * 0.144)` (26 px of 180 px in the
  crop). Verified in `verify.mjs` (computed font-size/weight/colour)
  at all 5 sizes.
- BUG-CF-177 | CapCut-fix v1.0.15 | Home banner gradient is
  symmetric; CapCut's is one-way | FIXED 2026-12-03 — Vidora used
  `linear-gradient(90deg,#00D9D9 0%,#67E8F9 50%,#00D9D9 100%)`
  (light centre, teal edges). Measured from the full-res v13 crop
  (rows 30 and 150, averaged): left edge (105,227,226) = `#69E3E2`,
  right edge (57,201,202) = `#39C9CA` — a smooth one-way light-cyan
  → deep-teal gradient (the 7-frame average over v13+v14 confirms
  the left→right fall; the user's single screenshot crop shows a
  symmetric arch, most likely a transient highlight phase — the
  time-averaged video evidence wins). Fix: the banner is now
  `linear-gradient(90deg,#69E3E2 0%,#39C9CA 100%)`. (The first-run
  splash "New project" button keeps the old symmetric gradient —
  different element, no CapCut evidence for it; out of scope.)
  Verified in `verify.mjs` (gradient stop colours sampled at the
  banner's left/right edges) at 1920.
- BUG-CF-178 | CapCut-fix v1.0.15 | Dragged-in video shows only a
  strip in the preview (black opening) | FIXED 2026-12-03 — User
  video v19 (2026-12-03 07:01 PST): 03.mp4 (1080×1080, 2:18, a
  screen recording of CapCut Home) dragged to the timeline shows
  only a ~21% vertical strip (the CapCut Home left sidebar) in the
  preview, the rest pure black, playhead at 00:00:00:00. ROOT CAUSE
  (proved, not guessed): the video's OPENING frames genuinely are
  sidebar + black — CapCut was still loading when the recording
  started — and Vidora faithfully shows frame 0. Proof:
  `audit/capcut-fix/v115/investigate-v19.mjs` (ALL PASS, 0 page
  errors) — a synthetic VP9 video with a black opening (strip 0–2 s,
  full frame 2–6 s) draws the STRIP at t=0 (bbox x 400–644) and the
  FULL centred square at t=3 (bbox x 400–1528); the renderer is
  fine. Fix (UX, in `src/lib/media.ts` + `src/store/projectStore.ts`):
  new `findFirstContentTime(src, duration)` samples candidate times
  (0.25–8 s) and returns the first frame that is mostly non-black
  (`frameHasContent`: >50% of pixels brighter than black — a 21%
  strip does NOT count); `addMediaToTimeline` then moves the
  playhead to that frame, but ONLY if the clip is still selected,
  the playhead is still over the clip and unmoved since the add
  (fire-and-forget, never blocks the add; a genuinely dark video
  resolves 0 and the playhead stays put). Pure helper
  `contentFraction` is unit-tested (`src/test/v115-preview.test.ts`).
  Verified in `verify.mjs`: black-opening video shows full content
  after the add (playhead ~2 s), a normal video stays at ~0.
- BUG-CF-179 | CapCut-fix v1.0.15 | Preview side bars are pure
  black for a square video (blur background does not fill) |
  FIXED 2026-12-03 — CapCut fills the bars beside a square video
  with the video itself, blurred and darkened (blurred-cover
  background). Vidora's bars were pure black (confirmed by the
  brightness grid in `investigate-v19.mjs`: side columns empty at
  t=3). Root cause: `renderTimelineFrame` drew the blurred
  primaryFrame — a CONTAIN frame, mostly transparent — stretched
  over the canvas, so the blur only softened the edges. Fix
  (`src/lib/renderFrame.ts` + `src/lib/compositor.ts`): new shared
  `fitRect()` (one formula for the clip and the background, so they
  can never disagree; `renderClipFrame` now uses it) and the blur
  background is now a COVER draw of the base clip's frame — the
  content rect scaled to cover the whole preview, cropped,
  `blur(24px) brightness(0.6)` — exactly CapCut's look. The base
  frame is now rendered once up front and reused by the normal-mode
  branch (no double render). The background is the raw video (the
  clip's own position/scale are not applied to it, as in CapCut);
  colour/gradient/image backgrounds are unchanged, and the no-base-
  clip case keeps the old stretch-blur. Shared with the offline
  export (same code path), so exports match the preview. Verified
  in `verify.mjs`: side-bar cells are no longer black at 1920 and
  at 150%.
- BUG-CF-180 | CapCut-fix v1.0.15 | Investigated, NOT a bug: is the
  strip a `clip.crop` the renderer applies but the hit-test ignores?
  | RULED OUT 2026-12-03 — The signature fit (teal box square =
  hit-test using the full 1080×1080, drawn content a narrow strip =
  renderer applying a crop) but NO code path sets `crop` on a fresh
  clip: `grep` shows only `PropertiesPanel.tsx` (the manual Crop
  controls) ever assigns `clip.crop`, and `addMediaToTimeline` (the
  single funnel for click, AI-clip add and file-drop overlay adds)
  builds the clip literal with no `crop` field. Empirical proof:
  `investigate-v19.mjs` test 2 — a red-left/blue-right halves video
  shows BOTH halves in the preview at t=0 (left [254,0,0], right
  [0,0,253]). No fix; documented so the hypothesis is not re-opened.
- BUG-CF-181 | CapCut-fix v1.0.16 | Magnet snap chases the dragged
  object's own edges — every body drag ends ~6 px short | FIXED
  2026-12-03 — Found by `audit/capcut-fix/v116/verify.mjs`: a +72 px
  segment drag landed at 2.77 s instead of 3.00 s, a +48 px clip drag
  at 1.77 s instead of 2.00 s, at all 5 sizes. Root cause, proven by
  simulating the snap math step by step: `snapTime` listed the
  dragged object's OWN current edges among its snap candidates, so
  each drag step landed within the 0.25 s magnet window of the edge
  the object had just moved to and snapped back to it — the object
  advanced only on every other step. (A single-move drag with 8
  steps / 9 px steps passed by luck: 0.375 s per step exceeds the
  0.25 s window, so the feedback never triggered.) Fix: `snapTime`
  takes an optional `excludeId` for the dragged clip/segment, and
  `TimelineShell` passes the drag's id at both move call sites; the
  object's own edges are no longer candidates, other objects' edges
  still snap (the magnet gap-close check still passes). Regression
  tests: a 12-step drag simulation lands exactly at 3.00 s
  (`src/test/timeline.test.ts`), and the Playwright move checks now
  pass at all 5 sizes. Pre-existing for clips, exposed by segments
  (v1.0.16 added segment edges to the candidate list).
- BUG-CF-182 | CapCut-fix v1.0.16 | Ctrl/Cmd+click multi-select
  never worked | FIXED 2026-12-03 — Found by the §B regression
  checks in `audit/capcut-fix/v116/verify.mjs` (2nd clip never
  joined the selection). Root cause: the clip div's `onClick`
  passed `e.ctrlKey || e.metaKey` as the additive flag, but
  `onClipPointerDown` — which fires BEFORE the click — called
  `selectClip(clipId)` with no flag, replacing the selection with
  just the clicked clip; the click's additive add then had nothing
  to add to. Fix: pointerdown passes the additive flag through, the
  click handler skips re-selecting on Ctrl/Cmd (it would toggle the
  clip back off), and the store's additive select now toggles (an
  already-selected clip leaves the selection). Verified by the
  Playwright multi-select check at all 5 sizes + a store-level test
  (`src/test/v116-segments.test.ts`). Shift+click range-select does
  NOT exist (no anchor tracking) — pre-existing gap, not built here.
- BUG-CF-183 | CapCut-fix v1.0.16 | A locked track does not block
  clip/segment drags | FIXED 2026-12-03 — Found by the §B
  regression checks: dragging a clip on a locked Video 1 track
  moved it from 0.00 s to 2.00 s. Root cause: the drag handlers
  never checked `track.locked` (the lock button only changed the
  header icon). Fix: `onClipPointerDown` / `onSegmentPointerDown`
  now take the track's `locked` flag and return before starting the
  drag (selection still works — a locked clip can be inspected, just
  not moved or trimmed). Verified by the Playwright lock check at
  all 5 sizes.
- BUG-CF-184 | CapCut-fix v1.0.16 | Ripple delete orphaned effect
  segments | FIXED 2026-12-03 — Found while writing the §B ripple
  regression tests: `rippleDeleteClip` filtered `track.segments`
  only on the clip's OWN track, but effect segments live on the
  track ABOVE the clip — so ripple-deleting a clip left its segments
  behind as orphans (target clip gone, segment unselectable in any
  meaningful way). Fix: the segment filter now runs on EVERY track,
  like `deleteClip`. Regression test in
  `src/test/v116-segments.test.ts` (ripple-delete closes the gap AND
  removes the segments). Note: ripple delete still has no UI toggle
  (the store flag exists; the lib function works) — pre-existing gap,
  not built here.
- BUG-CF-185 | CapCut-fix v1.0.17 | Snap line missing (B-SNAP) |
  FIXED 2026-12-04 — Snap math matched CapCut but there was no
  visual line at all, so a snap landing was invisible. Fix: a 1 px
  teal snap line (`data-testid="snap-line"`) drawn full lane height
  at the snap target while dragging/trimming. Exact look is ASSUMED
  (no CapCut source observed the line). Regression test in
  `src/test/v117-timeline.test.ts` (CF-185) + Playwright
  `audit/capcut-fix/v117/verify.mjs` (snap-line screenshot at 5
  sizes).
- BUG-CF-186 | CapCut-fix v1.0.17 | No main-track magnet (B-MAGNET) |
  FIXED 2026-12-04 — Plain Delete left gaps on the first video
  track; CapCut's main track is always packed. Fix: store flag
  `mainTrackMagnet` (default ON) + toolbar toggle + `P` shortcut;
  `closeGapsOnMainTrack` packs the first video track from 0 in time
  order on delete/trim/move-release and immediately when the magnet
  is toggled ON (own undo entry). Only the first video track packs.
  Regression test in `src/test/v117-timeline.test.ts` (CF-186) +
  Playwright magnet checks.
- BUG-CF-187 | CapCut-fix v1.0.17 | Ripple delete has no UI
  (B-RIPPLE) | FIXED 2026-12-04 — The lib function and store flag
  existed but there was no toggle, button, menu entry or binding, so
  ripple delete was unreachable. Fix: toolbar Ripple toggle +
  toolbar Ripple-delete button + clip-menu "Ripple delete" +
  "Close Gap" on a selected gap + `Shift+Delete`. Regression test in
  `src/test/v117-timeline.test.ts` (CF-187) + Playwright ripple
  checks.
- BUG-CF-188 | CapCut-fix v1.0.17 | Shift+click range-select
  missing (B-SELECT) | FIXED 2026-12-04 — Shift+click did nothing;
  CapCut selects every clip on the anchor's track between the anchor
  and the clicked clip. Fix: `selectRange` in the store + Shift+click
  wiring in `TimelineShell.tsx`. Cross-track range is ASSUMED
  (falls back to a plain select). Regression test in
  `src/test/v117-timeline.test.ts` (CF-188) + Playwright range
  checks.
- BUG-CF-189 | CapCut-fix v1.0.17 | Box-select marquee missing
  (B-SELECT) | FIXED 2026-12-04 — Dragging on empty timeline space
  did nothing; CapCut box-selects the clips the marquee touches.
  Fix: marquee overlay + `selectBox` (Shift = additive) in
  `TimelineShell.tsx` / the store. Regression test in
  `src/test/v117-timeline.test.ts` (CF-189) + Playwright marquee
  checks.
- BUG-CF-190 | CapCut-fix v1.0.17 | Linked clips do not follow
  (B-LINK) | FIXED 2026-12-04 — A detached audio clip and a text
  overlay stayed put when their video moved/trimmed, and deleting
  the video left them orphaned (Phase 1 §B DIFF). Fix: linked
  move/trim (clamp)/delete/select via `linkedSetFor` /
  `linkedClipsFor` / `clampLinkedClipToSpan`; `~` toggles linkage
  (store flag, default ON); Arrange menu Link/Unlink + "Link to
  clip below"; `Ctrl+Shift+S` detaches audio. Link is directional:
  deleting a follower never deletes its leader (plain click selects
  the whole linked set, so Alt+click selects only the follower).
  No sync-slip warning is built. Regression test in
  `src/test/v117-timeline.test.ts` (CF-190) + Playwright B-LINK
  checks (detached audio + text overlay).
- BUG-CF-191 | CapCut-fix v1.0.17 | Segments do not follow their
  clip (B-SEGLINK) | FIXED 2026-12-04 — v1.0.16's absolute-span rule
  kept an effect segment at fixed times while its clip moved, so the
  effect slid onto different pictures. Fix: while linkage is ON a
  segment follows its clip on move/trim/split/delete (linked follow
  is now the default); the v1.0.16 absolute-span rule is the
  UNLINKED case. Linked trim is a CLAMP to the clip's new span, not
  a shift by the trim delta (the behavior card's literal "shift by
  delta" reading was wrong — shifting would move the segment onto
  different pictures). A segment crossing a split point splits in
  two; linked CLIPS are not split (ASSUMED). Regression test in
  `src/test/v117-timeline.test.ts` (CF-191) + Playwright B-SEGLINK
  checks. `docs/behavior/E-FX-SEGMENT.md` updated accordingly.
- BUG-CF-192 | CapCut-fix v1.0.17 | Shortcuts wrongly removed in
  v1.0.1 (B-SHORTCUTS) | FIXED 2026-12-04 — `M` (markers),
  `Shift+Delete` (ripple delete) and `Ctrl+D` (duplicate) were
  removed on Web-only evidence; CapCut Desktop has all three. Fix:
  restored, plus `Q`/`W` ripple-trim, `P` magnet, `~` linkage,
  `Escape`, up/down (track move), `Home`/`End`, `Shift+M`,
  `Ctrl+Shift+B` split-all, `Ctrl+G` group, `Ctrl+T` text,
  `Ctrl+L` link. `J`/`K`/`L`, `I`/`O`, `;`/`'`, `X` stay ASSUMED
  (not built). Regression test in `src/test/shortcuts.test.ts` +
  Playwright shortcut checks.
- BUG-CF-193 | CapCut-fix v1.0.17 | Q/W ripple-trim missing
  (B-SPLIT) | FIXED 2026-12-04 — No way to trim a clip to the
  playhead and close the gap. Fix: `Q` trims the clip's start to
  the playhead (removing everything before it, rippling left),
  `W` trims the end; `Ctrl+Shift+B` splits ALL clips at the
  playhead. Regression test in `src/test/v117-timeline.test.ts`
  (CF-193) + Playwright Q/W / split-all checks.
- BUG-CF-194 | CapCut-fix v1.0.17 | No gap selection / Close Gap
  (B-RIPPLE) | FIXED 2026-12-04 — Clicking an empty gap selected
  nothing and there was no way to close a gap except by dragging.
  Fix: gap select (click an empty gap) + "Close Gap" menu/toolbar
  action (`closeGap` in the store). Regression test in
  `src/test/v117-timeline.test.ts` (CF-194) + Playwright gap
  checks.
- BUG-CF-195 | CapCut-fix v1.0.17 | Solo/volume/rename/height
  missing in track headers (B-TRACKS) | FIXED 2026-12-04 — Track
  headers had hide/lock only. Fix: solo header button, per-track
  volume, double-click rename, height drag, track menu (hide/lock/
  solo/mute/rename/delete). Ducking, track roles and mic input are
  NOT built. Regression test in `src/test/v117-timeline.test.ts`
  (CF-195) + Playwright B-TRACKS checks.
- BUG-CF-196 | CapCut-fix v1.0.17 | No trim readout while trimming
  (B-TRIM) | FIXED 2026-12-04 — A trim drag showed no numbers, so
  the user could not see how much was trimmed. Fix: a readout
  (`data-testid="trim-readout"`) showing the total delta from drag
  start and the resulting duration (e.g. `-2.00s · 8.00s`).
  Regression test in `src/test/v117-timeline.test.ts` (CF-196) +
  Playwright trim-readout checks.
- BUG-CF-197 | CapCut-fix v1.0.17 | Zoom-to-fit on Shift+F,
  frame-step on Ctrl+arrows (B-SHORTCUTS) | FIXED 2026-12-04 —
  Zoom-to-fit was on `Shift+F` and frame step on `Ctrl+←/→`; CapCut
  Desktop uses `Shift+Z` for zoom-to-fit and bare `←/→` for frame
  step. Fix: rebound (Shift+F now does nothing, Ctrl+arrows are
  free). Regression test in `src/test/shortcuts.test.ts` +
  Playwright Shift+Z / bare-arrow checks.
- BUG-CF-198 | CapCut-fix v1.0.17 | Trim drag trapped by its own
  snap target | FIXED 2026-12-04 — Found by the Playwright
  verify harness (diag): a trim drag is incremental (origin resets
  each pointermove), so a snap target equal to the edge's CURRENT
  position zeroed the delta on every move — a slow trim of an edge
  starting exactly on another clip's edge (the common packed case)
  did nothing at all (readout `+0.00s · 10.00s`). Fix: new lib
  function `snapTrimDelta` (`src/lib/timeline.ts`) ignores a no-op
  snap and uses the raw delta otherwise; `snapEdge` in
  `TimelineShell.tsx` uses it; the trim readout now shows the TOTAL
  delta from drag start. Regression test in
  `src/test/v117-timeline.test.ts` (CF-198, 3 tests) + Playwright
  trim check (readout exactly `-2.00s · 8.00s`).
- BUG-CF-199 | CapCut-fix v1.0.17 | Right-click destroys a
  multi-selection | FIXED 2026-12-04 — Found by the Playwright
  verify harness: `onClipPointerDown` had no button check, so a
  right-click's pointerdown called plain `selectClip` and reset the
  selection to 1 clip before the context menu opened — Group/
  Ungroup could never run from the menu. Fix: early
  `if (e.button !== 0) return;` in `onClipPointerDown` and
  `onSegmentPointerDown` (the segment's own contextmenu handler
  selects it, so that path is safe; this also stops a spurious undo
  `snapshot()` on segment right-click). The contextmenu-handler
  guard (`if (!selectedClipIds.includes(clip.id)) selectClip`) is
  kept as well. Regression test in Playwright
  (`menu/1920: right-click keeps the 2-clip selection`).
- BUG-CF-200 | CapCut-fix v1.0.17 | Timecode frame off-by-one |
  FIXED 2026-12-04 — Found by the Playwright verify harness (bare
  arrow frame step looked like it did nothing): `formatTimecode`
  in `src/lib/renderFrame.ts` used
  `Math.floor((t % 1) * fps)`; `10 + 1/30` s floored to frame 00
  instead of 01 (0.9999… float), so a frame step showed `10:00`
  twice. Fix: round to the nearest frame first
  (`Math.round(t * fps)`) and derive h/m/s/f from total frames.
  Regression test in `src/test/v117-timeline.test.ts` (CF-200, 2
  tests) + Playwright bare-arrow check (playhead 10.033…,
  timecode `10:01`).
- BUG-CF-201 | CapCut-fix v1.0.17 | Arrange submenu opens below
  the viewport fold | FIXED 2026-12-04 — Found by the Playwright
  verify harness: the clip menu opens at the click point in the
  timeline (bottom of the screen) and its submenus opened DOWNWARD
  (`top-0`), so the Arrange submenu (Group / Link / Unlink /
  compound) sat below the viewport fold (Group at y 1086–1114 on a
  1080 screen) and could not be clicked with the mouse at all —
  not even a force click or a raw CDP mouse click reaches it. Fix:
  all 7 context-menu submenus in `TimelineShell.tsx` now open
  UPWARD (`bottom-0`, aligned to the parent button's bottom);
  these menus always open in the timeline area (lower screen), so
  upward is safe. Regression test in Playwright
  (`menu/<size>: Arrange submenu sits inside the viewport`, Group
  at y 936–964 of 1080).
- BUG-CF-202 | CapCut-fix v1.0.17 | Shift+Z zoom-to-fit is a dead
  end | FIXED 2026-12-04 — Found by the Playwright verify harness:
  the `zoomToFit` shortcut is bound to `shift+z` (unit test only
  checked the binding) and `App.tsx` dispatches
  `vidora:zoom-to-fit` for it, but NOTHING listened for that event
  — unlike `vidora:open-inspector-basic` and
  `vidora:preview-fullscreen`, which have listeners — so Shift+Z
  did nothing at all (the zoom slider stayed at 24). Fix: a
  `vidora:zoom-to-fit` listener in `TimelineShell.tsx` that sets
  the zoom so the whole timeline (duration + the 10 s of padding
  the lanes reserve, at least 30 s) fills the lanes' visible
  width (`setZoom` clamps to 8–120 px/s). Regression test in
  Playwright (`zoom/<size>: Shift+Z zoom-to-fit changes the zoom`).
- BUG-CF-203 | CapCut-fix v1.0.18 | Content hard-coded in code;
  a bad data file would render silently wrong | FIXED 2026-12-04 —
  Phase 3 (master build): all 11 catalogs (14 classic effects, 7
  filter tools, 62 GLSL effects, 32 transitions, 29 sticker bases,
  46 templates, 30 backgrounds, 39 LUTs, 40 fonts, 50 text presets,
  24 avatars) lived as code literals in 10 lib modules, so adding
  one look meant editing code. Fix: the catalogs now live in
  `src/data/*.json` and one loader (`src/lib/catalog.ts`)
  validates every entry — duplicate id, missing field, unknown
  row, unknown engine/pattern, dangling template reference — and
  THROWS naming the catalog, the entry id and the problem (dev and
  prod; never silently renders wrong). The 10 lib modules are thin
  loaders; public APIs and ids are unchanged. Regression test in
  `src/test/v118-data.test.ts` (CF-203: duplicate id, missing
  field, unknown row, unknown engine, unknown pattern, dangling
  presetId all throw).
- BUG-CF-204 | CapCut-fix v1.0.18 | Row assignment by regex /
  first-12 slices in the panels | FIXED 2026-12-04 — The panels
  assigned tiles to rows with hand-written regexes
  (`keywordFilter`) and `slice(0, 12)` / `slice(-12)`, so a row
  could silently show the wrong tiles and adding a tile meant
  editing panel code. Fix: every entry carries its `rows` in the
  data file; the panels filter on `rows` only
  (`d.rows.video.includes(...)`, `t.rows.includes(...)`). The
  migration (`scripts/migrate-catalogs-to-json.mts`) replicated
  the old panel filters verbatim and verified the JSON against the
  pre-move catalogs (counts, fields, CSS outputs, all 232 sticker
  SVGs, all 39 LUT data arrays with max diff 2.2e-16); the snapshot
  is `audit/capcut-fix/v118/pre-move-snapshot.json`. Regression
  test in `src/test/v118-data.test.ts` (CF-204: one test item per
  shipped data file loads with its row, no code change).
- BUG-CF-205 | CapCut-fix v1.0.18 | Catalog move could silently
  lose entries | FIXED 2026-12-04 — Moving 11 catalogs to JSON
  by hand risks dropping or renaming an entry with no signal.
  Fix: the migration verified every catalog against the pre-move
  source (see CF-204), and the suite pins the shipped counts and
  ids: 14 + 7 effects/tools, 62 GLSL, 32 transitions, 232 stickers
  (29 bases), 46 templates, 39 LUTs. Regression test in
  `src/test/v118-data.test.ts` (CF-205).
- BUG-CF-206 | CapCut-fix v1.0.18 | Pro badges hard-coded and
  inconsistent across panels | FIXED 2026-12-04 — Pro was a
  per-panel hard-code: Filters checked `n === 'Christmas'`,
  Stickers had `STICKER_PRO_NAV`, Effects gated the whole Body
  "Pro" row (`isBodyPro`), and Transitions had an explicit NO-Pro
  rule — so a Pro diamond could appear on the wrong tiles and the
  nav diamond disagreed with the tiles. Fix: Pro is per-item
  (`pro` on each entry, evidence-backed only — 4 Christmas LUTs,
  the 4K tool, the 12 Stylize effects, the 14 Vision Board /
  Pumpkin Spice sticker bases, the 8 featured templates) and the
  nav diamond comes from each file's `proRows`; the Transitions
  NO-Pro rule is reversed (all 32 are `pro: false` today — v15
  frames show diamonds but at 640w they cannot be attributed to
  named tiles, so the exact set stays ASSUMED for Phase 9).
  Regression test in `src/test/v118-data.test.ts` (CF-206) +
  updated `src/test/v114-panels.test.ts` (CF-096).
- BUG-CF-207 | CapCut-fix v1.0.18 | Rows could silently go empty;
  10 GLSL effects and 12 templates have no nav row | FIXED
  2026-12-04 — The row move exposed pre-existing gaps the old
  regexes hid: 10 GLSL effects have no video row (7 Distort —
  pixel-mosaic, wave-bend, ripple-pond, barrel-bend, pinch,
  stretch-warp, wobble — plus 3 Retro: eight-mm, cross-process,
  lomo-pop) and 12 templates have no row (6 Outro + 6 Promo).
  They are reachable only via Search / 'For you' today — a Phase
  5 content gap, not a migration error; the migration preserves
  the behaviour exactly (the 3D row holds only tilt-shift: the
  'tilt' regex matched it, so the Distort fallback never fired).
  The suite now pins the exact empty sets so a future content
  change shows up as a test failure, not a silent disappearance.
  Regression test in `src/test/v118-data.test.ts` (CF-207).
- BUG-CF-208 | CapCut-fix v1.0.18 | LUTs were code-only arrow
  functions | FIXED 2026-12-04 — Each built-in look was an inline
  arrow function, so the looks could not live in a data file.
  Fix: every look is a declarative `transform` (affine / lum /
  lum-affine) in `src/data/luts.json`; `interpretLutTransform`
  turns it back into the colour function and `generateLut(8, …)`
  rebuilds the data — verified by the migration at max abs diff
  2.2e-16 (one floating-point rounding) across all 39 looks.
  Regression test in `src/test/v118-data.test.ts` (CF-208: every
  look's generated data matches the shipped data to < 1e-9).
- BUG-CF-209 | CapCut-fix v1.0.18 | Sticker SVGs double-wrapped
  `<svg><svg>` | FIXED 2026-12-04 — Found by the v118 probe
  (not the suite — the old regex only checked the svg prefix):
  the migration stored each sticker base's `svgTemplate` as the
  FULL `<svg>…</svg>` string, but `src/lib/stickers.ts` wrapped
  it again with `wrapSvg`, so every one of the 232 stickers
  rendered as a nested `<svg>` inside `<svg>` (visually identical
  by luck — the inner svg defaults to 100% of the outer viewport
  — but not byte-identical to the catalog). Fix: the expansion
  uses `resolveStickerSvg(...)` with no extra wrap (`wrapSvg`
  stays for `shapeSvg`, which builds inner content). Regression
  test in `src/test/v118-data.test.ts` (CF-205: every expanded
  svg has exactly one `<svg` and ends with `</svg>`).
- BUG-CF-210 | CapCut-fix v1.0.19 | Classic row hid GLSL effects
  whose data rows include Classic | FIXED 2026-12-05 — Found
  while writing the v119 verify: `src/components/EffectsPanel.tsx`
  special-cased the Classic row as `{ classic: EFFECT_CATALOG,
  glsl: [] }`, so the new Thorn Border entry (rows.video
  ['Classic', 'Edits']) never appeared on Classic — the panel was
  not data-driven for that row. Before Phase 4 no GLSL entry
  carried the Classic row, so the special case was equivalent to
  the data; the new entry exposed it. Fix: Classic now returns
  the classic effects AND `GLSL_EFFECT_CATALOG` filtered by
  `rows.video.includes('Classic')`, like every other row.
  Verified by `audit/capcut-fix/v119/verify.mjs` (Classic row =
  14 classic + Thorn Border at all 5 sizes).
- BUG-CF-211 | CapCut-fix v1.0.20 | Version pins | FIXED 2026-12-05 —
  The v1.0.20 version bump changed `package.json`, `APP_VERSION`
  and the HelpCenter "What's new" to 1.0.20 but missed the five
  version-pin tests in `src/test/v111-electron.test.ts` (version is
  1.0.19; HelpCenter says what is new in v1.0.19) and
  `src/test/v113-updater.test.ts` (version is 1.0.19; HelpCenter
  Updates section; audit version expectation is 1.0.19), so the
  suite fell to 768/773 after the bump. Fix: all five pins updated
  to 1.0.20 (same class as CF-115 — a stale expectation, not an
  app bug). Verified by the full suite: 773/773 green.

## Deferred (not bugs — scheduled engine work, honestly labelled in the UI)

- BUG-D2 | Phase 2 → Phase 9 | Colour | FIXED 2026-11-24 (v1.0.0) —
  Generic lens correction is real now: `lib/lens.ts` implements a
  radial-distortion k1 model (`distortPoint`, 12×12 `lensGrid`), the
  compositor remaps each clip through the grid, and the Adjustment
  panel has a Lens correction checkbox + Strength slider (−1…1, 0.05
  steps). Honest scope: no camera/lens profile — adjust by eye;
  negative straightens barrel lines, positive fixes pincushion. The
  panel says so. Verified by the Phase 9 audit (M-LENS, slider sets
  0.50 and it is stored in the project) and `src/test/phase9.test.ts`
  (centre unchanged, k=0 identity, corner clamping).
- BUG-D3 | Phase 2 | Colour | FIXED 2026-11-22 (v0.3.2) — Blend
  modes now apply live in the preview via `drawBlended` in
  `PreviewArea.tsx`; they are no longer deferred. (Was: stored per
  clip and applied only in the full export render.)
- BUG-D4 | Phase 1 → Phase 4 | Speed | FIXED 2026-11-23 (v0.5.0) —
  Pitch preservation is real now: the engine sets `preservesPitch` on
  every media element (browser pitch-preserving rate control, the same
  mechanism the reference uses) and the Web Audio modulated-delay pitch
  shifter drives the voice-changer presets. The Speed section note now
  describes the real behaviour. Verified by the Phase 4 audit
  (J-PITCH, 31/31) and `src/test/audio.test.ts`.
- BUG-P4-001 | Phase 4 | Voiceover | FIXED 2026-11-23 (found during
  the build, before the audit) — A recorded voiceover could silently
  vanish: MediaRecorder webm often has no finite duration in a plain
  audio element, so `probeAudio` returned `duration: undefined` and
  `addVoiceoverClip` returned early with no clip and no message. Fix:
  the store action takes the recorded seconds as a fallback
  (`addVoiceoverClip(blob, name, durationSeconds)`) and the panel
  passes the timer value; the clip is never dropped. Also: very short
  recordings now show "Recording too short — nothing saved." instead
  of failing silently. Verified by the Phase 4 audit (J-VOICEOVER,
  fake media device, 31/31).
- BUG-P4-002 (audit harness, not an app bug) | Phase 4 | Audit | FIXED
  2026-11-23 — The Phase 4 audit read the markers baseline while a
  clip was still selected, so the Properties summary (which only shows
  the marker count with no clip selected) was not visible and the
  baseline read −1. Fix: the baseline is now read in the no-clip
  (mixer) state, where it is 0 in a new project. Audit re-ran 31/31
  PASS after the fix.
- BUG-P4-003 | Phase 4 | Speed note | FIXED 2026-11-23 (found during
  the build, before the audit) — The Speed-section note said "Pitch is
  kept by the Web Audio pitch shifter", which is wrong: pitch at
  changed speed is kept by the browser's native `preservesPitch`
  playback; the Web Audio shifter is only used for voice-changer
  presets. Fix: the note now says so plainly (J-PITCH card updated
  the same way). Verified by the Phase 4 audit (J-PITCH checks the
  corrected note text).
- BUG-P5-001 | Phase 5 | Preview compositing | FIXED 2026-11-23
  (found during the build, before the audit) — In normal (non-split /
  non-PiP) mode the preview drew ONLY the last visible clip, so a
  text or sticker overlay on the text track HID the video underneath
  (a template's video slot + title showed the title on black). Fix:
  `PreviewArea.tsx` now composites ALL visible clips bottom-to-top —
  Backgrounds clips first, then the base video/image clip (with its
  transition-in, using base-local time), then text/sticker overlays —
  and a background clip renders full-frame via `renderBackgroundFrame`.
  Verified by the Phase 5 audit (BUG-P5-001 pixel check: 24,569
  colourful video pixels under the text + 3,457 near-white text
  pixels, `audit/phase5/N-GLSL/video-plus-text.png`).
- BUG-P6-001 | Phase 6 | AI clips | FIXED 2026-11-23 (found in the
  pilot quality review) — The 5 variants of one scene looked nearly
  identical (same palette, same motion direction). Fix: each variant
  now gets a per-seed palette hue jitter (±22°) in `render_clips.py`
  so variants are visually distinct; verified in the pilot re-review
  (frames at t=0.5 vs t=3.0 differ, scenes distinct).
- BUG-P6-002 | Phase 6 | AI clips | FIXED 2026-11-23 (found in the
  pilot quality review) — Sunrise scene was washed out: pale sky, sun
  barely visible. Fix: darker sky gradient + a solid sun disc on the
  horizon in `painters.py`; verified in the pilot re-review.
- BUG-P6-003 | Phase 6 | Generation pipeline | FIXED 2026-11-23
  (found during generation) — 15 s tracks at 120 BPM are not
  bar-aligned (7.5 bars), so a "loopable" track would click on repeat.
  Fix: `make_prompts.py` falls back to 96 BPM when a style's BPM does
  not divide the duration; verified by `phase6.test.ts`
  (bar-alignment check on all 100 tracks).
- BUG-P6-004 | Phase 6 | Generation pipeline | FIXED 2026-11-23
  (found during the pilot) — `random.Random.randint` has no `size`
  kwarg (noise-grain crashed on the first texture); and the renderers'
  `--only` runs OVERWROTE `generation/state.json`, losing entries.
  Fix: grain uses a numpy RandomState; all four renderers merge state
  by id (`_merge_state`).
- BUG-P6-005 | Phase 6 | AI music | FIXED 2026-11-23 (found by the
  quality filter after the full render) — ALL 8 Acoustic + ALL 8 Jazz
  tracks failed the silence check (11–15% of samples below −60 dBFS,
  longest gap only ~190 ms — micro-gaps between decaying tones, not
  dead air). Cause: both styles had `pad: False` + `arp: False`, so
  nothing sounded continuously between sparse melody notes. Fix: pad
  bed enabled for Acoustic + Jazz in `generation/make_prompts.py`
  (prompts regenerated — diff confirms only the 16 `pad` flips);
  silence now 4–5%. The in-browser fallback renders the same pattern,
  so it matches the MP3s.
- BUG-P6-006 | Phase 6 | AI music | FIXED 2026-11-23 (found by the
  quality filter) — ALL 8 Jazz tracks failed BPM detection (estimator
  read 127.7 or 63.8 instead of 96 — ratios 4/3, 2/3). Cause: the
  syncopated "break" kicks at steps 0/7/10 make 3-step onset intervals
  dominate the autocorrelation; the beat lag (62) trailed the winner
  by 3%. Fix: accented hats on every beat were NOT enough (kicks
  dominate onsets) — soft kicks added on beats 2/3/4, gain 0.4
  (measured: 0.3 still fails, 0.4 passes at 96.8). Same change mirrored
  in the TS fallback (`src/lib/audio.ts`).
- BUG-P6-007 | Phase 6 | AI SFX | FIXED 2026-11-23 (found by the
  quality filter) — 6 SFX decoded from MP3 at peak 1.00–1.06 (clipping)
  although the float mix was normalized to 0.89: MP3 encoding overshoots
  sharp transients by up to ~19%. Fix: SFX normalized to peak 0.80 in
  `generation/render_sfx.py`; all 100 SFX re-rendered, filter passes.
- BUG-P6-008 | Phase 6 | AI clips | FIXED 2026-11-23 (found by the
  quality filter) — ALL 10 "pulse" clips (Grid 061–065, Bloom 096–100)
  showed no motion (frame diff 0.01–0.04): the pulse motion graph used
  a STATIC crop — only the overlay drifted. Fix: the crop now
  oscillates (±48 px x, ±27 px y over the 6 s cycle) in
  `generation/render_clips.py`; 10 clips re-rendered, filter passes.
- BUG-P6-009 | Phase 6 | AI images | FIXED 2026-11-23 (found by the
  quality filter) — Both vignette frames (ai-frame-05, ai-frame-15)
  failed the transparent+opaque check. Cause (two layers): the mask
  fill was 170, so no pixel reached alpha 255 — fixed to 255 — and
  then GaussianBlur darkened the canvas edge to 245 anyway. Fix: a
  solid 12 px rim drawn at the edge after the paste (visually the
  darkest part of the vignette); frames re-rendered, filter passes.
- BUG-P6-010 | Phase 6 | Build tooling | FIXED 2026-11-23 (found by
  `npm run build:assets`) — Two Phase 6 edits broke the asset build:
  (1) a `\\'` escape in the provenance string in
  `scripts/build-assets.mjs` (SyntaxError); (2) `src/lib/aiLibrary.ts`
  imported `assets/ai-manifest.json` without an import attribute, which
  Node 24 type-stripping rejects (`ERR_IMPORT_ATTRIBUTE_MISSING`).
  Fix: double-quoted string; `with { type: 'json' }` on the import
  (valid for Vite too). `build:assets` passes (1,089 entries).
- BUG-D5 | Phase 1 → Phase 8 | Export | FIXED 2026-11-24 (v0.9.0) —
  Full offline export is real: `src/lib/exportEngine.ts` renders frame
  by frame through the shared compositor (`renderTimelineFrame`) and
  encodes with mediabunny (WebCodecs) — MP4/MOV (H.264 + AAC) or WebM
  (VP9/VP8 + Opus), 360p–4K, 24/25/30/50/60 fps, quality tiers with
  real bitrates, plus the audio mix (OfflineAudioContext 48 kHz:
  volume, fades, keyframed volume, ducking, mute/solo, master, 3-band
  EQ, 120 Hz highpass) — rendered narration/TTS WAVs now export too.
  Audio-only WAV, GIF (10 fps, 320 px, first 30 s), PNG image sequence
  and cover frame are real exports, and a background queue (one job at
  a time, cancel, re-run, re-download) runs in `src/lib/exportQueue.ts`.
  Honest limits that stay: no H.265 (no browser encoder exists), no
  MP3 (audio-only is WAV), voice-changer presets are preview-only,
  reversed clips are silent as in preview. Verified by 23 Phase 8
  unit tests and the Phase 8 audit (real MP4/WebM file ffprobed:
  h264/vp9 + aac/opus, duration ≈ project).
- BUG-D7 | Phase 1 → Phase 2 retrofit | Timeline | FIXED 2026-11-22 —
  Audio waveform on timeline clips: implemented in the parity retrofit.
  `probeAudioPeaks` decodes imported audio with `AudioContext` and
  stores 64 normalised peak buckets on the media item
  (`MediaItem.peaks`, optional so old projects still validate);
  `TimelineShell` draws the peaks as white bars inside audio clips.
  Decode failure is tolerated (clip renders without a waveform).
  Unit-tested (`src/test/media.test.ts`).
- BUG-D11 | Phase 3 → Phase 9 | Captions | FIXED 2026-11-24 (v1.0.0) —
  .ass import works now: `parseAss` in `lib/captions.ts` reads the
  [Events] Format line for column order, parses Dialogue lines only,
  strips `{...}` override tags, turns `\N` into a newline and `\h`
  into a space, skips comments and malformed lines, and throws when a
  file has no dialogue at all. The Captions panel accepts
  .srt/.vtt/.ass. Honest scope: .ass styles are NOT imported — cues
  use the current caption style; .lrc is still not supported (the
  panel says so). Verified by the Phase 9 audit (M-ASS: two cues
  imported from a real .ass file) and `src/test/phase9.test.ts`.
- BUG-P3-003 | Phase 3 audit harness | FIXED 2026-11-23 (main-agent
  verification) — `npm run audit:phase3` crashed on a fresh machine:
  it wrote its SRT fixture into /tmp/audit-media without creating the
  directory, and it needed a test.mp4 that only existed because an
  earlier run had left one in /tmp (wiped by the service restart).
  Fix: the script now creates /tmp/audit-media itself and regenerates
  test.mp4 with ffmpeg (2s test pattern) when missing. Audit re-ran
  31/31 PASS after the fix.
- BUG-D1 | Phase 2 → Phase 7 | Colour | FIXED 2026-11-24 (v0.8.0) —
  Real translation-only stabilization: radix-2 FFT phase correlation
  on sampled frames gives a per-frame camera translation, the
  trajectory is low-pass smoothed, and the inverse translation is
  applied in the preview (zoom-in hides the borders). Honest scope:
  rotation, scale and rolling-shutter wobble are NOT corrected and the
  panel says so. Verified by `src/test/phase7.test.ts` (FFT round-trip,
  phase correlation recovers a known +5/+3 shift, growing camera path)
  and `npm run audit:phase7` 61/61 (shaky fixture analysed, toggle on).
- BUG-D6 | Phase 2 → Phase 7 | Speed | FIXED 2026-11-24 (v0.8.0) —
  Real optical-flow slow motion: block-matching motion estimation
  (16×16 blocks, sum-of-absolute-differences search) + motion-
  compensated warp renders a new 2× frame-rate copy. Honest scope:
  it is block matching, not a neural flow model; fast/complex motion
  can smear, and the preview slow-mo itself stays frame-blend (the
  panel says so). Verified by phase7 tests (translating-square midpoint
  + motion-vector direction) and the Phase 7 audit (rendered copy
  lands on the timeline).
- BUG-D8 | Phase 3 → Phase 7 | Captions | FIXED 2026-11-24 (v0.8.0) —
  Real speech-to-text now exists in two honest paths: in-app dictation
  via browser speech recognition (microphone — the browser cannot
  listen to a clip file, and the panel says so) and the offline Vosk
  pipeline `tools/transcribe.py` (vosk-model-small-en-us-0.15,
  Apache-2.0, CPU-only) that transcribes a file to word-timed SRT +
  `.words.json`, importable with the existing SRT import. Honest scope:
  Whisper itself is NOT used — Vosk small model instead (it hears
  "Vidora" as "vid aura"; the pipeline loop test avoids that word).
  The pasted-transcript path remains. Verified by the Piper→Vosk loop
  test (`tools/test_pipeline.sh` → "PIPELINE LOOP OK") and the Phase 7
  audit (both paths named in the panel).
- BUG-D9 | Phase 3 → Phase 7 | Motion tracking | FIXED 2026-11-24
  (v0.8.0) — Automatic tracking: normalised cross-correlation template
  matching follows the subject frame by frame from one click (or the
  frame centre) and writes the same `tracking.points` the manual tool
  uses, so points stay editable by hand. Honest scope: fast motion,
  occlusion or a changing shape can lose the lock — points stop at the
  last good match and the panel says at which time. Verified by phase7
  tests (dot tracked across 5 frames) and the Phase 7 audit (Track
  button correctly disabled until a target clip is chosen).
- BUG-D10 | Phase 3 → Phase 4/7 | Text-to-speech | FIXED 2026-11-24
  (v0.8.0, partial — see D5) — Real TTS audio now exists: the offline
  Piper pipeline `tools/narrate.py` (en_US-lessac-medium, CC-BY,
  22050 Hz WAV) renders narration to a real audio clip on the timeline
  (volume, fades, EQ, ducking all work). The remaining gap closed in
  v0.9.0: BUG-D5 is fixed, so the rendered WAV now exports with the
  audio mix. Fully fixed as of Phase 8.
- BUG-D12 | Phase 4 → Phase 7 | Audio | FIXED 2026-11-24 (v0.8.0) —
  Real vocal isolation: centre-channel (mid/side) separation — "Isolate
  voice" renders the mid stem, "Remove voice" renders the side stem,
  both as new WAV audio clips. Honest scope: this is the standard
  karaoke/centre-extraction technique, NOT ML stem separation; it works
  best on centre-panned vocals and the panel says so. Verified by
  phase7 tests (centre 440 Hz vs side 880 Hz split exactly) and the
  Phase 7 audit (voice stem renders as a new clip).
- BUG-P7-001 | Phase 7 | Stabilization | FIXED 2026-11-24 — The
  phase-correlation cross-power spectrum used Fa·conj(Fb), which peaks
  at the NEGATIVE shift (test: expected +5, got −5). Fix: conj(Fa)·Fb
  (see the comment in `phaseCorrelation`); the returned (dx, dy) is now
  the shift of B's content relative to A. Unit-tested.
- BUG-P7-002 | Phase 7 | Stabilization | FIXED 2026-11-24 — The
  correlation peak was divided by n a second time (`best / n`) even
  though the inverse FFT already scales by 1/n, so the peak read
  ~0.0005 and fell below the 0.05 motion threshold — stabilization
  never detected any motion. Fix: return `best` directly (peak 0.96 on
  the dot-pattern test). Unit-tested.
- BUG-P7-003 | Phase 7 | Stabilization | FIXED 2026-11-24 — The
  compositor drew the stabilized frame with `sx + dx`, which shifts
  the image the WRONG way: moving the image right by c means the source
  window must start c to the LEFT. Fix: `sx - dx` / `sy - dy` with the
  geometry noted in the comment.
- BUG-P7-004 | Phase 7 | Stabilization | FIXED 2026-11-24 — The
  panel's "average shake" was the mean |path| (distance from frame 0),
  so a smooth pan read as huge shake. Fix: mean |raw − smoothed|
  deviation — a smooth pan now correctly reads ~0 shake.
- BUG-P7-005 | Phase 7 audit harness | FIXED 2026-11-24 — The audit
  expected 0–100 values on the Enhance sliders (range is 0–1) and a
  3-clip script project (3 scenes build 3 image clips + 3 text overlays
  = 6 clips; narration is a TTS flag on the text clips, not a separate
  audio clip). Fixed the audit expectations; the app was correct.
- BUG-P7-006 | Phase 7 audit harness | FIXED 2026-11-24 — The
  Stabilize and Remove-background checkboxes had no `id`, so the audit
  could not address them. Added `id="ai-stabilize"` and
  `id="ai-bgremove"` to `AIToolsPanel.tsx`.
- BUG-P7-007 | Phase 7 behaviour card | FIXED 2026-11-24 — K-STT.md
  said the in-app path was "browser speech recognition on the selected
  clip" — wrong: `webkitSpeechRecognition` is microphone-based only and
  cannot listen to a clip file. Card corrected: dictation (mic) +
  the Vosk script for file transcription; the panel already said this
  plainly.
- BUG-P8-001 | Phase 8 | Export queue | FIXED 2026-11-24 — The first
  export job never left "queued": `loadJobs()` only set its
  `interruptedMarked` flag after the empty-storage early returns, so on
  a fresh session the flag stayed false until the first load AFTER a job
  was saved — and that load flipped the fresh job to "interrupted", so
  `runQueue` found no queued job and returned. Found by the Phase 8
  audit (job sat "queued" for 10 minutes) and a focused Playwright
  probe with temporary console logging. Fix: mark the first load at
  function entry in `loadJobs()` (an empty store still counts as a
  load). The probe file was deleted after use.
- BUG-P8-002 | Phase 8 | Export | FIXED 2026-11-24 — 480p export of a
  16:9 project failed in the encoder: `exportSizeFor` computed
  853x480 and H.264 (YUV 4:2:0) rejects odd dimensions ("both width
  and height must be even numbers"). Found by the Phase 8 audit
  (ffprobe never ran — the job failed first). Fix: round both sides
  to even numbers in `exportSizeFor` (16:9 at 480p is now 854x480);
  covers video, GIF, frames and cover exports, which all use it.
  Regression-tested (all resolutions, landscape + portrait, even).
- BUG-P8-003 | Phase 8 | Export audio | FIXED 2026-11-24 — The
  audio-only WAV read as twice its real length (ffprobe: 12.00 s for
  a 6 s project). Cause: `encodeWav` always wrote a MONO header, but
  `exportAudioWav` feeds it interleaved STEREO samples, so the data
  was 2x what the header described. Fix: `encodeWav(samples,
  sampleRate, channels = 1)` writes the real channel count, byte rate
  and block align; the export passes 2. Mono callers (music/SFX
  renderers, AI Tools) are unchanged by the default. Regression test
  reads the stereo header bytes back.
- BUG-P8-004 | Phase 8 | Export render | FIXED 2026-11-24 — The
  exported video's first frame was black even though the media was
  fine. Cause: `seekVideoForFrame` only waits for 'seeked' when the
  target differs from the element's current time — at frame 0 the
  target IS the initial currentTime, so no seek was issued and the
  function returned before any frame was decoded. Fix: after
  metadata loads, wait for 'loadeddata' (first frame available) when
  readyState is still below 2. Also fixed the warning precision in
  the same pass: the "rendered as a label" warning used to fire if a
  clip was skipped on ANY frame (one loading frame was enough); it
  now counts skips and warns only when a clip is missing for more
  than 10% of frames. Verified by extracting frame 0 from the
  exported MP4 (black before, real video after) in the Phase 8 audit.
- BUG-P8-005 | Phase 8 | Export dialog | FIXED 2026-11-24 — Once the
  export queue grew, the dialog's tabs at the top became unclickable:
  the overlay used flex `items-center` (vertical centering) with
  `overflow-y-auto`, and when the panel grew taller than the viewport
  the top overflowed above the screen and could not be scrolled to
  (the classic flex-centering overflow trap). Found by the Phase 8
  audit (the 'Share for review' tab click timed out twice). Fix:
  `items-start` so the panel starts at the top and scrolls normally.
  (ShortcutsPanel uses the same centering but its content is short
  and has no scroll container, so it is unaffected.)
