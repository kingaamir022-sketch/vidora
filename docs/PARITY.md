# Vidora — Parity Matrix (Rule 12.2)

> **Reference rule (user, 2026-11-22 19:26 PKT): the reference is CapCut,
> same as CapCut. When the user is not available, check CapCut yourself
> live (cloud browser, CapCut Web — the desktop app cannot run on this
> VM), then build to match it. Wait at most 30 seconds for the user's
> approval; if she does not approve within 30 seconds, check and verify
> yourself and build anyway — never block.** This retrofit was built
> from a self-built reference (CapCut-desktop knowledge + standard
> professional-editor behaviour) with a Playwright self-audit; where a
> card was uncertain it stayed marked ASSUMED. **A live CapCut Web
> check ran on 2026-11-22 (20:02–20:13 PKT, recorded in
> `docs/reference/capcut/WEB-CHECK-2026-11-22.md`) and resolved 9 of
> the 10 ASSUMED items** — the correction round v0.3.2 applied them.
> A second live check ran on 2026-11-23 (07:02–07:06 PKT,
> `docs/reference/capcut/WEB-CHECK-2026-11-23.md`) covering the Audio
> and Text tabs; Export was still blocked by sign-in then. On
> 2026-11-23 07:08–07:12 PKT the user logged in via the login card
> and the Export menu was checked signed-in (WEB-CHECK-2026-11-23.md
> §3): Share for review / Share as presentation / Share on social /
> Download, with Download offering 360p–4k, quality High/Recommended/
> Fast, 24/25/30/50/60fps, MP4/MOV. **X-EXPORT is now MATCH on that
> Web evidence** — note clearly: evidence is CapCut Web signed-in;
> desktop export may differ. Vidora covers the common subset
> (480–1080p, 24–60fps, MP4/WebM); 2K/4K, 25/50fps, MOV and quality
> tiers are Phase 8. A full signed-in walkthrough ran on 2026-11-23
> (07:16–07:28 PKT, `docs/reference/capcut/FULL-WALKTHROUGH-2026-11-23.md`)
> covering home, Library, all 11 editor tabs, the top bar, preview,
> timeline toolbar + right-click menu, the right inspector and the
> shortcuts dialog; the Phase 3 behaviour cards were updated from it
> (H-TRACK, I-CAPTION-AUTO and I-TRANSCRIPT resolved to ASSUMED on
> Web evidence; H-DRAW and I-TRANSLATE stay UNKNOWN — no draw/pen
> tool or translation UI was found in any check).
> **Correction round v1.0.1 (2026-11-25):** the user ordered a
> complete CapCut clone (only the app name and logo stay our own — Vexora since v1.0.26) and
> sent 10 desktop screen-recording videos (~13 min) as the primary
> reference (`docs/reference/capcut/VIDEOS-2026-11-25.md`). The
> 114-item diff list (`docs/CAPCUT-FIX-2026-11-25.md`) was worked
> through item by item; the app was re-screenshotted at 1920×1080
> (`audit/capcut-fix/after/`, 21 shots, 0 page errors) and compared
> against the 30 desktop screenshots and the video frames. 9 rows
> were deleted (features CapCut lacks, removed by design) and 12
> ASSUMED rows were verified to MATCH. Rows that stay ASSUMED are
> the ones no screenshot, video or walkthrough ever showed (AI-tool
> engines, procedural content, export extras, cloud, CI/Docker).


One row per feature/panel/screen for Phases 0–6 (Phase 3 H/I cards are
behaviour cards + audit only, not matrix rows yet). Status legend:
**MATCH** — implemented and behaving like the reference;
**ASSUMED** — reference behaviour was not certain, so the most common
industry-standard behaviour was chosen and marked in the behaviour
card; **DIFF-FIXING** — a difference found by the audit, being fixed;
**INTENTIONAL-DIFF** — deliberately different (see
`docs/INTENTIONAL_DIFFS.md`; never a bug); **NEEDS-SCREENSHOT**
(v1.0.36) — implemented from the best available evidence, but the
desktop CapCut surface was never observed, so the row is not claimed
as MATCH until a user screenshot/recording settles it (list in
`docs/behavior/P18-NO-INVENTION.md`).

Layout / Controls / Behavior / Shortcut / Workflow-steps columns use:
✓ = matches, ~ = assumed/partial, — = not applicable.

> **Certainty correction (v1.0.35, overnight A-Z audit A):** the
> matrix counts **102 rows — 86 MATCH, 16 INTENTIONAL-DIFF, 0 rows
> whose Status cell says ASSUMED** — but that overstates certainty.
> Several ASSUMED/unobserved surfaces are folded into MATCH rows:
> desktop Export dialog layout, Settings layout, login method
> order, font list/order, desktop Audio tab contents, Animation
> Out/Combo grids + exact per-name motion, and per-tile Pro
> attribution were never observed in CapCut evidence; their
> placement follows Web + observed slots and is **ASSUMED**, as
> recorded in the row notes and `docs/behavior/P17-OVERNIGHT-AZ.md`.
> Read MATCH on those rows as "implemented in the observed slot",
> not "verified against desktop CapCut". Counts are unchanged in
> v1.0.35; no row was promoted on guesswork, and CF-143 (two
> unidentified `✦23` toolbar icons) remains unimplemented pending
> a user hover screenshot.

> **No-invention round (v1.0.36, 2026-12-13, P18):** the full
> ASSUMED/invented inventory is 120 grouped items (A 36 / B 36 / C 48,
> `audit/capcut-fix/v136/INVENTORY.md`); official-evidence hunt in
> `EVIDENCE-WEB.md`, invented-UI audit in `INVENTED-UI.md`, record in
> `docs/behavior/P18-NO-INVENTION.md`. Settings / login+Plans / Export /
> Audio / Fonts were rebuilt to evidenced labels only and invented
> extras removed (Apple+phone sign-in, export queue/review/social,
> font category groupings, fake model versions/notifications,
> "Included in this build" wording). Honest counts now: **102 rows =
> 84 MATCH + 16 INTENTIONAL-DIFF + 2 NEEDS-SCREENSHOT** (M-SETTINGS,
> X-EXPORT) — there is no "0 ASSUMED" claim: ASSUMED items still live
> inside other MATCH rows (desktop Audio contents, font list/order,
> animation motion, per-tile Pro, login desktop order inside M-AUTH)
> and are NEEDS-SCREENSHOT items in P18 until captured. Conflicts
> awaiting user decision: originals-in-slots legal exception,
> owner/accounts/templates, honest labels (P18).


> **Video-evidence round (v1.0.37, 2026-12-13, P19):** four new
> desktop recordings checked frame by frame
> (`docs/reference/capcut/videos-2026-12-13/VIDEOS-2026-12-13.md`):
> v20 editor (project "1213", import→preview→timeline→inspector),
> v21+v22 Home only (hover, no clicks), v23 a chat window (not
> CapCut, no evidence). Rows proven by v20–v22 cite them above
> (P0-SHELL, A-DASH, A-IMPORT, X-PREVIEW, X-AUTOSAVE) and stay
> MATCH. **Export dialog, Settings interior, login screen, font
> list and CF-143 hover names were still NOT shown** — M-SETTINGS
> and X-EXPORT stay **NEEDS-SCREENSHOT**, login/fonts/CF-143 stay
> NEEDS-SCREENSHOT inside their rows (P18/P19 list). Counts
> unchanged: **102 rows = 84 MATCH + 16 INTENTIONAL-DIFF +
> 2 NEEDS-SCREENSHOT**.

> **Live-check round (v1.0.38, 2026-12-13, P20):** live CapCut Web
> observed signed in (`docs/reference/capcut/LIVE-CHECK-2026-12-13.md`),
> desktop evidence winning conflicts. Login order/heading/footer,
> Export drawer + Export settings fields, font-dropdown shape, Audio
> sections and timeline tooltips aligned to the live check (Web source
> per item in the rows below); desktop Bit rate/Codec kept in Export,
> "AI fonts" and Audio "Trending" omitted honestly (no fitting
> feature / no usage data), Hide timeline without Ctrl+. (desktop
> binds it to volume), Web Settings (Account information / Spaces)
> NOT adopted — desktop General/Draft/Performance/Version/Shortcuts
> stay unchanged. **Desktop Export/Settings interior exact layout,
> desktop login/font exact and CF-143 hover names still NOT shown** —
> M-SETTINGS and X-EXPORT stay **NEEDS-SCREENSHOT**. Counts unchanged:
> **102 rows = 84 MATCH + 16 INTENTIONAL-DIFF + 2 NEEDS-SCREENSHOT**.

> **Desktop home tour round (v1.0.39, 2026-12-13, P21):** the
> user's 736 s desktop recording (signed-out then signed-in home
> tour) built surface by surface — rail order with expandable
> Spaces, signed-in ID/switch-account and rotating original promo;
> Home banner/6 tiles/suite; Templates filters/chips/cards; Video
> Studio + Design Studio headlines/chips/tabs; Create with AI
> ("Vexora AI") exact menu order + hover flyouts, Explore,
> Marketing Studio, Drama Studio, Canvas; Marketing tools
> ("Vexora Marketing AI"); Library signed-out state + tooltip;
> Spaces named header/brand colours+font. Third-party model names
> replaced with Vexora-original equivalents in the same slots;
> cloud generation/shared spaces/posting/MCP labelled coming soon,
> local prompt→editor-project generation real. **Desktop
> Export/Settings interior, desktop login/font exact and CF-143
> still NOT shown** — M-SETTINGS and X-EXPORT stay
> **NEEDS-SCREENSHOT**. Counts unchanged: **102 rows = 84 MATCH +
> 16 INTENTIONAL-DIFF + 2 NEEDS-SCREENSHOT**.

> **Complete video + YouTube round (v1.0.40, 2026-12-14, P22):**
> full 736 s video re-audited frame by frame (92 frames) — offer
> banner, Create header, Marketing Studio, Drama Popular features,
> Home help icon fixed. Full YouTube desktop audit (partA/B/C in
> `docs/reference/capcut/YOUTUBE-DESKTOP-CHECK-2026-12-14*.md`):
> Export Title/AAC, Settings Save to/Proxy Resolution/Image
> duration, Create/Undo compound clip, Auto/Custom removal, Chroma
> Color picker/Strength/Shadow, Jump out, Reduce noise, Normalize
> loudness. CF-143 still unidentified by any public source;
> M-SETTINGS/X-EXPORT exact interiors still NEEDS-SCREENSHOT.
> Counts unchanged: **102 rows = 84 MATCH + 16 INTENTIONAL-DIFF +
> 2 NEEDS-SCREENSHOT**.

> **Tiles-exact round (v1.0.41, 2026-12-14, P23):** every tile
> panel matched to desktop CapCut category rails/order/layout from
> the user screenshot + YouTube desktop evidence
> (`docs/reference/capcut/TILES-CHECK-2026-12-14.md`), original
> tiles in the same slots: Effects 152→360, Transitions 95→189 (Cartoon slot),
> Filters 39→183, Text 78→134 (Basic/WordArt/Social Media/Sports/
> Technology/Vlog/Aesthetic), Stickers 392→1,288 tiles (full rail,
> Featured first), Captions 23→41 (Glow/Frame/Aesthetic/Monoline/
> Multiline), Animation search + Cam Motion. Counts unchanged:
> **102 rows = 84 MATCH + 16 INTENTIONAL-DIFF + 2 NEEDS-SCREENSHOT**.

| Feature (card) | Layout | Controls | Behavior | Shortcut | Workflow | Evidence | Status |
|---|---|---|---|---|---|---|---|
| Branding & theme (P0-BRAND) | ✓ | ✓ | ✓ | — | ✓ | `design/tokens.json`, `public/logo.svg` · v1.0.26 (user orders 2026-12-09): app renamed Vidora → **Vexora** (display name only; appId/repo/keys unchanged), final logo artwork supplied by owner Muhammad Aamir (generated via ChatGPT at owner's request; neon violet/blue glass V + play triangle) applied to all logo slots + desktop icon; owner name added (Home footer, Help About, owner panel). App name/logo stay our own per the corrected CapCut rule — this row's status is unchanged | MATCH |
| Editor shell layout (P0-SHELL) | ✓ | ✓ | ✓ | — | ✓ | `docs/UI_LAYOUT.md`, audit screenshots · v1.0.2: widths verified at 1920×1080/100% (left 610 / preview 790 / Details 520) + `min(610px,32vw)` / `min(520px,28vw)` caps for narrow viewports · v1.0.37 (Dec 13 v20, `docs/reference/capcut/videos-2026-12-13/VIDEOS-2026-12-13.md`): Details rows/order/values re-proven (Name/Path/Imported media: Stay in original location/Arrange layers: Turned on/Proxy: Turned off/Aspect ratio: Original/Resolution: Adapted/Modify; "Free layer"+"Import material" superseded), top-bar pill "◆ Unlock for -", inspector tabs Video/Audio/Speed/Animation/Adjust — MATCH on this evidence; Path value stays honest browser-storage text (no filesystem path in browser), Color space row kept only for the has-clips-deselected state v20 never shows | MATCH |
| Dashboard lists & new project (A-DASH) | ✓ | ✓ | ✓ | — | ✓ | `Dashboard.tsx` · v1.0.14: Home is ONE scrollable page — dark top (teal "+ Create project" banner, 5 AI tiles, "AI-powered creative suite" carousel) + light below ("My projects" + two-row Showroom + floating prompt bar); first-run splash; Updates notice is a bottom-right popup; More tools page (7 tiles); sidebar scrolls independently; promo rotates 3 cards; app-level "Loading... N%" on navigation · v1.0.15: banner rebuilt to CapCut's measured size — 21.4% of the window height, one-way gradient #69E3E2→#39C9CA, dark badge + teal '+', big bold dark text; preview blur background now COVERS the bars (BUG-CF-179) and a black-opening video auto-seeks to its first content frame (BUG-CF-178) · v1.0.35 (overnight A-Z, P17): fake Loading overlay/pill REMOVED (navigation instant), top bar upload/feedback/settings-gear, AI tiles route to real editor tools, Showroom cards open templates, suite cards photo-style with corrected subtitle, sidebar labels via i18n, project search, desktop window Min/Max/Close wired via Electron bridge · v1.0.37 (v21/v22 Home-only, VIDEOS-2026-12-13.md): SIX AI tiles (AI video "Set ideas into motion" first, original "Vexora Video" pill in CapCut's model-badge slot, AI image pill removed) + suite order Video generation/Video Studio ("Create sounds, voiceovers, dubbing, and more.")/Design Studio/AI ad maker; sidebar Sign in/Join Pro/Home/Templates/Create with AI/Video Studio/Design Studio/More tools (Create with AI, Marketing tools)/Invite friends re-proven. CapCut promo card ("CapCut plugin For ChatGPT" / "Seed Audio") stays an original Vexora card; Management/Library/Spaces rows remain (user features, not in v21/v22 visible sidebar) — recorded diff in P19; AI ad maker subtitle cut off in frames, existing line unconfirmed · v1.0.39 (P21, desktop home tour video): rail Spaces expandable (user's space/Invite member/Create or join), signed-in avatar+name+ID+switch-account, rotating original promo (Vexora Audio/Vexora plugin), suite arrows both ways + "Long video to shorts"; Video/Design Studio, Create with AI flyouts, Explore/Marketing/Drama, Marketing tools page, Library signed-out state, Spaces header/brand kit aligned to the tour (original model names, cloud labelled coming soon) | MATCH |
| Rename / duplicate / delete (A-MANAGE) | ✓ | ✓ | ✓ | — | ✓ | `Dashboard.tsx` | MATCH |
| Aspect ratios (A-RATIO) | ✓ | ✓ | ✓ | — | ✓ | `TopBar.tsx` · v1.0.4: Ratio menu was clipped by the bottom bar's overflow-hidden group (BUG-CF-029, no option clickable) — now a direct child of the preview section; 1:1 kept square via JS-fitted box (BUG-CF-030); autosave flushes on unload so a ratio survives an immediate reload (BUG-CF-031); every option verified in Playwright | MATCH |
| Media import (A-IMPORT) | ✓ | ✓ | ✓ | — | ✓ | `MediaBrowser.tsx`, `lib/media.ts` · v1.0.2: CapCut-form Import box (28px teal "+" + "Import" inline + drag-and-drop subtext, whole box opens the file picker — verified) · v1.0.37 (v20): empty Import card + "No media? Create with these tools" + Generate/AI avatars/Record three-card row; post-import Import/Record/sort/filter + "All" + wide thumbnail (duration, dark "Added" badge, teal "+" adds, click previews) — MATCH on v20 evidence; search/folder controls remain below the header (functionality CapCut's frame does not show) | MATCH |
| Folders & search (A-FOLDERS) | ✓ | ✓ | ✓ | — | ✓ | `MediaBrowser.tsx` | MATCH |
| Built-in assets browser (A-ASSETS) | ✓ | ✓ | ✓ | — | ✓ | `MediaBrowser.tsx` (Backgrounds section, live counts, total 714) · Phase 5: real browser, no longer a placeholder | MATCH |
| Tracks (B-TRACKS) | ✓ | ✓ | ✓ | — | ✓ | `TimelineShell.tsx` · v1.0.16: magnet snap no longer chases the dragged object's own edges (CF-181 — a +72 px drag ended 6 px short); Ctrl/Cmd+click multi-select fixed (CF-182 — pointerdown used to clobber the selection); locked tracks refuse drags (CF-183) · v1.0.17: solo header button, per-track volume, double-click rename, height drag, track menu (hide/lock/solo/mute/rename/delete); v1.0.33: ducking UI built (PropertiesPanel Audio → Basic: 'Duck music under voice' toggle + 0–24 dB amount, wired to the existing mixer ducking math) — roles/mic pickers were already in PropertiesPanel/AudioPanel · v1.0.35: empty tracks always visible (Add track no longer looks dead), Effects/Adjustment track kinds, context menu clamped in viewport, clip ops type-gated, captions cue lane under the tracks (click seek + edit, no drag/trim yet) | MATCH |
| Split (B-SPLIT) | ✓ | ✓ | ✓ | ✓ | ✓ | `lib/timeline.ts` (splitClipAt) · v1.0.17: `Q`/`W` ripple-trim to the playhead, `Ctrl+Shift+B` split-all, both halves trimmable, no-selection fallback (split the main-track clip under the playhead) | MATCH |
| Trim & move (B-TRIM) | ✓ | ✓ | ✓ | — | ✓ | `TimelineShell.tsx` (frame snap, Attach toggle) · live check §1 · v1.0.17: independent edges, grow-back to the true source length, trim readout (total delta + resulting duration, e.g. `-2.00s · 8.00s`); trim drag no longer trapped by its own snap target (CF-198, `snapTrimDelta`) · v1.0.38 (P20, LIVE-CHECK-2026-12-13.md): timeline toolbar tooltips Split (Ctrl B), Turn off Attach (N), Zoom out (Ctrl -)/Zoom in (Ctrl +), Full screen (Shift Ctrl F), Hide/Show timeline, Download clip only when selected (Web source); Hide timeline has no Ctrl+. tooltip (desktop binds Ctrl+. to volume — desktop wins); CF-143 hover names beyond this set still NEEDS USER SCREENSHOT | MATCH |
| Delete / duplicate / copy / paste (B-EDIT) | ✓ | ✓ | ✓ | ✓ | ✓ | `TimelineShell.tsx`, context menu | MATCH |
| Ripple delete (B-RIPPLE) | ✓ | ✓ | ~ | ✓ | ✓ | `lib/timeline.ts` (same-track only) · v1.0.17: toolbar Ripple toggle + toolbar Ripple-delete button + clip-menu Ripple delete + Close Gap on a selected gap + `Shift+Delete`; multi-select ripple scope is ASSUMED | MATCH |
| Snap line (B-SNAP) | ✓ | ✓ | ~ | — | ✓ | `TimelineShell.tsx` (1 px teal snap line, `data-testid="snap-line"`, full lane height) · v1.0.17: snap math was already MATCH, the visual line is new — the exact look is ASSUMED (no CapCut source observed the line), verified by Playwright at 5 sizes | MATCH |
| Main-track magnet (B-MAGNET) | ✓ | ✓ | ✓ | ✓ | ✓ | `projectStore.ts` (`mainTrackMagnet`, default ON) + toolbar toggle + `P` · v1.0.17: first video track packs from 0 on delete/trim/move-release and on toggle-ON (own undo entry); reorder-past-middle is ASSUMED | MATCH |
| Selection: range / marquee / gap / Alt-click (B-SELECT) | ✓ | ✓ | ✓ | ✓ | ✓ | `projectStore.ts` (`selectRange`, `selectBox`, `selectGap`) + `TimelineShell.tsx` marquee overlay · v1.0.17: Shift range-select, box marquee (Shift = additive), gap select, Escape clears, Alt-click selects only that clip; cross-track range is ASSUMED (falls back to plain select) | MATCH |
| Linked clips (B-LINK) | ✓ | ✓ | ✓ | ✓ | ✓ | `lib/timeline.ts` (`linkedSetFor`, `linkedClipsFor`, `clampLinkedClipToSpan`) + `projectStore.ts` (linkage flag, default ON) · v1.0.17: linked move/trim (clamp)/delete/select, `~` toggles linkage, Arrange ▸ Link/Unlink + "Link to clip below", `Ctrl+Shift+S` detaches audio; link is directional (deleting a follower never deletes its leader; plain click selects the whole linked set, Alt-click selects only the follower); v1.0.33: sync-slip warning built (`lib/timeline.ts` findSyncSlips + TimelineShell amber strip with drift + 'Snap audio to video' fix, `fixSyncSlip` in the store) | MATCH |
| Segment follows its clip (B-SEGLINK) | ✓ | ✓ | ✓ | — | ✓ | `lib/timeline.ts` (`moveClip` / `trimClip` / `splitClipAt` / `deleteClip` follow linked segments) · v1.0.17: linked follow is the default (move shifts by the delta, trim CLAMPS to the new span, split under a segment splits it in two); the v1.0.16 absolute-span rule is the UNLINKED case; whether CapCut does the same is ASSUMED | MATCH |
| Group / ungroup (B-GROUP) | ✓ | ✓ | ✓ | ✓ | ✓ | `lib/timeline.ts` (`groupClips`, `ungroupClips`) + `projectStore.ts` (`groupSelected`, `ungroupSelected`) · v1.0.17: `Ctrl+G` / `Ctrl+Shift+G` + Arrange ▸ Group/Ungroup; compound clips (`makeCompound`) exist but compound tabs are NOT built · v1.0.34: compound tabs BUILT — inner clips preserved (`compoundTracks`), double-click/menu opens own timeline tab (breadcrumb, nested stack), edits write back + duration recomputes, Break apart (Alt+Shift+G) restores inner clips, preview/export recurse/flatten inner audio, autosave reconstructs full project; pre-v1.0.34 compounds have no inner tracks and cannot open (honest) — see P16 | MATCH |
| Markers (B-MARKER) | ✓ | ✓ | ✓ | ✓ | ✓ | `projectStore.ts` (markers, `nextMarker`/`prevMarker`) + `TimelineShell.tsx` ruler · v1.0.17: `M` restored (add/remove at playhead), `Shift+M` next marker, ruler click adds, menu deletes; v1.0.33: Markers window built (toolbar button → dialog listing project + clip markers with seek/rename/delete, 'Add clip marker' for the selected clip); clip markers bound to a clip (amber diamonds on the clip, re-timed by syncClipMarkerTimes, dropped when their clip is gone) | MATCH |
| Transform (B-TRANSFORM) | ✓ | ✓ | ✓ | — | ✓ | `PropertiesPanel.tsx` | MATCH |
| Freeze / reverse (B-FREEZE) | ✓ | ✓ | ✓ | — | ✓ | `PreviewArea.tsx` badges · v1.0.35: Freeze inserts a real 3 s freeze-frame clip at the playhead (video only), pushing the rest of the track later — no longer a flag toggle | MATCH |
| Shortcuts (B-SHORTCUTS) | ✓ | ✓ | ✓ | ✓ | ✓ | `lib/shortcuts.ts` (Ctrl+A: all clips, all tracks) · live check §4 · v1.0.17: restored `M`, `Shift+Delete`, `Ctrl+D` (wrongly removed in v1.0.1); added `Q`/`W`, `P`, `~`, `Escape`, up/down, `Home`/`End`, `Shift+M`, `Ctrl+Shift+B`, `Ctrl+G`, `Ctrl+T`, `Ctrl+L`; zoom-to-fit rebound `Shift+F` → `Shift+Z`, frame step on bare arrow keys; `J`/`K`/`L`, `I`/`O`, `;`/`'`, `X` NOT built (ASSUMED) · v1.0.33: I/O + Shift+X/Alt+X built · v1.0.34: J/K/L shuttle (±1/±2/±4), A select mode, B split mode (click cuts), `[`/`]` select prev/next, V activate/deactivate (replaces Move; A covers select/move), Alt+K keyframe panel, Alt+G/Alt+Shift+G compound, Ctrl+R speed, Shift+B curve, Alt+M marker new colour, Shift+Enter play from In, Ctrl+,/Ctrl+. volume, Ctrl+Shift+C/V attributes, Ctrl+E export — bindings from public CapCut 9.9.0 Shortcuts-panel transcription + desktop guides | MATCH |
| Constant speed (C-SPEED) | ✓ | ✓ | ✓ | — | ✓ | `PropertiesPanel.tsx` (slider 0.1–100× + Duration) · live check §5 · v1.0.34: speed-curve presets RENDER (integral pacing, length preserved, preview+export; Custom=Hero shape ASSUMED) — P16 | MATCH |
| Pitch flag (C-PITCH) | ✓ | ✓ | ✓ | — | ✓ | `PropertiesPanel.tsx` (Pitch toggle + Smooth slow-mo) · live check §6 | MATCH |
| Keyframes (D-KEYFRAMES) | ✓ | ✓ | ✓ | — | ✓ | `KeyframesPanel.tsx`, `lib/keyframes.ts` · v1.0.35: every Adjust Basic row keyframe-able; compositor evaluates ALL adjustment keyframe fields in preview AND export (was brightness-only in export) | MATCH |
| Easing & graph (D-EASING) | ✓ | ✓ | ✓ | — | ✓ | `KeyframesPanel.tsx` (bezier solver) | MATCH |
| In/out animations (D-ANIM) | ✓ | ✓ | ✓ | — | ✓ | `KeyframesPanel.tsx` (11 kinds) | MATCH |
| Transitions (E-TRANS) | ✓ | ✓ | ✓ | — | ✓ | `TransitionsPanel.tsx` (32 types, search + categories) · v1.0.2: search on top, tile grid always visible, tiles are real mid-transition stills with working PNG download, drag-and-drop onto clip boundaries + "+" apply · v1.0.3: "Pals" removed (not a CapCut category — Web check §4 + desktop #25); tiles now square ~70×70 · v1.0.4: tiles back to desktop size — 2 columns of ~130×130 photo thumbs (PIL-measured from #25: x 212–340 / 365–494, gap ~24px), middle-truncated names · v1.0.14: "B.Duck" added, every type shows its display name (no raw hyphenated id), `canApplyTransitionAt` enforces 2 consecutive clips on the same track, "None" tile removed | MATCH |
| Effects (E-FX) | ✓ | ✓ | ✓ | — | ✓ | `EffectsPanel.tsx` (14 CSS/pixel effects + 62 GLSL effects, search + categories + auto thumbnails) · v1.0.2: applied-effects card above the grid (was below the fold), drag-and-drop + "+" apply, redirect to the video clip under the playhead when a sticker/text clip is selected, grid browsable with no clip · v1.0.14: categories in CapCut order ("Magic cutout", no "Sale"), Body effects = Trending/Pro/Clone/Glowing lines/Stroke with photo-based `BodyEffectThumb` (person content per poster NOT verified — CF-109), Trending/NEW/Hits slices kept and pinned by tests · v1.0.16: SEGMENT model (GAP-02) — drag / "+" creates a segment on an "Effects N" track above the clip at the playhead (2 s default, ASSUMED), selectable (teal outline), movable, resizable from both edges, Backspace deletes, effect applies only within the span in preview AND export (real exported MP4 frames probed); plain tile click no longer applies — it only selects/highlights the tile (§C.2) · v1.0.24 (Phase 9): Pro flags corrected against CapCut's named tiles — 7 gained Pro, 7 lost it (net 19); Body 'Pro' row now 5 tiles; see docs/behavior/P9-AUDIT.md. | MATCH |
| LUT import & looks (E-LUT) | ✓ | ✓ | ✓ | — | ✓ | `lib/lut.ts` (trilinear, 32 looks) · Filters tab real in Phase 5 · v1.0.2: filter tiles show a sample photo with the LUT actually applied + working `.cube` download · v1.0.3: Tools group (Enhance, 4K, HD Upscale, Quality Restoration, Night-view Color, HD Cam 2, HD Pet) now applies directly on click with Intensity only, per Web check §3; tiles now square ~70×70 · v1.0.4: tiles back to desktop size — 2 columns of ~130×130 photo thumbs (PIL-measured from #27), middle-truncated names; classic effect tiles now render real photos too (v1.0.4 item 4) · v1.0.14: "Christmas" (Pro) added, "Mono" removed, "Life" expands to 11 subs (Finish, not Fresh), 39 LUTs in CapCut categories, `FEATURED_LUT_IDS` curated 8-id set, per-tile sample photos, Filters "Tools" group removed (defs stay for Video → Enhance) · v1.0.16: Tools group RESTORED as click-to-segment (GAP-03) — a Tools click creates a marker segment above the clip at the playhead, Basic panel shows Intensity only; the v1.0.14 removal is superseded | MATCH |
| Colour sliders (F-ADJUST) | ✓ | ✓ | ✓ | — | ✓ | `ColorPanel.tsx` (10 sliders) · v1.0.14: exact CapCut order (Temp, Hue, Saturation, Lightness, Brightness, Sharpen, Clarity, Particles, Fade, Vignette) with value boxes/steppers/reset/keyframe diamonds per row, Color match / Color correction (Pro) / LUT sections, "Save as preset"; the new fields are actually applied in the preview (`lib/color.ts`, compositor passes frame width for vignette) · v1.0.35: Contrast/Highlights/Shadows/Whites/Blacks/Brilliance rows + schema + render added (G3) | MATCH |
| RGB curves (F-CURVES) | ✓ | ✓ | ✓ | — | ✓ | `ColorPanel.tsx` (draggable points + presets) · live check §7 | MATCH |
| HSL / blend (F-BLEND) | ✓ | ✓ | ✓ | — | ✓ | `ColorPanel.tsx` + `PreviewArea.tsx` (live blend) · live check §8 · v1.0.14: HSL has the "Basic" checkbox, eyedropper + 8 colour circles (red default) with per-colour HSL (`hslPerColor`, applied in pixels with a 60° falloff); Color wheel tab UI (Lift/Gamma/Gain, SVG drag point, B slider, readout, reset) | MATCH |
| Scopes (F-SCOPES) | ✓ | ✓ | ✓ | — | ✓ | `ScopesPanel.tsx` (capture-based) | MATCH |
| Denoise / stabilization / lens (F-CLEAN) | ✓ | ✓ | ✓ | — | ✓ | `ColorPanel.tsx` (Stabilize toggle + Reduce image noise) · live check §9 | MATCH |
| Masks (G-MASK) | ✓ | ✓ | ✓ | — | ✓ | `MaskPanel.tsx` (7 shapes + pen) | MATCH |
| Chroma key (G-CHROMA) | ✓ | ✓ | ✓ | — | ✓ | `MaskPanel.tsx`, `lib/compositor.ts` | MATCH |
| PiP / split-screen (G-LAYOUT) | ✓ | ✓ | ✓ | — | ✓ | `MaskPanel.tsx` (Full/PiP/2/3/4-up) | MATCH |
| Backgrounds (G-BG) | ✓ | ✓ | ✓ | — | ✓ | `MaskPanel.tsx` (blur/colour/gradient/image) | MATCH |
| Preview transport (X-PREVIEW) | ✓ | ✓ | ✓ | ✓ | ✓ | `PreviewArea.tsx` (step/loop/fullscreen/safe/grid) · v1.0.2: header always "Player-Timeline 01", plain gray play, play verified advancing the preview, empty canvas plain dark (project-name slate text removed) · v1.0.35: CRITICAL black-frame-during-playback fixed; preview menus close on Esc/outside click; Web floating pill when a clip is selected · v1.0.37 (v20 frames 009-013): header is "Previewing — video" while a Media item is previewed, "Player-Timeline 01" otherwise (supersedes "always constant") | MATCH |
| Autosave & recovery (X-AUTOSAVE) | ✓ | ✓ | ✓ | — | ✓ | `projectStore.ts` (3s autosave) · v1.0.37 (v20 frame 013): "✓ Auto saved: 05:40:49" — teal check-circle + "Auto saved: HH:MM:SS" next to Menu re-proven | MATCH |
| Basic export (X-EXPORT) | ✓ | ✓ | ~ | — | ✓ | `ExportPanel.tsx` (360p–4K, 24/25/30/50/60fps, Fast/Recommended/High, MP4/WebM/MOV) · signed-in Web check 2026-11-23 (WEB-CHECK-2026-11-23.md §3): Download 360p–4k, quality High/Recommended/Fast, 24/25/30/50/60fps, MP4/MOV — Vidora now covers the full Web subset; desktop export may differ; H.265 is not offered (no browser encoder) · v1.0.35: selected-range export (timeline/in-out/clip/track), custom size, audio bitrate — desktop dialog layout itself remains ASSUMED (never observed, Web evidence) · v1.0.36 (P18): rebuilt to evidenced desktop fields (Title/Cover/Destination/Resolution/Frame rate/Bit rate Lower-Recommended-Higher-Custom+Kbps/Codec H.264-HEVC/Format MP4-MOV/Export audio MP3-WAV-FLAC); queue UI, .vidora review package, presentation/social entries and More-export-kinds removed; exact field order/labels NEEDS USER SCREENSHOT · v1.0.38 (P20, `docs/reference/capcut/LIVE-CHECK-2026-12-13.md`): Export drawer Share for review/Share as presentation/Share on social grid (TikTok/TikTok Ads Manager/YouTube/YouTube Shorts/Facebook Page/Instagram Reels/Free Schedule) with honest Coming soon labels + Download (Web source); Export settings Video cover/Name/Resolution 360p-4k with live recommended subtexts + desktop 8K/Quality High-Recommended-Fast (really mapped to encoders, synced with Bit rate tiers)/Frame rate 24-60/Format MP4-MOV (Web source), desktop Bit rate Lower-Recommended-Higher-Custom+Kbps and Codec H.264/HEVC/AV1 KEPT (desktop source; Web dialog has neither); exact desktop Export layout still NEEDS-SCREENSHOT | NEEDS-SCREENSHOT |
| Undo / redo (X-UNDO) | ✓ | ✓ | ✓ | ✓ | ✓ | `projectStore.ts` (stack cap 100) · v1.0.17: `Ctrl+Y` redo added; one drag = one undo step (snapshot at drag start) | MATCH |
| Timeline waveform (B-WAVE) | ✓ | ✓ | ✓ | — | ✓ | `lib/media.ts` (64 peaks), `TimelineShell.tsx` | MATCH |
| Audio tab: Music / SFX (J-AUDIO) | ✓ | ✓ | ✓ | — | ✓ | `AudioPanel.tsx`, `lib/audio.ts` (ORIGINAL_LOOPS/SFX — 30 loops + 100 SFX in Phase 5) · FULL-WALKTHROUGH-2026-11-23.md (Audio tab) — sub-tabs, search, chips, categories, recommended rows, play + "+" add observed; desktop Audio tab is not in the 10 videos; matches the signed-in Web walkthrough; categories/tracks are Vidora Originals · v1.0.38 (P20, LIVE-CHECK-2026-12-13.md): Music/Sound effects with search/chips/Favorites/Categories/Recommended and SFX sections All/Favorites/Recommended/Social/Transition/Whoosh/Cartoon/Click/Bubble/Animal/Game/Meme (Web source); "Trending" omitted honestly (no usage data); desktop Audio contents still unseen | MATCH |
| Audio inspector: volume, fades, EQ, noise, normalize (J-INSPECTOR) | ✓ | ✓ | ~ | — | ✓ | `PropertiesPanel.tsx` Audio section · FULL-WALKTHROUGH-2026-11-23.md (Audio Basic: volume slider + dB box, fade in/out, noise reduction switch) — volume/fade/noise structure observed; linear fade curve + EQ/Role/Mute/Normalize are Section J additions | MATCH |
| Voice changer (J-VOICE) | ✓ | ✓ | ✓ | — | ✓ | `PropertiesPanel.tsx` voice buttons (grid) + Apply to all · FULL-WALKTHROUGH-2026-11-23.md (Voice changer grid observed) — structure matched, presets are Vidora Originals; desktop UI never seen | MATCH |
| Separate audio (J-DETACH) | ✓ | ✓ | ✓ | ✓ | ✓ | `lib/timeline.ts` detachAudio, `TimelineShell.tsx` context menu, Ctrl+Shift+S · FULL-WALKTHROUGH-2026-11-23.md (context menu + shortcuts dialog) · v1.0.17: the detached audio now FOLLOWS its video on move/trim/delete (B-LINK, CF-190 — the Phase 1 §B DIFF is fixed); link is directional | MATCH |
| Pitch-preserving speed (J-PITCH) | ✓ | ✓ | ✓ | — | ✓ | `lib/audioEngine.ts` (preservesPitch) + Speed section Pitch switch · FULL-WALKTHROUGH-2026-11-23.md (Speed panel: Pitch switch) | MATCH |
| Beat detection (J-BEAT) | ~ | ~ | ~ | — | ~ | `lib/audio.ts` detectBeats, `AudioPanel.tsx` Tools — CapCut's beat flow is documented (Auto Beat → markers on the waveform → align cuts; sensitivity slider; manual add); energy-onset method, labelled as an estimate · v1.0.24 (Phase 9): Vidora detects beats and cuts at them (the core job works) but shows no beat markers on the waveform, no sensitivity slider, no manual beat add. DIFF — markers need beat times stored per clip + TimelineShell rendering (medium feature, not in this phase); see docs/behavior/P9-AUDIT.md. · v1.0.25 (P10-MATCH): MATCH (flow) — beat markers stored per clip (`beatMarkers`), drawn as dots on the waveform, Beats 1/Beats 2 density (evidence corrects P9: no desktop sensitivity slider is proven; Beats 1/2 is the documented desktop choice), manual Add beat at playhead / Remove nearest / Clear, markers snap clip edges, split/trim/speed keep them consistent. Marker colour (yellow) and delete gesture unproven for current desktop — recorded in P10-MATCH. | MATCH |
| Voiceover recording (J-VOICEOVER) | ✓ | ~ | ✓ | — | ✓ | `AudioPanel.tsx` Voiceover section, `lib/audio.ts` startVoiceoverRecording — CapCut's voiceover flow is documented (timeline mic icon → Input device, Volume 0–200, Echo reduction / Mute project / Enhance voice, 3 s countdown, record while the video plays → clip at the playhead) · v1.0.24 (Phase 9): Vidora now matches the flow: toolbar mic button (already existed) + 3 s countdown + microphone picker + playback during recording + echo/noise suppression on by default. Volume slider and Mute-project toggle NOT built — recorded sub-gap; see docs/behavior/P9-VOICEOVER.md. · v1.0.25 (P10-MATCH): Volume slider 0–200 (gain baked into the take) + Mute project toggle built; v1.0.33: Enhance voice built (AudioPanel toggle, persisted; `lib/audio.ts` enhanceVoiceAudio — on-device high-pass + presence + compressor + normalise to −1 dBFS, honestly labelled, no hosted ML) | `AudioPanel.tsx` Voiceover section, `lib/audio.ts` startVoiceoverRecording — CapCut's voiceover flow is documented (timeline mic icon → Input device, Volume 0–200, Echo reduction / Mute project / Enhance voice, 3 s countdown, record while the video plays → clip at the playhead) · v1.0.24 (Phase 9): Vidora now matches the flow: toolbar mic button (already existed) + 3 s countdown + microphone picker + playback during recording + echo/noise suppression on by default. Volume slider and Mute-project toggle NOT built — recorded sub-gap; see docs/behavior/P9-VOICEOVER.md. | MATCH |
| GLSL effects engine (N-GLSL) | ~ | ~ | ~ | — | ~ | `lib/glsl.ts` + `lib/glslEffects.ts` (62 effects, WebGL2, auto thumbnails) — no GLSL panel observed in the reference; engine shape and categories are Vidora's own · v1.0.24 (Phase 9): Vidora's own GLSL engine by design (152 effects); the looks are MATCH per E-FX. CapCut's proprietary shaders cannot be shipped. · v1.0.25 (P10-MATCH): same slot/flow, original content — nav row order matches desktop; 10 shader results improved toward documented counterparts with original code (Smear, Chroma Shift, Sketch Pencil, Comic Ink, CRT Screen, VHS Tape, Halftone Dots, Star Burst, Disco Lights, Neon Silhouette). Remaining recorded diffs: body-row colour-grade padding, mask gating clipping outside-silhouette art, gradient thumbnails, download-↓ PNG, row contents/order vs CapCut slots. | `lib/glsl.ts` + `lib/glslEffects.ts` (62 effects, WebGL2, auto thumbnails) — no GLSL panel observed in the reference; engine shape and categories are Vidora's own · v1.0.24 (Phase 9): Vidora's own GLSL engine by design (152 effects); the looks are MATCH per E-FX. CapCut's proprietary shaders cannot be shipped. · v1.0.34: body-row grade padding removed (12 pure Colour grades out of Body, warm-glow kept), mask dilation fixes silhouette clipping, photo thumbnails since v1.0.26, Body nav order matches evidence — P16 | INTENTIONAL-DIFF |
| LUT looks library (N-LUTS) | ✓ | ✓ | ✓ | — | ✓ | `lib/lut.ts` (32 procedural looks in 6 categories) · FULL-WALKTHROUGH-2026-11-23.md (Filters tab with preset rows) — tab shape matched, looks are Vidora Originals | MATCH |
| Open-license fonts (N-FONTS) | ~ | ~ | ~ | — | ~ | `lib/fonts.ts` (40 families, SIL OFL/Apache, local woff2) — no font list observed in the reference; shipping fonts locally is the standard open-license approach · v1.0.24 (Phase 9): Vidora's own open-license catalogue by design; CapCut's proprietary fonts cannot be shipped. · v1.0.25 (P10-MATCH): same slot, original content — picker grouped Sans/Serif/Display/Mono/Handwriting; CapCut font list/order never observed, unprovable. | `lib/fonts.ts` (40 families, SIL OFL/Apache, local woff2) — no font list observed in the reference; shipping fonts locally is the standard open-license approach · v1.0.24 (Phase 9): Vidora's own open-license catalogue by design; CapCut's proprietary fonts cannot be shipped. · v1.0.38 (P20, LIVE-CHECK-2026-12-13.md): font dropdown flat list under "Vexora preset" + Commercial use toggle footer + no search, Text gallery heading "Vexora preset" (Web shape, original catalogue); "AI fonts" button omitted (no fitting feature); desktop font list/order exact still NEEDS USER SCREENSHOT | INTENTIONAL-DIFF |
| Text style presets (N-TEXTPRESETS) | ✓ | ✓ | ✓ | — | ✓ | `lib/text.ts` (78 presets in 10 categories) · FULL-WALKTHROUGH-2026-11-23.md (Text tab: template rows by category) — rows-by-category shape matched, styles are Vidora Originals · v1.0.20: +28 net (30 spec ids; breaking-news + live-badge already shipped in v1.0.19, upgraded in place) in new 3D / Seasonal / Textures / Handwritten categories; animation tabs confirmed "In"/"Out"/"Loop" by the live Web check 2026-12-05 · v1.0.35: Text rail rebuilt to desktop order (Add text/Yours/Text effects/Text template/Trending/Black Friday/Christmas/Classic/Auto captions) + AI text FX on-device variants from the selected text | MATCH |
| Text animations (N-TEXTANIM) | ✓ | ✓ | ✓ | — | ✓ | `lib/keyframes.ts` + `lib/text.ts` (30 in/out kinds + 7 loop kinds + 28 motion presets) — animation kinds are Vidora Originals; In categories verified in video v09 (Trending, Basic, Light, Glitch, Mask, 3D, Vibration; first tile None) · v1.0.24 (Phase 9): CapCut's ~70 named 'In' animations mapped — 12 names map confidently to existing Vidora kinds (see docs/behavior/P9-ANIM.md); the rest need a per-letter engine / clip-path wipes (DIFF, recorded). · v1.0.25 (P10-MATCH): 47 kinds — true wipes (left/right/up), per-axis scale/hinge/blur fixes, slide direction corrected, 13 per-letter kinds via `lib/textAnim.ts` (preview+export shared). Corrected counts: 73 CapCut names observed (lower bound), exact motion per name unproven without a live check; particle/handwriting names evoked, not 1:1. | `lib/keyframes.ts` + `lib/text.ts` (30 in/out kinds + 7 loop kinds + 28 motion presets) — animation kinds are Vidora Originals; In categories verified in video v09 (Trending, Basic, Light, Glitch, Mask, 3D, Vibration; first tile None) · v1.0.24 (Phase 9): CapCut's ~70 named 'In' animations mapped — 12 names map confidently to existing Vidora kinds (see docs/behavior/P9-ANIM.md); the rest need a per-letter engine / clip-path wipes (DIFF, recorded). · v1.0.34: 73 named kinds (46→73, 27 new distinct motions across CapCut categories; exact CapCut per-name motion unobserved, ASSUMED) — P16 | MATCH |
| Caption style presets (N-CAPTIONPRESETS) | ✓ | ✓ | ~ | — | ✓ | `lib/captions.ts` (23 presets with word-level highlight) — no caption style list observed in the reference; styles are Vidora Originals · v1.0.24 (Phase 9): CapCut HAS caption styles + 'Apply to all captions' (capcut.com: 'Generate AI captions and choose a style'). Vidora: language → Generate → timed cues → edit; one project-level style governs ALL cues — CapCut's apply-to-all is Vidora's default. MATCH (flow); styles are Vidora Originals. | MATCH |
| Templates (N-TEMPLATES) | ✓ | ✓ | ✓ | — | ✓ | `lib/templates.ts` (60 original layouts with media slots) · FULL-WALKTHROUGH-2026-11-23.md (Templates tab + "Use template" observed) — flow matched, layouts are Vidora Originals; Phase 8 adds replaceable slots + sharing · v1.0.2: hover-anchored preview (no click modal), separate Video/Text/Stickers tracks on apply, real first-frame thumbnails (`TemplateThumb.tsx`) · v1.0.14: 46 templates (11 new, 7 recategorized, 3 real AI templates), nav in CapCut order + Favorites, dropdowns as single pills ("OrientationAll"), "Featured" = curated 8-id set · v1.0.20: 60 templates, 22-item nav (For you + 21 rows), zero row-less templates · v1.0.24 (Phase 9): the 4 Promo templates below CapCut's 10 s floor (flash-sale, event-invite, launch-teaser 8 s; coupon-promo 6 s) are now 10 s, scaled proportionally · v1.0.27: cards play animated video-style previews (original procedural scenes + template title/sticker/transition motion, canvas only; CapCut #05/#06/#29 portrait video cards + hover popup) and templates are owner-published — built-ins seeded under owner Muhammad Aamir, owner can upload a project as a template, Drive template registry shares them (local-only label until the registry JSON reaches Drive; honest limits in docs/behavior/P11-TEMPLATE-VIDEOS.md) · v1.0.28: previews are photorealistic-style original environments (realScene.ts — valley/city-night/ocean/mist/neon/desert/forest, camera push-in + parallax, grain/grade; no cartoon faces or flat shapes) after the owner rejected the v1.0.27 cartoon look ("realistic videos lagin us hisab sy bnao"); picture tiles share the engine. Still procedural canvas, not real footage — honest gap in docs/behavior/P12-REALISTIC-TEMPLATES.md. · v1.0.29: 25 distinct scene kinds (was 7) with a deterministic assignment — no neighbouring cards share a kind, each kind ≤3 times across the 60, shot B always a different kind, and grade/camera/sun/foreground vary per template (templateScenes.ts); tiles hash into the same 25 kinds. Owner feedback 2026-12-10 ("same same video hi use ki hin") addressed — see docs/behavior/P13-TEMPLATE-DIVERSITY.md. · v1.0.30: 4,218 templates total — deterministic generator (templateGenerator.ts) emits 4,158 generated templates, 7 variants per item of every feature catalog (effects 152×7, transitions 95×7, filters 39×7, tools 7×7, text anims 46×7, text presets 78×7, stickers 83×7, avatars 24×7, backgrounds 30×7, fonts 40×7); each variant really uses + previews its feature (real GLSL/CSS effect, real transition mid-flight, real LUT grade, real text animation/preset, sticker/avatar/background on the card, font on the title) and bakes it into the applied project; no adjacent same-kind cards flat or per-row; both Templates views paginate (48/60 per page) with Source filter + per-group counts — see docs/behavior/P14-TEMPLATE-SCALE.md. · v1.0.34: 4,407 templates (621 items × 7 + 60; grew with 73 text animations, counts updated not faked) — P16 · v1.0.35: every Home category chip returns a distinct non-empty set (Relationship/Friendship/Family/Velocity fixed); pagination scrolls to top; duplicated owner label removed | MATCH |
| Procedural music / SFX (N-MUSIC) | ~ | ~ | ~ | — | ~ | `lib/audio.ts` (30 loops + 100 SFX, Web Audio synthesis) — no procedural library observed in the reference; all recipes are Vidora Originals · v1.0.24 (Phase 9): Vidora's own procedural library by design; CapCut's licensed music cannot be shipped. · v1.0.25 (P10-MATCH): same slot, original content — search placeholder matched to observed "Search music"; section/category order + 8 s loop length recorded as remaining diffs (desktop Audio tab never observed). | `lib/audio.ts` (30 loops + 100 SFX, Web Audio synthesis) — no procedural library observed in the reference; all recipes are Vidora Originals · v1.0.24 (Phase 9): Vidora's own procedural library by design; CapCut's licensed music cannot be shipped. | INTENTIONAL-DIFF |
| Backgrounds (N-BACKGROUNDS) | ~ | ~ | ~ | — | ~ | `lib/backgrounds.ts` (30 gradients/patterns/grain/frames as full-frame clips) — no background library observed in the reference; artwork is Vidora Original · v1.0.24 (Phase 9): Vidora's own artwork by design. · v1.0.25 (P10-MATCH): same slot, original artwork — all 30 reachable grouped by category in Media (was 8; 22 unreachable) + catalog picker in inspector Background → Image. | `lib/backgrounds.ts` (30 gradients/patterns/grain/frames as full-frame clips) — no background library observed in the reference; artwork is Vidora Original · v1.0.24 (Phase 9): Vidora's own artwork by design. | INTENTIONAL-DIFF |
| Asset library build (N-ASSETS) | ~ | ~ | ~ | — | ~ | `scripts/build-assets.mjs` (`npm run build:assets`, manifest 663 entries, 714 total) — build-time generation, no reference behaviour to match · v1.0.24 (Phase 9): Stays ASSUMED — build tooling, no reference behaviour exists to match. · v1.0.25 (P10-MATCH): INTENTIONAL-DIFF — build tooling; CapCut Library is a different surface. No counterpart exists. | INTENTIONAL-DIFF |
| Sticker motion presets (H-STICKER) | ✓ | ✓ | ✓ | — | ✓ | `lib/stickerAnim.ts` (28 motion presets, Lottie-style JSON) + Stickers panel Motion select — motion is applied to the selected sticker clip; presets are Vidora Originals · v1.0.20: sticker catalog 29 → 49 bases (232 → 392 tiles), Animal Meme row + Food category, GIPHY = 24 real local GIFs with name+tag search and animated-clip add (see GAP-04, now MATCH) | MATCH |
| In-editor AI generation (O-AI-GENERATE) | ✓ | ✓ | ✓ | — | ✓ | `lib/aiGenerate.ts` (prompt → seeded local generation: Web Audio music, canvas image, canvas-capture video, dialogue scene) · O-MEDIA-GENERATE (prompt box, type options, count 1–10, model select observed; result flow never observed) — local result grid is Vidora's own · v1.0.14: all 16 dark-rail items reach their own views (Drama/Influencer/Motion/Recreator/All tools/Assets/Sessions/Canvases added, gated empty states where CapCut gates on sign-in), Create promo banner with live countdown, Marketing Studio ticker + rotating tagline + prompt-box idea cards | MATCH |
| AI music tracks (O-AI-MUSIC) | ✓ | ✓ | ✓ | — | ✓ | `lib/aiLibrary.ts` + `assets/ai-manifest.json` (100 MP3 tracks, 15/30/60 s, loopable, BPM/key verified) · FULL-WALKTHROUGH-2026-11-23.md (Audio tab row shape) — rows matched, tracks are Vidora Originals; in-editor add restored in the v1.0.1 correction (Audio tab "AI music" section, play + "+" adds an audio clip; renders in-browser when the MP3 is absent) | MATCH |
| AI stock clips (O-AI-CLIPS) | ✓ | ✓ | ✓ | — | ✓ | `lib/aiLibrary.ts` (100 MP4 clips, 1080p, 6 s, posters) · O-VIDEO-STUDIO (card grid with durations observed) — grid shape matched, clips are Vidora Original procedural renders; in-editor add restored in the v1.0.1 correction (Media tab "AI clips" section, click a card to add) · v1.0.14: Hot templates grid is 3 large cards/row with creator names, "Use template" on hover and a "More >" tile; Hot templates also live on the Create page | MATCH |
| AI images / textures / frames / stickers (O-AI-IMAGES) | ✓ | ✓ | ✓ | — | ✓ | `lib/aiLibrary.ts` (40 textures, 20 frames, 50 transparent PNG stickers) · O-DESIGN-STUDIO (Inspiration grid + filter chips observed) — grid shape matched, artwork is Vidora Original; in-editor add restored in the v1.0.1 correction (Media tab "AI images" section, click a card to add) | MATCH |
| AI narration voices (O-AI-VOICES) | ✓ | ✓ | ✓ | — | ✓ | `lib/voices.ts` (16 presets: 4 languages x 4 roles, browser speechSynthesis) · FULL-WALKTHROUGH-2026-11-23.md (Text inspector TTS section) — TTS structure observed, voice catalogue is Vidora's own | MATCH |
| AI captions — speech to text (K-STT) | ✓ | ✓ | ~ | — | ✓ | `components/CaptionsPanel.tsx` (Vosk Generate from selected clip audio — real recogniser words with real timings, desktop app) + `components/AIToolsPanel.tsx` + `tools/transcribe.py` (Vosk offline pipeline → word-timed SRT/JSON) + mic dictation via browser speech recognition — the reference auto-caption flow (language pick → generate → timed cues) is matched; the engines are Vidora's own, honestly labelled (Whisper NOT used; dictation hears the mic, not the clip; web build reports Vosk missing) · v1.0.22: in-app Vosk (electron/aiEngines.cjs + main.cjs, vosk npm + small-en model) — the panel note is corrected from Whisper to Vosk · v1.0.24 (Phase 9): CapCut's auto-caption flow is documented (Captions → Auto captions → language → Generate → caption blocks on a track → edit/split/apply-to-all). Vidora matches the flow; the engine is Vosk (English model), honestly labelled. MATCH (flow). · v1.0.33 (Captions rail, v03): 'Local captions' view (import SRT/VTT, export SRT/VTT), 'Generate AI font' view (keyword-matched on-device style, custom-style registry), 'Add captions' manual-cue view (edit text/times, split at playhead, per-cue bilingual line), Auto captions now has 'Bilingual captions' dropdown + 'Identify filler words' toggle + one-click filler removal — all wired to real store/lib code. · v1.0.35: caption cues render as a timeline lane; generate confirms where cues live | MATCH |
| AI stylez inspector tab (K-STYLEZ) | ✓ | ✓ | ✓ | — | ✓ | `components/AIStylezPanel.tsx` + PropertiesPanel rail 'stylez' (image/sticker/video clips) — CapCut v09 (VIDEOS-2026-11-25.md): inspector tabs Video/Animation/Adjust/AI stylez; sub-tabs Style / AI effects; chips Trending/AI painting/AI Photo/Particle; rows Expressions/Motion/Split/Portrait; Face swap/Scene swap/Video effects; one readable tile 'Sunset'. Tiles map to real LUT/GLSL ids (e.g. sunset-blush, golden-hour, portrait-glow, mirror-split, warm-glow); AI effects CG I / Portrait I + prompt → keyword-matched style; labelled on-device, no hosted model. Face swap/Scene swap are effect tiles in the same slots (no hosted face model). | MATCH |
| Timeline in/out range + shortcuts (B-RANGE) | ✓ | ✓ | ✓ | I/O, Shift+X, Alt+X | ✓ | `lib/shortcuts.ts` (markIn I, markOut O, selectByClip Shift+X, clearRange Alt+X — CapCut 9.9.0 Shortcuts panel via inputzen.com/shortcuts/capcut: 'Select by clip Shift+X', 'Deselect Alt+X', 'In point I', 'Out point O'; bare '/' is NOT in that panel and stays unbound) + App.tsx dispatch + TimelineShell teal range band on the ruler; `selectRangeByClip` spans the selected clip. · v1.0.35: in/out range and seek clamp to the project (no phantom time past the end) | MATCH |
| Narration render — TTS audio (K-TTS) | ✓ | ✓ | ~ | — | ✓ | `tools/narrate.py` (Piper, MIT, en_US-lessac-medium, 22050 Hz WAV) renders narration to a real audio clip; in-app preview still uses browser speechSynthesis — the reference TTS flow (pick voice → narration clip) is matched; the render engine is Vidora's own · v1.0.22: in-app Piper render (AI Tools → Narration → Render narration, desktop app; WAV imports as a normal audio clip) · v1.0.24 (Phase 9): CapCut's TTS flow is documented (select text layer → inspector voice library → narration). Vidora matches the flow (AI Tools → Narration → voice → render → audio clip); the voice catalogue is Piper Lessac only. MATCH (flow). | MATCH |
| Smart Cut — silence & filler removal (K-SMARTCUT) | ✓ | ✓ | ~ | — | ✓ | `lib/aiTools.ts` (RMS per 50 ms + filler-word ranges) + `AIToolsPanel.tsx` (analyse → review → cut, nothing deleted without confirmation) — the reference flow (analyse → review → cut) is the standard shape; thresholds and the filler list are Vidora's own · v1.0.24 (Phase 9): CapCut AutoCut is documented (Beat Sync, Speech Pause Detection, AI Script Mode). Vidora matches the speech-pause shape (analyse → review → cut). MATCH (flow). | MATCH |
| Auto Reframe (K-REFRAME) | ✓ | ✓ | ~ | — | ✓ | `lib/aiTools.ts` (motion + saliency heuristic, per-second crop windows) + `compositor.ts` (crop applied in preview) — the reference flow (pick ratio → subject stays framed) is matched; the subject finder is Vidora's own heuristic, honestly labelled · v1.0.24 (Phase 9): CapCut auto-reframing is documented (adapts 16:9/9:16/4:3, subject stays framed). Vidora matches the flow; the subject finder is Vidora's own heuristic. MATCH (flow). | MATCH |
| Background Removal (K-BGREMOVE) | ✓ | ✓ | ~ | — | ✓ | `lib/aiTools.ts` (edge flood-fill segmentation, feathered alpha mask) + `compositor.ts` — the reference flow (toggle → subject isolated) is matched; the engine is a heuristic, not an ML person model, and the panel says so · v1.0.22: Person (ML) cutout method added — real MediaPipe person mask as the alpha mask (`src/lib/personMask.ts`, desktop app; web falls back to heuristic and says so); Edge stays the default so old projects render exactly as before · v1.0.24 (Phase 9): CapCut Cutout / Remove BG is documented (inspector Video tab → auto human-body segmentation). Vidora matches the flow with the real MediaPipe person mask (Phase 7). MATCH (flow). | MATCH |
| Camera Tracking — automatic (K-TRACK) | ✓ | ✓ | ~ | — | ✓ | `lib/aiTools.ts` (NCC template matching, writes the same `tracking.points` as manual tracking) — the reference flow (pick subject → camera follows) is matched; the tracker is Vidora's own, honestly labelled (fast motion/occlusion can lose the lock) · v1.0.22: Seed from person (ML) — the target clip's first frame is segmented and the first track point is set to the person centre · v1.0.24 (Phase 9): CapCut motion tracking is documented (inspector Basic tab → tracking locks text/stickers/masks to moving subjects; optical flow). Vidora matches the flow with its own NCC tracker. MATCH (flow). | MATCH |
| Stabilize — real motion correction (K-STABILIZE) | ✓ | ✓ | ~ | — | ✓ | `lib/aiTools.ts` (radix-2 FFT phase correlation, smoothed trajectory) + `compositor.ts` (inverse translate + zoom) — the reference flow (toggle → steadier footage) is matched; the engine is Vidora's own phase-correlation stabiliser, translation-only (rotation/scale NOT corrected, panel says so) · v1.0.24 (Phase 9): CapCut intelligent stabilization is documented (analyses shake, applies smoothing). Vidora matches the flow; translation-only, honestly labelled. MATCH (flow). | MATCH |
| Enhance — Low-light, Retouch, Relight (K-ENHANCE) | ✓ | ✓ | ~ | — | ✓ | `lib/aiTools.ts` (gamma lift + histogram stretch; skin-tone mask + blur; local-contrast lift) live in the preview per clip — the reference flow (open tool → adjust → preview updates) is matched; the pixel engines are Vidora's own · v1.0.24 (Phase 9): CapCut AI enhance is documented (relight, enhance voices). Vidora matches the video-enhance flow; the engines are Vidora's own. MATCH (flow). | MATCH |
| AI Movement — camera moves (K-MOVEMENT) | ~ | ~ | ~ | — | ~ | `lib/aiTools.ts` (7 deterministic moves → ordinary scale/position keyframes) — the reference flow (pick a move → clip moves) is matched; the move paths are Vidora's own keyframe presets, no ML camera claimed · v1.0.24 (Phase 9): Stays ASSUMED — no CapCut camera-move flow was observed in the screenshots/videos or documented in the sources checked this phase. · v1.0.25 (P10-MATCH): MATCH (flow) — counterpart proven (Smart tools → AI movement; official page: dynamic/soft/zoom/shake + scale/rotation/distance). Vidora now ships exactly those options/sliders writing ordinary keyframes, honestly labelled. | MATCH |
| Optical Flow — smooth slow motion (K-OPTFLOW) | ✓ | ✓ | ~ | — | ✓ | `lib/aiTools.ts` (16×16 block matching, motion-compensated warp) renders a real 2× frame-rate copy — the reference flow (smooth slow-mo → smoother motion) is matched; the estimator is Vidora's own block matcher, honestly labelled (not a neural flow model) · v1.0.24 (Phase 9): CapCut 'Smooth slow-mo' (optical-flow interpolation) is documented in the Speed panel. Vidora matches the flow with its own block matcher, honestly labelled (not a neural flow model). MATCH (flow). | MATCH |
| Vocal Isolation — stems (K-VOCAL) | ~ | ~ | ~ | — | ~ | `lib/aiTools.ts` (centre-channel mid/side split) renders real WAV stems — no vocal-isolation UI was observed in the reference; the method is the standard karaoke/centre-extraction technique, honestly labelled (not ML stem separation) · v1.0.24 (Phase 9): Stays ASSUMED — no CapCut vocal-isolation UI was observed or documented in the sources checked this phase. · v1.0.25 (P10-MATCH): MATCH (flow) with engine caveat — counterpart proven (Audio → Basic → Vocal isolation → Keep vocal / Remove vocal); entry rehomed to Audio → Basic with that wording. Centre-channel engine, not ML; newer CapCut multi-stem (drums/bass/…) not in this build — recorded. · v1.0.34: multi-stem BUILT as on-device approximation (Vocals/Instruments/Drums/Bass/All stems, centre-channel + band + transient, labelled not ML with bleed; hosted ML blocked by no-server rule) — P16 | MATCH |
| Auto Highlights (K-HIGHLIGHTS) | ✓ | ✓ | ~ | — | ✓ | `lib/aiTools.ts` (2-second segments scored by loudness + motion + speech) + reel builder / keep-only — the reference flow (analyse → best moments → reel) is the standard shape; the scoring weights are Vidora's own · v1.0.24 (Phase 9): CapCut AutoCut 'identifies the most engaging segments' is documented. Vidora matches the flow; the scoring weights are Vidora's own. MATCH (flow). | MATCH |
| Script-to-Video (K-SCRIPT) | ✓ | ✓ | ~ | — | ✓ | `lib/aiTools.ts` (script → scenes) + Phase 6 `lib/aiGenerate.ts` visuals + text overlays with narration cues — the reference flow (write → scenes → video) is the standard shape; the assembly is Vidora's own composition of its generators · v1.0.24 (Phase 9): CapCut script-to-video / AutoCut script mode is documented (type an instruction → video). Vidora matches the flow; the assembly is Vidora's own. MATCH (flow). | MATCH |
| Upscale to 4K (K-UPSCALE) | ✓ | ✓ | ~ | — | ✓ | `lib/aiTools.ts` (canvas resample + unsharp-mask sharpen) renders a 2K/4K copy via MediaRecorder — the reference flow (upscale → 4K file) is matched; the engine is Vidora's own resample, honestly labelled (no detail recovery, not AI upscaling) · v1.0.24 (Phase 9): CapCut's AI video upscaler (to 4K) is documented. Vidora matches the flow (upscale → 4K file) with its own resample, honestly labelled NOT AI upscaling. MATCH (flow). | MATCH |
| AI Providers (K-PROVIDERS) | ~ | ~ | ~ | — | ~ | `lib/aiProviders.ts` (Local provider ready; OpenAI/Stability/Replicate stubs, not configured) — no reference provider UI was observed; the adapter shape is Vidora's own, no cloud call is made · v1.0.24 (Phase 9): Stays ASSUMED — no CapCut provider UI exists to match; the Local provider works and makes no cloud call. · v1.0.25 (P10-MATCH): INTENTIONAL-DIFF — CapCut has a hosted model picker, no bring-your-own API-key flow exists to match. | INTENTIONAL-DIFF |
| Full export (L-EXPORT) | ✓ | ✓ | ✓ | — | ✓ | `lib/exportEngine.ts` (WebCodecs/mediabunny MP4/WebM/MOV, 360p–4K, 24/25/30/50/60fps, Fast/Recommended/High, real audio mix) + `ExportPanel.tsx` — matches the signed-in Web export panel (WEB-CHECK-2026-11-23.md §3) option for option; H.265 honestly not offered (no browser encoder); AAC unavailable in this browser so MP4/MOV is video-only with a visible note · v1.0.21: native FFmpeg engine in the desktop app (libx264 + AAC, Save dialog, same option set — options unchanged, engine swapped behind the panel) · v1.0.35: range/custom-size/bitrate options honoured by web + native export paths | MATCH |
| Export queue (L-EXPORT-QUEUE) | ~ | ~ | ~ | — | ~ | `lib/exportQueue.ts` (one job at a time, cancel, re-run, background while editing) + queue section in `ExportPanel.tsx` — no reference queue UI was observed; the background-queue shape is the standard editor pattern, honestly labelled (finished files live in memory only) · v1.0.21: native jobs save a real file on disk (Save dialog, survives app restarts, "Show in folder"); web jobs keep the memory-only limit, labelled in the panel · v1.0.24 (Phase 9): Vidora extra by design — no CapCut queue UI was ever observed; honestly labelled. | INTENTIONAL-DIFF |
| Audio / GIF / frames / cover export (L-EXPORT-AUDIO) | ~ | ~ | ~ | — | ~ | `lib/exportEngine.ts` (WAV audio-only, GIF 10fps/320px/30s, PNG frame sequence, cover frame) + "More export kinds" in `ExportPanel.tsx` — no reference UI for these kinds was observed; the kinds are the standard export extras, each honestly limited in the UI · v1.0.21: MP3 audio-only (libmp3lame 192k, same mix) on desktop via FFmpeg; WAV now saves to disk on desktop too · v1.0.24 (Phase 9): Vidora extra by design — CapCut export is video-only; honestly labelled with its limits. · v1.0.35: WAV range export works (queue + native pass options through) | INTENTIONAL-DIFF |
| Template slots (L-TEMPLATES-SLOTS) | ~ | ✓ | ✓ | — | ✓ | `lib/templates.ts` (35 templates, `applyTemplateWithSlots`) + slot pickers in `TemplatesPanel.tsx` — no reference slot UI was observed; the "choose media for each slot" shape is the standard template flow, unfilled slots keep the placeholder clip · v1.0.24 (Phase 9): CapCut Replace is documented (right-click clip → Replace with a file from the device; 'Clip to be replaced' overlay). Vidora's slot pickers do the same job — choose media per slot. MATCH (flow). | MATCH |
| Cloud backup (L-CLOUD) | ~ | ~ | ~ | — | ~ | `lib/cloudBackup.ts` (.vidora bundle: project JSON + media list, media files NOT inside) + Backups on the Spaces page (moved from the dashboard in v1.0.1, Y11) — no reference cloud UI was observed; Drive is the user's cloud (bundle downloads, user saves it to Drive), honestly labelled, no rented server · v1.0.24 (Phase 9): CapCut HAS cloud project sync (Pro). Vidora's bundle download to Drive is the design by the user's rule (cloud = her Google Drive, no rented server). | INTENTIONAL-DIFF |
| Review comments (L-COLLAB) | ✓ | ✓ | ✓ | — | ✓ | `lib/collab.ts` (time-anchored comments, resolve/reopen) + review tab in `ExportPanel.tsx` (ruler markers removed in v1.0.1, Y6) — the review flow mirrors CapCut's "Share for review" (people can add comments); the local-first storage (comments live in the project file) is Vidora's own, honestly labelled | MATCH |
| Share (L-SHARE) | ✓ | ✓ | ✓ | — | ✓ | `lib/share.ts` (YouTube/Shorts, TikTok, TikTok Ads Manager, Facebook Page upload links; Instagram Reels has no web upload, honestly labelled) + share tabs in `ExportPanel.tsx` + presentation mode — matches the signed-in Web share menu (WEB-CHECK-2026-11-23.md §3) link for link; Free Schedule is disabled with a reason (no scheduler service) | MATCH |
| Localization (M-LOCALE) | ✓ | ✓ | ✓ | — | ✓ | `lib/i18n.ts` (en/ur/hi/ar, 45 chrome keys, `t()`, `formatDate`, `formatNumber`, `isRtl`) + `dir`/`lang` on `<html>` in `App.tsx` — the Language setting itself matches the reference "…" menu (FULL-WALKTHROUGH-2026-11-23.md § top bar); the four languages and RTL are Vidora's own scope, honestly labelled as a product feature · v1.0.35: Home sidebar/banner/suite labels translate via i18n dictionary; full RTL flip still partial (recorded) | MATCH |
| Settings (M-SETTINGS) | ✓ | ✓ | ✓ | Esc | ✓ | `components/SettingsDialog.tsx` — REBUILT v1.0.33 (user order 2026-12-10: "setting bi capcut ki trha karo"): left nav General / Performance / Project / Shortcuts. General: Language (live), Theme, Automatic updates, Input preferences (capcut.com/help/how-to-switch-languages-in-capcut + FULL-WALKTHROUGH-2026-11-23.md § top bar). Performance: Preview Quality/Performance, Proxy ON + 540p/720p/1080p, hardware encoding/decoding, Auto-render — ASSUMED layout from third-party desktop guides (Settings never opened in any CapCut evidence); every control takes real effect (preview scale/proxy cap in PreviewArea, GLSL off when decoding off, hardwareAcceleration in export, auto-render gates effect-tile renders). Project: default frame rate/resolution (applied to new projects), autosave interval (live re-reading timer), cache size + Clear cache (count, in-memory only — no auto-delete-days, honestly noted). Shortcuts: read-only list + customise + reset. Task bar/Sidebar/Feature usage moved OUT of Settings into the "…" menu where the walkthrough puts them. Esc closes; tab resets to General. · v1.0.34: Audio buffer size (256–4096 frames) with real consumer (AudioContext latencyHint, engine recreated on change) — P16 · v1.0.35: light theme applies to Home/Settings; Reset no longer closes the dialog; Shortcuts customise works from Home — layout remains ASSUMED (never observed) · v1.0.36 (P18): rebuilt to evidenced tabs General/Draft/Performance/Version/Shortcuts (official help: General>Language, Draft>Cache Size+Clear Cache, Performance>Proxy+Hardware-accelerated encoding/decoding+Save, Version>Check for updates); Project tab and invented controls (Preview quality, Proxy resolution, Auto-render, audio buffer, Reset all/Done) removed; tab order/layout NEEDS USER SCREENSHOT · v1.0.38 (P20, LIVE-CHECK-2026-12-13.md): Web Settings (Account information/Spaces) observed but NOT adopted — desktop wins, tabs General/Draft/Performance/Version/Shortcuts unchanged; exact desktop interior layout still NEEDS-SCREENSHOT | NEEDS-SCREENSHOT |
| Accessibility (M-ACCESS) | ~ | ~ | ~ | — | ~ | `:focus-visible` rings in `src/index.css` (both themes), `aria-modal="true"` on Export/Shortcuts/Settings dialogs, labelled controls — no reference accessibility audit was observed; the standard practice is followed, keyboard focus is visibly outlined (audit-verified) · v1.0.24 (Phase 9): Stays ASSUMED — no CapCut accessibility audit exists to compare against. · v1.0.25 (P10-MATCH): INTENTIONAL-DIFF (non-parity) — no CapCut accessibility statement/WCAG target found in official help. | INTENTIONAL-DIFF |
| Performance + light theme (M-PERF) | ~ | ~ | ~ | — | ~ | `lib/mediaCache.ts` (LRU, 200 entries: probe results by `name:size`, thumbnails by media id, wired into `lib/media.ts` import path) + finished light theme in `src/index.css` (zinc ramp remapped under `data-theme="light"`) — the light theme finishes the Phase 0 promise; the cache is standard practice · v1.0.24 (Phase 9): The light theme is a Vidora extra by design (CapCut's editor is dark); the cache is standard practice. · v1.0.35: light theme verified on Home/Settings surfaces (was near-black low-contrast) | INTENTIONAL-DIFF |
| Lens correction (M-LENS) | ~ | ~ | ~ | — | ~ | `lib/lens.ts` (radial distortion k1 model: `distortPoint`, `lensGrid` 12×12, `clampLensStrength`) + Strength slider −1…1 in `ColorPanel.tsx` + `lensStrength` in the schema + compositor remap step — CapCut Web has no lens correction (WEB-CHECK-2026-11-22.md); the generic correction is Vidora's own, honestly labelled (no camera profile, adjust by eye). Closes BUG-D2 · v1.0.24 (Phase 9): CapCut Web has NO lens correction — Vidora's is an extra, honestly labelled. | INTENTIONAL-DIFF |
| .ass import (M-ASS) | ✓ | ✓ | ✓ | — | ✓ | `lib/captions.ts` `parseAss` (reads the Format line for column order, Dialogue lines only, strips `{...}` tags, `\N` → newline, `\h` → space) + `.ass` in the CaptionsPanel file picker — matches the reference: CapCut Web accepts .ass upload (WEB-CHECK-2026-11-23.md §4); .ass styles are not imported (cues use the current style, honestly labelled); .lrc still not supported. Closes BUG-D11 | MATCH |
| CI (M-CI) | ~ | ~ | ~ | — | ~ | `.github/workflows/ci.yml` (Node 20, `npm ci`, build, test, lint) — no reference; Playwright audits are NOT in CI (documented in the workflow: they need the headless shell + ffmpeg) · v1.0.24 (Phase 9): Stays ASSUMED — Vidora's own pipeline, no reference behaviour; checkout/setup-node bumped to v5 (Node 24 action runtime) in this phase. · v1.0.25 (P10-MATCH): INTENTIONAL-DIFF — internal pipeline, no user-facing counterpart. | INTENTIONAL-DIFF |
| Docker (M-DOCKER) | ~ | ~ | ~ | — | ~ | `Dockerfile` (node:20-alpine build → nginx:alpine serve) + `docker-compose.yml` (4173:80) + `.dockerignore` — no reference; the image was NOT built on this VM (docker not installed), honestly noted in the Dockerfile and the audit · v1.0.24 (Phase 9): Stays ASSUMED — no reference behaviour; the image was never built on this VM (docker not installed). · v1.0.25 (P10-MATCH): INTENTIONAL-DIFF — internal deployment option; image still never built on this VM (docker absent), unverified. | INTENTIONAL-DIFF |
| Accounts / login (M-AUTH) | ~ | ~ | ~ | — | ~ | v1.0.25 (P10 additions, user order 2026-12-08): signup/login/logout from the Dashboard sidebar Sign in slot, salted+hashed passwords, session persists. v1.0.31: the session did NOT survive app restarts (desktop served on a random localhost port each launch, so localStorage was wiped per origin) — fixed with a pinned port (17843–17845) plus an Electron userData file store, 90-day expiring session, restore before first paint, clear Sign out; see docs/behavior/P15-SESSION-PERSISTENCE.md. Same slot/flow as CapCut; backend differs by design — no rented server (zero budget), accounts are LOCAL to this PC and do not sync. Google Drive is used in place of a server for the shared grants registry (hashed emails + plan + expiry only, no passwords); data layer behind AccountsStore/GrantsRegistry interfaces for a future real-server shift. See docs/behavior/P10-AUTH-TEMPLATES.md. v1.0.32: owner tools now visible (sidebar Owner entry + OWNER badge, OwnerPanel view; panel still inside the account dialog too) and login is a CapCut-style method picker (Google, TikTok, Facebook, Apple, email, phone, QR) — social = honestly 'coming soon' (OAuth needs a server), phone = in-app demo code (no SMS server), QR = same-PC pairing-code approval only. Method order ASSUMED: no dedicated CapCut Desktop login screenshot exists in docs/reference/capcut; only WEB-CHECK-2026-11-23's 'Continue with email' card is verified. See docs/behavior/P13-CAPCUT-LOGIN-OWNER.md. · v1.0.35: Esc closes, stale errors cleared on method switch, Plans feature lists + honest price line — social OAuth/cross-device QR still server-blocked (ASSUMED layout, honest labels) · v1.0.36 (P18): login aligned to official evidence — Google/email/TikTok/Facebook/QR (official web order; desktop order NEEDS USER SCREENSHOT), Apple+phone sign-in and phone demo code REMOVED (officially unsupported on PC/Web); Plans show official pricing Free $0 / Pro $19.99/mo / Ultra $79/mo / Team $12.49/seat/mo, display only; local accounts/owner/keys remain user-ordered INTENTIONAL-DIFF pending user decision · v1.0.38 (P20, LIVE-CHECK-2026-12-13.md): login order Google/email/TikTok/Facebook/Continue with Vexora Mobile under "Welcome to Vexora" + Terms/Privacy footer (Web source, name-original; supersedes "Use QR code"); desktop exact login still NEEDS USER SCREENSHOT | INTENTIONAL-DIFF |
| Subscription / owner (M-SUBS) | ~ | ~ | ~ | — | ~ | v1.0.25 (P10 additions): Free/Pro/Ultra plans; Pro content previews free, exporting with Pro content needs Pro/Ultra (upgrade prompt at export). Owner kingaamir022@gmail.com is hardcoded lifetime Ultra + owner panel: grant Pro/Ultra (lifetime or timed) to any email via HMAC-signed email-bound access key and/or Drive registry entry; grants listed. Honest limits: no cross-PC revoke, HMAC secret ships in app, no password recovery without a server. · v1.0.35: owner grant validation (empty/invalid email, bad days, bad registry URL rejected; no stale key) | INTENTIONAL-DIFF |

## Parity score (Phase 5, v1.0.20, 2026-12-05)

- **MATCH: 66 / 98 — UNCHANGED.** Phase 5 adds no new parity rows;
  all of its work is inside the already-MATCH Stickers, Text and
  Templates rows. What changed inside those rows: 20 new sticker
  bases (29 → 49; 232 → 392 tiles in 8 palettes) with a new Animal
  Meme row (exactly 6 animal bases) and a Food category; GIPHY is
  now 24 REAL locally-generated GIFs (240×240, 20 frames × 100 ms,
  2 s loop) with name+tag search, animated-clip add (the old
  add-as-JPG flow is deleted), real `.gif` download and draggable
  tiles; 28 net new text presets (50 → 78; 30 spec ids, Titles 17,
  Social 9) in new 3D / Seasonal / Textures / Handwritten categories,
  with animation tabs confirmed "In"/"Out"/"Loop" by the live CapCut
  Web check 2026-12-05; 14 new templates (46 → 60) with 8 new nav
  rows (Intro, Outro, Promo, Gaming, Fitness, Business, Christmas,
  Celebration — 22-item nav: For you + 21 rows) and zero row-less
  templates (the 12 from Phase 3 now sit under Outro/Promo). All new
  items stay `pro: false` (per-tile Pro names unreadable at Web
  resolution — ASSUMED for Phase 9). Free Fire row/content
  intentionally NOT added (licensed brand); view counts NOT added
  (never invent counts). Verification found and fixed 1 real bug:
  CF-115 (the Templates nav test asserted the pre-Phase-5 14-item
  nav). **GAP-04, GAP-12 and GAP-13 move to MATCH:** every P1 item
  is now verified in preview AND export — every new sticker tile
  applies (click AND drag) as a 3 s clip with inspector
  Scale/Position/Rotate and drag-to-move; every GIF plays in
  preview (frame-exact) and 2 GIFs animate in real exported MP4s
  (Rolling Ball 54,252 B, Falling Snow 122,589 B) with
  export-vs-preview parity; every spec preset applies keeping
  content and renders; every new template builds via "Use template"
  with working slot fill; a Cat sticker + Extruded Block text clip
  and a Logo Reveal Spin template build both render in real
  exported MP4s. Remaining inside the MATCH: the sticker apply
  model in CapCut was never observed (ASSUMED); GIPHY has GIFs
  only, no Stickers sub-section as CapCut shows; 4 Promo templates
  sit below CapCut's observed 10 s Promo floor (flash-sale,
  event-invite, launch-teaser 8 s; coupon-promo 6 s) — durations
  intentionally NOT changed; template Pro flags ASSUMED. GAP-01
  and GAP-05 stay DIFF (Phase 4 scope, unchanged). The v116
  verify script is still stale vs Phase 2 behaviour (its 12
  failing checks × 5 sizes, documented in the CAPCUT-FIX v1.0.18
  section); the v118 script's snapshot diffs are now the Phase 4
  delta (24) PLUS the Phase 5 delta (43) — its frozen pre-move
  snapshot predates both phases.

## Parity score (Phase 6, v1.0.21, 2026-12-06)

- **MATCH: 66 / 98 — UNCHANGED.** Phase 6 adds no new parity rows;
  all of its work is inside the already-MATCH Full export row and the
  ASSUMED Export queue / Audio rows. What changed: a native FFmpeg
  engine in the Electron desktop app (`electron/ffmpegArgs.cjs` +
  `electron/main.cjs` job manager + `electron/preload.cjs` bridge +
  `src/lib/nativeExport.ts`) — MP4/MOV via libx264 + AAC, same option
  set (360p–4K, 24/25/30/50/60 fps, High/Recommended/Fast), real Save
  dialog, queue jobs that persist on disk with "Show in folder", and
  MP3 audio-only (libmp3lame 192k) on desktop. The web build is
  unchanged (no bridge; mediabunny path; MP3 option absent, badge
  absent). ffmpeg-static is an optionalDependency (its install-time
  binary download is blocked on this VM — verified — but works on the
  GitHub Actions runner; the packaged binary ships via
  extraResources). Verified: unit + real-ffmpeg integration tests
  (real MP4/MOV/MP3 probed with ffprobe), Playwright v121 verify at
  5 sizes. Remaining ASSUMED: the desktop Export dialog was never
  observed; no CapCut queue/audio-only UI was observed; ffmpeg-static
  landing on the EXE runner is assumed until EXE run #14.

## Parity score (Phase 7, v1.0.22, 2026-12-06)

- **MATCH: 66 / 98 — UNCHANGED.** Phase 7 adds no new parity rows;
  all of its work is inside the ASSUMED K-STT / K-TTS / K-BGREMOVE /
  K-TRACK rows, which stay ASSUMED (CapCut's exact auto-caption,
  TTS-voice and body-effect flows were never observed end to end).
  What changed inside those rows: the engines are now REAL offline
  engines in the desktop app instead of script-only paths — Vosk
  speech-to-text (Captions → Auto captions → Generate from selected
  clip audio; real recogniser words with real timings), Piper
  text-to-speech (AI Tools → Narration → Render narration; Lessac
  voice; the WAV imports as a normal audio clip), and true person
  segmentation (MediaPipe Selfie Segmentation, vendored to
  `public/mediapipe/`; the 12 Body-tab GLSL effects are now
  mask-gated in `src/lib/glsl.ts` via `u_mask`/`u_maskOn` — the
  effect shows only where the person is — and Background Removal
  has a Person (ML) cutout method; Camera Tracking can seed its
  first point from the person centre). The web build has no engines
  and every panel says so honestly. Remaining ASSUMED: Vosk's
  ffi-napi rebuild and the model/piper downloads landing on the EXE
  runner (assumed until EXE run #15); the piper release asset name
  still needs a browser check before the run; body-effect motion was
  never observed in CapCut, so the mask-gated whole-frame shaders
  are the honest approximation; dual-row effects (Body + Video
  rows) stay whole-frame because the clip does not record which tab
  they came from. **GAP-01 narrows further:** the body-tracking
  sub-item is closed; the content-kinds part stays DIFF.
  **GAP-19 closes for desktop** (models bundled in the app) and
  stays a known, honestly labelled limit on the live site.

## Parity score (Phase 8, v1.0.23, 2026-12-06)

- **MATCH: 66 / 98 — UNCHANGED.** Phase 8 adds no new parity rows
  and closes no ASSUMED row: GAP-08 (non-uniform scale ignored by
  the renderer) was a code defect inside the already-MATCH
  B-TRANSFORM row, not a missing row. What changed: `evaluateClipAt`
  now returns per-axis `scaleX`/`scaleY` (keyframed `scale` × the
  stored X/Y ratio), and all five render paths (video/image clip,
  text, sticker/GIF, background, drawing) plus preview hit-testing
  honour them in preview AND export. Uniform mode renders
  byte-identically to v1.0.22. Remaining ASSUMED in this area:
  CapCut's Uniform-scale-OFF layout was never observed in any video
  or screenshot (the toggle was always ON) — only the toggle and the
  single Scale slider are MATCH on video evidence
  (`docs/behavior/P8-SCALE.md`).

## Parity score (v1.0.25, 2026-12-08 — match-all round)

- **MATCH: 84 / 100. ASSUMED: 0 / 100. INTENTIONAL-DIFF: 16 / 100 (2 rows added v1.0.25: M-AUTH, M-SUBS — same slot/flow, local+Drive backend by design).
  DIFF: 0 / 98.** User order: match everything to CapCut by checking,
  not guessing; same slot/flow/behaviour, Vidora-original content.
  Resolved this round: J-BEAT DIFF → MATCH (flow) (markers on the
  waveform, Beats 1/2 density, manual add/remove — P9's "sensitivity
  slider" corrected by evidence); K-MOVEMENT + K-VOCAL ASSUMED →
  MATCH (flow) (counterparts proven on official CapCut pages;
  options/placement/wording aligned); N-ASSETS, K-PROVIDERS,
  M-ACCESS, M-CI, M-DOCKER ASSUMED → INTENTIONAL-DIFF (no CapCut
  counterpart exists, sources in `docs/behavior/P10-MATCH.md`).
  Carried gaps closed: voiceover Volume 0–200 + Mute project; true
  wipes + 13 per-letter text animations; backgrounds all reachable;
  10 GLSL shader results improved with original code. Honest
  remainders (recorded, not guessed): beat-marker colour/delete
  gesture, Enhance voice, exact CapCut motion per animation name,
  per-tile Pro attribution (impossible in principle for originals),
  CapCut multi-stem separation, GLSL body-row/mask/thumbnail diffs,
  Docker image never built. Evidence: `docs/behavior/P10-MATCH.md`.

## Parity score (Phase 9, v1.0.24, 2026-12-07)

- **MATCH: 81 / 98. ASSUMED: 7 / 98. INTENTIONAL-DIFF: 9 / 98. DIFF:
  1 / 98.** Phase 9 is the final audit of the 32 ASSUMED rows: 25
  resolved (15 MATCH on flow — J-VOICEOVER, N-CAPTIONPRESETS, K-STT,
  K-TTS, K-SMARTCUT, K-REFRAME, K-BGREMOVE, K-TRACK, K-STABILIZE,
  K-ENHANCE, K-OPTFLOW, K-HIGHLIGHTS, K-SCRIPT, K-UPSCALE,
  L-TEMPLATES-SLOTS; 9 INTENTIONAL-DIFF — N-GLSL, N-FONTS, N-MUSIC,
  N-BACKGROUNDS, L-EXPORT-QUEUE, L-EXPORT-AUDIO, L-CLOUD, M-PERF,
  M-LENS; 1 DIFF — J-BEAT) and 7 stay ASSUMED with a specific reason
  each (N-ASSETS, K-MOVEMENT, K-VOCAL, K-PROVIDERS, M-ACCESS, M-CI,
  M-DOCKER). "MATCH (flow)" means the user's job is done the same
  way as CapCut's documented flow; the engine is Vidora's own and is
  honestly labelled in the UI. Evidence: `docs/behavior/P9-AUDIT.md`
  (verdicts + exact Pro sets), `docs/behavior/P9-ANIM.md` (the ~70
  named "In" animations mapped — 12 confident mappings to existing
  Vidora kinds, the rest DIFF with a fix plan),
  `docs/behavior/P9-VOICEOVER.md` (countdown + mic picker +
  play-during-record). What changed in code: voiceover countdown /
  microphone picker / playback during recording (`AudioPanel.tsx`,
  `lib/audio.ts`); 14 GLSL Pro flag/row corrections (net pro count
  stays 19; Body "Pro" row now 5 tiles); the 4 Promo templates below
  CapCut's 10 s floor scaled proportionally to 10 s; GitHub Actions
  checkout/setup-node/upload-artifact bumped v4 → v5 (Node 24 action
  runtime) in the EXE workflow, CI, and Pages workflows.

## Parity score (Phase 4, v1.0.19, 2026-12-05)

- **MATCH: 66 / 98 — UNCHANGED.** Phase 4 adds no new parity rows;
  all of its work is inside the already-MATCH Effects and Transitions
  rows. What changed inside those rows: 76 new GLSL effects (152
  total: 14 classic + 138 GLSL) and 63 new transitions (95 total,
  60 draw patterns, 29 new) per `audit/capcut-fix/v119/RESEARCH.md`
  and the behavior cards `docs/behavior/P4-FX-NEW.md` /
  `P4-TRANS-NEW.md`; the 10 row-less GLSL effects from Phase 3 now
  have nav rows; Pro is now evidence-backed per tile from the live
  CapCut Web check (`audit/capcut-fix/v119/WEB-CHECK-2026-12-05.md`:
  Video effects 21 rows / 197 tiles / 38 Pro, Body effects 17 rows /
  153 tiles / 9 Pro, Transitions 15 rows / 150 tiles / 15 Pro) —
  9 new items match a named CapCut Pro tile by look/kind and ship
  `pro: true` (Whip Pan ← Whiplash, Zoom Punch ← Throb, Spotlight ←
  Super-large Spot, Light Sweep ← Horizontal Flash, Figure Sketch ←
  Paper Stroke, Echo Clone ← Infinite Echoes, Outline Pop ← Electro
  Border 2, Firework Spiral ← Confetti Rush, Pixel Burst ← Radial
  Confetti); the other 130 new items stay `pro: false` (no confident
  kind-match — ASSUMED for Phase 9). The two observed transition
  motions are built as distinct patterns: Confetti Rush = triangular
  golden shards, shattered mirror + flares (grid-triangle shatter,
  both clips fragmented across the frame); Radial Confetti = square
  pixel blocks in pink/magenta/gold/white/purple, centre clear
  (grid dissolve, edges first). The body-effects motion check was NOT
  observable (markers placed, preview never changed), so the
  honest-approximation decision stands: 12 body effects are
  whole-frame shaders labelled as approximations; true person
  tracking is deferred to Phase 7, never faked. Verification also
  found and fixed 1 real bug: CF-210 (the Classic row special-cased
  GLSL to `[]`, hiding Thorn Border). **GAP-01 and GAP-05 stay DIFF:**
  P1 is only partially verified in preview AND export — 7 effects
  sampled in preview + Teal Orange / Zoom Punch in a real exported
  MP4, all 29 new transition patterns applied + 11 families probed
  in preview + Firework Spiral / RGB Split in a real exported MP4 —
  so the content gap is narrowed, not closed. The v116 verify script
  is still stale vs Phase 2 behaviour (its 12 failing checks × 5
  sizes, documented in the CAPCUT-FIX v1.0.18 section); the v118
  script's 2 stale expectations (first-match 'Trending' nav click,
  classic-only Classic row) were fixed in this phase and its
  snapshot diffs are exactly the Phase 4 delta.

## Parity score (Phase 3, v1.0.18, 2026-12-04)

- **MATCH: 66 / 98 — UNCHANGED.** Phase 3 adds no new parity rows; all
  of its work is inside already-MATCH rows (Effects, Filters,
  Transitions, Stickers, Templates, Home). What changed inside those
  rows: catalogs moved from hard-coded TypeScript to JSON data files
  under `src/data/` behind one validating loader
  (`src/lib/catalog.ts` — throws on any invalid entry, never silently
  renders wrong); category assignment moved from panel regex/slices/
  switches into data as `rows` per entry; the Filters Mono row is
  restored (CapCut has it; 4 mono looks); Pro flags are data-driven
  and evidence-backed only (Christmas LUTs, 4K tool, GLSL Stylize
  body row, Vision Board/Pumpkin Spice sticker rows, 8 featured
  templates) — Effects video rows + Transitions rows stay
  `pro: false` (the exact Pro set is ASSUMED for Phase 9, per the
  v15 frames at 640w). Stale comments fixed (GAP-22: 28→29 sticker
  bases, 25→46 templates, 30→39 filter looks). Verification also
  found and fixed 1 real bug: CF-209 (sticker SVG double-wrap —
  the shipped template already carries the `<svg>` wrapper). The
  v116 verify script is now stale vs Phase 2 behaviour (its 12
  failing checks × 5 sizes encode the v1.0.16 absolute-span segment
  rule, magnet-off movement, and the old Hide/Lock/Show track
  buttons) — documented in the CAPCUT-FIX v1.0.18 section; the
  product behaviour it encodes was intentionally replaced in
  Phase 2 and is verified by the v117 script (681/681).

## Parity score (Phase 2, v1.0.17, 2026-12-04)

- **MATCH: 66 / 98** — recomputed, not carried forward blindly: 7 new
  rows (B-SNAP, B-MAGNET, B-SELECT, B-LINK, B-SEGLINK, B-GROUP,
  B-MARKER) are MATCH; the 32 ASSUMED rows are unchanged. All 7 new
  rows are verified by unit tests (`src/test/v117-timeline.test.ts`,
  72 tests) + Playwright (`audit/capcut-fix/v117/verify.mjs`, real
  clicks/drags at 5 sizes, 0 page errors). The ASSUMED notes inside
  the new rows: snap-line exact look (B-SNAP), reorder-past-middle
  (B-MAGNET), cross-track range (B-SELECT), sync-slip warning not
  built (B-LINK), CapCut's segment-follow behaviour unobserved
  (B-SEGLINK), compound tabs not built (B-GROUP), Markers window /
  clip markers not built (B-MARKER). Verification also found and
  fixed 5 real bugs: CF-198 (trim drag trapped by its own snap
  target), CF-199 (right-click destroyed a multi-selection),
  CF-200 (timecode frame off-by-one), CF-201 (Arrange submenu opened
  below the viewport fold — submenus now open upward), CF-202
  (Shift+Z zoom-to-fit was a dead end — no event listener).

## Parity score (correction round v1.0.14, 2026-12-03)

- **MATCH: 59 / 91** — unchanged. Recomputed, not carried forward
  blindly: the six Dec 3 videos (v11–v16, 127 frames,
  `docs/reference/capcut/VIDEOS-2026-12-03.md`) gave new CapCut
  evidence for Home, the left panels, Adjustment/Details, the AI
  avatar tab and the AI-studio pages — all of which live inside
  already-MATCH rows — but they never showed the AI engines,
  procedural libraries, export extras, cloud, CI/Docker, beat/
  voiceover reference behaviour, or the template slot flow, so no
  ASSUMED row gains new reference evidence and none moves to MATCH.
  This round fixed 90 differences inside those MATCH rows
  (BUG-CF-077…166): the Home conflict is settled — Home is ONE
  scrollable page, dark top (teal "+ Create project" banner, 5 AI
  tiles, "AI-powered creative suite") + light bottom ("My projects" +
  Showroom), because #08 shows the page scrolled down and v13 shows
  the dark top; the v1.0.12 all-light Home was wrong. Panels: teal
  collapsible group headers, teal active items, Pro diamonds, loading
  states, Filters Christmas/Life-expandable/Finish, per-tile photos,
  GIPHY, Effects categories + Magic cutout + body sub-tabs,
  Transitions B.Duck + display names + 2-consecutive-clips rule,
  Templates 46 layouts + Favorites + pill dropdowns. Adjustment:
  exact CapCut slider order with value boxes/steppers/keyframes,
  Color match/LUT sections, HSL colour circles, Color wheel UI, amber
  "Adjust1" timeline clip, "Free layer" Details renames, "Auto saved:
  HH:MM:SS" top bar. AI studios: all 16 rail items reach their own
  views (Drama/Influencer/Motion/Recreator/All tools/Assets/Sessions/
  Canvases added), Hot templates on Create with creator names + "Use
  template" + "More >" tile, Create promo banner with countdown,
  Marketing Studio ticker + rotating tagline + prompt-box idea cards.
  Open: CF-143 (the two "✦23" toolbar icons — functions unidentified
  from the frames, record-only, NOT implemented) and the CF-109 caveat
  (body-effect poster person-content unverified). Verified by
  `audit/capcut-fix/v114/verify.mjs` at all 5 sizes, 0 page errors.
  Finish round (same version): v17 (138.6 s, 28 frames — 155 frames
  total) + the user's own v18 recording gave 5 more fixes inside
  already-MATCH rows, so the score is still MATCH 59/91, ASSUMED
  32/91: CF-169 — timeline trim is one-way no more (synthetic clips
  freely extendable, real media capped at the true source length,
  per-edge independence); CF-170/171 — Video Studio Skills section
  (tabs, chips, search, cards, detail overlay with working Use skill);
  CF-172 — Design Studio Recents section; CF-173 — loading overlay
  matches the destination page's theme (light for the light studio
  pages). Verified by the same verify script plus new v17/trim
  checks at all 5 sizes, 0 page errors.
- v1.0.15 (2026-12-03): the user's own v19 recording + banner
  screenshot gave 7 more fixes inside already-MATCH rows, so the
  score is still MATCH 59/91, ASSUMED 32/91: CF-174 — Home banner
  21.4% of the window height (was 60 px); CF-175 — dark badge +
  teal "+" on the banner; CF-176 — banner text big and bold;
  CF-177 — banner gradient one-way light-cyan → deep-teal;
  CF-178 — a video whose opening frames are black now auto-seeks
  to its first content frame when added; CF-179 — the preview blur
  background now COVERS the bars (blurred video, like CapCut);
  CF-180 — investigated, not a bug: the strip was not a `clip.crop`
  (no code path sets crop on a fresh clip; halves video shows both
  halves). Verified by `audit/capcut-fix/v115/verify.mjs` at all 5
  sizes, 0 page errors.
- v1.0.16 (2026-12-03): Phase 1 of the master build — the segment
  model (GAP-02/03) — gave 4 more fixes inside already-MATCH rows,
  so the score is still MATCH 59/91, ASSUMED 32/91: CF-181 — the
  magnet snap chased the dragged object's own edges (a +72 px drag
  ended 6 px short); CF-182 — Ctrl/Cmd+click multi-select never
  worked (pointerdown clobbered the selection); CF-183 — a locked
  track did not block drags; CF-184 — ripple delete orphaned effect
  segments on the track above. Verified by
  `audit/capcut-fix/v116/verify.mjs` — 336/336 checks at all 5
  sizes, 0 page errors — including 4 real exported MP4s whose frames
  were probed (grey inside the segment half, colour outside).
- **ASSUMED: 32 / 91** — same 32 rows as v1.0.1.
- **DIFF-FIXING: 0 / 91**
- **INTENTIONAL-DIFF: 0 / 91** — the only deliberate difference left
  is the app name and logo (Vidora, not CapCut), which is not a matrix
  row; see `docs/INTENTIONAL_DIFFS.md`.
- **Gate result: PASS** — every row is MATCH or ASSUMED, `npm run
  build` is green, `npm test` is 638/638, and the Playwright
  self-audits pass: Phase 4 26/26, Phase 5 39/39, Phase 6 15/15,
  Phase 7 60/60, Phase 8 56/56, Phase 9 42/42 — 0 open bugs.

## Parity score (correction round v1.0.13, 2026-12-03)

- **MATCH: 59 / 91** — unchanged. The v1.0.13 change (BUG-CF-076, in-app
  auto-update via electron-updater) is new infrastructure, not a CapCut
  parity item: CapCut's own updater is internal to CapCut and is not
  something Vidora copies — Vidora's updater is original code against
  its own GitHub Releases. No matrix row changes; no ASSUMED row gained
  new CapCut reference evidence. Verified by
  `audit/capcut-fix/v113/verify.mjs` at all 5 sizes, 0 page errors.
- **ASSUMED: 32 / 91** — same 32 rows as v1.0.1.
- **DIFF-FIXING: 0 / 91**
- **INTENTIONAL-DIFF: 0 / 91** — the only deliberate difference left
  is the app name and logo (Vidora, not CapCut), which is not a matrix
  row; see `docs/INTENTIONAL_DIFFS.md`.

## Parity score (correction round v1.0.12, 2026-12-03)

- **MATCH: 59 / 91** — unchanged. No ASSUMED row gained new CapCut
  reference evidence in this round, so none moves to MATCH. This round
  fixed defects inside already-MATCH rows, found from the user's own
  v1.0.11 EXE screenshots at 150% zoom plus a full side-by-side audit
  of the whole app: BUG-CF-046/047/048 (preview click selects the
  timeline clip, preview drag moves it, timeline clip drag verified —
  the CapCut canvas behaviour that was missing), CF-049/050/051 (tab
  rail: no underline, 4vw pitch so 7 tabs + peek fit at 1920 and at
  150%, rounded-square chevrons), CF-052…057 (Transitions/Effects/
  Filters/Stickers panels: no filter funnel where CapCut has none, no
  instruction/hint paragraphs, stars hidden until hover, tiles scale
  with the viewport), CF-058/059 (Templates grid stays 5 columns under
  a classic scrollbar; hover popup shrinks to stay centred), CF-061/
  062 (editor Templates tab: wrapping dropdowns, no paragraph/star/
  dead Favorites row), CF-063/064/065 (Captions opens on Templates,
  star bottom-right, footer verified), CF-066/067/068 (Adjustment: no
  search, gray-pill Add button, one-line empty state), CF-069/070/071
  (Media "Create" row, Details info icons, Stickers count + Pro badge
  gone), CF-073 (Effects heading + collapsed Body effects), CF-074
  (AI avatar fixed Next footer), CF-075 (Home is now light like
  CapCut #08, with a "Create new project" dashed card and a Vidora
  Showroom). CF-060 (Templates grid-card star) and CF-072 (Stickers
  Favorites row) were investigated and are not bugs. Verified by
  `audit/capcut-fix/v112/verify.mjs` at all 5 sizes, 0 page errors.
- **ASSUMED: 32 / 91** — same 32 rows as v1.0.1.
- **DIFF-FIXING: 0 / 91**
- **INTENTIONAL-DIFF: 0 / 91** — the only deliberate difference left
  is the app name and logo (Vidora, not CapCut), which is not a matrix
  row; see `docs/INTENTIONAL_DIFFS.md`.

## Parity score (correction round v1.0.10, 2026-11-26)

- **MATCH: 59 / 91** — unchanged. No ASSUMED row gained new CapCut
  reference evidence in this round, so none moves to MATCH. This round
  fixed one live-site-only hover defect without touching any CapCut-facing
  behaviour: BUG-CF-045 — the 1.25x hover popup covered "Su" of the next
  card's title ("Sunset Intro") because Vidora's grid gap was 16 px with
  a 0 px title inset vs a 37.5 px overhang at 1920; CapCut #06 measures
  gap ~21 px with titles starting ~5-10 px inside the card edge, so its
  popup ends just before the next title. Vidora now matches that
  geometry (xl gap 28 px + title inset 12 px), with zero covered
  characters in either neighbour's title at all 5 sizes. Verified
  217/217 at all 5 sizes, 0 page errors.
- **ASSUMED: 32 / 91** — same 32 rows as v1.0.1.
- **DIFF-FIXING: 0 / 91**
- **INTENTIONAL-DIFF: 0 / 91** — the only deliberate difference left
  is the app name and logo (Vidora, not CapCut), which is not a matrix
  row; see `docs/INTENTIONAL_DIFFS.md`.
- **Gate result: PASS** — every row is MATCH or ASSUMED, `npm run
  build` is green, `npm test` is 432/432, and the
  Playwright self-audits pass: Phase 4 26/26, Phase 5 39/39, Phase 6
  15/15, Phase 7 60/60, Phase 8 56/56, Phase 9 42/42 — 0 open bugs. The
  v1.0.10 verification (`audit/capcut-fix/v110/verify.mjs`): 217 checks
  PASS, 0 page errors — every hover at all 5 sizes,
  ratio 1.25x, popup + both buttons fully inside the viewport, buttons
  single-line, 0 covered characters in either neighbour title. The
  v1.0.9 score paragraph below is kept for history.

## Parity score (correction round v1.0.9, 2026-11-26)

- **MATCH: 59 / 91** — unchanged. No ASSUMED row gained new CapCut
  reference evidence in this round, so none moves to MATCH. This round
  fixed one live-site-only hover defect without touching any CapCut-facing
  behaviour: BUG-CF-044 — the template hover popup was a fixed 360 px
  top-aligned box, 2.07x the card at the user's 150% zoom with its
  buttons off the bottom of the viewport; it is now 125% of the card
  (CapCut #06 measures ~1.27x), centred on the card both ways and
  clamped inside the viewport, with compact single-line buttons on
  narrow popups. Verified 157/157 at all 5 sizes, 0 page errors.
- **ASSUMED: 32 / 91** — same 32 rows as v1.0.1.
- **DIFF-FIXING: 0 / 91**
- **INTENTIONAL-DIFF: 0 / 91** — the only deliberate difference left
  is the app name and logo (Vidora, not CapCut), which is not a matrix
  row; see `docs/INTENTIONAL_DIFFS.md`.
- **Gate result: PASS** — every row is MATCH or ASSUMED, `npm run
  build` is green, `npm test` is 427/427, and the Playwright
  self-audits pass: Phase 4 26/26, Phase 5 39/39, Phase 6 15/15,
  Phase 7 60/60, Phase 8 56/56, Phase 9 42/42 — 0 open bugs. The
  v1.0.9 verification (`audit/capcut-fix/v109/verify.mjs`): 157 checks
  PASS, 0 page errors — every hover at all 5 sizes, ratio 1.25x,
  popup + both buttons fully inside the viewport, buttons single-line.
  The v1.0.8 score paragraph below is kept for history.

## Parity score (correction round v1.0.8, 2026-11-26)

- **MATCH: 59 / 91** — unchanged. No ASSUMED row gained new CapCut
  reference evidence in this round, so none moves to MATCH. This round
  fixed one live-site-only rail defect without touching any CapCut-facing
  behaviour: BUG-CF-043 — after one ">" click the last tab read
  "Template" (final "s" clipped) because the 220 px step and the raw
  max scroll (295 px) are not multiples of the 80 px tab width; every
  rest position is now tab-aligned (scroll-snap, 3-tab steps, measured
  end spacer, aligned active-tab reveal). Full-right is clean at all
  5 sizes and the 1920 regression block is unchanged (canvas 756×424,
  7 tabs + Filters peeking 25 px).
- **ASSUMED: 32 / 91** — same 32 rows as v1.0.1.
- **DIFF-FIXING: 0 / 91**
- **INTENTIONAL-DIFF: 0 / 91** — the only deliberate difference left
  is the app name and logo (Vidora, not CapCut), which is not a matrix
  row; see `docs/INTENTIONAL_DIFFS.md`.
- **Gate result: PASS** — every row is MATCH or ASSUMED, `npm run
  build` is green, `npm test` is 419/419, and the Playwright
  self-audits pass: Phase 4 26/26, Phase 5 39/39, Phase 6 15/15,
  Phase 7 60/60, Phase 8 56/56, Phase 9 42/42 — 0 open bugs. The
  v1.0.8 verification (`audit/capcut-fix/v108/verify.mjs`): 37 checks
  PASS, 0 page errors; the completion verification
  (`audit/capcut-fix/v108/verify-paged.mjs`): 183 checks PASS,
  0 page errors — every rest position walked at all 5 sizes, zero
  clipped labels, zero truncated label text. The first-pass residual
  (one label clipping after the first ">" click at 150%/1366/1280/
  1024, viewport remainder 40–47 px) is CLOSED on the same version
  by the paged rail + viewport-dividing tab widths; nothing is
  carried as a known residual. The v1.0.7 score paragraph below is
  kept for history.

## Parity score (correction round v1.0.7, 2026-11-26)

- **MATCH: 59 / 91** — unchanged. No ASSUMED row gained new CapCut
  reference evidence in this round, so none moves to MATCH. This round
  was responsive auto-fit, not CapCut behaviour: the layout is now
  fluid (BUG-CF-038 tab rail, CF-039 panel columns + grid collapse,
  CF-040 timeline height, CF-041 overlay/dialog caps, CF-042 dashboard
  sidebar) while 1920×1080 / 100% stays exactly CapCut — left 610,
  preview 790, Details 520, canvas 756×424, 7 tabs + Filters peeking
  25 px, tiles 130 px, timeline 288 px — re-verified by the 1920
  regression block in `audit/capcut-fix/v107/verify.mjs` (80 checks
  PASS across 5 sizes, 0 page errors).
- **ASSUMED: 32 / 91** — same 32 rows as v1.0.1.
- **DIFF-FIXING: 0 / 91**
- **INTENTIONAL-DIFF: 0 / 91** — the only deliberate difference left
  is the app name and logo (Vidora, not CapCut), which is not a matrix
  row; see `docs/INTENTIONAL_DIFFS.md`.
- **Gate result: PASS** — every row is MATCH or ASSUMED, `npm run
  build` is green, `npm test` is 389/389, and the Playwright
  self-audits pass: Phase 4 26/26, Phase 5 39/39, Phase 6 15/15,
  Phase 7 60/60, Phase 8 56/56, Phase 9 42/42 — 0 open bugs. The
  v1.0.7 verification (`audit/capcut-fix/v107/verify.mjs`): 80 checks
  PASS, 0 page errors. The v1.0.6 score paragraph below is kept for
  history.

## Parity score (correction round v1.0.6, 2026-11-26)

- **MATCH: 59 / 91** — unchanged. No ASSUMED row gained new CapCut
  reference evidence in this round, so none moves to MATCH. One
  live-site-only defect was fixed without touching any CapCut-facing
  behaviour: BUG-CF-037 — the Video Studio hero images (and every
  other AI-studio/Library image) 404'd on the live site because
  `withBase` was applied twice (`/vidora/vidora/...`); `withBase` is
  now idempotent. Verified against a Pages-base build served under
  `/vidora/`: hero 3/3 loaded (naturalWidth 1920), 304 imgs across
  all studio views + Library with 0 broken.
- **ASSUMED: 32 / 91** — same 32 rows as v1.0.1.
- **DIFF-FIXING: 0 / 91**
- **INTENTIONAL-DIFF: 0 / 91** — the only deliberate difference left
  is the app name and logo (Vidora, not CapCut), which is not a matrix
  row; see `docs/INTENTIONAL_DIFFS.md`.
- **Gate result: PASS** — every row is MATCH or ASSUMED, `npm run
  build` is green, `npm test` is 377/377, and the Playwright
  self-audits pass: Phase 4 26/26, Phase 5 39/39, Phase 6 15/15,
  Phase 7 60/60, Phase 8 56/56, Phase 9 42/42 — 0 open bugs. The
  v1.0.6 verification (`audit/capcut-fix/v106/verify.mjs`): 12 checks
  PASS, 0 page errors. The v1.0.5 score paragraph below is kept for
  history.

## Parity score (correction round v1.0.5, 2026-11-26)

- **MATCH: 59 / 91** — unchanged. No ASSUMED row gained new CapCut
  reference evidence in this round, so none moves to MATCH — but four
  MATCH rows were re-verified against the user's own live screenshots
  at 1920×1080 / 100% zoom with pixel/rect measurements (N-TEMPLATES:
  thumbs 300×534 with non-black pixel proof; X-PREVIEW: canvas
  756×424 filling the preview column, 1:1 square 622×622; P0-SHELL:
  7 tabs + Filters peeking 25 px; B-TOPBAR: Pro button gray #4F4F4F
  with lavender ◆). S2's small canvas was proven a 150%-zoom artifact,
  not a parity gap (BUG-CF-034).
- **ASSUMED: 32 / 91** — same 32 rows as v1.0.1.
- **DIFF-FIXING: 0 / 91**
- **INTENTIONAL-DIFF: 0 / 91** — the only deliberate difference left
  is the app name and logo (Vidora, not CapCut), which is not a matrix
  row; see `docs/INTENTIONAL_DIFFS.md`.
- **Gate result: PASS** — every row is MATCH or ASSUMED, `npm run
  build` is green, `npm test` is 376/376, and the Playwright
  self-audits pass: Phase 4 26/26, Phase 5 39/39, Phase 6 15/15,
  Phase 7 60/60, Phase 8 56/56, Phase 9 42/42 — 0 open bugs. The
  v1.0.5 verification (`audit/capcut-fix/v105/verify.mjs` + 
  `pixel-check.py`): 37 checks PASS, 0 page errors. The v1.0.2 score
  paragraph below is kept for history.

## Parity score (correction round v1.0.2, 2026-11-25)

- **MATCH: 59 / 91** — unchanged from v1.0.1. No ASSUMED row gained
  new CapCut reference evidence in this round (the 10 videos never
  showed the AI engines, procedural libraries, export extras, cloud,
  CI/Docker or beat/voiceover reference behaviour), so none moves to
  MATCH — but the MATCH rows above were re-verified against the user's
  own screenshots at 1920×1080 / 100% zoom (P0-SHELL, A-IMPORT,
  E-TRANS, E-FX, N-LUTS, X-PREVIEW, N-TEMPLATES evidence updated),
  and every control on them was verified working end to end
  (D13 functional sweep: file picker, play, template apply, transition
  apply, inspector sliders, timeline split/undo/redo/delete/zoom).
- **ASSUMED: 32 / 91** — same 32 rows as v1.0.1.
- **DIFF-FIXING: 0 / 91**
- **INTENTIONAL-DIFF: 0 / 91** — the only deliberate difference left
  is the app name and logo (Vidora, not CapCut), which is not a matrix
  row; see `docs/INTENTIONAL_DIFFS.md`.
- **Gate result: PASS** — every row is MATCH or ASSUMED, `npm run
  build` is green (193 modules), `npm test` is 355/355, and the
  Playwright self-audits pass: Phase 4 (`audit/phase4/AUDIT-REPORT.md`)
  26/26, Phase 5 39/39, Phase 6 15/15, Phase 7 60/60, Phase 8 56/56,
  Phase 9 42/42 — 0 open bugs. Final v1.0.2 comparison
  (`audit/capcut-fix/v102/final/final-compare.json`): all checks pass
  at 1920×1080 / 100% zoom, 0 page errors. The v1.0.1 score paragraph
  below is kept for history.

## Parity score (correction round v1.0.1, 2026-11-25)

- **MATCH: 59 / 91**
- **ASSUMED: 32 / 91** — J-BEAT, J-VOICEOVER, N-GLSL, N-FONTS, N-CAPTIONPRESETS, N-MUSIC, N-BACKGROUNDS, N-ASSETS, K-STT, K-TTS, K-SMARTCUT, K-REFRAME, K-BGREMOVE, K-TRACK, K-STABILIZE, K-ENHANCE, K-MOVEMENT, K-OPTFLOW, K-VOCAL, K-HIGHLIGHTS, K-SCRIPT, K-UPSCALE, K-PROVIDERS, L-EXPORT-QUEUE, L-EXPORT-AUDIO, L-TEMPLATES-SLOTS, L-CLOUD, M-ACCESS, M-PERF, M-LENS, M-CI, M-DOCKER
- **DIFF-FIXING: 0 / 91**
- **INTENTIONAL-DIFF: 0 / 91** — the only deliberate difference left is the app name and logo (Vidora, not CapCut), which is not a matrix row; see `docs/INTENTIONAL_DIFFS.md`. The three old intentional-diff rows (B-MARKER, B-GROUP, F-WHEELS) were deleted in v1.0.1 because those features were removed, not kept different.
- **Gate result: PASS** — every row is MATCH or ASSUMED, `npm run build` is green (190 modules), `npm test` is 315/315, and the Playwright self-audits pass: Phase 4 (`audit/phase4/AUDIT-REPORT.md`) 26/26 checks with 0 open bugs (J-MIXER removed, J-BEAT re-scoped to "Cut at beats" in the v1.0.1 harness port); Phase 5 (`audit/phase5/AUDIT-REPORT.md`) 39/39 checks, 0 open bugs (caption styles now 23, not 20 — Word category added 3); Phase 6 (`audit/phase6/AUDIT-REPORT.md`) 15/15 checks, 0 open bugs (was 9/9; +6 new checks for the restored in-editor AI catalog add: AI music "+", AI clip card, AI image card — see BUG-CF-010); Phase 7 (`audit/phase7/AUDIT-REPORT.md`) 60/60 checks, 0 open bugs; Phase 8 (`audit/phase8/AUDIT-REPORT.md`) 56/56 checks, 0 open bugs (L-CLOUD Backups section removed — backups now live on the Spaces page); Phase 9 (`audit/phase9/AUDIT-REPORT.md`) 42/42 checks, 0 open bugs (M-ONBOARD tour, M-AUTH, M-SUBS and M-TELEMETRY checks removed — all four features removed by design). (Previous counts, v1.0.0: Phase 5 38/38, Phase 6 32/32, Phase 7 61/61, Phase 8 61/61, Phase 9 66/66.)

## What the score does not cover

- Deferred engine work: 4K export is DONE in Phase 8 (v0.9.0) — H.265
  is still not offered (no browser encoder exists for it) and lens
  correction is still deferred (BUG-D2), both honestly labelled in
  the UI and logged in `docs/BUGS.md` as deferred, not counted as a
  parity failure. Real motion
  stabilization and optical flow are DONE in Phase 7 (v0.8.0), as are
  auto captions, auto tracking, vocal isolation and TTS audio — see the
  K rows above. Pitch-preserving speed playback is DONE in Phase 4
  (browser `preservesPitch` + Web Audio voice shifter). Blend modes now
  apply live in the preview (v0.3.2), so they no longer belong in this
  list.
- The 11th tab is now "AI avatar" (v1.0.1, O1/O2): "① Choose avatar — ② Add speech", Avatar library / Photo to avatar / Fashion model / Video translator / AI dialogue scene, My avatars / Trending / Marketing chips, 24 original Vidora portrait tiles (`src/lib/avatars.ts`). The old "AI Tools" tab is gone; its 15 K tools live in the inspector "Smart tools" sub-panel and Media → Generate. The AI Library panel was deleted; its content lives on the Library page and in Media → Generate. Templates tab is implemented in v0.6.0 (25 original layouts, N-TEMPLATES) and extended in v0.9.0 to 35 layouts with replaceable media slots (L-TEMPLATES-SLOTS) and sharing (L-SHARE), scored above. Audio (Phase 4) is implemented in v0.5.0 and scored above (J rows). Text/Stickers/Captions (Phase 3) are implemented in v0.4.0 — their behaviour cards carry the status (MATCH / ASSUMED / UNKNOWN) and the Phase 3 audit covers them; they are not yet rows in this matrix, which now scores Phases 0–2 + Phase 4 + Phase 5 + Phase 6 + Phase 7 + Phase 8 + Phase 9 (91 rows).
  Audio (Phase 4) is implemented in v0.5.0 and scored above (J rows).
  Text/Stickers/Captions (Phase 3) are implemented in v0.4.0 — their
  behaviour cards carry the status (MATCH / ASSUMED /
  UNKNOWN) and the Phase 3 audit covers them; they are not yet rows in
  this matrix, which now scores Phases 0–2 + Phase 4 + Phase 5 + Phase 6 + Phase 7 + Phase 8 + Phase 9 (100 rows).
- Light-theme editor styling is DONE in Phase 9 (v1.0.0): the zinc ramp
  is remapped under `data-theme="light"` in `src/index.css`, verified by
  the Phase 9 audit (token flip + dashboard screenshots in light).
- CapCut Web's left rail differs from desktop (Elements/Transcript/
  Brand kit, no Stickers) — the desktop screenshots the user is
  sending remain the main reference; Web is only a check for panel
  behaviour. The three items that once awaited desktop evidence — markers,
  group/compound, colour wheels — were REMOVED in v1.0.1 (Y6/Y7/Y8):
  CapCut has none of them, so Vidora has none either. What still
  awaits desktop evidence is the Export dialog itself (never shown in
  the videos; the Download section follows the signed-in Web
  walkthrough) and the Animation Out/Combo grids (videos showed In
  only; Out/Combo reuse the In grid).

- v1.0.43 mobile app: Capacitor Android shell (Home/Templates/Create/
  Projects/Me, mobile editor tool rail) reusing desktop store/auth/
  templates/owner config; desktop parity counts unchanged
  (102 = 84 MATCH + 16 INTENTIONAL-DIFF + 2 NEEDS-SCREENSHOT).
  Record: docs/behavior/P25-MOBILE-APP.md.
