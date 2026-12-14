# CapCut Desktop (Windows/PC) — YouTube + article check, Part C: home, editor layout, timeline operations, menus/drafts

Date: 2026-12-14. Research only, no code changes.
Slice: (1) desktop home screen, (2) editor overall layout, (3) timeline
operations, (4) File/Edit or hamburger menu, project settings/ratio, draft
management.
Method: `browser.search` / `browser.open` only — no live browser, no video
playback. YouTube evidence is therefore titles/descriptions/chapter lists and
one transcript, which is weaker than watching. Article evidence is fetched
snippets/pages. Vexora check: `grep` over `~/workspace/vidora/src` plus
reading Dashboard.tsx / TopBar.tsx / LeftTabs.tsx / PreviewArea.tsx /
TimelineShell.tsx / MediaBrowser.tsx / PropertiesPanel.tsx /
SettingsDialog.tsx / lib/shortcuts.ts / lib/i18n.ts.
Cross-refs: Part A already covers Settings interior, top-bar menus,
right-click menu, shortcuts, timeline toolbar icons, ratio/preview in depth;
Part B covers editor panels/tools. This part does not re-litigate those; it
records the home/layout/timeline-ops/draft slice and flags where Part A/B
findings intersect.
Nothing invented: where a channel name or exact label was not in the returned
text, it says so. Version drift is real — several sources explicitly warn
tab names/positions change between CapCut versions (Movavi, EditTip,
ScientificDev), and the user's own desktop videos (VIDEOS-2026-11-25 /
2026-12-03 / 2026-12-13, already in this folder) outrank third-party
articles where they conflict.

## Source list (title — channel/site — URL — platform evidence)

YouTube (desktop evidence in title/description/chapters):
1. "CapCut for PC & Mac - COMPLETE CapCut Video Editing Tutorial!" —
   Primal Video (channel named via primalvideo.com links in description) —
   https://www.youtube.com/watch?v=uln6nJHfU60 — Desktop PC & Mac.
   Chapters: 00:14 Creating a Project, 01:38 Interface, 03:00 Import
   Footage, 03:37 Aspect Ratio, 04:26 Edit Footage, 07:18 B-Roll, 09:04
   Text, 12:47 Transitions, 14:32 Effects, 15:55 Audio, 20:02 Colors,
   22:38 Export, 23:22 Edit FASTER.
2. "CAPCUT PC Video Editing Tutorial for Beginners" — channel not in
   snippet (Portuguese; fazedoradevideos.com.br linked) —
   https://www.youtube.com/watch?v=WoDyNu4CPSE — PC. Chapters: 2:10
   Initial interface: overview of the main buttons, 2:48 Create a new
   project, 3:10 Import, 3:46 Organize files in the library, 4:10 Drag
   files to the timeline, 4:40 Timeline basics, 5:20 Zoom timeline in/out,
   10:10 Text (titles, quick subtitles), 27:10 Export 1080p.
3. "CapCut Tutorials - Zero to Hero Full Course" (playlist) — channel not
   in snippet — https://www.youtube.com/playlist?list=PLn5zXzLdT3OIjv0WRHJRjvF96jiXQ4YPt
   — CapCut PC lessons incl. Lesson 1 Interface and Layout, 4 Cut and Split
   Clips, 5 Merge Clips, 71 Reset to Default Layout in CapCut PC Desktop,
   89 Customize Shortcuts, 96 Delete Left and Delete Right Tools.
4. "CapCut GRATUIT sur PC & Mac…" (French) — channel not in snippet —
   https://www.youtube.com/watch?v=r-t_w93M4OA — PC & Mac. Chapters:
   02:47 Exploring the interface and workspaces, 06:21 Placing media on
   the timeline, 08:02 Cut, split, and trim, 11:15 Managing tracks and
   snapping, 13:58 Cropping, freezing, and reversing, 15:54 Keyframes,
   17:43 Speed/Chroma key/background removal, 31:40 Recording a Voiceover.
5. "Complete Guide: How to Edit in CapCut PC (CAPCUT PC TUTORIAL
   MASTERCLASS)" — Tiago Maia (named in description) —
   https://www.youtube.com/watch?v=bpSUc15H1jY — PC. Chapters incl.
   02:00 Change the CapCut PC language, 02:32 Create a project for Reels,
   07:21 JKL shortcuts, 08:26 Cutting, 14:36 Timeline functions, 16:15
   Media tab, 19:45 Audio tab, 21:47 Text tab, 50:01 Timecode, 50:35 Zoom
   player, 54:41 Full screen, 55:32 Record function, 56:46 Enable/disable
   track magnet, 57:53 Enable/disable auto-click [sic — likely auto
   snapping in translation], 58:58 Enable/disable linking, 01:00:42
   Enable/Disable Viewing Axis, 01:01:20 Zoom In/Out shortcuts, 01:03:43
   Premiere Shortcuts, 01:04:51 CapCut PC Menu, 01:06:30 Export.
   NOTE: "track magnet / linking / viewing axis" are this video's
   translated chapter names, not proven UI labels.
6. "CapCut I Complete Beginners Tutorial I Desktop" — channel not in
   snippet — https://www.youtube.com/watch?v=QXXbfQZGC_Y — Desktop.
   Chapters: 0:50 User Interface, 1:52 Timeline Features, 4:36 Aspect
   Ratio, 5:35 Editing Tools, 12:20 Text, 13:40 Sound, 15:07 Effects,
   16:05 Transitions, 17:00 Stickers, 18:46 Layers, Mute, Hide & Lock
   Track, 20:05 Change Layout, 20:51 Save Video.
7. "Montaggio Video Completo DA ZERO… con CapCut (Tutorial ITA)" —
   channel not in snippet — https://www.youtube.com/watch?v=I0sNJmID8zM —
   Desktop (Italian). Chapters: 00:40 Change software language, 01:44
   Create a new project, 01:57 Interface, 03:18 Organize project folder
   and materials, 06:04 Activate/Deactivate the Magnetic Timeline
   (magnet), 10:03 Split, cut, trim and delete, 11:21 Selection and cut
   mode, 24:12 Export.
8. "CapCut Full Course for Beginners 2026 (Edit Viral Videos Step by Step
   on PC)" — channel not in snippet —
   https://www.youtube.com/watch?v=CkmyhTu3T8s — PC. Chapters: 0:24
   Interface, 2:31 Import, 3:02 Navigate Timeline, 4:22 Trim and Cut,
   6:00 Essential Timeline Tools, 9:08 Zoom In/Out, 9:45 Zoom Animations
   Using Keyframes, 10:38 Change Video Speed (Speed Ramping), 18:59
   Export Settings.
9. "CapCut Tutorial for Beginners 2025 - Step by Step" — Caleb (named in
   transcript; channel name not in snippet), transcript at
   https://youtubetotranscript.com/transcript?v=EMDrgqepVhM — desktop
   (downloads CapCut Desktop, distinguishes web editor). Transcript:
   "Get Pro now" / sign up, big blue "Create project" button at top,
   left = import footage, middle = player, next = Details panel, bottom
   = timeline, stock footage library on the left ("click on a library"),
   Export top right, "sync exported videos to a space", thumbnail design
   with templates/design/upload/text/shapes/stickers/frames/collage/
   brand kit on the left.

Articles / courses / screenshot summaries (desktop unless noted):
10. "How I Used Seedance 2.5 Inside CapCut PC" — digitalcreatorai.com —
    https://digitalcreatorai.com/videos/seedance-2-5-capcut-pc-tutorial/
    — explicitly CapCut PC desktop, not web. Home: Create project at top;
    quick access AI video / AI Extend / AI Edit / AI image; "AI-powered
    creative suite: video studio, design studio, AI ad maker, long video
    to short, text to speech, and extend footage"; left menu Home,
    Templates, the same studios, more tools. Editor: preview center,
    project details right, editing tools left, timeline bottom.
11. "CapCut for PC: Step-by-Step Editing Guide for Beginners" — Movavi —
    https://www.movavi.com/adv/capcut-for-pc.html — Windows desktop.
    Launcher/home first; Media panel top-left with tabs imported media,
    audio, text, stickers, effects, transitions, captions, filters,
    adjustments; Player top-center with playback controls, timecode,
    aspect-ratio selector (16:9, 9:16, 1:1…), fullscreen; Details panel
    top-right (position/scale/rotation/opacity/speed/animation/color,
    keyframes set here); toolbar above timeline split/delete/crop/
    mirror/rotate/freeze frame + undo/redo + zoom slider; timeline
    bottom, magnetic main track; Export top-right. Create project on
    home → blank editor; click project title at top to rename; date-based
    default name; autosave, appears as draft on home.
12. "CapCut for PC & Mac: Beginner Tutorial 2026" — Primal Video —
    https://primalvideo.com/guides/capcut-for-pc-mac-tutorial/ — desktop.
    Layout top-left import/effects/transitions, preview, right settings
    for selected item, timeline bottom; layout switching incl. vertical
    workspace; Create new project from Home; "Modify" sets project name,
    copy-media-into-project vs point-to-files, aspect ratio, resolution,
    frame rate; Import; in/out handles; timeline zoom slider or
    Ctrl/Cmd +/−; split Ctrl/Cmd+B; ripple edits; ripple delete right W,
    ripple delete left Q.
13. "Capcut Video Editing – Tutorial for PC" — VicVideoPic —
    https://vicvideopic.com/capcut-video-editing-tutorial-for-pc/ — PC &
    Mac. Import top-left; media in/out handles; Previewing window middle
    with menu top-right; Detail window right (rename project, import
    files into project or leave in original folder, frame rate);
    timeline top-left icons: Select (A) / Split (B, knife) / Select all
    clips to the left / to the right, split at playhead, delete left
    portion, delete right portion, add Marker (name + color), then when
    a clip is selected: Freeze, Reverse, Mirror, Rotate 90°, Crop.
    Delete key removes portion and gap auto-fills (main track).
14. "Master CapCut Timeline Settings: 2026 Guide" — Filmora/Wondershare —
    https://filmora.wondershare.com/advanced-video-editing/capcut-timeline.html
    — Desktop. Toolbar: Split, Delete Left / Delete Right, Delete Clip,
    Add Marker, Crop, Freeze / Reverse / Mirror / Rotate; view controls
    Zoom In/Out, Zoom to Fit Timeline, Main Track Magnet, Auto Snapping,
    Linkage, Preview Axis; compound: select clips → right-click →
    Create Compound Clip; group: Shift-select → right-click → Group;
    shortcuts Ctrl+B, M marker, Ctrl+G group, Alt+G compound.
15. Keyboard-shortcut references (desktop): DroidCrunch
    https://droidcrunch.com/keyboard-shortcuts-for-capcut/ ; EditLogic
    https://editlogic.io/capcut-keyboard-shortcuts-pc/ ; FastShortcuts
    https://fastshortcuts.com/shortcuts/capcut/ ; gist
    https://gist.github.com/natthasath/cbcfad46ab260007b009d0b6889d5109 ;
    Sheetly cheat sheet (mixed mobile+desktop, flagged)
    https://sheetly.org/cheatsheets/capcut . Agreed desktop set used
    below: Ctrl+B split, Ctrl+Shift+B split all tracks, A select mode,
    B split mode, [ / ] select left/right, Q/W delete left/right,
    Ctrl+G group, Alt+G create compound, Alt+Shift+G undo compound,
    Ctrl+Shift+S extract/separate audio, V enable/disable clip, Alt+K
    keyframe panel, Ctrl+R speed panel, Shift+B curve speed, P main
    track magnet, N auto snapping, ~ linkage, S preview axis, M marker,
    Shift+Z zoom to fit, Ctrl+Z / Ctrl+Shift+Z undo/redo, Backspace
    delete. Shortcut panel: keyboard icon in top toolbar (DroidCrunch,
    FastShortcuts) or Help menu → Shortcut (EditLogic) — entry point
    varies by version. EditLogic's separate "Master Guide" PDF
    (https://editlogic.io/wp-content/uploads/2026/06/CapCut_Desktop_Master_Guide.pdf)
    conflicts on several bindings (e.g. Ctrl+R rotate, Ctrl+K split) —
    treated as unreliable where it disagrees with the other four.
16. "CapCut interface and project settings" — ScientificDev —
    https://www.scientificdev.net/courses/capcut-from-basics-to-professional/capcut-interface-and-project-settings/
    — desktop. Four areas media/player/inspector/timeline, ratio selector
    in player area, resolution+frame rate in project settings/details
    when nothing selected, autosave, draft storage location choosable in
    settings, duplicate project in project list before risky changes.
17. Skillshare course transcripts (desktop): "CapCut for Beginners"
    (Skillademia) https://www.skillshare.com/en/classes/capcut-for-beginners-edit-short-form-videos-for-reels-tiktok-and-youtube/1629167137
    — homepage big blue Create Project, projects below, rename/duplicate/
    delete, sign in + sync, media panel imports/sub projects/ownership/
    type/space/libraries, right-click rename, + button for second
    project, Save, new folders in import panel. "Master Professional
    Shorts Editing" (Faizan Amjed)
    https://www.skillshare.com/en/classes/master-professional-shorts-editing-with-capcut/1278042842?via=user-profile
    — project window, right-click or three-dot: rename, duplicate,
    delete; settings change project location, Save button. "Capcut for
    Desktop" (Enrico Luzi)
    https://www.skillshare.com/en/classes/capcut-for-desktop-the-ultimate-video-editing-course-for-reels-and-tiktok-creators/950814434
    — home screen gear icon → settings, "image duration" (how long a
    picture thrown in the timeline lasts); media panel Local / Library;
    audio panel music/sound effects; text templates/captions; stickers;
    transitions; adjustment; preview counter/timer, zoom bottom-right,
    fullscreen (Esc back), ratio greyed out until a clip is on the
    timeline, right settings, timeline options appear after first clip.
18. Draft/settings articles: CapCutGuide save-location
    https://capcutguide.com/where-does-capcut-save-projects/ (Settings →
    Draft → Save to; Details Path/Saved; Local Projects for unsigned-in
    desktop; upload to Spaces for cross-platform; Recent projects) and
    after-update https://capcutguide.com/capcut-after-update/ (Settings →
    Version, gear menu, Settings → Version → Check for updates, update
    control top-right, project menu Duplicate); Technobezz
    https://www.technobezz.com/how-to-fix-capcut-not-working (Check for
    Updates under Settings or Help by install; Settings → Performance
    hardware encoding/decoding + Save; Settings → Feedback → Give
    Feedback where present); iTechGuides
    http://itechguides.com/how-to-download-capcut-on-pc-laptop-get-capcut-for-pc/
    (Sign in top-left; Use QR code / Facebook / Google / TikTok; no
    phone-number login on PC; Settings top-right → Version → Check for
    updates; upward-arrow update indicator top-right).
19. Home-screen screenshot summaries (Facebook posts, image descriptions —
    weakest tier, version/date varies): Brian Jessen Mawe Dignos
    https://www.facebook.com/brianjessen.dignos.7/posts/pfbid02HDJKWmtKJJnJk19U5A5ax9kyBrREiMSWYNw1vXkQfL25Dcaq611xiRzEu4bm86Jfl
    — profile + Join Pro top-left; sidebar Home, Templates, Video Studio,
    Design Studio, More tools, Library, Spaces; "+ Create project"
    banner; cards EditPilot, AI video (GPT Image 2.5 label on AI image),
    Extend video, AI edit; AI-powered creative suite Video Studio,
    Design Studio, AI ad maker, Long video to shorts, Text to speech;
    "Projects" grid. CHCAG-Music-Channel
    https://www.facebook.com/permalink.php?story_fbid=pfbid062npSBFFQnHVYsrQJcVfgwKrT4w1FesEfrTsfxeb5M4ptLnHTP5ubDrGjPDQ1Xsbl&id=61595300674438
    — "+ Create project", EditPilot/AI video/AI image/Extend video,
    suite Video Studio/Design Studio/AI ad maker/Long video to shorts,
    sidebar Home, Templates, Create with AI, Video Studio, Design Studio,
    More tools, Management, Projects below. Jay Reyez
    https://www.facebook.com/richard.reyez.16/posts/pfbid02F2x38pFamZpQpGTkKnUtQerLhztBqqG4VJ2iwZdqVyzdWvcGNLW7uLcSpnUPcEvXl
    — sidebar Home, Templates, Spaces, Design Studio, Marketing tools;
    profile + Join Pro; Create project, Video Studio, Record screen,
    More tools (Long video to shorts, AI video, AI image, Video
    translator), Projects grid, CapCut Pro trial popup. Ankan Das
    https://www.facebook.com/groups/pchelplinediscussion/permalink/3709384822536636/
    — profile + Join Pro top-left, Create project, AI video/AI image/
    multi-timeline/enhance quality/AI remove/change background, suite
    Video Studio/Design Studio/Long video to shorts/Seedance 2.0 in 4K,
    Projects grid, Windows taskbar (desktop proof).
20. "KF-01 Core UI Navigation" — tashisleepy/capcut-ai-director (GitHub),
    claimed CapCut Desktop Pro (Mac) —
    https://github.com/tashisleepy/capcut-ai-director/blob/HEAD/knowledge-base/KF-01-core-ui-navigation.md
    — claims Mac menu bar CapCut/File/Edit/Media/Clip/Transitions/
    Options/Filter/Adjustment/Sticker/Transform-Timeline/Autocut, left
    vertical tabs Media/Audio/Text/Stickers/Effects/Transitions/
    Filters/Adjust/Assets-Library. CONFLICTS with Windows evidence
    (single "Menu" dropdown, horizontal tab rail incl. Captions) and
    reads generic; do not build File/Edit menus from this alone.
21. Templates/home: EditTip https://edittip.com/how-to-use-capcut-templates/
    — desktop home Templates section, in some versions left sidebar with
    Home, Spaces, Recent projects; Use template/Edit/Add by version;
    File > Export (their wording). TechInfoAI
    https://techinfoai.net/how-to-use-capcut/ — New project/Create new,
    Ctrl+B split, Captions left toolbar → Auto Captions, Export top
    right, join Pro prompt on premium items. Official CapCut PC page
    https://www.capcut.com/resource/how-to-use-capcut-on-pc — split
    scene, keyframe, mask named as desktop tools; ratio 4:3/1:1/16:9
    examples. DEV batch-rename article (single weak source)
    https://dev.to/gaokehe/how-to-batch-rename-projects-in-capcut-desktop-only-dcb
    — claims desktop Ctrl-click multi-select projects → right-click
    Open/Duplicate/Delete/Rename with prefix/suffix/replace/number
    pattern. NOT corroborated elsewhere in this pass.

## 1. Desktop home screen

Desktop evidence, order as returned:
- Left sidebar top: user profile + "Join Pro" button (19, three
  screenshots); signed-out = "Sign in" top-left with Use QR code /
  Facebook / Google / TikTok (18 iTechGuides). Caleb transcript: "Get
  Pro now" on the web signup page — that is web, not the desktop home
  label; desktop label evidenced is "Join Pro".
- Sidebar nav variants by version: Home, Templates, Video Studio,
  Design Studio, More tools, Library, Spaces (19 Brian); Home,
  Templates, Create with AI, Video Studio, Design Studio, More tools,
  Management (19 CHCAG); Home, Templates, Spaces, Design Studio,
  Marketing tools (19 Jay); Home, Templates, studios, more tools (10).
  No single canonical order across versions — the user's own v21/v22/v24
  home-tour evidence in this repo is the authority for Vexora's order.
- Main: large blue "+ Create project" / "Create project" banner at top
  (9, 10, 11, 17, 19). Then AI tool cards — EditPilot, AI video, AI
  image, Extend video, AI edit (19 Brian/CHCAG; Ankan variant adds
  multi-timeline, enhance quality, AI remove, change background; Jay
  variant: Video Studio, Record screen, More tools row). Then
  "AI-powered creative suite" cards Video Studio, Design Studio, AI ad
  maker, Long video to shorts, Text to speech (10, 19). Then projects
  grid — headed "Projects" in the screenshot summaries (19), "My
  projects" in the user's own desktop videos (VIDEOS-2026-11-25.md:320).
  Project cards: right-click or three-dot → Rename, Duplicate, Delete
  (17, two courses); search projects (17 Skillademia right-click rename
  then search); autosaved drafts appear here (11).
- Top-right home icons: Settings (gear, 17 Enrico; 18 iTechGuides
  "Settings in the top-right corner"), update indicator arrow (18),
  Help/Feedback routes exist but placement varies (Settings → Feedback →
  Give Feedback where present, 18 Technobezz).

Vexora now (Dashboard.tsx, i18n.ts): sidebar profile/Sign in + Join Pro
gradient button (signed-in shows plan + Sign out + Switch account);
nav Home, Templates, divider, "Create with AI" heading, Video Studio,
Design Studio, More tools (expandable: Create with AI, Marketing
tools), divider, "Management", Library, Spaces (expandable: My space /
"<name>'s space", Invite member, Create or join), Invite friends,
promo card. Home top bar: Check for updates, Help, upload, Send
feedback, Settings gear, window controls. Banner "Create project";
six AI tiles AI video, AI image, Extend video, AI edit, Enhance
quality, AI remove; "AI-powered creative suite" Video generation,
Video Studio, Design Studio, AI ad maker, Long video to shorts, Text
to speech; "My projects" + Search projects + Create new project card,
project menu Rename/Duplicate/Delete with delete confirm; Vexora
Showroom below.
Match: Create project, Join Pro, Sign in, Home/Templates/Video
Studio/Design Studio/More tools/Library/Spaces/Management, suite
heading, My projects (user-video label), Rename/Duplicate/Delete,
Settings gear + Help + feedback icons all present.
Version-variant candidates, NOT concrete gaps: EditPilot as first AI
tile and Record screen / multi-timeline tiles (19) — Vexora's six-tile
row follows the user's v21/v22 frames; only a newer user video settles
whether EditPilot replaced/added a tile. "Projects" vs "My projects"
heading — user video wins, keep My projects. Sign-in providers
QR/Facebook/Google/TikTok (18) vs Vexora local email accounts — known
intentional difference (owner accounts order), not a parity gap to fix
from this evidence.

## 2. Editor overall layout

Desktop evidence: four areas — media/asset panel top-left, player/
preview top-center, Details/inspector top-right, timeline bottom;
Export top-right (10, 11, 12, 16, 9). Left tab order variants: Movavi
imported media, audio, text, stickers, effects, transitions, captions,
filters, adjustments (11); Enrico media(Local/Library), audio, text,
stickers, transitions, adjustment (17, partial); KF-01 Mac vertical
Media/Audio/Text/Stickers/Effects/Transitions/Filters/Adjust/Assets
(20, conflicted). Media panel sub-areas: Import, library/stock,
sub projects, space, ownership/type sorting (17 Skillademia; 2 library
organizing; 9 stock library on left). Preview: playback controls,
timecode, ratio selector, fullscreen, zoom (11, 17); ratio greyed out
before first timeline clip (17 Enrico). Details when nothing selected
= project details (16); when clip selected = properties + keyframes
(11). Timeline: main track magnetic, overlay tracks above, audio below
(16), track mute/hide/lock (6 chapter), layers (6).
Layout switching exists as a named feature: "Change Layout" chapter
(6), "Reset to Default Layout" lesson (3), vertical workspace (12) —
exact menu location/labels beyond those titles not in returned text.

Vexora now: App.tsx 48px TopBar, row of left column (LeftTabs
horizontal rail + panel), PreviewArea, PropertiesPanel, TimelineShell
bottom. LEFT_TABS order Media, Audio, Text, Stickers, Effects,
Transitions, Captions, Filters, Adjustment, Templates, AI avatar
(projectStore.ts:103-115) — matches Movavi order for the first nine,
Templates/AI avatar extra (Part B already noted; user-video evidenced).
MediaBrowser sub-nav Import, Media, Timeline, Subprojects, Yours
(Favorites/My presets/Brand assets), Generate (AI image/AI video/AI
dialogue scene), Spaces, Library. PreviewArea: "Player-Timeline 01" +
preview-options menu (Safe zones, Thirds grid, Fullscreen), bottom
bar timecode, Play/Pause, shuttle indicator, Full, Fit preview, Ratio
menu (Original, 16:9, 4:3, 2:1, 9:16, 1:1, 3:4, 4:5, 21:9),
Fullscreen. PropertiesPanel: Details (nothing selected) / clip rails
Video, Audio, Speed, Animation, Adjust, AI stylez. Timeline track
headers: rename, options, lock, hide, mute, solo, volume, resize.
Match on the four-area layout and tab order.
Concrete gap candidate (clear label, chapter-level evidence only):
named Layout switching — "Change Layout" (6) / "Reset to Default
Layout" (3). Grep: "Change layout" 0, "Reset layout" 0, "Default
layout" 0 in src. Vexora has Hide/Show sidebar + Hide/Show timeline
toggles and Menu check-items Task bar/Sidebar/Timeline, but no Layout
menu or reset-to-default entry. Build only the evidenced entry points;
the layout presets themselves are not evidenced in this pass — do not
invent preset names.

## 3. Timeline operations

Desktop evidence per operation:
- Split: Ctrl+B at playhead, B split mode (click to cut), Ctrl+Shift+B
  split all tracks (13, 14, 15); toolbar split icon (11, 13, 14).
- Trim: drag clip edges (11, 12); in/out handles in media pool (12, 13);
  Q delete left / W delete right of playhead, ripple-closing the gap
  (12, 13, 14, 15; playlist lesson 96). Restore by dragging edge back
  (13).
- Delete: Delete/Backspace; main-track gap auto-fills, magnetic main
  track (11, 13, 15). Ripple delete as separate concept: Primal Q/W
  ripple (12); Sheetly Delete key (mixed source).
- Duplicate/copy/paste: Ctrl+D duplicate, Ctrl+C/V copy/paste, Alt+drag
  duplicate (15 Sheetly mixed; EditLogic PDF Ctrl+D/C/V/X — flagged
  unreliable on other bindings but these agree with Sheetly).
- Ripple/snapping: Main Track Magnet P, Auto Snapping N, Linkage ~,
  Preview Axis S toggles (14, 15; chapter names in 5, 7 magnetic
  timeline). Toolbar right-group toggles + zoom slider (14).
- Markers: Add Marker toolbar button, M, name + color (13, 14, 15);
  Alt+M marker with new color (15 EditLogic).
- Zoom: Ctrl +/−, slider, Shift+Z zoom to fit (12, 14, 15).
- Compound/group: right-click Create Compound Clip, Alt+G, undo
  Alt+Shift+G; Group Ctrl+G (14, 15). Merge Clips lesson (3) — title
  only, may be compound in other wording.
- Freeze/reverse: toolbar Freeze, Reverse when clip selected (13, 14);
  chapter cropping/freezing/reversing (4). Mirror + Rotate 90° + Crop
  in same toolbar group (11, 13, 14).
- Speed: inspector Speed tab, normal + curve, Ctrl+R speed panel,
  Shift+B curve (15; Part B). Speed ramping chapter (8).
- Keyframes entry: Details panel (11), Alt+K show/hide keyframe panel,
  Shift+click on panel adds keyframe (15); keyframe chapters (4, 8).
- Select: A select mode, [ ] select all left/right (13, 15), Ctrl+A
  select all (15).
- Track ops: mute/hide/lock track (6), add track (implied multi-track
  14, 16).

Vexora now (TimelineShell.tsx toolbar order): Add track menu (Video,
Audio, Text, Stickers, Effects, Adjustment), Select menu (Select all
Ctrl+A, Select none), Select mode A, Split mode B, Undo, Redo, Split
(Ctrl B), Delete (Backspace), Ripple toggle, Ripple delete
(Shift+Delete), Add marker (M), Markers list, Reverse, Crop, Flip
horizontal, Freeze, Transcript-based editing, Split scene, Create from
reference, Download clip (when selected), Voiceover; right group Main
track magnet (P), Linkage (~), Attach (N), Preview axis (S), Zoom out,
zoom slider, Zoom in, Full screen, Hide timeline. Clip context menu:
Split/Copy/Cut/Paste/Duplicate/Delete/Ripple delete/Replace, Export,
Transcript-based editing, Separate audio (Ctrl Shift S), Split scene,
Freeze, Crop, Reverse/Un-reverse, Flip › Horizontal/Vertical, Overlay
›, Arrange › Unlink/Link to clip below/Group (Ctrl+G)/Ungroup
(Ctrl+Shift+G)/Make compound clip/Break apart (Alt+Shift+G)/Open
compound. Shortcuts lib: split ctrl+b, splitAll ctrl+shift+b, Q/W
trimStart/EndToPlayhead, duplicate ctrl+d, group/ungroup, compound
alt+g/alt+shift+g, marker m, zoomToFit shift+z, keyframe panel alt+k,
speed ctrl+r, curve shift+b, magnet p, attach n, linkage shift+~,
preview axis s, select leftward/rightward [ ]. Speed inspector Normal/
Curve tabs; KeyframesPanel + ◆ add-keyframe buttons in PropertiesPanel.
Match: split/trim/delete/duplicate/copy/paste/ripple/markers/zoom/
compound/group/freeze/reverse/speed/keyframes entry all present with
evidenced shortcuts.
Concrete gaps (clear evidence):
1. Compound context-menu labels: desktop right-click label evidenced
   "Create Compound Clip" (14) and shortcut name "Undo compound clip"
   (15; Vexora's own SHORTCUT_LABELS already say Create/Undo compound
   clip), but TimelineShell context menu says "Make compound clip" /
   "Break apart". Label-only fix.
2. Delete Left / Delete Right as toolbar buttons + names: toolbar
   icons evidenced (13, 14; Part A §6 already flagged), Q/W exist in
   Vexora but named "Ripple trim start/end to playhead" in
   SHORTCUT_LABELS and have no toolbar buttons. Grep "Delete left" 0,
   "Delete right" 0 in src. (Cross-ref Part A — same gap, not new.)
3. Rotate 90° toolbar button: Movavi + VicVideoPic + Filmora all list
   Rotate in the timeline toolbar group (11, 13, 14); Vexora toolbar
   has Flip horizontal, no Rotate button (rotation lives in inspector;
   no rotateSelected in TimelineShell). CONFLICT: the user's own
   CapCut-fix evidence (docs/CAPCUT-FIX-2026-11-25.md R1) lists the
   toolbar as …reverse/crop/flip/freeze… with no rotate — user video
   outranks articles, so verify against user frames before adding.
   Same for "Mirror" (11, 13, 14) vs Vexora "Flip horizontal" — do not
   rename on article evidence alone.
4. "Auto snapping" name for N (14, 15) vs Vexora "Attach" — user's own
   live-check evidence says Attach (LIVE-CHECK-2026-12-13.md,
   FULL-WALKTHROUGH-2026-11-23.md:178). Keep Attach; article name is a
   version/translation variant. Not a gap.

## 4. Menus, project settings/ratio, draft management

Menus: Windows evidence is a single "Menu" (chapter "CapCut PC Menu",
5; Part A §3 top-bar menu detail) — no Windows File/Edit menu bar in
any returned Windows source. File > Export appears only in EditTip's
desktop wording (21) and the Mac KF-01 claim (20); both conflict with
Windows tutorials. Do not build File/Edit menus for the Windows clone
from this pass. Shortcut panel entry: keyboard icon top toolbar or
Help → Shortcut, by version (15). Vexora TopBar: logo, Menu dropdown
(New project, Open dashboard, Shortcuts, Settings, Help, Check for
updates, Feature usage, Task bar/Sidebar/Timeline toggles), Auto saved
time, project name click-to-rename, layout toggles, Pro pill, Share,
Export. Matches the Windows shape; Part A covers item-level diffs.
Project settings/ratio: Modify (name, copy-vs-point media, ratio,
resolution, frame rate) (12); Detail window rename/import-location/
frame rate (13); ratio in player area, resolution/fps in details when
nothing selected (16); click title to rename, date-based default name
(11). Vexora Details panel: Name, Path ("Browser storage (this
computer)"), Imported media, arrange-layers toggle, Proxy toggle,
Aspect ratio (Original/Custom/ratio), Resolution, Color space, Modify
button → ratio/resolution/fps dialog; Ratio menu in preview. Match,
except Path is not a real draft folder (see below).
Draft management: autosave to draft on home (11, 16); Settings → Draft
→ Save to chooses draft folder, Details Path/Saved shows project
folder (18); unsigned-in desktop projects under "Local Projects",
upload to Spaces for cross-device, Recent projects (18 CapCutGuide);
duplicate in project list before risky changes (16); project location
change in settings + Save (17 Faizan); gear → settings → image
duration (17 Enrico); Settings → Version → Check for updates (18).
Vexora: Settings tabs General (Language, Theme, Automatic updates,
Input preferences), Draft (Cache Size + Clear Cache only), Performance
(Proxy, Hardware-accelerated encoding/decoding, Save), Version
(UpdatesPanel), Shortcuts list. Grep: "Save to" 0, "Image duration" 0,
"Local Projects" 0, "Give Feedback" 0 in src.
Concrete gaps (clear evidence):
1. Settings → Draft → Save to (draft folder path + picker) missing —
   grep 0. Already Part A §2 gap; repeated here because draft
   management is this slice. Vexora drafts are browser storage, so the
   honest equivalent needs a real folder choice or an honest label —
   do not fake a path.
2. Settings image duration (default still-image length on timeline) —
   desktop course transcript (17 Enrico), grep 0. Single-source but
   exact label + exact function; add only with that label.
3. Batch rename / multi-select projects (21 DEV) — single weak source,
   no corroboration, Vexora has single-project Rename/Duplicate/Delete
   only. Candidate only; do not build from this alone.

## Summary of concrete gaps (this slice only)

1. Layout menu: "Change Layout" / "Reset to Default Layout" entry
   missing (YouTube chapters 3, 6; grep 0). Presets not evidenced.
2. Compound context-menu labels "Make compound clip"/"Break apart" →
   evidenced "Create Compound Clip"/"Undo compound clip" (14, 15).
3. Delete Left/Right toolbar buttons + shortcut names (13, 14) —
   Q/W exist under different names, no toolbar icons. (Part A §6.)
4. Settings → Draft → Save to missing (18; grep 0). (Part A §2.)
5. Settings image duration missing (17; grep 0).
Conflicted — verify against user desktop frames before building:
Rotate 90° timeline-toolbar button and Mirror label (articles 11/13/14
vs user-video toolbar list); EditPilot/Record screen home tiles (19,
newer-version screenshots vs user v21/v22 tiles); File/Edit menu bar
(Mac claim 20 vs Windows Menu evidence); batch project rename (21,
single source).
Everything else in the slice — home sidebar/Create project/Join Pro/
Sign in/studios/Library/Spaces/settings-gear/Help/feedback, four-area
editor layout + left tab order, media sub-nav, preview controls +
Ratio, Details/Modify, and split/trim/delete/duplicate/copy-paste/
ripple/snapping toggles/markers/zoom/compound/group/freeze/reverse/
speed/keyframes — is present in Vexora with evidenced labels/order.
