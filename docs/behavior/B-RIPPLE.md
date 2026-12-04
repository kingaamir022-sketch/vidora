# B-RIPPLE — Ripple delete (and Close Gap)
- **Phase:** 2 (v1.0.17; rewritten 2026-12-03 — the Phase 1 card claimed a toolbar Ripple button and checkbox that do NOT exist; the store flag and the lib function exist, the UI does not)
- **Reference behaviour:** Ripple delete removes the selected clip AND slides every later clip on the same track left to fill the space — no gap left behind. A plain Delete leaves the gap (on the main track the magnet closes it automatically — see B-MAGNET). Sources: capcutdownloadpc.com split/trim guide — "A ripple delete removes the clip and slides every clip after it to the left to fill the space — no gap left behind… In CapCut you can do this by right-clicking the clip and choosing the option that deletes and closes the gap, or by deleting the clip and then deleting the empty space that's left… If you ever end up with a gap… you can usually right-click the empty space itself and choose Delete, which pulls the following clips left to close it."; geekchamp — "Ripple delete is the fastest way to clean a messy timeline… Select all the split segments you want gone, right-click, and choose Ripple Delete. CapCut instantly removes the clips and pulls everything after them forward"; Rewivo Timeline docs — clip menu: "Delete / Ripple delete: Delete leaves a gap (the CapCut magnet closes it on the main track); Ripple delete closes it" + empty-lane right-click: "Paste here, or Close Gap when a gap is selected" + "Click the gap and press Delete (or Close Gap in the right-click menu), use Ripple Delete when you remove a clip"; scientificdev.net — "On the main track, CapCut's main track magnet closes gaps automatically (a ripple delete). On overlay tracks gaps stay until you remove them."; cupcut reverse-engineering notes (CapCut 9.4) — shortcuts: "Shift+Delete ripple delete".
- **Where it lives:** Pure op `rippleDeleteClip` (`src/lib/timeline.ts` — exists, same-track only, segments fixed in v1.0.16 BUG-CF-184); store flag `ripple` + `setRipple` (`src/store/projectStore.ts` — exists, no UI); toolbar Ripple toggle + clip context menu "Ripple delete (Shift+Delete)" + empty-lane context menu "Close Gap" + gap selection (new, `src/components/TimelineShell.tsx`); shortcut Shift+Delete (restore in `src/lib/shortcuts.ts` — it was removed in v1.0.1 on the wrong Web-only claim that CapCut has no ripple delete).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Button | Ripple delete | — | — | — | — | Toolbar button next to Delete; disabled with no selection |
| Toggle | Ripple | — | — | off | — | Toolbar toggle; when on, the Delete button/key ripples |
| Shortcut | Shift+Delete | — | — | — | — | Ripple-deletes the selection |
| Menu | Ripple delete (Shift+Delete) | — | — | — | — | Clip context menu |
| Menu | Close Gap | — | — | — | — | Empty-lane / gap context menu; pulls following clips left |
| Click | Gap between two clips | — | — | — | — | Selects the gap; Delete closes it |

## Interactions
Select a clip and click "Ripple delete", press Shift+Delete, or right-click → Ripple delete: the clip is gone and later clips on that track shift left by its duration. Or turn Ripple on and use Delete/Backspace — the Delete key ripples while the toggle is on. Click a gap between two clips to select it, then Delete or right-click → Close Gap: the following clips shift left to close it. Right-click empty lane space → Close Gap does the same for the gap under the cursor.

## States
The Ripple toggle state is shown in the toolbar (highlighted when on); the footer does not announce ripple mode. A selected gap is highlighted like a clip; the right panel shows Details for it.

## Result
The clip is gone and later clips on that track shift left by its duration; total project duration shrinks by the same amount; no gap remains.

## Edge cases
Ripple affects only the clip's own track (other tracks do not move — their clips may fall out of sync; that is CapCut's behaviour too: "Ripple delete closes it (every track in the Premiere style)" — CapCut's is same-track). Ripple-deleting the last clip changes nothing except the removal. Linked clips riding on the deleted clip go with it (see B-LINK). Effect segments of the deleted clip are deleted too (BUG-CF-184). Ripple delete is one undo step. With the main-track magnet ON, plain Delete already closes the gap on the first video track (see B-MAGNET) — ripple delete is still the way to close gaps on other tracks.

## Evidence
capcutdownloadpc.com `https://www.capcutdownloadpc.com/guide/how-to-split-and-trim-clips-in-capcut-desktop` · geekchamp `https://geekchamp.com/how-to-remove-a-split-in-capcut/` · Rewivo `https://www.rewivo.com/en/docs/video-editor/timeline` · scientificdev.net CapCut course · cupcut reverse-engineering notes, `https://github.com/aglcode/cupcut_reverse_engineering` · Vidora: `src/lib/timeline.ts` (`rippleDeleteClip`), `src/store/projectStore.ts` (`ripple`, `setRipple`)

## Status
DIFF (lib + store flag exist; NO toolbar toggle, NO context-menu entry, NO gap selection, NO Shift+Delete binding — build in v1.0.17)

## Still ASSUMED
- **Ripple on multi-selection:** whether CapCut ripples each selected clip in turn or treats the selection as one block is not observed. Vidora ripples each selected clip in time order (later clips shift by the total removed duration on that track) — ASSUMED.
- **"Close Gap" label:** Rewivo and capcutdownloadpc both describe the action; the exact menu label in CapCut desktop ("Close Gap" vs "Delete") is from Rewivo only — ASSUMED wording, kept because it is unambiguous.
