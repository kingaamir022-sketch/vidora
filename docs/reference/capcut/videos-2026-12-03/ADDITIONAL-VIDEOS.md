# Additional CapCut videos — Dec 3, 2026 (v14–v17)

The v1.0.14 audit covers SEVEN videos, v11–v17 (155 frames total, fps=1/5, 640w).
v11–v13 were in the original brief. These four arrived later and MUST be included:

- **v14** — `~/workspace/user/media_library/video/dec3-extra/01-capcut.mp4` (176.8s, 129 MB) — frames: `videos-2026-12-03/v14/` (35 frames)
- **v15** — `~/workspace/user/media_library/video/dec3-extra/02-capcut.mp4` (133.6s, 107 MB) — frames: `videos-2026-12-03/v15/` (27 frames)
- **v16** — `~/workspace/user/media_library/video/3e/3e1340a73f7467e075196290817ebc67c99953abaa212d7fa6172c42a9ec28d4.mp4` (117.3s, 22.5 MB, 1792x1008) — frames: `videos-2026-12-03/v16/` (23 frames). Content: CapCut loading screen, Dreamina AI page (Generate/Canvas, AI Agent/AI Image/AI Video/AI Audio/AI Music, Drama Studio, Hot templates), Create flyout (AI Video, Seed Audio 1.5, Seedream 5.5, Video recreator, Canvas, All tools, Assets & Elements, Generative sessions, Canvases), Marketing tools, More tools flyout, Library page opening Pippit AI.
- **v17** — `~/workspace/user/media_library/video/66/66e1b8532df1c7b2a12f4e77146742322249a99a4990630cf5de67bfbdcbad10.mp4` (138.6s, 24.6 MB, 1792x1008) — frames: `videos-2026-12-03/v17/` (28 frames). Content: Templates page with search + filters + template hover popups (Use template / Edit more), the Pro filter, Video Studio page ("Direct your videos, all in one canvas", Agent mode, Seedance, My projects, CapCut Showroom, Skills, Inspiration), Design Studio page ("Imagine it. Design it.", Recents, Inspiration), the More tools flyout, Create with AI loading.

Cover all seven in `VIDEOS-2026-12-03.md`. Nothing left.

## User order (2026-12-03 ~02:49 PST)
All videos arrived MIXED UP (agy pechy). Sort the order YOURSELF from the content — work out which screen/flow each video shows and in what sequence the CapCut flows run — then check EVERYTHING in that order and fix every difference you find. Do not ask the user for the order.

## NEW BUG — v18 (user's own Vidora recording, 2026-12-03 ~02:56 PST) — MUST FIX IN v1.0.14
- Evidence: `~/workspace/user/media_library/video/b1/b118ee7d7863771c631f7f9f46344592d32803e2e3880a4239f1aed17583d509.mp4` (31.7s, 9.9 MB, 1920x976) — frames: `videos-2026-12-03/v18/` (14 frames, fps=1/2). This is VIDORA, not CapCut: Bold Opening template applied, timeline Video 1 "Violet Dusk · 5.0s", Text 1, Stickers 1.
- The bug (user's words): timeline mein mouse se video choti ki, phir wapas badi karne lagi to choti hoti hai, BADI NAHI HOTI. Sticker lag jata hai, lekin woh video mein jahan tak chahiye wahan tak bada hota hi nahi. Check CapCut to see how a clip gets smaller/bigger.
- ROOT CAUSE (confirmed by the parent in code, `src/lib/timeline.ts` `trimClip`, line ~143): for the END edge, `sourceCap = clip.sourceDuration ?? clip.duration` — when `sourceDuration` is unset, the cap falls back to the CURRENT duration. Template background/sticker/text items (e.g. `bgItem('violet-dusk', 0, 5)` in `src/lib/templates.ts:107`) never set `sourceDuration`, so after one trim shorter, the cap shrinks with the clip and it can NEVER be extended back. One-way trim.
- FIX: synthetic clips (backgrounds, stickers, text, shapes — no real media) must be FREELY extendable (CapCut lets an image/sticker stretch to any length); real media clips cap at the ORIGINAL sourceDuration recorded at import, never the current duration. Also audit the same pattern elsewhere: `src/lib/timeline.ts:122` (split bakes current duration into sourceDuration) and `src/store/projectStore.ts:812-823` (speed change bakes current duration as the source) — fix the whole class, not just trimClip. Verify with a test: trim a 5s Violet Dusk clip to 2s, then extend it back to 5s and beyond; same for a sticker and a text clip; and confirm a real video clip still cannot extend past its true source length.
- USER CLARIFICATION (2026-12-03 ~03:01 PST): "dono tarf sy ek sat nhi — agr agy sy karna hy to agy sy hoga, agr pechy sy krna hy to pechy sy hoga." Each edge trims INDEPENDENTLY, one side at a time: dragging the START (front/left) edge moves only the start; dragging the END (back/right) edge moves only the end. Extending the end back must NOT move the start, and trimming the start must NOT move the end. Also note the start-edge case in `trimClip`: `sourceStart` is clamped at 0 but `newStart`/`newDuration` still apply the full delta — for REAL media, extending the start left must stop at sourceStart = 0 (max left-extension = current sourceStart / speed), otherwise the clip would show media before its start. For synthetic clips, free stretch is fine.

---

## v19 — user's own Vidora recording: dragged video shows only a strip (2026-12-03 ~07:01 PST)
File: `~/workspace/user/media_library/video/bd/bdc48bb1e5783fa658ed5b45f18e5668ee5bd2f8a4844a3e17593724249b8d64.mp4`
(16.6 s, 1904x956). Frames: `videos-2026-12-03/v19/frame_001..008.jpg` (+ crops).
User (Roman Urdu): "ek ur galti is mein drag drop to hota hy lakin agr video ko jis trha capcut mein puri blak par yah video ko dekh kar shayeed apko smj ajy ky mein akhir kya kehna cha rha hon"
= drag-drop works, but the video should show on the FULL black preview the way it does in CapCut; watch the video to understand.

What the video shows (measured at full res, frame ~9.5 s):
- Media card: `03.mp4`, video, 25.5 MB, 1080x1080, 2:18 (138.52 s). Clip on Video 1, playhead 00:00:00:00 the whole 16 s. She drags the clip on the preview (4-arrow move cursor visible).
- Preview: teal selection box ~284x267 px on screen (roughly SQUARE, = the fit rect for a 1080x1080 video). Inside it, ONLY a vertical strip at the left (~60 px wide, ~21% of the box, full height) shows video content; the rest of the box is pure black.
- Strip content (zoomed): a screen recording of CapCut's own Home LEFT SIDEBAR (Sign in, Join Pro pill, Home, Templates, Create with AI, Video Studio, Design Studio, More tools, Marketing tools, Invite friends, Seed Audio promo card). So the strip is the LEFT ~21% of the video frame.
- Media card thumbnail (probeVideo, t=0.5 s) is BLACK.
- Parent repro (VP9 1080x1080 testsrc2, click-to-add): preview draws the square video CORRECTLY as a centered square (bbox x 400-1528, full height, 1920x1080 canvas) — compositor geometry is right for a normal square video. So the strip is NOT a plain fit bug.
- Open hypotheses: (a) the video's opening frames genuinely are sidebar + black (CapCut loading in the recording) and Vidora faithfully shows t=0 — then the fix is UX: don't leave the user on a black opening frame; (b) a renderer/hit-test mismatch: the teal box is SQUARE (hit-test uses full 1080x1080) while the drawn content is a narrow strip — the signature of `clip.crop` applied by the renderer but ignored by the hit-test, yet NO code path sets crop on a fresh clip (only the PropertiesPanel Crop controls do); (c) the blur background does NOT fill the preview bars like CapCut's does — Vidora's bars are pure black (confirmed in the VP9 repro brightness grid: side columns empty), because renderTimelineFrame draws the blurred primaryFrame (a contain frame on transparency) stretched, which only softens edges instead of covering the bars the way CapCut's blurred-cover background does.
- Coordinator must reproduce with a square video, test the black-opening case, and make a dragged-in video show FULL on the preview like CapCut (bars filled with blurred video, representative frame shown).

## Home banner — user screenshot (2026-12-03 ~07:04 PST)
File: `~/workspace/user/media_library/image/image-f2705068.png` (banner crop only).
User: "yah bi check kro yaar akhir ap kar kya rhy ho thek sy kam kin nhi kar rhy ho" = check this too, what are you doing, why aren't you working properly.
CONFIRMED by side-by-side (CapCut v13 frame_001 vs Vidora home-probe.png):
- CapCut banner is MUCH TALLER: ~55 px of a 360 px frame = ~15% of viewport height (~165 px at 1080). Vidora's is ~70 px at 1080 (~6.5%). CapCut's is ~2.4x taller.
- CapCut "+" sits inside a small DARK rounded-square badge (dark navy box, teal "+"). Vidora has a plain "+" character.
- CapCut text "Create project" is larger and bolder; dark navy on the banner.
- CapCut gradient is a smooth one-way teal -> light cyan (left to right). Vidora's is symmetric teal -> cyan -> teal (linear-gradient 90deg, #00D9D9 0%, #67E8F9 50%, #00D9D9 100%).
Fix all four in v1.0.15; measure from v13 frame_001 (crop `v13/capcut_banner.png`) vs Vidora `audit/capcut-fix/v114/verify/vidora_banner.png`.
