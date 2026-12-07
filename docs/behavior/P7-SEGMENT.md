# P7-SEGMENT — True person tracking for Body effects (MediaPipe, on-device) (Phase 7, Section K)
- **Phase:** 7 (Section K)
- **Reference behaviour:** CapCut's Body effects are person-centred looks (video v03, f011–f012: `Fire Wings`, `Neon Figure`, `Elevator`, `Doodle Mood`, `In My Heart`, `Phantom Shift`). Vidora's 12 Body effects are the same kinds but whole-frame approximations (GAP-01: "the Web check could not observe any body-effect motion — no tracking visible"). Phase 7 adds a real person mask (MediaPipe Selfie Segmentation, on-device, vendored files — no CDN): each Body effect applies only inside the person, with the model's soft edges as the feather. The same mask powers Person cutout (background removal) and seeds camera tracking from the person's centre. ASSUMED — the reference kinds are matched; the tracking is Vidora's own (MediaPipe), honestly labelled.
- **Where it lives:** `src/lib/personMask.ts` (loader, cache, centroid/coverage), `src/lib/glsl.ts` (`u_mask`/`u_maskOn`), `src/lib/renderFrame.ts` + `src/lib/compositor.ts` (mask plumbing), `scripts/copy-mediapipe.mjs` (vendored files at build time), `public/mediapipe/` (runtime files, build-time copy).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Note | Person tracking state | — | — | — | — | "Person tracking on (MediaPipe, on-device)" / "Person tracking off — whole-frame effect" |
| Toggle | Remove background — Person cutout (ML) | — | — | off | — | New ML mode next to the edge heuristic |
| Button | Track from person | — | — | — | — | Seeds tracking points from the mask centre |

## Interactions
- Apply a Body effect segment to a clip with a person: the preview shows the effect only on the person (background unchanged). Move the playhead: the mask follows the person.
- No person in frame: the effect visibly does nothing (mask empty) — the panel says the frame has no detected person.
- Files missing / load failed: the effect falls back to whole-frame and the note says tracking is off (never a silent failure, never a crash).
- Background Removal → Person cutout (ML): the preview isolates the subject against transparency; the heuristic stays available as a fallback mode.
- Camera Tracking → Track from person: writes the same `tracking.points` as manual tracking (editable afterwards).

## States
- Mask loading: first use shows "Loading person model…" once, then caches.
- Mask cached: still images compute once; video recomputes at most every ~150 ms in preview.
- Export: masked body effects render in real exported MP4s (same compositor path).

## Result
Body effects follow the person; background removal cuts out the person; tracking starts from the person.

## Edge cases
- Two people in frame: the mask covers both (the model segments all people); the note says so.
- Fast motion: the mask lags at most one throttle window (~150 ms) in preview; export is per-frame.
- Very small person (< 5% of frame): coverage check treats it as no person; the effect does nothing and the panel says so.

## Evidence
`audit/capcut-fix/v122/RESEARCH.md` §3a/§7/§8; `audit/capcut-fix/v122/fixtures/person.jpg` (true positive: 28.8% coverage, centre 255, corner 0); `src/test/v122-ai.test.ts` (mask utils); `audit/capcut-fix/v122/verify.mjs` (masked render probes).

## Status
ASSUMED
