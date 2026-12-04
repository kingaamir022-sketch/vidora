# B-SHORTCUTS — Keyboard shortcuts (editable map) — CapCut DESKTOP list
- **Phase:** 2 (v1.0.17; rewritten 2026-12-03 — the Phase 1 card listed the WEB shortcuts (S = split); the desktop list below is confirmed by 3+ independent desktop sources each, and the CODE already matches most of it)
- **Reference behaviour:** Shortcuts work anywhere in the editor except while typing in a field. Every shortcut can be rebound in the Shortcuts dialog; the map persists in localStorage. Sources: Rewivo Timeline docs (full key table) · cupcut reverse-engineering notes (read-only inspection of a CapCut 9.4 install — "Shortcuts: Space play/pause, Ctrl+B split, Delete remove, Shift+Delete ripple delete, Ctrl+C / Ctrl+X / Ctrl+V copy, cut and paste, Ctrl+D duplicate, Ctrl+A select all, Escape clear selection, M add or remove a marker, Shift+←/→ previous or next marker, N snapping on or off, I / O mark the export range, Ctrl+Z / Ctrl+Shift+Z undo/redo, ←/→ step one frame") · droidcrunch 2026 shortcut list · fastshortcuts CapCut page · litcommerce cheat sheet · editlogic CapCut Desktop Master Guide · cheatography CapCut sheet · gist shortcut-key-capcut.md · tutorialtactic 50 shortcuts · Primal Video tutorial · djmakeart shortcut guide · FULL-WALKTHROUGH-2026-11-23.md (toolbar tooltips + right-click menu + shortcuts dialog). CONFLICTS (different presets/versions disagree — the Windows default preset is used; see Still ASSUMED): split is Ctrl+B (7+ sources) vs B (tool-mode key in some presets) vs S (Web only); snapping is N (Windows default) vs S (Mac preset); linkage is ~ (Windows) vs Cmd+L (Mac); zoom-to-fit is Shift+Z (4 sources) vs Ctrl+Shift+F (editlogic only); fullscreen preview is Ctrl+Shift+P (editlogic) vs Ctrl+Shift+F (Vidora's current binding — CapCut's own panel is the authority, and the Windows lists agree on Shift+Z for fit, so Vidora's Ctrl+Shift+F fullscreen stays as-is and zoom-to-fit moves to Shift+Z).
- **Where it lives:** Global key handler (`src/App.tsx`); Shortcuts dialog (Top bar '⌨ Shortcuts'); map in `src/lib/shortcuts.ts` (defaults + `vidora.shortcuts.v1` in localStorage).

## Controls
| Shortcut | Action | Status in Vidora | Notes |
|---|---|---|---|
| Space | Play / pause | MATCH | |
| Ctrl+B | Split at playhead | MATCH (code) | Card previously said S — corrected |
| Ctrl+Shift+B | Split all tracks | DIFF — build | Rewivo |
| Q | Delete/trim left of playhead (ripple) | DIFF — build | Primal, demobook, scientificdev, Rewivo |
| W | Delete/trim right of playhead (ripple) | DIFF — build | Same sources |
| Delete / Backspace | Delete selected (leaves a gap; magnet closes it on the main track) | MATCH | |
| Shift+Delete | Ripple delete | DIFF — restore | Removed in v1.0.1 on a wrong Web-only claim; cupcut + geekchamp confirm it |
| Ctrl+Z / Ctrl+Shift+Z | Undo / Redo | MATCH | Ctrl+Y is an alternate redo (editlogic) |
| Ctrl+C / Ctrl+X / Ctrl+V | Copy / Cut / Paste | MATCH | |
| Ctrl+D | Duplicate selected | DIFF — restore | Removed in v1.0.1; Rewivo + editlogic + cupcut confirm it |
| Ctrl+A | Select all clips | MATCH | |
| Escape | Clear selection | DIFF — build | cupcut; currently Escape only closes menus/overlays |
| M | Add marker at playhead | DIFF — restore | Removed in v1.0.1; Rewivo + vicvideopic + cupcut confirm desktop markers |
| Shift+M / Ctrl+Shift+M | Next / previous marker | DIFF — build | Rewivo |
| ← / → | Step one frame (Shift: 5 frames) | PARTIAL | Code uses Ctrl+←/→ for frame step; desktop is bare ←/→ (Shift = 5). Rebind in v1.0.17 |
| ↑ / ↓ | Previous / next edit | DIFF — build | Rewivo |
| Home / End | Start / end of timeline | DIFF — build | Rewivo, djmakeart, fastshortcuts |
| J / K / L | Rewind / stop / forward (press again = faster) | ASSUMED — not built | Rewivo, editlogic; shuttle playback is a bigger feature |
| I / O | Mark In / Out (export range) | ASSUMED — not built | Rewivo, cupcut; In/Out export range is out of Phase 2 scope |
| ; / ' | Lift / Extract between In and Out | ASSUMED — not built | Rewivo; needs In/Out first |
| X | Mark the selected clip | ASSUMED — not built | Rewivo; meaning unclear, not built |
| Ctrl+= / Ctrl+- | Zoom timeline in / out | MATCH | |
| Ctrl+scroll | Zoom about the pointer | MATCH (code) | Rewivo, djmakeart, fastshortcuts |
| Shift+Z | Zoom to fit | DIFF — rebind | Code has Shift+F; 4 sources say Shift+Z |
| P | Toggle main-track magnet | DIFF — build | 7 sources agree (droidcrunch, cheatography, gist, editlogic, tutorialtactic, fastshortcuts, litcommerce) |
| N | Toggle auto snapping (Attach) | MATCH | |
| ~ | Toggle audio/video linkage | DIFF — build | editlogic, fastshortcuts, litcommerce |
| S | Preview axis | MATCH | |
| Ctrl+Shift+S | Separate audio | MATCH | |
| Ctrl+G / Ctrl+Shift+G | Group / Ungroup | PARTIAL | Code has group/compound; bindings not in the shortcuts map — add |
| Ctrl+T | Insert text layer | DIFF — build | editlogic |
| Ctrl+L | Lock / unlock track | DIFF — build | editlogic |
| Ctrl+Shift+F | Full screen preview | MATCH (kept) | Vidora's binding; editlogic says Ctrl+Shift+P — conflict, kept as-is |
| H / V | Hand tool / Move tool | MATCH | |
| Alt (hold while dragging) | Bypass snapping | DIFF — build | Rewivo |

## Interactions
Press a shortcut in the editor. Open '⌨ Shortcuts', click a binding, press the new keys, Reset to restore defaults. Shortcuts are ignored while focus is in an input, textarea, select or content-editable field.

## States
The dialog lists every action with its current binding; rebinding captures the next keypress. A rebound shortcut takes effect immediately and survives reload.

## Result
The action runs (or the binding changes) at once; the map is saved to localStorage (`vidora.shortcuts.v1`).

## Edge cases
Ctrl+A with no clips selects nothing. Q/W with no selection act on the main track's clip under the playhead. M with the playhead at 0 still adds a marker. Rebinding a key to one already used warns and swaps (existing behaviour — verify in v1.0.17).

## Evidence
Rewivo `https://www.rewivo.com/en/docs/video-editor/timeline` · cupcut `https://github.com/aglcode/cupcut_reverse_engineering` · droidcrunch `https://droidcrunch.com/keyboard-shortcuts-for-capcut/` · fastshortcuts `https://fastshortcuts.com/shortcuts/capcut/` · litcommerce cheat sheet · editlogic master guide · cheatography CapCut sheet · gist `https://gist.github.com/natthasath/cbcfad46ab260007b009d0b6889d5109` · Primal Video tutorial · djmakeart shortcut guide · FULL-WALKTHROUGH-2026-11-23.md · Vidora: `src/lib/shortcuts.ts`, `src/App.tsx`

## Status
PARTIAL (core list MATCH; M, Shift+Delete, Ctrl+D were wrongly removed in v1.0.1; Q/W/P/~/Escape/arrows/Home/End/Shift+Z/Shift+M/Ctrl+Shift+B/Ctrl+G/Ctrl+T/Ctrl+L missing — build in v1.0.17)

## Still ASSUMED
- **J/K/L, I/O, ;/', X:** listed in Rewivo/cupcut but not built in v1.0.17 (shuttle + In/Out range are bigger features) — ASSUMED, not claimed.
- **Preset conflicts:** CapCut ships several shortcut presets (Windows default vs Mac vs tool-mode keys). The Windows default preset is used; Mac bindings (Cmd+…, S = snapping, Cmd+L = linkage) are NOT built — ASSUMED out of scope.
- **Ctrl+Shift+F fullscreen vs Ctrl+Shift+P:** editlogic lists Ctrl+Shift+P for fullscreen preview; Vidora keeps Ctrl+Shift+F (its long-standing binding) — ASSUMED kept.
- **Plain + / - zoom:** djmakeart lists bare + / - for zoom; the desktop consensus is Ctrl+= / Ctrl+-. Bare keys are NOT bound — ASSUMED.
