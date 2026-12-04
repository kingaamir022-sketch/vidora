# B-GROUP — Group, ungroup, compound clips
- **Phase:** 2 (v1.0.17; corrected 2026-12-03 — the Phase 1 card said CapCut has NO group/compound, based on the WEB check; DESKTOP has both)
- **Reference behaviour:** Group/compound ARE in CapCut Desktop. Sources: Rewivo Timeline docs — Arrange ▸ "Group / Ungroup, Make compound / Break apart, Open compound" in the clip right-click menu + "Linked Selection: Picking a clip picks… its group". editlogic CapCut Desktop Master Guide — "Ctrl + G Group selected clips, Ctrl + Shift + G Ungroup clips" + "Compound clip: Select clips → Right-click → Create Compound Clip". filmora CapCut timeline guide — "How to Group Clips: 1. Select clips → Hold Shift 2. Right-click → Group". The Web check (2026-11-22) found no group/compound in CapCut Web — that was Web-only, not desktop. Vidora already has group/compound (toolbar buttons + `groupClips`/`ungroupClips`/`makeCompound`); the gap is only the missing Ctrl+G / Ctrl+Shift+G bindings and the right-click menu entries.
- **Where it lives:** Timeline toolbar: Group, Ungroup, Compound.

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Button | Group | — | — | — | — | Needs 2+ selected clips |
| Button | Ungroup | — | — | — | — | Needs a grouped selection |
| Button | Compound | — | — | — | — | Needs 2+ selected clips |
| Shortcut | Ctrl+G | — | — | — | — | Group selected clips (v1.0.17: add binding) |
| Shortcut | Ctrl+Shift+G | — | — | — | — | Ungroup (v1.0.17: add binding) |
| Menu | Group / Ungroup / Make compound / Break apart | — | — | — | — | Clip context menu ▸ Arrange (v1.0.17: add entries) |

## Interactions
Ctrl+click two or more clips, then click Group or Compound (or Ctrl+G, or right-click → Group). Select a grouped clip and click Ungroup (or Ctrl+Shift+G). A compound clip opens in its own tab on double-click (CapCut behaviour — Vidora: compound opens inline; the tab is NOT built in v1.0.17, see Still ASSUMED).

## States
Group/Compound disable with fewer than 2 clips selected. Compound clips render fuchsia; grouped clips show '· grouped' in their tooltip and properties meta line.

## Result
Grouped clips share a groupId; a compound clip is one clip named 'Compound <n> clips' spanning the selection.

## Edge cases
Ungrouping requires selecting a clip that has a groupId. Compound clips cannot be expanded back in Phases 0–2 (no un-compound action).

## Evidence
`src/lib/timeline.ts` (groupClips, ungroupClips, makeCompound) · Rewivo `https://www.rewivo.com/en/docs/video-editor/timeline` (Arrange ▸ Group/Ungroup, Make compound/Break apart) · editlogic master guide (Ctrl+G / Ctrl+Shift+G) · filmora CapCut timeline guide · Audit: `audit/phase2/B-GROUP/`

## Status
MATCH (group/compound exist in desktop AND in Vidora); DIFF (Ctrl+G / Ctrl+Shift+G bindings + right-click Arrange entries missing — build in v1.0.17)

## Still ASSUMED
- **Compound opens in its own tab (Rewivo: "Double-click: A compound opens in its own tab"):** Vidora has no compound tabs; NOT built in v1.0.17 — ASSUMED, out of scope.
