# Vidora layout measurements — real app, 1920x1080 (v1.0.16, §A)

Measured live in headless-shell Chromium on the running dev server
(`measure-layout.mjs`), project with a 10 s video clip + one Grayscale
effect segment. No invented numbers.

## Timeline section
- Timeline section: 1920 x 288 px at (0, 792)
- Toolbar: 1920 x 50 px (height 50 px)
- Toolbar buttons in order: "Add track", "Select", "Undo", "Redo", "Split at playhead", "Delete selected clip or segment", "Reverse clip", "Crop selected clip", "Flip horizontal", "Freeze frame", "Transcript-based editing", "Split scene", "Create from reference", "Export project", "Voiceover", "Attach", "Preview axis", "Zoom out", "Zoom in", "Fullscreen preview", "Collapse timeline panel"
- Ruler: 1776 x 24 px (height 24 px)
- Track header rows: 2 rows, each 143 x 56 px (header width 143 px, row height 56 px)
- Track names top-to-bottom: "Effects 1", "Video 1"
- Track header buttons (first row): "Track options for Effects 1", "Lock track", "Hide track", "Mute track", "Set track cover"
- Clip rect: 240 x 39 px at (144, 931) (10 s at 24 px/s = 240 px wide)
- Clip label: "v116-square.webm  00:00:10:00" at 11px
- Effect segment rect: 48 x 39 px at (144, 875) (2 s at 24 px/s = 48 px wide)
- Playhead line: 2 px wide, red #ef4444, runs the full timeline height (the live capture caught the 23 px ruler-row copy; the line itself is h-full in TimelineShell.tsx:643/774)
- Playhead handle (top grip): 10 x 10 px at (139, 843)
- Zoom slider: value 24 (min 8, max 120) px/s

## Scrollbars
- Timeline scroll container: client 1776x237, scroll 1776x237, overflow-x auto, overflow-y auto, scrollbar-width style "auto", measured scrollbar width 0 px (0 = overlay/hidden in headless shell)

## Fonts / timecode
- Timecode: "00:00:00:00  00:00:10:00" at 12px
- Left rail tabs (11): "Media", "Audio", "Text", "Stickers", "Effects", "Transitions", "Captions", "Filters", "Adjustment", "Templates", "AI avatar"
- Transport buttons present: "Play"

## Notes
- The playhead handle is the 10x10 px rounded-bottom red square at the
  top of the 2 px playhead line. The ruler is the 24 px row at the top
  of the timeline scroll area; clicking it seeks (see verify.mjs seekTo).
