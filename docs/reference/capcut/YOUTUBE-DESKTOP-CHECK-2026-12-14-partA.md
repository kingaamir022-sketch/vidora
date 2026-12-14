# CapCut Desktop (Windows/PC) — YouTube + article check, Part A

Date: 2026-12-14. Research only, no code changes.
Scope: (1) Export dialog, (2) Settings dialog, (3) editor top bar menus,
(4) timeline clip right-click menu, (5) keyboard shortcuts,
(6) timeline toolbar icons incl. CF-143 sparkle icons,
(7) project ratio/settings + preview controls.
Compared against Vexora `src/` by grep/read (ExportPanel.tsx,
ExportMenu.tsx, SettingsDialog.tsx, TopBar.tsx, TimelineShell.tsx,
PreviewArea.tsx, PropertiesPanel.tsx, lib/shortcuts.ts,
lib/exportEngine.ts).

## Method and evidence quality — read this first

- Sources were found with web search and opened as page text. YouTube
  pages returned only title + description text (no transcript, no
  frames, channel name not shown in the fetched text), so YouTube
  evidence below is **description-level only** unless stated otherwise.
  Nothing was watched frame-by-frame in this pass.
- Evidence tiers used below:
  - **STRONG-DESKTOP**: CapCut official help/resource pages describing
    the desktop app, or a page that explicitly transcribes a filmed
    Windows desktop session / installed-app panel with version number.
  - **MEDIUM-DESKTOP**: third-party article explicitly about CapCut
    Desktop/PC with concrete labels, but no version/screenshot proof
    in the fetched text.
  - **WEAK/SEO**: generic or AI-looking listicles; labels may be
    copied between sites, mixed with mobile/web, or invented. Used
    only as "claimed", never as a gap basis alone.
  - **AMBIGUOUS**: sources disagree, or the label could be
    mobile/web. Marked as such; do not build from it.
- CapCut's own resource pages are marketing SEO pages with a repeated
  template ("STEP 31. Export…"). They agree with each other because
  they share copy, not because each was independently verified.
  Treat their field *set* as official, their field *order* as
  unproven.
- Several 2026-dated sources describe versions 8.5.0 / 9.9.0. Labels
  drift between builds; every source that mentions it says so.

---

## 1. Export dialog interior

### What desktop sources say

Official CapCut resource pages (STRONG for field set, order unproven)
repeatedly list, for the desktop export window opened from **Export**
top-right:

- **Title** (edit the video's title) — the word used is "title", not
  "Name".
- **Cover** — "choose a captivating cover" / "customize your video's
  title and cover image" / "edit the video cover".
- **Destination folder** — "select the folder you want to export your
  video to", "set the destination to save it on your computer",
  "choose where to save it". Exact field label ("Export to"?) was
  **not** found verbatim in this pass — AMBIGUOUS label.
- **Resolution** — "480p to 4K" in older official copy
  (480p, 720p, 1080p, 2K, 4K enumerated on several pages); newer
  official copy says "up to 8K" for the Create-project route.
  AMBIGUOUS whether 360p exists on desktop (360p was Web-evidenced
  in our earlier live check) and whether 8K is in current desktop.
- **Bit rate** — Lower / Recommended / Higher / Custom, Custom takes
  a value in **Kbps** (official help via secondary citation; also
  Hollyland 8.5.0 article, below).
- **Codec** — H.264, HEVC (H.265). AV1 was **not** found in any
  desktop source in this pass (our AV1 came from an earlier official
  cross-check; keep that citation, this pass neither confirms nor
  refutes it).
- **Format** — MP4 / MOV.
- **Frame rate** — 24fps, 25fps, 30fps, 50fps, 60fps (enumerated
  officially and by Hollyland).
- **Export audio** (checkbox/toggle) + audio **Format** —
  MP3, WAV, AAC, FLAC (four options, official copy). Note **AAC is
  in the desktop list**.
- **Run a copyright check** — toggle/button in the export window.
- After export: share to TikTok/YouTube from the next window;
  an **Open folder** button on the completion screen is claimed by
  two MEDIUM sources (YouTube description "Open folder trick";
  zadilog article "Open Folder button on the export completion
  screen"; capcutguide "CapCut documents an Open folder button").

Hollyland article (MEDIUM-DESKTOP, explicitly "CapCut PC Desktop
version 8.5.0"), export phase order as written: Resolution →
Bit rate (Lower, Recommended, Higher, Custom) → Codec (H.264 or
HEVC (H.265)) → video format (MP4, MOV) → scroll to audio section,
Format dropdown (MP3, WAV, AAC — no FLAC mentioned) → Export.
It does not mention Title, cover, destination, frame rate in the
export phase (frame rate is in its Modify phase), or copyright
check. Its later "quality slider" tiers (Recommended / High /
Higher) contradict its own dropdown list — internal inconsistency,
treat "High" tier wording as AMBIGUOUS.

EditLogic export article (MEDIUM/WEAK): claims the export window has
**Video / Audio / Image tabs** ("Make sure the Video tab is selected
(not Audio or Image)") and Bitrate **Custom → VBR/CBR → Higher**.
No other source in this pass confirms tabs or CBR/VBR; a second
WEAK source (weenytools) claims Custom → CBR. AMBIGUOUS — do not
build tabs or CBR/VBR from this alone.

TechPP icon guide (MEDIUM-DESKTOP, 2025-05-27) export screen list:
**AI Ultra HD** (AI upscale, needs internet), Bit rate, Codec,
Format, Framerate, **Sync exported videos to the space** (cloud
toggle), duration, **Folder** picker. AI Ultra HD and Sync-to-space
appear in no other source this pass — AMBIGUOUS/single-source.

YouTube (description-level): "CapCut PC Export Best Settings 2026 –
4K 60FPS (No Loss Quality)", channel not shown in fetched text,
https://www.youtube.com/watch?v=-iCxWja3pqI — chapters: Click Export
Button → Name & Save Location → Best Resolution & FPS → Bitrate,
Codec & Format → Start Export + Open Folder. Confirms a name field
+ save location exist on PC; exact labels not in description.
"How to Use CapCut for Beginners: Edit Your First Video", channel
not shown, https://www.youtube.com/watch?v=33axnstbo9o — desktop
walkthrough description: Export top right, name the file, choose a
save folder, MP4 + 1080p, match frame rate.

Mobile contamination warning: one YouTube result ("How To Change
Capcut Export Settings", https://www.youtube.com/watch?v=PnhnJD9axA0)
describes tapping, AI UHD next to Export, Smart HDR / SDR (BT.709) —
that is the **mobile** export sheet. Exclude from desktop.

### Vexora now (src/components/ExportPanel.tsx, ExportMenu.tsx)

Export button opens a Web-evidenced drawer (Share for review / Share
as presentation / Share on social grid / Download); Download opens
"Export settings": Video cover (static thumbnail, not editable),
Name, Destination (text only: "Chosen in the save dialog" /
"Downloads"), Resolution 360p–8K with "(Recommended on TikTok…)"
labels, Quality (High quality / Recommended quality / Fast
exporting — Web wording) **and** Bit rate (Lower/Recommended/
Higher/Custom + Kbps) kept in sync, Frame rate 24/25/30/50/60,
Format MP4/MOV, Codec H.264 / HEVC (H.265) / AV1, Export audio
checkbox with MP3/WAV/FLAC, Export + Close buttons. No copyright
check (deliberate, documented in code), no AAC, no folder picker,
no Open-folder completion step, cover not editable.

### Concrete gaps (clear evidence only)

1. **AAC missing** from Export audio formats (desktop list is
   MP3/WAV/AAC/FLAC; ours MP3/WAV/FLAC).
2. **Title vs Name**: desktop field is "Title" per official copy;
   ours is "Name" (Web wording). Label-only gap.
3. **Cover is editable on desktop** ("choose/edit cover"); ours is a
   fixed thumbnail with no edit affordance.
4. **Destination is a folder picker on desktop**; ours is static
   text. Exact desktop label still AMBIGUOUS ("Export to" unproven).
5. **Quality field is Web-only**: no desktop source this pass shows
   a separate Quality (High/Recommended/Fast) field next to Bit
   rate; desktop has Bit rate tiers only. Ours shows both (documented
   sync hack). Desktop-exact would drop Quality.
6. **Run a copyright check** exists on desktop; ours omits it
   (already a known deliberate omission — no real check behind it).
7. **Open folder** after export: claimed by 3 sources, ours has no
   completion step with it. MEDIUM confidence.
8. Resolution list: desktop official enumeration starts at 480p and
   (older) ends at 4K; ours 360p–8K with TikTok recommendation
   labels (Web). Which rungs current desktop shows is AMBIGUOUS;
   the TikTok labels are Web-only, not desktop-evidenced.

---

## 2. Settings dialog interior

### What desktop sources say

No source lists the full tab set in one place. Assembled:

- **General → Language** (STRONG: official route "Settings → General
  → Language", pick language, **Save**, restart if prompted —
  capcutguide summarising CapCut's language guide).
- **Draft** tab: **Save to** (draft folder path + folder button),
  **Cache size** with trash icon beside it; clicking it opens a
  **"Clear cache files?"** confirm dialog (warns stickers/effects/
  materials must be downloaded again; does not affect history
  projects) with **OK**; then **Save** closes Settings
  (STRONG-DESKTOP: DelftStack transcription of a filmed Windows
  8.5.0 session, cache 355.04MB → 11.76MB on camera; corroborated
  by sekin/capcutguide "Settings → Draft → Cache Size → trash icon
  labelled Clear Cache", "Settings > Draft > Save to").
  - Naming conflict: EditLogic says the same Save to / Cache Size /
    **Auto-delete** options are on a **Project** tab. capcutguide
    says "Draft or Project section; the label depends on the build".
    AMBIGUOUS tab name across builds; "Draft" is the filmed one.
  - Cache size is shown as a size (e.g. 355.04MB), not a count.
- **Performance**: **Proxy** switch + **Resolution** dropdown
  **720P / 540P** (540P lowest; note: only material above the proxy
  resolution is converted), then **Save**
  (STRONG-DESKTOP DelftStack film — but note: in that film Proxy is
  reached via Details → Modify → Project settings → Performance tab,
  NOT via general Settings; other sources put Proxy at
  Menu → Settings → Performance. Both routes may exist, or builds
  differ — AMBIGUOUS, see §7).
  Hardware toggles: **Hardware-accelerated encoding** /
  **Hardware-accelerated decoding** (sekin, citing CapCut help);
  EditLogic words them **"Speed up hardware decoding" / "Speed up
  hardware encoding"** with Save. Exact wording AMBIGUOUS.
- **Version → Check for updates** (STRONG: official desktop route,
  capcutguide + capcut.com resource page "open Settings, go to
  Version, and select Check for updates"). "About → Check for
  Updates" also appears in secondary sources (sekin) — AMBIGUOUS
  older/alternate label.
- **Shortcuts**: a Shortcuts panel exists, opened from the
  **keyboard icon at the top right of the editor** (inputzen, read
  from installed 9.9.0) or **Help menu → Shortcut** / main menu next
  to Settings (editlogic/droidcrunch). Categories: **Timeline /
  Player / Basic**. Whether it is a Settings *tab* is not evidenced
  this pass. Rebinding is disputed: inputzen "We haven't found a way
  to change single shortcuts… shows the keys of the current preset"
  vs droidcrunch/editlogic "click binding, press new keys, conflict
  warning, reset option". AMBIGUOUS.
- Entry points: **Menu (top-left) → Settings** inside the editor;
  **gear icon top-right → Settings** on the home screen (DelftStack
  film; home menu also shows version 8.5.0).

Not evidenced this pass: Theme, Input preferences, Automatic
updates as General-tab rows (ours carries them on earlier
walkthrough citations only — this pass neither confirms nor refutes).

### Vexora now (src/components/SettingsDialog.tsx)

Tabs: General / Draft / Performance / Version / Shortcuts.
General: Language, Theme (Dark/Light), Automatic updates checkbox,
Input preferences (Default / Left-handed mouse). Draft: Cache Size
(count of entries) + trash button, no Save to, no confirm dialog,
no Save button. Performance: Proxy checkbox (no resolution
dropdown), Hardware-accelerated encoding/decoding checkboxes, Save
button. Version: UpdatesPanel (Check for updates). Shortcuts: flat
list (no Timeline/Player/Basic categories), read-only here;
rebinding lives in ShortcutsPanel.tsx (click + press keys + Reset
to defaults).

### Concrete gaps

1. **Draft → Save to** (path + folder picker) missing entirely.
2. **Cache size format**: desktop shows MB size; ours shows entry
   count. Desktop has **"Clear cache files?" confirm + OK**; ours
   clears immediately. Desktop Settings closes with **Save**; ours
   has no Save on Draft/General.
3. **Proxy Resolution (720P/540P) dropdown** missing from Settings
   UI (store still has proxyResolution 540 default; UI was removed
   in v1.0.36 as then-unevidenced — it is now evidenced).
4. Shortcuts list has no **Timeline / Player / Basic** categories.
5. General-tab Theme / Input preferences / Automatic updates remain
   unverified by this pass (not proven wrong — AMBIGUOUS).

---

## 3. Editor top bar menus

Desktop sources agree on: **Menu** top-left (contains at least
Settings; Help/Shortcut nearby), project name, **Share** and
**Export** top-right (Export is the prominent/blue/teal button),
a **keyboard (Shortcuts) icon** in the top toolbar/right area
(inputzen: "keyboard icon at the top right of the editor";
droidcrunch/editlogic similar; TechPP top-right bar order:
**Windows/layout icon → Shortcuts → Share → Export**, layout icon
opens window-placement presets incl. default/media/attributes and
reset layout), and an **AI Generate** entry in the top toolbar
(official help: 'Click "AI Generate" in the top toolbar';
right-click clip → AI Tools → Remove Background). Auto-cut help
also mentions Edit → AI Tools → Auto Cut — an **Edit** menu is
claimed there but nowhere else; AMBIGUOUS (may be Mac menu bar).
The Mac "CapCut / Edit / Clip / Transform / Autocut…" menu-bar map
in the tashisleepy GitHub notes is Mac + partly "expected", not
Windows evidence — exclude.

No public source this pass enumerates the Windows **Menu** dropdown
contents (New project / Shortcuts / Settings / Help / Check for
updates / Feature usage / Task bar / Sidebar / Timeline in ours
come from earlier repo walkthroughs, not from this pass).

Vexora now (TopBar.tsx): logo, Menu dropdown (above list),
"Auto saved: HH:MM:SS", centred editable project name, hide-sidebar
+ hide-timeline icons, "◆ Unlock for -" pill, Share, Export.
No keyboard icon, no layout-presets menu, no AI Generate button.

Concrete gaps:
1. **Shortcuts keyboard icon in top bar** — multiple desktop
   sources; ours deliberately removed it (D9) and opens Shortcuts
   only from Menu. Evidence now favours the icon existing on
   desktop (position: top-right area, before Share per TechPP).
2. **Layout/windows presets menu** (TechPP single MEDIUM source) —
   ours has two hide toggles instead. MEDIUM confidence only.
3. **AI Generate** top-toolbar entry (official help) — ours has no
   such top-bar button. Exact placement/label styling AMBIGUOUS.

---

## 4. Right-click context menu on a timeline clip

Public desktop sources confirm only individual items, never the
full menu or its order:

- **Copy**, **Paste** (right-click clip → Copy; right-click
  destination → Paste) — multiple MEDIUM sources.
- **Duplicate**: "may appear in some versions or for some items, but
  is not a consistent command across CapCut Desktop" (itechguides);
  online editor has it, desktop is build-dependent. AMBIGUOUS.
- **Separate audio** (right-click video clip → Separate audio;
  audio drops to its own track) — MEDIUM, consistent. (Mobile word
  is Detach; shortcut-panel word is Extract/Restore audio.)
- **Split scene / Split scenes** (right-click clip → choose it;
  AI divides into scenes) — official resource + secondary.
  Singular/plural label AMBIGUOUS.
- **Create compound clip** (right-click → Create compound clip) —
  secondary + YouTube description (compound-clip trick video,
  https://www.youtube.com/watch?v=ZPUZjTh7UgE, description-level;
  same description claims right-click → **Preprocess** the compound
  clip — single-source, AMBIGUOUS, and from a "free Pro" trick
  video, treat with suspicion).
- **AI Tools** submenu → **Remove Background** (official help,
  STRONG for existence).
- Split via toolbar/shortcut is confirmed; Split as a context-menu
  item is assumed by listicles but not directly evidenced this pass.

Vexora now (TimelineShell.tsx clip menu, in order): Split (Ctrl B),
Copy (Ctrl C), Cut (Ctrl X), Paste (Ctrl V), Duplicate (Ctrl D),
Delete (Backspace), Ripple delete (Shift+Delete), Replace (Choose
File), Export, Transcript-based editing, Separate audio
(Ctrl Shift S), Split scene, Freeze, Crop, Reverse/Un-reverse,
Flip › (Horizontal/Vertical), Overlay › (Add overlay (Choose
File)), Arrange › (Link/Unlink, Group (Ctrl+G), Ungroup
(Ctrl+Shift+G), Make compound clip, Break apart (Alt+Shift+G),
Open compound), Add overlay (Choose File).

Concrete gaps:
1. **AI Tools submenu** (at least Remove Background) missing from
   clip context menu.
2. Label: desktop **Create compound clip** vs ours "Make compound
   clip" (inside Arrange submenu; desktop placement unknown).
3. Everything else in our menu (Cut, Replace, Export, Transcript,
   Freeze, Crop, Flip, Overlay, Arrange…) was **not** confirmed or
   denied by public sources this pass — order remains unverified
   publicly. Do not treat silence as absence.

---

## 5. Keyboard shortcuts

Best source: inputzen.com/shortcuts/capcut — "read from the
Shortcuts panel of the installed CapCut 9.9.0 on a Mac, default
preset, copied by hand from screenshots"; Windows keys mapped
Cmd→Ctrl, Option→Alt. 66 shortcuts, 3 categories. This is the
closest thing to ground truth found; still Mac-panel-derived.

Timeline (44 claimed; list as published, Windows mapping):
Split Ctrl+B · Split all Ctrl+Shift+B · Select mode A ·
Split mode B · Select leftward [ · Select rightward ] ·
Main track magnet P · Auto snapping N · Linkage switch ~ ·
Preview axis switch S · Zoom in Ctrl++ · Zoom out Ctrl+- ·
Activate/Deactivate clip V · Extract/Restore audio Ctrl+Shift+S ·
Add marker M · Add marker with new color Alt+M ·
Go to next marker Shift+M · Go to previous marker Alt+Shift+M ·
Locate to first frame Home · Locate to last frame End ·
In point I · Out point O · Select by clip Shift+X ·
Deselect Alt+X · Group Ctrl+G · Ungroup Ctrl+Shift+G ·
Show speed panel Ctrl+R · Curve speed Shift+B ·
Create compound clip (subproject) Alt+G ·
Undo compound clip (subproject) Alt+Shift+G ·
Volume +0.1dB Ctrl+. · Volume -0.1dB Ctrl+, ·
In Shift+Enter · Shuttle left J · Shuttle stop K ·
Shuttle right L · Delete left Q · Delete right W ·
Show/Hide keyframe panel Alt+K · Add keyframe Alt+Shift+K ·
Step forward many frames Shift+Left · Step back many frames
Shift+Right (labels look swapped vs arrows — AMBIGUOUS/typo) ·
Zoom to fit timeline Shift+Z · Record screen Ctrl+Alt+P.

Player (7): Play/Pause Space · Enter/Exit full screen
Ctrl+Shift+F · Zoom in player Alt++ · Zoom out player Alt+Shift+- ·
Zoom to fit player Alt+Shift+Z · Show/hide rulers Ctrl+Alt+R ·
Show/hide guides Ctrl+;.

Basic (15): Copy Ctrl+C · Cut Ctrl+X · Paste Ctrl+V ·
Copy attributes Ctrl+Shift+C · Paste attributes Ctrl+Shift+V ·
Delete Backspace · Undo Ctrl+Z · Redo (shown as Reset)
Ctrl+Shift+Z · Import media Ctrl+I · Export Ctrl+E ·
New project Ctrl+N · Dictate Ctrl+D · Back to edit Ctrl+Alt+Q ·
Quit (Mac only) · Full screen (Mac only).

Corroborated by droidcrunch/editlogic/fastshortcuts (MEDIUM):
Ctrl+B, Q/W delete left/right, Space, Left/Right frame step,
Up/Down prev/next cut, Shift+Z, A/B modes, [/], group/ungroup,
Alt+G compound, Ctrl+Shift+S extract, Alt+K keyframe panel,
Ctrl+R speed, Shift+B curve, Ctrl+./, volume, P/N/~/S toggles,
Ctrl+=/- zoom, Ctrl+Shift+F fullscreen, Ctrl+C/X/V, Ctrl+Z /
Ctrl+Shift+Z, Backspace delete, Ctrl+N new, Ctrl+I import,
Ctrl+E export, Ctrl+Q quit (claimed Windows too — conflicts with
inputzen Mac-only), remapping (disputed, §2).
Weak/conflicting claims to ignore without more proof: Ctrl+S save,
Ctrl+O open, Ctrl+W close, Ctrl+P project settings, Ctrl+T text,
Ctrl+L lock track, Ctrl+K split, Ctrl+F flip, Ctrl+1..4 panels,
S = split (one Instagram tutorial summary; likely remapped/custom
or wrong), V = select tool, [ ] = trim (keyboardcontrols listicle
contradicts inputzen on several — WEAK).

Vexora now (lib/shortcuts.ts, 61 actions): largely the inputzen set
plus Select all Ctrl+A, Ripple delete Shift+Delete, Redo alt
Ctrl+Y, frame step Left/Right, prev/next edit Up/Down, Hand tool H,
Insert text Ctrl+T, Lock track Ctrl+L, Duplicate Ctrl+D,
Clear selection Esc, Previous marker Ctrl+Shift+M.

Concrete gaps vs inputzen 9.9.0 panel:
1. **Ctrl+D is Dictate** in the panel; ours binds Ctrl+D to
   Duplicate (Duplicate is not in the 66 at all).
2. **Import media Ctrl+I** and **New project Ctrl+N** missing in
   ours (no such actions).
3. **Add keyframe Alt+Shift+K** missing.
4. **Record screen Ctrl+Alt+P** missing.
5. Player: **Zoom in/out player (Alt++ / Alt+Shift+-), Zoom to fit
   player Alt+Shift+Z, Show/hide rulers Ctrl+Alt+R, Show/hide
   guides Ctrl+;** missing.
6. **Go to previous marker is Alt+Shift+M**, ours Ctrl+Shift+M.
7. **In = Shift+Enter** present in ours as "Play from In point" —
   same binding, label differs. **Back to edit Ctrl+Alt+Q** missing.
8. Labels: "Extract/Restore audio" (ours Separate audio),
   "Delete left/right" Q/W (ours Ripple trim start/end to
   playhead), "Auto snapping" N (ours Attach), "Linkage switch",
   "Preview axis switch", "Locate to first/last frame",
   "Create/Undo compound clip (subproject)".
9. Ours-only bindings not in the 66 (Select all, Ripple delete,
   Hand, Insert text, Lock track, Duplicate, Esc clear, Up/Down
   edit points, Left/Right frame step): frame-step/edit-point are
   corroborated by MEDIUM sources despite absence from inputzen's
   list (inputzen list may be incomplete — 44 claimed vs ~40 rows
   fetched); the rest are AMBIGUOUS, not proven wrong.

---

## 6. Timeline toolbar icons (+ CF-143)

TechPP (MEDIUM-DESKTOP, 2025) left-to-right, left cluster:
Select tool (dropdown: select / split mode / left selection) →
Undo → Redo → Split → **Split and Delete Left** → **Split and
Delete Right** → Delete → Add a Marker → Freeze → Reverse →
Mirror → Rotate → Crop Ratio → Transcript → Split Screens
(= Split scene). Right cluster: Microphone (voiceover) →
Main track Magnet on/off → Autosnapping → Linkage on/off →
Preview Axis on/off → Zoom to fit timeline → zoom slider (+/-).
VicVideoPic tutorial (MEDIUM, 2024) agrees in substance: select/
split/select-left/right first icon, split, marker (name/colour),
clip-selected icons incl. Freeze, right side Main Track Magnet,
Autosnapping, Preview Axis, Zoom to fit, zoom cursor, and a
**keyframe diamond icon** at the right. Filmora's CapCut timeline
page (WEAK/SEO) adds Remove Background, Auto Adjust, Enhance
Visual, Extract Audio, Enhance Audio to the toolbar — unconfirmed.
Official resource: basic tools "located just above the timeline
track": Split, Crop, Freeze, Reverse, Rotate, Flip.

Note: several sources say clip tools (Freeze/Reverse/etc.) appear
**when a clip is selected**; exact show/hide behaviour AMBIGUOUS.

Vexora now (TimelineShell.tsx toolbar): Add track (+⌄: Video/
Audio/Text/Stickers/Effects/Adjustment), Select (⌄ Select all/
Select none), A, B, Undo, Redo, Split, Delete, Ripple toggle,
Ripple delete, Add marker, Markers list, Reverse, Crop, Flip
horizontal, Freeze, Transcript-based editing, Split scene,
Create from reference, Download clip (when selected), Voiceover;
right: Main track magnet, Linkage, Attach, Preview axis, zoom
-/slider/+, Full screen, Hide timeline.

Concrete gaps:
1. **Split and Delete Left / Right toolbar icons** (Q/W as
   buttons) missing — ours has Ripple/Ripple-delete instead, which
   no desktop toolbar source this pass lists.
2. **Rotate** and **Mirror** toolbar icons missing (ours: Flip
   horizontal only; Flip vertical only in context menu).
3. **Zoom to fit timeline icon** missing from toolbar (ours:
   Shift+Z keyboard only; toolbar has Full screen + Hide timeline
   at that end instead).
4. **Keyframe diamond** at toolbar right (single MEDIUM source) —
   ours has none there. MEDIUM confidence.
5. Add-track (+), A/B letter buttons, Markers-list, Create from
   reference, Download clip in toolbar: not in TechPP/VicVideoPic
   lists (may be newer-build or ours) — AMBIGUOUS, not proven wrong.

### CF-143 — two sparkle icons with "✦23" badge: STILL UNIDENTIFIED

No source found in this pass identifies two sparkle/star icons in
the timeline toolbar left cluster, with or without a numeric badge.
Candidates that exist elsewhere in desktop CapCut but are **not**
evidence for these icons: AI Generate (top toolbar, official),
AI Tools (right-click submenu, official), AI Expand/Extend,
AI Remove, Effects tab (sparkle/star icon in left panel per
tashisleepy Mac notes). The "23" reads like a credit cost/balance,
and official credits help confirms AI actions show credit costs —
but assigning either icon to AI Generate/AI Expand/etc. would be
guessing. **Record-only stands; needs a live hover/tooltip check.**

---

## 7. Project ratio/settings + preview controls

### Project settings (Details → Modify)

- Nothing selected → right panel **Details** with **Modify** button
  (bottom of panel) → **Project settings** dialog
  (STRONG-DESKTOP DelftStack film; Hollyland; Primal Video).
- Modify/Project settings fields (Hollyland 8.5.0, in written
  order): **Timeline settings** heading → **Aspect ratio** dropdown
  (e.g. 9:16) → **Resolution** dropdown (custom) → **Frame rate**
  dropdown → **Color space** → rename project → **Save**.
  Primal adds: project name, **whether media gets copied into the
  project folder or files are pointed to**, aspect ratio/resolution/
  frame rate, **Original/Adapted** auto-match to first clip.
  Grasp course: Details → Modify → Resolution (1920x1080) + Frame
  rate (30) → Save.
- DelftStack film: Project settings also has a **Performance tab**
  with Proxy switch + Resolution 720P/540P + Save, and Details shows
  "Proxy: Turned off". So Project settings is tabbed (at least
  Timeline settings + Performance) in 8.5.0 — exact tab set/order
  AMBIGUOUS. This conflicts with sources placing Proxy only in
  general Settings → Performance; both may exist.
- Details panel also shows **Path** / **Saved** for the open project
  (capcutguide) — consistent with ours showing Name/Path/Imported
  media/Arrange layers/Proxy/Aspect ratio/Resolution/Color space.

Vexora now: Details panel + Modify → "Project settings" dialog with
Aspect ratio select (16:9, 9:16, 1:1, 4:5, 4:3, 2:1, 21:9, 3:4),
Resolution width/height number inputs, Frame rate (fps) number
input, Cancel/Save. No Timeline settings heading, no Color space
field in Modify (shown read-only in Details), no project-name field
in Modify, no copy-vs-point media choice, no Performance/Proxy tab
in Modify, Resolution/Frame rate are free numbers not dropdowns.

Concrete gaps:
1. **Color space** selectable in Modify (Hollyland) — ours read-only
   "Rec. 709 SDR" in Details only.
2. **Performance tab (Proxy + 720P/540P) inside Project settings**
   (filmed 8.5.0) — ours has Proxy switch in Details + checkbox in
   Settings, no resolution dropdown anywhere in UI.
3. Resolution/Frame rate as **dropdowns** vs ours number inputs;
   dropdown option lists not fully evidenced — AMBIGUOUS values.
4. Media copy-vs-point choice in Modify (Primal single MEDIUM
   source; ours Details shows fixed "Stay in original location").

### Ratio + preview controls

- **Ratio button beneath/below the preview** (YouTube beginners
  description; Movavi: bottom-right of Player, **shows current
  ratio e.g. Original or 16:9**, presets 16:9, 9:16, 1:1, 4:3, 3:4,
  21:9, 2:1, **1:2, 1.85:1**, Original, **Custom** width/height —
  preset tail is single-source MEDIUM/WEAK, AMBIGUOUS).
- **Playback quality button under the preview reading "Full"**,
  menu: **Full / Medium quality / Low quality** (DelftStack film,
  STRONG-DESKTOP; menu notes "no impact on exported video").
  Other wordings: Full Quality / High Quality (capcutguide citing
  official help), Best quality / Best performance (multiple MEDIUM;
  one source puts Best quality/performance under the preview "≡"
  menu → Preview). Exact label set AMBIGUOUS across builds, but a
  preview-quality selector at the preview is certain.
- Preview bottom area also: play/pause, timecode, fit-to-screen,
  aspect ratio, full screen (TechPP/Movavi). Preview top-right
  "…" / three-lines menu exists (TechPP: telescope colour?, frame
  expand, **take a picture of current frame / save frame** —
  garbled, AMBIGUOUS; creatortribune: three-lines above preview →
  Preview → Best quality/Best performance).

Vexora now (PreviewArea.tsx): title "Player-Timeline 01", ≡ menu
(Loop / Safe zones / Thirds grid / Fullscreen), bottom bar:
timecode, play/pause, **Full** (= fill preview area), fit icon,
**Ratio** button (label always "Ratio", menu: Original, 16:9, 4:3,
2:1, 9:16, 1:1, 3:4, 4:5, 21:9), fullscreen icon. Preview quality
exists in store (quality/performance) but no Full/Medium/Low menu
in the preview bar.

Concrete gaps:
1. **"Full" means playback quality on desktop** (Full/Medium/Low
   quality menu); ours "Full" = fill preview area. Same slot,
   different function/label set — clear mismatch.
2. **Ratio button shows current ratio** (Original/16:9/…) on
   desktop; ours always reads "Ratio".
3. Ratio presets 1:2 / 1.85:1 / Custom claimed (single source) —
   AMBIGUOUS, do not build yet.
4. ≡ preview menu contents (Loop/Safe zones/Thirds grid in ours)
   not confirmed by desktop sources this pass; Best quality/Best
   performance and capture-frame are claimed instead — AMBIGUOUS.

---

## Sources

YouTube (description-level only; channel not shown in fetched text):
- "CapCut PC Export Best Settings 2026 – 4K 60FPS (No Loss Quality)"
  https://www.youtube.com/watch?v=-iCxWja3pqI
- "How to Use CapCut for Beginners: Edit Your First Video"
  https://www.youtube.com/watch?v=33axnstbo9o
- "Use CapCut Pro for FREE Forever (No Login, No Hack)" (compound/
  preprocess claim) https://www.youtube.com/watch?v=ZPUZjTh7UgE
- "Montaggio Video Completo DA ZERO… (Tutorial ITA)" (desktop
  chapters: magnet/snapping/linkage/preview axis, preview quality,
  export) https://www.youtube.com/watch?v=I0sNJmID8zM
- Excluded as mobile: "How To Change Capcut Export Settings"
  https://www.youtube.com/watch?v=PnhnJD9axA0

Official CapCut (help/resource):
- https://www.capcut.com/resource/how-to-use-capcut (cover, title,
  destination, export fields)
- https://www.capcut.com/resource/capcut-vs-premiere-pro (Export
  audio; 24–60fps)
- https://www.capcut.com/resource/deflicker-premiere-pro (title,
  destination, 480p–4k, audio MP3/WAV/AAC/FLAC)
- https://www.capcut.com/resource/youtube-audio-recorder (Export
  audio MP3/AAC/FLAC, Run a copyright check)
- https://www.capcut.com/resource/youtube-video-viral (480p–4K,
  quality lower/recommended/higher/customized, 24–60fps)
- https://www.capcut.com/resource/video-compression (desktop export
  window fields)
- https://www.capcut.com/help/how-to-use-credits (right-click AI
  Tools → Remove Background; AI Generate top toolbar)
- https://www.capcut.com/resource/ai-generation-and-full-timeline-editing-in-capcut-desktop
  (Settings → Version → Check for updates; AI Generate; 8K claim)
- https://www.capcut.com/help/how-to-use-auto-cut (Edit → AI Tools
  claim, ambiguous)

Third-party desktop articles:
- DelftStack, "How to Fix Dropped Frames in CapCut" (filmed Windows
  8.5.0 transcription) https://www.delftstack.net/apps/capcut/fix-dropped-frames-in-capcut/
- Hollyland, "Best Export Settings from CapCut Desktop for YouTube
  Shorts" (8.5.0) https://store.hollyland.com/apps/arenza/blogs/creator-hub/best-export-settings-from-capcut-desktop-for-youtube-shorts
- InputZen, "CapCut Keyboard Shortcuts" (installed 9.9.0 panel)
  https://inputzen.com/shortcuts/capcut
- TechPP, "What Do Various Icons and Symbols Mean in CapCut Desktop"
  https://techpp.com/2025/05/27/capcut-desktop-icons-symbols-meaning/
- Primal Video, "CapCut for PC & Mac: Beginner Tutorial 2026"
  https://primalvideo.com/guides/capcut-for-pc-mac-tutorial/
- Movavi, "CapCut for PC: Step-by-Step Editing Guide"
  https://www.movavi.com/adv/capcut-for-pc.html
- EditLogic export/shortcuts/drafts pages
  https://editlogic.io/best-export-settings-for-capcut-pc/ ·
  https://editlogic.io/capcut-keyboard-shortcuts-pc/ ·
  https://editlogic.io/where-are-capcut-drafts-stored-windows/
- DroidCrunch shortcuts https://droidcrunch.com/keyboard-shortcuts-for-capcut/
- Sekin lag guide (Draft/Cache, Performance hardware toggles)
  https://sekin.in/how-to-fix-lag-in-capcut-pc-full-guide/
- CapCutGuide (language, save location, aspect ratio, preview
  quality) https://capcutguide.com/change-language-in-capcut/ ·
  https://capcutguide.com/where-does-capcut-save-projects/ ·
  https://capcutguide.com/how-to-change-aspect-ratio-in-capcut/ ·
  https://capcutguide.com/capcut-video-blurry-after-import/
- VicVideoPic PC tutorial https://vicvideopic.com/capcut-video-editing-tutorial-for-pc/
- iTechGuides duplicate (Duplicate inconsistency)
  http://itechguides.com/how-to-duplicate-clips-in-capcut-pc/

## Ambiguous — do not build from this pass alone

Export Video/Audio/Image tabs; CBR/VBR; AI Ultra HD in export;
Sync exported videos to the space; exact "Export to" label; 360p /
8K rungs; Settings tab name Draft vs Project; About vs Version;
hardware toggle exact wording; Theme/Input/Automatic-updates rows;
shortcut rebinding existence; Ctrl+S/O/W/P/T/L claims; Duplicate
in desktop context menu; Preprocess compound; toolbar Remove
Background/Auto Adjust/Enhance items; ratio presets 1:2/1.85:1/
Custom; preview ≡ menu contents; CF-143 sparkle icons (still
unidentified — live hover check needed).
