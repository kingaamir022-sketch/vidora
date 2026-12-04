# B-SPLIT — Split clip at playhead (Ctrl+B) + ripple trim to playhead (Q/W)
- **Phase:** 2 (v1.0.17; rewritten 2026-12-03 — the Phase 1 card listed shortcut S; the CODE already uses Ctrl+B, which the desktop sources confirm)
- **Reference behaviour:** Splitting cuts the selected clip into two clips at the playhead. The left part keeps the clip's start; the right part starts at the cut. Q trims away everything BEFORE the playhead (delete left, ripple); W trims away everything AFTER the playhead (delete right, ripple). Sources: Rewivo Timeline docs — Split "Ctrl/⌘ B: Cut at the playhead: the selected clips, else the main track's clip. Ctrl/⌘ Shift B splits every track." + "Trim Start / Trim End: Q / W — CapCut: cut away before / after the playhead."; Primal Video tutorial — "Split clip: Command/Control B… Ripple delete right: W (cuts and removes everything to the right, then closes the gap). Ripple delete left: Q (removes from playhead back to the previous cut)"; demobook — "Press Q to delete the section to the left of the playhead. Press W to delete the section to the right of the playhead. Use Q and W to automatically ripple delete and compress the video without leaving gaps"; scientificdev.net — "With the main track magnet on, Q and W ripple automatically, so you never create gaps on the A-roll."; FULL-WALKTHROUGH-2026-11-23.md — right-click menu: "Split (Ctrl B)"; capcutguide.com — "To cut a CapCut clip, select it on the timeline, place the playhead where you want the cut and choose Split."
- **Where it lives:** Toolbar Split button + shortcut Ctrl+B (`src/components/TimelineShell.tsx`, `src/lib/shortcuts.ts` — already Ctrl+B in code); pure op `splitClipAt` (`src/lib/timeline.ts`); Q/W ripple-trim actions (new, store + shortcuts).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Button | ✂ Split | — | — | — | — | Disabled with no selection; splits the selected clip at the playhead |
| Shortcut | Ctrl+B | — | — | — | — | Split at playhead (desktop; the old S binding was Web-only) |
| Shortcut | Ctrl+Shift+B | — | — | — | — | Split ALL tracks at the playhead |
| Shortcut | Q | — | — | — | — | Delete/trim everything left of the playhead on the selected clip's track (ripple) |
| Shortcut | W | — | — | — | — | Delete/trim everything right of the playhead on the selected clip's track (ripple) |
| Menu | Split (Ctrl B) | — | — | — | — | Clip context menu |

## Interactions
Select a clip, move the playhead inside it, press Ctrl+B or click Split (or right-click → Split): the clip becomes two clips at the playhead. Press Q with the playhead inside a clip: everything on that track before the playhead is removed and later clips close the gap. Press W: everything after the playhead is removed. Ctrl+Shift+B splits every track at the playhead at once.

## States
Split is disabled with no selection. The two resulting clips keep the original name (right half named "<name> (2)"), effects and transforms. Q/W act on the selected clip's track; with no selection they act on the main track's clip under the playhead.

## Result
Two clips appear where one was; total duration is unchanged; the split is undoable. Q/W shorten the track and close the gap (ripple).

## Edge cases
If the playhead is outside the selected clip (or within 0.01 s of its edge), split is a no-op. Splitting a compound clip treats it as one clip. A segment crossing the split point is split into two (see B-SEGLINK). Q at the very start / W at the very end removes nothing. Q/W on a linked set trim the linked clips too (see B-LINK). Splitting exactly at a clip edge is a no-op.

## Evidence
Rewivo `https://www.rewivo.com/en/docs/video-editor/timeline` · Primal Video `https://primalvideo.com/guides/capcut-for-pc-mac-tutorial/` · demobook `https://www.demobook.co/clips/37947` · scientificdev.net CapCut course · FULL-WALKTHROUGH-2026-11-23.md (right-click menu: Split Ctrl B) · capcutguide.com cut/trim/split guide · Vidora: `src/lib/timeline.ts` (`splitClipAt`), `src/components/TimelineShell.tsx`, `src/lib/shortcuts.ts` (split already Ctrl+B)

## Status
MATCH (split, Ctrl+B); DIFF (Q/W ripple trim + Ctrl+Shift+B split-all missing — build in v1.0.17)

## Still ASSUMED
- **Split with NO selection:** Rewivo says split cuts "the selected clips, else the main track's clip" — Vidora currently requires a selection (button disabled). The no-selection fallback (split the main-track clip under the playhead) is built in v1.0.17 per Rewivo; whether CapCut really does this when nothing is selected is single-source — ASSUMED.
- **Q/W scope:** whether Q/W act on the selected clip only, its whole track, or all tracks is described differently across sources ("the section to the left" vs "Trim Start/End"). Vidora: the selected clip's track, ripple-closing the gap — ASSUMED scope.
