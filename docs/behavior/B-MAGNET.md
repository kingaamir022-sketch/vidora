# B-MAGNET — Main-track magnet (gaps close automatically)
- **Phase:** 2 (v1.0.17; research 2026-12-03)
- **Reference behaviour:** The FIRST video track never keeps gaps. Removing, trimming or moving a clip on it closes the gap automatically — the clips after it shift left. Overlay tracks (and audio/text tracks) keep their gaps. Sources: Rewivo Timeline docs — "Main track magnet: The first video track never keeps gaps: removing or trimming a clip there closes the gap." + "With the magnet on, the main track never keeps gaps, so the clips after it close up."; scientificdev.net CapCut course — "On the main track, CapCut's main track magnet closes gaps automatically (a ripple delete). On overlay tracks gaps stay until you remove them." + "When the main track shifts left, B-roll, text and music on upper tracks may stay where they were."; vicvideopic tutorial — "The gap left by the deleted clip has been automatically filled. This is because this icon, Main Track Magnet, on the right part of the timeline is turned on, so all gaps are automatically filled"; eMotion guide — "With the main track magnet on, moving a clip shuffles the others along so no gaps open up. With it off, the clip you move becomes an overlay instead."; cupcut reverse-engineering notes (CapCut 9.4) — "Main-track magnet: the first video track stays packed with no gaps, so deleting, trimming or adding a clip there moves the rest along… On by default; toggle it in the toolbar."; YouTube tutorial transcript (Easy Tutorials, "Capcut PC Tutorial - How to Use Timeline") — "if you move this clip and it goes straight back where it was… this means that this on the right side turn on Main track magnet is enabled… if you delete it it will delete immediately and make this as it called a ripple delete".
- **Where it lives:** Store flag `mainTrackMagnet` (new, default ON — `src/store/projectStore.ts`); pure op `closeGapsOnMainTrack` (new, `src/lib/timeline.ts`); toolbar toggle + shortcut P (`src/components/TimelineShell.tsx`, `src/lib/shortcuts.ts`).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Toggle | Main track magnet | — | — | on | — | Toolbar button (right group, next to Attach), shortcut P |
| Shortcut | P | — | — | — | — | Toggles the magnet |

## Interactions
With the magnet ON: delete a clip on the first video track → later clips on that track shift left to close the gap (same as ripple delete, but automatic). Trim a clip's end shorter on the first video track → later clips shift left. Move a clip on the first video track → the clips after it shuffle along so no gap opens. Turn the magnet OFF (P or the toolbar button) → deleting/trimming/moving leaves a gap, like any other track; the gap can be closed by hand (drag the next clip left, or right-click the gap → Close Gap).

## States
Magnet on: the toolbar button is highlighted; the first video track is always packed from 0 with no gaps. Magnet off: gaps are allowed on the first video track too. The magnet never affects overlay/audio/text tracks — their gaps always stay until removed by hand.

## Result
The first video track stays gap-free while the magnet is on; the edit never shows black frames from an accidental gap on the main track.

## Edge cases
Only the FIRST video track is the "main track" (the topmost video track in track order — in practice Video 1). Linked clips riding on a moved/deleted main clip move/delete with it (see B-LINK). A trim that makes a clip LONGER pushes later clips right (they must not overlap). Moving a clip to another track does not trigger gap-close on the source track unless it is the main track. With the magnet off, a clip moved onto the main track can sit anywhere, including over a gap.

## Evidence
Rewivo `https://www.rewivo.com/en/docs/video-editor/timeline` · scientificdev.net CapCut course, `https://www.scientificdev.net/courses/capcut-from-basics-to-professional/cuts-trims-and-ripple-editing/` · vicvideopic tutorial · eMotion guide · cupcut reverse-engineering notes, `https://github.com/aglcode/cupcut_reverse_engineering` · YouTube transcript (Easy Tutorials) via youtubetotranscript.com · Shortcut P: droidcrunch, cheatography, gist, editlogic, tutorialtactic, fastshortcuts, litcommerce (7 sources agree)

## Status
DIFF (no main-track magnet in Vidora — plain Delete leaves a gap on every track; build in v1.0.17)

## Still ASSUMED
- **Reorder by dragging past a neighbour's middle** (cupcut notes: "dragging a clip's leading edge past the middle of its neighbour reorders them"): observed only in that one source; NOT built in v1.0.17 — a moved main-track clip keeps its track order; reordering stays ASSUMED.
- **Whether the magnet also packs clips when one is ADDED at a gap:** cupcut says adding a clip moves the rest along; the v1.0.17 build closes gaps on delete/trim/move only. Add-time packing stays ASSUMED.
- **"First video track" = topmost video track in the track list:** Vidora's main track is the first track of kind video; if the user reorders tracks, the topmost video track is the main one. The exact CapCut rule for which track counts as "main" after reordering is ASSUMED.
