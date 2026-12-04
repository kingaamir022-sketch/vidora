# B-SELECT — Selection model (click, Ctrl, Shift range, box select)
- **Phase:** 2 (v1.0.17; research 2026-12-03)
- **Reference behaviour:** Click selects one clip (teal outline); clicking empty lane space deselects; Ctrl/Cmd-click toggles individual clips in/out of the selection (non-adjacent clips); Shift-click selects a RANGE (click the first clip, hold Shift, click the last — every clip between them joins); dragging on empty lane space draws a BOX (marquee) — every clip it touches is selected, Shift adds to the existing selection; Ctrl+A selects all clips; Escape clears the selection; Alt-click picks one clip alone out of a linked set. Sources: Rewivo Timeline docs — "Click: Select it (and nothing else). Shift-click, Ctrl/⌘-click: Add it to, or take it out of, the selection. Alt-click: Select only this clip, not the sound or clips linked to it." + "Click (empty lane): Clear the selection. Between two clips it selects that gap (Delete closes it)." + "Drag (Selection tool): Draw a box: every clip it touches is selected. Hold Shift to add to the selection."; videowizardtools — "Windows: Hold Ctrl and click each clip… Each selected clip becomes part of the group. Use Shift-Click: click the first clip, hold Shift, click the last clip. CapCut may select every clip between those points… Use Drag Selection: click and drag around a group of clips."; geekchamp — "Desktop CapCut allows shift-click or box selection across the timeline"; adnhcompassme — "click and drag your mouse over all the clips you want to select… click on the first clip, then hold down the 'Shift' key and click on the last clip. CapCut will select every clip in between."; cupcut reverse-engineering notes (CapCut 9.4) — "box selection on the timeline" confirmed in the interface + "Link clips so they are selected, moved and deleted together (Alt-click picks one on its own)" + "Escape clear selection".
- **Where it lives:** Clip pointer handlers + lane background handlers (`src/components/TimelineShell.tsx`); selection state in the store (`selectedClipIds`, `selectClip`, `selectAllClips` — `src/store/projectStore.ts`); range anchor tracking (new, store); marquee state (new, TimelineShell).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Click | Clip | — | — | — | — | Selects only that clip (and its linked clips — see B-LINK) |
| Click | Empty lane | — | — | — | — | Clears the selection; between two clips it selects the GAP |
| Ctrl/Cmd+click | Clip | — | — | — | — | Toggles that clip in/out of the selection |
| Shift+click | Clip | — | — | — | — | Selects every clip between the anchor clip and the clicked clip (same track, time order) |
| Drag | Empty lane | — | — | — | — | Draws a marquee box; every clip it touches is selected |
| Shift+drag | Empty lane | — | — | — | — | Marquee ADDS to the existing selection |
| Shortcut | Ctrl+A | — | — | — | — | Selects all clips on all tracks |
| Shortcut | Escape | — | — | — | — | Clears the selection |
| Alt+click | Clip | — | — | — | — | Selects only that clip, not its linked sound/clips |

## Interactions
Click a clip → it (and its linked clips) is selected, teal outline. Ctrl/Cmd-click another clip → it joins (or leaves, if already selected). Shift-click a second clip → every clip between the first (anchor) and the second on that track joins. Drag a box on empty lane space → a translucent marquee appears; on release, every clip it touches is selected. Click empty space → selection clears. Press Escape → selection clears. Click a gap between two clips → the GAP is selected (Delete / Close Gap removes it — see B-RIPPLE).

## States
No selection: toolbar Split/Delete/etc. are disabled; the right panel shows Details. Multi-selection: all selected clips show teal outlines; toolbar actions act on all of them. Marquee dragging: the box is drawn live; clips touched by it highlight as the box grows.

## Result
One clip, several clips, a range, or a boxed group can be selected and then moved, copied, deleted or grouped together in one action.

## Edge cases
Shift-click with no anchor behaves like a plain click (sets the anchor). A marquee that touches no clip selects nothing (and clears the old selection, unless Shift is held). Box-select touches a clip if ANY part of the clip rect intersects the box. Segments count as selectable items in the marquee (they are timeline objects too). A locked track's clips can be selected (for inspection) but not moved or trimmed (BUG-CF-183). Clicking a clip on a hidden track is impossible (the track is hidden).

## Evidence
Rewivo `https://www.rewivo.com/en/docs/video-editor/timeline` · videowizardtools `https://videowizardtools.com/how-to-select-multiple-clips-in-capcut/` · geekchamp `https://geekchamp.com/how-to-remove-a-split-in-capcut/` · adnhcompassme select-all guide · cupcut reverse-engineering notes, `https://github.com/aglcode/cupcut_reverse_engineering` · Vidora: Ctrl+click fixed in v1.0.16 (BUG-CF-182); Shift range-select and marquee do NOT exist yet

## Status
DIFF (Ctrl+click MATCH after v1.0.16; Shift range-select and box-select missing — build in v1.0.17)

## Still ASSUMED
- **Shift range-select scope:** the sources say "every clip between those points" — whether the range spans tracks (all tracks between anchor and clicked clip) or only the anchor's track is not pinned down. Vidora selects the range on the anchor's track only (time order); cross-track ranges stay ASSUMED.
- **Gap selection:** Rewivo says clicking between two clips selects the gap; Vidora implements gap selection + Delete/Close Gap for it. Whether CapCut highlights the gap the same way is ASSUMED (single source).
