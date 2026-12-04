# B-SNAP — Magnetic snap + snap line while dragging/trimming
- **Phase:** 2 (v1.0.17; research 2026-12-03)
- **Reference behaviour:** With auto-snapping on, a clip dragged or trimmed near the playhead, a marker, or another clip's edge jumps onto it. Sources: Rewivo Timeline docs — "Auto snapping (S): Edges and the playhead pull clips within a few pixels. Hold Alt while dragging to bypass it."; cupcut reverse-engineering notes (read-only inspection of a CapCut 9.4 install) — "Snapping (N to switch off): a clip dragged or trimmed near the playhead, a marker or another clip's edge jumps onto it."; djmakeart — "CapCut's snapping feature helps keep everything aligned on the timeline. When enabled, clips automatically 'snap' into place next to each other."; eMotion guide — "Autosnapping can always be left on, as it helps position a clip next to another". Vidora already snaps (0.25 s window, `snapTime` in `src/lib/timeline.ts`, CF-181 fix) but shows NO visual snap line — the drag just lands. The snap line itself (a thin vertical indicator at the snap target while a snap is active) was NOT observed in any CapCut source — see Still ASSUMED.
- **Where it lives:** Timeline lanes (`src/components/TimelineShell.tsx` — drag state + snap-line overlay); snap math `src/lib/timeline.ts` (`snapTime`, `snapToFrame`); toggle in the store (`magnetic`, `setMagnetic`).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Toggle | Attach (magnet) | — | — | on | — | Toolbar button, shortcut N; off = free drag, on = snap |
| Drag | Clip body / edge / segment | — | — | — | — | While snapping, the dragged edge jumps to the target |
| Key | Alt (hold while dragging) | — | — | — | — | Bypasses snapping for that drag (Rewivo) |

## Interactions
Drag a clip body or edge (or a segment) with Attach on: when an edge comes within the snap window of 0, the playhead, a marker, or another clip's start/end, it jumps exactly onto that time and a thin vertical snap line appears at the target across the lane height while the snap is active. Release the drag with the snap active and the clip lands exactly on the target. Hold Alt while dragging to bypass snapping for that drag. Turn Attach off (N or the toolbar button) and drags quantize only to the nearest frame.

## States
Snap active: the snap line is visible at the snap target and the footer/drag readout shows the snapped time. No snap in range: no line, drag follows the pointer (frame-quantized). Attach off: no snapping, no line.

## Result
Drags land exactly on clip edges, the playhead and markers; the snap line makes the landing point visible before release.

## Edge cases
The dragged object's OWN edges are never snap candidates (BUG-CF-181: the magnet used to chase its own moving edge and every drag ended ~6 px short). Snapping applies to move and trim drags and to segment drags. A snap target exactly at 0 is valid. With Attach off, Alt does nothing.

## Evidence
Rewivo `https://www.rewivo.com/en/docs/video-editor/timeline` (Auto snapping (S); Alt bypass) · cupcut reverse-engineering notes, `https://github.com/aglcode/cupcut_reverse_engineering` (Snapping, N to switch off; read-only inspection of CapCut 9.4) · djmakeart timeline-navigation tips · eMotion CapCut desktop guide · Vidora: `src/lib/timeline.ts` (`snapTime`), `src/components/TimelineShell.tsx` (drag wiring), audit `audit/capcut-fix/v116/verify.mjs` (CF-181 regression)

## Status
MATCH (snap math); DIFF (no snap line rendered — build in v1.0.17)

## Still ASSUMED
- **The snap line's exact look in CapCut** (colour, width, whether it spans all tracks or one lane): NO source observed it — the line is standard editor behaviour and the brief requires it, but its exact CapCut rendering is ASSUMED. Vidora draws a 1 px teal vertical line across the timeline lanes at the snap target while a snap is active.
- **Snap window in pixels vs seconds:** Vidora uses 0.25 s (from the Phase 1 behaviour); Rewivo says "within a few pixels". The seconds-based window is kept.
