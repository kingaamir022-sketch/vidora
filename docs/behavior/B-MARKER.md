# B-MARKER — Markers
- **Phase:** 2 (v1.0.17; corrected 2026-12-03 — the Phase 1 card said CapCut has NO markers, based on the WEB check; DESKTOP has them)
- **Reference behaviour:** CapCut Desktop HAS markers. Sources: Rewivo Timeline docs — "Add Marker (M) drops a marker at the playhead. Click a marker to jump to it; double-click to give it a name, comment, colour and length, or delete it. Shift M / Ctrl/⌘ Shift M go to the next / previous one, and the Markers window lists them all."; vicvideopic tutorial — "We can also add a Marker for reference at the play head position, name it, and modify the color"; cupcut reverse-engineering notes (CapCut 9.4) — "Markers on the timeline and on clips (M). A clip's markers stay on the same moment of its footage when it is moved, trimmed or retimed." + shortcuts "M add or remove a marker, Shift+←/→ previous or next marker"; Primal Video tutorial — "Split with Command/Control B… M: Add Marker". The Web check (2026-11-22) found no markers in CapCut Web — Web-only, not desktop. Vidora keeps the `markers` array in the project schema for old files, but NOTHING writes them any more (the M binding and rippleDelete were removed in v1.0.1 on the wrong Web-only claim). v1.0.17 restores M + marker add/jump/delete/navigate.
- **Where it lives:** Timeline toolbar ('+ Marker'), shortcut M; markers draw as cyan lines on the ruler.

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Button | + Marker | — | — | — | — | Adds a marker at the playhead |
| Shortcut | M | — | — | — | — | Same as the button (v1.0.17: restore binding) |
| Shortcut | Shift+M / Ctrl+Shift+M | — | — | — | — | Next / previous marker (v1.0.17: add) |
| Click | Marker on ruler | — | — | — | — | Jumps the playhead to it |
| Double-click | Marker on ruler | — | — | — | — | Rename / recolour / delete it (v1.0.17: delete at minimum; name+colour dialog is a stretch) |

## Interactions
Move the playhead, press M or click '+ Marker'. Click a marker to jump to it. Double-click a marker to rename, recolour or delete it. Shift+M / Ctrl+Shift+M step to the next / previous marker.

## States
Each marker is a cyan vertical line on the ruler with a tooltip '<label> @ <time>s'. Markers are snap targets for the Attach magnet. A marker stores a name, colour and time; deleting it removes the line. The Markers window (a list of all markers) is NOT built in v1.0.17 — see Still ASSUMED.

## Result
A marker appears at the playhead time, labelled 'Marker <n>' in order. Markers are snap targets for the Attach magnet. Markers on a clip stay on the same moment of its footage when the clip is moved, trimmed or retimed (clip markers — v1.0.17 builds timeline markers only; clip markers stay ASSUMED).

## Edge cases
Markers at the same time are allowed (they stack on the ruler). Deleting a marker removes only that marker. The Markers window (a list of all markers) is NOT built in v1.0.17 — see Still ASSUMED.

## Evidence
`src/components/TimelineShell.tsx`, `src/store/projectStore.ts` (addMarker) · Rewivo `https://www.rewivo.com/en/docs/video-editor/timeline` (M, click jump, double-click name/colour/delete, Shift+M nav, Markers window) · vicvideopic tutorial (marker name + colour) · cupcut reverse-engineering notes (clip markers stay on the footage moment) · Primal Video tutorial (M) · Audit: `audit/phase2/B-MARKER/`

## Status
MATCH (desktop HAS markers); DIFF (M binding removed in v1.0.1, nothing writes markers — restore in v1.0.17)

## Still ASSUMED
- **Markers window (list of all markers):** Rewivo says it exists; NOT built in v1.0.17 — ASSUMED, out of scope.
- **Clip markers (markers attached to a clip that ride its footage):** cupcut notes say they exist in CapCut 9.4; v1.0.17 builds timeline markers only — ASSUMED.
- **Marker colours/length/comment fields:** Rewivo says double-click gives name, comment, colour and length; v1.0.17 builds rename + colour + delete (comment/length are a stretch) — the exact dialog layout is ASSUMED.
