# E-TRANS — Transitions (Phase 4: 95 types)
- **Phase:** 2 → 5 (Phase 4 of the master build grows the catalog from 8 to 95 transition types)
- **Reference behaviour:** The reference Transitions tab has a search box, a Favorites entry, and categories Trending, Classic, NEW, Hits, B.Duck, Overlay, Light (desktop screenshot 25), plus Web rows Movement, 3D, Blur, Basic (FULL-WALKTHROUGH-2026-11-23.md). The Web panel shows a tip: "Drag and drop a transition between two clips on the timeline". Transition names shown in the reference are CapCut content — all 95 Vidora transition names are ORIGINAL. Vidora's panel sub-nav is the reference's named rows (Favorites, Trending, Classic, NEW, Hits, B.Duck, Overlay, Light); each transition's `category` field (Fade, Slide, Wipe, Shape, Pixel, Camera) is search/display text only, not a panel group. Applying is drag-and-drop between two consecutive clips (GAP-05 MATCH, v1.0.16) — the earlier Phase 2 click-to-apply model in this card was superseded.
- **Where it lives:** Transitions left panel (`src/components/TransitionsPanel.tsx`); types + drawing in `src/lib/transitions.ts` (`TRANSITION_TYPES`, `drawTransition`); type enum in `src/schema/project.ts` (`transitionTypeSchema`, 95 values — a superset of the Phase 2 enum, so old projects still validate).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Text input | Search transitions | — | — | empty | — | Substring on name/category |
| List | Sub-nav rows | — | — | Trending | — | Favorites, Trending, Classic, NEW, Hits, B.Duck, Overlay, Light (the panel filters by nav `rows`; there is no separate category chip row) |
| Buttons | Transition type (95) | — | — | none | — | One per button; active type highlighted |
| Slider | Transition duration | 0.05 | 5 | 0.5 | 0.05 | seconds |
| Select | Direction | — | — | right | — | right / left / up / down (for directional types) |

## Interactions
Open the Transitions tab, drag a tile BETWEEN TWO CONSECUTIVE clips on the timeline — the transition is applied at the cut (duration/direction set in the panel). Clicking a tile does NOT apply. With a single clip (or a non-adjacent drop) a toast appears: "Transitions can only be added between 2 consecutive clips". The transition plays at the start of the incoming clip, blending in from the previous clip on the same track; the preview shows a 'TRANSITION: <TYPE>' badge while it plays.

## States
With no clip selected the panel asks to select one. The active type button is highlighted. 'None' clears the transition.

## Result
Playing across the cut blends the two clips for the transition duration; the badge shows during the blend. The transition is stored on the clip, undoable and autosaved.

## Edge cases
If there is no previous clip on the track, the transition has nothing to blend from and the clip plays normally. Duration is clamped 0.1–3s. Every type draws deterministically (seeded by progress) so the same frame always looks the same.

## Evidence
`src/lib/transitions.ts` (TRANSITION_TYPES, 32 entries), `src/components/TransitionsPanel.tsx` · Audit: `audit/phase5/E-TRANS/` · Desktop screenshot 25-editor-transitions.png · FULL-WALKTHROUGH-2026-11-23.md (Transitions rows + drag-and-drop tip)

## Status
MATCH
