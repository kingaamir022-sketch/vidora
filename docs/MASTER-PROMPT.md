# Vidora — MASTER PROMPT (Complete Technical Specification)

**Document version:** 1.0 (written 2026-12-03, against Vidora v1.0.15)
**Repository:** https://github.com/kingaamir022-sketch/vidora (public)
**Live site:** https://kingaamir022-sketch.github.io/vidora/
**Current version:** 1.0.15 (`package.json`, `src/lib/updater.ts` `APP_VERSION`)
**Author of this document:** the Vidora build agent, from the real code and the real CapCut reference evidence. Nothing in this document is invented: every size, color, name, and behavior below traces to a file listed in the Appendix (§11). Where something is not verified, the document says so.

---

## For the external checker — read this first

You have been given this document so you can check the Vidora video editor against CapCut and report what is wrong, what is missing, and what should be added. You do not need any prior context. Everything you need is in this document.

**What Vidora is.** Vidora is a professional video editor that is meant to work and look exactly like CapCut (the desktop app), except for its name and logo. It runs two ways: as a website (the live site above) and as a Windows desktop app (an installer, `Vidora-Setup-1.0.15.exe`, built with Electron). The user edits videos in it on her Windows PC.

**What you are checking.** Open CapCut on a desktop computer, open Vidora (the live site, or the installed app), and compare them screen by screen, button by button. For every feature, answer three questions: (1) Does Vidora have it? (2) Does it look the same? (3) Does it DO the same thing when you click/drag it? A button that looks right but does nothing is a failure.

**How this document is organized.**

- §0–§1: what the project is, and the one rule that governs everything.
- §2: exact layout numbers (pixels, colors, fonts).
- §3: every screen, one by one.
- §4: every tab in the left rail, item by item — what each thing is and what it does.
- §5: the timeline (tracks, trim, split, drag, markers).
- §6: the preview and how video frames are drawn.
- §7: the project file format, save/recovery, import/export.
- §8: the desktop app and the in-app updater, plus the version history.
- **§9: KNOWN GAPS TO CHECK — the most important section.** It lists, item by item, every place where Vidora is already known (or suspected) to differ from CapCut, with the CapCut behavior, the current Vidora behavior, and the exact file where a fix belongs. Work through it top to bottom and mark each item MATCH or DIFF.
- §10: how to report your findings so they can be built (the exact format to use).
- §11: appendices — the evidence index (which CapCut screenshot/video proves what) and the file index.

**How to record a verdict.** Use these four words, exactly:

- **MATCH** — Vidora looks and behaves like CapCut here.
- **DIFF** — Vidora differs (say how: looks different, missing, or does something different).
- **ASSUMED** — CapCut's behavior could not be observed (no screenshot or video shows it), so Vidora made a reasonable choice. Say what evidence is missing.
- **INTENTIONAL-DIFF** — deliberately different for a stated reason (only the app name/logo, and original artwork where CapCut's art cannot be copied — see §1.3). Nothing else may be called intentional.

**A note on honesty.** Several Vidora features are honest approximations, not the real thing. They are labelled as such in the app itself (for example the AI enhancement tools say there is no detail recovery and no machine-learning model behind them). Do not mistake a label for a defect — but do check whether the label is visible and truthful, and whether the feature does what it claims.

**A note on names.** All effect, template, sticker, music, clip, and voice names inside Vidora are Vidora-original. CapCut's names are never copied. So when you compare "content", compare the *kind* of thing (a warm color filter, a slide transition, a smiley sticker) and how it works — not the name. If Vidora is missing a whole *kind* of content CapCut has, that is a DIFF.

---

## 0. Project identity

| Item | Value | Source |
|---|---|---|
| Name | Vidora | `package.json` (`name: "vidora"`) |
| Tagline | "Create. Cut. Shine." | `package.json` description; user master spec 2026-11-22 |
| Kind | Professional video editor (desktop-first layout) | User master spec 2026-11-22 |
| Repository | `kingaamir022-sketch/vidora` (public, GitHub) | `package.json` `repository` |
| Live site | https://kingaamir022-sketch.github.io/vidora/ | GitHub Pages |
| Desktop app | Windows installer `Vidora-Setup-<version>.exe` (NSIS) | `package.json` `build` |
| Current version | **1.0.15** | `package.json`, `src/lib/updater.ts` |
| Stack | React 19.1 + TypeScript 5.8 + Vite 6.3 + Zustand 5 + Tailwind CSS 4.1; `mediabunny` (media export), `zod` (schema), `gifenc` (GIF) | `package.json` |
| Desktop stack | Electron 33.4.11 + electron-builder 25.1.8 + electron-updater 6.8.11 | `package.json` |
| Tests (v1.0.15) | 606 unit tests, 49 files, all passing; Playwright verify 67/67, 0 page errors | `npm test`, `audit/capcut-fix/v115/verify.mjs` |
| Parity score | **MATCH 59 / 91, ASSUMED 32 / 91**, INTENTIONAL-DIFF 0 | `docs/PARITY.md` |
| Open bugs | **0** (`docs/BUGS.md` "Open" section is empty; 178 CapCut-fix items BUG-CF-001…180 — CF-082 and CF-104 were never used — are all FIXED, VERIFIED, or recorded as NOT A BUG / probe artifact) | `docs/BUGS.md` |

**What the user asked for, in her own words (2026-12-03, translated from Roman Urdu):** "Everything looks like CapCut, but inside Effects, Stickers, Transitions and so on, the *content* is not the same and the *work* (functionality) is not the same. One problem is that the work on the timeline is different from CapCut. There is another one too. First make me the master prompt for the whole project — everything, and where everything should be — so I can get it checked for what is missing and what should go where, and get it all set. That will help you too."

This document is that master prompt. The two problems she named are covered in §9 as GAP-01…GAP-06 (content and apply-behavior of Effects/Stickers/Transitions/Filters) and GAP-07…GAP-10 (timeline behavior). The "another one" she mentioned but did not name is not known — the checker should ask her, or find it (see GAP-21).

---

## 1. The rules that govern this project

### 1.1 The corrected CapCut rule (user, 2026-11-25 — this supersedes all earlier rules)

**ONLY the app name and logo stay original (Vidora). EVERYTHING ELSE must be exactly CapCut's** — sizes, panels, features, buttons, design, colors, settings, workflow. This was the user's explicit correction on 2026-11-25 ("only the name and logo are not CapCut's; everything else must be CapCut's"). An earlier rule had listed things that must differ; that list is void.

### 1.2 Functional parity (user, 2026-11-25)

**Every button and control must really do its job — checked against CapCut's videos. Looking right is not enough. A dead button is a failure.** When you check a button, click it (or drag it) and confirm the work happens: the effect applies, the panel opens, the clip moves, the export downloads.

### 1.3 Originality and legal rules (user master spec, 2026-11-22)

- All branding, logo, icons, UI artwork, fonts, effects, templates, stickers, music, clips, and voices are **original or openly licensed** (SIL OFL, Apache, CC0, MIT).
- **No third-party trademarks, logos, characters, artist names, song melodies, lyrics, or proprietary assets.** No copied source code.
- CapCut's *content names* are never used in Vidora (original names only).
- `/LICENSES` plus a provenance report are kept in the repository.
- Where CapCut's artwork cannot be copied, Vidora uses an equivalent original in the same slot, and the difference is recorded in `docs/INTENTIONAL_DIFFS.md` (currently 0 rows — the file exists for this purpose).

### 1.4 Evidence order (which CapCut wins when sources disagree)

1. **The user's CapCut desktop screenshots and screen-recording videos** (30 screenshots + 17 videos — see §11.1). Desktop wins every conflict.
2. **CapCut Web** (`capcut.com`, checked signed-in, 2026-11-22/23/25) — used only where desktop evidence is missing.
3. Industry-standard editor behavior — only when neither of the above shows it; such items stay marked **ASSUMED** in `docs/PARITY.md` until real CapCut evidence arrives.

### 1.5 Standing working rules the checker should know

- **Desktop-app rule (user, 2026-11-26):** Vidora must feel like a *desktop* app (CapCut desktop: app shell, fixed panels), not a website.
- **Auto-fit rule (user, 2026-11-26):** the app must display correctly automatically on every screen at any zoom/size. No manual zoom fix. (Implemented v1.0.7; re-check at 150% zoom — the user's zoom — see GAP-20.)
- **Full side-by-side rule (user, 2026-11-26):** every feature is checked with CapCut and Vidora side by side; any difference is fixed on the spot.
- **No repeated downloads (user, 2026-11-17):** updates arrive through the in-app updater (§8.2), not by re-downloading an installer.
- **Beginner user:** the user is not technical. The checker reports in plain language; the builder makes all technical decisions.

---

## 2. Layout geometry (exact numbers)

All numbers below are measured from CapCut's desktop screenshots/videos and verified in Vidora's code and in Playwright checks at 1920×1080 (100%) and at 150% zoom (CSS 1280×720). If you measure something different, say so with your viewport size.

### 2.1 Editor shell

| Element | Size / rule | Source |
|---|---|---|
| Top bar | **48 px** tall | `src/components/TopBar.tsx`; CapCut screenshot #04 |
| Left column (tab rail + panel) | **610 px** wide at 1920, capped by `min(610px, 32vw)` on narrower screens | `docs/PARITY.md` P0-SHELL; verified v1.0.2 |
| Right panel (Details / Properties) | **520 px** wide at 1920, capped by `min(520px, 28vw)` | `docs/PARITY.md` P0-SHELL; verified v1.0.2 |
| Timeline | **288 px** tall, `clamp(200px, 26.7vh, 288px)` — shrinks on short screens instead of eating the preview | `src/components/TimelineShell.tsx`; BUG-CF-040 (v1.0.7) |
| Preview (center) | Remaining space; canvas backing store = project resolution (default 1920×1080); displayed contain-fit via `fitSize` + ResizeObserver | `src/components/PreviewArea.tsx` |
| Tab rail | 11 tabs, pitch `clamp(48px, 4vw, 80px)` per tab (was 5vw before v1.0.12, BUG-CF-050); 7 whole tabs + a peek of the next at 1920 and at 150%; CSS scroll-snap, JS-measured end spacer, chevron steps aligned to tab boundaries | `src/lib/tabRail.ts` (`CHEVRON_W = 24`, `clampTabWidth`, `dividingTabWidth`, `nextRailTarget`); `src/components/LeftTabs.tsx` |
| Tab rail chevrons | Rounded squares, 24 px wide, radius 6 px, background `rgb(36,36,36)` | BUG-CF-051 (v1.0.12) |
| Active tab | Teal text, **no underline** (the underline was removed in v1.0.12, BUG-CF-049 — CapCut #04 has no underline) | `src/components/LeftTabs.tsx` |
| Panel sub-nav | `clamp(120px, 10vw, 185px)` wide | `src/components/PanelShell.tsx` |
| Panel content column | CSS container; 2-column card grids collapse to 1 wide column below 240 px content-box | `src/index.css`; BUG-CF-039 |
| Panel tiles | Scale with viewport: `clamp(72px, 6.8vw, 130px)` — 130 px at 1920, ~87 px at CSS 1280 | BUG-CF-057 (v1.0.12); desktop tiles are the larger 2-column photo style (v1.0.4 — desktop wins over CapCut Web's ~70 px squares) |
| Dialogs | Capped at 85 vh / 100 vw | BUG-CF-041 (v1.0.7) |
| Dashboard sidebar | `clamp(232px, 22vw, 290px)` | BUG-CF-042 (v1.0.7) |

### 2.2 Colors and type

| Token | Value | Where |
|---|---|---|
| Accent teal | `#00D9D9` | Buttons, active tab, selection, links |
| Surfaces | `#0A0A0A` – `#242424` (dark theme); panel `#141414`; borders `#3D3D3D`; muted text `#8A8A8A` / `#A8A8A8`; primary text `#F2F2F2` | `src/components/TopBar.tsx`, `PreviewArea.tsx`, `src/index.css` |
| Pro button | Filled gray `#4F4F4F`, white "Pro" text, lavender ◆ diamond (NOT a purple-outline star — that was fixed in v1.0.5, BUG-CF-036, from CapCut #04) | `src/components/TopBar.tsx` |
| Home banner gradient (v1.0.15) | One-way light-cyan → deep-teal: `#69E3E2` → `#39C9CA` | `src/components/Dashboard.tsx`; BUG-CF-174…177 |
| Home banner "+" badge (v1.0.15) | Dark-navy rounded square `#0A1C21`, 22.8% of banner height; teal "+" `#39CBCD` inside | `src/components/Dashboard.tsx` |
| Home banner text (v1.0.15) | Dark navy `#01626D`, weight 800, large/bold | `src/components/Dashboard.tsx` |
| Font | Inter (kept through the v1.0.1 correction round) | `src/index.css`, `src/lib/fonts.ts` |
| Light theme | Finished zinc ramp under `data-theme="light"` | `src/index.css`; PARITY M-PERF (ASSUMED) |

### 2.3 The 11 left-rail tabs (in order — this order is CapCut's)

`Media, Audio, Text, Stickers, Effects, Transitions, Captions, Filters, Adjustment, Templates, AI avatar`

Source: `src/store/projectStore.ts` `LEFT_TABS` (lines 75–86). The 11th tab is **AI avatar** (v1.0.1). Note: an older note in `~/MEMORY.md` calls the 11th tab "AI Tools" — that is stale; the code says AI avatar. CapCut's desktop rail (30 screenshots) has the same 11 tabs in the same order; CapCut's 11th tab is also AI avatar.

---

## 3. Screens, screen by screen

### 3.1 Home (Dashboard) — `src/components/Dashboard.tsx`

CapCut reference: video v13 (steady-state Home, 101.1 s, 20 frames) is the chosen Home; v14 is the first-run variant (onboarding splash + "Manage software updates" popup); screenshot #08 is the light "My projects + Showroom" view. The decision is recorded in `docs/reference/capcut/VIDEOS-2026-12-03.md` ("THE HOME DECISION").

**Structure (one scrollable page, `docs/PARITY.md` A-DASH, MATCH):**

- **Dark top section:**
  - **"+ Create project" banner — rebuilt in v1.0.15 to CapCut's measured size.** Height **~21.4% of the window height** (231 px at 1920×1080; 154 px at 150% zoom). One-way gradient `#69E3E2` → `#39C9CA` (light cyan left → deep teal right). A dark-navy rounded-square badge (`#0A1C21`) holding a teal "+" (`#39CBCD`). Large bold dark-navy text "Create project" (`#01626D`, weight 800). Spans the full content width. *History: the v1.0.14 banner was wrong (60 px tall, ~5.6%, plain "+" with no badge, symmetric teal→cyan→teal gradient, small text) — the user caught it from her own screenshot on 2026-12-03; v1.0.15 fixed all four differences (BUG-CF-174…177). An earlier ~15% height estimate was wrong; 21.4% is the value measured from the v13 video frames. If a live CapCut check says otherwise, this one number changes.*
  - **5 AI tiles** below the banner (AI image / Extend video / AI edit / Enhance quality / AI remove — Vidora-original names and art; the first tile carries a small orange pill badge at its top-right in CapCut).
  - **"AI-powered creative suite" heading + carousel** (Video Studio / Design Studio / AI ad maker / Long video …).
- **Light "My projects" section below** (on scroll): "My projects" heading, dashed "Create new project" card first, then project cards; "Vidora Showroom" carousel of Vidora's own templates.
- **Sidebar (left, dark):** Sign in / Join Pro / Home / Templates / Create with AI / Video Studio / Design Studio / More tools / Marketing tools / Invite friends; scrolled further: Management / Library. The sidebar scrolls independently. (Sidebar order settled from video v16.)
- **Other Home behaviors:** first-run splash (v14); "Manage software updates" popup on first run; promo cards rotate (3 cards); app-level "Loading... N%" on navigation; Updates notice is a bottom-right popup; project rename / duplicate / delete from the project list (PARITY A-MANAGE, MATCH).

**Check:** banner height as a fraction of window height (measure it); badge presence and color; text size/weight/color; gradient direction (light left → deep right, NOT symmetric); AI tiles present with correct badges; "AI-powered creative suite" heading; light My projects section below; sidebar order.

### 3.2 Editor — `src/components/TopBar.tsx`, `PreviewArea.tsx`, `TimelineShell.tsx`, `LeftTabs.tsx`, `PanelShell.tsx`, `PropertiesPanel.tsx`

The editor is one screen with five regions: **top bar** (48 px), **left tab rail + panel** (610 px), **center preview**, **right Details panel** (520 px), **bottom timeline** (288 px, clamped). See §2.1 for sizes.

**Top bar** (`TopBar.tsx`): back-to-dashboard button ("Back to dashboard"); project name (click to rename, 120-character limit); Menu (items run store actions); autosave label ("Last autosaved at …"); update pill (only when an update is available — "Update vX is ready — click to install"); sidebar toggle; timeline toggle; Pro button (gray `#4F4F4F` + lavender ◆, §2.2); Share button; Export button (opens `ExportPanel`); Updates dialog; Pro dialog. A task-bar toggle button is also present.

**Preview** — see §6. **Timeline** — see §5. **Details panel** — see §4.12.

### 3.3 Templates page (dashboard) — `src/components/home/TemplatesPage.tsx`

- Grid of template cards: real thumbnail (photo/video still) + view count + clip count + title. 5 columns at 1920 (plain CSS `.tpl-grid-5` in `src/index.css` — Tailwind v4 arbitrary variants sort before `lg:`, so the grid is plain CSS; BUG-CF-058). Grid gap 28 px at xl (`xl:gap-x-7`), titles inset 12 px (`pl-3`).
- **Hover popup (no click needed):** hovering a card shows an enlarged preview **anchored to the card**, 1.25× the card width (`HOVER_POPUP_RATIO = 1.25`, `src/lib/templateHover.ts`), vertically centered on the card, with **"Use template" (teal) + "Edit more" (gray, Pro badge)** directly beneath the image (~12 px gap), all inside the viewport. At 150% zoom the popup shrinks to fit (floor 0.9× card width) instead of being pushed up (BUG-CF-059). **Neighbour titles must stay 100% readable:** popup overhang − gap − title inset ≤ 0 (`neighbourTitleOverlap()`); verified 0 covered characters at all 5 sizes (BUG-CF-045, v1.0.10). CapCut reference: screenshot #06 (card ~253 px → popup ~309–321 px, ~1.23–1.27×, centered, buttons beneath).
- Clicking "Use template" applies the template (see §4.10). Clicking a card opens it. A "Pro" chip filters to Pro templates (8 in the featured set — see §4.10).
- Star behavior: the star lives *inside* the hover popup, where CapCut puts it (BUG-CF-060, NOT a bug).

### 3.4 Video Studio — `src/components/home/AIStudios.tsx`

- "📖 Skills" button (was dead in v1.0.14 — no onClick — fixed BUG-CF-170: it now scrolls to the Skills section).
- **Skills section (added v1.0.14, BUG-CF-171):** 9 Vidora Original skills (`src/lib/skills.ts`) with real local use counts (never invented): Midnight tarot reading, Velvet stage trio, Endless holiday stocking, Silent winter postcard, Harbour goodbye, Birthday highway film, Product launch in 30 seconds, Explain it simply, Focus timer ritual. Skills | Inspiration tabs, 6 category chips (All / Productivity / Marketing / Education / Filmmaking / Lifestyle), search, cards, dark detail overlay with prev/next, working "Use skill", share-to-clipboard, error state with Retry.
- Hero images and cards use real local media (`src/lib/aiLibrary.ts`); the v1.0.6 double-base-path bug (CF-037, `/vidora/vidora/…` 404s) is fixed — `withBase` is idempotent.
- Loading overlay is **light** for Video Studio / Design Studio, dark otherwise (BUG-CF-173; CapCut v17 shows white for light pages).

### 3.5 Design Studio — `src/components/home/AIStudios.tsx`

- **Recents section (added v1.0.14, BUG-CF-172):** "Create new" dashed card + up to 4 recent project cards, or an honest empty note when there are none.
- Light loading overlay (same as Video Studio, BUG-CF-173).

### 3.6 Create with AI / Dreamina AI page

- Destination of the sidebar "Create with AI" item. CapCut reference: video v16 (Dreamina AI page) and v17 (Create with AI). Vidora's page is original content in the same slot. Check: the page exists, opens from the sidebar, and its tools do what they claim.

### 3.7 Marketing tools / Pippit AI page

- Destination of the sidebar "Marketing tools" item. CapCut reference: video v16 (Marketing tools → Pippit AI page). Same check as §3.6.

### 3.8 More tools page — `src/components/home/MoreToolsPage.tsx`

- 7 tiles (moved from the dashboard in v1.0.1). Check each tile opens what it says.

### 3.9 Library page — `src/components/home/LibraryPage.tsx`

- The AI library lives here (and in Media → Generate). 100 AI music tracks, 100 AI SFX, 100 AI clips, 110 AI images — all Vidora Originals, CC0 (`assets/ai-manifest.json`, version 0.7.0, generated 2026-11-23; `src/lib/aiLibrary.ts`). Media files live in `public/ai-library/` (510 files, ~97 MB) and are extracted at build time by `scripts/unzip-media.mjs` (`prebuild` in `package.json`). Entries are checked for availability before use (`aiFileAvailable`, HEAD request); a text-only checkout has the catalog but not the files.
- Library also has Generated assets / Elements sections and an empty state (video v08).

### 3.10 Spaces page — `src/components/home/SpacesPage.tsx`

- Backups live here ("Backups on the Spaces page", moved from the dashboard in v1.0.1). Cloud backup is a `.vidora` bundle: project JSON + media list; media files are NOT inside the bundle (PARITY L-CLOUD, ASSUMED). Drive is the user's cloud (bundle downloads, user saves it to Drive); honestly labelled; no rented server.

### 3.11 Settings — `src/components/SettingsDialog.tsx`

- Settings dialog (theme, task bar, sidebar, input preference, shortcuts, locale). `SETTINGS_KEY = 'vidora.settings.v1'`. Check every setting applies and persists across reload.

### 3.12 Help Center — `src/components/HelpCenter.tsx`

- "What's new" section (version string bumped every release; v1.0.15 lists the banner rebuild and the preview fix, plus the new installer name). Reached from the editor Menu. The version shown must match `APP_VERSION` (1.0.15).

### 3.13 Updates — `src/components/UpdatesPanel.tsx`

- Current version, status text, available version, progress %, and buttons: **Check for updates / Update Now / Restart to install**. Also an "Update available" pill in the editor TopBar and the Dashboard sidebar (only when an update exists). In the web build (no desktop bridge) it degrades to an explanatory note and never crashes. See §8.2 for the updater state machine.

---

## 4. Every left-rail tab, in full

Each tab below lists: what it contains, each item/button, what happens when clicked or dragged, where its data comes from, and which file implements it. **This section is where the user's complaint lives** — check it against §9, GAP-01…GAP-06.

### 4.1 Media — `src/components/MediaBrowser.tsx`, `src/lib/media.ts`

- **Default section is "import" (drop zone):** a CapCut-form Import box — 28 px teal "+" + "Import" inline + drag-and-drop subtext; the whole box opens the file picker (verified v1.0.2, BUG-CF-021 fixed an overflow at 1280). Hidden file input accepts `video/*, image/*, audio/*, .gif`.
- **Imported media cards** live in the **"media" sub-section** (PanelShell sub-nav `nav[aria-label="Panel sections"]`, button "Media"). Each card shows a thumbnail, name, duration/size, and (for video) a 160 px JPEG thumbnail captured at `min(0.5, duration/4)` seconds.
- **Click a media card** → `addMediaToTimeline(mediaId)` (`src/store/projectStore.ts`): the clip is appended at the end of the first unlocked Video track (or Audio track for audio), named `Video N` / `Audio N` if a track must be created. Defaults: `fit: 'fit'`, `scale: 1`, `positionX: 0`, `positionY: 0`, `rotation: 0`, `background: { type: 'blur', … }`, `sourceDuration: media.duration` for real video/audio with duration > 0 (images/GIFs get duration 5 and no `sourceDuration`). The new clip is selected. For video clips longer than 1 s, the app fire-and-forget calls `findFirstContentTime` and moves the playhead to the first frame with content if it is past 0.5 s (see §6.4).
- **Drag-and-drop** a media card onto the timeline or preview also adds it (same store action; `src/lib/panelDrag.ts` defines the drag MIME `application/x-vidora-panel-drag`, but the drop behavior lives in `TimelineShell`/`PreviewArea`).
- **Import pipeline** (`src/lib/media.ts`): `kindForFile` by MIME first, then extension (`.mp4/.mov/.webm/.mkv/.avi` → video; `.png/.jpg/.jpeg/.webp/.bmp/.svg` → image; `.mp3/.wav/.ogg/.m4a/.flac` → audio; `.gif` → gif; else `null` and the file is rejected). `importFile` creates an object URL and probes: video → `probeVideo` (metadata + thumbnail, 5 s timeout, never throws); image → `probeImage` (160 px thumbnail); audio → `probeAudio` + 64-bucket peaks. Probe results are cached by `name:size` (`src/lib/mediaCache.ts`, LRU 200 entries).
- **Folders & search** (PARITY A-FOLDERS, MATCH): folders, including `folder-all`; `addFolder` trims to 80 chars.
- **Backgrounds section:** 30 original full-frame SVG backgrounds (`src/lib/backgrounds.ts`): Gradients 12 (Violet Dusk `#7C3AED`→`#06B6D4`, Sunset Fade, Ocean Depth, Forest Mist, Rose Dawn, Midnight Sky, Ember Glow, Mint Breeze, Lavender Soft, Golden Sand, Slate Rain, Berry Blush), Patterns 8 (Dot Grid, Diagonal Lines, Checker Soft, Hex Tiles, Wave Lines, Circle Rings, Plus Signs, Triangles), Grain & Dust 4 (Film Dust, Paper Grain, Night Static, Chalkboard), Frames 6 (Thin Frame, Double Frame, Gold Frame, Rounded Frame, Corner Marks, Polaroid Frame). Thumbnails are data-URI SVGs.
- **Generate (AI library):** AI music/SFX/clips/images add from here (see §3.9). Media counts are live; the assets browser total is 714 (PARITY A-ASSETS).
- **CapCut reference:** screenshot #19 (Media import), #20 (Media yours), #21 (Media generate); videos v05 (Media tab), v11 (Details panel).

### 4.2 Audio — `src/components/AudioPanel.tsx`, `src/lib/audio.ts`, `src/lib/audioEngine.ts`

- Audio tracks, mixer (`setMixer`), detach audio (`detachAudio`: video clip → new audio clip named "`<name> (audio)`", `audioRole: 'voice'`, original muted + `audioDetached: true`), normalize (`normalizeSelectedClip`), voiceover clips (`addVoiceoverClip`), split at times (`splitSelectedAtTimes`), "Cut at beats" (PARITY J-BEAT, **ASSUMED** — re-scoped in v1.0.1; verify against CapCut).
- AI music/SFX come from the AI library (§3.9): 100 tracks + 100 SFX, CC0 originals; in-browser Web Audio render fallback when an MP3 is absent (`renderAiTrackEntry`).
- **Check:** mixer sliders move and change volume; detach audio creates a linked audio clip; voiceover records/attaches; beat-cut behaves like CapCut's (GAP-14).

### 4.3 Text — `src/components/TextPanel.tsx`, `src/lib/text.ts`

- Text presets (`addTextClip(presetId?, startTime?)`), text styles (`updateTextStyle`, `applyTextStyleToAll`), animations in/out/loop (`setAnimation`), keyframes (`addKeyframeAtPlayhead`, `updateKeyframe`, `removeKeyframe`).
- Text clips are **free clips** (see §5.3): never capped by `sourceDuration`; trim extends freely.
- **Check:** every preset adds a text clip at the playhead; editing text on the canvas works; font/size/color/spacing controls apply; animations play in the preview. CapCut reference: video v03 (Text tab), v09 (Animation — In).

### 4.4 Stickers — `src/components/StickersPanel.tsx`, `src/lib/stickers.ts`, `src/lib/stickerAnim.ts`

**Vidora's sticker content (original, SVG-drawn):**

- **8 color palettes:** Violet (`#7C3AED/#06B6D4/#4C1D95`), Sunset, Forest, Rose, Ocean, Gold, Mono, Candy.
- **Base stickers (each rendered in every palette, id `<base>-<palette>`):**
  - Faces: Smile, Wink, Heart Eyes, Cool Shades.
  - Arrows: Arrow Right, Arrow Down, Arrow Up, Curved Arrow.
  - Shapes: Star, Heart, Bolt, Diamond.
  - Badges: Ribbon, Check Badge, Medal.
  - Speech: Speech Bubble, Shout Bubble, Thought Bubble.
  - Nature: Sun, Leaf, Flower, Wave.
  - Celebration: Confetti Burst, Party Hat, Balloon.
  - Symbols: Check Mark, Cross Mark, Play Button, Pause Button.
- **"GIPHY" loops:** 12 named video loops with poster images (`Golden Hour Loop`, `Ocean Wave Loop`, `City Lights Loop`, `Forest Mist Loop`, `Desert Dusk Loop`, `Neon Night Loop`, `Morning Coffee Loop`, `Mountain Air Loop`, `Rainy Window Loop`, `Sunset Drive Loop`, `Winter Calm Loop`, `Festival Glow Loop`) — posters at `/ai-library/clips/posters/ai-clip-001…012.jpg`.
- **Panel behavior:** sub-nav with Favorites row (kept deliberately — BUG-CF-072, NOT a bug); heading shows a count (e.g. "Trending (32)"); Pro diamond (◆) only on Pro items, never on free stickers (BUG-CF-071); tile stars hidden until hover (v1.0.12); click or drag a sticker to add it as a clip on the Stickers track at the playhead; sticker clips are free clips (trim extends freely); drag on the preview moves the selected sticker (v1.0.12, BUG-CF-047).

**CapCut's sticker content (video v15, Stickers tab; screenshot #22):** sub-nav Yours / Stickers (expanded) / Trending (selected) / Black Friday / Christmas / Vision Board (Pro badge) / Classic / NEW / Shapes; scrolled: Plog / Cyber / Stylish / Food / Pumpkin Spice (Pro badge) / Shapes / GIPHY (expanded). Search placeholder: "People are searching follow". Content heading "Trending". Tiles are 2-column **sticker images** (cats, flowers, butterflies, smiley faces, a red arrow, a red `SUBSCRIBE` button, a skull…), purple diamond (Pro) top-left, download ↓ bottom-right. GIPHY expands to GIFs / Stickers; GIPHY active shows its own search box ("Search GIPHY"); GIF tiles are photo/video thumbnails (people, dogs, cats); Sticker tiles are cut-out images.

**→ The content gap is GAP-04 (§9).** Check categories, tile art (photo/cut-out vs SVG-drawn), Pro badges, download icons, and the GIPHY section.

### 4.5 Effects — `src/components/EffectsPanel.tsx`, `src/lib/effects.ts`, `src/lib/glslEffects.ts`, `src/lib/glsl.ts`

**Vidora's effect catalogs (all original):**

- **Classic catalog — 14 effects** (`EFFECT_CATALOG`, `src/lib/effects.ts`): Blur (radius 8, 0–40), Brightness (amount 0.3, −1–1), Grayscale, Sepia, Invert, Hue Rotate (90°, −360–360), Contrast (0.4, −1–1), Saturate (0.8, −1–2), Pixelate (size 12, 2–48), Vignette (strength 0.6, 0–1), RGB Split (offset 6, 0–30), Glitch (amount 0.5, 0–1), Glow (radius 12, 0–40), Vivid. Implemented as CSS filters (`ctx.filter` in the compositor) or a pixel pass on an offscreen canvas (pixelate, vignette, rgb-split, glitch — deterministic, seeded slices).
- **GLSL catalog — 62 effects** (`GLSL_EFFECT_CATALOG`, `src/lib/glslEffects.ts`), in 6 categories: Colour 12 (Warm Glow, Cool Dusk, Mono Ink, Sepia Deep, Duotone Violet, Duotone Ember, Posterize Pop, Solarize, Channel Swap, Saturation Surge, Contrast Punch, Hue Drift), Light 10 (Glow Halo, Bloom Soft, Vignette Soft, Light Leak, Sun Rays, Sparkle Dust, Bokeh Dream, Haze Mist, Lens Flare, Star Burst), Distort 12 (Pixel Mosaic, Wave Bend, Ripple Pond, Swirl Twist, Fisheye, Barrel Bend, Pinch, Kaleidoscope, Mirror Split, Stretch Warp, Wobble, Liquid), Stylize 12 (Edge Ink, Emboss, Sketch Pencil, Halftone Dots, Scanlines, CRT Screen, VHS Tape, Film Grain, Chroma Shift, Tilt Shift, Oil Canvas, Comic Ink), Retro 8 (Eight MM, Faded Memory, Cross Process, Lomo Pop, Polaroid Fade, Bleach Pass, Noir Film, Technicolor Pop), Motion 8 (Zoom Blur, Motion Trail, Ghost Echo, Shake, Drift, Smear, Spin Blur, Pulse Zoom). Each is a real WebGL2 fragment shader with up to two parameters (default 0.6, 0–1, step 0.05).
- **Filters Tools — 7 items, deliberately NOT in the Effects catalog** (`TOOL_EFFECT_DEFS`, `src/lib/effects.ts`): Enhance, 4K, HD Upscale, Quality Restoration, Night-view Color, HD Cam 2, HD Pet. They live in the **Filters** tab (see §4.7), not the Effects panel. All are intensity-only (no parameters) and are local CSS approximations — the code states "there is no detail recovery and no ML model".

**How effects apply in Vidora (verify each gesture):**

- **Drag-and-drop** a tile onto the timeline clip, **or click the "+" button** on the tile (v1.0.2, BUG-CF-013; the user reported desktop CapCut has a "+" that applies). **A plain click on a tile does NOT apply by itself** — it selects/redirects (see below).
- **Apply target rule** (`addEffect`, `src/store/projectStore.ts`): effects only show on video/image clips (`canShowEffects` — `src/lib/panelDrag.ts`). An explicit clip id on a sticker/text/audio clip returns `'blocked'`. A tile click with a non-video selection **redirects** to the top video/image clip under the playhead (returns `'redirected'`). No such clip → `'blocked'`. A duplicate effect name → `'already'`.
- **Applied scope: the WHOLE CLIP.** The effect is stored in the clip's `effects` array and renders for the clip's full duration. There is **no marker segment** on a track above the clip.
- **Effects panel structure:** heading is the category alone (v1.0.12, BUG-CF-073); Body effects collapsed by default (same bug); "applied-options" appear below the fold correctly (BUG-CF-011); the effects grid is not hidden when no clip is selected (BUG-CF-020). **Body effects are person-centred** (tiles show a person with the effect applied) while Video effects act on the whole frame.

**How effects apply in CapCut (live Web check 2026-11-25, `docs/reference/capcut/WEB-CHECK-2026-11-25.md` §2 and §5):**

- Effects has two sub-tabs: **Video effects** and **Body effects**. Body effects rows: Favorites, Trending, Pro, Hits, Clone, Glowing lines, Stroke, Hallucination, Superpowers, Role, Mood. Body-effect tiles show a PERSON with the effect applied (e.g. Neon Figure / Sketch Border outline just the figure, Face Glitch on the face, Clone rows show copies of the figure).
- **Single click on a tile did NOT apply** (Web). Hovering shows **no + button and no tooltip — there is no + button on the tiles on Web**. **Dragging a tile onto the timeline at the playhead added a small segment/marker on a track above the clip.** (Note: the user reported that desktop CapCut DOES have a "+" that applies. Desktop wins conflicts — the "+" stays in Vidora until desktop evidence says otherwise.)
- Clean test (Video effects → Trending → "Swing"): click and double-click did nothing; dragging the tile onto the timeline clip added a small **purple/blue segment on the track above the clip at the playhead (00:30)**. Clicking the segment selected it (teal outline); the right rail showed only "Basic", and the Basic panel showed only a collapsed "Adjustments" header (no sliders expanded). The preview at the playhead showed no visible change. Deleted with Backspace.
- Video v15 (Effects tab): sub-nav Favorites / Video effects (expanded) / Trending (selected) / New Year / Classic / Magic cutout / NEW / Hits / Intro & Outro / Wild Pics / Party / Motion / 3D / Light / Edits / Body effects (expandable: Trending / Pro / Clone / Glowing lines / Stroke). Tiles are video-effect thumbnails with names below — Planets Orbit, Thorn Frame, New Year Wrap, Sparkle Frame, Glass Collapse, Glass Fracture, Light Fall, Cross Pulse, Smoky Glitch, Cobweb zoom, Vignette flash, Halo Blur, Diamond zoom, White Flash. Pro diamond top-left, download ↓ bottom-right. Body-effect tiles show a person with the effect applied (Groovy…, Mosaic…, Glowing lines, Lightning Eyes, Clone variants).

**→ The apply-model gap is GAP-02 (§9) — the user's main timeline complaint. The content gap is GAP-01.**

### 4.6 Transitions — `src/components/TransitionsPanel.tsx`, `src/lib/transitions.ts`

**Vidora's transition catalog — 32 original types** (`TRANSITION_TYPES`):

- Fade: Fade ("Cross-fade to the new clip"), Dissolve ("Soft dissolve"), Dip to Black, Dip to White, Flash.
- Slide: Slide, Push, Slide Blur, Cube, Flip, Split.
- Wipe: Wipe, Diagonal, Venetian, Bars, Shutter.
- Shape: Circle, Diamond, Clock, Iris, Heart, Star.
- Pixel: Checker, Pixel Dissolve, Blinds.
- Camera: Zoom, Spin, Blur, Zoom Rotate, Ripple, Wave, Glitch Cut.
- Each has an id, name, category, and one-line description. Tiles are real photo thumbnails with the transition applied (v1.0.2, BUG-CF-017 — flat/letter tiles were fixed; transition tiles show real mid-transition stills).

**How transitions apply in Vidora:** **drag-and-drop between two consecutive clips only.** With a single clip (or a non-adjacent drop) a toast appears (CapCut's wording: "Transitions can only be added between 2 consecutive clips"); the panel banner says "Drag and drop a transition between two clips on the timeline." Clicking a tile does not apply. Sub-nav: Favorites / Transitions (expanded) / Trending (selected) / Classic / NEW / Hits / B.Duck / Overlay / Light (desktop #25 order; "Pals" was removed in v1.0.3, BUG-CF-024 — it is not a CapCut category anywhere). The filter funnel button is removed from Transitions (kept only in Filters, BUG-CF-055). Search placeholder is a trending-query hint.

**How transitions apply in CapCut (Web check §4–§5; desktop #25; video v15):** categories (Web, 14 stacked rows): Trending, Classic, Hits, B.Duck, **Overlay (real:** Christmas Wipe, Negative Blend, Smooth Spin, Snow Veil Wipe, Dissolve, Oil Ripple, Center Expand, Diagonal Flash, Dissolve II, Color Ghosting), **Light (real:** Firework Spiral, Prism Flash, Stroke Wipe, Molten Rift, Glare, Emoji Burst, Neon Ring Grow, Neon Slash Wipe, Glowburst, Blue Flare Wipe), Movement, 3D, Blur, Basic, Mask, Slide, Glitch, Distortion. Desktop #25 has a left rail (Favorites / Transitions / Trending / Classic / NEW / Hits / B.Duck / Overlay / Light / Camera) — desktop wins, so Vidora keeps its rail. Tiles are photo thumbnails with names (video v15: Rainbow Gift, Crooked Slide, Mosaic Swap, Rotate Blocks, Cave Scroll, Liquid Mutation), Pro diamond top-left, download ↓ bottom-right. Clicking the tab first shows a "Loading..." spinner. **Click does not apply** — with a single clip a toast appears ("Transitions can only be added between 2 consecutive clips").

**→ Content gap GAP-05 (§9). The apply rule itself MATCHES CapCut — verify the toast text, the banner text, and that a drop between two clips works and a drop elsewhere does not.**

### 4.7 Filters — `src/components/FiltersPanel.tsx`, `src/lib/lut.ts`, `src/lib/lutImport.ts`

- **Filter tiles are real photo thumbnails with the filter applied** (CapCut #27: Moody Fall, Fresh Lime, Peach Fuzz 2, Backlight Fix; Pro diamond top-left, download ↓ bottom-right). Sub-nav rail: Favorites / Filters / Featured / NEW / Hits / Life / Landscape / Portrait / Mono (CapCut #27). **Life expands into:** Natural / Creamy / Digital / Mobile / Film / Sundown / Beach / Action / Early 2000s / Finish / Flash (video v15, confirmed twice). The filter funnel button is kept **only** in Filters (BUG-CF-055).
- **Filters Tools group — REAL (7 items, `TOOL_EFFECT_DEFS`):** Enhance, 4K, HD Upscale, Quality Restoration, Night-view Color, HD Cam 2, HD Pet. **Click applies directly to the whole clip** (no dialog — BUG-CF-025 fixed the dialog in v1.0.3); selecting the applied tool opens an "Applied tools" card with **only an Intensity slider** (v1.0.3). All 7 are intensity-only local CSS approximations — no detail recovery, no ML model (stated in `src/lib/effects.ts`).
- **LUTs:** built-in LUTs (`setBuiltinLut`, same status union as effects), LUT import (`.cube` / `.3dl` only — other files are rejected with "Only .cube and .3dl LUT files are supported").
- **CapCut's Tools behavior (Web check §3):** the Tools row sits between Retro and Alternative, laid out as a tile row like the filter categories. Clicking one opened no dialog — **it applied directly: a small pill/marker appeared on a track above the clip at the playhead and the preview changed** (control test: Mono "BW 1" turned the preview black-and-white; HD Cam 2 made it high-contrast with blue edges). **Selecting a marker opens the right-hand Basic panel showing only an Intensity slider (100).** Some Tools tiles carry a purple-diamond Pro badge (e.g. 4K); clicking them did not open a paywall in that session.
- **→ The marker gap is GAP-03 (§9).** Vidora's click-applies + Intensity-slider-only matches CapCut; the missing piece is the **marker segment on a track above the clip at the playhead** (scope: segment vs whole clip) and the Basic panel that opens when the marker is selected.

### 4.8 Captions — `src/components/CaptionsPanel.tsx`, `src/lib/captions.ts`

- **Opens on "Auto captions"** (v1.0.12, BUG-CF-063). Tile star is bottom-right (BUG-CF-064 — CapCut #26 puts it there); tile stars hidden until hover (BUG-CF-056). Footer bar exists (BUG-CF-065, VERIFIED).
- Caption cues: add / update / delete / delete-all / split at playhead (`addCaptionCue`, `updateCaptionCue`, `deleteCaptionCue`, `deleteAllCaptions`, `splitCaptionCueAtPlayhead`); caption styles — **23 styles** (Word category added 3; PARITY Phase 5 note); import captions file; export SRT/VTT; generate from transcript (`generateCaptionsFromTranscript`); translate a cue (`translateCaptionCue`); TTS narration (`addTtsNarration`).
- **Speech engines are ASSUMED, not verified:** K-STT (speech-to-text), K-TTS (text-to-speech) are PARITY ASSUMED rows. **Offline Vosk/Piper models are NOT served from the Pages site** — AI captions/narration on the live site report "models missing". This is a known standing limit.
- **UNKNOWN, never observed:** auto-captions generation results and the caption translation UI were not shown in any CapCut video or walkthrough (PARITY header: I-CAPTION-AUTO and I-TRANSCRIPT resolved to ASSUMED on Web evidence; H-DRAW and I-TRANSLATE stay UNKNOWN — no draw/pen tool or translation UI was found in any check). **→ GAP-10.**
- CapCut reference: video v03 (Captions tab — Auto captions, Auto lyrics, Add captions); screenshot #26.

### 4.9 Adjustment — `src/components/AdjustmentPanel.tsx`, `src/lib/adjustmentPresets.ts`

- **No search box** (v1.0.12, BUG-CF-066 — CapCut has none here). **"+ Add" is a gray pill at the content top** (BUG-CF-067 — not a teal button in the sub-nav). One-line empty state (BUG-CF-068).
- Adjustment clips (`addAdjustmentClip`) apply color/adjustment to the whole clip underneath; `updateAdjustment` patches values; HSL/Curves/Color wheel/Mask controls exist in the Adjust panel (video v11/v12 show Adjust — Basic and HSL side by side).
- **Lens correction** (`src/lib/lens.ts`): radial distortion k1 model, Strength slider −1…1 in `ColorPanel.tsx`. CapCut Web has **no** lens correction (WEB-CHECK-2026-11-22) — Vidora's is its own, honestly labelled, adjust-by-eye, no camera profile (PARITY M-LENS, ASSUMED; closes BUG-D2).
- CapCut reference: video v11 (Adjustment tab, Adjust panel), v12 (Adjust HSL side by side); screenshot #28.

### 4.10 Templates (editor tab) — `src/components/TemplatesPanel.tsx`, `src/lib/templates.ts`

- **46 original templates** (`TEMPLATE_CATALOG`). Note: the file header comment still says "25 templates" — that is stale; the catalog has 46 (25 original + 10 Phase 8 + 11 v1.0.14). Categories (14): Intro, Outro, Social, Promo, Vlog, AI, Meme, School, Travel, Anniversary, Fashion, Sports, Motivation, Lyrics.
- Template list (id — name — category — ratio — duration — media slots):
  - Intro 16:9: Bold Opening 5 s; Minimal Intro 4 s; Neon Intro 5 s; Retro Intro 5 s; Sunset Intro 6 s (slot `main` "Main clip" 0–6); Sunrise Intro 6 s (slot `main` 0–6).
  - Outro 16:9: Thanks Outro 5 s; Subscribe Outro 6 s; Next Video Outro 5 s (slot `next` "Next video"); Credits Outro 8 s; Wave Outro 5 s; See You Outro 6 s (slot `next` "Next clip").
  - Social 9:16: Reel Hook 8 s (slot `main`); Sale Reel 7 s; Story Promo 6 s; Tutorial Reel 10 s (slot `main` "Tutorial clip"); Dance Reel 7 s (slot `main`); Food Reel 6 s (slot `food`).
  - Lyrics 9:16: Quote Reel 6 s; Quote Intro 16:9, 5 s. Meme 9:16: Meme Reel 5 s.
  - Promo 16:9: Product Launch 10 s (slot `product`); Flash Sale 8 s; Brand Story 12 s (slot `story`); Event Invite 8 s; App Promo 10 s (slot `app`); Launch Teaser 8 s (slot `product`); Coupon Promo 6 s.
  - Vlog 16:9: Day In My Life 15 s (slot `day`); Food Vlog 10 s (slot `food`); Morning Routine 12 s (slot `morning` "Morning clip" 3–12 — starts at 3, not 0).
  - Travel 16:9: Travel Vlog 12 s (slot `travel`); Travel Diary 12 s (slot `travel`).
  - Sports 16:9: Workout Vlog 10 s (slot `workout`); Gym Vlog 10 s (slot `gym`).
  - AI: AI Avatar Intro 16:9, 6 s; AI Voiceover Reel 9:16, 8 s (slot `main`); AI Story Remix 16:9, 10 s (slot `story`).
  - School 16:9: School Day Vlog 12 s (slot `school`); Study With Me 10 s.
  - Anniversary 16:9: Anniversary Card 8 s; Years Together 10 s (slot `memories`).
  - Fashion 9:16: Fashion Lookbook 8 s (slot `look`); Style Edit 7 s.
  - Motivation: Morning Motivation 16:9, 6 s; Keep Going Reel 9:16, 7 s (slot `main`).
- **Featured set (8, v1.0.14 BUG-CF-118):** Bold Opening, Neon Intro, Reel Hook, Sale Reel, Product Launch, Travel Vlog, Sunrise Intro, Dance Reel.
- **Applying a template** (`useTemplate` → `applyTemplate` / `applyTemplateWithSlots`): **always builds a NEW project** (new id, name "`<Template name> — <project name>`", `aspectRatio` = template ratio, empty markers/media). Slots become video clips named "▶ `<label>`" with no media; `applyTemplateWithSlots` fills a slot from chosen media (video: `min(slot duration, media duration)`; image: slot duration; `sourceDuration` = media duration for real video, deleted for images). Template items split by kind across tracks: backgrounds → Video 1 (as sticker clips, category "Backgrounds"), text → Text 1, stickers/shapes → Stickers 1 (only created when any exist); plus an empty Audio 1 track. Template-applied screen shows Video 1 / Text 1 / Stickers 1 tracks (v1.0.2, BUG-CF-014 fixed items piling on one track). Background items used: Violet Dusk, Paper Grain, Midnight Sky, Film Dust, Slate Rain, Rose Dawn, Ember Glow, Berry Blush, Mint Breeze, Lavender Soft, Checker Soft.
- **Editor Templates tab:** dropdowns wrap 2+1 like CapCut #29 (BUG-CF-061 — dropdown labels needed `min-w-[160px]`); no instruction paragraph; card star rules as §3.3; Favorites row handling as BUG-CF-062.
- **Template thumbnails** (`src/components/TemplateThumb.tsx`): shared thumbnail component; root is `overflow-hidden` only (BUG-CF-033 — a `relative` + `absolute inset-0` clash made cards black in v1.0.5). Backgrounds render from `backgroundThumbnail` (data-URI SVG).
- **CapCut reference:** screenshots #05/#06 (Templates grid + hover popup); videos v02 (Templates page), v17 (Templates page); video v13/v14 (Home templates). CapCut's templates are real video templates with view counts and clip counts; hovering shows the enlarged preview with "Use template" + "Edit more" (see §3.3).
- **→ Content gap GAP-12.** Check: template kinds covered vs CapCut's; slot replacement flow; "Use template" flow (does it open the video editor exactly as in CapCut, with the template's animations applied and fully editable — per the user's locked rule).

### 4.11 AI avatar — `src/components/AIAvatarPanel.tsx`, `src/lib/avatars.ts`

- Steps: "① Choose avatar — ② Add speech". Sections: Avatar library / Photo to avatar / Fashion model / Video translator / AI dialogue scene; chips: My avatars / Trending / Marketing. **24 original Vidora portrait tiles** (`src/lib/avatars.ts`).
- CapCut reference: video v04 (AI avatar tab — Choose avatar, Video translator, AI dialogue scene), v05 (AI dialogue scene continued), v11/v12 (AI avatar tab). The old "AI Tools" tab is gone; its 15 K tools live in the inspector "Smart tools" sub-panel and Media → Generate (PARITY note).
- **→ GAP-15.** Check avatar kinds, the two-step flow, video translator, and dialogue scene against CapCut's.

### 4.12 Details panel (right inspector) — `src/components/PropertiesPanel.tsx`

- Rows (CapCut #04/#06): Name / Path / Imported media ("Stay in original location") / Arrange layers ("Turned on", text) / Proxy ("Turned off", text) / Aspect ratio ("Original") / Resolution ("Adapted") / Modify (GRAY). Details rows were fixed in v1.0.2 (D1–D16); the ⓘ info icons on "Arrange layers"/"Proxy" were removed in v1.0.12 (BUG-CF-070 — CapCut shows plain text).
- **Crop controls** live here (`PropertiesPanel.tsx` lines ~1036, 1043) — the ONLY place in the code that sets `clip.crop`. A fresh clip never has a crop.
- **Animation — In/Out/Combo sub-tabs; Adjust — Basic/HSL/Curves/Color wheel/Mask; Video — Basic/Remove BG/Mask/Retouch; Smart tools sub-panel** (the 15 K AI tools). Video v09 walks through Animation — In, Adjust — Basic, AI stylez — Style / AI effects, Video — Basic.
- **Check:** every row present with CapCut's exact labels and values; every control changes the clip and shows in the preview; the "Modify" button state matches CapCut.

---

## 5. Timeline — `src/components/TimelineShell.tsx`, `src/lib/timeline.ts`, `src/store/projectStore.ts`

### 5.1 Tracks

- Track kinds: **Video, Audio, Text, Stickers** (plus adjustment tracks). Track headers show: name, cover button ("Cover" sets the track's cover to the first clip's thumbnail; title "Cover set — click to clear it" / "Set this track's cover to the first clip's thumbnail" / "No thumbnail on this track yet"), mute/solo/lock/hide, volume.
- New tracks are created automatically when a clip needs one: first unlocked track of the kind whose time range does not overlap, otherwise a new track named `Video N` / `Audio N` / `Text N` / `Stickers N` (`addClipToVideoTrack` etc. in `src/lib/timeline.ts`).
- Empty state: film icon + "Drag material here and start to create", LEFT-aligned (CapCut #25). Timeline height `clamp(200px, 26.7vh, 288px)`.
- Track operations (store actions): `addTrack(kind)`, `deleteTrack(trackId)`, `setTrackProp` (cover, hidden, locked, muted, name, solo, volume).

### 5.2 Clip operations (all in `src/lib/timeline.ts` unless noted)

| Operation | Vidora behavior (code) | CapCut behavior to verify |
|---|---|---|
| **Move** | Drag a clip along its track or to another track (`moveClip`: `start = max(0, newStart)`; cross-track move when `newTrackId` given). Timeline clip drag verified (BUG-CF-048, VERIFIED). Drag on the preview moves the selected element live (`moveSelectedClipPosition`, one undo entry per drag — the drag snapshots once at its start). | Same: drag a clip, it follows the pointer; does CapCut snap, constrain, or ripple? |
| **Trim start / end** | **Each edge trims INDEPENDENTLY, one side at a time** (user correction 2026-12-03; `trimClip` rewritten v1.0.14, BUG-CF-169). Dragging the START edge moves only the start; dragging the END edge moves only the end. Start edge stops at `sourceStart = 0` (cannot extend left past the source head). End edge is capped at `(sourceCap − sourceStart) / speed` for real media — the cap is the TRUE source length, never the current duration. Free clips (text/sticker/adjustment/image, or video/audio with no media) are never capped and extend freely. Minimum duration 0.1 s. Trim drag wiring: `TimelineShell` modes `move` / `trim-start` / `trim-end` via `data-edge` spans; `trimSelected` is delta-based, resetting the drag origin each move. | Verify: trim a clip shorter, then drag the same edge back — it must grow back past its original length (this was the user's trim bug, video v18: "it gets smaller but never bigger again"). Verify start-edge and end-edge independence. |
| **Split** | `splitClipAt`: split at a time `at`; returns null if within 0.01 s of an edge. Left half keeps `duration = offset`; right half is a new clip named "`<name> (2)`", `sourceStart = clip.sourceStart + offset × speed`. Real media splits `sourceDuration` proportionally; **free clips get NO `sourceDuration` baked in** (BUG-CF-169). `splitAtPlayhead()` (store action) splits the selected clip at the playhead. `splitClipAtTimes` splits at several times, skipping times within 0.1 s of an edge. | Verify split at playhead, split naming, and that both halves remain trimmable afterwards. |
| **Speed** | `setClipSpeed`: clamps to 0.1–100× (`clampSpeed`); `duration = sourceDuration / speed`. Speed presets: 0.25, 0.5, 1, 1.5, 2, 4, 8. `sourceDuration` is persisted only when a known source length exists — speed change never bakes the current duration as the source (BUG-CF-169). CapCut clamps typed speeds 0.05→0.10×, 200→100× (code comment). | Verify speed presets and typed speeds; verify a slowed clip can be trimmed back. |
| **Copy / paste / duplicate / delete** | `copySelected` / `pasteClipboard` (copy named "`<name> copy`", placed at track end) / `duplicateSelected` (`duplicateClip`: copy at `start + duration`, same track) / `deleteSelected`. Undo/redo cover all of these (undo stack capped at 100 entries; `applyProject` stamps `updatedAt`). | Verify paste position and naming against CapCut. |
| **Freeze / reverse** | `freezeSelected` (toggles `frozen`; frozen clips show a `FREEZE FRAME` badge, `rgba(6,182,212,0.9)`); `reverseSelected` (toggles `reversed`; `REVERSED` badge, `rgba(124,58,237,0.85)`). Reversed playback: `sourceTimeFor` plays from `sourceStart + (sourceDuration − local × speed)`. | Verify freeze frame and reverse render correctly in preview and export. |
| **Detach audio** | `detachAudio`: video clip → new audio clip (copies start/duration/sourceStart/speed/volume, `audioRole: 'voice'`, `linkedClipId`, name "`<name> (audio)`"); original becomes `audioDetached: true, muted: true`. | Verify the audio clip appears on an audio track and stays linked. |
| **Ripple delete** | `rippleDeleteClip`: later clips on the same track shift earlier by the deleted clip's duration, floored at the deleted clip's start. `ripple` toggle exists in the store (`setRipple`); `magnetic` (snap) defaults **on** (`magnetic: true`). | Verify ripple on/off and magnetic snap against CapCut. |
| **Group / compound** | `groupClips`, `ungroupClips`, `makeCompound` (`isCompound` flag on clips). | Verify grouping behavior against CapCut (was it observed? If not, mark ASSUMED). |
| **Keyframes** | `addKeyframeAtPlayhead(property)`, `updateKeyframe`, `removeKeyframe` — keyframed: opacity, positionX/Y, rotation, scale, brightness, mask feather, animation offsets. `KeyframesPanel.tsx` is the UI. | Verify keyframe add/move/delete and playback interpolation. |
| **Animation** | `setAnimation(phase 'in'/'out', kind, duration)`; defaults: in/out 0.5 s, loop 2 s, kind 'none'. | Verify against CapCut v09 (Animation — In). |

### 5.3 Free clips vs real-media clips (the trim rule — read this before checking trim)

- **Free clips** (`isFreeClip`): type `text` | `sticker` | `adjustment` | `image`, or any clip with no `mediaId` (including template slots with no media). Free clips are **never capped** by `sourceDuration` — trim and speed never shrink their cap.
- **Real-media clips** (video/audio with a media item): the cap is `clipSourceLength` = `sourceDuration` if > 0, else the linked media item's duration if > 0, else null. **Never the current timeline duration.**
- `clipSourceLength` returns null for free clips. `setClipSpeed` / `splitClipAt` follow the same rule (BUG-CF-169, v1.0.14; regression tests in `src/test/v114-trim.test.ts`, 12 tests: Violet Dusk 5→2→5→8, sticker 3→2→7, text 4→2→8, image 5→15, real video capped at true source length, media-duration lookup, start-edge stop at `sourceStart` 0, per-edge independence, split/speed bake nothing).

### 5.4 Playhead, zoom, snap, markers

- **Playhead:** `setPlayhead(t)` (`max(0, t)`); timecode format `HH:MM:SS:FF`, zero-padded, `f = floor((t % 1) × fps)` (`formatTimecode`). `project.fps ?? 30`. Frame snap: `snapToFrame` rounds to the nearest frame boundary.
- **Magnetic snap (`magnetic`, default ON):** `snapTime` snaps to 0, playhead, marker times, and every clip start/end if within **0.25 s**, else quantizes to the nearest frame.
- **Zoom:** `setZoom(z)`, clamped 8–120; store default `zoom: 24`. Timeline toolbar has zoom controls (BUG-CF-143, Timeline toolbar, status RECORD — read the entry before judging it).
- **Markers:** the project document has a `markers` array (template apply resets it to `[]`). Check: can markers be added / moved / deleted / navigated to, and does snapping use them?
- **Undo/redo:** unlimited in practice (stack capped at 100 entries); `undo()` / `redo()` parse stored project JSON. Transient drags (move, trim) do **not** push an undo entry per pointer-move — one entry per drag.
- **Ruler:** timeline ruler exists (BUG-CF-004, v1.0.1).

### 5.5 Preview click-to-select and drag (v1.0.12, BUG-CF-046/047)

- Clicking any preview element selects its timeline clip (teal selection box with corner handles); clicking the video area selects the video clip; clicking empty space deselects. Hit-testing mirrors the compositor exactly (`src/lib/previewHitTest.ts`: `clipFrameRect`, `visibleClipRects`, `hitTestPreview` — topmost clip wins, overlays win over base video and backgrounds; tolerance `max(4, min(W,H) × 0.01)`).
- Dragging on the canvas moves the selected element live (`moveSelectedClipPosition`, one undo per drag).
- **What the hit-test mirrors and what it does not:** where the renderer ignores a value, so does the hit-test — `loop.offsetX` is never applied (only `loop.offsetY`); video/image clips get no loop transform at all. Split/PiP layouts (`split2`/`split3`/`split4`/`pip`) use `layoutRects` rects directly.

### 5.6 Timeline vs CapCut — the known difference (the user's complaint)

**CapCut's model (live Web check 2026-11-25, §2 and §5):** when you drag an effect or a filter tool onto the timeline, CapCut puts a **small segment/marker on a track ABOVE the clip, at the playhead**. The segment is a separate timeline object: clicking it selects it (teal outline), the right rail shows its Basic panel, and **Backspace deletes the segment** (not the clip). The effect/filter applies only for the segment's span.

**Vidora's model (v1.0.16):** effects and filter tools create a SEGMENT on an "Effects N" track above the target clip at the playhead (2 s by default) — the CapCut model. The segment is a separate selectable object (teal outline, movable, resizable from both edges, Backspace deletes it); the effect applies only within its span, in preview and export. The old whole-clip `clip.effects` array is kept for old projects (backward compat). Moving/trimming/splitting the clip leaves the segment at its absolute span; deleting the clip deletes its segments.

**This was GAP-02 and GAP-03 (§9) — FIXED in v1.0.16, now MATCH.** It was the single biggest known behavioral difference in the timeline, and exactly what the user reported on 2026-12-03 ("the work on the timeline is different from CapCut"). Verified by `audit/capcut-fix/v116/verify.mjs` (336/336 checks, 5 sizes, 0 page errors, real exported MP4s probed).

---

## 6. Preview and compositor

### 6.1 Preview — `src/components/PreviewArea.tsx` (891 lines)

- Canvas backing store = project resolution (default 1920×1080); displayed contain-fit via `fitSize` + ResizeObserver (two compute effects). Canvas id `vidora-export-canvas`.
- **Fit vs fill:** clip `fit: 'fit'` (contain, default) or `'fill'` (cover). `fitRect(sW, sH, fit, outW, outH)` (`src/lib/compositor.ts`): contain centers the source; cover crops it. Shared by the clip renderer and the blurred-cover background (v1.0.15).
- **Preview toolbar:** timecode (left, gray), play (center), Full / Ratio / fullscreen (right) — single row (CapCut #25). **No "CC" button** (removed v1.0.3, BUG-CF-027 — not visible on CapCut Web or desktop). **No floating white pill** above the preview (removed v1.0.4 — desktop has none; the pill is Web-only). Ratio button at preview top-left on Web; Vidora's Ratio menu is a direct child of the preview section (BUG-CF-029 fixed it being clipped). "Full" = computed cover zoom (BUG-CF-032 fixed a ~3 px gap). 1:1 ratio renders as a true square via a JS-fitted box (BUG-CF-030).
- **Selection overlay:** a div positioned in % from `selectedRect` (from `clipFrameRect`), with corner handles. Teal selection box.
- **Preview tools:** `previewTool: 'move'` (default) / other tools; `previewAxis` toggle; mask editing mode (`maskEditing`); drawing mode (`drawMode`, `drawColor: '#FFFFFF'`, `drawWidth: 4`, clamped 1–40).
- **Video pool:** a hidden pool of `<video>` elements (`videoPoolRef`) used for audio routing/sync via the audio engine. `sourceSizeFor` returns the render-pool video element's `videoWidth`/`videoHeight`, or undefined (hit-test then falls back to the full-frame aspect).

### 6.2 Render pipeline — `src/lib/renderFrame.ts` (741 lines), `src/lib/compositor.ts` (382 lines)

- **Working size:** preview renders at `WORKING_MAX_WIDTH = 960` px; export passes the real resolution via `opts.maxWidth`.
- **Composition order** (`renderTimelineFrame`): backgrounds first, then the base video/image clip (with transition-in), then text/sticker overlays bottom-to-top; caption overlay on top of everything. Tracks skipped if `hidden` or kind `audio`. A clip is visible iff `time >= clip.start && time < clip.start + clip.duration`. `primaryClip` = last visible clip; `baseClip` = last visible video/image clip (overlays sit ON the video instead of replacing it).
- **Empty preview:** plain dark canvas (`#000` fill) — "CapCut's empty preview is a plain dark canvas — no project-name / import-hint text drawn here" (v1.0.2, BUG-CF-019 fixed slate text being drawn; BUG-CF-003).
- **Null-frame fallback:** if a base clip exists but its frame could not be rendered, the code draws the clip NAME in gray 15 px text, centered. Clips whose video seek failed are listed in `skippedClips`.
- **Background (v1.0.15, BUG-CF-179):** `color` → fill; `gradient` → linear gradient from the two hex stops in `bg.gradient` (fallback `#7C3AED` → `#06B6D4`); `image` → full-frame draw; otherwise (default `'blur'`) → **blurred COVER background**: `blur(24px) brightness(0.6)`, base frame scaled to cover (clip position/scale intentionally NOT applied). If there is no base media clip, the primary frame is stretch-blurred the same way. *Before v1.0.15 the blur stretched a transparent contain-frame, so the side bars stayed pure black — the user caught this as part of the preview-strip report (v19).*
- **Per-clip render** (`renderClipFrame`, pipeline order): (1) source draw with transforms + CSS filters, (2) pixel effects, (2b) GLSL effects (WebGL2; on failure the frame is kept as-is), (2c) lens correction (12×12 tile mesh; `k = 0` is identity), (3) mask, (4) per-pixel chroma/LUT/adjustment/sharpen, (5) AI pixel ops + reframe/stabilisation.
- **Transforms** (`evaluateClipAt`): a **single uniform `scale`** (keyframed from `clip.scale`). Centre `cx = w/2 + ((positionX + animOffsetX)/100) × w`, same for `cy`; rotation in degrees; `globalAlpha = clamp(opacity × animOpacity, 0, 1)`. **`clip.scaleX` / `clip.scaleY` are IGNORED by the renderer** — the transform scales uniformly by `ev.scale × ev.animScale`, sign-flipped only by `flipH`/`flipV`. The clip stores `scaleX: 1`, `scaleY: 1`, `uniformScale: true`, but the compositor never reads them. **→ GAP-08.**
- **Crop:** `crop = clip.crop ?? { height: 1, width: 1, x: 0, y: 0 }`; source window `sx/sy/sW/sH` from the crop; drawn with `drawImage(source, sx, sy, sW, sH, -dw/2, -dh/2, dw, dh)`. Crop is set **only** from the PropertiesPanel crop controls — a fresh clip never has a crop (this ruled out crop as the cause of the v19 preview strip).
- **Seeking** (`seekVideoForFrame`): video element created muted, `playsInline`, `preload: 'auto'`, cached per clip id. All waits are **5000 ms**: `loadedmetadata`, `loadeddata` (required before reporting ready — first frame otherwise renders black, BUG-P8-004), `seeked`. Seek only if `|currentTime − target| > 0.05`; target clamped to `duration − 0.05`. Returns `videoWidth > 0 && readyState >= 2`.
- **Badges** (only when `showBadges`; preview passes true, export false): `REVERSED` (y=20, purple), `FREEZE FRAME` (y=38, cyan), `TRANSITION: <TYPE>` (y=56), `MASK: <SHAPE>` (y=74, appending " — click to add pen points" when mask editing); all 12 px sans-serif.
- **Text/sticker/background/drawing frame renderers:** text uses `canvasFontFor`, max width `w × 0.85`, line height `fontSize × lineSpacing`; sticker size `min(w,h) × 0.35 × scale…`; background uses cover scale `max(w/naturalWidth, h/naturalHeight)`; drawing strokes use `stroke.width × (w/960)`, round caps/joins.

### 6.3 First-content auto-seek (v1.0.15, BUG-CF-178)

- `findFirstContentTime(src, duration)` (`src/lib/media.ts`): returns the first time whose frame has content. Candidates `[0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8]` seconds; search window `min(duration, 8)`. A frame "has content" if more than half its pixels are brighter than black (`contentFraction > 0.5`; a narrow strip on black, ~0.21, does not count). Frames sampled on a 160×90 canvas; per-candidate seek timeout 2000 ms; `loadedmetadata` wait 5000 ms. Returns `0` when there is no source, duration ≤ 1, no candidate has content, or on any failure — **a genuinely dark video must NOT move the playhead**.
- `addMediaToTimeline` calls it for video clips longer than 1 s and moves the playhead only if the found time is > 0.5 s **and** the clip is still selected **and** the playhead is still over it and unmoved (within 0.5 s of the add-time playhead).
- *Why it exists:* the user's video v19 (her own recording, 2026-12-03) showed a dragged video as only a narrow strip on a black preview. Investigation proved the video's opening frames genuinely are a sidebar + black (a screen recording of CapCut loading) and Vidora faithfully showed frame 0; a synthetic black-opening video drew the strip at t=0 and the full square at t=3. The fix: show the first frame with content, and fill the side bars with blurred video (BUG-CF-179).

### 6.4 What the preview must do (checklist)

- [ ] A dragged-in video shows FULL on the preview (centered, correct aspect), not a strip.
- [ ] Side bars are filled with blurred video (CapCut look), not pure black.
- [ ] A video whose opening is black auto-seeks to its first content frame; a genuinely dark video does not move the playhead.
- [ ] Preview click selects the clicked element's clip; drag on the canvas moves it; empty space deselects.
- [ ] Fit/fill, Ratio, Full, and fullscreen all work; no CC button; no floating pill.
- [ ] Effects/filters/transitions show in the preview at the playhead (GAP-02/03 fixed in v1.0.16: effects and tools now apply as a segment, only within its span — not the whole clip).

---

## 7. Project model, save/recovery, import/export

### 7.1 Project document

- A project is a **JSON document** (`VidoraProject`, schema in `src/schema/project.ts`), non-destructive: edits never alter source media; the document references media by id/src.
- **Clips** carry: `id`, `name`, `type` (`video` | `audio` | `image` | `text` | `sticker` | `adjustment` | `background`), `trackId`, `start`, `duration`, `sourceStart`, `sourceDuration` (real media only), `speed` (0.1–100), `fit` (`fit` | `fill`), `scale` / `scaleX` / `scaleY` / `uniformScale`, `positionX` / `positionY`, `rotation`, `opacity`, `flipH` / `flipV`, `frozen`, `reversed`, `muted`, `volume`, `effects[]`, `keyframes[]`, `animationIn` / `animationOut` / `animationLoop`, `background` (`{ type: 'blur'|'color'|'gradient'|'image', color, gradient }`), `crop`, `chromaKey`, `eq`, `fadeIn` / `fadeOut`, `layoutMode` / `layoutSlot`, `mask`, `voice`, `ai*` fields (low-light, retouch, relight, bg-remove + threshold, stabilize + smooth/zoom, movement, optical flow, vocal mode), `audioRole`, `audioDetached`, `linkedClipId`, `mediaId`, `src`.
- **Tracks** carry: `id`, `kind`, `name`, `clips[]`, `coverSrc`, `hidden`, `locked`, `muted`, `solo`, `volume`.
- **Project** carries: `id`, `name`, `aspectRatio` (default `16:9`; `customRatio { width: 1920, height: 1080 }`), `resolution`, `fps` (default 30, clamped 1–120), `tracks[]`, `media[]`, `markers[]`, `createdAt`, `updatedAt`.
- **Unlimited undo/redo** in practice: undo stack capped at 100 entries (`applyProject` slices to the last 100); `undo()`/`redo()` restore parsed project JSON; drags push one entry per drag, not per pointer-move.
- **Autosave:** runs every 3 s while dirty; flushes on `beforeunload` / `pagehide`. Keys: `vidora.projects.v1`, `vidora.lastOpen.v1`, `vidora.autosave.<projectId>`, `vidora.settings.v1`. **Crash recovery:** `loadWithRecovery` restores the newest autosave when its `updatedAt` is newer than the saved project, with the notice `Recovered unsaved changes for "<name>" from autosave.` A ratio changed < 3 s before reload survives because autosave flushes on unload (BUG-CF-031). Corrupt/empty storage falls back to a sample project.
- **Project management:** create / rename (trimmed, 120 chars) / duplicate / delete / open; `openDashboard()` returns to Home.

### 7.2 Import / export

- **Import:** video, image, GIF, audio (see §4.1 for formats and probing). Images get duration 5 s.
- **Export** (`src/components/ExportPanel.tsx`, `src/lib/exportEngine.ts`, `src/lib/exporter.ts`, `src/lib/mediabunny`):
  - Formats: **MP4 (H.264 + AAC)**, **WebM (VP9/VP8 + Opus)**, **MOV (H.264 + AAC)**.
  - Resolutions: up to **2160 (3840×2160)** — the panel warns "4K renders a 3840×2160 canvas — slow on long projects. Use 1080p for a quick check." Default export size 1280×720 when no project.
  - Frame rates: selectable fps (options include 24–60); frame count = `ceil(duration × fps)`.
  - Quality: High / Recommended (and Fast in CapCut's menu — check Vidora's list).
  - Export tabs: `download` | `review` | `present` | `social` (`exportTab` in the store).
  - GIF export: 10 fps, max 320 px, first 30 s, no audio (panel note).
  - Export was verified end to end in v1.0.4 (an imported image clip exports to a real downloadable MP4 with a valid `ftyp` header); an empty project is blocked from exporting.
  - **CapCut's export (Web check, signed-in, 2026-11-23):** Share for review / Share as presentation / Share on social / Download; Download offers 360p–4K, quality High/Recommended/Fast, 24/25/30/50/60 fps, MP4/MOV. **Vidora matches the full list** (360p–4K, 24/25/30/50/60 fps, MP4/WebM/MOV, all three quality tiers — Phase 8 scope, delivered). **v1.0.21 (Phase 6):** the desktop app adds a native FFmpeg engine (libx264 + AAC, Save dialog, queue files persist on disk, MP3 audio-only); the web build keeps the mediabunny engine. **→ GAP-11:** options MATCH; desktop Export dialog itself never observed (ASSUMED).
  - **Export queue / export audio:** PARITY L-EXPORT-QUEUE and L-EXPORT-AUDIO are **ASSUMED** rows — verify whether a queue and separate audio export exist and match CapCut.
- **Captions export:** SRT / VTT (`exportCaptions`).
- **Cloud backup:** `.vidora` bundle (project JSON + media list; media files NOT inside) — see §3.10. Collaboration: comments (`addComment`, resolve), share (`shareWith`), present mode (`setPresentMode`), drawing overlay (`setDrawMode`, strokes), tracking points (`setTracking`, `addTrackPoint`).

### 7.3 AI library and generated media

- 100 AI music tracks, 100 AI SFX, 100 AI clips, 110 AI images (CC0 Vidora Originals; manifest `assets/ai-manifest.json` v0.7.0, generated 2026-11-23 by `python3 generation/render_all.py`, CPU-only). Files in `public/ai-library/` (510 files); extracted at build by `scripts/unzip-media.mjs`. `withBase` is idempotent (v1.0.6). Styles/scenes/families are derived from the manifest (sorted unique values). AI track/SFX/clip/image → `MediaItem` converters exist (`aiMusicToMediaItem` etc.); music/SFX are `audio/mpeg`; clips are `video/mp4` with poster thumbnails.
- **AI tools (15 K tools)** live in the inspector "Smart tools" sub-panel and Media → Generate. Their engines are **honest heuristics, not machine learning** (stated in the UI and in PARITY): background removal, vocal isolation, optical flow, stabilization (translation-only), upscale (resample + sharpen), and the 7 Filters Tools (§4.7). **→ GAP-09 (K rows).** The checker must verify each tool does what its label claims and that no label over-claims.

---

## 8. Desktop app and updater

### 8.1 Electron desktop app — `electron/main.cjs`, `electron/preload.cjs`, `scripts/make-icon.mjs`

- Main process serves `dist/` over a tiny localhost HTTP server on 127.0.0.1 (dynamic port — deliberate, so absolute asset paths, fetch, and media behave as in the browser). Window 1440×900, minimum 1024×640, no menu bar. `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; path-traversal guard + SPA fallback.
- Preload exposes only a read-only bridge: `vidoraDesktop { platform, isDesktop }` plus `updates.{ check, download, install, onEvent }` and `getVersion`. No other IPC.
- Icon is generated at build time from the Vidora logo (`scripts/make-icon.mjs` → `build/icon.ico` + `build/icon.png`; same art as `public/favicon.svg`).
- Installer: electron-builder, `appId: com.vidora.app`, `productName: Vidora`, artifact `Vidora-Setup-${version}.exe`, output `release/`, packaged files `dist/**`, `electron/**`, `package.json` only. NSIS: `oneClick: false`, `allowToChangeInstallationDirectory: true`, `createDesktopShortcut: true`, `createStartMenuShortcut: true`, `shortcutName: Vidora`.
- Build: `npm run dist:win` = make-icon + build + `electron-builder --win nsis`. The Windows build runs on GitHub Actions (`.github/workflows/build-exe.yml`, manual trigger only, `windows-latest`, Node 20, `npm ci`, `GH_TOKEN` + `--publish always`, job `permissions: contents: write`, upload step name `Vidora-Setup-<version>`, path `release/Vidora-Setup-*.exe`). **The workflow file cannot be pushed through the GitHub API (403) — it is edited through the GitHub website, and its artifact NAME must be bumped for each version.**
- The desktop app cannot be launched on this VM (no display; no NSIS/wine) — the real launch check is installing on the user's PC.

### 8.2 In-app updater — `src/lib/updater.ts`, `electron/main.cjs`, `src/components/UpdatesPanel.tsx`

- `electron-updater` 6.8.11, GitHub provider (`kingaamir022-sketch/vidora`, `releaseType: "release"`). **The feed is the published GitHub Release: it must be a real published release, not a draft — a draft is invisible to the updater.** The feed files are `latest.yml` + the EXE + `.blockmap` on the Release.
- `autoUpdater`: `autoDownload: false`; quiet startup check 5 s after load; notifies the user **only** when an update exists. IPC handlers `vidora:update-check` / `-download` / `-install`, all guarded by `app.isPackaged`.
- State machine (`updaterReducer`, 8 states): `idle` → `checking` → `up-to-date` | `available` → `downloading` (percent 0–100) → `downloaded` → (Restart to install) ; `error` / `unavailable` on failure. Status texts (exact): idle "You're on Vidora `<version>`."; checking "Checking for updates…"; up-to-date "You're up to date (v`<version>`)."; available "Update available: v`<version>`."; downloading "Downloading update… `<percent>`%"; downloaded "Update v`<version>` downloaded — restart Vidora to install it."; error "Update check failed: `<message>`"; unavailable "`<message>`" or "Updates work in the desktop app."
- Entry points: Help Center → **Updates** section (full UI); Menu → **Check for updates**; **"Update available" pill** in the editor TopBar and the Dashboard sidebar (only when an update exists). Web build degrades to an explanatory note, never crashes. The store holds **no** updater state — it lives only in `src/lib/updater.ts` and the preload bridge.

### 8.3 Version history (one line each — full detail in `CHANGELOG.md`)

| Version | Date | What changed |
|---|---|---|
| 0.1.0–0.9.0 | 2026-11-22–24 | Phases 0–8 built in order (shell, media, text/stickers/captions, audio, assets, AI library, AI tools, templates/export/cloud). |
| 1.0.0 | 2026-11-24 | Phase 9 closed: build pass, tests 308/308, audit 66/66, 0 open bugs. |
| 1.0.1 | 2026-11-25 | CapCut exact-match correction round, 114 diff items (A–Y); geometry, teal, tiles, templates; 8 files deleted. Tests 315/315. |
| 1.0.2 | 2026-11-25 | User-reported fix round D1–D16: 150% zoom geometry, preview header, Details rows, template hover, drag-drop + "+" apply, real thumbnails. Tests 355/355. |
| 1.0.3 | 2026-11-25 | Web-check follow-ups: "Pals" removed, Filters Tools direct-apply, square tiles, CC removed. Tests 364/364. |
| 1.0.4 | 2026-11-25 | Floating preview pill removed; Export end to end; Ratio menu fixed; desktop-size tiles. Tests 370/370. |
| 1.0.5 | 2026-11-26 | Black template cards fixed; preview fit (ResizeObserver); tab rail chevrons; Pro button restyled. Tests 376/376. |
| 1.0.6 | 2026-11-26 | AI Studio hero images fixed (double base path). Tests 377/377. |
| 1.0.7 | 2026-11-26 | Auto-fit every screen (fluid rail/panels/timeline/dialogs/sidebar). Tests 389/389. |
| 1.0.8 | 2026-11-26 | Tab rail never clips a label (scroll-snap + aligned chevron steps). Tests 419/419. |
| 1.0.9 | 2026-11-26 | Template hover preview sized to CapCut (1.25×, centered, clamped). Tests 427/427. |
| 1.0.10 | 2026-11-26 | Neighbour template titles stay readable under the hover popup (gap 28 px + inset 12 px). Tests 432/432. |
| 1.0.11 | 2026-12-02 | Windows desktop EXE (Electron wrapper, same app). Tests 444/444. |
| 1.0.12 | 2026-12-03 | Full-app CapCut-parity fix round + preview click-to-select and drag. Tests 469/469. |
| 1.0.13 | 2026-12-03 | In-app auto-update: Update Now inside the app. Tests 488/488. |
| 1.0.14 | 2026-12-03 | Video-driven parity round (7 CapCut videos, 92 fixes) + timeline trim fix (one edge at a time, extend back). Tests 595/595. |
| **1.0.15** | **2026-12-03** | **Home banner rebuilt to CapCut's measured size (21.4% height, dark "+" badge, one-way gradient) + dragged video shows full in the preview (first-content auto-seek, blurred-cover bars). Tests 606/606, Playwright 67/67.** |

---

## 9. KNOWN GAPS TO CHECK (work through this section item by item)

This is the section the master prompt exists for. Each item states: **what to check**, **what CapCut does** (with the evidence that proves it), **what Vidora does now** (with the file), and **how to verify it**. Mark each item MATCH, DIFF, ASSUMED, or INTENTIONAL-DIFF (§10). Items are ordered by importance — GAP-02 and GAP-03 are the user's own complaint; GAP-01, GAP-04, GAP-05 are the content complaint.

### GAP-01 — Effects CONTENT: Vidora's effect kinds vs CapCut's (user complaint: "content is not the same")

- **Check:** for each kind of effect CapCut has, does Vidora have an equivalent kind that looks and behaves the same?
- **CapCut:** Video effects with named looks (video v15: Planets Orbit, Thorn Frame, New Year Wrap, Sparkle Frame, Glass Collapse, Glass Fracture, Light Fall, Cross Pulse, Smoky Glitch, Cobweb zoom, Vignette flash, Halo Blur, Diamond zoom, White Flash, and more). Body effects are person-centred (Neon Figure, Sketch Border, Face Glitch, Clone variants, Groovy…, Mosaic…, Glowing lines, Lightning Eyes). Web check: Body rows are Favorites, Trending, Pro, Hits, Clone, Glowing lines, Stroke, Hallucination, Superpowers, Role, Mood. Effect tiles are photo/video thumbnails with a name below, Pro diamond top-left, download ↓ bottom-right.
- **Vidora now (v1.0.22, Phase 7):** 14 classic effects (CSS/pixel) + 138 GLSL effects in 6 categories (Colour 21, Light 28, Distort 27, Stylize 26, Retro 14, Motion 22) — all original names and shaders (`src/lib/effects.ts`, `src/lib/glslEffects.ts`). Pro is evidence-backed per tile from the live CapCut Web check 2026-12-05 (9 new items Pro: Whip Pan, Zoom Punch, Spotlight, Light Sweep, Figure Sketch, Echo Clone, Outline Pop + transitions Firework Spiral, Pixel Burst). The 12 Body effects are now mask-gated: real MediaPipe person segmentation (`src/lib/personMask.ts`) feeds `u_mask`/`u_maskOn` in the GLSL chain (`src/lib/glsl.ts`), so a Body effect shows only where the person is — in preview AND export (`src/lib/renderFrame.ts` awaits the mask per frame). Dual-row effects (Body + Video rows, 27 of them) stay whole-frame because the clip does not record which tab they came from.
- **Verify:** open CapCut's Effects tab and Vidora's side by side. List CapCut's categories and 10 named effects; find Vidora's nearest equivalent for each; compare the preview result on the same clip. Note any CapCut *kind* (e.g. clone-a-person, face-only glitch, light-leak style) with no Vidora equivalent.
- **Files:** `src/lib/effects.ts`, `src/lib/glslEffects.ts`, `src/lib/glsl.ts`, `src/components/EffectsPanel.tsx`.
- **Verdict guide:** names will differ by design (originality rule §1.3) — that is NOT a DIFF. A missing *kind* of effect, or an effect that looks wrong, IS a DIFF.
- **Verdict (v1.0.22): DIFF — narrowed further, not closed.** P1 is only partially verified in preview AND export: 7 effects sampled in preview (one per category + one Body approximation, per-pixel span gating) and 2 in a real exported MP4 (Teal Orange, Zoom Punch). The body-tracking sub-item is CLOSED in v1.0.22 (mask-gated Body effects, verified by the person-fixture probe + Playwright mask-gating checks); the content-kinds part remains (CapCut's named effects vs Vidora's originals).

### GAP-02 — Effects APPLY MODEL: marker segment vs whole clip (user complaint: "the work is not the same"; timeline differs from CapCut) — HIGH — **FIXED in v1.0.16, now MATCH**

- **Check:** how does an effect get onto the timeline, what does it attach to, and how long does it last?
- **CapCut (live Web check 2026-11-25, §2 and §5 — the strongest evidence in this document):** **single click on a tile did NOT apply**; there is **no + button on the tiles** (Web). **Dragging a tile onto the timeline clip added a small purple/blue segment/marker on the track ABOVE the clip at the playhead.** Clicking the segment selects it (teal outline); the right rail shows only "Basic", with a collapsed "Adjustments" header. **Backspace deletes the segment** (not the clip). The effect applies only for the segment's span. (Note: the user reported desktop CapCut HAS a "+" that applies. Desktop wins — the "+" stays in Vidora until desktop evidence says otherwise.)
- **Vidora now (v1.0.16):** drag-and-drop OR "+" creates a SEGMENT on an "Effects N" track above the target clip at the playhead (2 s by default, clamped to the clip's end — ASSUMED, no source observed the default length). The segment is a separate selectable object (teal outline, movable, resizable from both edges, Backspace deletes it, never the clip); the effect applies ONLY within the span, in preview AND export (verified by probing real exported MP4 frames). A plain tile click does NOT apply (§C.2) — it only selects/highlights the tile. The old whole-clip `clip.effects` array is kept for old projects (backward compat, no migration). Files: `src/schema/project.ts` (segment schema, track kind `effect`), `src/lib/timeline.ts` (segment ops + `SEGMENT_DEFAULT_DURATION`), `src/store/projectStore.ts` (`addEffectSegment`, `moveEffectSegment`, `trimEffectSegment`, `selectSegment`), `src/components/TimelineShell.tsx` (segment blocks + drag), `src/components/EffectsPanel.tsx`, `src/components/PropertiesPanel.tsx` (segment Basic panel), `src/lib/renderFrame.ts` (span gating). Verified: `audit/capcut-fix/v116/verify.mjs`, 336/336 checks at 5 sizes, 0 page errors. **Verdict: MATCH.** Remaining ASSUMED: the 2 s default length; whether CapCut's segment follows the clip on move/trim/split (Vidora's stays at its absolute span — verified for Vidora, unobserved for CapCut).
- **Verify:** in CapCut, drag "Swing" (or any Video effect) onto a clip and note: where the segment appears, how long it is, whether it can be moved/resized/deleted independently of the clip, and what the Basic panel shows. Then do the same in Vidora. Compare: (a) gesture needed (click vs drag vs +), (b) where the effect lives (segment vs clip), (c) its duration/scope, (d) how it is selected and deleted, (e) what the right panel shows.

### GAP-03 — Filters Tools APPLY MODEL: marker segment vs whole clip — HIGH — **FIXED in v1.0.16, now MATCH**

- **Check:** what happens when you click a Filters Tools item (Enhance, 4K, HD Upscale, Quality Restoration, Night-view Color, HD Cam 2, HD Pet)?
- **CapCut (Web check §3):** clicking one opened no dialog — **it applied directly: a small pill/marker appeared on a track above the clip at the playhead and the preview changed.** **Selecting the marker opens the right-hand Basic panel showing only an Intensity slider (100).** Some Tools tiles carry a Pro badge (e.g. 4K); clicking them did not open a paywall in that session.
- **Vidora now (v1.0.16):** click applies directly with no dialog and creates a marker segment on an "Effects N" track above the clip at the playhead (2 s default); selecting it opens the Basic panel showing ONLY an Intensity slider (`src/components/FiltersPanel.tsx`, `src/components/PropertiesPanel.tsx`, tool defs in `src/lib/effects.ts` `TOOL_EFFECT_DEFS`). The tool applies only within the segment's span. Verified: `audit/capcut-fix/v116/verify.mjs` (Tools click → segment at the playhead, Intensity-only Basic panel, at all 5 sizes). **Verdict: MATCH.** (The click behavior was already a MATCH before v1.0.16; the gap was only the marker segment and the scope, both now closed.)

### GAP-04 — Stickers CONTENT: Vidora's stickers vs CapCut's (user complaint: "content is not the same")

- **Check:** categories, tile art, and the GIPHY section.
- **CapCut (video v15; screenshot #22):** sub-nav Yours / Stickers (expanded) / Trending (selected) / Black Friday / Christmas / Vision Board (Pro) / Classic / NEW / Shapes; scrolled: Plog / Cyber / Stylish / Food / Pumpkin Spice (Pro) / Shapes / GIPHY (expanded). Tiles are 2-column **sticker images** (cats, flowers, butterflies, smiley faces, red arrow, red `SUBSCRIBE` button, skull…), Pro diamond top-left, download ↓ bottom-right. GIPHY expands to GIFs / Stickers, with its own "Search GIPHY" box; GIF tiles are photo/video thumbnails (people, dogs, cats); Sticker tiles are cut-out images.
- **Vidora now (v1.0.20, Phase 5):** SVG-drawn originals — 8 palettes × 49 bases (Faces, Arrows, Shapes, Badges, Speech, Nature, Celebration, Symbols, Animal Meme, Food; `src/data/stickers.json`, 392 tiles) — plus 24 REAL local GIFs in the GIPHY section (`public/gifs/`, decoded by `src/lib/gifDecoder.ts` via gifuct-js; search by name + tags; click adds an animated 3 s clip; download saves a real `.gif`). Sub-nav has a Favorites row (deliberate, BUG-CF-072). Pro diamond only on Pro items (BUG-CF-071); all new bases `pro: false`.
- **Verify:** list CapCut's sticker categories; check which exist in Vidora and which do not. Compare tile art (photo/cut-out vs SVG-drawn) and whether the *kinds* of stickers (animals, food, text buttons like SUBSCRIBE, seasonal) are covered. Check GIPHY: does Vidora's GIPHY section have GIFs *and* Stickers, with search?
- **Files:** `src/components/StickersPanel.tsx`, `src/lib/stickers.ts`, `src/lib/stickerAnim.ts`.
- **Verdict guide:** art style differs by design (originals) — not a DIFF by itself. A missing *category* or *kind* (e.g. no seasonal stickers, no GIPHY GIFs) IS a DIFF.
- **Verdict (v1.0.20): MATCH.** Every P1 item verified in preview AND export (`audit/capcut-fix/v120/verify.mjs`, 1428/1428 at 5 sizes, 0 page errors; `audit/capcut-fix/v120/export-extra.mjs`, 12/12): every sticker row's tile set matches data, every tile img loads, Animal Meme = exactly 6 animal bases; click AND drag apply as 3 s clips; inspector Scale/Position/Rotate apply; drag-to-move in preview changes Position X; GIPHY lists 24, search by name ("confetti"→1) and tag ("love"→4, "weather"→2); every GIF plays in preview (frame-exact snapshots at 0.25/0.5/0.75 s); GIF download = real GIF89a; 2 GIFs animate in real exported MP4s (Rolling Ball 54,252 B, Falling Snow 122,589 B) with export-vs-preview parity; a Cat sticker renders in a real exported MP4. Kinds covered: animals, food, text buttons (SUBSCRIBE et al.), seasonal. Remaining, recorded honestly: the skull kind is NOT copied (deliberate — skull imagery not reproduced); Free Fire is NOT added (licensed brand — INTENTIONAL-DIFF); the sticker apply model in CapCut was never observed (ASSUMED); all new items' Pro flags stay `pro: false` (Phase 9 re-check); GIPHY has GIFs only, no Stickers sub-section as CapCut shows.

### GAP-05 — Transitions CONTENT: Vidora's transitions vs CapCut's

- **Check:** transition kinds, names, thumbnails, and the apply rule.
- **CapCut:** categories Trending / Classic / NEW / Hits / B.Duck / Overlay / Light (desktop #25 rail; Web has 14 rows incl. Movement, 3D, Blur, Basic, Mask, Slide, Glitch, Distortion). Named transitions include Rainbow Gift, Crooked Slide, Mosaic Swap, Rotate Blocks, Cave Scroll, Liquid Mutation (v15); Overlay includes Christmas Wipe, Negative Blend, Smooth Spin, Snow Veil Wipe, Dissolve, Oil Ripple, Center Expand, Diagonal Flash, Dissolve II, Color Ghosting; Light includes Firework Spiral, Prism Flash, Stroke Wipe, Molten Rift, Glare, Emoji Burst, Neon Ring Grow, Neon Slash Wipe, Glowburst, Blue Flare Wipe. Tiles are photo thumbnails with names, Pro diamond top-left, download ↓ bottom-right. Clicking the tab first shows a "Loading..." spinner.
- **Vidora now (v1.0.19, Phase 4):** 95 original types in 12 categories + 'Trending' (Fade, Slide, Wipe, Shape, Pixel, Camera, Basic, Overlay, Light, Split, Distortion, Glitch, Blur, Social Media, MG, Mask, Trending — `src/lib/transitions.ts`, 60 draw patterns). CapCut's named Overlay list (all 10) and Light list (all 10) are covered; the 6 Trending named tiles are reuse-only with looks ASSUMED. Tiles are real photo thumbnails with the transition applied. **The apply rule MATCHES CapCut:** drag-and-drop between two consecutive clips only; otherwise a toast ("Transitions can only be added between 2 consecutive clips") and the panel banner ("Drag and drop a transition between two clips on the timeline"). (Note: the current UI shows the single-clip refusal as an inline note, not a toast — the v116-era toast text does not exist in the code; the refusal itself is what matters.)
- **Verify:** list CapCut's transition categories and 10 named transitions; find Vidora's nearest equivalent for each; compare the visual result at the cut. Verify the toast text, the banner text, a successful drop between two clips, and a refused drop (single clip / non-adjacent).
- **Files:** `src/components/TransitionsPanel.tsx`, `src/lib/transitions.ts`.
- **Verdict guide:** names differ by design. A missing *kind* (e.g. no overlay-style blend transitions, no light-style transitions) IS a DIFF. The apply rule should be MATCH — if it is not, that is a HIGH DIFF.
- **Verdict (v1.0.19): DIFF — narrowed, not closed.** P1 is only partially verified in preview AND export: all 29 new patterns applied between two clips + 11 families probed mid-transition in preview, and 2 transitions (Firework Spiral, RGB Split) blended in real exported MP4s. The 6 Trending named tiles are reuse-only (looks ASSUMED, never seen in motion).

### GAP-06 — Timeline marker segments as objects (generalizes GAP-02/03)

- **Check:** in CapCut, are effect/filter segments independent timeline objects? Can they be moved along the track, resized (changing their span), selected, and deleted with Backspace — independently of the clip underneath? Does moving/trimming the clip move/trim the segment with it, or does the segment stay?
- **CapCut evidence:** Web check §2/§5 (segment appears at the playhead on the track above the clip; click selects it with a teal outline; Backspace deletes it). Duration/resizing behavior was **not** observed — mark ASSUMED if you cannot observe it.
- **Vidora now:** no such objects exist. Effects/filters are properties of the clip.
- **Verify:** in CapCut, drag an effect onto a clip, then (a) click the segment, (b) drag the segment left/right, (c) drag its edges, (d) press Backspace, (e) move the underlying clip and see whether the segment follows. Report each.
- **Files (where a fix would belong):** `src/schema/project.ts` (a segment type would be added here), `src/components/TimelineShell.tsx` (segment rendering/selection/drag), `src/lib/timeline.ts` (segment move/resize/delete), `src/components/PreviewArea.tsx` (segment hit-testing), `src/lib/renderFrame.ts` (render only the segment's span).

### GAP-07 — Timeline: re-verify trim, split, and speed (regression check after the v1.0.14 fix)

- **Check:** the trim bug the user reported on 2026-12-03 (video v18) is fixed — but re-verify it from scratch, because it is the behavior she watches most closely.
- **CapCut (user's own words, 2026-12-03):** "Both sides are not at the same time. If I trim from the front, only the front trims; if from the back, only the back trims." Each edge trims independently, one side at a time.
- **Vidora now (v1.0.14, BUG-CF-169):** `trimClip` rewritten — start edge moves only the start (stops at `sourceStart = 0`), end edge moves only the end (capped at true source length, never the current duration); free clips uncapped. Verified by Playwright with real mouse drags at all 5 sizes (Violet Dusk 5.00 → 3.00 → 5.00 grows back → 7.00 past original → start-trim 6.00 → 7.00 back). Unit tests: `src/test/v114-trim.test.ts` (12 tests).
- **Verify:** on a template background clip (e.g. Bold Opening → Violet Dusk, 5 s): trim the end to 3 s, then drag the same edge back — it must grow to 5 s and beyond (7 s). Trim the start to 4 s, then drag it back to 5 s. Trim a real video clip past its source length — it must stop at the true length. Split a clip and trim both halves. Change speed to 2× and 0.5×, then trim.
- **Files:** `src/lib/timeline.ts` (`trimClip`, `isFreeClip`, `clipSourceLength`, `splitClipAt`, `setClipSpeed`), `src/components/TimelineShell.tsx` (trim handles), `src/store/projectStore.ts` (`trimSelected`).

### GAP-08 — Non-uniform scale does nothing (code defect, found while writing this document)

- **Check:** set a clip's horizontal and vertical scale independently (if the UI offers it) and see whether the preview changes.
- **CapCut:** verify whether CapCut offers separate width/height scaling for a clip, and what it does.
- **Vidora now (v1.0.23, FIXED):** `evaluateClipAt`
  (`src/lib/compositor.ts`) returns per-axis `scaleX`/`scaleY` — the
  keyframed `scale` times the clip's stored X/Y ratio — and all five
  render paths (video/image clip, text, sticker/GIF, background,
  drawing) plus preview hit-testing honour them in preview AND
  export. Uniform mode is byte-identical to v1.0.22. The stale panel
  note is removed.
- **Verify:** find every control that sets scaleX/scaleY (search the Details panel and Properties panel); set them to different values; check the preview. If no control sets them, the fields are dead state — say so.
- **Verdict (v1.0.23): MATCH.** `src/test/v123-scale.test.ts`
  (10 tests) + `audit/capcut-fix/v123/verify.mjs` (Playwright, 5
  sizes, real clicks: Uniform OFF, Scale X 200% / Scale Y 50% —
  preview stretches, hit-test follows, uniform unchanged, exported
  MP4 frame matches the preview). CapCut's OFF-state layout stays
  ASSUMED (toggle never observed OFF).
- **Files:** `src/lib/compositor.ts` (`renderClipFrame`, `evaluateClipAt`), `src/components/PropertiesPanel.tsx`, `src/store/projectStore.ts` (`baseClip`).

### GAP-09 — The 32 ASSUMED parity rows (each needs CapCut evidence or stays ASSUMED)

`docs/PARITY.md` scores **MATCH 59/91, ASSUMED 32/91**. These 32 rows are the ones no screenshot, video, or walkthrough ever showed. For each, either find CapCut evidence (and move it to MATCH or DIFF) or confirm it stays ASSUMED. The rows:

| Group | Rows | What to check |
|---|---|---|
| Audio (J) | J-BEAT ("Cut at beats"), J-VOICEOVER | Does CapCut cut at beats the same way? How does voiceover recording work? |
| Assets (N) | N-GLSL, N-FONTS, N-MUSIC, N-BACKGROUNDS, N-ASSETS | GLSL shader effects, font list, built-in music, background catalog, asset browser — compare kinds and counts against CapCut's. |
| AI tools (K) | K-STT, K-TTS, K-SMARTCUT, K-REFRAME, K-BGREMOVE, K-TRACK, K-STABILIZE, K-ENHANCE, K-MOVEMENT, K-OPTFLOW, K-VOCAL, K-HIGHLIGHTS, K-SCRIPT, K-UPSCALE, K-PROVIDERS | **The biggest ASSUMED group (14 rows).** Each K tool is an honest heuristic in Vidora, not ML. For each: what does CapCut's equivalent do, and does Vidora's do the same job? Check labels for over-claiming. Note: offline Vosk/Piper models are not served on the live site (K-STT/K-TTS report "models missing"). |
| Export/cloud (L) | L-EXPORT-QUEUE, L-EXPORT-AUDIO, L-TEMPLATES-SLOTS, L-CLOUD | Export queue, separate audio export, template media slots, cloud backup — do they exist in CapCut, and do they work the same? |
| Platform (M) | M-ACCESS, M-PERF, M-LENS, M-CI, M-DOCKER | Accessibility, performance/light theme, lens correction (Vidora's own — CapCut Web has none), CI, Docker (image never built on this VM). |

- **Files:** `docs/PARITY.md` (the matrix), `docs/behavior/<ID>.md` (behavior cards), `src/lib/` (the K-tool implementations), `Dockerfile`, `.github/workflows/ci.yml`.
- **How to verify:** for each row, read its behavior card, then find the CapCut equivalent (or confirm none exists). A row moves to MATCH only with CapCut evidence cited (screenshot/video number + timestamp).
- **Verdict (v1.0.25, match-all round):** the last DIFF and ASSUMED rows resolved by evidence, not guessing (user order 2026-12-08: same slot/flow/behaviour as CapCut, Vidora-original content). J-BEAT → MATCH (flow): markers stored per clip, dots on the waveform, Beats 1/Beats 2 density (P9's "sensitivity slider" was wrong — no desktop slider is proven), manual add/remove, snap targets. K-MOVEMENT → MATCH (flow): CapCut's dynamic/soft/zoom/shake + scale/rotation/distance. K-VOCAL → MATCH (flow): Audio → Basic → Vocal isolation → Keep vocal / Remove vocal (centre-channel engine; multi-stem not built). N-ASSETS, K-PROVIDERS, M-ACCESS, M-CI, M-DOCKER → INTENTIONAL-DIFF (no CapCut counterpart exists). Voiceover Volume 0–200 + Mute project built; true wipes + 13 per-letter text animations; all 30 backgrounds reachable; 10 GLSL shaders improved with original code. Template animations baked in (In/Out/Loop variety, slot transitions, GLSL effect segment). Accounts/subscription/owner added (M-AUTH, M-SUBS): local accounts, Free/Pro/Ultra, owner kingaamir022@gmail.com lifetime Ultra + owner panel, signed email-bound keys + Drive grants registry (Drive in place of a server; interfaces ready for a future server shift). New score: MATCH 84/100, ASSUMED 0/100, INTENTIONAL-DIFF 16/100, DIFF 0/100. Evidence: `docs/behavior/P10-MATCH.md`, `docs/behavior/P10-AUTH-TEMPLATES.md`.
- **Verdict (v1.0.24, Phase 9 — final audit):** 25 of the 32 rows resolved. MATCH (flow) 15: J-VOICEOVER (countdown + mic picker + play-during-record added), N-CAPTIONPRESETS (CapCut's apply-to-all is Vidora's default — one project-level style governs all cues), K-STT, K-TTS, K-SMARTCUT, K-REFRAME, K-BGREMOVE, K-TRACK, K-STABILIZE, K-ENHANCE, K-OPTFLOW, K-HIGHLIGHTS, K-SCRIPT, K-UPSCALE, L-TEMPLATES-SLOTS (CapCut Replace ≈ Vidora slot pickers). INTENTIONAL-DIFF 9: N-GLSL, N-FONTS, N-MUSIC, N-BACKGROUNDS (Vidora's own content by design — CapCut's proprietary assets cannot be shipped), L-EXPORT-QUEUE, L-EXPORT-AUDIO (Vidora extras), L-CLOUD (bundle-to-Drive by the user's no-server rule), M-PERF (light theme extra), M-LENS (CapCut Web has NO lens correction). DIFF 1: J-BEAT (detect + cut-at-beats works; no waveform beat markers, no sensitivity, no manual add — markers are a medium feature, not in this phase). Stays ASSUMED 7, each with a specific reason: N-ASSETS (build tooling, no reference behaviour), K-MOVEMENT and K-VOCAL (no CapCut flow found in the sources checked), K-PROVIDERS (no CapCut provider UI exists), M-ACCESS (no CapCut accessibility audit), M-CI (Vidora's own pipeline), M-DOCKER (image never built on this VM). New score: MATCH 81/98, ASSUMED 7/98, INTENTIONAL-DIFF 9/98, DIFF 1/98. Evidence: `docs/behavior/P9-AUDIT.md`.

### GAP-10 — Captions: auto-captions, translation, and drawing — UNKNOWN, never observed

- **Check:** auto-captions generation, caption translation, and any draw/pen tool.
- **CapCut evidence:** none. The PARITY header records: I-CAPTION-AUTO and I-TRANSCRIPT resolved to ASSUMED on Web evidence; **H-DRAW and I-TRANSLATE stay UNKNOWN — no draw/pen tool or translation UI was found in any check.** (Vidora HAS a draw mode — `drawMode`, `drawColor`, `drawWidth`, `addDrawingStroke` in the store — but no CapCut reference for it was ever observed.)
- **Vidora now:** caption cues, 23 styles, SRT/VTT import/export, transcript generation, cue translation, TTS narration (§4.8).
- **Verify:** in CapCut, generate auto-captions on a clip and compare the result (accuracy, styling, timing) with Vidora's. Find any translate-captions UI. Find any draw/pen tool. If none exists in CapCut, Vidora's draw mode is an extra — say so.
- **Files:** `src/components/CaptionsPanel.tsx`, `src/lib/captions.ts`, `src/lib/tts.ts`, `src/store/projectStore.ts` (caption + draw actions).

### GAP-11 — Export options vs CapCut

- **Check:** export formats, resolutions, frame rates, and quality settings.
- **CapCut (Web check, signed-in, 2026-11-23):** Share for review / Share as presentation / Share on social / Download. Download offers 360p–4K, quality High/Recommended/Fast, 24/25/30/50/60 fps, MP4/MOV.
- **Vidora now:** MP4 (H.264 + AAC), WebM (VP9/VP8 + Opus), MOV (H.264 + AAC); resolutions 360p–4K (3840×2160, with a slowness warning); fps 24/25/30/50/60; quality High/Recommended/Fast; export tabs download/review/present/social; GIF export (10 fps, max 320 px, first 30 s, no audio). Export verified end to end (v1.0.4, real MP4 with valid `ftyp`).
- **Verdict (v1.0.21): MATCH (options) — native engine added.** The option set already matched CapCut's list exactly (25/50 fps, 2K, quality "Fast", MOV all present since Phase 8). Phase 6 adds a native FFmpeg engine for the desktop app only: MP4/MOV via libx264 + AAC (CRF 18/23/28 + preset slow/medium/veryfast), real Save dialog, queue jobs that persist on disk with "Show in folder", MP3 audio-only (libmp3lame 192k). The web build is unchanged (mediabunny; no MP3 option, no native badge). The desktop Export dialog itself was never observed, so the native internals stay ASSUMED. Verified: unit + real-ffmpeg integration tests (MP4/MOV/MP3 probed with ffprobe) + Playwright v121 verify at 5 sizes.
- **Files:** `src/components/ExportPanel.tsx`, `src/components/ExportMenu.tsx`, `src/lib/exportEngine.ts`, `src/lib/exporter.ts`, `src/lib/nativeExport.ts`, `src/lib/exportQueue.ts`, `electron/ffmpegArgs.cjs`, `electron/main.cjs`, `electron/preload.cjs`.
- **Verify:** list Vidora's exact export options (open the Export panel and write down every choice) and compare with CapCut's list above. Note missing items (25/50 fps? 2K? quality "Fast"? MOV present?). Check the export actually downloads and plays.
- **Files:** `src/components/ExportPanel.tsx`, `src/components/ExportMenu.tsx`, `src/lib/exportEngine.ts`, `src/lib/exporter.ts`.

### GAP-12 — Templates: content and "Use template" flow vs CapCut

- **Check:** template kinds, and what happens after "Use template".
- **CapCut:** real video templates with view counts and clip counts; hovering shows the enlarged preview with "Use template" + "Edit more" (screenshot #06); "Use template" opens the video editor with the template applied.
- **Vidora now (v1.0.20, Phase 5):** 60 original templates (§4.10); hover popup 1.25× with both buttons; "Use template" builds a NEW project (never overwrites); slots become "▶ `<label>`" placeholder clips filled from chosen media; 22-item nav (For you + 21 rows), zero row-less templates.
- **Verify:** pick 5 CapCut templates (different categories) and find Vidora's nearest equivalent. Click "Use template" in both: does the editor open with the template's clips, text, and animations applied and fully editable? (User's locked rule: "'Use template' must open the video editor exactly as in CapCut, with the original animations applied and fully editable.") Check slot replacement with your own media.
- **Files:** `src/components/home/TemplatesPage.tsx`, `src/components/TemplatesPanel.tsx`, `src/lib/templates.ts`, `src/lib/templateHover.ts`.
- **Verdict (v1.0.20): MATCH.** Every P1 item verified in preview AND export (`audit/capcut-fix/v120/verify.mjs`, 1428/1428 at 5 sizes, 0 page errors; `audit/capcut-fix/v120/export-extra.mjs`, 12/12): every new template builds a valid project via "Use template"; slot fill works (fitness-challenge + imported media); unfilled slot → "▶ Pitch clip" placeholder; Outro 6 + Promo 7 listed under their rows; a Logo Reveal Spin template build renders in a real exported MP4 with export-vs-preview parity. Remaining, recorded honestly: view counts NOT added (never invent counts — INTENTIONAL-DIFF); template Pro flags ASSUMED (all new `pro: false`); 4 Promo templates sit below CapCut's observed 10 s Promo floor (flash-sale, event-invite, launch-teaser 8 s; coupon-promo 6 s) — durations intentionally NOT changed.
- **Verdict (v1.0.24, Phase 9):** L-TEMPLATES-SLOTS → MATCH (flow) — CapCut's Replace is documented (right-click clip → Replace with a file from the device; "Clip to be replaced" overlay) and Vidora's slot pickers do the same job. The 4 Promo templates below CapCut's 10 s floor are FIXED in this phase — flash-sale, event-invite, launch-teaser, coupon-promo are now 10 s, items scaled proportionally (see `docs/behavior/P9-AUDIT.md`). Template Pro flags: product-launch stays pro=true (v120 observed no Pro only on the first 6 Outro/Promo tiles — cannot prove it wrong; Vidora templates are originals, no name match).

### GAP-13 — Text tab: presets and animations vs CapCut

- **Check:** text presets, fonts, animations (in/out/loop), and on-canvas text editing.
- **CapCut:** video v03 (Text tab), v09 (Animation — In). Text editing on canvas, caption generation results, and animation Out/Combo sub-tabs were **not shown** in the 10 videos (VIDEOS-2026-11-25 "NOT shown" list) — mark ASSUMED where you cannot observe them.
- **Vidora now (v1.0.20, Phase 5):** 78 text presets in 10 categories (new 3D / Seasonal / Textures / Handwritten), styles, keyframes, in/out/loop animations (§4.3); animation tabs confirmed "In"/"Out"/"Loop" by the live CapCut Web check 2026-12-05.
- **Verify:** add the same text in both apps; compare presets, fonts, and animation options; edit text directly on the canvas in both.
- **Files:** `src/components/TextPanel.tsx`, `src/lib/text.ts`, `src/lib/fonts.ts`.
- **Verdict (v1.0.20): MATCH.** Every P1 item verified in preview AND export (`audit/capcut-fix/v120/verify.mjs`, 1428/1428 at 5 sizes, 0 page errors; `audit/capcut-fix/v120/export-extra.mjs`, 12/12): every spec preset (30) applies as a 3 s clip + renders its style, keeping content (localStorage proof: content stayed "EXTRUDED", fill became Chrome Bevel's #E5E7EB); an Extruded Block text clip renders in a real exported MP4 with export-vs-preview parity; animation tabs exactly "In"/"Out"/"Loop" (P5-TX-ANIM ASSUMED → MATCH). Remaining, recorded honestly: preset art is original by design; no `pro` field on presets (ASSUMED, Phase 9); on-canvas text editing was already MATCH per its row.
- **Verdict (v1.0.24, Phase 9):** N-CAPTIONPRESETS → MATCH (flow) — CapCut HAS caption styles + "Apply to all captions"; Vidora's one project-level style governing all cues IS apply-to-all by default. The ~70 named "In" animations are mapped in `docs/behavior/P9-ANIM.md`: 12 CapCut names map confidently to existing Vidora kinds (Slide Right → slide-right, Zoom In → zoom-in, Bounce In → bounce, Dissolve → fade, Spin In → spin, Spring → elastic, Glitch family → jitter, and more); Wipe Right/Up need clip-path support (top DIFF item with a fix plan); the ~58 per-letter/particle/glitter names (Magnetic Gather, Letter Assembly, Karaoke, Brush Write, Gold Dust Sweep…) need a per-letter animation engine Vidora lacks — DIFF, recorded with the fix plan. No new animation kinds added in this phase. Text preset Pro: still no `pro` field — CapCut presets DO carry Pro per-tile but the tile names are unreadable (image-only), so no individual fix is possible; recorded honestly.

### GAP-14 — Audio: mixer, beat cut, voiceover vs CapCut

- **Check:** mixer controls, "Cut at beats", voiceover.
- **CapCut:** Audio tab was covered in the 2026-11-23 live check (WEB-CHECK-2026-11-23, Audio + Text tabs); J-BEAT was re-scoped in v1.0.1. Re-verify against current CapCut.
- **Vidora now:** mixer, detach audio, normalize, voiceover clips, split at times (§4.2).
- **Files:** `src/components/AudioPanel.tsx`, `src/lib/audio.ts`, `src/lib/audioEngine.ts`.
- **Verdict (v1.0.24, Phase 9):** J-VOICEOVER → MATCH (flow) — CapCut's voiceover flow is documented (timeline mic icon → Input device, Volume 0–200, Echo reduction / Mute project / Enhance voice, 3 s countdown, record while the video plays → clip at the playhead); Vidora now matches it with the 3 s countdown, microphone picker, playback during recording, and echo/noise suppression on by default (volume slider and Mute-project toggle NOT built — recorded sub-gap). J-BEAT → DIFF — CapCut's beat flow is documented (Auto Beat → markers on the waveform → align cuts; sensitivity slider; manual add); Vidora detects beats and cuts at them but shows no waveform markers, no sensitivity, no manual add. See `docs/behavior/P9-AUDIT.md` and `docs/behavior/P9-VOICEOVER.md`.

### GAP-15 — AI avatar vs CapCut

- **Check:** avatar kinds, the two-step flow, video translator, dialogue scene.
- **CapCut:** video v04/v05 (Choose avatar, Video translator, AI dialogue scene), v11/v12 (AI avatar tab).
- **Vidora now:** "① Choose avatar — ② Add speech"; 24 original portrait tiles; Avatar library / Photo to avatar / Fashion model / Video translator / AI dialogue scene (§4.11).
- **Verify:** compare avatar kinds and the flow step by step; try the video translator and the dialogue scene in both.
- **Files:** `src/components/AIAvatarPanel.tsx`, `src/lib/avatars.ts`.

### GAP-16 — Home: first-run vs steady-state

- **Check:** which Home does a new user see, and which does a returning user see?
- **CapCut:** v14 is the FIRST-RUN variant (onboarding splash + "Manage software updates" popup + "+ New project" ~60% width + promo card); v13 is the steady-state Home (dark top + light below). The choice of v13 as the current Home is recorded in VIDEOS-2026-12-03 ("THE HOME DECISION").
- **Vidora now:** one Home (v13 structure) + first-run splash (v14 elements).
- **Verify:** in CapCut, note exactly what a first-run Home shows vs a steady-state Home, and compare with Vidora's (fresh profile vs returning).
- **Files:** `src/components/Dashboard.tsx`, `src/components/home/HomeDialogs.tsx`.

### GAP-17 — Details panel fields vs CapCut

- **Check:** every row in the right inspector.
- **CapCut (#04/#06):** Name / Path / Imported media ("Stay in original location") / Arrange layers ("Turned on", text) / Proxy ("Turned off", text) / Aspect ratio ("Original") / Resolution ("Adapted") / Modify (GRAY).
- **Vidora now:** same rows (fixed v1.0.2; info icons removed v1.0.12, BUG-CF-070).
- **Verify:** select the same clip in both apps and compare every row, label, value, and control — including Animation, Adjust, AI stylez, and Video — Basic (video v09).
- **Files:** `src/components/PropertiesPanel.tsx`, `src/components/ColorPanel.tsx`, `src/components/MaskPanel.tsx`, `src/components/KeyframesPanel.tsx`.

### GAP-18 — Preview toolbar vs CapCut

- **Check:** every button around the preview.
- **CapCut:** preview header "Player-Timeline 01"; bottom bar single row (timecode left gray, play center, Full/Ratio/fullscreen right); **no CC button**; **no floating pill** on desktop (the pill is Web-only).
- **Vidora now:** same single-row bottom bar; Ratio menu (fixed v1.0.4); Full (cover zoom); no CC button (removed v1.0.3); no floating pill (removed v1.0.4).
- **Verify:** compare the toolbar button by button at 100% and 150% zoom.
- **Files:** `src/components/PreviewArea.tsx`, `src/components/TopBar.tsx`.

### GAP-19 — Offline AI models are missing on the live site (known limit — confirm it is still true and still labelled)

- **Check:** AI captions and narration on the live site.
- **Vidora now (v1.0.22, Phase 7):** offline Vosk (speech-to-text) and Piper (text-to-speech) models are **not served from GitHub Pages**. AI captions/narration on the live site report "models missing". This is a known standing limit, not a bug — but the checker should confirm the message is clear and truthful, and check whether the desktop app (which can bundle the models) behaves differently. **Desktop app: CLOSED in v1.0.22** — the Vosk model and the Piper binary + voice are downloaded at build time by the EXE workflow into `ai-models/` and shipped via extraResources; the Captions and AI Tools panels render real Vosk/Piper results there (`electron/aiEngines.cjs`, `electron/main.cjs` `vidora:ai-*` IPC, `src/lib/aiEngines.ts`). The live site still reports the engines missing — that part of the gap stays, honestly labelled.
- **Files:** `src/lib/captions.ts`, `src/lib/tts.ts`, `tools/models/` (not shipped).

### GAP-20 — 150% zoom geometry (the user's zoom — check everything at 150%)

- **Check:** the whole app at 150% browser zoom (CSS 1280×720) and at 1366×768, 1280×720, 1024×768.
- **Why:** the user works at 150% zoom. Past bugs found only at 150% include: tab rail showing 6 tabs + "Cap" (CF-050), hover popup pushed up ~93 px (CF-059), Transitions placeholder truncated (CF-052), tiles too wide (CF-057), template grid dropping to 4 columns (CF-058). All were fixed — but any new feature must be re-checked at 150%.
- **Verify:** at 150%, open every tab, hover a template, drag a clip, open every dialog. No clipped labels, no off-screen buttons, no black cards.
- **Known accepted minors (do NOT report as new bugs):** at 1024 CSS px the Transitions placeholder still truncates (panel ~200 px wide) and tiles collapse to one wide column — both by the v1.0.7 container-query design; the rail shows 6 whole tabs at 1024; the Templates grid shows 4 columns at 1024.

### GAP-21 — The user's unnamed "another one"

- The user said on 2026-12-03 that there is one more problem besides the timeline difference, but did not name it. **Ask her what it is** (or find it while checking). Do not guess. If you find a problem that does not fit GAP-01…GAP-20, add it here as GAP-21 with the same format (CapCut behavior, Vidora behavior, file, how to verify).

### GAP-22 — Document/code inconsistencies to fix (found while writing this document)

- **(a)** `src/lib/templates.ts` header comment says "25 templates" but the catalog contains **46** entries. Fix the comment (and check whether any other count in docs is stale).
- **(b)** `~/MEMORY.md` calls Vidora's 11th tab "AI Tools"; the code (`src/store/projectStore.ts` `LEFT_TABS`) says **AI avatar**. The code is right; fix the note.
- **(c)** Sunset Intro's orange sun renders as an ellipse on the 9:16 card (shape is 24%×24%) — recorded as a polish item in `docs/CAPCUT-FIX-2026-11-25.md`, not a bug. Verify whether it still renders that way and whether CapCut's equivalent is a circle.
- **(d)** `docs/BUGS.md` statuses: most items are FIXED; CF-028 is a probe artifact, CF-034 is "not a bug", CF-060/CF-072 are "NOT A BUG", CF-048/CF-065 are VERIFIED, CF-143 (Timeline toolbar) is RECORD. The checker should read those entries before re-reporting them.

### GAP-23 — The decision the checker must help make: segment model or whole-clip model?

- **The question:** should Vidora adopt CapCut's marker-segment model for effects and filter tools (GAP-02/03/06), or keep applying them to the whole clip?
- **What to weigh:** (1) What the user actually does — does she apply effects to part of a clip or to whole clips? (2) What breaks if segments are added (trim/split/speed interactions, export, undo)? (3) Whether a hybrid works (e.g. whole-clip by default, segment when dragged to a time range).
- **Report:** a clear recommendation with reasons, not just "CapCut does X". The builder will implement what the user decides.

---

## 10. How to check and how to report

### 10.1 Checking method (follow this order)

1. **Set up side by side:** open CapCut desktop on one screen (or one half) and Vidora on the other — the live site (https://kingaamir022-sketch.github.io/vidora/) or the installed app (v1.0.15). Use **1920×1080 at 100%** first, then **150% zoom** (the user's zoom), then 1366×768 and 1024×768.
2. **Work through §9 top to bottom.** For each GAP item, do the action in CapCut first, then in Vidora, and write the verdict.
3. **Then work through §3 and §4 screen by screen** for anything §9 does not cover. For every button: click it (or drag it) and confirm the work happens.
4. **Do not trust a single screenshot.** If something looks wrong, interact with it — hover, click, drag, undo — before reporting it. (Past probe artifacts: the "missing Edit more button" was a probe artifact, not a bug; the "small preview" was 150% zoom geometry, not a bug.)
5. **Record evidence:** for each DIFF, note the CapCut screenshot/video number + timestamp (or your own screenshot), the Vidora screen, and the exact steps to reproduce.

### 10.2 Report format (use this exact format — the builder will work from it)

For each finding, write:

```
ID: GAP-xx (or NEW-01, NEW-02… for findings outside §9)
Title: <short title>
Verdict: DIFF / MATCH / ASSUMED / INTENTIONAL-DIFF
Severity: HIGH (blocks the user's work) / MEDIUM (wrong or missing, workaround exists) / LOW (polish)
CapCut: <what CapCut does — with evidence: screenshot # / video + timestamp>
Vidora now: <what Vidora does — with file + line if known>
Steps to reproduce: <1. … 2. … 3. …>
Fix belongs in: <file path(s)>
```

Also include at the end:

- **A one-page summary:** what is MATCH overall, the top 5 DIFFs by severity, and the GAP-23 recommendation (segment model or whole-clip model, with reasons).
- **A list of everything you could not check** (e.g. no CapCut account, a feature behind a paywall) — marked ASSUMED, with what evidence would settle it.

### 10.3 After the report comes back (for the builder)

1. For each DIFF, fix it in the named file — one fix at a time, checking side by side against CapCut.
2. Add or update the regression test for the fix (`src/test/`), and update `docs/BUGS.md` (new BUG-CF-xxx entry) and `docs/PARITY.md` (row status).
3. Verify: `npx tsc --noEmit` clean, `npm run build` passes, `npm test` all green, Playwright verify at 5 sizes (1920×1080, 150% = CSS 1280×720, 1366×768, 1280×720, 1024×768) with 0 page errors.
4. Bump the version (`package.json`, `src/lib/updater.ts` `APP_VERSION`, HelpCenter "What's new", `audit/run-audit-phase9.mjs`), build the delta manifest, push to GitHub, update the EXE workflow, run the EXE build, publish the Release, save the EXE to Drive, live-check the site — then report to the user in short plain language with the single next step.
5. **Never publish a version with known-unverified items.** Nothing counts until the user confirms it on her own screen.

---

## 11. Appendices

### 11.1 Evidence index — CapCut reference material (in `docs/reference/capcut/`)

**30 desktop screenshots (1920×1080, 2026-11-22–23):**

| # | File | Shows |
|---|---|---|
| 01 | `01-desktop-environment-check.png` | Desktop environment check |
| 02 | `02-home-terms-dialog.png` | Home terms dialog |
| 03 | `03-home-updates-dialog.png` | Home updates dialog |
| 04 | `04-editor-empty-project.png` | Editor, empty project — **the layout reference** (rail, panels, timeline) |
| 05 | `05-templates-grid.png` | Templates grid |
| 06 | `06-template-preview-popup.png` | Template hover popup — **the hover reference** |
| 07 | `07-video-studio-seedance.png` | Video Studio |
| 08 | `08-my-projects-showroom.png` | My projects + Showroom (light Home) |
| 09 | `09-inspiration-trending.png` | Inspiration, trending |
| 10 | `10-design-studio.png` | Design Studio |
| 11 | `11-design-studio-inspiration.png` | Design Studio inspiration |
| 12 | `12-ai-promo-carousel.png` | AI promo carousel |
| 13 | `13-dreamina-create.png` | Dreamina (Create with AI) |
| 14 | `14-dreamina-hot-templates.png` | Dreamina hot templates |
| 15 | `15-dreamina-canvas.png` | Dreamina canvas |
| 16 | `16-pippit-ai.png` | Pippit AI (Marketing tools) |
| 17 | `17-library-empty.png` | Library, empty state |
| 18 | `18-spaces-media.png` | Spaces, media |
| 19 | `19-editor-media-import.png` | Editor, Media import |
| 20 | `20-editor-media-yours.png` | Editor, Media yours |
| 21 | `21-editor-media-generate.png` | Editor, Media generate |
| 22 | `22-editor-stickers.png` | Editor, Stickers |
| 23 | `23-editor-effects-video.png` | Editor, Effects — Video |
| 24 | `24-editor-effects-body.png` | Editor, Effects — Body |
| 25 | `25-editor-transitions.png` | Editor, Transitions — **the transitions reference** |
| 26 | `26-editor-captions.png` | Editor, Captions |
| 27 | `27-editor-filters.png` | Editor, Filters — **the filters reference** |
| 28 | `28-editor-adjustment.png` | Editor, Adjustment |
| 29 | `29-editor-templates.png` | Editor, Templates |
| 30 | `30-editor-ai-avatar.png` | Editor, AI avatar |

**17 CapCut screen-recording videos** (frames extracted with ffmpeg, `fps=1/5`, 640 w, in `docs/reference/capcut/videos-2026-11-25/v01–v10/` and `videos-2026-12-03/v11–v17/`; analyses in `VIDEOS-2026-11-25.md` and `VIDEOS-2026-12-03.md`):

| Video | Length | What it shows |
|---|---|---|
| v01 | 8.6 s | Pro upsell popup |
| v02 | 118 s | Home screen and Templates page |
| v03 | 107 s | Editor tour: Text, Captions (auto captions, auto lyrics, add captions), Stickers, Effects (Video + Body), Transitions, Filters, Adjustment, Templates |
| v04 | 70 s | AI avatar tab (Choose avatar, Video translator, AI dialogue scene) |
| v05 | 73 s | AI dialogue scene, Body effects, Media tab, Details panel |
| v06 | 4.6 s | Details panel |
| v07 | 85 s | Home, Video Studio, Design Studio, loading screens |
| v08 | 116 s | More tools, Library (Generated assets, Elements, empty state), Spaces, Home |
| v09 | 92 s | Clip inspector: Animation — In, Adjust — Basic, AI stylez — Style / AI effects, Video — Basic |
| v10 | 50 s | Home and update check |
| v11 | 101.8 s | Editor: Filters, Details panel, Adjustment, Adjust panel, Templates, AI avatar |
| v12 | 10.5 s | AI avatar + Adjust HSL side by side |
| v13 | 101.1 s | **Home screen, dark (steady-state) — the Home reference** |
| v14 | 176.8 s | Home, FIRST-RUN variant (onboarding splash, "Manage software updates" popup) |
| v15 | 133.6 s | Editor: Stickers, Effects, Transitions, Filters — **the content reference for GAP-01/04/05** |
| v16 | 117.3 s | Home sidebar (full order, scrolls), loading screen, Dreamina AI, Marketing tools → Pippit AI |
| v17 | 138.6 s | Templates, Video Studio, Design Studio, Create with AI |
| v18 | 31.7 s | **The user's own Vidora recording — the trim bug** (fixed v1.0.14) |
| v19 | 16.6 s | **The user's own Vidora recording — the preview strip** (fixed v1.0.15) |

**CapCut Web checks (signed-in, cloud browser):** `WEB-CHECK-2026-11-22.md` (first live check, resolved 9 of 10 ASSUMED items), `WEB-CHECK-2026-11-23.md` (Audio + Text tabs; Export signed-in), `FULL-WALKTHROUGH-2026-11-23.md` (home, Library, all 11 tabs, top bar, preview, timeline toolbar + right-click menu, right inspector, shortcuts dialog), `WEB-CHECK-2026-11-25.md` (Body effects, Filters Tools, Transitions categories, tiles and applying — **the apply-gesture reference for GAP-02/03**).

**What the videos do NOT show** (VIDEOS-2026-11-25 "NOT shown" list): Export dialog, Share/Menu contents, Import file picker, editor Audio tab, Animation Out/Combo sub-tabs, Adjust HSL/Curves/Color wheel/Mask, Video Remove BG/Mask/Retouch, text editing on canvas, caption generation results, timeline editing operations, applying effects/stickers/transitions/filters/animations (only browsed), Use template flow, the six Home AI tools, Create project flow, exact timeline toolbar icon mapping. Items in this list stay ASSUMED until observed.

**Privacy note:** the screenshots and videos show a signed-in CapCut account name/ID, space name, local paths, and media filenames. None of that is recorded in this document or in `docs/` or memory. Do not copy it into your report.

### 11.2 File index — where everything lives

**App code (`~/workspace/vidora/`):**

| Area | Files |
|---|---|
| Entry / config | `package.json` (version, scripts, electron-builder), `vite.config.*`, `src/index.css` (theme, `.tpl-grid-5`, container queries), `src/main.tsx` |
| Store | `src/store/projectStore.ts` (1,792 lines — state, all actions, autosave, undo/redo) |
| Schema | `src/schema/project.ts` (project/clip/track types) |
| Editor shell | `src/components/TopBar.tsx`, `LeftTabs.tsx`, `PanelShell.tsx`, `TimelineShell.tsx`, `PreviewArea.tsx`, `PropertiesPanel.tsx` |
| Panels | `MediaBrowser.tsx`, `AudioPanel.tsx`, `TextPanel.tsx`, `StickersPanel.tsx`, `EffectsPanel.tsx`, `TransitionsPanel.tsx`, `CaptionsPanel.tsx`, `FiltersPanel.tsx`, `AdjustmentPanel.tsx`, `TemplatesPanel.tsx`, `AIAvatarPanel.tsx`, `AIToolsPanel.tsx`, `ColorPanel.tsx`, `MaskPanel.tsx`, `KeyframesPanel.tsx`, `TemplateThumb.tsx` |
| Dashboard | `Dashboard.tsx`, `home/TemplatesPage.tsx`, `home/AIStudios.tsx`, `home/LibraryPage.tsx`, `home/MoreToolsPage.tsx`, `home/SpacesPage.tsx`, `home/HomeDialogs.tsx` |
| Dialogs/menus | `HelpCenter.tsx`, `UpdatesPanel.tsx`, `SettingsDialog.tsx`, `ExportPanel.tsx`, `ExportMenu.tsx`, `ShortcutsPanel.tsx`, `FeatureUsageDialog.tsx`, `ScopesPanel.tsx`, `PlaceholderPanel.tsx` |
| Render | `src/lib/renderFrame.ts`, `compositor.ts`, `glsl.ts`, `glslEffects.ts`, `previewHitTest.ts`, `panelDrag.ts`, `tabRail.ts`, `templateHover.ts` |
| Media/data | `src/lib/media.ts`, `mediaCache.ts`, `effects.ts`, `transitions.ts`, `stickers.ts`, `stickerAnim.ts`, `templates.ts`, `backgrounds.ts`, `skills.ts`, `aiLibrary.ts`, `aiGenerate.ts`, `aiTools.ts`, `aiProviders.ts`, `avatars.ts`, `fonts.ts`, `text.ts`, `captions.ts`, `tts.ts`, `audio.ts`, `audioEngine.ts`, `voices.ts`, `lut.ts`, `lutImport.ts`, `lens.ts`, `masks.ts`, `keyframes.ts`, `color.ts`, `scopes.ts`, `tileThumbs.ts`, `assetLibrary.ts`, `adjustmentPresets.ts` |
| Timeline | `src/lib/timeline.ts` |
| Project services | `src/lib/exportEngine.ts`, `exporter.ts`, `exportQueue.ts`, `cloudBackup.ts`, `collab.ts`, `share.ts`, `shortcuts.ts`, `i18n.ts` |
| Desktop/updater | `electron/main.cjs`, `electron/preload.cjs`, `scripts/make-icon.mjs`, `scripts/unzip-media.mjs`, `src/lib/updater.ts` |
| Tests | `src/test/` (49 files, 606 tests in v1.0.15) |
| Audits | `audit/run-audit-phase9.mjs` (version expectation), `audit/capcut-fix/v101–v115/` (per-round verify scripts + screenshots) |

**Docs (`~/workspace/vidora/docs/`):**

| File | Contents |
|---|---|
| `MASTER-PROMPT.md` | This document. |
| `PARITY.md` | Parity matrix, 91 rows: MATCH 59, ASSUMED 32, INTENTIONAL-DIFF 0. |
| `BUGS.md` | Correction loop log: BUG-CF-001…180 (178 items; CF-082 and CF-104 never used; Open: none). |
| `CAPCUT-FIX-2026-11-25.md` | Fix log per version (v1.0.1–v1.0.15). |
| `INTENTIONAL_DIFFS.md` | Deliberate differences (currently 0 rows). |
| `behavior/<ID>.md` | Behavior cards per feature (Rule 12). |
| `reference/capcut/` | 30 screenshots, 17 videos + frames, 3 Web checks, walkthrough, analyses. |
| `reference/capcut/videos-2026-12-03/ADDITIONAL-VIDEOS.md` | v14–v17 notes, v18 trim bug, v19 preview strip, Home banner measurements. |

**Release pipeline:** GitHub repo `kingaamir022-sketch/vidora` (branch `main`); GitHub Pages serves the site; `.github/workflows/build-exe.yml` builds the Windows EXE (website-edited, artifact name bumped per version); GitHub Releases publish the EXE + `latest.yml` (the updater feed); Google Drive folder `All softwares / Vidora` holds the version zips and EXEs (archive; old versions are never deleted).

### 11.3 Traceability and limits of this document

- Every number, name, and behavior in §0–§8 was read from the code or docs listed in §11.2 on 2026-12-03 (v1.0.15). If a claim lacks a file reference, treat it as unverified and say so in your report.
- Known limits (stated honestly): offline Vosk/Piper models are not served on the live site (§4.8, GAP-19); the Docker image was never built on this VM; Pro subscription is structure only (nothing is charged); several AI tools are honest heuristics, not ML (§7.3); the desktop app cannot be launched on a Linux VM — the real launch check is installing on the user's PC.
- This document describes v1.0.15. When the next version ships, update §0 (version), §8.3 (history), §9 (close fixed gaps, add new ones), and the counts in §4 (catalog sizes change).

---

*End of Vidora MASTER PROMPT v1.0 (2026-12-03, against v1.0.15).*
