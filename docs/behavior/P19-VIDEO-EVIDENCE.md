# P19 — Dec 13 video evidence round (v1.0.37)

Date: 2026-12-13. Rule applied (user): **build ONLY the CapCut
clone, invent NOTHING** — name/logo the only standing originals,
proprietary content (model names, promo artwork) gets an original
equivalent in the same slot.

Evidence: four new desktop recordings, frames extracted by the
coordinator and re-viewed here (sheets + individual frames/crops):
`docs/reference/capcut/videos-2026-12-13/VIDEOS-2026-12-13.md`
(frame *n* ≈ *(n−1)×2 s*).

- **v20 (97 s, 49 frames)** — CapCut editor, project "1213": empty
  Media panel → import one clip ("04_clip-04.mp4", 00:10) → preview
  → add to timeline → clip inspector. No dialog opened.
- **v21 (64 s, 32 frames) + v22 (66 s, 33 frames)** — CapCut Home
  only, cursor hovering, **no clicks** into Settings/login/Export/
  fonts/anything.
- **v23 (17 s, 9 frames)** — a browser chat window, **not CapCut**.
  No evidence taken from it.

## Evidenced differences fixed

1. **Details panel** (`PropertiesPanel.tsx`, v20 frames 001–013):
   rows now in CapCut's order/wording — Name: / Path: / Imported
   media: **Stay in original location** / **Arrange layers** ⓘ:
   Turned on / Proxy: ⓘ Turned off / divider / Aspect ratio:
   **Original** (no "(16:9)" suffix) / Resolution: **Adapted** /
   Modify. Removed superseded rows: "Import material / Keep in
   original place", "Free layer", imported-file count, pixel
   dimensions. Arrange layers / Proxy keep real toggle switches
   (v20 shows plain "Turned on/off" text; how CapCut changes the
   value was not shown — the switch is the existing functional
   control, value wording now exact). Path value stays honest
   "Browser storage (this computer)" — a browser has no project
   filesystem path to show. "Color space: Rec. 709 SDR" kept only
   when the project has clips and nothing is selected: v20 never
   shows that state (empty → Details without it; clip selected →
   inspector), and earlier frames evidenced the row there.
2. **Top bar** (`TopBar.tsx`, v20): pill now reads **"◆ Unlock
   for -"** before Share / Export (was "Pro"); **"✓ Auto saved:
   HH:MM:SS"** gains the teal check-circle. The pill's destination
   was never clicked in v20, so it still opens the existing honest
   Pro note — its real screen is NEEDS-SCREENSHOT.
3. **Inspector tab order** (v20 ~26 s+): Video / Audio / **Speed /
   Animation** / Adjust (was Animation before Speed). Sub-tabs
   Basic / Remove BG / Mask / Retouch and Transform / Scale 100% /
   Uniform scale on / Position / Rotate already matched.
4. **Media panel** (`MediaBrowser.tsx`, v20): empty state is the
   solid Import card ("Drag and drop videos, photos, and audio
   files here"), divider + "No media? Create with these tools",
   and **three equal cards** Generate / AI avatars / Record (icon +
   label, descriptions removed to tooltips). After import:
   **Import + Record buttons, sort + filter icons, "All"**, wide
   filmstrip thumbnail with plain duration, dark **"Added"** badge,
   teal **"+"** to add, filename below. Sort (added/name) and filter
   (all/favorites/free/pro) are real. Search + folder controls stay
   below the header — functionality the v20 frame does not show,
   recorded here rather than silently kept.
5. **Previewing state** (`projectStore.previewingMediaId`,
   `PreviewArea.tsx`, v20 frames 009–013): importing lands on the
   media list **previewing** the first imported item; header reads
   **"Previewing — video"** (kind) and the item itself shows in the
   preview; clicking a thumbnail previews it, the "+" adds it to
   the timeline and the header returns to "Player-Timeline 01".
   The old invented "Imported N files — click one…" note is gone.
6. **Home** (`Dashboard.tsx`, v21/v22): **six** AI tiles in order —
   AI video "Set ideas into motion" (new; original "Vexora Video"
   pill in CapCut's "HappyWan" badge slot), AI image (pill removed,
   v21 shows none), Extend video, AI edit, Enhance quality, AI
   remove — exact subtitles, 6-column grid. Creative suite order:
   **Video generation** (new first card; subtitle original wording
   in the slot where CapCut names its models) / Video Studio
   "Create sounds, voiceovers, dubbing, and more." / Design Studio
   "Bring your imagination to life in the easiest way." / AI ad
   maker (subtitle cut off in frames — existing line kept,
   **unconfirmed**). Sidebar order re-proven (Sign in / Join Pro /
   Home / Templates / Create with AI / Video Studio / Design
   Studio / More tools → Create with AI, Marketing tools / Invite
   friends / promo card).

## Recorded differences NOT changed (honest list)

- **Promo card**: CapCut's rotates its own ads ("CapCut plugin For
  ChatGPT", "Seed Audio / New models. More voices"). Vexora keeps
  one original card ("Try Video Studio / Generate videos") —
  copying the ads/model names or claiming a ChatGPT plugin would
  be false. Original-in-slot, INTENTIONAL-DIFF.
- **Sidebar Management / Library / Spaces** rows sit between
  Marketing tools and Invite friends in Vexora; v21/v22 show Invite
  friends directly after Marketing tools. Library/Spaces are user
  features with no other entry point, so they stay — recorded diff,
  needs user decision if exact sidebar is wanted over the features.
- **Media search/folder row** (above), **Details switches** and
  **Path value** (above), **Unlock pill destination** (above).
- Home below-the-fold (My projects / Showroom) is not in v21/v22
  (never scrolled) — unchanged, neither proven nor disproven here.

## Still NOT shown — NEEDS USER SCREENSHOT (unchanged, honest)

**Export dialog** (X-EXPORT), **Settings interior, all tabs**
(M-SETTINGS), **Sign-in/login screen**, **font list**, **CF-143
timeline-toolbar hover names** (no tooltip text in any v20 frame),
Menu dropdown, Share menu, Unlock/Join Pro screens, Details Modify
dialog, Audio/Text/Stickers/Effects/Transitions/Captions panel
contents, Templates/studio pages, Create-project flow. Nothing in
this round invents any of them; PARITY counts unchanged
(102 = 84 MATCH + 16 INTENTIONAL-DIFF + 2 NEEDS-SCREENSHOT), with
v20–v22 citations added to P0-SHELL / A-DASH / A-IMPORT /
X-PREVIEW / X-AUTOSAVE.

## Tests / verification

New `src/test/v137-video-evidence.test.ts` pins the evidenced
wording/order above + NEEDS-SCREENSHOT honesty + version pins.
Stale pins updated to the new evidence (v102 Details/preview
header, v112 CF-070, v114 CF-079/CF-081, all version pins
1.0.36 → 1.0.37). Full suite 1034 passed, 2 skipped (78 files); tsc clean; build passes (CHANGELOG [1.0.37]);
Playwright screenshots in `audit/capcut-fix/v137/`.

## Official web cross-check (add-on, same day)

Desktop CapCut cannot run here; the user's videos are the desktop
evidence. Official sources re-checked for the not-shown surfaces
(full citations in VIDEOS-2026-12-13.md, kept separate from video
evidence): Export gains the official-resource-listed **AV1** codec
option (honest no-encoder block, like HEVC) and **8K** resolution
option. Settings (Version > Check for updates re-confirmed; full
tab set/order still unpublished), login (PC: QR/Facebook/Google/
TikTok, no phone; desktop email sign-up ambiguous — current order
kept), fonts (search + Commercial Use + favorites already built)
and CF-143 (still unidentified) produced **no other buildable
proof** — all stay on the honest still-unseen / NEEDS-SCREENSHOT
list above. Nothing was invented from third-party guides.
