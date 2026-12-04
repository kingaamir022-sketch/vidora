# B-SEGLINK — What happens to an effect segment when its clip moves / trims / splits
- **Phase:** 2 (v1.0.17; research 2026-12-03 — closes GAP-06 (e), the last open part of the segment model)
- **Reference behaviour:** CapCut's linkage rule governs this: clips over the main track ride on the clip under them. A linked overlay moves with its main clip, is trimmed with it, and is deleted with it; unlinking breaks the bond. Sources: YouTube transcript ("10 CapCut Hacks You MUST Try!") — a linked text layer follows its main clip on move and is deleted with it; unlinking leaves it behind. Rewivo Timeline docs — "Linkage: Clips you add over the main track ride on the clip under them: move that clip and they move with it." + "A trim that cuts away part of a clip takes the clips linked there with it; undo brings them back." + "With the magnet on, the main track never keeps gaps… Clips linked to a clip move with it." + Arrange ▸ "Link to clip below / Unlink". capcut.com official visual-effects guide — "If it appears as a separate effect strip, select it, set its start and end to the intended interval, and check its target object. Do not infer the affected image solely from the track's position." (the segment HAS a target object — it is not a free-floating strip). capcutguide.com effects guide — "Trim and position the effect segment so it covers the intended moment" (the segment's span is set by hand, so moving the clip must not silently re-time it — the segment follows only while linked). Vidora v1.0.16's rule was the opposite: the segment keeps its absolute span on move/trim/split (documented in E-FX-SEGMENT.md as ASSUMED, never observed) — that rule now becomes the UNLINKED case only.
- **Where it lives:** Segment link = its `targetClipId` (`src/schema/project.ts`, `EffectSegment`); pure ops `src/lib/timeline.ts` (`moveClip` / `trimClip` / `splitClipAt` / `deleteClip` follow linked segments); store drag wiring (`src/components/TimelineShell.tsx`); linkage toggle `~` (see B-LINK.md).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| (none — follows B-LINK) | Linkage (~) | — | — | on | — | Global linkage switch; off = segments keep absolute spans |
| Menu | Arrange ▸ Link to clip below / Unlink | — | — | — | — | On a segment: unlinks it from its target clip (it becomes free-floating) |

## Interactions
Linkage ON (default): move the target clip +2 s → its segments move +2 s (same delta, same track). Trim the target clip (either edge) → segments are CLAMPED to the clip's new span: they keep their absolute times (the pictures under them do not move on a trim), so a segment sticking out past a new edge is cut back to it and one fully outside the span is removed. A segment that started at the clip's start is shortened from the front and so effectively starts later by the trim delta — but that is the clamp, not a shift: a segment in the middle of the clip does NOT move. (An earlier draft of this card said "trim the start shifts the segment by the same delta" — that reading is wrong; shifting the whole segment would move it onto different pictures.) Split the target clip at the playhead → a segment crossing the cut is SPLIT into two (one on each half, each keeping its effect); a segment fully inside one half stays with that half. Delete the target clip → its segments are deleted with it (already true in v1.0.16, BUG-CF-184). Linkage OFF (or segment unlinked): the segment keeps its absolute span on move/trim/split — the v1.0.16 behaviour.

## States
Linked segment: follows its target clip; its label shows the effect name (no extra badge — the link is the default). Unlinked segment: stays put; it renders nothing outside its target clip's span (a segment whose span lies outside the clip renders nothing — already true in v1.0.16).

## Result
An effect stays over the pictures it was placed on when the clip underneath is re-timed; the preview and the export agree, because both read the segment's span.

## Edge cases
A segment split by a clip split keeps the same effect and intensity on both halves. Moving a clip to ANOTHER track does not move its segments' track (segments live on the effect track above the original track; if the clip changes track, the segment stays on its track but follows in time — its target is the clip, not the track). A segment whose target clip is ripple-deleted goes with it (BUG-CF-184). Undo restores move/trim/split with the segment changes as one step. A segment that would be clipped to zero length by a trim is removed (minimum 0.1 s, `SEGMENT_MIN_DURATION`).

## Evidence
YouTube transcript "10 CapCut Hacks You MUST Try!" via youtubetotranscript.com · Rewivo `https://www.rewivo.com/en/docs/video-editor/timeline` · capcut.com visual-effects guide, `https://www.capcut.com/resource/how-to-add-visual-effects-you-can-keep-adjusting` · capcutguide.com effects guide, `https://capcutguide.com/capcut-effects/` · Vidora: E-FX-SEGMENT.md ("Segments do NOT follow the target clip" — ASSUMED, v1.0.16); `src/lib/timeline.ts` (`moveSegment`, `trimSegment`, `splitClipAt`, `deleteClip`)

## Status
MATCH (v1.0.17: linked follow is the default; the v1.0.16 absolute-span rule is the unlinked case)

## Still ASSUMED
- **Split-a-segment-crossing-the-cut:** no source observed what CapCut does to an effect strip when its clip is split under it. Vidora splits the segment into two (the only rule that keeps the effect continuous) — ASSUMED.
- **Trim clipping vs shifting:** Rewivo says a trim "takes the clips linked there with it" without saying whether a linked clip past the cut is shortened or shifted. Vidora CLAMPS (linked clips and segments keep their absolute times and are cut back to the clip's new span); a segment that started at the clip's start effectively starts later by the trim delta as a consequence of the clamp, but a segment in the middle does not move. Shifting the whole segment by the delta would move it onto different pictures, so that reading is NOT used. The clamp rule itself is ASSUMED (no source states it directly).
- **Default segment length 2 s:** still ASSUMED (E-FX-SEGMENT.md) — no source observed it.
