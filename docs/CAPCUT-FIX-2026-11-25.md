# Vidora — CapCut exact-match correction round (2026-11-25, v1.0.1)

> **User correction (2026-11-25 ~16:31 PKT, SUPERSEDES Rule 12.3's MUST
> DIFFER list):** "bas name ur logo CapCut ka nhi laga na, baki har ek
> chize CapCut wali hi rakhni thi" — ONLY the app name and logo stay
> original (Vidora). EVERYTHING ELSE must be exactly CapCut's — layout,
> panel sizes/proportions, tab order, control types/order/labels, value
> ranges/defaults, colors, icon style, fonts, features, settings,
> dialogs, menus, shortcuts, workflow steps, empty/loading/error states.
> She gave 30 desktop CapCut screenshots precisely so no mistake would
> happen, and the build still diverged (PARITY.md: MATCH 47 / ASSUMED
> 50 — half the behaviors were guessed, not verified against CapCut).

## Method

1. All 30 user desktop screenshots in `docs/reference/capcut/` were
   viewed (1920×1080 each), plus `FULL-WALKTHROUGH-2026-11-23.md`
   (signed-in CapCut Web walkthrough) and the two WEB-CHECK files.
   Desktop wins any conflict with Web.
2. The current Vidora v1.0.0 was run locally (dev server) and
   screenshotted at 1920×1080 into `audit/capcut-fix/before/`:
   dashboard, editor empty (Media tab), every tab, text-clip inspector,
   export dialog. Geometry measured from the running app.
3. Every difference below is one diff item: **CapCut evidence**
   (screenshot + section) → **Vidora now** → **Fix**. Items marked
   **[COPYRIGHT]** need an equivalent ORIGINAL item in the same slot
   (same behavior, original artwork/name) — never CapCut's artwork,
   logos, characters, brand names or music. Items marked **[REMOVE]**
   are Vidora-only extras with no CapCut equivalent: they go away and
   are listed here, not deleted silently.

## Reference measurements (CapCut desktop, 1920×1080)

| Region | CapCut | Vidora v1.0.0 (before) |
|---|---|---|
| Top bar | 48px, near-black `#0A0A0A` | 48px, zinc-950 + violet gradient Export |
| Tab rail | HORIZONTAL row above left panel, ~64px, icon over label, scrolls with `>` / `<` arrows | VERTICAL 64px rail at left edge |
| Left area | Sub-nav ~185px + content ~400px (total ~610px) | Single 288px panel |
| Preview | Title "Player-Timeline 01" top-left, ≡ top-right; bottom bar timecode / play / Full / fit / Ratio / fullscreen | No title/menu; transport bar with seek slider, Loop/Safe/Grid |
| Right panel | "Details" ~540px wide | "Properties"/"Media Mixer" 288px |
| Timeline toolbar | ~50px, icon-only buttons | ~40px, TEXT buttons + checkboxes + footer bar |
| Timeline empty | Dashed box "Drag material here and start to create", no track headers | Track headers always visible + footer hints |
| Accent | Teal `#00D9D9` (buttons, active tab, headings, links) | Violet `#7C3AED` → cyan `#06B6D4` gradient |
| Surfaces | Near-black grays (`#0A0A0A`–`#242424`) | Zinc-950 `#09090B`, violet-tinted panels `#171724` |
| Primary button | Solid teal, dark text | Violet→cyan gradient, white text |
| UI font | System sans (Segoe UI on Windows) | Inter (kept — closest open equivalent, see A4) |

## A. Global theme, colors, fonts

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| A1 | Accent teal everywhere: active tab text/icon, "Details" heading, Export button, "Generate captions", links, active chips (shots 04, 19–30) | Accent is violet→cyan gradient; violet highlights, violet focus rings, gradient buttons | Teal `#00D9D9` becomes THE accent. Gradient survives only on "Join Pro" (pink→cyan, shot 03) and the "Create project" banner (light cyan→teal, shot 03). Logo keeps Vidora violet/cyan (allowed). |
| A2 | Surfaces near-black grays: top bar `#0A0A0A`, panels `#1C1C1C`–`#242424`, content `#1F1F1F` (shots 04, 19–30) | zinc-950 `#09090B`, panels `#171724` (violet-tinted), bg `#0B0B12` | Retune palette to CapCut grays in `design/tokens.json` + `src/index.css`. |
| A3 | Primary buttons solid teal with dark text ("Export", "Generate captions", "Next", "OK", "Use template", "Start creating") | Gradient violet→cyan, white text | Primary buttons: solid `#00D9D9`, dark text `#062A2A`. Secondary: dark `#2A2A2A` with light text. Danger/delete stays red. |
| A4 | UI font: system sans (Segoe UI on the user's Windows) | Inter | KEEP Inter — closest openly-licensed equivalent of the system sans; note here. Do not ship a copy of Segoe UI. |
| A5 | Focus/selection: teal | Violet `#8B5CF6` focus ring | Focus ring teal `#00D9D9`. |
| A6 | Editor + home are dark. Light pages exist only for the AI studios (Video/Design Studio, shots 07–11) | Global light theme + dashboard "Theme: dark" toggle | REMOVE the dashboard theme toggle and the global light theme for editor/home. Dark only there. AI studio pages keep their own light theme as in CapCut. Theme setting stays in Settings (CapCut Settings has Theme) but defaults to dark. |

## B. Top bar (editor)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| B1 | Order: logo+wordmark, "Menu ⌄", project name CENTERED, layout icons, "Unlock for Rs200" / "Pro" (purple ◆), "Share" (outlined), "Export" (teal), window controls (shots 04, 19–30) | Order: logo+wordmark, project name LEFT, "✓ Saved", undo/redo, aspect-ratio select, "⌨ Shortcuts", Export (gradient), "…" | Rebuild: [Vidora logo+wordmark] [Menu ⌄] … [project name centered, editable] … [layout icons] [Pro ◆] [Share] [Export teal]. Remove save-state text (show a cloud autosave icon with tooltip instead, as in Web walkthrough), undo/redo (they live in the timeline toolbar), aspect-ratio select (ratio lives in preview "Ratio" + Details + Modify), "⌨ Shortcuts" button (shortcuts open from the keyboard icon at the bottom of the tab rail, Web walkthrough). Window controls: N/A (browser chrome). |
| B2 | "Menu ⌄" opens the app menu (shot 04) | No Menu button | Add Menu: New project, Open dashboard, Shortcuts, Settings, Help. |
| B3 | "Pro" button: purple ◆ + "Pro" (shot 04) / "Unlock for Rs200" (shots 19–30) | No Pro button | Add "Pro" button (◆ icon). Clicking opens an honest note: Pro features are included in this build; nothing is charged. No plans list (see Y4). |
| B4 | "Share" button: outlined dark button with share icon (shots 04, 19–30) | No top-bar Share (share lives inside the Export dialog) | Add Share button opening the share menu (Share for review / Share as presentation / Share on social — same as Export menu, see V1). |
| B5 | "…" menu (walkthrough § top bar): Feature usage, Task bar, Sidebar, Help, Settings (Language, Theme, Input preferences) | "…" menu: Feature usage (opens Settings — wrong), Hide task bar, Hide sidebar, Help (opens the 10-step user guide — wrong), Settings | Fix order + targets: Feature usage opens a Feature usage dialog (Pro/Commercial tabs listing which Pro or commercial features the project uses; "this project used none" state); Task bar submenu (show/hide); Sidebar submenu (show/hide); Help opens the Help Center view (not the user guide — see Y2); Settings opens SettingsDialog. |
| B6 | Account chip in top bar | Vidora shows "name · OWNER/CUSTOMER" chip + amber read-only banner | **[REMOVE]** with auth (Y3). No account chip, no banner. |

## C. Tab rail

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| C1 | HORIZONTAL row at the top of the left column, icon ABOVE label, ~64px tall (shots 04, 19–30) | VERTICAL 64px rail at the left edge, full middle-row height | Move the rail to horizontal, on top of the left column only (not full width). |
| C2 | Rail SCROLLS: ">" arrow at the right when tabs overflow; "<" at the left when scrolled (shots 04, 27–30) | Vertical scroll | Horizontal scroll with `<` / `>` arrow buttons at the ends. |
| C3 | Full 11-tab order: Media, Audio, Text, Stickers, Effects, Transitions, Captions, Filters, Adjustment, Templates, AI avatar (README batch 7; shots 27–30) | Same order except 11th is "AI Tools" | 11th tab becomes "AI avatar" (see O). |
| C4 | Active tab: teal icon + teal text; inactive: gray | Active: violet highlight | Active tab teal icon + teal text. |
| C5 | Line icons, one metaphor per tab (Media = play-in-square, Audio = disc, Text = TI, Stickers = smiley, Effects = star, Transitions = bowtie, Captions = captioned-lines, Filters = cloud, Adjustment = sliders, Templates = layout, AI avatar = person) | Vidora's own SVG set, different metaphors in places | Redraw Vidora's tab icons to the SAME metaphors/style (line icons, same subjects) as CapCut's — original drawings, same meaning. Never copy CapCut's icon files. |
| C6 | Rail spans only the left column (~610px at 1920) | Rail spans the full middle-row height at the left edge | Rail width = left column width; preview starts to its right. |

## D. Left panels — shared structure

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| D1 | TWO columns: sub-nav (~185px) + content (~400px) in EVERY tab (shots 19–30) | One 288px panel per tab | Every tab gets sub-nav + content. Left column total ~580–610px at 1920. |
| D2 | Search box at the top of the content with placeholder "People are searching <term>" + a filter icon at its right (shots 22–27) | Varied search boxes ("Search media…", per-panel) | Adopt CapCut's search + filter-icon pattern in every content panel (placeholder term per panel). |
| D3 | 2-column card grid; thumbnails ~145px; name BELOW the thumbnail; purple ◆ Pro badge top-left; download icon bottom-right (shots 23–25, 27). Stickers: artwork on a dark card, no name (shot 22). Captions: style preview card with star + download icons (shot 26) | Lists, chips and rows; no Pro/download badges | Adopt the 2-col card grid with ◆ Pro badge + download icon on every content card (stickers/captions per their own card shape). |
| D4 | Section heading above the grid ("Trending", "Featured", "For you") (shots 22–29) | Mixed headings | Every content panel shows its section heading above the grid. |

## E. Media tab (shots 04, 19, 20, 21)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| E1 | Sub-nav: Import (active), Media, Timeline, Subprojects, Yours ⌄, Generate ⌄ (AI badge), Spaces ⌄, Library ⌄, Dreamina ⌄ (shots 19–21) | No sub-nav; search + filter + Import button + Backgrounds + Built-in assets | Rebuild MediaBrowser to CapCut's sub-nav + sections. |
| E2 | Import: dashed drop zone, teal ⊕ icon, "Import", "Drag and drop videos, photos, and audio files here"; divider "— No media? Create with these tools —"; three tool cards: Generate, AI avatars, Record (shot 19) | Gradient "Import video / image / audio / GIF" button + "No media yet…" text | Match CapCut's drop zone + tool cards. Generate → Media Generate (E4); AI avatars → AI avatar tab; Record → voiceover/screen-record entry (opens the voiceover recorder). |
| E3 | Yours: Favorites / My presets / Brand assets; empty state: star-box icon + "Your favorite items will appear here." + "Go to Library" teal link (shot 20) | No Yours section | Add Yours: Favorites (starred items), My presets (saved adjustment/text presets), Brand assets (brand kit). Empty state exactly as CapCut's. |
| E4 | Generate: "Prompt ⓘ" + "Showcase >" header; prompt box with "+" tile, placeholder "Describe your image and how many results to generate (1–10)"; bottom row: model dropdown, sliders/@/expand icons; "Generate" teal button bottom-right (disabled until prompt). Sub-nav: AI image / AI video / AI dialogue scene (shot 21) | AI generation lives in the AI Library panel | Move in-editor generation here, CapCut's shape. **[COPYRIGHT]** Model name "Seedream 4.3" is CapCut branding — use Vidora's own model names in the same slot (e.g. "Vidora Image 1.0"). Count stays 1–10. |
| E5 | Spaces / Library / Dreamina sub-nav entries (shots 19–21) | No equivalents | Wire to the Spaces page (U8), Library page (U7) and Dreamina-equivalent Create page (U3). |
| E6 | "Media" (imported media grid; clips show an "Added" badge once on the timeline — walkthrough) and "Timeline" (media used on the timeline) and "Subprojects" | No equivalents | Add: Media grid (imported items with thumbnails/durations + "Added" badge), Timeline list, Subprojects (honest empty state — subprojects are not supported in this build; the entry exists as in CapCut). |

## F. Audio tab (walkthrough § Audio; no desktop screenshot)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| F1 | Sub-tabs Music / Sound effects. Music: "Search music" box + filter button; quick chips; "Favorites" (View all); "Categories" (View all); "Recommended" track list (name, duration, artist; play and "+" add buttons). SFX: same structure | AudioPanel has search + chips + categories + recommended rows (PARITY J-AUDIO, ASSUMED) | Reshape to CapCut's exact structure: search + filter button, quick chips, Favorites (View all), Categories (View all), Recommended rows with play + "+" add. Tracks stay Vidora Originals. |
| F2 | Voiceover: mic button in the timeline toolbar (shot 04, tooltip "Voiceover") | Voiceover section inside AudioPanel | Keep the panel section AND add the toolbar mic button (see R1). |

## G. Text tab (walkthrough § Text; no desktop screenshot)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| G1 | Sub-tabs Templates / Effects / AI text FX. Templates: "Basic" section — "Add heading" and "Add body text"; filter chips All/Commercial; "Favorites" (View all); categories with "View all" + carousel arrows — Trending, Classic, Hits, … Effects: same layout, own categories. AI text FX: empty until a text clip is selected | TextPanel has the three sub-tabs already (audit phase 3) | Match CapCut's layout exactly: Basic section with "Add heading" / "Add body text" buttons first; All/Commercial chips; Favorites (View all); category rows with "View all" + carousel arrows. Categories keep Vidora's own names where CapCut's are brands (B.Duck, Free Fire, Nailoong → original names in the same slots — **[COPYRIGHT]**). |
| G2 | Text inspector has a TTS section (PARITY O-AI-VOICES) | Text inspector in PropertiesPanel | Keep the TTS section inside the text inspector (see Q4). |

## H. Stickers tab (shot 22)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| H1 | Sub-nav: Yours ⌄, Stickers ^ (Trending, Black Friday, Classic, NEW, Animal Meme, Free Fire 🔥, Shapes) | StickersPanel categories (check against this list) | Adopt the sub-nav + categories. **[COPYRIGHT]** "Black Friday" → "Sale" (same slot, seasonal sale); "Free Fire" is a game brand → original category name in the same slot. Keep Trending, Classic, NEW, Animal Meme, Shapes. |
| H2 | Grid: 2-col dark cards with artwork, ◆ Pro badge top-left, download icon bottom-right (shot 22) | (verify against before-shot) | Adopt the card shape (D3). Artwork stays Vidora's original SVG stickers. |

## I. Effects tab (shots 23, 24)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| I1 | Sub-nav: Favorites, Video effects ^ (Trending, Black Friday, Classic, ✨ Magic cutout, NEW, Hits), Body effects ⌄ (Trending, Pro, Hits, Clone, Glowing lines, Stroke) | EffectsPanel (verify groups/categories) | Adopt the groups + categories. **[COPYRIGHT]** "Black Friday" → "Sale"; "Magic cutout" → "Cutout". Body effects group exists with the same categories; items apply to the whole clip in this build (no body detection engine) — label that honestly in the panel. |
| I2 | Grid: photo thumbnails + name BELOW + ◆ + download icon (shots 23, 24) | (verify against before-shot) | Adopt the card shape (D3). Effect names stay Vidora Originals. |

## J. Transitions tab (shot 25)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| J1 | Sub-nav: Favorites, Transitions ^ (Trending, Classic, NEW, Hits, B.Duck, Overlay, Light) | TransitionsPanel (verify) | Adopt the sub-nav + categories. **[COPYRIGHT]** "B.Duck" is character IP → original category name in the same slot. |
| J2 | Banner: "Drag and drop a transition between two clips on the timeline." with an "OK" button (walkthrough § Transitions) | No hint banner | Add the dismissible hint banner at the top of the Transitions content. |
| J3 | Grid: photo thumbnails + names below + ◆ + download (shot 25) | (verify against before-shot) | Adopt the card shape (D3). Transition names stay Vidora Originals. |

## K. Captions tab (shot 26)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| K1 | Sub-nav: Auto captions, Templates ^ (Favorites, Trending, Classic, NEW, Hits, Word), Auto lyrics | CaptionsPanel (verify) | Adopt the sub-nav. |
| K2 | Content: search "People are searching Basic" + filter; "Trending" heading; 2-col grid of caption style cards (dark, styled text preview) with star + download icons | Style list | Adopt the card grid (D3, caption card shape). Styles stay Vidora Originals. |
| K3 | Bottom bar: "☐ Delete current captions" (disabled when none) + "Generate captions" teal button (shot 26) | (verify) | Add the bottom bar, same labels and disabled states. |
| K4 | Auto captions: language dropdown + Generate; "Auto lyrics": language dropdown + Generate; "Manual captions"; "Upload caption file" — .srt, .ass, .lrc (walkthrough § Captions) | Auto captions + manual + SRT/VTT import + .ass import; .lrc NOT supported (PARITY M-ASS) | Add .lrc import (timestamps + text, same parser family as .srt). Keep the language dropdown + Generate flow. CapCut's "1 use/month" limit does NOT apply (local generation) — say so honestly in the panel. |
| K5 | "Word" category: word-by-word caption styles | Caption presets exist (20) | Add a "Word" category to the Templates sub-nav (word-highlight styles). |

## L. Filters tab (shot 27)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| L1 | Sub-nav: Favorites, Filters ^ (Featured, NEW, Hits, Life, Landscape, Portrait, Mono) | Filters opens EffectsPanel with lutFocus | Dedicated Filters panel with this sub-nav. |
| L2 | Grid: photo thumbnails + names below + ◆ + download (shot 27) | (verify) | Adopt the card shape (D3). Look names stay Vidora Originals (32 looks). |
| L3 | Filters also has a Tools section (walkthrough § Filters): Enhance, 4K, HD Upscale, Quality Restoration, Night-view Color, HD Cam 2, HD Pet | Enhance/Upscale live in AI Tools | Add a "Tools" group in the Filters sub-nav with those entries, backed by Vidora's Enhance/Upscale engines (honest labels: resample + sharpen, no detail recovery). |

## M. Adjustment tab (shot 28)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| M1 | Sub-nav: "Add adjustment" button, Yours ^ (Brand presets), LUT. Content header: "<space>'s space" + refresh + settings icons. Preset card: thumbnail + truncated name ("Adjust…reset3") | Adjustment tab IS the full color panel (sliders/curves/wheels) | Adjustment tab becomes the presets library: "Add adjustment" button, Yours (saved presets), Brand presets, LUT (import .cube + 32 looks). Content header "<space>'s space" + refresh + settings icons; preset cards with thumbnail + truncated name. |
| M2 | Color sliders live in the inspector: Basic → "Color adjustment" row ("Basic, HSL, Curves" → opens the color panel) (walkthrough § inspector Basic) | Color sliders only in the Adjustment tab | Move the color controls (sliders, curves, HSL, blend, scopes, masks, chroma, denoise, stabilize, lens) into the inspector's Basic → "Color adjustment" sub-panel (see Q3). The Adjustment tab keeps only presets. |

## N. Templates tab in the editor (shot 29)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| N1 | Sub-nav: Yours ⌄, Templates ^ (For you, Pro, Daily life, Selfie, Velocity, AI, Lyrics) | TemplatesPanel (verify) | Adopt the sub-nav + categories. |
| N2 | Content: search "Search for templates"; filter dropdowns "Orientation: All", "Clips: No limit", "Duration: No limit"; "For you" heading; vertical template cards with "Featured" badge | (verify) | Adopt search + the three filter dropdowns + "For you" heading + vertical cards with "Featured" badge. Templates stay Vidora Originals (35). |

## O. AI avatar tab — replaces "AI Tools" (shot 30)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| O1 | Two-step flow: "① Choose avatar — ② Add speech" (step 1 teal, step 2 gray). Sub-nav: Avatar library (active, ◆), Photo to avatar ◆, Fashion model … ◆, Video translator ◆, AI dialogue sce… ◆. Content: "AI avatar ⌃" heading; chips "My avatars" / "Trending" / "Marketing" + ⌄; cards: "Create" card (avatar+ icon) + avatar cards (photo, truncated name, download icon); "Next" teal button bottom-right | 11th tab is "AI Tools": AI Library panel + 15 K tools | Rebuild the 11th tab as the AI avatar wizard, CapCut's shape. Step 1: pick an avatar (original avatars from Vidora's AI images; "Create" card opens the Generate flow). Step 2 "Add speech": text + voice pick (16 Vidora voices) + Generate narration → adds an avatar clip to the timeline. "Photo to avatar": upload a photo → stylised avatar still. "Fashion model": avatar in fashion poses (original renders). "Video translator": translate narration via the TTS voices. "AI dialogue scene": scripted two-avatar dialogue (existing aiGenerate dialogue scene). ◆ badges kept (Pro items work in this build — see O2). |
| O2 | ◆ = Pro badge on avatar entries | — | Pro-badged items WORK in this build and carry the ◆ tag with the honest tooltip "Included in this build — nothing is charged." (same policy as B3). |
| O3 | The 15 K tools + AI Library must go somewhere (they are Vidora features with no single CapCut tab) | AI Tools tab | Redistribute (documented moves, nothing silently dropped): Smart tools (inspector) ← Auto reframe, Retouch (Enhance), Remove background, Camera tracking, Relight (Enhance), AI movement, Optical flow; Captions tab ← AI Captions (K-STT); Text inspector TTS / Audio ← Narration render (K-TTS); timeline toolbar ← Smart Cut (as "Split scene" companion) + Transcript-based editing; Filters Tools ← Enhance, Upscale to 4K; Settings ← AI Providers; Media Generate (E4) + Audio tab (F1) + Library page (U7) ← AI Library (music/clips/images/voices). |

## P. Preview area (shots 04, 19–30; walkthrough § preview)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| P1 | Title "Player-Timeline 01" top-left + ≡ menu top-right + teal dot | No title, no menu | Add the sequence title (default "Player-Timeline 01") top-left and the ≡ menu top-right. The menu holds: Loop, Safe zones, Thirds grid, Fullscreen (the toggles that currently sit in the transport bar). |
| P2 | Bottom bar: timecode "00:00:00:00 / 00:00:00:00" left, play button center, right: "Full" button, fit icon, "Ratio" button, fullscreen icon | Transport bar: −1f, play, +1f, seek slider, timecode, clip name + speed, Loop, Safe, Grid, fullscreen | Match CapCut's bottom bar: timecode left, play center, Full / fit / Ratio / fullscreen right. "Full" = fit canvas to preview; fit icon = 100% actual size; "Ratio" = aspect-ratio menu (Original, 16:9, 4:3, 2:1, 9:16, 1:1, 3:4 — walkthrough). Seek stays on the timeline ruler; frame step stays on Ctrl+←/→. |
| P3 | Empty state (Web): "Click to upload / Or drag and drop file here" (+ Google Drive / Dropbox buttons — cloud, not applicable) | "Untitled Project / Import media and add it to the timeline to preview it here." | Empty preview: "Click to upload" (button → file picker) / "Or drag and drop file here". No Drive/Dropbox buttons (no cloud). |
| P4 | Floating toolbar above the canvas (clip selected): "Edit with AI" button, then Crop, Auto reframe, auto-captions icon, smart-tools icon with ⌄, "…" (opens the clip context menu) (walkthrough § preview) | No floating toolbar | Add the floating toolbar when a clip is selected: Edit with AI → Smart tools; Crop → crop tool; Auto reframe → reframe tool; captions icon → Captions tab; smart-tools ⌄ → Smart tools menu; … → clip context menu. |

## Q. Right inspector / Details panel (shots 04, 19–30; walkthrough § inspector)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| Q1 | Nothing selected → "Details" panel: Name, Path, Imported media ("Stay in original location"), Arrange layers ⓘ ("Turned on"), Proxy ⓘ ("Turned off"), Aspect ratio ("Original"), Resolution ("Adapted"), "Modify" button bottom-right | "Media Mixer" (master volume, ducking, track volumes) + project summary + "Export…" button | Replace with the Details panel, same rows in the same order. Values, honestly: Path = "Browser storage (this computer)"; Imported media = "Stay in original location"; Arrange layers = on/off toggle (controls whether a newly added clip opens a new track above); Proxy = "Turned off" + note "Proxy files are not created in this build"; Aspect ratio = current ratio; Resolution = "Adapted" (project resolution); Modify → project settings dialog (ratio / resolution / fps). |
| Q2 | Details panel ~540px wide at 1920 (28% of width) | 288px | Widen the right panel to ~520px. |
| Q3 | Clip selected → inspector with a VERTICAL ICON RAIL: Basic, Background, Smart tools, Audio, Animation, Speed + X close; ONE sub-panel at a time. Basic: Mask row ("None" → mask shapes), Color adjustment row ("Basic, HSL, Curves" → color panel), Blend Mode dropdown ("Normal") + Opacity slider + value box + reset, Stabilize switch (Pro), Reduce image noise switch (Pro), Remove flicker switch (Pro), Transform (Scale slider + value, Position X/Y, Rotate, reset + keyframe buttons), "Flip horizontal" + "Freeze" buttons. Background: three mode icons (color/blur/image), Background color + swatch, Recents, Brand Color, Recommended palette grid, "Apply to all" button. Smart tools: rows opening sub-panels — Auto reframe (Pro), Retouch, Remove background (Pro), Camera tracking (Pro), Relight, AI movement, Optical flow. Audio: sub-tabs Basic / Voice changer; Basic: Volume slider + dB box + reset + keyframe, Fade in/out sliders (0 s), Noise reduction switch (Pro); Voice changer: grid of voice effects with headphone preview + "Apply to all". Animation: sub-tabs In / Out / Combo, grids of presets. Speed: sub-tabs Normal / Curve; Normal: Speed slider + value + reset, Duration box, Pitch switch, Smooth slow-mo switch (Pro); Curve: presets None, Custom, Montage, Hero, Bullet, Jump Cut, Flash In, Flash Out + Smooth slow-mo (Pro) | Single scrolling panel with ALL sections stacked (Speed → Transform → Crop → Freeze/Reverse → Keyframes → Mask → …) | Rebuild the inspector as the icon rail + one sub-panel at a time, with the sections above in CapCut's order. Existing Vidora controls move into the matching sub-panel (color sliders → Basic → Color adjustment; voice changer grid already exists — restyle as a grid with headphone preview; animation kinds → In/Out/Combo grids with Vidora's original preset names; speed curve presets → the named presets + Custom graph). |
| Q4 | Text clip: text controls (Text, Font, Size, B/I/U, align, line spacing, fill, stroke, background box, shadow) + TTS section | Text inspector in the scrolling panel | Text controls move under the rail's Basic sub-panel for text clips; TTS section stays. |
| Q5 | Audio clip: Audio Basic / Voice changer (see Q3 Audio) | Audio section in the scrolling panel | Audio controls move under the rail's Audio sub-panel for audio clips. |

## R. Timeline (shots 04, 19–30; walkthrough § timeline)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| R1 | Toolbar, icon-only: left group [+ add track] [select ⌄] [undo] [redo] [split] [delete] [reverse] [crop] [flip] [freeze] [transcript-based editing] [split scene] [create from reference] [download clip ⌄]; center: play + "current \| total" time; right group: "Attach" toggle (teal when on, shortcut N), "Preview axis" toggle (S), − / zoom slider / +, fullscreen (expand preview), panel toggle (collapse timeline) | Text buttons: Split, Delete, Ripple delete, Duplicate, Copy, Paste, Freeze, Reverse, Group, Ungroup, Compound, + Marker; Attach/Ripple checkboxes; "Timeline" label; Zoom slider; timecode; footer bar | Rebuild the toolbar icon-only in CapCut's order. Duplicate/Copy/Paste move to the right-click menu only. **[REMOVE]** Group, Ungroup, Compound, + Marker buttons (see Y6/Y7). Ripple delete checkbox → removed (no CapCut equivalent); Attach becomes the teal toggle (N). Add: transcript-based editing, split scene, create from reference, download clip ⌄, voiceover mic (F2), preview-axis toggle (S), fullscreen, panel toggle. Center: play + time. |
| R2 | Empty state: dashed rounded box "🎬 Drag material here and start to create" in the middle of the timeline area; NO track headers, NO add-track buttons, NO footer | Track headers always visible (Video 1, Audio 1) + "+ Video track / + Audio / + Text" buttons + ruler + footer hints | Empty timeline = only the dashed box (+ playhead line at 0). Track headers appear only when clips exist. "+ add track" lives in the toolbar "+" menu (Video / Audio / Text). Remove the footer hint bar and the "Play from playhead" / track-count footer. |
| R3 | Track header (when clips exist): speaker icon (mute the track's audio) + link icon (link/unlink the clip's audio and video) (walkthrough) | Name, kind, lock/hide/mute buttons | Track header = name + speaker (mute) + link icons only. **[REMOVE]** lock/hide buttons from the header (no CapCut equivalent). |
| R4 | Clips show filmstrip thumbnails + label (name + duration); audio clips show a waveform | Colored blocks with names (video = violet, audio = emerald, text = amber, compound = fuchsia) | Video/image clips: filmstrip thumbnails + name + duration label. Audio clips: waveform (peaks already exist) + name + duration. Keep clip colors as the track-type tint only where CapCut does (it does not color-code by type — use the thumbnail/waveform look). |
| R5 | Ruler with time marks; red playhead line with a handle | Ruler + red playhead | Keep; restyle to CapCut (neutral ruler, red playhead with handle). |
| R6 | Right-click menu: Split (Ctrl B), Copy (Ctrl C), Cut (Ctrl X), Paste (Ctrl V), Duplicate (Ctrl D), Delete (Backspace), Replace (Choose File), Download clip (submenu), Transcript-based editing, Separate audio (Ctrl Shift S), Split scene, Freeze, Crop, Flip (submenu), Overlay (submenu), Add overlay (Choose File) (walkthrough) | Split, Duplicate, Copy, Paste, Freeze, Reverse, Ripple delete, Delete | Match CapCut's menu exactly, in this order. Add: Cut, Replace (Choose File), Download clip (submenu: this clip / this track), Transcript-based editing, Split scene, Crop, Flip (submenu), Overlay (submenu), Add overlay (Choose File). Remove: Reverse (toolbar only), Ripple delete. |
| R7 | Zoom: − / slider / + in the toolbar right; timecode in the center next to play | Zoom slider + timecode at the right | Match R1: − / slider / + at right, timecode center. |

## S. Dashboard / home (shots 02, 03; walkthrough § home)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| S1 | Left sidebar (~290px, dark) + main content | Centered max-w-4xl column; header with logo/tagline + Theme/Settings buttons | Rebuild as sidebar + main. |
| S2 | Sidebar: Sign in (avatar + name + ID when signed in) / "Join Pro" gradient button / Home / Templates / divider / "Create with AI" label / Video Studio / Design Studio / More tools (collapsible: Create with AI, Marketing tools) / Invite friends ("New" badge) / promo card "Try Seedance 2.5 / Generate 4K videos" | No sidebar | Build the sidebar. "Sign in" → dialog: sign-in isn't available in this build; projects stay on this computer (honest, keeps the slot; auth itself is removed — Y3). "Join Pro" → honest Pro note (B3). "Invite friends" → share dialog (copy the live-site link). Promo card → "Try Video Studio / Generate 4K videos" (original wording — **[COPYRIGHT]** "Seedance" is CapCut branding) → opens the Video Studio page. |
| S3 | Main: big "Create project" banner — teal/cyan gradient, "+ Create project", ~210px tall, rounded | Name input + "New Project" gradient button | Banner opens the editor with a new project (auto-named "Untitled Project"; rename in the top bar like CapCut's auto names "1122 (1)"). |
| S4 | AI cards row (5 dark cards): AI image, Extend video, AI edit, Enhance quality (teal border), AI remove — icon + title + 2-line description | None | Add the five cards. Destinations: AI image → Media Generate; Extend video → Video Studio page with an honest note (no extend engine in this build); AI edit → Script-to-video (K-SCRIPT); Enhance quality → Enhance tool; AI remove → Background removal. |
| S5 | "AI-powered creative suite" heading + wide cards: Video Studio, Design Studio, AI ad maker, Text to speech (image + title + description) | None | Add the section: Video Studio → Video Studio page; Design Studio → Design Studio page; AI ad maker → Marketing Studio page; Text to speech → Narration/TTS page. |
| S6 | First-run dialogs: Terms of Service ("Agree and continue" teal / "Disagree and close" gray; blocks use until agreed) + Manage software updates ("Automatic updates are on, giving you early access to the latest features. You can change this anytime in Settings > General." — OK teal / Go to Settings) (shots 02, 03) | OnboardingTour (5 steps) + UserGuideDialog (10 steps) | **[REMOVE]** tour + user guide (Y1/Y2). ADD the Terms dialog (first run; "Disagree and close" leaves the app on a closed screen with a message) + the Updates notice (first run after agreeing; OK / Go to Settings → Settings). |
| S7 | "What's new" modal lists new features (walkthrough § home) | None | Add "What's new" to the Help menu (lists v1.0.1 changes). |
| S8 | Projects: Library → Projects tab — project cards with a "…" card menu; filter chips Video/Image/Effects; grid-view toggle (walkthrough § Library) | "Your projects" list rows (folder icon, meta line, Rename/Duplicate/Delete buttons) | Restructure into project CARDS with a "…" menu (Rename / Duplicate / Delete / Open), filter chips Video/Image/Effects, grid toggle. "My projects" section below the creative suite on the home page. |

## T. Templates home page (shots 05, 06)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| T1 | Search bar "Search for templates" (full-width, dark); filter dropdowns "Orientation: All", "Clips: No limit", "Duration: No limit"; category chips in two rows: For you (active, teal outline), Pro, Daily life, Selfie, Velocity, AI, Lyrics, Relationship, Friendship, Family, Meme, School life, Travel, Anniversary, Fashion, Sports, Motivation | No home Templates page (templates live only in the editor panel) | Build the home Templates page (sidebar Templates entry) with this layout. Chips keep the same generic words (they are not brands). |
| T2 | Cards: vertical 9:16, views (✂ icon + count) + clip count (▦ icon + n) overlay bottom-left, name below, "Featured" badge top-left, error state "ⓘ Couldn't open this template" | Editor template cards | Match the card shape on the home page. Templates stay Vidora Originals (35). View counts are Vidora's own (start at 0 / hide until used — honest: show real usage counts from localStorage, starting at 0). |
| T3 | Preview popup: vertical card, title + "◷ 00:19 ▦ 1" + star; buttons "Use template" (teal) + "Edit more" (dark, ◆ Pro badge) | Template preview exists (Phase 8) | Match the popup shape. "Use template" opens the editor with the template applied and fully editable. "Edit more" opens the editor with the template (◆ Pro badge → honest note, B3/O2). |

## U. AI studio pages (shots 07–16)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| U1 | Video Studio (LIGHT theme): hero images + "Try <model> Flash >" gray pill; serif italic headline "Make 4K videos with <model>"; "Brainstorm with ChatGPT ⌄"; prompt box (placeholder "Create with <model> Mini with lower credit cost"), + / Auto ⌄ / Skills / Director ⌄ / send; yellow "Agent mode" tooltip ("Choose between Standard and Director modes…"); chips (Try <model>, AI drama, Knowledge, Marketing, Character design, TikTok trends); "My projects" + dashed "Create new project" card; "Showroom" rows (Short films, AI drama) with creator names + clip-count badges (▦ 10) + ">" scroll arrow; floating prompt bar; scroll-to-bottom button (shots 07, 08) | AI Library panel (dark, Generate/Music/Clips/Images/Voices sub-tabs) | Build the Video Studio page (light theme) with Vidora's local models + original showroom content (Vidora's AI clips, original titles/creators). **[COPYRIGHT]** "Seedance", "ChatGPT" are brands — use Vidora's own model names and "Brainstorm with AI ⌄". |
| U2 | Design Studio (LIGHT): hero + gray pill; serif italic "Imagine it. Design it."; prompt box ("Enter your ideas or upload images to get started", + / cube / book / send); model chips; "Inspiration" + filter chips (All active cyan, …); masonry grid; floating prompt bar (shots 10, 11) | AI Library Images sub-tab | Build the Design Studio page (light theme) with Vidora's AI images (original). **[COPYRIGHT]** Model names ("Seedream", "GPT Image") → Vidora's own model names. |
| U3 | Dreamina Create (DARK): left nav (Create, Explore, Marketing Studio New, Influencer Studio Beta, Motion Studio Beta, AI Image, AI Video, AI Audio, Seedream 5.5 New, Video recreator New, Canvas, All tools, Assets & Elements, Generative sessions); top-right Buy credits / Upgrade / bell / credits / avatar; headline "Create anything you imagine"; Generate/Canvas toggle; tabs AI Agent/Image/video/Audio/Music; prompt box with @ and / skills; Auto/Skills/@; model dropdown; skill chips (/ Iconic film style New, / Cinematic long take New, / Film storyboard Hot, More skills >) (shot 13) | No equivalent page | Build the "Create" page (dark) with the same structure and Vidora's own model/skill names. Credits: replace "Buy credits / 420" with a "Local" badge — local generation, no credits, no purchase (honest). Promo banners (Black Friday countdown) are time-limited marketing, NOT app UI — skipped, noted here. |
| U4 | Dreamina Explore — "Hot templates": grid of vertical template videos (shot 14) | No equivalent page | Build the Explore page (grid of Vidora's AI clips as templates). |
| U5 | Dreamina Canvas: Generate/Canvas toggle (Canvas active); "New canvas" dashed card; template cards "Video playground" / "Image showcase"; prompt bar; challenge cards ("Spinning Top Design Challenge") (shot 15) | No equivalent page | Build the Canvas page. "New canvas" creates a new project (opens the editor). Template cards open the editor with the template. Challenge cards use original challenge names. |
| U6 | Pippit / Marketing tools (shot 16): black page, pill nav (Home, Solutions, Products, Templates, Pricing, Seedance 2.5), serif headline, "Start for Free ↗" purple pill, "Try the following ideas" + tilted idea cards; sidebar gains a Management section (Library, Spaces) | No equivalent page | Build the "Marketing Studio" page (dark) with the same structure and Vidora's own naming ("Vidora Marketing Studio"; headline/tagline original). **[COPYRIGHT]** "Pippit" is a separate product brand — never used. Purple scrolling promo banner is marketing — skipped. |
| U7 | Library (DARK, shot 17): heading "Library"; tabs Generated assets (active, teal underline) / Elements; chips All/Videos/Images/Audio/Documents; search / Favorites / Grid ⌄ / Sort ⌄ / refresh; info bar "Your generated assets sync across CapCut web, mobile, and desktop."; empty state: film icon, "No assets yet", "Start creating" teal button | AI Library panel (in-editor) | Build the Library page listing Vidora's AI-generated assets (music/clips/images/SFX). Info bar, honestly: "Your generated assets live on this computer." Elements tab: Characters/Locations/Props/Styles (Vidora's AI images). Empty state exactly as CapCut's. |
| U8 | Spaces (DARK, shot 18): space header card (donut meter + "<name>'s space" + "Upgrade ↗" + "1.6GB / 5.0GB"; avatar + invite + cloud icons); tabs Space / Brand kit ◆; toolbar: "+ Upload", new-folder, sort, "🗑 Trash"; search / grid ⌄ / Sort / All ⌄ / refresh; Folder section ("Auto upload" yellow folder card); Media section + "Show all (26)"; media grid (thumbnail + duration badge + name + size \| duration) | Cloud backup = .vidora bundle download on the dashboard | Build the Spaces page: storage meter = browser-storage usage (honest numbers); Upload → import media; folders (Auto upload folder); media grid from imported media (name + size + duration); Brand kit tab (brand assets). The .vidora bundle download lives here (Backup). "Upgrade ↗" → honest note (no paid storage in this build). |

## V. Export (walkthrough §3; shot 04)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| V1 | Export button opens a MENU: Share for review / Share as presentation / Share on social (TikTok, TikTok Ads Manager, YouTube, YouTube Shorts, Facebook Page, Instagram Reels, Free Schedule) / Download | Export opens a big centered dialog with tabs (Download / Share for review / Share as presentation / Share on social) | Export button opens CapCut's menu. "Download" opens the Download settings panel (Resolution 360p/480p/720p/1080p/2k/4k, Quality High/Recommended/Fast, Frame rate 24/25/30/50/60fps, Format MP4/MOV — Vidora already offers these). "More export kinds" (WAV/GIF/frames/cover) + the export queue stay INSIDE the Download panel, below the main settings. MOV video-only (no AAC) honest note stays. |
| V2 | "Share" top-bar button (B4) opens the share section | No top-bar Share | Share button opens the same menu at the share section. |
| V3 | "Free Schedule" in the share menu | Disabled with a reason (no scheduler service) | Keep disabled with the reason. |

## W. Shortcuts dialog + remap (walkthrough § editor rail)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| W1 | Shortcuts list: Select all Ctrl A, Copy Ctrl C, Cut Ctrl X, Paste Ctrl V, Delete Backspace, Undo Ctrl Z, Redo Ctrl Shift Z, Play/pause Space, Split Ctrl B, Zoom in/out Ctrl +/-, Last/Next frame Ctrl ←/→, Preview axis S, Attach N, Separate audio Ctrl Shift S, Full screen Ctrl Shift F, Hand tool H, Move V, Zoom to fit Shift F | Split = S, Add marker = M, Ripple delete = Shift+Delete; no Preview axis / Attach / Hand / Move / Zoom-to-fit / Fullscreen actions | REMAP defaults to CapCut's list, in CapCut's order. **[REMOVE]** addMarker + rippleDelete actions and their bindings. ADD actions: previewAxis (S), attachToggle (N), handTool (H), moveTool (V), zoomToFit (Shift+F), fullscreen (Ctrl+Shift+F), frameStep (Ctrl+←/→), zoomIn/Out (Ctrl++/Ctrl+−). Split becomes Ctrl+B. Keep rebinding (master spec requires customizable shortcuts) but the defaults and the listed set match CapCut. |
| W2 | Opens from the keyboard icon at the bottom of the left rail (walkthrough) | Opens from the top-bar "⌨ Shortcuts" button (removed in B1) | Add the keyboard icon at the bottom of the left tab-rail column. Esc closes the dialog (currently Escape does NOT close the Export dialog — fix Esc to close dialogs). |

## X. Settings dialog ("…" → Settings)

| # | CapCut evidence | Vidora now | Fix |
|---|---|---|---|
| X1 | Settings: Language, Theme, Input preferences; General (updates toggle — shot 03 dialog: "You can change this anytime in Settings > General") | SettingsDialog: Language/Theme/Input prefs/task bar/sidebar/tour replay/reset/Feature usage/Diagnostics | Remove tour replay + Diagnostics (telemetry, Y5) + reset. Keep: Language, Theme, Input preferences, Task bar, Sidebar, Feature usage. ADD "General" with the Automatic updates toggle (ON by default; note: the web app updates on reload). Reorder to CapCut's order. |

## Y. Removals — Vidora-only extras with no CapCut equivalent

| # | What | Why / replacement |
|---|---|---|
| Y1 | OnboardingTour (5-step "Welcome to Vidora") | No CapCut equivalent. Replaced by the Terms + Updates dialogs (S6). |
| Y2 | UserGuideDialog (10-step user guide) | No CapCut equivalent. Replaced by the Help Center view (B5). |
| Y3 | Local auth: `lib/auth.ts`, AccountPanel, sign-in/create-account, OWNER/CUSTOMER roles, read-only gate (store + TopBar + Dashboard + App) | No CapCut desktop equivalent in the editor (CapCut's sign-in is a cloud account; Vidora has no cloud). Projects are local; no accounts. Remove entirely. |
| Y4 | Subscription: `lib/subscription.ts` + plans list in AccountPanel | No paid plans in this build. The Pro button slot stays (B3) with the honest note; no plans UI. |
| Y5 | Telemetry: `lib/telemetry.ts`, Diagnostics section in Settings, `window.onerror` → logError | No CapCut equivalent. Remove entirely. |
| Y6 | Markers (M key, "+ Marker" button, ruler markers, "Markers: N" in project summary) | CapCut desktop/Web show no markers UI (walkthrough + all 30 shots). Remove the UI affordances + shortcut. The `markers` field stays in the project schema for old files but is no longer written. |
| Y7 | Group / Ungroup / Compound clips (toolbar buttons, context-menu entries, shortcuts) | CapCut Web has no group/compound (right-click offers Copy/Cut/Paste/Duplicate/Delete/Download only; walkthrough). Remove the UI affordances. The schema keeps compound clips for old files; no new groups can be created. |
| Y8 | Colour wheels (lift/gamma/gain) in ColorPanel | CapCut Web has sliders only (walkthrough §8). Remove the wheels; sliders + curves stay. |
| Y9 | Dashboard header "Theme: dark" toggle | No CapCut equivalent on the home header (A6). |
| Y10 | "AI Tools" tab | Reshaped into the "AI avatar" tab (O1); content redistributed (O3). |
| Y11 | Dashboard "Backups" card | Moves into the Spaces page (U8). The .vidora bundle download lives there. |
| Y12 | Export dialog as the primary export UI | Replaced by the CapCut-style Export menu (V1); the Download settings panel keeps the same options. |
| Y13 | Timeline footer bar (hints, "Play from playhead", track count) | No CapCut equivalent (R2). |
| Y14 | Track-header lock/hide buttons | No CapCut equivalent (R3). |

## Z. Already MATCH — no change

- Z1. Speed 0.1–100× + Duration + Pitch + Smooth slow-mo; RGB curves (draggable points + 7 presets); blend modes live in preview; export option ranges (360p–4K, 24/25/30/50/60fps, Fast/Recommended/High, MP4/WebM/MOV); split/trim/duplicate/copy/paste; Separate audio Ctrl+Shift+S; undo/redo (cap 100); autosave (shown as the cloud icon, B1).
- Z2. LUT import (.cube) + 32 looks; masks (7 shapes + pen); chroma key; PiP/split-screen; backgrounds; scopes; denoise/stabilize switches; .ass import; SRT/VTT import.

## Fix plan (v1.0.1)

1. **Tokens** — CapCut palette in `design/tokens.json` + `src/index.css` (teal accent, near-black surfaces, teal focus ring). Contract for all later work.
2. **Editor shell** — TopBar (B), horizontal tab rail + sub-nav/content layout (C, D), App.tsx layout, Details/inspector (Q), Preview (P), Timeline (R), shortcuts remap (W).
3. **Panels** — Media (E), Audio (F), Text (G), Stickers (H), Effects (I), Transitions (J), Captions (K), Filters (L), Adjustment (M), Templates (N), AI avatar (O).
4. **Dashboard + home** — sidebar, banner, AI cards, creative suite, project cards, Terms/Updates dialogs (S); Templates home page + popup (T); AI studio pages (U1–U6); Library (U7); Spaces (U8).
5. **Menus/dialogs** — Export menu (V), "…" menu (B5), Settings (X), Shortcuts dialog (W2), Help Center (B5).
6. **Removals** — Y1–Y14 (auth, subscription, telemetry, tour, guide, markers/group/compound UI, wheels, light-theme toggle, backups card, footer).
7. **Verify** — `npm run build`, `npm test` (full suite + new tests for corrected behaviors), all phase audits as regression, fresh Playwright comparison pass against the 30 screenshots until ZERO diffs remain (excluding name/logo + the noted **[COPYRIGHT]** equivalents). Retry a failing command up to 3 times with debugging.
8. **Docs** — update PARITY.md (re-score), BUGS.md, CHANGELOG.md (v1.0.1), README.md, PAGES-DEPLOY.md if the live deploy needs anything new, INTENTIONAL_DIFFS.md (rewrite: only name/logo + copyright-equivalents remain).

## Counts

- Diff items: A6 + B6 + C6 + D4 + E6 + F2 + G2 + H2 + I2 + J3 + K5 + L3 + M2 + N2 + O3 + P4 + Q5 + R7 + S8 + T3 + U8 + V3 + W2 + X1 + Y14 = **114 items** (Z2 already-match, not counted).
- Removals: 14 (Y1–Y14).
- Copyright-equivalents (original item in CapCut's slot): model names (E4, U1, U2), "Sale" (H1, I1), Free Fire category (H1), B.Duck category (J1), brand text categories (G1), "Seedance" promo card (S2), "ChatGPT" brainstorm (U1), "Pippit" brand (U6), caption/effect/transition/sticker/filter/template/music content names (throughout — originals by rule).

## Status after the correction round (2026-11-25, v1.0.1)

All 114 diff items above were worked through: the four worker rewrites
(PropertiesPanel, TimelineShell, Export/Shortcuts/Settings, core
removals) plus the coordinator's verification round. Result:

- **Fixed in this round (verified in the fresh 1920×1080 screenshot
  pass, `audit/capcut-fix/after/`, 21 shots, 0 page errors):** every
  section A–Y. Geometry measured from the running app: top bar 48px,
  left column 610px, right panel 520px, timeline 288px tall.
- **Extra diffs found by the comparison pass and fixed (see
  `docs/BUGS.md` BUG-CF-001…007):** (1) "Cut at beats" silently did
  nothing for clips not starting at 0 — real bug, beat times are
  clip-relative but the splitter expects absolute times; (2) Crop
  buttons dispatched the wrong event name, so Crop did nothing;
  (3) preview upload prompt showed over a text-only timeline;
  (4) ruler labelled every second instead of every 5 s in mm:ss;
  (5) dashboard showed 5 AI cards, CapCut shows 6 (AI video was
  missing); (6) avatar library showed frame images instead of
  portraits (now 24 original portrait tiles); (7) empty-timeline
  dashed box was narrow and left-aligned (now 1152px, centred).
- **Verification:** `npx tsc --noEmit` clean, `npm run build` passes
  (190 modules), `npm test` 315/315 (24 files + new
  `src/test/avatars.test.ts` + new `src/test/aiLibrary.test.ts`),
  Phase 4 audit ported to the new UI and green 26/26 (J-MIXER removed,
  J-BEAT re-scoped to "Cut at beats"), Phase 5 39/39, Phase 6 15/15
  (+6 new checks for the restored in-editor AI catalog add — see
  BUG-CF-010), Phase 7 60/60, Phase 8 56/56 and Phase 9 42/42 (all 0
  open bugs; L-CLOUD Backups and M-ONBOARD/M-AUTH/M-SUBS/M-TELEMETRY
  checks removed as obsolete-by-design).
- **Removals Y1–Y14: all done** (tour, user guide, local auth,
  subscription, telemetry, markers UI, group/compound UI, colour
  wheels, dashboard theme toggle, "AI Tools" tab → "AI avatar",
  dashboard Backups card → Spaces page, Export dialog → Export menu,
  timeline footer bar, track-header lock/hide buttons). Also removed
  as dead code: the store's `guideOpen`/`showOnboarding`/
  `dismissOnboarding`/`replayOnboarding`/`onboardingDone`/
  `markOnboardingDone`/`removeMarker` state.
- **PARITY.md re-scored:** 91 rows (was 100), MATCH 59 / ASSUMED 32 /
  INTENTIONAL-DIFF 0. The only deliberate difference left is the app
  name and logo; see `docs/INTENTIONAL_DIFFS.md` (rewritten).

### What remains (not diffs, honestly noted)

- **ASSUMED items (32 rows in PARITY.md):** behaviours no screenshot,
  video or walkthrough ever showed — AI-tool engines (K rows),
  procedural content (N-MUSIC, N-BACKGROUNDS), export extras
  (L-EXPORT-QUEUE, L-EXPORT-AUDIO), template slots, cloud, CI/Docker,
  beat detection / voiceover (no reference UI observed), fonts and
  caption presets (content is Vidora Originals).
- **Export dialog:** never appears in the 10 videos; the Download
  section follows the signed-in Web walkthrough (§3) and V1. Desktop
  export may differ in details.
- **Animation Out/Combo grids:** the videos showed In only; Out and
  Combo reuse the In grid structure. The compositor does not yet
  evaluate `animationCombo` (the UI says so honestly).
- **"Download clip" (context menu / toolbar):** opens the
  whole-project Export panel — no per-clip export exists.
- **Sample project:** the title card is a video clip with no media, so
  the preview shows its name as a small placeholder label. That is the
  no-media placeholder, not a title render (text presets render large —
  see `editor-inspector-text.png`).
- **Live-site limits (unchanged):** offline Vosk/Piper models are not
  served from Pages; the Docker image was never built on this VM.

## v1.0.2 fix round (2026-11-25, user-reported — D1–D16)

The user opened the live site herself and reported every difference she
found, screenshot by screenshot: (1) editor empty project, Media tab;
(2) Templates page; (3) template-applied editor, Transitions tab;
(4) zoomed-out editor; (5) Effects tab, Trending; (6) Filters /
Transitions tile thumbnails. Each item was fixed, then re-verified with
Playwright at 1920×1080, deviceScaleFactor 1, 100% browser zoom
(`audit/capcut-fix/v102/final/final-compare.json` — all checks pass,
0 page errors), plus the D13 functional sweep, the phase audits
(4: 26/26, 5: 39/39, 6: 15/15, 7: 60/60, 8: 56/56, 9: 42/42) and the
full suite (355/355).

### The 150%-zoom finding (D1 root cause)

Her screenshots showed left ~910 / preview ~225 / Details ~775. Those
proportions match **150% browser zoom exactly** (610×1.5=915,
520×1.5=780, preview (1280−610−520)=150 CSS px = 225 device px). At
100% zoom the tree already measured CapCut's widths (left 610 /
preview 790 / Details 520). Her zoomed-out screenshot confirmed the
diagnosis: all content exists — purely a sizing/overflow problem.
**Acceptance target is 1920×1080 at 100% zoom (Ctrl+0).** The fix
keeps the 100% widths exact and adds responsive caps
(`w-[min(610px,32vw)]` left, `w-[min(520px,28vw)]` Details; at 1280
CSS px: 410 / 358, preview 512) plus 80px tab buttons so ~7 tabs show
+ `>` scroll like CapCut.

### Items D1–D16 (all FIXED)

- **D1 Layout proportions:** caps above; tab rail CapCut-width.
  (`App.tsx`, `LeftTabs.tsx`, `PropertiesPanel.tsx`)
- **D2 Preview panel:** header always "Player-Timeline 01"; the
  clipped "Click to upload" button removed (upload lives in Media →
  Import); play is a plain gray triangle; single-row bottom bar with
  `min-w-0` / `overflow-hidden` guards. The empty canvas is now plain
  dark — the renderer used to draw the project name + an import hint
  on it (`renderFrame.ts`, no-clip branch). (`PreviewArea.tsx`,
  `renderFrame.ts`)
- **D3 Media Import box:** small 28px teal "+" with "Import" inline
  right + gray subtext "Drag and drop videos, photos, and audio files
  here"; whole box clickable (opens the file picker); "Browse files"
  button removed. (`MediaBrowser.tsx`)
- **D4 Media cards + sub-nav:** all 9 sub-nav rows, divider and the
  Generate / AI avatars / Record cards fit at 1080p without scrolling
  (they already did at 100% — the Import box shrink keeps it so).
- **D5 Details panel (empty project):** Color space row only when the
  project has ≥1 clip (empty #19/#04 have none; v05/v06 with a clip
  have it); Arrange layers is text "Turned on"/"Turned off" (no
  switch); Proxy note removed; Aspect "Original"; Resolution just
  "Adapted"; Modify gray. (`PropertiesPanel.tsx`)
- **D6 "Ratio" overlap:** preview bottom-bar overflow guards (D2);
  inspector rows got `min-w-0` guards. No overlapping text remains at
  1920 or 1280.
- **D7 Top bar:** teal cloud icon removed; "…" menu removed, its
  "Feature usage" item moved into Menu. Order verified vs #19.
  (`TopBar.tsx`)
- **D8 Empty timeline box:** film icon + "Drag material here and
  start to create", left-aligned. (`TimelineShell.tsx`)
- **D9 Timeline toolbar:** centre play + timecode removed (play lives
  only in the preview bottom bar); keyboard-icon button under the
  preview removed (Shortcuts via Menu → Shortcuts).
- **D10 Full-editor regression:** all 11 tabs re-verified, no
  regressions.
- **D11 Templates hover preview:** hovering a card shows CapCut's
  anchored enlarged preview (bigger visual + title + duration + clip
  count + star, "Use template" teal + "Edit more" gray with Pro badge
  beneath); the centred click-modal is deleted; card click does
  nothing; card "Category · duration" sub-line removed.
  (`home/TemplatesPage.tsx`)
- **D12 Template-applied editor:** (1) preview renders the sticker
  large with a single-row bottom bar after D1; (2) Transitions panel:
  search on top, 2-column tile grid always visible (even with no
  clip), description-first paragraph / hint banner / "Select a clip…"
  removed; (3) inspector rail Basic/Background/Smart tools/Audio/
  Animation/Speed + Close fully visible at 1920×1080 (was already
  fitting at 100% — the cut-off was the 150% zoom); (4) "RatioBlend"
  overlap fixed by the D2/D6 guards; (5) template application now
  splits tracks — background → Video 1, text → Text 1, sticker/shape
  → new "Stickers 1" track kind `'sticker'` (`trackKindSchema`).
  (`TransitionsPanel.tsx`, `lib/templates.ts`, `schema/project.ts`)
- **D13 Functional parity (every control actually works):** verified
  end to end with Playwright — Import opens the file picker; play
  advances the preview (00:00:00:00 → 00:00:01:17); Use template
  applies (Video 1 / Text 1 / Stickers 1); Edit more opens the editor
  with the template; transition tiles apply with working Duration
  (1.5 persists) / Direction; inspector Mask (Circle, feather 0.5),
  Color adjustment, Ratio (9:16 applies), Blend (`screen`), Opacity
  (50), Scale (150), Position X (10), Rotate (15) all change the
  selected clip and persist (preview canvas hash changes); timeline
  split / undo / redo / delete / zoom all work (clips 2 → split 3 →
  undo 2 → redo 3 → delete 2; zoom 24 → 80). No dead controls found in
  scope; nothing needed an "honestly labelled" fallback. One probe
  quirk, not an app bug: Playwright's `locator.click()` timed out on
  the Ratio 9:16 menu option while a real mouse click at the same
  coordinates works.
- **D14 Empty effect options:** the "Applied effects" card sat below
  the fold (panel scrollHeight 838 vs clientHeight 680) — applying an
  effect looked like nothing happened. The card now renders ABOVE the
  tile grid with scroll-into-view (Blur card bottom 268 after apply);
  param-less GLSL effects (Sepia Deep, Duotone Violet, Duotone Ember,
  Channel Swap, Kaleidoscope, Mirror Split, Sketch Pencil, CRT Screen)
  say so honestly ("No additional settings — Intensity only"). Same
  fix for the applied-filter card. All Effects categories render tiles
  (Trending 12, Sale 8, Classic 14, Cutout 12, NEW 12, Hits 10).
  (`EffectsPanel.tsx`, `FiltersPanel.tsx`)
- **D15 Applying effects:** `addEffect` applied to whatever clip was
  selected with no kind guard, so four effects silently stacked on a
  selected sticker and showed nothing (✓ = "applied to the selected
  clip" was accurate, the target was wrong — the compositor's effect
  passes run only for video/image frames). Now: drag-and-drop an
  effect tile onto a timeline clip or the preview applies it there;
  every tile has a visible "+" apply button; tile click with a
  sticker/text/audio clip selected redirects to the topmost video clip
  under the playhead and says so; dropping on a sticker/text clip is
  refused with a hint, never stacked. Same drag + "+" for transitions
  (onto clip boundaries), filters, stickers, text presets. Manual
  sticker/shape/background adds now land on "Stickers N" tracks,
  never Text 1. (`projectStore.ts`, `lib/panelDrag.ts` (new),
  `lib/timeline.ts`, `TimelineShell.tsx`, `PreviewArea.tsx`)
- **D16 Filter / transition tile thumbnails:** CapCut's tiles are real
  photo thumbnails — Vidora's were flat gradients (filters) and
  single letters (transitions). Filter tiles now show a sample photo
  with the filter actually applied (per-pixel LUT render,
  `lib/tileThumbs.ts`); transition tiles show a real mid-transition
  still rendered by the existing transition engine. Tile chrome
  matches #25 (name below, star top-right, download bottom-right).
  Decision, reported honestly: NO Pro badge (Vidora has no paid tier,
  so it would mislead); the download icon is REAL — filter download
  saves the actual `.cube` LUT, transition download saves the still
  as PNG. (`FiltersPanel.tsx`, `TransitionsPanel.tsx`,
  `lib/tileThumbs.ts`)

### Found by the final self-audit (all FIXED in this round)

- **Template thumbnails blank:** the editor Templates panel drew a
  slot-diagram SVG (black for templates with no media slots) and the
  dashboard page used a flat per-category gradient. New shared
  `src/components/TemplateThumb.tsx` renders each template's real
  first frame (procedural background + title text in its preset fill +
  sticker/shape at its position) in both places; `resolveSticker`
  (base design id → first palette variant) is now exported from
  `lib/templates.ts` for it.
- **Effects grid invisible with no clip selected:** the whole grid
  lived inside `{clip && …}` — fixed, the grid always renders with
  tiles disabled until a clip is selected, plus an honest hint.
- **First-frame race:** a freshly applied template showed a black
  paused preview until the next state change (first draw ran before a
  procedural SVG finished loading). The draw now re-triggers on image
  load (guarded per-SVG, no loop). (`PreviewArea.tsx`)
- **"+" button covered tile names** ("+arm Glow", "+ora Warm"):
  fixed with `pl-7` on the name span in Effects / Filters /
  Transitions panels.
- **Import box at 1280:** the overflow was `PanelShell.tsx`'s fixed
  `w-[400px]` content column, not MediaBrowser — now fluid
  (`min-w-0 w-full flex-1 max-w-[400px]`); Import right edge 397
  inside the 410 column at 1280, unchanged 400px at 1920.
- **Store `addTrack` naming:** a manually added sticker track was
  named "Text N" — the store now maps `'sticker'` → `'Stickers'`.
- **Audit harness (not app bugs):** Phase 5/6/7 scripts used the stale
  `div.w-[610px]` left-column selector; Phase 5's manifest expectation
  was stale at 1099 (real total 1102 — caption presets grew 20 → 23
  in v1.0.1) and its transition/music counters predated the "+" /
  download buttons and the AI sections sharing the Audio row
  component. All updated to count the right things.
- **Not a bug (checked, no change):** Effects "Hits" vs body "Pro"
  do NOT share tiles — Light starts Glow Halo / Bloom Soft / Vignette
  Soft, Stylize starts Edge Ink / Emboss / Sketch Pencil (catalog
  counts verified in code; the earlier probe reading was a
  category-switch artifact).

### What remains (follow-ups, with reasons)

- **Preview top-bar tools** ("Edit with AI", "Crop", "Auto reframe",
  "CC", "Smart tools") were not exercised end to end in this round —
  open question for the CapCut Web check (below).
- **Export flow** not driven end to end in this round (Export menu
  opens; the render dialog was not driven) — needs a dedicated export
  verification pass.
- **Ratio menu Playwright quirk:** `locator.click()` timed out on the
  9:16 option while a real mouse click works — a 10-second human
  click-through is the remaining check.
- **W3's TimelineShell sticker-rename workaround** is now redundant
  after the store fix — harmless, cleanup optional.
- **Filters Tools entries** (Enhance, 4K, HD Upscale, Quality
  Restoration, Night-view Color, HD Cam 2, HD Pet) open the honest
  "AI tools" dialog; Text "AI text FX" is empty until a text clip is
  selected (by design); Captions "Generate captions" is correctly
  disabled without a transcript — all verified, no change.

### Open questions for the CapCut Web check (cannot be determined from the 30 screenshots + 10 videos + VIDEOS-2026-11-25.md — do not guess)

1. Preview top bar — "Edit with AI", "Crop", "Auto reframe", "CC",
   "Smart tools": what does each open in CapCut desktop, and where do
   their panels sit?
2. Effects "Body effects" group (Pro / Hits / Clone / Glowing lines /
   Stroke): do body effects apply to a detected body region or the
   whole clip? Vidora applies them to the whole clip and says so
   honestly in the panel.
3. Filters "Tools" group (Enhance / 4K / HD Upscale / Quality
   Restoration / Night-view Color / HD Cam 2 / HD Pet): filter
   categories or separate AI-enhancement tools, and what do they open?
4. Transitions "Pals" / "Overlay" / "Light" categories: do these exist
   in CapCut desktop with these names, or are they Vidora-original
   groupings?

---

## v1.0.3 — Web-check follow-up round (2026-11-25)

Evidence: `docs/reference/capcut/WEB-CHECK-2026-11-25.md` (CapCut Web online editor, cloud-browser session 2026-11-25 13:35–13:50 UTC, 100% zoom, signed-in). It answered all four open questions above; this round fixes what it found. Version 1.0.3 (`package.json`).

### The four open questions — answered

1. **Preview top bar** — Web: floating white pill centred above the preview (Edit with AI / Add overlay / Fill / Crop / Overlay / …), Ratio button top-left, vertical tabs at the right edge. **CC: NOT visible anywhere around the preview** — Captions exist only as a left-rail item. Desktop: v09 frame_010 (image clip selected, Video Basic inspector open) shows a clean preview with NO floating pill and NO CC button; none of the 30 desktop screenshots shows one either. → Vidora's "CC" preview button removed (item 5). The rest of Vidora's pill stays (Web does have a floating pill, with different contents).
2. **Body effects** — Web: person-centred (thumbnails show the effect on the body/face only), no on-screen label says it tracks a body region; apply is drag-and-drop onto the timeline (click does NOT apply; no + button on Web tiles). Vidora keeps its "+" (user's desktop report) and keeps applying body effects to the whole clip with the honest panel note (no body-detection engine). No change in this round.
3. **Filters Tools group** — REAL, and they are AI enhancement tools, not colour filters: a Tools row between Retro and Alternative with exactly Enhance, 4K, HD Upscale, Quality Restoration, Night-view Color, HD Cam 2, HD Pet. Single click applies directly (marker on a track above the clip at the playhead, preview changes); selecting the marker shows a Basic panel with ONLY an Intensity slider (100). → Vidora's Tools now apply directly (item 3).
4. **Transitions Pals / Overlay / Light** — Web categories (14, stacked rows): Trending, Classic, Hits, B.Duck, Overlay, Light, Movement, 3D, Blur, Basic, Mask, Slide, Glitch, Distortion. **Overlay: yes, real. Light: yes, real. Pals: NO — not present anywhere.** Desktop #25 rail also has no Pals. → "Pals" removed from Vidora (item 2).

### What changed

- **HelpCenter (item 1):** "What's new" now says v1.0.2 with the D1–D16 fixes in plain words (it still said v1.0.1). `package-lock.json` root version still 0.8.0 — not displayed anywhere in the app, left alone per the round instruction.
- **Pals (item 2):** removed from `TRANSITION_NAV` and its filter case (`TransitionsPanel.tsx`). The 'Shape' family stays reachable via search + Trending slice. B.Duck (a real CapCut category) is not used — character IP.
- **Tools direct-apply (item 3):** 7 tool effect defs (`tool-*` in `lib/effects.ts`, CSS lift, no params) found by `anyEffectDef`, so `addEffect` + the compositor (`cssFilterForEffects` now uses `anyEffectDef`) apply them like any effect. Clicking a Tools item applies it to the selected video clip (redirect to the video under the playhead, blocked message otherwise — same as filters/effects) and shows an "Applied tools" card above the grid with ONLY an Intensity slider (100) + Remove. The full Enhance/Upscale engines stay in the AI tools overlay. **Documented divergence:** Web puts a marker segment on a track above the clip at the playhead; Vidora applies the tool to the whole clip (clip-level effects) — no segment tracks exist in this build. The CSS is a local approximation, labelled honestly.
- **Tiles (item 4):** effect/filter/transition grids are now `repeat(auto-fill, minmax(68px, 1fr))` with square thumbnails (~70×70 at 1920, 2 columns on narrow panels). Desktop #25/#27 show larger 2-column tiles — this round follows the Web-check measurement per the task; reverting is a one-line grid change.
- **CC (item 5):** removed from the floating preview toolbar (`PreviewArea.tsx`); the unused `setActiveTab` binding went with it. Captions remain in the left tab rail.
- **Tests:** new `v103-tools.test.ts` (9 tests): 7 tool defs + FILTER_TOOLS mapping + CSS scaling + store apply/intensity/remove/already + Pals removal. Suite 364/364, `tsc` clean, build passes.
- **Verification (item 6):** Playwright at 1920×1080 / 100% on the dev server (`audit/capcut-fix/v103/verify.mjs`): full editor screen + all 11 tabs, template hover probe shows BOTH "Use template" and "Edit more" in the viewport, Pals absent, CC absent, tiles ~70px square, Tools click applies with an Intensity-only card. **15/15 PASS, 0 page errors.** The preview-change check initially failed on the sample project (identical canvas hash `eed4a407dfc3` before/after) — root cause was a probe artifact, not an app bug: the sample project's first clip has NO media (procedural gradient background; the preview shows the clip name as text), so no CSS effect can change its pixels (`renderClipFrame`'s `ctx.filter` only applies to a real video/image frame). Resolved by `audit/capcut-fix/v103/probe-tools-preview.mjs`, which imports a real image, adds it to the timeline, applies HD Cam 2, and asserts the preview canvas hash changes: `8f2013c340b4` → `1fa1b14b7a26`, Applied tools card present, 0 page errors. The hash check now lives in that probe; verify.mjs keeps the card/slider checks. Phase audits 4–9 re-run green (P4 26/26, P5 39/39, P6 15/15, P7 60/60, P8 56/56, P9 42/42) — with two audit-script updates, not app changes: (a) the P7 audit opened the AI Tools overlay via Filters → Tools → Enhance, which v1.0.3 made apply directly, so the audit now opens the overlay via the preview toolbar's "Edit with AI" button (select a clip first); (b) the P9 audit's hardcoded version expectation was bumped 1.0.2 → 1.0.3.

### Follow-ups (not fixed in this round)

- **Preview top-bar tools end to end** (from v1.0.2): the pill buttons (Edit with AI, Crop, Auto reframe, Smart tools) are still not exercised end to end against the Web evidence — e.g. Web's Crop opens a centred dialog with Manual crop / Auto reframe modes, Rotate slider and Reset/Apply; Vidora's Crop opens the inspector Basic tab instead. Needs a dedicated pass.
- **Export flow** not driven end to end (Export menu opens; the render dialog was not driven).
- **Ratio menu Playwright quirk:** `locator.click()` timed out on the 9:16 option while a real mouse click works — a 10-second human click-through is the remaining check.
- **Tools marker segment:** the Web marker-on-a-track-above-the-clip model would need segment tracks (schema + timeline + selection + inspector) — a feature, not a fix; the clip-level application above is the honest match for now.
- **Tile size, desktop vs Web:** desktop shows larger 2-column tiles; this round used Web's ~70×70 per the task. If the user prefers desktop's larger tiles, say so — one-line change.

## v1.0.4 — Carried-over follow-ups round (2026-11-25, user said "next")

Evidence order (fixed): 30 desktop screenshots + 10 CapCut videos FIRST, Web check SECOND; desktop wins every conflict. Version 1.0.4 (`package.json`). Verification: `audit/capcut-fix/v104/verify.mjs` (Playwright, dev server :5200, 1920×1080 / 100%): **61 PASS, 0 FAIL, 0 page errors** — covering all four items plus the template-hover regression probe.

### Desktop evidence measured this round (new)

- **Tiles — pixel-measured (PIL) from #25/#27:** tile photos x 212–340 and 365–494 → **~130×130 px**, 2 columns, gap ~24px (tile 1 ends 340, tile 2 starts 365), name below (y≈363–370), second row starts y≈398 (row pitch ~173). Left column right edge = 610/611 (matches D1). Content area x≈200–600 (~400px) — desktop leaves empty space right of the 2 tiles, it does NOT stretch tiles to fill. #23 (Effects, Video effects) matches: same ~130×130 photo tiles, 2 columns, ◆ Pro diamond top-left, download ↓ bottom-right, name below middle-truncated ("Heart...p Down", "Paper...wn Pop").
- **Preview — NO floating pill on desktop:** v09 frame_010 (image clip selected, Video Basic inspector open) shows a clean preview with no pill and no CC; #04/#19/#25/#27 (empty) also show no pill. Preview tools on desktop are ONLY the bottom bar + right inspector tabs (Video/Animation/Adjust/AI stylez).
- **Bottom bar — magnified crops of #19 and v09 frame_010:** order is **Full (text button) | Fit (magnifier-with-corner-brackets icon) | Ratio | Fullscreen (expand icon)**. There is NO crop icon in the desktop bottom bar — the icon between Full and Ratio is the Fit/zoom icon. Vidora's bottom bar already matched exactly.
- **Crop / Auto reframe / Fill / Edit with AI — NO desktop evidence:** grep found no "Crop", "Auto reframe", "Fill", or "Edit with AI" in the VIDEOS doc or the 30 screenshots. The functions live in the inspector (Video Basic Transform, Remove BG/Mask/Retouch; AI stylez) and the timeline right-click context menu (v09 f012: right-click clip → "Enhance quality" popup, Level UHD). So removing the pill loses zero function — every pill function already has a desktop-backed home.

### What changed

- **Pill removed (item 1):** the floating preview toolbar is deleted from `PreviewArea.tsx` (imports pruned, `selectedClip` const, `clipMenuItem` helper, `clipMenuOpen` state, the whole `{selectedClip && (...)}` block). Header comment rewritten with the desktop evidence and where each function now lives. Verified: no pill in the preview section; Crop reachable via inspector Basic "Crop (0–1)" + timeline right-click menu; Smart tools tab shows all 7 rows and Retouch + Auto reframe open the AI tools overlay; context menu contains Split/Copy/Duplicate/Delete/Download clip/Flip/Crop (CapCut order). `audit/run-audit-phase7.mjs` updated: the AI Tools overlay now opens via the inspector "Smart tools" tab (clip selected first).
- **Full is a computed cover zoom (item 1):** was a fixed 1.5×; now `max(availW/canvasW, availH/canvasH)`, toggles back to fit. BUG-CF-032 (see BUGS.md).
- **Export verified end to end (item 2):** no code change needed. Empty project → "Project is empty and cannot be exported", Export disabled. With a real imported image clip (`ai-texture-01.png`) → Export menu → Download → 360p/24fps → job reports done → real downloadable `Untitled-Project.mp4` (13,668 bytes, valid `ftyp` header). `ExportPanel.tsx` / `exportEngine.ts` / `exportQueue.ts` path confirmed working.
- **Ratio menu fixed + verified (item 3):** BUG-CF-029 (menu clipped by the bottom bar's `overflow-hidden` group — no option could ever be clicked) — the menu is now a direct child of the preview section (`absolute right-3 bottom-14 z-40`). Every option (16:9, 4:3, 2:1, 9:16, 1:1, 3:4, Original) changes the canvas aspect (within 0.06) and is stored in `vidora.projects.v1`; 9:16 persists across reload. BUG-CF-030 (1:1 rendered 756×622, not square) — fitted box now computed from container size + ratio via ResizeObserver (`fitSize` state). BUG-CF-031 (change <3 s before reload was lost) — `startAutosave` flushes on `beforeunload`/`pagehide`.
- **Tiles back to desktop size (item 4):** Effects/Filters/Transitions grids are `repeat(2,minmax(0,130px))` with `gap-6`; names middle-truncated (`middleTruncate` in `lib/tileThumbs.ts`); Filters help text "preview toolbar → Edit with AI" → "inspector → Smart tools". Classic effect tiles now render real photos (`effectPhotoDataUrl`: CSS-filter defs via `ctx.filter`, pixel defs via canvas approximations) instead of gradient + name, and every effect tile (classic + GLSL) now has a working PNG download (classic had none). Verified: 2 columns, tile width 130px, photo `<img>` present, 0 gradient tiles, + buttons and download icons on all three panels.
- **Tests:** new `src/test/v104-fixes.test.ts` (6 tests) pinning BUG-CF-029…032 + desktop tiles + no pill/CC; `v102-shell.test.ts` D2 updated (pill-constraint assertion obsolete — the pill is gone by design, desktop evidence above). Suite 370/370, `tsc` clean, build passes (15.7 s).
- **HelpCenter:** "What's new" now says v1.0.4 with the six items above in plain words.
- **Audits:** P4 26/26, P5 39/39, P6 15/15, P7 60/60, P8 56/56, P9 42/42 — all green, confirmed on two consecutive clean runs each for P8/P9. Audit-script updates only (no app changes): P7 overlay open path (above); P8 fixture now ALWAYS regenerates `test-av.mp4` — a stale 4 s fixture (56,792 B, from an interrupted earlier run) had poisoned the L-EXPORT duration checks (export produced exactly 4.000000 s; after deleting the stale file the same run gave 56/56 and the regenerated fixture is 6.000000 s); P9 version expectation 1.0.3 → 1.0.4. One transient P8 run during this round read 53/54 (a back-to-back run while the previous `vite preview` server was still shutting down); the immediate re-run was 56/56 and the confirmation run after was also 56/56.

### Follow-ups (not fixed in this round)

- **Tools marker segment:** unchanged — documented divergence (Web puts a marker segment on a track above the clip; Vidora applies to the whole clip; no segment tracks).
- **Tile Pro diamond:** desktop shows a ◆ Pro diamond top-left on some tiles; Vidora adds none (no paid tier — a badge would mislead). Recorded, not a bug.
- **Crop dialog shape:** Vidora's Crop opens the inspector Basic tab; Web's Crop opens a centred dialog (Manual crop / Auto reframe modes, Rotate slider, Reset/Apply). The function works; the dialog shape is a future polish item, not a parity failure (no desktop evidence for a Crop dialog exists).

## v1.0.5 — User's live screenshots S1/S2, side by side with CapCut #04/#05/#06 (2026-11-26)

Trigger: the user opened the live v1.0.4 site in her Chrome and sent two 1920×1080 screenshots — S1 (Templates page) and S2 (editor, empty project) — with "ISKO ur capcut mein khud chek karo kya fraq" / "isko bi thek sy khud capcut ur isko amny samny rakh kar dekho". Both were measured with PIL and re-checked locally at 1920×1080 / 100% zoom (dev server :5200). Verification: `audit/capcut-fix/v105/verify.mjs` (Playwright, 1920×1080 / 100%): **37 PASS, 0 FAIL, 0 page errors** — covering all seven items plus the template-hover regression probe — and `audit/capcut-fix/v105/pixel-check.py` (PIL sampling of each card's thumb region in `verify-templates.png`).

### What S1/S2 showed, measured

- **S1:** all 5 template cards black/empty (no preview, no title) — only the Featured badge + counts strip + name below. The missing search/filters/pills are because she scrolled down — the page DOES have them (confirmed in `audit/capcut-fix/v104/templates-probe.png`).
- **S2:** empty-project preview a small black box — PIL: **250×141 px at x 873–1122, y 339–479**, pure black (0,0,0), surrounding preview area (20,20,20); tab rail ~4.5 tabs ("Effe" cut off); purple "★ Pro" button in the top bar; Captions panel open (Auto captions + Templates/Favorites/Trending/Classic sub-nav, Language "English", Transcript textarea); Details rows visible with "Turned on" looking cut at the right edge.
- **Both screenshots are at 150% browser zoom** (same as the v1.0.2 finding: her 910/225/775 proportions match 150% exactly). Proof for S2: a 150% emulation (1280×573 CSS, DSF 1.5) shows the same ~4.5 tabs with "Effe" cut off, and the same canvas order of magnitude. She should press **Ctrl+0** for 100% zoom when checking the live site.

### What changed

- **BUG-CF-033 (S1, real bug): TemplateThumb zero-height.** The component's root div had BOTH `relative` (its own className) and `absolute inset-0` (passed by the dashboard callers) — Tailwind's `relative` wins the cascade, so the div was `position: relative` with zero height (every child absolutely positioned) and `overflow-hidden` clipped everything. The background SVG data-URI imgs DID load (naturalWidth 320) and the title spans existed with colour + font-size — invisible only because of the zero height. Fix: root className is now `overflow-hidden ${className}` (positioning comes from callers only); `TemplatesPanel.tsx:212` now passes `relative` explicitly (the editor usage relies on root `relative` + aspect-ratio for height). Verified: thumbs 300×534, `position: absolute`, bg imgs loaded, titles visible; pixel proof — Bold Opening 100% non-black, Minimal Intro 100%, Neon Intro 96.4%, Retro Intro 89.9%, Sunset Intro 5.2% (dark slot template: orange sun + "SUNSET" text visible; see `verify-templates.png`). Editor Templates panel thumbs also fixed by the same change (358×201, non-zero height).
- **BUG-CF-034 (S2, NOT a bug): the small canvas is the correct fit at 150% zoom.** Recomputed honestly: her app area in S2 is ~825 physical px tall (top bar y≈185 to timeline bottom y≈1010), i.e. 550 CSS at 150% — 23 CSS shorter than the 573 CSS emulation window, which leaves a 94 px-high fit area → contain-fit 167×94 CSS = 250×141 physical, exactly S2's measurement. Locally the canvas fills its container at both zooms (756×424 at 100% against 758×624 available; 206×115 at the emulated 150% short window against 480×117 available — height-limited fit, 115 vs 117). At 100% it matches CapCut #04's big preview. No 16:9 sizing change was needed; the user-facing fix is Ctrl+0.
- **BUG-CF-030 completed (S2 follow-on): the fitSize observer was missing.** v1.0.4 added the `fitSize` state and the style fallback, but `setFitSize` was NEVER called — nothing computed the box. Added `ratioNumber()` (splits `aspectRatio` on ':'; 'custom' uses `customRatio`, default 1920/1080) + a `useEffect` with `ResizeObserver` on `containerRef` (available = client size − 32 px padding, prev-compare guard). Verified: Ratio 1:1 renders a true square (622×622, was 756×622 in the v1.0.4 baseline); 16:9 756×424 at 100%; 150% short-window canvas is the exact fit.
- **BUG-CF-035 (S2): tab rail chevrons.** Vidora always rendered a disabled left chevron, wasting 24 px — CapCut #04 has NO left chevron until scrolled and ~75 px spacing, showing ~7.5 tabs ("Fi" ~25–35 px visible). Chevrons now render only when `canLeft` / `canRight`. Verified: Media…Captions fully visible (80 px each) + Filters peeking 25 px, no left chevron until scrolled, right chevron present.
- **BUG-CF-036 (S2): Pro button — CapCut HAS one, Vidora's was wrong.** Pixel-sampled from #04: button bg #4F4F4F (79,79,79), white "Pro" text, lavender ◆ diamond (~#997BFF, e.g. rgb(153,123,255)). Vidora's was a purple-outline button (`border-[#7C3AED]`, text `#C4B5FD`) with a STAR glyph. Fix: `IconPro` path is now the diamond (`M12 2 L22 12 L12 22 L2 12 Z` — fixes the TopBar button, the `PanelShell` PanelCard badge and the `AIAvatarPanel` badge at once); the top-bar button is `bg-[#4F4F4F] text-white hover:bg-[#5A5A5A]` with the icon in `text-[#A78BFA]`; the PanelCard and AI-avatar badges now read "◆ Pro" (text added) like CapCut #25/#27. Verified: computed bg rgb(79,79,79), white text, path starts "M12 2"; hover popup "Edit more" carries the ◆ Pro badge.
- **Item 5 (S2, Captions): NO code change needed.** `CaptionsPanel.tsx` already matches CapCut #26: sub-nav Auto captions / Templates group (Favorites, Trending, Classic, NEW, Hits, Word) / Auto lyrics — all 9 items present in the DOM, `PanelShell` sub-nav is `overflow-y-auto` (items below the fold at 150% zoom in S2); Templates view has search "People are searching Basic" + heading + 2-column style-tile grid + star/download + bottom bar (Delete current captions + Generate captions); Auto view has the Language dropdown + Transcript textarea. S2 shows the "Auto captions" sub-section while #26 shows the "Trending" templates view — different sub-sections, not a mismatch. Caption styles have NO `pro` field in `src/lib/captions.ts` — no fake Pro badges were added.
- **Item 6 (S2, rest of the empty editor): re-verified vs #04, no changes needed.** Details rows all present (Name/Path/Imported media/Arrange layers "Turned on"/Proxy "Turned off"/Aspect "Original"/Resolution "Adapted") + Modify button present and gray (rgb(61,61,61)); values not truncated (dd right edge 1904, panel right edge 1920 — the "cut" in S2 is a 150%-zoom artifact); bottom bar timecode + play + Full/Fit/Ratio/Fullscreen; preview header "Player-Timeline 01", no "Click to upload"; empty timeline box left-aligned at x=0 with the film icon + "Drag material here and start to create"; timeline toolbar present.
- **Item 7 (regression):** template hover shows BOTH "Use template" (y840) and "Edit more" (y840) in the viewport; Effects/Filters/Transitions tiles are 2 columns, ~130 px photo thumbnails; no "Pals", no "CC", no floating pill. (The "Edit more missing" live-browser reports from v1.0.2–v1.0.4 were 1144×547-viewport + hover-state probe artifacts — see the v1.0.2/v1.0.3 sections; the local 1920×1080 hover probe is authoritative.)
- **Tests:** new `src/test/v105-fixes.test.ts` (6 tests) pinning BUG-CF-030 (completed), 033, 035, 036. Suite 376/376, `tsc` clean, build passes.
- **Audits:** P4 26/26, P5 39/39, P6 15/15, P7 60/60, P8 56/56, P9 42/42 — all green.
- **HelpCenter:** "What's new" now says v1.0.5.

### Follow-ups (not fixed in this round)

- **Sunset Intro's orange sun renders as an ellipse** (the circle shape is sized 24% of width × 24% of height on a 9:16 card, so 72×128 px). It reads as a sun and the template is original content by design — a polish item, not a parity failure.
- **Tools marker segment:** unchanged — documented divergence (Web puts a marker segment on a track above the clip; Vidora applies to the whole clip; no segment tracks).
- **Crop dialog shape:** unchanged — Vidora's Crop opens the inspector Basic tab; Web's Crop opens a centred dialog. The function works; the dialog shape is a future polish item (no desktop evidence for a Crop dialog exists).

## v1.0.6 — Video Studio hero images broken on the live site (2026-11-26)

Trigger: during the v1.0.5 live check, the three hero images behind "VIDORA VIDEO 2.5" on the Video Studio page failed to load on the live site — empty white frames with broken-image icons, confirmed on two separate visits. The Templates page and the editor were fine.

### Root cause (measured, not guessed)

- The hero images are `AI_CLIPS[0..2].poster` — `/ai-library/clips/posters/ai-clip-001.jpg` etc. — rendered by `VideoStudioPage` in `src/components/home/AIStudios.tsx` via `withBase(c.poster)`.
- The poster files are NOT missing or corrupt: valid JPEGs, 1920×1080, present in `public/ai-library/clips/posters/` and in the built `dist/`.
- The real cause: `withBase` was applied TWICE. `baseEntries` in `src/lib/aiLibrary.ts` already prefixes every manifest entry's `file`/`poster` with the deploy base at module load, and the call sites apply `withBase` again (AIStudios.tsx ×9, LibraryPage.tsx ×2). Locally the base is `/`, so the second call is a no-op — local dev, local builds and every local Playwright check passed. On GitHub Pages the build base is `/vidora/` (pages.yml sets VITE_BASE), so the rendered src became `/vidora/vidora/ai-library/clips/posters/ai-clip-001.jpg` — 404. The server answers a missing asset with its HTML error page, which an `<img>` cannot decode, hence "loading or decoding failed" + broken-image icon.
- Reproduced exactly before fixing: a Pages-base build (`VITE_BASE=/vidora/`) served from a static server with dist/ mounted under `/vidora/` showed all three hero imgs with src `/vidora/vidora/...`, `complete: true, naturalWidth: 0`, and 8 console 404s (`audit/capcut-fix/v106/hero-probe.mjs` → `hero-repro.png`).

### What changed

- **BUG-CF-037: `withBase` is now idempotent** (`src/lib/aiLibrary.ts`): a path that already starts with the deploy base passes through untouched. One-line fix, no call-site churn, and it repairs every AI-studio/library image on the live site at once — the same double application hit Inspiration, Design Studio, Create, Explore, Canvas, Marketing Studio and the Library page, not just the hero.
- **Regression test** (`src/test/pages.test.ts`): `withBase` applied twice under a stubbed `/vidora/` base returns the single-based path. The test FAILS on the old code (received `/vidora/vidora/ai-library/...`) and passes on the fix.
- **Verification** (`audit/capcut-fix/v106/verify.mjs`, 12/12 PASS, 0 page errors): against the Pages-faithful server — hero 3/3 loaded (naturalWidth 1920, srcs `/vidora/ai-library/...`), Inspiration 25 imgs / Design 26 / Create 5 / Explore 19 / Canvas 9 / Marketing 6 / Library 211 — 0 broken, 0 double-based URLs; dev-server hero check 3/3 at 1920×1080/100% (`verify-hero-dev.png`). Screenshot `verify-hero.png` shows the three aurora images rendering in the curved frames.
- **HelpCenter:** "What's new" now says v1.0.6.

### Why local checks missed it

Every local check runs with base `/`, where double-applying `withBase` is invisible. Lesson recorded: any base-dependent URL logic must be verified against a Pages-base build served under `/vidora/` — the v1.0.6 verify script does exactly that, and the regression test stubs the subpath base.

## v1.0.7 — Auto-fit every screen, no manual zoom (2026-11-26)

Trigger: user request in Roman Urdu — "isko asy set karo ky har scren par thek nazer ay auto" (set it up so it looks right automatically on every screen). Her own screenshots were at 150% browser zoom (CSS viewport 1280×720 on a 1920×1080 screen) and showed a cut-off tab rail, a small preview canvas and squeezed panels. The v1.0.5 answer was "press Ctrl+0" — she now wants the app itself to adapt, so no manual zoom or setting is ever needed.

### Baseline first (measured, not guessed)

`audit/capcut-fix/v107/baseline/baseline.mjs` measured all 5 sizes before any change. Nothing overflowed or clipped at any size (scrollWidth == clientWidth on dashboard, Templates page and editor; canvas contain-fit held; top bar intact; Details reachable; 0 page errors) — the layout was not broken, it was too rigid. The real gaps:

| Size | Tabs visible | Panel content | Tiles | Timeline |
|---|---|---|---|---|
| 1920×1080 | 7 + Filters peeking 25 px | 400 px | 130 px, 2-col | 288 px |
| 1280×720 (her 150%) | 4 + "Effe" cut off | 225 px | ~116 px, 2-col | 288 px |
| 1024×768 | 3 + "Stickers" peeking | 143 px | ~55–80 px, 2-col | 288 px |

Plus: the ACTIVE tab could sit hidden off-screen with no visible highlight (her S2 showed Captions active while the rail showed Media..Effects), the AI tools overlay sat at a fixed `right-[540px]` (left edge at 4 px on a 1024 px screen), and the Shortcuts dialog (~900 px tall) had no scroll container.

### What changed

- **BUG-CF-038 — tab rail auto-fit** (`src/components/LeftTabs.tsx`): tab buttons are fluid — `clamp(60px,5vw,80px)` — exactly 80 px at 1920, 64 px at 1280 CSS px (6 tabs fully visible), 60 px at 1024 (5 tabs); labels are 10 px below 1440 px viewports so they still fit. The active tab scrolls itself into view on every change (`scrollIntoView`, `inline: 'nearest'`).
- **BUG-CF-039 — panel columns fluid + grids collapse** (`src/components/PanelShell.tsx`, `src/index.css`): sub-nav is `clamp(120px,10vw,185px)` — exactly 185 px at 1920, 128 px at 1280, 120 px at 1024 (content 208 px at 1024, was 143 px). The content column is a CSS container (`.panel-content`, `container-type: inline-size`); when its content-box gets narrow, two-column card grids collapse to one wide column (Effects tiles 183 px at 1024 instead of ~79 px). Only two-column card grids collapse — the selector covers both `grid-cols-2` and the arbitrary `grid-cols-[repeat(2,minmax(0,130px))]`; the Stickers 5-column shape picker and Audio 3-column category buttons keep their columns. Threshold lesson, found by probe: container queries measure the CONTENT-BOX width (clientWidth minus the 24 px p-3 padding), so the first threshold (260 px) wrongly collapsed the 1280 tiles (content-box 257 px); the threshold is now 240 px (≈264 px clientWidth, viewports narrower than ~1200 CSS px).
- **BUG-CF-040 — timeline fluid height** (`src/components/TimelineShell.tsx`): `h-[clamp(200px,26.7vh,288px)]` — exactly 288 px at 1080 px viewport height, 200 px on 720 px-tall screens. Side benefit: the Details panel no longer needs its 3 px of internal scroll at 1280×720.
- **BUG-CF-041 — overlay + dialogs capped** (`src/App.tsx`, `src/components/ShortcutsPanel.tsx`, `src/components/FeatureUsageDialog.tsx`): AI tools overlay is fluid — `right-[clamp(16px,28vw,540px)] w-[min(480px,calc(100vw-32px))]` (540 px at 1920, hugging the Details panel). Shortcuts and Feature-usage dialogs now cap at `max-h-[85vh]` with their own scroll. Export already scrolled in its overlay; Help Center and Settings already capped at 85vh. The Project-settings (Modify) dialog also caps at `max-w-[calc(100vw-32px)]`.
- **BUG-CF-042 — dashboard fluid** (`src/components/Dashboard.tsx`): sidebar `clamp(232px,22vw,290px)` — exactly 290 px at 1920, 232 px at 1024; main padding px-4 below xl, px-8 at 1280+ (exactly as before at 1920). Templates/projects grids were already responsive (sm/lg/xl breakpoints: 5 cols → 4 at 1024).
- **Unchanged on purpose — 1920×1080 / 100% stays exactly CapCut:** left column `min(610px,32vw)`, Details `min(520px,28vw)`, preview fit via ResizeObserver, dialogs' viewport caps — all kept byte-identical at 1920.

### Verification (`audit/capcut-fix/v107/verify.mjs`, 80/80 PASS, 0 page errors)

Five sizes — 1920×1080 @100%, 1920×1080 @150% (CSS 1280×720, her real case), 1366×768, 1280×720, 1024×768 — dashboard (no overflow, cards never cut off), empty editor (column widths, canvas contain-fit, tab counts, Details reachable, timeline, top bar, Media Import box), Effects tiles, active-tab scroll, Shortcuts dialog at 720 px height, plus a 1920-only regression block. Per-size results:

| Size | Left / Preview / Details | Canvas (avail) | Tabs | Tiles | Timeline |
|---|---|---|---|---|---|
| 1920×1080 | 610 / 790 / 520 | 756×424 (758×624) | 7 @80 px | 130 px, 2-col | 288 |
| 150% (CSS 1280×720) | 410 / 512 / 358 | 478×268 (480×352) | 6 @64 px | 116 px, 2-col | 200 |
| 1366×768 | 437 / 546 / 382 | 512×287 (514×395) | 6 @68 px | 126 px, 2-col | 205 |
| 1280×720 | 410 / 512 / 358 | 478×268 (480×352) | 6 @64 px | 116 px, 2-col | 200 |
| 1024×768 | 328 / 410 / 287 | 376×210 (378×395) | 5 @60 px | 183 px, 1-col | 205 |

Active tab (AI avatar) scrolls fully into view at every size. 1920 regression unchanged: canvas 756×424, 7 tabs + Filters peeking 25 px, hover shows BOTH "Use template" and "Edit more", no Pals / CC / "Click to upload". Screenshots under `audit/capcut-fix/v107/` (`verify-dashboard-<size>.png`, `verify-editor-<size>.png`, `verify-effects-<size>.png`, `verify-1920-regression.png`). New tests `src/test/v107-responsive.test.ts` (12) pin every fluid rule; suite 389/389. `npx tsc --noEmit` clean, `npm run build` passes. Phase audits: P4 26/26, P5 39/39, P6 15/15, P7 60/60, P8 56/56, P9 42/42. HelpCenter "What's new" now says v1.0.7.

### Undetermined

- Nothing. Every size in the task was measured with rects, and the 1920 regression block re-verified the v1.0.5 state exactly.

## v1.0.8 — Tab rail never clips a label mid-word (2026-11-26)

### What the live check found (measured, not guessed)

v1.0.7 live: in the editor's tab rail, after scrolling right once with the ">" chevron, the last tab read "Template" — its final "s" cut off (confirmed in an enlarged crop at 1919×998). The repro probe (`audit/capcut-fix/v108/repro.mjs`, fresh empty project, 1920×1080/100%) measured every tab button + label span against the rail viewport at four positions:

| Position | scrollLeft | What showed |
|---|---|---|
| Initial | 0 | 7 tabs + Filters peeking 25 px ("Fi", 2 px of label — CapCut #04 behaviour, kept) |
| After 1× ">" | 220 | **"Templates" label 48/54 px — "Template", final "s" cut off** |
| After 2× ">" | 295 (max) | **"Stickers" label 6/42 px — a "rs" fragment at the left edge** |
| Max scroll | 295 | Same 6 px Stickers fragment |

Three compounding causes: (1) the ">" step was a fixed 220 px — 2.75 tabs at the 80 px tab width — so it landed mid-tab; (2) the raw max scroll (scrollWidth − clientWidth = 295) is not a multiple of 80 either; (3) the chevrons take 24 px of layout space when they appear, so clientWidth flips 585↔561 mid-scroll and the max position itself moved. The labels were never missing — the rail simply rested mid-tab.

### What changed

- **BUG-CF-043 — tab-aligned rest positions** (`src/components/LeftTabs.tsx`, new `src/lib/tabRail.ts`): CSS scroll-snap (`snap-x snap-mandatory` on the scroller, `snap-start` on each tab) so any scroll — chevron, wheel, drag — settles on a tab boundary; chevron steps of exactly 3 tabs (240 px at 1920, was 220 px); a JS-measured end spacer that pads the scrollable area so the max scroll IS a tab boundary (25 px at 1920, 4 px at 1024 — `railGeometry()`, measured live with a ResizeObserver on the rail, since the spacer depends on the live rail width and tab width); chevron visibility judged against that aligned max (`scrollLeft < alignedMax − 2`), so ">" no longer lingers at a position with nowhere to go; and the active tab is revealed with a tab-aligned `scrollTo` (`revealTargetRight()`) instead of the old nearest-scroll, which could stop 21 px short once the left chevron shrank the viewport (the 1366 Templates case: nearest-scroll stopped at 270, the tab needed 341.5).
- **Unchanged on purpose:** the v1.0.7 fluid widths (`clamp(60px,5vw,80px)`), the 7/6/6/6/5 tab counts at initial, the initial "Fi" peek (CapCut #04 shows exactly that), and the active-tab-visible rule — only the scroll mechanism changed. The v1.0.7 test's active-tab assertion was updated to the new mechanism (same rule, `scrollIntoView` replaced by the aligned `scrollTo`).

### Verification (`audit/capcut-fix/v108/verify.mjs`, 37/37 PASS, 0 page errors)

Five sizes — 1920×1080 @100%, 1920×1080 @150% (CSS 1280×720, her real case), 1366×768, 1280×720, 1024×768 — every tab label measured against the rail viewport at every rest position (initial, after each ">" click to the end, full-right, after selecting AI avatar, back to Media), plus the 1920 regression block. Results: full-right clean at all 5 sizes (AI avatar fully visible with complete label, right chevron gone; scrollLeft 320 / 320 / 341 / 320 / 360); one ">" click clean at 1920 (scrollLeft 240, Templates 54/54); initial tab counts unchanged; active AI avatar fully visible at every size; 1920 regression unchanged (canvas 756×424, 7 tabs + Filters peeking, hover shows BOTH "Use template" and "Edit more", no Pals/CC/"Click to upload"). Screenshots under `audit/capcut-fix/v108/` (`verify-rail-<size>.png`, `verify-rail-fullright-<size>.png`, `repro-after-1-click.png`, `repro-max-scroll.png`). New tests `src/test/v108-rail.test.ts` (17) pin the alignment math; suite 407/407. `npx tsc --noEmit` clean, `npm run build` passes. Phase audits: P4 26/26, P5 39/39, P6 15/15, P7 60/60, P8 56/56, P9 42/42. HelpCenter "What's new" now says v1.0.8.

### Completion — the residual is fixed on the same version (BUG-CF-043)

The residual above is CLOSED, not carried: stepping alone cannot fix a viewport remainder — at any tab-aligned scrollLeft the right edge shows exactly (railWidth − 48) mod tabWidth of the next tab, whatever the step size — so the geometry changed. The tab width is now MEASURED so it divides the viewport: `tabWidth = (railWidth − 48) / pageTabs`, where pageTabs is the count of tabs that fit at the clamp width (7/6/6/6/5, unchanged), and the chevrons step exactly one page (pageTabs tabs) per click (`src/lib/tabRail.ts`: new `clampTabWidth`, `initialFullTabs`, `dividingTabWidth`; `src/components/LeftTabs.tsx` measures in `useLayoutEffect` and applies the width as an inline style, the clamp class staying as the pre-measure fallback). Measured widths: 80.14 / 64.69 / 60.10 / 55.73 px at 1920/1366/1280/1024 — only 0–7% narrower than the clamp width. The both-chevrons viewport now holds exactly pageTabs whole tabs (remainder 0) at every rest position, and the initial viewport holds the same page plus exactly a 24 px peek of the next tab — the CapCut #04 hint, kept (peek text measured: Filters 0.6 px of label at 1920, Captions 12–14 px at 1366/1280/150%, Transitions ~21 px at 1024 — each a prefix of its label, never a fragment starting mid-word). The end spacer is now ~24 px at every size (was 25 px at 1920, 4 px at 1024). The completion also fixed a pre-existing truncation the first-pass verify missed: at 1024 "Adjustment" rendered as "Adjustmen…" (span scrollWidth 53 > clientWidth 52) even when fully visible — the button padding is now responsive (px-0 below 1100 px, px-0.5 to 1440 px, px-1 above) so the longest label fits at every size.

Verification (`audit/capcut-fix/v108/verify-paged.mjs`, **183/183 PASS, 0 page errors**): all 5 sizes, every rest position walked (initial, each ">" click to the end, each "<" click back to 0, after selecting AI avatar, back to Media, explicit full-right) — zero clipped labels, zero truncated label text (span scrollWidth == clientWidth for every tab), zero partial tabs at any non-initial position, every rest scrollLeft a multiple of the tab width (1920: 0 → 320 → 0 → 320 → 0 → 320; 150%: 0 → 301 → 0 → 301 → 0 → 301; 1366: 0 → 323 → 0 → 323 → 0 → 323; 1280: same as 150%; 1024: 0 → 279 → 335 → 56 → 0 → 335 → 0 → 335), initial tab counts unchanged (7/6/6/6/5), full-right clean everywhere (AI avatar fully visible with complete label, right chevron gone), active AI avatar fully visible at every size, back to Media returns to scrollLeft 0, 1920 regression unchanged (canvas 756×424, 7 tabs + Filters peeking 24 px, hover shows BOTH "Use template" and "Edit more", no Pals/CC/"Click to upload"). Screenshots under `audit/capcut-fix/v108/` (`verify-paged-rail-<size>-{initial,afterRight1,fullright}.png`, `verify-paged.json`). `verify.mjs` (37/37, first pass) is superseded — its width expectations encode the old clamp widths — and stays as the first-pass record. Tests: `src/test/v108-rail.test.ts` grew by 12 (dividing widths, label-fit, paged steps, code shape); suite now 419 tests. `npx tsc --noEmit` clean, `npm run build` passes. Phase audits re-run green: P4 26/26, P5 39/39, P6 15/15, P7 60/60, P8 56/56, P9 42/42.

### Undetermined

- Nothing in this round: every rest position is verified clean at all 5 sizes and the intermediate residual is fixed, not recorded as open.

## v1.0.9 — Template hover preview is CapCut-sized, not giant (2026-11-26)

User report (Roman Urdu, live site, hovering "Retro Intro"): when you hover the mouse over a template in CapCut, the template card does NOT get this big. Her screenshot (`~/workspace/user/media_library/image/image-bcb12778.png`): Vidora's hover popup ~510×830 px over a ~250×420 px card (~2x in each dimension), overlapping the neighbours so far that their titles read "NEO" / "NSET", and the "Use template" / "Edit more" buttons not visible — the popup runs off the bottom of the viewport.

### CapCut truth — measured first (BUG-CF-044)

Visual grounding on desktop screenshot #06 (`06-template-preview-popup.png`, 1920×1080): the hover popup unit (image + buttons) spans x 595–916, y 283–903 (321×620 px); the unhovered "New trend" card spans x 902–1156, y 340–812 (254×472 px including its title below the image). So the popup image is ~321 px vs the card image ~253 px — ratio **~1.27x** wide (height ratio ~1.22–1.31x depending on whether the title/buttons are counted). The popup is centred on the card BOTH ways: popup image centre y 559 vs card image centre y 562 (within 3 px); popup centre x 755 vs card centre x 759. It overhangs ~35 px per side, covering only ~9 px of the next card (its title stays readable). The buttons sit directly beneath the image (~12 px gap): "Use template" (teal) x 609–755, y 847–891; "Edit more" (gray, ◆ Pro badge) x 760–906, y 847–891 — both fully inside the 1080 px viewport. Screenshot #05 confirms the grid card size (~253×445 image, 9:16).

### Vidora baseline (`audit/capcut-fix/v109/baseline.mjs`, 0 page errors)

The popup was a FIXED 360 px wide (`w-[360px]`), aligned to the card top (`top-0`). Measured: at 1920×1080 the card is 300×534 and the popup 360×684 (image 360×640), ratio 1.20x, buttons at y 840–876 inside the viewport — close to CapCut, only the vertical alignment differed (popup centre y 534 vs card centre y 459). At the user's 150% zoom (CSS 1280×720, card 174×309) the same fixed popup gave ratio **2.07x** and popup bottom 918 vs viewport 720 — the buttons at y 882–918 were 198 px below the fold. Two compounding causes: the fixed width never scaled with the card, and top-alignment pushed the whole unit below the card instead of centring it. This reproduces her screenshot exactly (popup ~540 physical px wide = 360 CSS × 1.5).

### What changed

- **BUG-CF-044 — CapCut-sized, centred, clamped popup** (`src/components/home/TemplatesPage.tsx`, new `src/lib/templateHover.ts`): the popup width is now **125% of the card width** (CapCut's ~1.27x, rounded), centred horizontally on the card, and the whole popup unit (image + buttons row) is vertically centred on the card image — clamped so it always stays inside the viewport with an 8 px margin, re-measured on every scroll/resize while open (layout effect, before paint, so the fallback position never flashes). The geometry is pure math in `hoverPopupGeometry()` (`HOVER_POPUP_RATIO = 1.25`, `HOVER_POPUP_MARGIN = 8`, `HOVER_BUTTONS_ROW = 44` fallback). The editor `TemplatesPanel` has no hover popup (expand/click only), so only the dashboard page changed; grid cards themselves are untouched.
- **Second pass inside the fix — measured height + compact buttons:** the first verify run (109 PASS, 6 FAIL) caught two things. (1) The vertical clamp first used the arithmetic 44 px buttons row and missed by 12 px at 1024 (row-2 popup bottom 780 > 768): at narrow widths the buttons wrap to two lines (56 px tall), so the clamp now reads the MEASURED `offsetHeight` after the width is applied (`hoverPopupGeometry(..., measuredUnitHeight)`). (2) The wrapped two-line buttons looked broken vs CapCut's single-line buttons, so narrow popups (< 280 px) get compact single-line buttons (13 px, 8×12 px padding — new optional `style` prop on `TealButton`/`GrayButton` in `src/components/home/HomeDialogs.tsx`); wide popups keep the exact 1920 buttons. (3) Two probe artifacts, not app bugs: a below-the-fold card cannot be hovered by a raw mouse move (scroll it into view first), and a move that starts and ends inside a previously opened (viewport-clamped) popup never fires the next card's mouseenter — the probe now moves via neutral space with steps, like a real mouse.
- **Unchanged on purpose:** the TemplateThumb `cqw` title sizing (text scales with the rendered width automatically), the "Fi" peek rule, the hover region (card + popup, mouseleave hides), the favourite star, the ◆ Pro badge, and the 1920 button sizes.

### Verification (`audit/capcut-fix/v109/verify.mjs`, 157/157 PASS, 0 page errors)

Five sizes — 1920×1080 @100%, 1920×1080 @150% (CSS 1280×720, her real case), 1366×768, 1280×720, 1024×768 — hover of all 5 first-row templates + one row-2 template (clamp case) per size, plus the 1920 regression block. Results: ratio **1.25x** everywhere (popup widths 375 / 218 / 237 / 218 / 223 px vs cards 300 / 174 / 190 / 174 / 178 px); popup + both buttons fully inside the viewport at every hover (worst case: 1024 row-2 popup bottom 760 = vh − 8); buttons single-line (35 px tall) at every size; neighbour titles 88–100% visible (CapCut: ~96% — the 0.88 is the last-column card at 1920/1024 where the popup overhangs the previous card's title edge); 1920 regression unchanged (canvas 756×424, 7 tabs, hover shows BOTH "Use template" and "Edit more", no Pals/CC/"Click to upload", template cards visible not black). Screenshots under `audit/capcut-fix/v109/` (`verify-<size>-retro.png`, `verify-<size>-row2.png`, `baseline-<size>-retro.png`, `baseline.json`). The 150% screenshot was visually confirmed: modest popup centred on Retro, single-line buttons with ◆ Pro badge, neighbours readable. New tests `src/test/v109-hover.test.ts` (8) pin the geometry math; suite 427/427. `npx tsc --noEmit` clean, `npm run build` passes. Phase audits: P4 26/26, P5 39/39, P6 15/15, P7 60/60, P8 56/56, P9 42/42. HelpCenter "What's new" now says v1.0.9.

### Undetermined

- Nothing in this round: every hover at all 5 sizes is measured clean, and the two first-pass failures were fixed and re-verified (measured-height clamp, compact buttons), not recorded as open.

## v1.0.10 — Neighbour template titles stay fully readable under the hover popup (2026-11-26)

Found by the v1.0.9 live check (1919×998): hovering "Retro Intro" showed the popup at the right size (~374 px vs card ~298 px = 1.25×, centred, both buttons visible) — but it hid the "Su" of "Sunset Intro", leaving "nset Intro" legible. "Neon Intro" stayed fully readable.

**CapCut truth first — measured, not guessed (BUG-CF-045):** visual grounding on desktop screenshot #06 (`06-template-preview-popup.png`, 1920×1080): grid card image ~252 px wide, popup image ~309 px (ratio ~1.23×), centred on the card (popup centre x 756 vs card centre x 757). Grid pitch ~272.5 px → gap ~21 px. Template titles start ~5–10 px inside the card's left edge ("New trend" 10 px in, "Sokhi Ay yari" 8 px, "Cheema Y Trending" 5 px). Popup overhang ~29 px per side, so it reaches only ~6 px into the next card — less than the title inset — and ends ~4 px BEFORE the next title's first glyph: 0 px of any neighbour title is covered. Correction to the v1.0.9 note: CapCut's neighbour titles are 100% readable, not "~96%" — the v1.0.9 check measured the title's `<p>` BOX area, which hid a 21 px cover as "88% visible".

**Vidora baseline (`audit/capcut-fix/v110/baseline.mjs`, 0 page errors):** measured per character with Range rects. At 1920×1080: grid 1566 px wide, cards 300.4 px, gap 16 px, title inset 0, popup 375.5 px (1.25×), overhang 37.5 px per side — the popup intruded 21.5 px into the Sunset card and covered "S", "u" and part of "n" of "Sunset Intro" (popup right edge 1609.1 vs title start 1587.6). At 150% zoom (CSS 1280×720, card 174.1 px) it covered the "S" (5.8 of its 9 px). The left neighbour stayed safe only because titles are short and left-aligned — the right neighbour's title starts exactly where the popup intrudes.

**Fix — match CapCut's geometry, scaled to Vidora's cards:** popup ratio (1.25×), centred anchoring and grid card sizes are unchanged. What changed is the space around the titles: xl grid gap 16 → 28 px (`xl:gap-x-7`) and the title gets CapCut's inset (12 px, `pl-3`) in `src/components/home/TemplatesPage.tsx`. Clearance = overhang − gap − inset: at 1920, 36 − 28 − 12 = −4 px (margin), so every neighbour title is fully clear at every size. New pure helper `neighbourTitleOverlap()` in `src/lib/templateHover.ts` pins the math; `src/test/v110-titles.test.ts` (5 tests) pins the clearance numbers and the code shape.

**Verification (`audit/capcut-fix/v110/verify.mjs`): 217/217 PASS, 0 page errors** — strict per-character title checks (0 covered characters in BOTH neighbours' titles): hover of all 5 first-row templates + one row-2 template per size, all 5 sizes, plus the 1920 regression block. Ratio 1.25× everywhere (popup widths 363 / 206 / 225 / 206 / 223 px vs cards 291 / 164 / 180 / 164 / 178 px); popup + both buttons fully inside the viewport at every hover; buttons single-line (35 px); thumbnails loaded (Sunset Intro is a slot template by design — no bg image); 1920 regression unchanged (canvas 756×424, 7 tabs, hover shows BOTH "Use template" and "Edit more", no Pals/CC/"Click to upload", template cards visible not black). The 1920 Retro screenshot was visually confirmed: "Sunset Intro" reads fully beside the popup. Two first-pass failures were probe artifacts, not app bugs (first article has no previous neighbour; Sunset Intro has no bg img by design) — fixed in the probe and re-verified. Screenshots under `audit/capcut-fix/v110/`. Suite 432/432. `npx tsc --noEmit` clean, `npm run build` passes. Phase audits: P4 26/26, P5 39/39, P6 15/15, P7 60/60, P8 56/56, P9 42/42. HelpCenter "What's new" now says v1.0.10.

### Undetermined

- Nothing in this round: every hover at all 5 sizes is measured clean at the character level, and the two first-pass failures were probe artifacts, fixed and re-verified.

## v1.0.13 — In-app auto-update (2026-12-03)

Trigger: the user is fed up with re-downloading the Setup EXE from Drive for every update ("bar bar download karna padta hy"). She wants: open the app on her PC, click "Update Now" inside the app, and it updates directly.

**What changed (BUG-CF-076, docs/BUGS.md):** in-app auto-update via electron-updater (GitHub provider, `kingaamir022-sketch/vidora`). Main process (`electron/main.cjs`): `autoUpdater` with `autoDownload: false` (the user starts the download), a quiet startup check 5 s after load that only notifies when an update exists, IPC handlers `vidora:update-check` / `-download` / `-install` (all guarded by `app.isPackaged` — in dev there is no `app-update.yml`, so checks answer honestly as an error). Preload (`electron/preload.cjs`) exposes only the minimal updater API (`check` / `download` / `install` / progress events / `getVersion`) — no Node access, `contextIsolation`/`sandbox` unchanged. Renderer: `src/lib/updater.ts` (pure state machine: idle → checking → up-to-date / available → downloading → downloaded → restart) + `src/components/UpdatesPanel.tsx` (current version, check status, available version, download progress %, "Restart to install"). Entry points: Help Center → Updates, Menu → Check for updates, "Update available" pill (editor TopBar + Dashboard sidebar) when the startup check finds one. Packaging: `build.publish` (`github`, `kingaamir022-sketch/vidora`, `releaseType: "release"` — a draft release is invisible to the updater) + `repository` field in `package.json`; the build workflow now publishes the installer to GitHub Releases (`--publish always`, `GH_TOKEN: ${{ github.token }}`, job `permissions: contents: write`) and still uploads the EXE as an artifact for Drive. Honest limit: v1.0.13 is installed manually one last time (v1.0.12 has no updater in it); the real end-to-end proof (an old version updating to a newer one) can only happen when v1.0.14 ships.

**Verification (`audit/capcut-fix/v113/verify.mjs`):** 5 sizes (1920, 150% = CSS 1280×672, 1366, 1280, 1024), 0 page errors — the Updates section renders with the version + Check for updates button; a mocked updater bridge reports up-to-date on click (no crash, no hang); a mocked newer version flows through Update Now → progress → Restart to install. Suite green; `npx tsc --noEmit` clean, `npm run build` passes.

## v1.0.12 — User's v1.0.11 EXE screenshots + full-app side-by-side audit (2026-12-03)

Trigger: the user installed the v1.0.11 EXE and sent three screenshots — tab-rail crop ("yah thek hy lakin is mein mujko capcut jasi nhi hin"), full editor on Transitions ("yah abi bi capcut jasa nhi hy"), Templates hover popup ("is mein bi fraq hy") — then expanded the scope to the whole app ("abi bi sab mein kuch na kuch fraq hy sab mein sab set karo"). Plus a new feature from her Neon Intro screenshots: clicking the sticker in the preview must select it in the timeline, and dragging it on the video must move it.

**CapCut truth first — measured, not guessed:** her EXE runs at 150% display scaling (sidebar divider at 426 physical px = 282–284 CSS, matching `clamp(232,22vw,290)` at 1280 CSS). Tab rail: CapCut #04 shows 7 whole tabs + Filters peek "Fi" + chevron, pitch ~77 px (~4.0vw), active = teal with NO underline. Transitions #25: search full width, no filter funnel, placeholder "People are searching pull in" fully visible, no instruction paragraph, 2-col ~130 px tiles, Pro ◆ top-left, download bottom-right, no star, no "+". Templates #05/#06: grid cards = photo + counts row + title below, NO star on grid cards; hover popup ~1.23×, vertically centred, star inside the popup image bottom-right, buttons ~12 px beneath. Home #08: LIGHT content (white bg, black text, sidebar stays dark), "My projects" + "Create new project" dashed card, "CapCut Showroom" carousels. Captions #26: opens on Templates, star + download both bottom-right, footer "Delete current captions" + "Generate captions". Adjustment #28: no search, gray "+ Add adjustment" pill at content top. Effects #23: heading just "Trending", "Body effects" collapsed. AI avatar #30: "Next" fixed bottom-right.

**Vidora baseline (audit/capcut-fix/v112/capture.mjs, 0 page errors):** rail 6 tabs + "Cap" at 150% (pitch ~60 px); active underline present; Transitions placeholder truncated at 150% ("...transitio"); instruction paragraphs on Transitions/Effects/Filters/Stickers; filter funnel on Transitions/Effects; stars on every tile; tiles fixed 130 CSS px (~50% too wide at 150%); Templates grid dropped to 4 columns under the classic scrollbar (layout ~1265 < xl 1280) so cards ballooned to ~223 CSS and the popup unit (~540 CSS) could not centre in her ~672 CSS viewport — the clamp shoved it up ~93 CSS px; editor Templates dropdowns truncated on one row; Captions opened on Auto captions with the star top-right; Adjustment had a search + teal Add button; Media had a "Create" row; Details had ⓘ icons; Stickers heading had a count and a ◆ on free stickers; Effects heading was "Video effects — Trending" with Body effects expanded; AI avatar Next scrolled with the content; Home was a dark marketing page. Preview click/drag did nothing (no hit-testing at all).

**Fixes (BUG-CF-046…075, docs/BUGS.md):** preview hit-testing + canvas drag (`src/lib/previewHitTest.ts`, new; `moveSelectedClipPosition` store action; selection box in `PreviewArea.tsx`); timeline drag verified (already worked); rail 4vw pitch + no underline + rounded-square chevrons; `PanelSearch showFilter` prop; instruction/hint paragraphs removed; stars hidden until hover (except Captions, where the star moved bottom-right next to download); tiles `clamp(72px,6.8vw,130px)`; Templates grid 5-col from 1200 px; popup shrink-to-fit in `hoverPopupGeometry()` (floor 0.9× card); Templates tab dropdowns wrap, paragraph/star/dead Favorites row removed; Captions default Templates (footer already existed — only the "☐" glyph and a hint line removed); Adjustment search removed, Add button a gray pill at content top, one-line empty state; Media "Create" row, Details ⓘ, Stickers count + ◆ removed; Effects heading = category, Body effects collapsible; AI avatar fixed footer via new `PanelShell footer` prop; Home rebuilt light with dashed "Create new project" card + "Vidora Showroom" (own templates), AI tool cards and AI-suite sections gone. Investigated, not bugs: CF-060 (the Templates star is inside the hover popup, where CapCut puts it) and CF-072 (Stickers Favorites row kept — the favourites feature is deliberate). CF-065 footer already existed.

**Verification (`audit/capcut-fix/v112/verify.mjs`): 240/240 PASS, 0 page errors** — 5 sizes (1920, 150% = CSS 1280×672, 1366, 1280, 1024): light Home (white bg, dashed Create card, Showroom, no banner/AI cards); Templates grid 5 columns at every size ≥1200 (cards 291/164 px) with the hover popup centred within 1 px of the card centre and 0 neighbour-title characters covered; rail 7 whole tabs (6 at 1024), no underline, teal active, rounded-square chevrons; Transitions placeholder fits at ≥1280 (at 1024 the panel is ~200 px wide so it truncates — known minor, CapCut would too — and the grid collapses to one wide column by the v1.0.7 container query); Effects heading "Trending", Body effects collapsed; Captions opens on Templates with the star bottom-right and both footer buttons; Adjustment has no search and a gray Add pill; AI avatar Next pinned in the fixed footer while scrolling. Feature checks at 1920 AND 150%: Neon Intro applies ("Midnight Sky · 5.00s", "NEON · 4.20s", "Bolt · Violet · 3.50s"); playhead at 2s; timeline click selects the sticker; clicking the video area selects the video clip (full-frame overlay); clicking the sticker in the preview selects its timeline clip (overlay rect identical before/after); dragging it on the canvas moves it (left 68.68% → 84.55% at 1920, → 88.68% at 150%); timeline clip drags +48 px (2s). Export menu → Download → "Export and share" dialog opens; HelpCenter opens and "What's new" says v1.0.12. Screenshots under `audit/capcut-fix/v112/verify/` (62 files). Suite 469/469. `npx tsc --noEmit` clean, `npm run build` passes. Two probe bugs fixed along the way (not app bugs): the Templates nav/create buttons carry icon glyphs in their accessible names, and the Export button opens a menu — the dialog opens from its Download item. One real follow-up found by the verify: the first `min-[1200px]:` fix for the Templates grid did not work (Tailwind v4 sorts the arbitrary variant before `lg:`, so `lg:grid-cols-4` won) — fixed with plain CSS `.tpl-grid-5` in `src/index.css` (BUG-CF-058).

## v1.0.14 — Full video-driven CapCut parity round, six new videos (2026-12-03)

Trigger: the user sent six NEW CapCut screen-recording videos (Dec 3) and said: watch them, learn what every button does — and not just buttons, check EVERY feature, EVERYTHING — fix it all, nothing left. v11 (101.8s, editor walkthrough), v12 (10.5s, AI avatar + Adjust HSL), v13 (101.1s, Home), v14 (176.8s, first-run Home + More tools), v15 (133.6s, Stickers/Effects/Transitions/Filters), v16 (117.3s, loading screen + Dreamina AI page + Pippit page). 127 frames total, all read; analysis in `docs/reference/capcut/VIDEOS-2026-12-03.md`. Finish round: v17 (138.6s, Templates + Video Studio + Design Studio, 28 frames — 155 frames total) plus the user's own Vidora recording v18 (31.7s, the one-way trim bug). The finish round closed the two gaps the first coordinator left: the trim bug (CF-169) and v17 (CF-170…173).

**CapCut truth first — measured, not guessed (and the Home conflict, settled):** v13 shows CapCut Home DARK (teal "+ Create project" banner, 5 AI tiles, "AI-powered creative suite" carousel) while screenshot #08 shows a LIGHT "My projects + Showroom" page. Per `docs/reference/capcut/README.md` (#08: "Same page scrolled down") and the v07 video note ("Below the carousel a `Projects` section is briefly visible"), Home is ONE scrollable page: dark top + light bottom. v1.0.12's all-light Home was WRONG; v1.0.14 restores the dark top with the light My projects + Showroom BELOW on scroll. v14 is a first-run variant (onboarding splash + "Manage software updates" popup) — a transient state, not the steady-state Home. Unresolved, recorded honestly: v13 and v14 were both recorded Dec 3, so the split is not a version change — possibly an A/B rollout, a first-run flag, or a different machine; if the user later shows which Home her own CapCut opens to, follow that. Other Dec 3 truths: AI tiles are 5 in Dec (v02 Nov 25 had 6 incl. "AI video" — Dec wins); Details renamed "Arrange layers" → "Free layer"; Filters "Life" expands to 11 subs ending in "Finish" (not "Fresh" — the full-res crop settles it); search placeholders are per-tab trending hints (Filters "8k", Stickers "follow", Effects "Retro", Transitions "terrible zoom"); loading states are a real pattern (Templates, Transitions, Filters category switch, Adjust tab switch, app-level page loads); the AI avatar tab has "Video translator" / "Talk or sing" / "React" with translator defaults Detect source language / Translate to Arabic / Lip sync ON; the timeline toolbar has two sparkle icons with "✦23" badges whose functions could NOT be identified (CF-143, record-only, NOT implemented — and NO ">>" chevron is visible, so none was added).

**Fixes (BUG-CF-077…168, docs/BUGS.md):** Home — dark scrollable page, "+ Create project" banner, 5 AI tiles in v13 order with exact subtitles (badge reads the original "Vidora Image"), tiles wired (image → Create image tab, edit → ScriptDialog, others → honest NoteDialog), suite carousel with ">" chevron, "Create with AI" own view id, Templates loading pill, filter pills + grid/list toggle removed, Showroom two 16:9 rows reusing `ShowroomRow` + `FloatingPromptBar`, rotating promo slot, Updates notice as a bottom-right popup (OK-left / Go-to-Settings-right + ×), Home top bar with window controls + update tooltip from `getAppVersion()`, amber `:focus-visible` outline, first-run splash (once), 7-tile More tools page, AIStudios header comment corrected + exports + `initialTab`/`initialPrompt` threading. Panels — teal collapsible `^` group headers, teal active items, Pro diamonds, 250 ms loading on Filters/Transitions/Templates, Filters "Christmas" (Pro) / no "Mono" / "Life" expands to 11 subs, LUTs re-curated to CapCut categories (39 total, `FEATURED_LUT_IDS` 8-id set), exact search placeholders, per-tile sample photos, Filters "Tools" group + "Applied tools" card + ".cube import" section removed ("Applied filter" intensity card kept), GIPHY group with "Search GIPHY", Stickers categories per v15 ("Sale"→"Black Friday", Christmas/Vision Board/Plog/Cyber/Stylish/Food/Pumpkin Spice added), full-bleed tiles, 64-cap + Shapes/Draw/Motion removed, Effects categories in CapCut order ("Magic cutout", no "Sale"), Body effects Trending/Pro/Clone/Glowing lines/Stroke with `BodyEffectThumb` (person content per poster NOT verified — CF-109 caveat), Trending/NEW/Hits slices kept and pinned by tests (CF-110), Transitions "B.Duck" + display names on all 32 types + `canApplyTransitionAt` (2 consecutive clips only) + "None" tile removed, Templates 7 categories + Favorites + 3 real AI templates (46 total) + single-pill dropdowns ("OrientationAll") + curated Featured set + CapCut category mappings. Adjustment/Details — "Custom adjustment" tile, "+ Add adjustment" creates an amber `#C9A227` "Adjust1" timeline clip, LUT Import tile "Supports.cube/.3dl" + `parse3dl` (10/12-bit), inspector rail Video/Audio/Speed/Animation/Adjust with Video sub-tabs Basic/Cutout/Mask/Enhance, Adjust 300 ms loading spinners, "Position & Size" with per-section reset/keyframe icons, Scale + "100%" + "Uniform scale" toggle + `scaleX`/`scaleY`, Position X/Y + Rotate "0.00°" with steppers + ◆, icon-only flip/align row (last 2 disabled), Basic sliders in exact CapCut order (Temp/Hue/Saturation/Lightness/Brightness/Sharpen/Clarity/Particles/Fade/Vignette) with `adjustRow` (gradient tracks, value box + steppers, reset, keyframe diamond), Color match / Color correction (Pro) / LUT sections, teal "Save as preset", HSL with "Basic" checkbox + eyedropper + 8 colour circles + per-colour HSL, Color wheel tab UI, Mask tab under Adjust, Details renames ("Saved", "Import material"/"Keep in original place", "Free layer" + ⓘ, Proxy + ⓘ, "Ratio", Resolution row removed), TopBar "Auto saved: HH:MM:SS", "Check for updates" opens the Updates dialog, preview timecodes space-separated in teal, track headers lock/eye/Cover/"…" wired, clips teal `#0F766E` with filmstrip thumbnails + white name/duration label, dead buttons fixed (link toggle removed, "Download clip" → honest "Export project (whole timeline)", Stabilize + "Remove flicker" greyed with an honest label). The new slider fields are actually applied in the preview (`src/lib/color.ts`: `isAdjustmentIdentity`, `cssFilterForAdjustment`, `applyAdjustmentToPixels`; compositor passes the frame width so vignette has coordinates) — with honest approximations recorded in CF-131/CF-134 (clarity contrast-only, particles ±8%, fade/vignette curves chosen, hslPerColor 60° falloff). AI avatar — "Talk or sing"/"React" pills, dialogue rebuilt to CapCut's layout, translator rebuilt (Detect source language, Translate-to Arabic, Lip sync ON, honest narration fallback). AI studios (v16) — all 16 rail items reach their own views (Drama/Influencer/Motion/Recreator/All tools/Assets/Sessions/Canvases added, gated empty states where CapCut gates on sign-in), CreatePage tab/prompt sync when already on Create, `DarkHeader` (product name + tagline + Pro pill + local pill + bell + avatar; `DarkTopRight` gone), Create promo banner with two original offers + live countdown, Hot templates on Create, shared `HotTemplatesGrid` (3 large cards/row, creator names, "Use template" on hover, "More >" tile), Marketing Studio ticker + rotating tagline (original copy, never Pippit's) + prompt-box idea cards + working pill-nav dropdowns + 300 ms dark loading overlay, Dashboard sidebar scrolls independently (`h-screen overflow-hidden`), promo rotates 3 cards, app-level "Loading... N%" overlay on navigation. Found by the verify itself: CF-167 — sidebar studio items did not reset the studio when clicked while already inside it (Marketing Studio has no rail, so "Create with AI" did nothing there; fixed with `openStudio` + `aiNavNonce` remount); CF-168 — the version bump had missed `APP_VERSION` in `src/lib/updater.ts` (still 1.0.13; the Updates panel would have shown the wrong current version). PARITY.md score recomputed and unchanged: MATCH 59/91, ASSUMED 32/91.

**Finish round (BUG-CF-169…173):** CF-169 — the one-way trim bug from the user's own v18 recording: synthetic clips (backgrounds, stickers, text, shapes, images) are now freely extendable (`isFreeClip` + `clipSourceLength` in `src/lib/timeline.ts` — the true source length comes from `sourceDuration` or the media item's duration, never the current duration); real media caps at `(sourceCap − sourceStart)/speed`, the start edge stops at `sourceStart = 0`, and each edge trims independently (user clarification: one side at a time); the same bake-the-current-duration pattern was fixed in `splitClipAt`, `setClipSpeed`, `baseClip`, `addMediaToTimeline`, `addAiMediaClip`, `buildScriptProject` and `applyTemplateWithSlots`. CF-170/171 — v17: the Video Studio `📖 Skills` button was dead and the page had no Skills section; now `src/lib/skills.ts` (9 original skills, real local use counts) + a Skills section with `Skills | Inspiration` tabs, category chips, `Search skills`, cards and a dark detail overlay with prev/next, a working `Use skill` (fills the prompt and generates locally) and an error state with Retry on a real image-load failure. CF-172 — Design Studio had no Recents section; now a `Recents` section with a `Create new` dashed card plus the user's recent projects. CF-173 — the app-level `Loading... N%` overlay was always dark; it is now light for the light studio pages (Video Studio, Design Studio) and dark otherwise, matching CapCut v17. Noted in the v17 analysis, not bugs: Templates cards show real local USE counts (never invented view counts), the Pro chip filters instantly (no fake loading for local data), and all hero/promo/skill copy is Vidora-original in CapCut's slots.

**Verification (`audit/capcut-fix/v114/verify.mjs`): 497/497 checks PASS at 5 sizes (1920, 150% = CSS 1280×672, 1366, 1280, 1024), 0 page errors, screenshots in `audit/capcut-fix/v114/verify/`.** The 362 original checks plus 135 new ones from the finish round: 21 v17 checks per size (Skills section + detail overlay + Design Recents + light loading overlay) and 6 trim round-trip checks per size (Violet Dusk 5→3→5→7→6→7 by real mouse drags on the clip edges). Two earlier runs showed the same 10 first-check failures in the 1366 studios section (the first "Create with AI" click seemingly doing nothing, recovering on the immediate retry); isolated 1366 runs pass 74/74 and a reordered full run passes 362/362, so it is a load-dependent harness race (first click racing a slow mount under a loaded dev server), not an app defect — the app itself passes at 1366 in every other run. The finish round's first full run also lost the whole 1920 size to a one-off "Execution context was destroyed" abort in the shell section and showed a real bug (the Design Studio "Create new" button's accessible name was "+Create new", fixed with an explicit aria-label); the re-run passed 497/497. **Suite 595/595.** `npx tsc --noEmit` clean, `npm run build` passes. HelpCenter "What's new" now says v1.0.14. This is the first version delivered through in-app Update Now (v1.0.13's updater feed is live).

## v1.0.15 — Home banner is CapCut-sized + dragged video shows full in the preview (2026-12-03)

Trigger: the user sent her own Vidora recording (v19, 16.6 s, 2026-12-03 07:01 PST) — a dragged-in video (03.mp4, 1080×1080, 2:18, a screen recording of CapCut Home) shows only a strip in the preview — and a screenshot of the Home banner (07:04 PST): "yah bi check kro yaar akhir ap kar kya rhy ho thek sy kam kin nhi kar rhy ho". Frames in `docs/reference/capcut/videos-2026-12-03/v19/`; full analysis in `docs/reference/capcut/videos-2026-12-03/ADDITIONAL-VIDEOS.md` (v19 section + banner section).

**CapCut truth first — measured, not guessed:** banner height is 72 px of a 336 px frame = 21.4% of the window height, consistent across v13 frames 001–005 AND v14 frames 001–020 (two independent videos agree); the parent brief said ~15% (~165 px at 1080) — the fix follows the re-measurement (21.4%, ~231 px at 1080), and the discrepancy is recorded in BUG-CF-174 so a live CapCut check can overrule it with one number change. Badge: dark-navy rounded square, 41×41 px of a 180 px banner (22.8%), colour ~(10,28,33) `#0A1C21`, teal "+" (57,203,205) `#39CBCD`, measured from the full-res v13 crop. Text: cap height ~15% of the banner, colour (1,98,109) `#01626D`, weight 800, gap badge→text 26 px of 180 px (14.4%). Gradient: one-way light-cyan → deep-teal, left (105,227,226) `#69E3E2` → right (57,201,202) `#39C9CA` (full-res v13 crop, rows 30/150 averaged; the 7-frame v13+v14 average confirms the left→right fall — the user's single screenshot crop shows a symmetric arch, most likely a transient highlight phase, so the time-averaged video evidence wins). Evidence correction: the user's screenshot crop (1444×166) shows a PLAIN dark "+" with NO badge — but that crop is Vidora's own banner (60 px tall at 150% zoom = the 90 px teal strip in her crop), i.e. she sent a picture of the PROBLEM, not of CapCut; the v13 video crop is the CapCut evidence and it has the badge.

**Fixes (BUG-CF-174…180, docs/BUGS.md):** CF-174 — banner height `21.4vh` in `Dashboard.tsx` (all sizes scale with it). CF-175 — dark badge span + teal "+" on the banner. CF-176 — banner text big/bold/dark-navy with the measured gap. CF-177 — banner gradient one-way `#69E3E2 → #39C9CA` (the first-run splash "New project" button keeps the old symmetric gradient — different element, no CapCut evidence, out of scope). CF-178 — black-opening video auto-seek: new `findFirstContentTime` in `src/lib/media.ts` (pure `frameHasContent`/`contentFraction`, unit-tested) + `addMediaToTimeline` moves the playhead to the first frame that is mostly non-black, guarded so it never moves a playhead the user already moved and never for a genuinely dark video. CF-179 — blurred-cover background: new shared `fitRect()` in `src/lib/compositor.ts` (renderClipFrame uses it too), `renderTimelineFrame` now draws the base clip's frame COVER (blurred + darkened) behind the video, and the base frame is rendered once and reused. CF-180 — ruled out with evidence: the strip was NOT a `clip.crop` (only PropertiesPanel ever sets crop; a red/blue-halves video shows both halves). Root-cause proof: `audit/capcut-fix/v115/investigate-v19.mjs` — the synthetic black-opening video draws the strip at t=0 and the full square at t=3, so the renderer is faithful and 03.mp4's opening frames genuinely are sidebar + black. PARITY.md score unchanged: MATCH 59/91, ASSUMED 32/91 (all fixes inside already-MATCH rows).

**Verification (`audit/capcut-fix/v115/verify.mjs`): 67/67 checks PASS at 5 sizes (1920, 150% = CSS 1280×720, 1366, 1280, 1024), 0 page errors, screenshots in `audit/capcut-fix/v115/verify/`.** Banner checks at all 5 sizes (height in px + % of viewport, badge presence/colour, text size/weight/colour, gradient endpoints at 1920); preview checks at 1920 and 150% (black-opening video auto-seeks to its first content frame and shows the full square with blurred, non-black side bars; halves video still shows both halves). **Suite 606/606.** `npx tsc --noEmit` clean, `npm run build` passes. HelpCenter "What's new" now says v1.0.15.

## v1.0.16 — Timeline segment model for effects and filter tools (GAP-02/03/06, Phase 1 of the master build, 2026-12-03)

Trigger: the user's main timeline complaint — CapCut puts an effect on its OWN track above the clip as a movable/resizable segment, while Vidora applied every effect to the whole clip. Phase 1 of the 9-phase master build; the brief was updated 3x with her refinements (project-goal modularity rules: generic segments in the timeline code, effect resolution in the effects modules; a detailed spec §C/§B/§A/§I/§J with acceptance tests).

**CapCut truth first — measured, not guessed:** the live Web check 2026-11-25 (§2/§5) + 3 guides: drag a tile → a purple/blue segment on the track above the clip at the playhead; click selects it (teal outline); the right rail shows only "Basic"; Backspace deletes the segment (not the clip); movable, resizable from both edges; the effect applies only within the span. Filter Tools: click applies directly → a small pill/marker above the clip at the playhead; selecting it opens Basic with ONLY an Intensity slider (100). Desktop CapCut reportedly HAS a "+" button on effect tiles (user report; desktop wins) — Vidora keeps its "+" working. NOT observed anywhere: the default segment length — 2 s picked (start at playhead, clamped to the clip's end), documented as ASSUMED, one constant (`SEGMENT_DEFAULT_DURATION`, `src/lib/timeline.ts`). CapCut's behaviour when the underlying clip moves/trims/splits was also never observed — Vidora's rule (segment stays at its absolute span; split keeps it on the left half) is verified for Vidora and marked ASSUMED vs CapCut.

**Fixes (BUG-CF-181…184, docs/BUGS.md):** the segment model itself (new `effectSegmentSchema` + track kind `effect` in `src/schema/project.ts`; pure ops in `src/lib/timeline.ts`; store actions in `src/store/projectStore.ts`; segment blocks + drag wiring in `src/components/TimelineShell.tsx`; drag / "+" in `src/components/EffectsPanel.tsx`; Tools click in `src/components/FiltersPanel.tsx`; drop in `src/components/PreviewArea.tsx`; segment Basic panel in `src/components/PropertiesPanel.tsx`; span gating in `src/lib/renderFrame.ts` so preview AND export share it). A plain tile-body click no longer applies anything (§C.2) — it only selects/highlights the tile. The old whole-clip `clip.effects` array is untouched (backward compat, no migration). CF-181 — the magnet snap chased the dragged object's own edges, so every body drag ended ~6 px short (segment +72 px → 2.77 s, clip +48 px → 1.77 s); `snapTime` now takes an `excludeId`. CF-182 — Ctrl/Cmd+click multi-select never worked (pointerdown clobbered the selection before the click handler could add to it); pointerdown now passes the additive flag and additive select toggles. CF-183 — a locked track did not block drags; drag start now refuses locked tracks. CF-184 — ripple delete orphaned effect segments (it filtered only the clip's own track); it now filters every track. Layout measured live in `audit/capcut-fix/v116/LAYOUT-MEASUREMENTS.md` (track header 143 px, row 56 px, ruler 24 px, toolbar 50 px + 21 buttons in order, playhead 2 px + 10×10 handle, clip label 11 px, timecode 12 px, scrollbars overlay/hidden in headless shell, 11 rail tabs). Still not working / pre-existing gaps found by the §B regression checks (NOT Phase 1 scope): no snap line is rendered when the magnet snaps; Shift+click range-select does not exist; a detached linked audio clip does not follow its video clip; ripple delete has no UI toggle; box-select does not exist. PARITY.md score unchanged: MATCH 59/91, ASSUMED 32/91 (all fixes inside already-MATCH rows); GAP-02/03 in `docs/MASTER-PROMPT.md` §9 now read MATCH.

**Verification (`audit/capcut-fix/v116/verify.mjs`): 336/336 checks PASS at 5 sizes (1920, 150% = CSS 1280×720, 1366, 1280, 1024), 0 page errors, 34 screenshots + 4 real exported MP4s in `audit/capcut-fix/v116/verify/`.** Per size: "+" creates a 0.00s–2.00s segment above the clip + Basic panel with Intensity; pixel probes (colour outside the span, grey inside — spread 133.1 vs 0.0); segment drag to 3.00s–5.00s; start-edge resize to 2.00s–5.00s, end-edge to 2.00s–6.00s; clip move/trim/split leave the segment at 2.00s–6.00s; split at 5 s makes 2 clips; Backspace deletes the segment, both clips survive; Tools click creates a 5.00s–7.00s tool segment with Intensity-only Basic; drag-and-drop creates a 2nd segment; segments persist in localStorage with `clip.effects` still empty; Ctrl+Z / Ctrl+Shift+Z undo/redo; magnet gap-close (drag to ~5.2 s snaps to 5.00 s); click + Ctrl+click multi-select + empty-preview deselect; hide track → black preview, show → video back; locked track refuses the drag; preview click selects the clip, canvas drag moves it as one undo step; timecode HH:MM:SS:FF; zoom button / Ctrl+= / Ctrl-=. Export at 1920, 150%, 1366, 1024: a 6 s clip with the segment resized to half (0.00s–3.00s) exports a real MP4 whose frames are grey at 1.5 s and colour at 4.5 s — export parity proven from the file, not from the preview. **Suite 638/638.** `npx tsc --noEmit` clean, `npm run build` passes. HelpCenter "What's new" now says v1.0.16.

## v1.0.17 — Timeline editing behaviour (Phase 2 of the master build, 2026-12-04)

Trigger: Phase 2 of the 9-phase master build — timeline editing behaviour per `audit/capcut-fix/v117/RESEARCH.md` and the behavior cards in `docs/behavior/` (new B-SNAP, B-MAGNET, B-SELECT, B-LINK, B-SEGLINK; rewritten B-RIPPLE, B-SPLIT, B-SHORTCUTS; updated B-TRIM, B-TRACKS, B-GROUP, B-MARKER, X-UNDO, J-DETACH). It closes the Phase 1 gaps the §B regression checks had already named: no snap line, no main-track magnet, no ripple UI, no range/marquee select, linked audio not following its video, segments not following their clip.

**CapCut truth first — measured, not guessed:** Rewivo Timeline docs + the "10 CapCut Hacks" transcript + the official CapCut visual-effects guide + the signed-in Web walkthrough (FULL-WALKTHROUGH-2026-11-23.md). The linkage rule: "Clips you add over the main track ride on the clip under them: move that clip and they move with it" and "A trim that cuts away part of a clip takes the clips linked there with it". The magnet: "the main track never keeps gaps". Shortcuts: `M` markers, `Shift+Delete` ripple delete and `Ctrl+D` duplicate were wrongly removed in v1.0.1 on Web-only evidence — CapCut Desktop has all three. Zoom-to-fit is `Shift+Z` and frame step is the bare arrow keys on desktop (not `Shift+F` / `Ctrl+arrows`). NOT observed anywhere: the snap line's exact look (built as a 1 px teal line, ASSUMED); what CapCut does to an effect strip when its clip is split under it (Vidora splits the segment in two, ASSUMED); whether a linked clip past a trim is shortened or shifted (Vidora CLAMPS to the new span — a segment starting at the clip's start effectively shifts by the trim delta as a consequence of the clamp, but a segment in the middle does not move; shifting the whole segment would move it onto different pictures, so that reading is NOT used). The segment-vs-clip move/trim/split rule itself (linked follow) is ASSUMED as a CapCut claim — verified for Vidora, never observed in CapCut.

**Fixes (BUG-CF-185…201, docs/BUGS.md):** CF-185 — snap line (1 px teal, full lane height, `data-testid="snap-line"`). CF-186 — main-track magnet (store flag, default ON; toolbar toggle; `P`; packs the first video track from 0 on delete/trim/move-release and on toggle-ON with its own undo entry). CF-187 — ripple delete UI (toolbar toggle + button, clip-menu entry, Close Gap, `Shift+Delete`). CF-188 — Shift+click range-select. CF-189 — box marquee (Shift = additive). CF-190 — linked clips follow (move/trim-clamp/delete/select; `~` toggle; Arrange ▸ Link/Unlink + "Link to clip below"; the detached audio now follows its video — the Phase 1 §B DIFF is fixed; link is directional). CF-191 — segments follow their clip while linked (move shifts by the delta, trim clamps, split splits a crossing segment in two, delete removes it); the v1.0.16 absolute-span rule is the UNLINKED case; `docs/behavior/E-FX-SEGMENT.md` and `B-SEGLINK.md` updated (the card's literal "shift by delta" trim reading was wrong — it is a clamp). CF-192 — restored `M`, `Shift+Delete`, `Ctrl+D` + new `Q`/`W`, `P`, `~`, `Escape`, up/down, `Home`/`End`, `Shift+M`, `Ctrl+Shift+B`, `Ctrl+G`, `Ctrl+T`, `Ctrl+L`. CF-193 — `Q`/`W` ripple-trim + `Ctrl+Shift+B` split-all. CF-194 — gap select + Close Gap. CF-195 — solo/volume/rename/height/track menu. CF-196 — trim readout (total delta + resulting duration). CF-197 — zoom-to-fit `Shift+F` → `Shift+Z`, frame step to bare arrows. CF-198 — trim drag trapped by its own snap target (new `snapTrimDelta`; readout shows the total delta). CF-199 — right-click destroyed a multi-selection (pointerdown now returns early for non-left buttons). CF-200 — timecode frame off-by-one (`formatTimecode` now rounds to the nearest frame). CF-201 — context-menu submenus opened below the viewport fold and could not be clicked at all (all 7 now open upward, `bottom-0`). CF-202 — Shift+Z zoom-to-fit was a dead end (the `vidora:zoom-to-fit` event had no listener); a listener in `TimelineShell.tsx` now fits the whole timeline into the lanes' visible width. Flags are STORE-level state (`mainTrackMagnet`, `linkage`, default true) — a deliberate deviation from RESEARCH.md §5's schema fields; the schema adds only optional fields (`Clip.linkedToClipId`, `Clip.linked`, `EffectSegment.linked`, `Marker.id`, `Track.height`), no migration. PARITY.md score: MATCH 66/98, ASSUMED 32/98 (7 new rows, all MATCH).

**Verification (`audit/capcut-fix/v117/verify.mjs`): 681/681 checks PASS at 5 sizes (1920, 150% = CSS 1280×720, 1366, 1280, 1024), 0 page errors, 45 screenshots in `audit/capcut-fix/v117/verify/`.** Per size: magnet (P off/on, pack, two-step undo), snap line + snap landing, trim readout + trim + grow-back + cap, ripple (Shift+Delete, toggle, toolbar button), gap select + Close Gap, Q/W, split-all, selection (range, Escape, Ctrl+click, marquee, Alt-click), ↑/↓, Home/End, Ctrl+Y redo, one-drag-one-undo, P toggles, ~ toggles, markers (M, Shift+M, ruler click, toolbar button, menu delete), Ctrl+D, Ctrl+T, Group/Ungroup via menu and keyboard, B-LINK text overlay (link, move-follow, Unlink) and detached audio (detach, move-follow, trim-clamp, magnet pack, delete-both-ways, Alt-click delete-only-the-audio), B-SEGLINK (move/trim/split/delete follow, ~ off leaves it), B-TRACKS (solo, volume, rename, height, menu), Shift+Z zoom-to-fit. **Suite 712/712.** `npx tsc --noEmit` clean, `npm run build` passes. HelpCenter "What's new" now says v1.0.17.

## v1.0.20 — Stickers + GIFs, text presets, templates (Phase 5 of the master build, 2026-12-05)

Trigger: Phase 5 of the 9-phase master build — stickers + GIFs, text presets, templates per `audit/capcut-fix/v120/RESEARCH.md` and the behavior cards `docs/behavior/P5-STICKERS-NEW.md` / `P5-TEXT-NEW.md` / `P5-TEMPLATES-NEW.md` (plus the corrected `H-STICKER.md` / `N-TEXTPRESETS.md` / `N-TEMPLATES.md`). It closes the content gaps the research named: 20 missing sticker kinds and the fake GIPHY section (12 placeholder loops), 30 missing text-preset kinds, 14 missing template kinds plus 12 templates with no nav row.

**What changed:** (1) Stickers: 20 new bases in `src/data/stickers.json` (29 → 49; 232 → 392 tiles in 8 palettes), all `pro: false`; `giphySticker` field REMOVED everywhere; `STICKER_ROWS` gains Animal Meme (exactly 6 animal bases) and the Food category. (2) GIFs: `gifs[]` is 24 real entries `{id, name, tags, src: '/gifs/<id>.gif'}`; `scripts/build-gifs.mjs` (`npm run build:gifs`) generates 24 real GIFs under `public/gifs/` (240×240, 20 frames × 100 ms = 2 s loop, 487 KB total); `gifuct-js` 2.1.2 (MIT, recorded in `LICENSES/PROVENANCE.md`) decodes them in `src/lib/gifDecoder.ts` (`decodeGifBuffer`/`decodeGif`/`gifFrameAt`/`gifFrameIndexAt`/`gifFrameCanvas`, disposal handling, never throws); the renderer picks decoded frames by clip-local time for GIF sticker clips (`clipSchema` `gifSrc`, store `addGifClip`, 3 s Stickers track) and imported GIF media; export shares the frame-selection function. `StickersPanel.tsx`: `STICKER_NAV` + Animal Meme, GIPHY search name+tags via `searchGifs`, GIF click adds an animated clip (the old `addGifToMedia` JPG flow is DELETED), GIF download saves a real `.gif`, GIF tiles draggable. (3) Text presets: 50 → 78 total — NOT 80: two spec ids (breaking-news, live-badge) already shipped in v1.0.19 and were upgraded in place; Titles 17, Social 9; all 30 spec ids present; new 3D / Seasonal / Textures / Handwritten categories. (4) Templates: 46 → 60, zero with empty rows, 14 new `pro: false` / `featured: false`; `TEMPLATE_ROWS` + Outro/Promo/Gaming/Fitness/Business/Christmas/Celebration; the coordinator added the 8 rows (Intro, Outro, Promo, Gaming, Fitness, Business, Christmas, Celebration) to `TEMPLATE_NAV` in `src/components/TemplatesPanel.tsx` (22-item nav: For you + 21 rows). Free Fire row/content intentionally NOT added (licensed brand). View counts NOT added (never invent counts). The Web check folded in by both workers (`audit/capcut-fix/v120/WEB-CHECK-2026-12-05.md`): Animal Meme row confirmed; +7 template rows confirmed; text animation tabs exactly "In"/"Out"/"Loop" → P5-TX-ANIM ASSUMED → MATCH; Pro is per-tile (names unreadable) so all new items stay `pro: false`; the GIPHY ToS banner confirms local-GIFs; a draft "202612050501" was left alone in the user's CapCut account.

**Found and fixed (BUG-CF-115, CF-211, docs/BUGS.md):** CF-115 — `src/test/v114-panels.test.ts` asserted the pre-Phase-5 14-item Templates nav; updated to the new 22-item nav (For you + 21 rows, ending `..., 'Intro', 'Outro', 'Promo', 'Gaming', 'Fitness', 'Business', 'Christmas', 'Celebration'`). CF-211 — the v1.0.20 version bump missed the five version-pin tests in `src/test/v111-electron.test.ts` and `src/test/v113-updater.test.ts` (still asserting 1.0.19), so the suite fell to 768/773 after the bump; all five pins updated to 1.0.20, suite back to 773/773. The verify itself also fixed several of its own probe defects (not app bugs): GIF tiles have TWO buttons with the same aria-label (tile body + "+") — `readGifTiles` dedupes by name; the timeline clip title is `Name · 3.00s · 1×` — prefix-match `[title^="..."]`, never exact; TextPanel "View all" — the FIRST button is the Favorites header action (always says "View all", heading is `<h3>`), category buttons sit in a `div.flex.items-center.justify-between` holding a `<p>` category label, and `expandAllPresetRows` clicks one per loop iteration (a pre-resolved list skips every other category as indices shift); Rotate input value is `toFixed(2)` — reads "45.00", compare numerically; `useTemplate` builds a NEW project that does NOT carry the old project's media — slot fill must run before any other Use template in the block; "Use empty slots" calls `onUse` itself (the card then reads "Used ✓" — do NOT click "Use template" afterwards); GIF motions have 0.5 s, 1 s and 2 s periods (proven by decoding: `audit/capcut-fix/v120/gif-period-check.mjs` / `gif-period-check2.mjs` — e.g. Bouncing Ball `p=(t*2)%1`, "one bounce per second"; Beating Heart identical at 0.5 vs 0.75 s; Blinking SALE identical at 0.25 vs 0.5 s) — compare frame-exact snapshots at frames 7/15/22 (≈0.25/0.5/0.75 s), either pair differing proves play; the preview canvas backing store is 1920×1080 (CSS 756×424), NOT 960×540 — centre-region diff must use FRACTIONS of the stored snapshot dims (`snapDiffCentre`); render is deterministic (identical static frames read exactly 0.00) — GIF-play threshold is centre mean >0.2 OR frac >0.002 (Sparkle Heart twinkles read 0.35–0.38; its decoded frames differ 1.16 whole-frame); export MP4 threshold centre mean >2 over 3 pairs; text/template "renders" threshold is lit >0.0005 (thin handwritten faces light ~0.1–0.2%; Memory Slideshow lights 0.69%; empty canvas is 0.00%); template lit check seeks to 1 s first (text pop-in starts ~invisible at t=0).

**Still not working / ASSUMED:** GAP-01/GAP-05 stay DIFF (Phase 4 scope, unchanged); the sticker apply model in CapCut was never observed — Vidora's click + drag + "+" all work; all new items' Pro flags stay `pro: false` (Phase 9 re-check at higher res); GIPHY has GIFs only, no Stickers sub-section as CapCut shows; 4 Promo templates are below CapCut's observed 10 s Promo floor (flash-sale 8 s, event-invite 8 s, launch-teaser 8 s, coupon-promo 6 s) — durations intentionally NOT changed; template Pro flags ASSUMED; 2 s default segment length; Tools download arrow, snap-line look, B-SEGLINK split rule (all ASSUMED, unchanged). PARITY.md score unchanged: MATCH 66/98, ASSUMED 32/98 (Phase 5 adds no new parity rows; all work is inside already-MATCH rows). **GAP-04, GAP-12 and GAP-13 move to MATCH** (see PARITY.md Phase 5 section and `docs/MASTER-PROMPT.md` §9 verdicts): every P1 item is now verified in preview AND export.

**Verification:** `audit/capcut-fix/v120/verify.mjs` — **1428/1428 checks PASS at 5 sizes (1920, 150% = CSS 1280×720, 1366, 1280, 1024), 0 page errors**, 31 screenshots + 2 exported MP4s + 1 downloaded GIF in `audit/capcut-fix/v120/verify/` (the 1920 run: 531/531 incl. exports, log `/tmp/v120-1920c.log` — wiped by a runtime restart; the other 4 sizes: 897/897, log `/tmp/v120-rest.log` — also wiped; `verify.json` in the folder holds the rest run: 897 checks, 0 fails; the 1920 screenshots + both MP4s survive in the repo). Per size: every sticker row's tile set matches data at all 5 sizes, every tile img loads, new bases pro:false, Animal Meme = exactly 6 animal bases; click AND drag apply as 3 s clips (width ≈72 px at 24 px/s); inspector Scale/Position/Rotate apply; drag-to-move in preview changes Position X; GIPHY lists 24, search by name ("confetti"→1) and tag ("love"→4, "weather"→2); every GIF plays in preview (frame-exact snapshots); GIF download = real GIF89a; every spec preset (30) applies as 3 s clip + renders; preset apply keeps content (localStorage proof: content stayed "EXTRUDED", fill became Chrome Bevel's #E5E7EB); every new template builds via "Use template"; slot fill works (fitness-challenge + imported v120-a.webm); unfilled slot → "▶ Pitch clip" placeholder; Outro 6 + Promo 7 listed under their rows. Exports at 1920: animation for Rolling Ball (export-gif-rolling-ball.mp4, 54,252 B; exported frames best centre mean 2.01 over 0.25/0.5/0.75 s; export-vs-preview 0.88) + Falling Snow (export-gif-falling-snow.mp4, 122,589 B; 3.61; 2.31). Extra probe `audit/capcut-fix/v120/export-extra.mjs` — **12/12 PASS**: a Cat sticker + Extruded Block text clip and a Logo Reveal Spin template build both render in real exported MP4s (export-sticker-text-1920.mp4, export-template-1920.mp4) with export-vs-preview parity. **Suite 773/773** (58 files; new `src/test/v120-stickers.test.ts` 9, `v120-text.test.ts` 5, `v120-templates.test.ts` 8, `v120-gifs.test.ts` 17 — 22/22 + 17/17 for the workers' suites; `src/test/v114-panels.test.ts` CF-115 fixed). `npx tsc --noEmit` clean, `npm run build` passes (228 modules, 10.51 s). **Regression re-runs: worker-B probe `audit/capcut-fix/v120/gif-probe-worker-b.mjs` 17/17 PASS; v117 verify 681/681 PASS (no Phase 2 regression); v119 verify 923/923 PASS; v118 verify 1467/1534 — the 67 failures are exactly the frozen pre-move snapshot diffs: 24 Phase 4 (glslVideo 13 + glslBody 4 + transitions 7) + 43 Phase 5 (stickers snapshot 8 + templates snapshot 10 + per-size 25: 'For you' 46→60, stickers sub-nav + Animal Meme, GIPHY 12→24 ×2, templates sub-nav + 8 rows), 0 other failures; v116 verify 276/336 — the same 12 checks × 5 sizes fail, and all 12 are Phase 2 staleness, not a Phase 5 regression** (magnet default ON packs the c6 drag to 0; B-SEGLINK split chain; the v1.0.16 Hide/Show/Lock track buttons replaced by Phase 2 headers). The v116 run needed its wiped /tmp fixtures regenerated (`/tmp/v116-square.webm` 10 s 1080×1080, `/tmp/v116-short.webm` 6 s 1080×1080, testsrc2 VP9); a runtime restart mid-regressions wiped /tmp again — the gif-probe + v117 results survive in the exec log and v117's `verify.json` (681 checks, 0 fails), and the v118/v119/v116/export-extra logs were written into `audit/capcut-fix/v120/` (`regress-v118.log`, `regress-v119.log`, `regress-v116.log`, `export-extra.log`). The scratch probes `audit/capcut-fix/v120/probe.mjs`, `canvas-probe.mjs`, `gif-period-check.mjs`, `gif-period-check2.mjs` are kept as audit evidence (the gif-period files document the 1 s-period proof, also in `verify.mjs`'s header/comments). HelpCenter "What's new" now says v1.0.20.

## v1.0.19 — Effects + transitions expansion (Phase 4 of the master build, 2026-12-05)

Trigger: Phase 4 of the 9-phase master build — effects + transitions expansion per `audit/capcut-fix/v119/RESEARCH.md` and the behavior cards `docs/behavior/P4-FX-NEW.md` / `P4-TRANS-NEW.md` (plus the corrected `E-FX.md` / `E-TRANS.md`). It closes the content gaps the research named: 76 missing effect kinds and 63 missing transition kinds vs CapCut's catalogs, 10 GLSL effects with no nav row (Phase 3's Phase 5 gap), and the Pro set being ASSUMED for all new items.

**What changed:** (1) 76 new GLSL entries in `src/data/glsl-effects.json` (62 → 138; 152 effects total with the 14 classic): frame 2, orbit 1, glass 2, light-fall/flash 4, smoke/pulse/web 3, particle overlays 7, 3D 3, distortion 7, colour 8, stylize 9, retro 6, motion 7, light 5, body 12 — all data-only shader bodies (uniforms `u_tex`/`u_res`/`u_time`/`u_intensity`/`u_p1`/`u_p2`), no new CSS engines. Category deltas: Colour +9, Light +18, Distort +15, Stylize +14, Retro +6, Motion +14. (2) The 10 row-less GLSL effects got nav rows in the data (Phase 3 gap closed; the 12 Body-only approximations still have no video row by design). (3) 63 new transitions in `src/data/transitions.json` (32 → 95): P1 49 (CapCut's named Overlay list all 10 + Light list all 10, plus Basic/Camera/Split/Distortion/Glitch/Blur/Social/MG) + P2 14 reuse-only (Mask shapes, Trending named tiles — looks ASSUMED, never seen in motion). 29 new `drawTransition` cases in `src/lib/transitions.ts` (`TRANSITION_PATTERNS` 31 → 60, deterministic via `hash01`, no `Math.random`) + `transitionTypeSchema` enum 32 → 95 ids in `src/schema/project.ts`. B.Duck: intentionally NO content added (licensed character brand). Directional slide/push/wipe variants do NOT count as new transitions (the Direction control already covers them). (4) Pro from the live CapCut Web check (`audit/capcut-fix/v119/WEB-CHECK-2026-12-05.md`, per-tile Y/N lists): 9 new items match a named CapCut Pro tile by look/kind and ship `pro: true` — effects Whip Pan (Whiplash), Zoom Punch (Throb), Spotlight (Super-large Spot), Light Sweep (Horizontal Flash), Figure Sketch (Paper Stroke), Echo Clone (Infinite Echoes), Outline Pop (Electro Border 2); transitions Firework Spiral (Confetti Rush) and Pixel Burst (Radial Confetti). The other 130 new items stay `pro: false` (no confident kind-match — ASSUMED for Phase 9). Vidora's items keep their own original names; only the Pro flag comes from the evidence. (5) The two observed transition motions are built as distinct patterns: Confetti Rush (Overlay, Pro) = angular triangular golden/crystal shards bursting outward like a shattered mirror + golden flares, both clips fragmented and overlapping — implemented as a grid-triangle shatter (8×5 cells, each split in 2, centre shards flip first, hash-scattered order, burst offset that settles to 0 at the end); Radial Confetti (Light, Pro) = small square pixel blocks (pink/magenta/gold/white/purple) scattering outward, centre clear — implemented as a grid dissolve (edges dissolve first, centre last; freshly dissolved cells flash as a solid confetti square at the frontier). The tile "Emoji Burst" was renamed "Pixel Burst" — the pattern draws squares, not emoji glyphs (original name, not CapCut's "Radial Confetti"). (6) Body effects: the Web check's motion test was NOT observable (Clone Snap, Totem, Glowing Doubles placed markers but the preview never changed — no clones, no glowing outline, no tracking visible), which CONFIRMS the honest-approximation decision: the 12 body effects stay whole-frame edge/region shaders labelled as approximations in their cards AND descriptions; true person tracking needs segmentation and is deferred to Phase 7, NEVER faked. The Web check also left a draft project "202612041832" in the user's CapCut account — left alone, nothing deleted.

**Found and fixed (BUG-CF-210):** CF-210 — the Classic row special-cased GLSL to `[]` in `src/components/EffectsPanel.tsx`, so the new Thorn Border entry (rows.video ['Classic', 'Edits']) never appeared on Classic. Before Phase 4 no GLSL entry carried the Classic row, so the special case was equivalent to the data; the new entry exposed it. Fix: Classic now returns the classic effects AND `GLSL_EFFECT_CATALOG` filtered by `rows.video.includes('Classic')`, like every other row. The verify itself also fixed 3 of its own probe defects (not app bugs): the full-frame MEAN could not prove mean-preserving effects (Watercolor 0.8, Zoom Punch 1.3 — replaced by per-pixel snapshot diffs at exact frames: Watercolor 15.1 inside / 0.00 outside, Teal Orange 22.1 / 0.00); the mid-cut mean gate called fast reveals "pure `to`" (Firework, Triangle — replaced by a fraction gate against a motion baseline, with exact-frame seeks; the old mean failures were partly unverified reference seeks); the export E1 second Apply was disabled because applying selects the new segment (re-select the clip first — correct panel behaviour, noted as an observation); E2/E3's `clickClip('v119-short.webm (2)')` never matches because the "(2)" suffix is only added by SPLIT, never by import (replaced by an nth-clip selector).

**Still not working / ASSUMED:** GAP-01/GAP-05 stay DIFF (P1 partially verified — 7 effects sampled in preview + 2 in export; all 29 new patterns applied + 11 families probed in preview + 2 transitions in export; the 6 Trending named tiles are reuse-only with looks ASSUMED); body-effect approximations + true person tracking (Phase 7); the remaining 130 new items' Pro flags (no confident kind-match — Phase 9 re-check at higher res); 2 s default segment length; template categories, Tools download arrow, template Pro flags, snap-line look, B-SEGLINK split rule (all ASSUMED, unchanged). PARITY.md score unchanged: MATCH 66/98, ASSUMED 32/98 (Phase 4 adds no new parity rows; all work is inside already-MATCH rows).

**Verification:** `audit/capcut-fix/v119/verify.mjs` — **911/912 checks PASS at 5 sizes (1920, 150% = CSS 1280×720, 1366, 1280, 1024), 0 page errors**, 15 screenshots + 3 exported MP4s in `audit/capcut-fix/v119/verify/`. The 1 failure was a script defect (the "(2)" clip-name selector, fixed and re-proven by an export-only run: **24/24 PASS**). Per size: every effects row (13 video + 5 body) + transitions row (7) tiles match data + Pro + download + enabled; interactions (one new effect per GLSL category + one Body approximation via "+", Basic panel Intensity + p1, per-pixel span gating; all 29 new transition patterns apply between two clips, duration input appears; 11 family mid-transition probes show both clips vs a motion baseline; single-clip inline note, no toast). Exports at 1920: effect span gating in a real MP4 (Teal Orange 1s diff 19.2, clean middle 3s 1.4, Zoom Punch 5s 43.5; 3,531,673 B) + transition blends (Firework Spiral mid-vs-before 15.3 / mid-vs-after 13.4; RGB Split 10.9 / 8.7; before-cut vs source 1.4; 7,142,841 B / 7,172,640 B). **Suite 734/734** (54 files; new `src/test/v119-effects.test.ts` + `src/test/v119-transitions.test.ts`, 8 tests each; `src/test/v118-data.test.ts` CF-206 updated for the Web-check Pro set; `src/test/phase5.test.ts` / `phase6.test.ts` / `v114-panels.test.ts` count pins updated). `npx tsc --noEmit` clean, `npm run build` passes. **Regression re-runs: v117 verify 681/681 PASS (no Phase 2 regression); v118 verify 1501/1525 — the 24 failures are ALL the pre-move snapshot diffs (exactly the Phase 4 delta: 76 new GLSL + 63 new transitions + 10 row-less GLSL gaining rows), 0 "tiles match the data" failures after fixing the script's 2 stale expectations (first-match 'Trending' nav click, classic-only Classic row); v116 verify 276/336 — the same 12 checks × 5 sizes fail, and all 12 are Phase 2 staleness, not a Phase 4 regression** (magnet default ON packs the c6 drag to 0; B-SEGLINK split chain; the v1.0.16 Hide/Show/Lock track buttons replaced by Phase 2 headers). The v116 run needed its wiped /tmp fixtures regenerated (`/tmp/v116-square.webm` 10 s 1080×1080, `/tmp/v116-short.webm` 6 s 1080×1080, testsrc2 VP9). HelpCenter "What's new" now says v1.0.19.

## v1.0.18 — Content data system + CapCut-style categories, Pro badge, download icon (Phase 3 of the master build, 2026-12-04)

Trigger: Phase 3 of the 9-phase master build — content data system and CapCut-style categories, Pro badge, download icon, per `audit/capcut-fix/v118/RESEARCH.md` and the behavior cards in `docs/behavior/` (P3-DATA, P3-CATS, P3-PRO). It closes the structural gaps the research named: all 11 catalogs hard-coded in TypeScript; category assignment by regex, first-12/last-12 slices and nav-filter switches that did not match CapCut's rows; Pro flags hard-coded and inconsistent across panels; the Filters Mono row missing.

**CapCut truth first — measured, not guessed:** the owner's v15 frames f001–f027 (Effects/Stickers/Transitions/Filters panels) + WEB-CHECK-2026-11-25 §2/§3/§4 + capcut.com resource pages + the 2026 stickers guide. What the evidence actually supports: nav lists were mostly already CapCut's — the bug was ASSIGNMENT (a regex `keywordFilter`, first-12/last-12 slices, `transitionNavFilter`/`stickerNavFilter` switches), so assignment moves into data as `rows` per entry. Filters nav lacks the Mono row (CapCut has it; 4 mono looks exist: vidora-mono, graphite, silver-mono, charcoal). Pro is inconsistent today (per-item only in Filters LUTs; Transitions had an explicit NO-Pro rule to reverse; Tools have neither) — the initial `pro` values are evidence-backed only (Christmas LUTs, 4K tool, Body "Pro" row entries, Vision Board/Pumpkin Spice sticker entries, 8 featured templates). Effects video rows + Transitions rows stay `pro: false` (the v15 frames show diamonds but at 640w they cannot be attributed to named tiles — the exact set is ASSUMED for Phase 9). Templates' exact CapCut category list is unverified → ASSUMED. Tools get no download arrow (ASSUMED); templates none observed (ASSUMED). Research corrections that mattered (the cards were wrong, the probes were right): `TEXT_STYLE_PRESETS` is 50, not 14; `TEMPLATE_CATEGORIES` is 14 with NO 'Favorites' category and 'For you' = show-all; `FEATURED_LUT_IDS` is a curated order, not the first 8; the GLSL effects with NO video row are 10, not 3 (the 3D keyword regex matches Stylize 'tilt-shift', so the Distort fallback never fires — 3D row = ['tilt-shift'] only); LUT transforms need affine (35), lum (1) and lum-affine (4) kinds, no 'contrast' kind.

**Fixes (BUG-CF-203…209, docs/BUGS.md):** CF-203 — one loader `src/lib/catalog.ts` (validates required fields/types/duplicate ids/unknown row/unknown engine/pattern; THROWS naming catalog + entry id + problem, dev AND prod). CF-204 — rows moved into data; a data-driven test proves adding an item to a data file makes it appear with no code change. CF-205 — shipped counts now asserted (14/7/62/32/232/29/46/39) so entries can no longer be silently lost. CF-206 — Pro is a data flag with evidence-backed initial values; the Transitions NO-Pro rule is reversed. CF-207 — row emptiness pinned (10 row-less GLSL effects + 12 row-less Outro/Promo templates are a Phase 5 content gap, faithfully preserved; the loader allows empty rows but throws on UNKNOWN rows). CF-208 — LUT transforms are declarative data (affine/lum/lum-affine) reproducing the original code-only functions to max diff 2.22e-16. CF-209 — sticker SVG double-wrap (the shipped `svgTemplate` is the FULL `<svg>…</svg>` string but the expansion wrapped it again; every expanded sticker SVG now has exactly one `<svg>`). The 11 catalogs live in `src/data/*.json`; the 10 lib modules are thin loaders (public API preserved verbatim, ids never change); the 6 panels render rows + Pro from data; the one-time migration script `scripts/migrate-catalogs-to-json.mts` is kept as documentation of the derivation, with the pre-move snapshot in `audit/capcut-fix/v118/pre-move-snapshot.json`. Stale comments fixed (GAP-22): stickers "28" → 29 base designs, templates "25" → 46, F-FILTERS "30 looks" → 39. PARITY.md score unchanged: MATCH 66/98, ASSUMED 32/98 (no new rows; all work inside already-MATCH rows).

**Verification (`audit/capcut-fix/v118/verify.mjs`): 1524/1524 checks PASS at 5 sizes (1920, 150% = CSS 1280×720, 1366, 1280, 1024), 0 page errors, 42 screenshots in `audit/capcut-fix/v118/verify/`.** Per size: snapshot cross-check (JSON-derived row sets vs the pre-move snapshot), Home chips (rows-based), every panel nav row's tile names + Pro flags + download arrows, Filters Featured order = `featuredOrder`, Tools section (7 tools, Pro only on 4K, no download arrows), GIPHY GIFs = 12, and interactions (LUT click applies Golden Hour + intensity slider; 4K tool click creates a segment; sticker "+" adds "Smile · Violet" to the timeline; transition "+" applies Fade between two clips; effect "+" creates a Blur segment; "Use template" builds a project from Bold Opening). **Suite 718/718** (8 new in `src/test/v118-data.test.ts`; `src/test/v114-panels.test.ts` updated for the deleted filter code). `npx tsc --noEmit` clean, `npm run build` passes. **Regression re-runs: v117 verify 681/681 PASS (no Phase 2 regression); v116 verify 276/336 — the same 12 checks × 5 sizes fail, and all 12 are Phase 2 staleness, NOT a Phase 3 regression.** The v116 script encodes v1.0.16 behaviour: (a) the main-track magnet default ON packs clips on move-release, so the c6 drag lands at 0 and the magnet drag at 5.00s; (b) B-SEGLINK splits a crossing segment in two, so the split check, Backspace (deletes only one piece), the tool-click count/label/Basic checks (they read the leftover first segment) and the Ctrl+Z check (the drag created nothing to undo) all fail on a stale premise; (c) the v1.0.16 Hide/Lock/Show track buttons no longer exist — Phase 2 replaced them with solo/volume/rename/height/menu headers. Probes `audit/capcut-fix/v118/seg-probe.mjs` / `seg-probe2.mjs` / `seg-probe3.mjs` confirmed each behaviour live (magnet packs the c6 drag to 0; split creates two pieces; the Enhance tool click DOES create its 5.00–7.00s segment on Effects 2; drag-and-drop create works in a clean state; Ctrl+Z undoes the tool creation 2→1; the segment follows its clip by the exact drag delta). Phase 3 touched no store, timeline, or drag code — only lib catalogs + panels. The v116 script needs updating for Phase 2 (magnet off where free movement is assumed; split expectations per B-SEGLINK; track headers per B-TRACKS) — Phase 2 follow-up, not Phase 3 scope. HelpCenter "What's new" now says v1.0.18.
