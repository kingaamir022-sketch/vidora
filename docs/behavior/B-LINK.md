# B-LINK — Linkage (linked clips move, trim, select and delete together)
- **Phase:** 2 (v1.0.17; research 2026-12-03)
- **Reference behaviour:** In CapCut, clips placed over the main track are LINKED to the clip below them by default. Moving the main clip moves the linked clips with it; deleting the main clip deletes the linked clips; selecting the main clip selects the linked clips too; trimming the main clip takes the linked clips with it. Unlinking breaks the bond — the overlay then stays when its main clip moves or is deleted. Sources: YouTube tutorial transcript ("10 CapCut Hacks You MUST Try!") — "if I added a text layer… if I click this button so our text layer will be connect with this clip so now if you move this clip so you can see our text layer will follow that clip because it's linked… if I delete this main clip so text layer will be automatically deleted with that clip because that was linked… now I'm unlinking that text layer… now if I delete this main clip so text will remain on timeline"; Rewivo Timeline docs — "Linkage: Clips you add over the main track ride on the clip under them: move that clip and they move with it." + "Linked Selection: Picking a clip picks the sound and clips linked to it, and its group (Alt-click picks one alone)." + "A trim that cuts away part of a clip takes the clips linked there with it; undo brings them back." + "With the magnet on, the main track never keeps gaps… Clips linked to a clip move with it." + Arrange ▸ "Link to clip below / Unlink" + Audio ▸ Detach audio: "put the video's sound on its own linked audio clip" + "a red frame count when its detached sound slipped out of sync"; cupcut reverse-engineering notes (CapCut 9.4) — "Link clips so they are selected, moved and deleted together (Alt-click picks one on its own). A clip linked to one on the main track follows it when the magnet closes that track up."; FULL-WALKTHROUGH-2026-11-23.md — track header has a link icon ("link/unlink the clip's audio and video"); lilachbullock extract-audio guide — "Once the audio is on its own track, it can drift if you move one part without the other" (drift is what happens when the link is broken or the clips slip — the default is linked).
- **Where it lives:** Link state on clips (`linkedClipId` already exists for detached audio; a general `linkedToClipId` / link flag for overlays and segments — `src/schema/project.ts`); pure ops `src/lib/timeline.ts` (`linkedClipsFor`, move/trim/delete following links); store actions (`src/store/projectStore.ts`); linkage toggle `~` + Arrange ▸ Link/Unlink in the clip context menu + track-header link icon (`src/components/TimelineShell.tsx`); segment linking (see B-SEGLINK.md).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Toggle | Linkage (~) | — | — | on | — | Global switch: linked clips travel together or not |
| Menu | Arrange ▸ Link to clip below / Unlink | — | — | — | — | Clip context menu; links/unlinks one overlay to the clip below it |
| Button | Link icon (track header) | — | — | — | — | Link/unlink the clip's audio and video (observed in the Web walkthrough) |
| Click | Alt+click a clip | — | — | — | — | Selects only that clip, not its linked sound/clips |

## Interactions
Move a main-track clip → every clip linked to it (detached audio, text, stickers, overlays, effect segments — see B-SEGLINK) moves by the same delta. Trim a main clip → linked clips trim with it (their span follows the cut). Delete a main clip → its linked clips are deleted too. Select a main clip → its linked clips join the selection. Press `~` → linkage off: clips move/select/delete independently until toggled back on. Alt-click a linked clip → selects only that one. Right-click an overlay → Arrange ▸ Unlink → it stops following the clip below; Link to clip below re-links it.

## States
Linkage on (default): linked sets behave as one unit for move/trim/delete/select. Linkage off: every clip is independent. A clip with no link behaves the same either way. A detached audio clip whose video was deleted keeps its link id but has no partner (orphan — it stays, independent).

## Result
Text, stickers, effects and detached audio stay in sync with the picture they belong to; one drag moves the whole stack; one delete removes the whole stack.

## Edge cases
A linked clip on a LOCKED track does not move (the lock wins — BUG-CF-183). A linked clip on a HIDDEN track still moves with its main clip (hidden ≠ locked). Unlinking a segment keeps its absolute span (the v1.0.16 behaviour). Deleting a linked clip directly (select it alone via Alt-click, then Delete) removes only it. Undo restores the whole linked move/delete as one step. A trim that shortens the main clip past a linked clip's start clips the linked clip to the remaining span (it cannot start before its main clip).

## Evidence
YouTube transcript "10 CapCut Hacks You MUST Try!" via youtubetotranscript.com · Rewivo `https://www.rewivo.com/en/docs/video-editor/timeline` · cupcut reverse-engineering notes, `https://github.com/aglcode/cupcut_reverse_engineering` · FULL-WALKTHROUGH-2026-11-23.md (track-header link icon) · lilachbullock extract-audio guide · Vidora: `linkedClipId` exists in `detachAudio` but move/trim/delete do NOT follow it yet (Phase 1 verify DIFF)

## Status
DIFF (link state exists for detached audio only; nothing follows it — build in v1.0.17)

## Still ASSUMED
- **The red sync-slip warning:** Rewivo says a selected clip with sound shows "a red frame count when its detached sound slipped out of sync". Vidora does NOT build the slip warning in v1.0.17 (no source shows its exact trigger or look) — it stays ASSUMED, not built.
- **Which clips count as "linked" by default:** the video evidence shows text linked to a main clip; Rewivo says "clips you add over the main track ride on the clip under them". Vidora links: detached audio (via `linkedClipId`), effect segments (via `targetClipId`), and any clip placed over a main-track clip while linkage is on. Whether CapCut auto-links EVERY overlay or only ones placed with the link button is ASSUMED — Vidora auto-links on placement, unlink is one click away.
- **Trim following:** Rewivo says a trim "takes the clips linked there with it" — the exact rule for a linked clip that extends past the trimmed edge (clip vs shift) is ASSUMED; Vidora clips the linked clip to the main clip's remaining span.
