# Vexora v1.0.34 — A-to-Z CapCut completeness audit

User order (Roman Urdu): "phir sy check karo orignal capcut ko ur is ko
A sy Z tak har ek jo reh gai hy usy bnao kuch bi nhi rehna chahiya har
ek chiz ho capcut ki is mein" — re-check original CapCut and Vexora
A to Z; build everything that remains; nothing of CapCut's left out.

Evidence order (standing rule): user desktop screenshots/videos in
`docs/reference/capcut/` first (30 screenshots `01`–`30`,
`VIDEOS-2026-11-25.md` v01–v10, `VIDEOS-2026-12-03.md` v11–v17 +
`videos-2026-12-03/ADDITIONAL-VIDEOS.md`, `FULL-WALKTHROUGH-2026-11-23.md`,
`WEB-CHECK-2026-11-22/23/25.md`), then CapCut Web public pages/help and
public shortcut references only where desktop evidence is missing.
Unobserved items are recorded ASSUMED, never guessed silently. Only the
name/logo stay original; everything else matches CapCut's slot/flow with
our own original content. Every button must actually work.

Baseline: v1.0.33 live, tests 955 pass / 2 skipped, PARITY 100 rows
(MATCH 84 + later rows, INTENTIONAL-DIFF 16, ASSUMED 0, DIFF 0),
`docs/behavior/P10-COMPLETENESS.md` open list 1–9 + CF-143 + compound tabs.

## Panel-by-panel walk (evidence → Vexora state → action)

| # | Surface | CapCut evidence | Vexora v1.0.33 state | v1.0.34 action |
|---|---------|-----------------|----------------------|----------------|
| 1 | Home / Dashboard (sidebar, Create banner, AI tiles, My projects, Showroom, Templates, Library, Spaces, More tools, studios) | #02 #03 #05 #08 #09, v02 v07 v08 v13–v17 | Present, MATCH (A-DASH) | Re-verified; no gap found |
| 2 | Sign in / Join Pro / account | #02 sidebar, WEB-CHECK-2026-11-23 email card | Local accounts + CapCut-style method picker (v1.0.32), owner panel | HelpCenter stale "There are no accounts" copy FIXED (accounts exist since v1.0.25) |
| 3 | Editor shell / top bar / ratio / … menu | #04 #19, walkthrough §top bar | Present, MATCH | Re-verified |
| 4 | Media tab (Import, Yours, Generate, backgrounds) | #19 #20 #21, v03 v05 | Present, MATCH | Re-verified |
| 5 | Audio tab (Music/SFX/voiceover/beats) | walkthrough Audio; desktop Audio tab never filmed | Present; section order ASSUMED (P10 #6) | Multi-stem separation built (see #20); order stays ASSUMED, recorded |
| 6 | Text tab (presets, fonts, animation) | v03 v09, walkthrough Text | 78 presets, 40 fonts, 46 animation kinds vs 73 CapCut names observed | 27 new distinct animation kinds → 73 named kinds in CapCut's 7 categories; per-tile Pro rule for presets (ASSUMED) |
| 7 | Stickers tab | #22, v03 | 392 tiles + GIFs + shapes, row Pro badges | Per-tile Pro rule made consistent + documented ASSUMED |
| 8 | Effects tab (Video + Body) | #23 #24, v03 v05 | 152 effects, GLSL + classic, body mask | GLSL leftovers: mask dilation (glow/stroke bleed), body-row grade padding removed from body rows, photo thumbnails everywhere (no gradient fallback), row order = desktop nav order |
| 9 | Transitions tab | #25, v03 | 95 transitions, photo tiles | Re-verified; no gap |
| 10 | Captions tab | #26, v03 | Rail complete v1.0.33 (Local/AI font/Add/Bilingual/fillers) | Re-verified |
| 11 | Filters tab | #27, v03 | 39 LUTs + Tools segments | Re-verified |
| 12 | Adjustment tab + Adjust inspector | #28, v03 v09 | 10 sliders in CapCut order | Dead controls built: Color match, Color correction, Stabilize checkbox; stale "not rendered" note removed (lightness/clarity/particles/fade/vignette DO render in lib/color.ts) |
| 13 | Templates tab + Home templates | #05 #06 #29, v02 v17 | 4,218 templates, animated previews, owner upload | Count grows with the 27 new text animations (7 variants each, same generator rule) |
| 14 | AI avatar tab | #30, v04 | Present, MATCH | Re-verified |
| 15 | AI studios (Video/Design/Dreamina/Pippit/Marketing/…) | #07 #10–#16, v07 v14–v17 | Present, MATCH | Re-verified |
| 16 | Inspector Video/Audio/Speed/Animation/Adjust/AI stylez | v05 v09, walkthrough | Present | Align right/bottom dead buttons built; Alt+K keyframe panel toggle; Ctrl+R speed panel |
| 17 | Preview transport | walkthrough, v09 | Play/step/loop/fullscreen/safe/grid | J/K/L shuttle built (repeat tap = faster, K stops) |
| 18 | Timeline toolbar | v13–v17 crops, walkthrough | Split/delete/etc present; CF-143 two "✦23" icons unidentified | CF-143: web search found no identification — stays record-only, honest note (see below). A/B tool modes added to toolbar state |
| 19 | Timeline clips/tracks/menus | walkthrough, v03 | Group/compound exist; Open compound + Break apart were dead "(not built yet)"; track-menu "Duck under voice (not built yet)" dead although ducking shipped v1.0.33 | Compound tabs built (inner tracks preserved, open as own tab, edits reflect back, break apart restores); duck menu wired to real mixer ducking |
| 20 | Audio inspector / vocal isolation | Audio → Basic → Vocal isolation (Keep/Remove) documented; Separate audio Vocals/Instruments/Drums documented on capcut.com | Centre-channel Keep/Remove only; multi-stem missing (P10 #3) | Multi-stem built on-device: Vocals / Instruments / Drums / Bass / All stems via centre+frequency-band+transient approximation, honestly labelled NOT ML |
| 21 | Shortcuts | CapCut 9.9.0 Shortcuts panel (inputzen.com/shortcuts/capcut, read from installed app) + desktop guides | J/K/L, A/B, [ ], V, Alt+K NOT built (PARITY B-SHORTCUTS note) | All built + Alt+G/Alt+Shift+G compound, Ctrl+R speed, Shift+B curve speed, Ctrl+E export, Alt+M marker colour, Shift+Enter play-from-in, Ctrl+,/. volume, Ctrl+Shift+C/V copy/paste attributes. V = Activate/Deactivate clip (CapCut), so Move tool moves to A (Select mode) |
| 22 | Export dialog | Signed-in Web check 2026-11-23 §3; desktop dialog never filmed | 360p–4K, fps, quality, MP4/WebM/MOV, queue, share | Matches Web subset; desktop layout stays ASSUMED, recorded. Ctrl+E opens it |
| 23 | Settings | Never opened in any evidence; third-party desktop guides | Rebuilt v1.0.33 General/Performance/Project/Shortcuts | Audio buffer-size added ONLY with a real consumer (AudioContext latencyHint + voiceover recorder constraints); layout stays ASSUMED |
| 24 | Fonts list | Never observed | 40 open-license families grouped | Stays INTENTIONAL-DIFF (proprietary fonts cannot ship), recorded |
| 25 | Login screens | Only Web email card verified | Method picker, social = coming soon (needs server) | Stays ASSUMED order; honest limits unchanged |
| 26 | Help Center | — | Stale accounts copy + stale Shift+F shortcut | Fixed: local accounts + owner described honestly; Shift+Z + new shortcuts |

## Known open items from P10-COMPLETENESS — disposition

1. Proprietary content → originals in same slot (legal). UNCHANGED, INTENTIONAL-DIFF.
2. Server accounts/cloud → local + Drive registry (zero budget). UNCHANGED.
3. Multi-stem separation → **BUILT v1.0.34** (approximation, labelled).
4. Exact per-name text-animation motion (73 names) → **73 distinct named
   kinds built**; exact CapCut motion per name still unproven (names
   only in evidence) — motion is ours, distinct per name, categories match v09.
5. Per-tile Pro (stickers/text presets) → **consistent rule applied**,
   recorded ASSUMED (see P16 card).
6. Unobserved surfaces (desktop Export/Audio tab/font list/login) →
   Web + slots, ASSUMED recorded. No new evidence exists to do better.
7. GLSL leftovers → **fixed** (mask dilation, body grade padding,
   gradient thumbnails, row order). Music order/8s loops stay ASSUMED.
8. Internal rows (N-ASSETS/K-PROVIDERS/M-ACCESS/M-CI/M-DOCKER) → no
   CapCut counterpart exists. UNCHANGED.
9. ffi-napi native rebuild → proof only on user's PC. UNCHANGED.
10. CF-143 "✦23" icons → searched again v1.0.34 (public web): no source
    identifies two sparkle-badge timeline-toolbar icons. Record-only,
    NOT implemented — guessing a function would break the evidence rule.
11. Compound tabs → **BUILT v1.0.34** (data-model change: inner tracks
    stored on the compound clip; tab swap editing; break apart).

## Dead-control sweep (grep "not built yet / not available / not rendered")

Found and built: Open compound, Break apart, Duck under voice (track
menu), Align right, Align bottom, Color match, Color correction,
Stabilize (ColorPanel checkbox). Honest-disabled by design (kept, with
reason in UI): social sign-in (needs server), Free Schedule (needs
scheduler service), Piper/Vosk absence notes (desktop engines).
Speed-curve + Remove-flicker stored flags: variable-speed playback and
flicker removal now render (see P16 card) instead of stored-only.
