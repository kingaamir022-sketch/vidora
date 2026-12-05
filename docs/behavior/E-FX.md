# E-FX — Video effects (Phase 4: 138 GLSL effects)
- **Phase:** 2 → 5 (Phase 4 of the master build grows the catalog from 14 + 62 to 14 + 138 effects; the panel shape is unchanged)
- **Reference behaviour:** The reference Effects tab has two groups — "Video effects" and "Body effects" (desktop screenshot 24; full walkthrough 2026-11-23). Video effects: a search box, quick chips (blur, Countdown, zoom lens, shake, retro, heart, glitter, dynamic, image noise, mosaic), and sections with "View all" — Favorites, Trending, Black Friday, Classic, Hits, B.Duck, Intro & Outro, Wild Pics, Party, Motion, 3D. Body effects (applied to detected bodies) are a Phase 7 candidate, not a Phase 5 gap. Effect names shown in the reference are CapCut content — all 138 Vidora effect names are ORIGINAL. [ASSUMED] Vidora keeps the Phase 2 application model (click to add to the selected clip, intensity + parameter sliders, × to remove) — the reference's per-effect intensity control was never observed; the panel groups effects by the reference's named rows, with the row assignment stored in the data (Phase 3, v1.0.18: `rows.video` / `rows.body` in `src/data/glsl-effects.json`, `rows.video` in `src/data/effects.json`).
- **Apply model (v1.0.16, GAP-02 — see `E-FX-SEGMENT.md`):** dragging a tile onto the timeline, or clicking the tile's "+" button, now creates a SEGMENT on an "Effects N" track above the target clip at the playhead (2 s by default, clamped to the clip's end — ASSUMED, no source observed the default length). The segment is a separate selectable timeline object (click = teal outline, drag = move, either edge = resize, Backspace = delete); the effect applies ONLY within the segment's span, in preview and export. The old whole-clip model is kept for backward compatibility: effects already stored in a clip's `effects` array (old projects) still render for the clip's full duration, and the "Applied effects" card in this panel still edits them. A plain tile click does NOT apply anything (§C.2) — it only selects/highlights the tile; drag or "+" apply.
- **Where it lives:** Effects left panel (`src/components/EffectsPanel.tsx`); catalogs in `src/data/effects.json` (14 classic effects) + `src/data/glsl-effects.json` (138 GLSL effects) + `src/data/filter-tools.json` (7 tools), loaded through `src/lib/catalog.ts` into `src/lib/effects.ts` / `src/lib/glslEffects.ts` (Phase 3, v1.0.18; Phase 4, v1.0.19 adds 76 GLSL entries); WebGL2 renderer in `src/lib/glsl.ts`; compositor step in `src/lib/compositor.ts` (GLSL effects run after the pixel-effects step, on the working canvas).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Text input | Search effects | — | — | empty | — | Substring on name/category |
| List | Categories | — | — | All | — | All, Colour, Light, Distort, Stylize, Retro, Motion |
| Buttons | Effect cards (152: 14 classic + 138 GLSL) | — | — | — | — | Auto thumbnail per effect; drag or "+" applies as a segment |
| Slider | <Effect> intensity | 0 | 1 | 1 | 0.05 | Per applied effect |
| Slider | <Effect> parameter | per effect | per effect | per effect | per effect step | e.g. Strength, Amount, Radius |
| Button | Remove <effect> (×) | — | — | — | — | Per applied effect |

## Interactions
Select a clip, open the Effects tab, search or pick a category, drag an effect tile onto the timeline clip or click its "+" — a segment appears on the "Effects N" track above the clip at the playhead (v1.0.16, see `E-FX-SEGMENT.md`). Click the segment to select it and edit its intensity/parameters in the right-rail Basic panel, or edit the clip's whole-clip effects in the "Applied effects" card above the grid. Drag intensity/parameter sliders; × removes a whole-clip effect, Backspace removes a selected segment.

## States
No clip selected: the panel asks to select one. 'Applied effects' shows 'None yet.' when empty. Intensity 0 leaves the effect with no visible change. WebGL2 missing: GLSL cards show a "WebGL unavailable" note and are disabled; the 14 CSS/pixel effects still work.

## Result
The preview updates live with the effect stack applied (CSS → pixel → GLSL order); whole-clip effects are stored on the clip, segment effects are stored as timeline segments (see `E-FX-SEGMENT.md`), both undoable and autosaved. Every GLSL effect has an auto-generated thumbnail (a test gradient rendered through its shader, cached).

## Edge cases
Adding the same effect twice creates two entries (both apply). A GLSL shader that fails to compile is caught at render time, logged once, and that effect is skipped for the frame (the rest of the stack still renders).

## Evidence
`src/lib/glslEffects.ts` (GLSL_EFFECT_CATALOG, 62 entries), `src/lib/glsl.ts` (renderer), `src/components/EffectsPanel.tsx` · Audit: `audit/phase5/E-FX/` · Desktop screenshot 24-editor-effects-body.png · FULL-WALKTHROUGH-2026-11-23.md (Effects rows)

## Status
MATCH
