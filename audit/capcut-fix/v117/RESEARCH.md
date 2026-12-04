# Phase 2 research + file-change plan (v1.0.17) — RESEARCH ONLY, no code edited

Date: 2026-12-03. Status: research COMPLETE, implementation WAITING for the
v1.0.16 push to land (parent go-ahead). Per the brief, no file listed in
`~/workspace/vidora-push-paths-v116-delta` was edited; only behavior cards
(none of which are in the delta) and this file were written.

## 1. Sources (≥3 independent per feature; latest CapCut Desktop)

- Rewivo Timeline docs — `https://www.rewivo.com/en/docs/video-editor/timeline`
  (detailed CapCut-style timeline reference: toolbar, toggles, gestures,
  clip/empty-lane/track right-click menus, full key table). Used for:
  magnet, snapping, linkage, box-select, ripple, Q/W, shortcuts, tracks.
- cupcut reverse-engineering notes — `https://github.com/aglcode/cupcut_reverse_engineering`
  (read-only inspection of a local CapCut 9.4 install + draft files).
  Confirms: main-track magnet (on by default), box selection, snapping (N),
  linkage, markers (M), ripple delete (Shift+Delete), shortcuts list.
- YouTube tutorial transcripts via youtubetotranscript.com:
  "Capcut PC Tutorial - How to Use Timeline" (Easy Tutorials — main-track
  magnet, ripple delete, Select left/right W) and "10 CapCut Hacks You MUST
  Try!" (link/unlink: linked text follows its clip on move, deletes with
  it, stays when unlinked).
- capcutdownloadpc.com split/trim guide — ripple delete + Close Gap on
  empty-space right-click.
- geekchamp.com — ripple delete via right-click; shift-click/box selection.
- scientificdev.net CapCut course — main-track magnet closes gaps (ripple
  delete); overlay-track gaps stay; Q/W ripple with magnet on; snapping N.
- Primal Video 2026 tutorial — Split Ctrl+B, Q delete-left, W delete-right,
  zoom Ctrl + / -.
- videowizardtools.com multi-select guide — Ctrl-click, Shift-click range,
  drag (box) selection.
- editlogic.io CapCut Desktop Master Guide (PDF) — full shortcut tables
  (Ctrl+G group, Ctrl+D duplicate, P magnet, N snapping, ~ linkage,
  Shift+Z fit, 100 undo steps).
- droidcrunch / fastshortcuts / litcommerce / cheatography / gist
  shortcut lists — P magnet, N snapping, ~ linkage, S preview axis agree
  across 7 sources.
- capcut.com official visual-effects guide — effect strip has a target
  object; set its interval.
- capcutguide.com effects guide — trim/position the effect segment.
- FULL-WALKTHROUGH-2026-11-23.md (local) — observed Web right-click menu
  (Split Ctrl B, Copy, Cut, Paste, Duplicate Ctrl D, Delete, Replace,
  Download clip, Transcript-based editing, Separate audio Ctrl Shift S,
  Split scene, Freeze, Crop, Flip, Overlay, Add overlay), toolbar tooltips
  (Attach N, Preview axis S), track-header link icon.
- eMotion / vicvideopic / lilachbullock / trendsmask / djmakeart guides —
  magnet, autosnapping, markers (name + colour), detached-audio drift.

## 2. Scope verdicts (brief items 1–12)

| # | Item | Verdict | Build in v1.0.17 |
|---|---|---|---|
| 1 | Trim (independent edges, grow-back) | MATCH (v1.0.14, CF-169) | Re-verify with segments present; add trim readout |
| 2 | Split (playhead, trimmable halves, 1-frame guard) | MATCH (split) | Add Q/W ripple-trim + Ctrl+Shift+B split-all; no-selection fallback (split main-track clip under playhead) |
| 3 | Move + magnet snap + SNAP LINE | MATCH (snap math) / DIFF (no line) | Snap line overlay (1 px teal, full lane height, while snap active). Line look = ASSUMED (no source observed it) |
| 4 | Main-track magnet (gaps close) | DIFF (no magnet at all) | `mainTrackMagnet` flag (default ON), toolbar toggle + P; gap-close on delete/trim/move on FIRST video track only |
| 5 | Ripple delete | DIFF (lib+flag exist, NO UI) | Toolbar Ripple toggle + button, context-menu Ripple delete, Close Gap (gap select + empty-lane menu), Shift+Delete restore |
| 6 | Selection (click/Ctrl/Shift/box) | PARTIAL (Ctrl fixed v1.0.16) | Shift range-select (anchor), box-select marquee (Shift adds), gap selection, Escape clears, Alt-click alone |
| 7 | Linked clips (detached audio follows) | DIFF (`linkedClipId` exists, nothing follows) | Linked move/trim/delete/select; `~` global toggle; Arrange ▸ Link/Unlink; track-header link icon. Sync-slip warning NOT built (ASSUMED) |
| 8 | Layer order / hide / lock / solo / mute | PARTIAL | Solo header button, track volume control, inline rename, track-height drag, full track right-click menu. Duck/roles/mic NOT built (ASSUMED) |
| 9 | Undo/redo every op, one drag = one step | MATCH (core) | Add Ctrl+Y redo; verify linked/marquee ops are single steps |
| 10 | Zoom (slider, Ctrl+scroll, Ctrl +/-, labels, HH:MM:SS:FF) | MATCH (core) | Rebind zoom-to-fit to Shift+Z (code has Shift+F); bare ←/→ frame step (code has Ctrl+←/→) |
| 11 | Right-click menu + shortcuts (full desktop list) | PARTIAL | Restore M (marker), Shift+Delete (ripple), Ctrl+D (duplicate); add Q/W, P, ~, Escape, ↑/↓, Home/End, Shift+M, Ctrl+Shift+B, Ctrl+G, Ctrl+Shift+G, Ctrl+T, Ctrl+L; J/K/L, I/O, ;/', X stay ASSUMED (not built) |
| 12 | Segment interaction (§C.6) | DIFF (v1.0.16 absolute-span rule) | Linked follow (move/trim/split/delete) while linkage on; absolute span becomes the UNLINKED case. Split-crossing-segment splits it (ASSUMED) |

## 3. Behavior cards written / updated (all in docs/behavior/)

NEW: B-SNAP.md, B-MAGNET.md, B-SELECT.md, B-LINK.md, B-SEGLINK.md.
REWRITTEN: B-RIPPLE.md, B-SPLIT.md, B-SHORTCUTS.md.
UPDATED: B-TRIM.md (readout, linked trim, magnet), B-TRACKS.md (solo button,
volume, rename, height, track menu), B-GROUP.md (desktop HAS group/compound —
status was wrong, Web-only evidence), B-MARKER.md (desktop HAS markers —
status was wrong, Web-only evidence), X-UNDO.md (Ctrl+Y, 100 steps),
J-DETACH.md (linkage).
DEFERRED (file is in the v1.0.16 delta — update AFTER the push lands):
E-FX-SEGMENT.md — its "segments do NOT follow the target clip" rule becomes
the UNLINKED case; the linked case is B-SEGLINK.md.

## 4. Corrections to earlier claims (important — these were wrong)

- **shortcuts.ts header (v1.0.1) claimed CapCut desktop has NO markers UI
  and NO ripple delete, and no Duplicate shortcut.** All three are WRONG
  for desktop (that was Web-only evidence). Desktop sources (Rewivo,
  cupcut 9.4 inspection, Primal, geekchamp, editlogic) confirm: markers
  (M), ripple delete (Shift+Delete + right-click), Duplicate (Ctrl+D).
  v1.0.17 restores all three bindings.
- **B-GROUP.md claimed CapCut has no group/compound.** Desktop has both
  (Ctrl+G, right-click → Group / Create Compound Clip). Status corrected
  to MATCH.
- **B-MARKER.md claimed CapCut has no markers.** Desktop has them (M,
  click to jump, double-click name/colour/delete, Shift+M nav, Markers
  window). Status corrected to MATCH (desktop).
- **B-SHORTCUTS.md listed S = split.** The CODE already uses Ctrl+B
  (correct per 7+ desktop sources); the card was stale. Corrected.
- **B-RIPPLE.md claimed a toolbar Ripple button + checkbox exist.** They
  do NOT exist (store flag + lib function only). Card rewritten as DIFF.

## 5. File-change plan (TO DO after the go-ahead — nothing edited yet)

### Pure logic — `src/lib/timeline.ts` (IN v116 delta — wait for push)
- `closeGapsOnMainTrack(project, trackId)` — pack a track from 0.
- `linkedClipsFor(project, clipId)` / `linkedSegmentsFor(project, clipId)` —
  detached audio (`linkedClipId`), overlays (`linkedToClipId`, new field),
  segments (`targetClipId`).
- `moveClip` — move linked clips/segments by the same delta (skip locked
  tracks); when the main track moves with the magnet on, close gaps.
- `trimClip` — trim linked clips with it (clip to remaining span on
  end-trim, shift on start-trim); segments follow per B-SEGLINK.
- `splitClipAt` — split crossing segments into two (B-SEGLINK).
- `deleteClip` — with magnet on + main track, close gaps; delete linked
  clips/segments (segments already go — CF-184).
- `trimToPlayhead(project, clipId, edge)` — Q/W ripple trim.
- `closeGap(project, trackId, at)` — gap selection + Close Gap.
- `snapTarget(t, project, ...)` — return the snapped-to target time for
  the snap-line overlay (alongside `snapTime`).

### Schema — `src/schema/project.ts` (IN v116 delta — wait for push)
- `Clip.linkedToClipId?: string` (overlay → main clip), `Clip.linked?: boolean`
  (default true when placed over a main clip).
- `Project.mainTrackMagnet?: boolean` (default true), `Project.linkage?: boolean`
  (default true).
- `Marker` type already exists in schema (verify fields: id/time/label/colour).

### Store — `src/store/projectStore.ts` (IN v116 delta — wait for push)
- `mainTrackMagnet`, `setMainTrackMagnet`; `linkage`, `setLinkage`;
  `setRipple` already exists — wire the toolbar toggle to it.
- `selectRange(anchorId, clipId)`, `selectBox(rect, additive)`,
  `selectGap(trackId, start)`, `clearSelection` (Escape).
- `trimToPlayhead(edge)`, `closeGap()`, `toggleMarkerAtPlayhead`,
  `deleteMarker(id)`, `renameMarker`, `nextMarker`/`prevMarker`.
- `linkClipToBelow(clipId)` / `unlinkClip(clipId)`.
- Move/trim/delete/split/duplicate/copy/paste actions follow links
  (one undo entry per action — snapshot once).

### Shortcuts — `src/lib/shortcuts.ts` (NOT in v116 delta, but held per brief)
- Restore: `addMarker` (M), `rippleDelete` (Shift+Delete), `duplicate` (Ctrl+D).
- Add: `trimStartToPlayhead` (Q), `trimEndToPlayhead` (W),
  `toggleMainTrackMagnet` (P), `toggleLinkage` (~),
  `clearSelection` (Escape), `prevEdit`/`nextEdit` (↑/↓),
  `goToStart`/`goToEnd` (Home/End), `nextMarker` (Shift+M),
  `prevMarker` (Ctrl+Shift+M), `splitAll` (Ctrl+Shift+B),
  `group` (Ctrl+G), `ungroup` (Ctrl+Shift+G), `insertText` (Ctrl+T),
  `toggleTrackLock` (Ctrl+L), `redoAlt` (Ctrl+Y).
- Rebind: `zoomToFit` Shift+F → Shift+Z; `frameStepPrev/Next`
  Ctrl+←/→ → bare ←/→ (Shift = 5 frames).
- Update the header comment (remove the wrong "no markers / no ripple
  delete / no Duplicate" claims).

### UI — `src/components/TimelineShell.tsx` (IN v116 delta — wait for push)
- Toolbar: Main-track-magnet toggle (P), Ripple toggle + Ripple delete
  button, both next to Attach/Delete.
- Snap-line overlay div (rendered while a drag snap is active).
- Marquee box div + empty-lane pointer handlers (box select; Shift adds).
- Gap selection rendering + gap/empty-lane context menu (Paste, Close Gap,
  Add track ▸, Add Marker).
- Clip context menu: add Ripple delete (Shift+Delete), Arrange ▸
  (Link to clip below / Unlink, Group / Ungroup, Make compound /
  Break apart, Open compound).
- Track header: Solo (S) button, volume control, inline rename
  (double-click), height drag handle; track right-click menu additions
  (Rename, Enable/Disable, Order ▸, Add track ▸).
- Marker rendering on the ruler (click jump, double-click rename/colour/
  delete), '+ Marker' toolbar button, trim readout during trim drags.
- Alt-drag bypass snapping; Alt-click pick-one-alone; `~` linkage toggle.

### App — `src/App.tsx` (NOT in v116 delta, but held per brief)
- Global key handler: Escape clears the selection (after closing
  menus/overlays); bare ←/→ frame step; Home/End; ↑/↓ edit nav;
  Shift+M / Ctrl+Shift+M marker nav; J/K/L NOT built (ASSUMED).

### Tests — new `src/test/v117-timeline.test.ts` (new file — safe to create now,
but written with the implementation)
- Magnet: delete/trim/move on main track closes gaps; overlay track keeps gaps.
- Ripple: same-track shift; segments go (CF-184 regression); Close Gap.
- Selection: Shift range (anchor), box-select touch rule, Escape clears,
  Alt-click alone, gap selection.
- Linkage: move/trim/delete/select follow; `~` off = independent; unlink.
- Segments: linked move/trim/split/delete follow; unlinked absolute span.
- Shortcuts: restored + new bindings present in DEFAULT_SHORTCUTS.
- Q/W: trim-to-playhead ripples; split-all splits every track.

### Docs (AFTER the push lands — all three are IN the v116 delta)
- `docs/BUGS.md` — new entries CF-185… (drafted in §6 below).
- `docs/PARITY.md` — B-* rows move MATCH/DIFF per §2; score recount.
- `docs/CAPCUT-FIX-2026-11-25.md` — v1.0.17 section.
- `docs/behavior/E-FX-SEGMENT.md` — linked case becomes the default rule.
- `CHANGELOG.md` (`## [1.0.17]`), `package.json` + `package-lock.json`
  (version 1.0.17), `src/lib/updater.ts` (APP_VERSION),
  `src/components/HelpCenter.tsx` (What's new),
  `audit/run-audit-phase9.mjs` (version expectation).

### Packaging (same recipe as v1.0.16)
- Delta manifest `~/workspace/vidora-push-paths-v117-delta` (NUL-delimited,
  trailing NUL, no workflow file, no binaries).
- Zip `~/workspace/vidora-v1.0.17.zip` (exclude node_modules, dist, .git,
  tools/.venv, tools/models, build, release,
  docs/reference/capcut/videos-2026-11-25/*,
  docs/reference/capcut/videos-2026-12-03/*) → Drive
  `All softwares / Vidora` (1-QX0jwhLVBr5WQPRst7m5hAjefpnCwq7), size-verified.
- Workflow file `~/workspace/vidora-workflow-v1017.yml` (v1.0.16 content,
  version strings → 1.0.17). Do NOT push, do NOT touch the workflow.

## 6. New CF numbers (DRAFT — file in docs/BUGS.md only AFTER the push lands)

- CF-185 | Snap line missing (B-SNAP) — snap math MATCH, no visual line.
- CF-186 | No main-track magnet (B-MAGNET) — plain Delete leaves gaps.
- CF-187 | Ripple delete has no UI (B-RIPPLE) — lib + flag exist, no toggle/menu/binding.
- CF-188 | Shift+click range-select missing (B-SELECT).
- CF-189 | Box-select marquee missing (B-SELECT).
- CF-190 | Linked clips do not follow (B-LINK) — detached audio + overlays.
- CF-191 | Segments do not follow their clip (B-SEGLINK) — v1.0.16 absolute-span rule.
- CF-192 | Shortcuts wrongly removed in v1.0.1 (B-SHORTCUTS) — M, Shift+Delete, Ctrl+D.
- CF-193 | Q/W ripple-trim missing (B-SPLIT).
- CF-194 | No gap selection / Close Gap (B-RIPPLE).
- CF-195 | Solo/volume/rename/height missing in track headers (B-TRACKS).
- CF-196 | No trim readout while trimming (B-TRIM).
- CF-197 | Zoom-to-fit on Shift+F, frame-step on Ctrl+arrows (B-SHORTCUTS) — desktop is Shift+Z / bare arrows.

## 7. §J report skeleton (fill in after implementation + verification)

| ID | What built | How tested | Result | Still not working |
|---|---|---|---|---|
| B-SNAP | Snap line overlay | Playwright drag + screenshot at 5 sizes | (fill) | Line look ASSUMED |
| B-MAGNET | Main-track magnet + P | Delete/trim/move on Video 1 vs overlay track | (fill) | Reorder-past-middle ASSUMED |
| B-RIPPLE | Ripple UI + Close Gap + Shift+Delete | Toolbar/menu/keyboard, gap close | (fill) | Multi-select ripple scope ASSUMED |
| B-SELECT | Shift range + marquee + gap select + Escape + Alt-click | Real clicks/drags at 5 sizes | (fill) | Cross-track range ASSUMED |
| B-LINK | Linked move/trim/delete/select + ~ + Arrange menu | Detached audio + text overlay | (fill) | Sync-slip warning NOT built |
| B-SEGLINK | Segment follows clip while linked | Move/trim/split/delete with segment | (fill) | Split-crossing rule ASSUMED |
| B-SHORTCUTS | Restored + new bindings | Keyboard tests + dialog | (fill) | J/K/L, I/O, ;/', X NOT built |
| B-TRIM | Trim readout | Trim drag + readout screenshot | (fill) | — |
| B-TRACKS | Solo/volume/rename/height/menu | Header interactions | (fill) | Duck/roles/mic NOT built |
| B-GROUP | Ctrl+G / menu entries | Keyboard + menu | (fill) | Compound tabs NOT built |
| B-MARKER | M restore + nav + delete | Keyboard + ruler clicks | (fill) | Markers window, clip markers NOT built |
| X-UNDO | Ctrl+Y redo | Keyboard | (fill) | — |

## 8. Risks / open questions for the parent

1. **Snap line look is ASSUMED** (no CapCut source observed it). Built as a
   1 px teal line; if the owner's desktop shows something else, one edit.
2. **Rewivo is a third-party CapCut-style reference**, not CapCut's own
   docs — every Rewivo-only claim above is cross-checked against at least
   one other source (noted per card); single-source items are marked
   ASSUMED in the cards.
3. **Shortcut preset conflicts** (Windows default vs Mac vs tool-mode
   keys): Windows default is used; Mac bindings are out of scope.
4. **The v1.0.16 push must land first** — the implementation files
   (timeline.ts, projectStore.ts, TimelineShell.tsx, schema, package.json,
   BUGS.md, PARITY.md, CAPCUT-FIX) are all in the v1.0.16 delta.
