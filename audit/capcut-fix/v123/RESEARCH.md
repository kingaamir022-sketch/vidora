# Phase 8 — RESEARCH (v1.0.23)

Scope: GAP-08 only — non-uniform scale (Scale X / Scale Y) does nothing.
Phase 8 is cleanup/docs; there is no new content system in this phase.
The full behaviour card is `docs/behavior/P8-SCALE.md`.

## What was wrong

- The clip stores `scaleX` / `scaleY` / `uniformScale` (schema +
  store defaults), and the Properties panel shows Scale X / Scale Y
  sliders when Uniform scale is OFF — but `renderClipFrame` scaled
  uniformly by `ev.scale × ev.animScale` and never read them. A clip
  set to Scale X 200% / Scale Y 50% looked identical to 100% in the
  preview and in export. The panel even carried a note admitting it.
- `clipFrameRect` (preview hit-test + selection box) used the same
  uniform math, so it agreed with the (wrong) render — clicks and
  outlines were consistent with each other but not with the sliders.

## CapCut evidence

- Basic panel, Transform: `Scale` slider `100%` + `Uniform scale`
  toggle ON — `docs/reference/capcut/VIDEOS-2026-11-25.md` f010–f018
  and v09/v10; `docs/reference/capcut/VIDEOS-2026-12-03.md` f003
  (crop `c_video_basic`).
- The toggle was never observed OFF in any screenshot or video, so
  CapCut's OFF-state layout is ASSUMED; the toggle + single slider
  are MATCH.

## Fix (semantics)

- `evaluateClipAt` returns `scaleX` / `scaleY`:
  `scaleX = keyframedScale × (clip.scaleX / clip.scale)`,
  `scaleY = keyframedScale × (clip.scaleY / clip.scale)`.
  Keyframes animate `scale` only (`KEYFRAME_PROPERTIES` has no
  scaleX/scaleY), so a `scale` keyframe still animates overall size
  while the X/Y ratio stays. Uniform ON → ratios are 1 → evaluated
  values are identical to v1.0.22 (zero behaviour change for existing
  projects). Missing fields fall back to the clip's own `scale`.
- Effective render scale per axis: X = `ev.scaleX × ev.animScale`
  (× `loop.scale` for text/sticker overlays), Y likewise.
  `flipH`/`flipV` flip their own axis only. Loop animations stay
  uniform pulses on both axes.
- Fixed paths: `renderClipFrame` (video/image), `renderTextFrame`,
  `renderStickerFrame` (covers GIF stickers), `renderBackgroundFrame`,
  `renderDrawingFrame`, `clipFrameRect` (sticker/text/media branches).
  Export shares `renderTimelineFrame`, so it is fixed automatically.
- UI: the stale panel note is removed; no control added or removed.
  Schema comment corrected. B-TRANSFORM card updated.

## Verify

- `src/test/v123-scale.test.ts` (10 tests): evaluateClipAt ratios +
  clipFrameRect geometry.
- `audit/capcut-fix/v123/verify.mjs` (Playwright, 5 sizes): real
  clicks — Uniform OFF, Scale X 200% / Scale Y 50% — preview bright
  box stretches (w ~2×, h ~0.5×, ratio ~4); hit-test clicks inside
  the stretched rect select and inside the uniform-only rect do not;
  Uniform ON restores the square; 1920-only real MP4 export matches
  the preview stretch (frame-level parity).
- Regressions: v117 681/681, v119 923/923, v120 1427/1427, v121
  130/130, v122 85/85, v118 1467/1534 (67 known), v116 276/336
  (60 known-stale).

## Files

- NEW: `docs/behavior/P8-SCALE.md`, `src/test/v123-scale.test.ts`,
  `audit/capcut-fix/v123/RESEARCH.md`, `audit/capcut-fix/v123/verify.mjs`
- MODIFIED: `src/lib/compositor.ts`, `src/lib/renderFrame.ts`,
  `src/lib/previewHitTest.ts`, `src/components/PropertiesPanel.tsx`,
  `src/schema/project.ts`, `package.json`, `src/lib/updater.ts`,
  `src/components/HelpCenter.tsx`, `audit/run-audit-phase9.mjs`,
  `src/test/v111-electron.test.ts`, `src/test/v113-updater.test.ts`,
  `CHANGELOG.md`, `docs/PARITY.md`, `docs/MASTER-PROMPT.md`,
  `docs/behavior/B-TRANSFORM.md`
