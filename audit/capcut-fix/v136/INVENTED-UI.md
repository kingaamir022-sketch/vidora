# Vexora v1.0.35 — Invented-UI audit (nothing invented; only CapCut clone)

Date: 2026-12-13 · READ-ONLY audit, no app code edited.
Scope: `src/components/**`, `src/lib/**` (user-visible strings, buttons,
sections/panels, flows). `src/data/*.json` is cited only where `src/lib`
loads it into the UI (template/effect/filter/sticker names).
Evidence cross-checked: `docs/reference/capcut/README.md` (screenshots
01–30), `VIDEOS-2026-11-25.md`, `VIDEOS-2026-12-03.md`,
`WEB-CHECK-2026-11-22/23/25.md`, `FULL-WALKTHROUGH-2026-11-23.md`, plus
`docs/INTENTIONAL_DIFFS.md` for the legal rule.

## How to read this

- **Recommendation** is one of: `remove` · `align to evidence label` ·
  `keep as name/logo/content original per legal rule` ·
  `NEEDS USER SCREENSHOT` (no evidence either way — do not guess).
- "Invented" = present in Vexora, absent from every evidence file, or
  wording that contradicts an evidence label. Absence from evidence is
  not proof CapCut lacks it (Export dialog, Settings window, Menu
  contents, Audio tab and login were never captured) — those rows say
  NEEDS USER SCREENSHOT instead of remove where the slot itself is
  evidenced.
- **Conflict warning:** several items below were built under earlier
  explicit user orders (accounts/Ultra/owner panel, Drive-as-server,
  "7 videos per effect" template volume, honest-limit labels). They are
  still invented vs CapCut, so they are listed; removing them reverses
  those orders and needs the user's say-so, not a silent delete.
- Not listed: things that match evidence (11-tab rail order, Captions
  nav Favorites/Trending/Classic/NEW/Hits/Word, Transitions nav,
  Text rail, Details rows, timeline context-menu core order, Export
  menu Download/Share for review/Share as presentation/Share on
  social, "Drag material here and start to create", "Player-Timeline
  01", "Auto saved: HH:MM:SS").

---

## A. Extra buttons / sections / panels with no CapCut evidence

| # | Item | File | Why invented | Recommendation |
|---|---|---|---|---|
| A1 | Whole "AI tools" overlay panel (AI Captions, Narration, Smart Cut, Background Removal, Camera Tracking, Stabilize, Enhance, AI movement, Optical Flow, Vocal isolation + stems, Auto Highlights, Script-to-Video, Upscale to 4K, AI Providers) opened from Edit with AI / Smart tools rows | `src/components/AIToolsPanel.tsx`, `src/App.tsx:303-309`, `src/lib/aiTools.ts`, `src/lib/aiProviders.ts`, `src/lib/stems.ts` | CapCut evidence has Smart-tools rows and Edit with AI, but no such panel, no stem separation, no script-to-video, no highlights, no providers section anywhere | remove (keep only the evidenced Smart-tools rows; each row's own sub-panel = NEEDS USER SCREENSHOT) |
| A2 | Scopes section: Histogram / Waveform (luma) / Vectorscope + Capture frame scopes | `src/components/ScopesPanel.tsx`, `src/components/ColorPanel.tsx:534`, `src/lib/scopes.ts` | No scopes in any screenshot/video/web check | remove |
| A3 | Color wheel tab contents: Lift/Gamma/Gain wheels, drag instructions, blue slider | `src/components/ColorPanel.tsx:44-49,643-757` | Tab label "Color wheel" is evidenced (VIDEOS-2026-11-25 NOT-SHOWN list) but never opened; WEB-CHECK-2026-11-22 found NO colour wheels in CapCut Web; Lift/Gamma/Gain is our design | NEEDS USER SCREENSHOT |
| A4 | Adjust extras: "Cleanup" section, Lens correction slider, dead Eyedropper button, LUT name/strength rows, "Reset all adjustments" | `src/components/ColorPanel.tsx:358-549` | Adjust Basic/HSL/Curves/Mask evidenced; none of these rows are | remove (Eyedropper also dead — see C9) |
| A5 | Keyframe graph editor panel (graph, time/value fields, Easing, In dur/Out dur) + Alt+K | `src/components/KeyframesPanel.tsx`, `src/components/PropertiesPanel.tsx:1211,1683`, `src/lib/keyframes.ts` | Evidence shows only keyframe diamond buttons in inspector; no graph panel | NEEDS USER SCREENSHOT |
| A6 | Mask extras: Chroma key (Enable/Tolerance/Smoothness), Picture-in-picture / split-screen, Background Colour/Gradient/Image (from media)/Image URL, Custom pen points, Heart/Star shapes | `src/components/MaskPanel.tsx` | Mask row + shapes evidenced; FULL-WALKTHROUGH: "no UI found: draw/pen tool"; chroma/PiP/background rows unevidenced | remove pen + Image URL; NEEDS USER SCREENSHOT for chroma/PiP/background |
| A7 | Inspector extras: Align left/center/right/top/middle/bottom, Flip vertical, "Crop (0–1)" numeric section, Chroma key + Remove background + Enhance sections inside Basic, "Project settings" editor in Details, Reset buttons per row | `src/components/PropertiesPanel.tsx:495,1178-1292` | Inspector Basic/Background/Smart tools/Audio/Animation/Speed evidenced with named rows; these are not among them | remove align/flip-vertical/crop-numeric; NEEDS USER SCREENSHOT for the rest |
| A8 | Timeline markers: Add marker (M), Markers list dialog, clip markers, marker rename/colour/delete menus, review-comment dots on ruler | `src/components/TimelineShell.tsx:960-965,1375-1429,1502`, `src/lib/collab.ts` | WEB-CHECK-2026-11-22: NO markers in CapCut Web; INTENTIONAL_DIFFS says "No markers… (removed in v1.0.1)" yet they are back | remove |
| A9 | Group / Ungroup / Make compound clip / Break apart / Open compound / compound timeline tabs ("Main timeline", "Editing inside the compound…") | `src/components/TimelineShell.tsx:859-872,1881-1932` | WEB-CHECK-2026-11-22: NO group/compound in CapCut Web; INTENTIONAL_DIFFS says removed in v1.0.1 | remove |
| A10 | Track-header extras: Lock, Hide, Solo, track cover set/clear, track volume slider, rename, resize height, Track options menu (Move up/down, Download track, Clear cover, Delete track, Order, Snap audio to video, Select all/none, Close gap, Paste here) | `src/components/TimelineShell.tsx:1127-1274,1634-1975` | Evidence track header = mute + link only (FULL-WALKTHROUGH, README #04) | remove |
| A11 | Timeline toolbar extras: Select mode (A) / Split mode (B) letter buttons, Ripple toggle + Ripple delete, Main track magnet (P), Linkage (~), Collapse timeline panel, Add-track/Select dropdown menus | `src/components/TimelineShell.tsx:879-1062` | Evidenced toolbar: add track, select, undo, redo, split, delete, freeze, voiceover, snap/magnet, zoom (+ web: reverse/crop/flip/transcript/split scene/create from reference/download clip, Attach, Preview axis). A/B modes, ripple, P/~ toggles are ours | remove |
| A12 | Clip context-menu extras beyond evidence list: Ripple delete, Download (whole timeline), Arrange/Link to clip below/Unlink, Group/Ungroup/compound items, Add marker here, Close gap, Paste here | `src/components/TimelineShell.tsx:1763-1975` | Evidence menu is a fixed list (Split…Add overlay); these items are not in it | remove |
| A13 | Preview extras: Thirds grid + Safe zones overlay menu, Overlay layout / Picture in picture / Duplicate as overlay, "Add overlay" floating button, shuttle (J/K/L) badge, Fill/Fit preview buttons | `src/components/PreviewArea.tsx:896-1127` | FULL-WALKTHROUGH: "No dedicated safe-zone toggle was found"; floating toolbar = Edit with AI, Crop, Auto reframe, CC, Smart tools, "…". PiP label was illegible in videos ("Edit in PiP"?) | remove grid/safe-zones/shuttle; NEEDS USER SCREENSHOT for PiP |
| A14 | Audio "Tools" section: beat markers (density, Add beat markers, Cut at beats, Clear beats, Add beat at playhead, Remove nearest beat) + Open mixer | `src/components/AudioPanel.tsx:580-773` (Tools ~line 710) | Audio tab never captured on desktop; web Audio = Music/Sound effects only. No beat tools evidenced | NEEDS USER SCREENSHOT (desktop Audio tab) |
| A15 | Voiceover recorder extras: Microphone picker, Voiceover volume, Mute project while recording, Enhance voice toggle | `src/components/AudioPanel.tsx:599-701` | Voiceover button evidenced; recorder panel contents never captured | NEEDS USER SCREENSHOT |
| A16 | Audio sections "AI music" / "AI sound effects" + "Your imported audio" heading | `src/components/AudioPanel.tsx:533-594` | Web Audio sub-tabs are Music / Sound effects; AI sections unevidenced | NEEDS USER SCREENSHOT |
| A17 | Captions extras: Bilingual captions second language, Text-to-speech section (voice/rate/pitch/Add narration clip), AI font prompt + Generate font style, Remove filler words, Import SRT/VTT + Export SRT/VTT buttons, Download sample ⭳ per style, cue list with Seek/Split cue/Delete, "Generate from selected clip audio" | `src/components/CaptionsPanel.tsx` | Evidence: Auto captions, Templates, Auto lyrics, Manual captions, Upload caption file, Generate/Delete. TTS lives elsewhere in CapCut (home/Magic tools), not in Captions; bilingual/filler/AI-font/export-SRT unevidenced | remove bilingual/AI-font/filler/download-sample; NEEDS USER SCREENSHOT for TTS-in-Captions and SRT export |
| A18 | Media extras: folders (+ Folder, All media), "Backgrounds" section (30 procedural backgrounds), "AI clips"/"AI images" library sections, model picker + Results count in Generate | `src/components/MediaBrowser.tsx:102,379-699`, `src/lib/aiLibrary.ts`, `src/lib/backgrounds.ts` | Evidence Media = Import/Media/Timeline/Subprojects + Yours/Generate/Spaces/Library/Dreamina. No folders, no Backgrounds, no AI-clips section. Generate prompt+count+model IS evidenced (#21) but our model names are invented (see B8) | remove folders/Backgrounds/AI-clips sections |
| A19 | Adjustment extras: "Save current as preset", preset name field, Refresh presets, LUT import (.cube/.3dl) + LUT intensity + Clear LUT, "Select a clip…" hint copy | `src/components/AdjustmentPanel.tsx` | Evidence #28: Add adjustment, Yours / Brand presets / LUT, one preset card. Save/import/intensity UI never captured | NEEDS USER SCREENSHOT |
| A20 | Tile extras: "Applied filter"/"Applied effects" sections, Filter intensity, Download as .cube, Clear filter, Download preview still (PNG) on effect/transition tiles, Transition Direction (Right/Left/Down) | `src/components/FiltersPanel.tsx`, `src/components/EffectsPanel.tsx`, `src/components/TransitionsPanel.tsx` | Tiles evidenced with name + download + Pro badge; applied-sections and still-download are ours | remove download-still/.cube; NEEDS USER SCREENSHOT for intensity/direction |
| A21 | Export extras: "More export kinds" (Audio only WAV/MP3, Animated GIF, Image sequence PNG, Cover frame PNG + Time), Export queue list, range export, Custom resolution Width/Height, Audio bitrate, Include audio mix checkbox, review comments (Your name/Write a note/Add comment/Shared with), Download review package (.vidora), Present now, Download presentation page (.html), Copy caption | `src/components/ExportPanel.tsx:287-666`, `src/lib/exportQueue.ts`, `src/lib/cloudBackup.ts`, `src/lib/share.ts` | Desktop Export never captured; web Download = Resolution/Quality/Frame rate/Format only. Queue/comments/packages/presentation are ours | NEEDS USER SCREENSHOT for kinds/queue; remove comments/.vidora package/presentation page |
| A22 | Settings Performance + Project tabs and most rows: Preview mode/Quality/Performance, Use proxy files, Proxy resolution, Speed up hardware encoding/decoding, Auto-render, Audio buffer size, Default frame rate/resolution, Autosave interval options, Cache size (entries), Left-handed mouse, Reset to defaults | `src/components/SettingsDialog.tsx:11-26,220-490` | File itself admits: "The Settings window itself was NEVER opened… tab layout and option sets are ASSUMED". Evidenced only: General, Language, Theme, Input preferences, Automatic updates | NEEDS USER SCREENSHOT (whole Settings window) |
| A23 | Shortcuts rebinding ("Click a shortcut, then press the new key combination") + Reset to defaults, and extra bindings J/K/L shuttle, A/B modes, V deactivate, M marker, P magnet, ~ linkage, Shift+Delete ripple, Ctrl+G/Alt+Shift+G group/compound, I/O range, Shift+X/Alt+X | `src/components/ShortcutsPanel.tsx`, `src/lib/shortcuts.ts` | Evidence shortcut list is fixed (FULL-WALKTHROUGH) and explicitly has NO marker/duplicate shortcut; rebinding UI unevidenced | remove extra bindings; NEEDS USER SCREENSHOT for rebinding |
| A24 | Feature usage dialog contents: counts of AI avatar clips / AI-generated media / Effects / Transitions / Caption cues / Text clips | `src/components/FeatureUsageDialog.tsx` | Evidence: Feature usage = Pro/Commercial tabs showing which Pro/commercial features the project uses. Our count list is invented | align to evidence label (Pro/Commercial tabs) |
| A25 | Home extras: rotating promo cards "Try Vexora Voice / New voices. More tones." and "Try Marketing Studio / Create ads that sell", Invite friends "New" badge, sidebar "Update available" entry, project search + "No projects match", "Original Vexora templates — open one to start editing." | `src/components/Dashboard.tsx:538-640,760-990` | Evidence promo slot = "Try Seedance 2.5 / Generate 4K videos" only; no Voice/Marketing cards, no New badge, no sidebar update entry | remove Voice/Marketing cards + badge + update entry; keep one promo slot (original content) |
| A26 | More tools page: subtitle "Seven AI tools — pick one to start.", emoji tile icons, "AI fashion model" tile routing to Design Studio | `src/components/home/MoreToolsPage.tsx` | 7 tiles evidenced (v14); subtitle/emoji/routing are ours; fashion model is an AI-avatar entry in evidence (#30), not Design Studio | remove subtitle; align tile destination to evidence (AI avatar tab) |
| A27 | AI studios extra pages/sections: Drama Studio, Influencer Studio, Motion Studio pages with invented taglines, notifications/offers popovers, news ticker, "Hometown Canvas Challenge / Music Night Poster Challenge / Photo to Motion Challenge", Skills categories (Productivity/Marketing/Education/Filmmaking/Lifestyle) | `src/components/home/AIStudios.tsx`, `src/lib/skills.ts` | Dreamina left-nav names evidenced (#13) but page contents, challenges, ticker, offers, skill taxonomy are ours | remove ticker/offers/challenges; NEEDS USER SCREENSHOT for studio page contents |
| A28 | Spaces extras: Backup section + "Download .vidora backup", storage-estimate wording, Brand kit item types (Text presets/Music styles…) as implemented | `src/components/home/SpacesPage.tsx`, `src/lib/cloudBackup.ts` | Evidence Spaces = meter, Space/Brand kit tabs, Upload/new folder/sort/Trash/search, Auto upload folder, media grid. No backup/.vidora | remove backup section |
| A29 | Library extras: Elements groups, "Your generated assets live on this computer." info bar | `src/components/home/LibraryPage.tsx:279` | Evidence info bar: "Your generated assets sync across CapCut web, mobile, and desktop."; Elements filters All/Characters/Locations/Props/Styles/Others (web) | align to evidence label where slot exists; NEEDS USER SCREENSHOT for desktop Elements |
| A30 | Templates extras: Source filter (All/Curated/Generated), "Choose media" slot picker + "Your media for each clip", "Used ✓" state, clip/duration option values (1 / 2–3 / 4+, Under 15s / 15–30s / Over 30s; home: Up to 5s/10s/Over 10s) | `src/components/TemplatesPanel.tsx:58-374`, `src/components/home/TemplatesPage.tsx` | Evidence filters = Orientation/Clips/Duration "No limit"; option values and Source filter/slot picker never captured | remove Source filter; NEEDS USER SCREENSHOT for option values + slot flow |
| A31 | Top-bar Menu contents: New project, Open dashboard, Shortcuts, Settings, Help, Check for updates, Feature usage, Task bar/Sidebar/Timeline toggles in one flat menu; "Show task bar" recovery bar; layout icon buttons (Hide sidebar/Hide timeline); Update available pill | `src/components/TopBar.tsx:90-234` | Menu dropdown never opened in evidence; web "…" menu has Feature usage/Task bar/Sidebar/Help/Settings. Timeline toggle, Open dashboard, Check for updates, pill, layout icons unevidenced | NEEDS USER SCREENSHOT (Menu + "…" contents) |
| A32 | Text extras: Loop animation section (kind + duration), "All Vexora styles are original designs, safe for commercial use." | `src/components/TextPanel.tsx:145-320` | Text rail evidenced; loop-animation controls never captured | NEEDS USER SCREENSHOT; remove legal-claim sentence |
| A33 | AI avatar extras: "Talk or sing / React" modes, Source language/Translate to, Dialogue mode fields, "Create a new avatar from a prompt" flow, Join Pro voice gate | `src/components/AIAvatarPanel.tsx` | Evidence: 1 Choose avatar → 2 Add speech; Avatar library/Photo to avatar/Fashion model/Video translator/AI dialogue scene; My avatars/Trending/Marketing. Modes/translate fields unevidenced | NEEDS USER SCREENSHOT |

## B. Our wording / labels where CapCut wording differs or is unknown

| # | Item | File | Why invented | Recommendation |
|---|---|---|---|---|
| B1 | "Included in this build — nothing is charged." on every ◆ Pro badge; Pro dialog "Pro features are included in this build. Nothing is charged." | `src/components/PanelShell.tsx:331`, `TopBar.tsx`, `ColorPanel.tsx`, `TextPanel.tsx`, `TemplatesPage.tsx`, `SpacesPage.tsx`, `AIAvatarPanel.tsx` | CapCut evidence is the opposite: "Join Pro", "Unlock for Rs200", Pro upsell popup (v01) | align to evidence label (Join Pro / Unlock…) or NEEDS USER SCREENSHOT for exact upsell copy |
| B2 | Tagline "Create. Cut. Shine." (Help About, Home footer, package description) | `src/components/HelpCenter.tsx`, `Dashboard.tsx:983` | Invented brand line; not name/logo | remove |
| B3 | Model names/versions "Vexora Video 2.5", "Vexora Video Mini", "Vexora Image 2.0 / Image 2", "Vexora Voice 1.5", "Vexora Ads", "Make 4K videos with Vexora Video 2.5", "Brainstorm with AI" | `src/components/home/AIStudios.tsx`, `Dashboard.tsx`, `MediaBrowser.tsx` | Mirrors evidenced Seedance 2.5/Seedream/GPT Image 2 slots with invented version numbers implying real models | keep as name/logo/content original per legal rule for the slot name only; remove fake version numbers + 4K claim |
| B4 | "Local generation…", "Local · no credits", "no credits, nothing to buy", "Hot templates, made on this computer", "Generating locally on this computer…" | `src/components/home/AIStudios.tsx` (many) | Honest-limit copy with no CapCut counterpart; CapCut shows credits balance/Buy credits | remove (or keep only if user reaffirms honest-label rule over clone rule) |
| B5 | "Vexora Originals — Music/Sound effects. Synthesized in your browser. Original sounds, free to use in your videos." + "100 original AI tracks…" | `src/components/AudioPanel.tsx:533-550` | Invented section name + explanatory copy | align to evidence label (Music / Sound effects, Recommended/Categories) |
| B6 | Search placeholders "People are searching avatars / text styles / videos" | `AIAvatarPanel.tsx`, `TextPanel.tsx`, `MediaBrowser.tsx` | Pattern is evidenced but with specific terms (Basic, hdr 4k, follow, Retro, pull in); our terms invented | NEEDS USER SCREENSHOT per tab |
| B7 | "Browser storage (this computer)" / "Projects are stored in this browser on this computer" in Details Path row | `src/components/PropertiesPanel.tsx:415` | Evidence Path = real project folder path | align to evidence label (real path) |
| B8 | Generate model picker entries + "Describe your image and how many results to generate (1–10)" reused for video/dialogue | `src/components/MediaBrowser.tsx:390-699`, `src/lib/aiGenerate.ts` | Prompt wording evidenced for image only (#21); model list invented | NEEDS USER SCREENSHOT |
| B9 | British spellings "Colour", "favourite"-style copy vs evidence "Color adjustment", "Background color", "Favorites" | `ColorPanel.tsx`, `MaskPanel.tsx`, `PropertiesPanel.tsx` | Evidence uses US spelling | align to evidence label |
| B10 | Sticker nav: Christmas, Vision Board, Plog, Cyber, Stylish, Food, Pumpkin Spice (and missing Yours/Stickers) | `src/components/StickersPanel.tsx:47` | Evidence #22: Yours, Stickers, Trending, Black Friday, Classic, NEW, Animal Meme, Free Fire, Shapes | align to evidence label (Free Fire = brand, use original equivalent in same slot) |
| B11 | Effects nav: New Year, Motion, Light, Edits; Body nav missing Hits (and web Hallucination/Superpowers/Role/Mood); Black Friday missing from Video nav | `src/components/EffectsPanel.tsx:119-120` | Desktop #23: Trending, Black Friday, Classic, Magic cutout, NEW, Hits; Body #24: Trending, Pro, Hits, Clone, Glowing lines, Stroke | align to evidence label (desktop wins over web) |
| B12 | Filters nav: Christmas added; order …Landscape, Mono, Portrait | `src/components/FiltersPanel.tsx:80` | Evidence #27: Featured, NEW, Hits, Life, Landscape, Portrait, Mono | align to evidence label |
| B13 | Editor Templates nav adds Intro, Outro, Promo, Gaming, Fitness, Business, Christmas, Celebration; missing Relationship, Friendship, Family | `src/components/TemplatesPanel.tsx:28` | Desktop chips #05/#29: For you, Pro, Daily life, Selfie, Velocity, AI, Lyrics, Relationship, Friendship, Family, Meme, School life, Travel, Anniversary, Fashion, Sports, Motivation | align to evidence label |
| B14 | Audio categories Ambient/Electronic/Pop/Rock/Cinematic/Lo-Fi/Dance/World + SFX Interface/Whoosh/Bell/Impact/Magic; voice-changer names Deep Voice/Bright Voice/Radio Booth/Telephone/Cave Echo/Robot/Warm Studio | `src/lib/audio.ts:193-200,374-906` | Category/preset names never captured (desktop Audio unopened); web voice names are CapCut content | NEEDS USER SCREENSHOT; names themselves = keep as content original per legal rule |
| B15 | Stale/dead i18n strings: 'tab.aiTools': 'AI Tools', 'common.skip': 'Skip tour', 'settings.showTour', 'auth.readOnly' ("signed in as Customer — read-only. Ask the Owner…"), 'dashboard.backups' | `src/lib/i18n.ts:130-189` | Leftover invented concepts (tour, Customer role, Backups); tab is AI avatar in evidence | remove |
| B16 | Explanatory "honest" copy throughout: "(Phase 9)", "(Phase 7)", "needs the desktop app with FFmpeg — on the web, WAV only", "Manual tracking points — automatic detection is not in this build", "tools/transcribe.py still works too", script paths in UI | `ExportPanel.tsx`, `PropertiesPanel.tsx:687`, `AIToolsPanel.tsx:276-1259`, `CaptionsPanel.tsx:335-429` | Internal phase/script language leaking into UI; no CapCut counterpart | remove |
| B17 | "Untitled Project" default name; "Vexora is closed" + Go back screen; "Welcome to Vexora / Get started with our professional and AI-powered video editor" | `TopBar.tsx`, `Dashboard.tsx:384-640` | Evidence project names are date-like ("1123 (1)"); closed/welcome screens unevidenced | NEEDS USER SCREENSHOT |
| B18 | Environment-check rows (Graphics (WebGL effects), Local storage, Vexora version, Storage space, Desktop app) + "Checking your computer / A quick first-run check…" | `src/components/home/HomeDialogs.tsx:286-335` | Evidence #01: "Environment testing — Your computer can run CapCut smoothly" + Confirm only | align to evidence label |
| B19 | Terms/Privacy summary copy ("your projects, media and account stay on this computer…") | `src/components/home/HomeDialogs.tsx:125-185` | Evidence #02: Terms dialog with Agree and continue / Disagree and close; body text never captured | NEEDS USER SCREENSHOT |
| B20 | Invite dialog copy (copy live-site link) | `src/components/home/HomeDialogs.tsx:198-230` | Invite friends entry evidenced; dialog never opened | NEEDS USER SCREENSHOT |

## C. Demo / placeholder / fake / coming-soon behaviour

| # | Item | File | Why invented | Recommendation |
|---|---|---|---|---|
| C1 | "Coming soon" sign-in: Continue with Google/TikTok/Facebook/Apple buttons that only show "sign-in needs a server — coming soon" | `src/components/AuthDialog.tsx:143,262-278` | Fake flow; login screen never captured in evidence | remove buttons until real; NEEDS USER SCREENSHOT for login layout/order (file admits order ASSUMED) |
| C2 | Phone "Demo code shown below — there is no SMS server yet" + code displayed in-app | `src/components/AuthDialog.tsx:311-321`, `src/lib/auth.ts:585-618` | Demo behaviour labelled as such | remove |
| C3 | QR sign-in same-PC only + "cross-device QR is coming soon" copy | `src/components/AuthDialog.tsx:361` | Half-fake flow | remove copy; NEEDS USER SCREENSHOT |
| C4 | Plan cards Free/Pro/Ultra with invented feature lists, "Free forever", "Included in this build · access key", access-key redeem (VIDORA-…), Drive grants registry paste-JSON flow | `src/components/AuthDialog.tsx:480-523`, `src/lib/auth.ts`, `src/components/OwnerPanel.tsx` | CapCut evidence: Join Pro / Unlock for Rs200; no Ultra tier, no access keys, no Drive registry. (Ultra/owner were user-ordered — see conflict warning) | remove vs clone rule; keep only on explicit user reaffirmation |
| C5 | Disabled "Free Schedule" + "Scheduling needs a connected account — not available yet."; Share-on-social that only prepares a file + caption | `src/components/ExportMenu.tsx:97-99`, `ExportPanel.tsx:639-668` | Evidence lists Free Schedule as a real destination; ours is a dead end | remove disabled item + copy |
| C6 | AI generation is procedural: 3-second clips, painted artwork, synth music, while UI says Video Studio/Design Studio/Make 4K videos | `src/components/home/AIStudios.tsx:83-199,505-1158`, `src/lib/aiGenerate.ts`, `src/lib/realScene.ts` | Placeholder engine behind CapCut-shaped UI; honest notes admit it | keep slot, remove 4K/model claims; real engine or NEEDS USER decision |
| C7 | Fake notifications/offers: "New templates and voices, free all week.", "Creator Week", ticker "New: Vexora Video 2.5 — sharper motion, lower cost…" | `src/components/home/AIStudios.tsx:1052-1112,1738` | Invented promos presented as system notices | remove |
| C8 | Showroom cards with invented titles/authors/clip counts ("The Lantern Keeper", "Salt & Smoke", Mara Ellison, Dev Raman…) + "Vexora Originals" badge | `src/components/home/AIStudios.tsx`, `Dashboard.tsx:968-975` | Evidence showroom = Short films/AI drama rows with real creators; ours are fabricated entries | keep as content original per legal rule only if clearly our content; remove fake author names |
| C9 | Dead buttons: Eyedropper ("not in this build"), AI Providers "Not configured / no key field is offered", More-tools note fallback "This tool isn't available in this build yet." | `ColorPanel.tsx:547`, `AIToolsPanel.tsx:1259`, `MoreToolsPage.tsx` | Placeholder behaviour | remove |
| C10 | Template placeholder clips named "▶ label" + "use the template with labelled placeholder clips" | `src/lib/templates.ts:200,314`, `src/components/TemplatesPanel.tsx:374` | Placeholder behaviour visible in timeline/preview | remove (require media or evidenced behaviour — NEEDS USER SCREENSHOT of Use template flow) |
| C11 | AI avatar "Translate" that only adds narration text; voice preview via browser speech; dialogue/react modes | `src/components/AIAvatarPanel.tsx:197-552`, `src/lib/voices.ts` | Fake translation; voice names/languages (Arabic/English/Hindi/Urdu × Calm/Energetic/Narrator/Warm) invented | remove translate claim; voice names = keep as content original |
| C12 | Captions TTS narration clips that speak in preview but are not rendered in export; Vosk/Piper missing-engine notes | `src/components/CaptionsPanel.tsx:322-429`, `src/lib/tts.ts`, `src/lib/aiEngines.ts` | Half-working flow with invented explanatory copy | remove copy; NEEDS USER SCREENSHOT for real flow |
| C13 | NoteDialog stand-ins for Sign in / Pro / Extend video / AI remove etc. ("honest stand-ins for the slots Vexora has no…") | `src/components/home/HomeDialogs.tsx:185`, `Dashboard.tsx:294` | Placeholder dialogs behind evidenced tiles | remove stand-ins (wire real tool or drop tile) |
| C14 | Generated template volume: 4,158 deterministic templates named "〈item〉 · 〈kind〉 1–7" | `src/lib/templateGenerator.ts:396`, `src/lib/templates.ts` | Invented catalog filler; CapCut cards have real names/views/clips (views/clip counts evidenced, our counts are local-only) | remove generated filler vs clone rule (conflicts with earlier "7 per effect" user order — needs user decision) |

## D. Owner / admin UI visible to normal users

| # | Item | File | Why invented | Recommendation |
|---|---|---|---|---|
| D1 | Owner Panel itself: Grant a plan to an email, Generate access key, Drive registry entry/URL, Grants made on this PC, Template upload | `src/components/OwnerPanel.tsx` | No owner/admin UI in CapCut. Correctly gated: sidebar entry + panel render only when `accountUser.isOwner` (`Dashboard.tsx:440,520,990`), account dialog only `user.isOwner` (`AuthDialog.tsx:475`), template upload only `account.isOwner` (`TemplatesPage.tsx:356`) — normal users do NOT see the panel | remove vs clone rule; keep gated only on user reaffirmation |
| D2 | Owner identity leaked to everyone: signup copy "The owner account (kingaamir022@gmail.com) is Ultra for life", Help "the owner (Muhammad Aamir) has lifetime Ultra and the owner tools… Drive grants registry… hashed email", Home footer "Owner: Muhammad Aamir", Plan card "Lifetime for the owner account", feedback "send it to the owner" | `AuthDialog.tsx:253,504`, `HelpCenter.tsx:31`, `Dashboard.tsx:983` | Normal/signed-out users see owner email, name, plan and internal registry mechanics | remove all owner mentions from non-owner UI |
| D3 | "Owner tools / Only the owner account can open this. Sign in as owner" fallback screen | `src/components/Dashboard.tsx:995-1004` | Reachable state advertising admin area (view state persists) | remove |
| D4 | Every built-in template attributed to owner: `ownerName: 'Muhammad Aamir'`, source 'builtin-owner', "Owner upload"/"Local only" badges on cards, "@Muhammad Aamir" template credit | `src/lib/templates.ts:135-143`, `src/components/home/TemplatesPage.tsx:471`, `OwnerPanel.tsx` | CapCut cards show creator names (evidenced) — but stamping the app owner on all 60 built-ins + source badges is our invention | keep creator-name slot as content original; remove Owner upload/Local only badges |
| D5 | OWNER badge + "Owner" sidebar label (owner-only, but still non-CapCut chrome) | `Dashboard.tsx:520-532`, `AuthDialog.tsx:385-391`, `src/lib/i18n.ts:184` | No such badge in CapCut | remove vs clone rule |

## E. HelpCenter invented copy

| # | Item | File | Why invented | Recommendation |
|---|---|---|---|---|
| E1 | Whole dialog structure: Updates section + UpdatesPanel, "What's new in v1.0.35" changelog list, About, Topics accordion | `src/components/HelpCenter.tsx` | Evidence: Help (Help Center) menu entry and web "What's new" modal exist; contents never captured. Changelog/About/Topics layout is ours | NEEDS USER SCREENSHOT (Help Center contents) |
| E2 | Topic titles/bodies: Start a project / The editor tabs / Edit a clip / Export your video / Keyboard shortcuts / Saving and privacy — incl. wrong claims ("keyboard icon at the bottom-left", "cloud icon in the top bar", "Zoom to fit is Shift+Z", J/K/L, A/B, V, Alt+K) | `src/components/HelpCenter.tsx:8-33` | Invented copy; several statements contradict evidence (no keyboard icon per TopBar D9, Zoom to fit = Shift+F) | remove topics; align any kept text to evidence |
| E3 | What's-new bullets (764 controls, installer filename, Drive install, owner grant keys…) | `src/components/HelpCenter.tsx:35-42` | Internal release notes in user UI | remove |
| E4 | Send feedback section: "There is no feedback server in this build… copy your message and send it to the owner" + Copy feedback | `src/components/HelpCenter.tsx` (feedback mode), `Dashboard.tsx:1098` | Fake feedback flow | remove |
| E5 | UpdatesPanel inside Help + Menu "Check for updates" + "Update Now / Restart to install" | `src/components/UpdatesPanel.tsx`, `TopBar.tsx:128` | Evidence: "Manage software updates" dialog + Settings > General toggle; no Check-for-updates menu item or Update Now button captured | NEEDS USER SCREENSHOT |

## F. Template names / categories and scene content

| # | Item | File | Why invented | Recommendation |
|---|---|---|---|---|
| F1 | Template categories Intro/Outro/Social/Promo/Vlog/AI/Meme/School/Travel/Anniversary/Fashion/Sports/Motivation/Lyrics (+ Logo/Gaming/Fitness/Business/Christmas/Celebration in data) as the internal taxonomy | `src/lib/templates.ts:37`, `src/lib/templateGenerator.ts:83`, `src/data/templates.json` | Desktop chips are the evidenced taxonomy (B13); ours is a parallel invented one driving rows | align to evidence label |
| F2 | 60 curated template names/descriptions (Bold Opening, Minimal Intro, Neon Intro, Reel Hook, Quote Reel, Sale Reel, Flash Sale, Day In My Life…) | `src/data/templates.json` via `src/lib/templates.ts` | Names are CapCut content in evidence, so ours must be original — these are, but they are invented content, not clone | keep as name/logo/content original per legal rule |
| F3 | Effect/filter/transition/sticker/text-preset/caption-style names (Warm Glow, Cool Dusk, Golden Hour, Vexora Warm/Cool Teal/Mono, Classic Box, Violet Pop, Word Pop…) and rows assignments (Vision Board, Plog, Cyber, Pumpkin Spice, Wild Pics, Edits, Christmas filters…) | `src/data/*.json`, `src/lib/captions.ts:487-512`, `src/lib/glslEffects.ts`, `src/lib/lut.ts` | Item names must be original (legal rule); row/category names that aren't evidenced are invented taxonomy (see B10–B12) | keep item names as content original; align row names to evidence |
| F4 | Filter-tools names copied from evidence: Enhance, 4K, HD Upscale, Quality Restoration, Night-view Color, HD Cam 2, HD Pet | `src/data/filter-tools.json` | These ARE CapCut's evidenced Tools names (FULL-WALKTHROUGH) — reverse problem: copied labels, not invented | keep (evidenced labels); flag for legal check |
| F5 | Procedural scene content everywhere: realScene kinds/grades/camera moves, tileScene posters, templateScenes, AI-library clips/images/music/sfx posters used as tile photos and template previews | `src/lib/realScene.ts`, `src/lib/tileScene.ts`, `src/lib/templateScenes.ts`, `src/lib/tileThumbs.ts`, `src/lib/aiLibrary.ts`, `src/components/TemplateThumb.tsx` | CapCut tiles show real photo/video thumbnails; ours are generated scenes. Content must be original, but scene look/names are invented | keep as content original per legal rule; remove any scene presented as real AI generation (C6) |
| F6 | Avatar names Ava/Kai/Mira/Leo/Nora/Zain… (24) + skill titles (Midnight tarot reading, Velvet stage trio, Endless holiday stocking…) + background names (Violet Dusk, Sunset Fade…) | `src/data/avatars.json`, `src/lib/skills.ts:32-107`, `src/data/backgrounds.json` | Invented content names in evidenced slots (avatar cards, /skills, backgrounds unevidenced as a section — A18) | keep as content original per legal rule (backgrounds section itself: remove per A18) |
| F7 | Caption language list (English/Urdu/Hindi/Arabic/Spanish/French/German/Portuguese/Turkish/Bengali) + filler-word list | `src/lib/captions.ts:9-19,305` | Language dropdown evidenced (English (US)); our list/order invented | NEEDS USER SCREENSHOT |

## G. Keep — name / logo / content original per legal rule (not violations)

| # | Item | File | Why | Recommendation |
|---|---|---|---|---|
| G1 | "Vexora" name + logo + gradient wordmark in top bar/home | `TopBar.tsx`, `Dashboard.tsx` | Only name/logo may differ (2026-11-25 rule) | keep as name/logo/content original per legal rule |
| G2 | Original artwork in CapCut slots: sticker SVG, effect shaders, LUTs, music/SFX synth, avatar tiles, template scenes, icons | `src/lib/stickers.ts`, `glslEffects.ts`, `lut.ts`, `audio.ts`, `avatars.ts`, `src/components/icons.tsx` | Copyrighted CapCut artwork must be replaced by equivalents in same slot | keep as name/logo/content original per legal rule |
| G3 | Creator-name slot on template/showroom cards | `TemplatesPage.tsx`, `AIStudios.tsx` | Slot evidenced; name must be ours (but see D4/C8 for owner stamp/fake authors) | keep as name/logo/content original per legal rule |

---

## Counts

- A. Extra buttons/sections/panels: **33**
- B. Invented wording/labels: **20**
- C. Demo/placeholder/fake/coming-soon: **14**
- D. Owner/admin visible: **5** (panel itself is correctly owner-gated;
  the leaks in D2–D4 are what normal users see)
- E. HelpCenter invented copy: **5**
- F. Template names/categories + scene content: **7**
- G. Keep (legal originals): **3**
- **Total rows: 87** (84 invented/flagged + 3 keep)

By recommendation (rows can carry two, counted once by first):
remove ≈ 38 · NEEDS USER SCREENSHOT ≈ 26 · align to evidence label ≈ 12 ·
keep as original ≈ 8.

## Screenshots that would settle the NEEDS rows

1. Editor Menu dropdown + "…" menu contents (A31, E5).
2. Settings window, every tab (A22).
3. Desktop Audio tab, all sub-tabs (A14–A16, B14).
4. Export dialog, every tab (A21, C5).
5. Login / Join Pro / Pro upsell screens (B1, C1–C4).
6. Help Center contents (E1).
7. Adjust Color wheel + Mask sub-tabs opened (A3, A6).
8. Use template flow + filter option values (A30, C10).
9. AI avatar Add-speech step + translator/dialogue screens (A33, C11).
10. Captions Generate flow + language dropdown (A17, F7).
