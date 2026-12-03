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
