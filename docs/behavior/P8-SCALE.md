# P8-SCALE — Non-uniform scale (Scale X / Scale Y) actually renders

- **Phase:** 8 (v1.0.23)
- **Gap:** GAP-08 — the clip stores `scaleX` / `scaleY` and the Properties
  panel HAS Scale X / Scale Y sliders, but the renderer ignored them:
  every render path scaled uniformly by `ev.scale × ev.animScale`.
  A clip with Scale X 200% / Scale Y 50% looked exactly like 100% in
  the preview AND in export. The panel even admitted it in a note under
  the X/Y rows ("the preview renders the X scale (full per-axis render
  is not in this build)") — that note was wrong in detail (the preview
  rendered `scale`, which tracks scaleX when uniform is OFF) and is
  removed by this phase.

## CapCut behaviour (evidence)

- Basic panel, Transform section: `Scale` slider (`100%`) + `Uniform
  scale` toggle, ON (teal). `Position X` / `Y`, `Rotate`, flip/rotate
  icon row below. Seen in:
  - `docs/reference/capcut/VIDEOS-2026-11-25.md` f010–f018 (Video —
    Basic), and v09/v10 editor clip inspector.
  - `docs/reference/capcut/VIDEOS-2026-12-03.md` f003 (crop
    `c_video_basic`): `Scale` `100%`, `Uniform scale` toggle ON.
- The toggle was NEVER observed OFF in any screenshot or video, so
  CapCut's OFF-state layout (separate X/Y fields) is ASSUMED — but the
  toggle's whole purpose is to unlock independent width/height scaling,
  and Vidora's panel already mirrors that layout (OFF reveals Scale X
  and Scale Y sliders). The fix keeps Vidora's UI and makes the
  renderer honour it.
- CapCut's own Scale slider is a single uniform value while the toggle
  is ON; Vidora matches that exactly (uniform ON moves
  scale/scaleX/scaleY together).

## Vidora semantics (this phase)

- `evaluateClipAt` (src/lib/compositor.ts) now returns `scaleX` and
  `scaleY` alongside `scale`:
  - `scaleX = keyframedScale × (clip.scaleX / clip.scale)`
  - `scaleY = keyframedScale × (clip.scaleY / clip.scale)`
  - `keyframedScale` is the existing `scale` value (keyframes animate
    the `scale` property only — `scaleX`/`scaleY` are NOT keyframe
    properties, see `KEYFRAME_PROPERTIES` in src/schema/project.ts).
  - When uniform is ON, scaleX == scaleY == scale, so both ratios are
    1 and the evaluated values are byte-identical to v1.0.22 — zero
    behaviour change for every existing project.
  - When uniform is OFF, a `scale` keyframe still animates the overall
    size while the X/Y ratio stays — the stretch never collapses
    mid-animation.
  - `clip.scale` is guarded to ≥ 0.05 (schema minimum) so the ratio can
    never divide by zero; missing fields fall back to the clip's own
    `scale`, so pre-Phase-8 projects render exactly as before.
- Effective render scale per axis: X = `ev.scaleX × ev.animScale`
  (× `loop.scale` for text/sticker overlays), Y = `ev.scaleY ×
  ev.animScale` (× `loop.scale`). `flipH`/`flipV` sign-flip their own
  axis only, as before. Loop animations stay uniform pulses (they
  multiply both axes equally) — CapCut's loop kinds are uniform too
  (ASSUMED, no CapCut evidence either way).

## Render paths fixed (all share the evaluated values)

| Path | File | Change |
|---|---|---|
| Video / image clip | src/lib/compositor.ts `renderClipFrame` | `ctx.scale` uses ev.scaleX / ev.scaleY |
| Text overlay | src/lib/renderFrame.ts `renderTextFrame` | `ctx.scale(sx, sy)` |
| Sticker / GIF sticker | src/lib/renderFrame.ts `renderStickerFrame` | `drawImage` with separate width/height |
| Background clip | src/lib/renderFrame.ts `renderBackgroundFrame` | dw uses scaleX, dh uses scaleY |
| Freehand drawing | src/lib/renderFrame.ts `renderDrawingFrame` | `ctx.scale(ev.scaleX, ev.scaleY)` |
| Preview hit-test + selection box | src/lib/previewHitTest.ts `clipFrameRect` | per-axis rect w/h for sticker, text, media |
| Export | src/lib/exportEngine.ts via `renderTimelineFrame` | same shared code — fixed automatically |

## UI changes

- PropertiesPanel: the stale note under the Scale X/Y rows is removed
  (per-axis scale now renders). The `setScale` comment is corrected.
  No control is added or removed — the sliders already existed.
- B-TRANSFORM card updated: Scale X / Scale Y rows + Uniform toggle
  documented; preview + export now redraw with the new geometry.

## Verify

- Unit: `src/test/v123-scale.test.ts` — evaluateClipAt ratios
  (uniform identical, non-uniform exact, keyframed scale multiplies
  the ratio, divide-by-zero guard, missing fields default to 1) and
  `clipFrameRect` per-axis geometry (media/sticker rects stretch,
  uniform unchanged).
- Playwright: `audit/capcut-fix/v123/verify.mjs` at 5 sizes — real
  clicks: turn Uniform scale OFF, set Scale X 200% / Scale Y 50%,
  preview content bounding box is ~2× wider than tall vs the uniform
  control; click on the stretched clip selects it, click outside the
  stretched rect does not; uniform mode renders exactly as v1.0.22;
  a real exported MP4 frame matches the preview stretch
  (export-vs-preview parity).

## Status

MATCH (v1.0.23). CapCut OFF-state layout stays ASSUMED (never observed
OFF in any video); the toggle + single slider are MATCH on video
evidence above.
