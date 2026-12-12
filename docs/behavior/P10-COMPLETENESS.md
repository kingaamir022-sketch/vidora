# P10 completeness sweep (v1.0.25)

User order 2026-12-08: "ab kuch nhi chutna chahiya capcut ka" —
nothing of CapCut should be left out. Every surface with evidence
(30 desktop screenshots, 17 CapCut videos, CapCut Web checks) was
walked panel by panel against Vidora. Parity table: 100 rows,
MATCH 84, INTENTIONAL-DIFF 16, ASSUMED 0, DIFF 0 (docs/PARITY.md).

## Surfaces confirmed present and working

- Home/Dashboard: sidebar (Sign in / Join Pro now open real account
  dialog), Create project banner, AI tools row, Templates, Library,
  Spaces, More tools, studios, My projects, Showroom.
- Editor: top bar, 11 tabs (Media/Audio/Text/Stickers/Effects/
  Transitions/Captions/Filters/Adjustment/Templates/AI), inspector
  panels (Video/Audio/Text/Animation/Speed/Keyframes/Smart tools),
  timeline toolbar + tracks + segments, preview, export menu/panel.
- Media: import, backgrounds (all 30 grouped), slots.
- Audio: music/SFX search, voiceover (countdown, mic picker, Volume
  0–200, Mute project), beat markers (Beats 1/2, manual add/remove,
  Cut at beats), vocal isolation Keep/Remove.
- Text: presets, fonts grouped, 47 animation kinds incl. per-letter
  and true wipes, captions.
- Stickers/GIFs/shapes, Effects (152, GLSL + classic, body mask),
  Transitions (95), Filters + tools, Adjustment.
- Templates: 60, now animated (In/Out/Loop, transitions, effect
  segment baked in).
- AI: movement Dynamic/Soft/Zoom/Shake, captions, TTS, avatar,
  studios.
- Account/subscription/owner: local signup/login, Free/Pro/Ultra,
  owner lifetime Ultra + panel, signed keys, Drive grants registry.

## Missing / partial — explicit list with reasons

1. CapCut proprietary content (effects art, fonts, music,
   backgrounds, stickers, templates) — Vidora originals in the same
   slot/flow by design (legal). 9 INTENTIONAL-DIFF content rows.
2. Server-backed accounts/cloud sync — no rented server (zero
   budget); local accounts + Drive registry instead; interfaces
   ready for a future server shift. M-AUTH/M-SUBS.
3. Multi-stem audio separation (Vocals/Instruments/Drums/…) — only
   Keep/Remove vocal centre-channel built; recorded in K-VOCAL.
4. Exact per-name CapCut text-animation motion (73 names observed,
   lower bound) — 47 kinds incl. 13 per-letter; particle/handwriting
   names evoked, not 1:1; exact motion unproven without live check.
5. Per-tile Pro attribution for stickers/text presets — unprovable
   from evidence (original catalog, no name/art correspondence);
   Vidora-original marking kept, cosmetic.
6. Unobserved CapCut surfaces (never in screenshots/videos):
   desktop Export dialog, desktop Audio tab contents, Text font
   list/order, login/subscription screens — placement follows Web +
   observed slots; recorded, not guessed.
7. GLSL remaining diffs: body-row grade padding, mask clipping
   outside silhouette, gradient thumbnails, row contents/order.
   Music section/category order + 8s loops.
8. Internal rows with no CapCut counterpart: N-ASSETS, K-PROVIDERS,
   M-ACCESS, M-CI, M-DOCKER (Docker image never built on this VM).
9. ffi-napi native rebuild ASSUMED — final proof on user's PC.

## Closed in v1.0.33 (parity sweep, user order 2026-12-10)

- Settings rebuilt (M-SETTINGS): General / Performance / Project /
  Shortcuts, every control wired to real state; Performance/Project
  layout ASSUMED from third-party desktop guides — Settings was
  never opened in any CapCut evidence.
- AI stylez inspector tab (Style / AI effects, v09) — K-STYLEZ.
- Captions rail "Local captions" + "Generate AI font" (v03) —
  plus Bilingual captions, Identify filler words, Add captions.
- Timeline sub-gaps: ducking UI, sync-slip warning + fix, Markers
  window + clip markers, I/O + Shift+X/Alt+X shortcuts.
- Voiceover Enhance voice — on-device chain, honestly labelled.
- CF-143: two unidentified desktop toolbar icons — STILL OPEN
  (functions unidentified, record-only, not implemented).

## Sweep findings added after child report

Evidence exists but no PARITY row / not matched as a slot:
- Web-only Smart Insights / Share and schedule — no desktop evidence, out of desktop parity claim.
- CF-143: two unidentified desktop toolbar icons not implemented.
- Compound tabs (B-GROUP): `makeCompound` flattens clips — inner
  content is discarded, so tabs need a data-model change; open.

Closed in v1.0.33 (moved to the list above): AI stylez inspector
tab, Captions rail "Local captions" + "Generate AI font", timeline
sub-gaps (ducking/roles/mic, sync-slip, Markers window, "/"+"X"
shortcuts), Enhance voice.

## Closed in v1.0.34 (A-Z completeness, user order 2026-12-11)

See `docs/behavior/P16-AZ-COMPLETENESS.md` and
`audit/capcut-fix/v134/AUDIT.md` for the full audit.

- Multi-stem separation (item 3): Vocals/Instruments/Drums/Bass/All
  stems built as on-device approximation, labelled not ML.
- Text animations (item 4): 73 named kinds, each distinct motion;
  exact CapCut motion still ASSUMED.
- Per-tile Pro (item 5): consistent ASSUMED rule applied (stickers
  row-based; text presets decorative categories Pro) + export gating.
- GLSL leftovers (item 7): body-row grade padding removed, mask
  dilation, photo thumbnails (v1.0.26), row order verified.
- Compound tabs: data-model change done; open/edit/close/break apart.
- Dead controls wired: duck menu, align right/top/middle/bottom,
  Color match/correction, Stabilize, speed curves render, Remove
  flicker renders. Shortcuts J/K/L, A/B, [ ], V, Alt+K + more.
  Audio buffer size with real AudioContext consumer. HelpCenter
  accounts copy fixed.
- Still open: proprietary content (1), server accounts (2),
  unobserved surfaces (6), internal rows (8), ffi-napi proof (9),
  CF-143 icons (re-searched 2026-12-11, still unidentified).

## Closed in v1.0.35 (overnight A-Z round)

See `docs/behavior/P17-OVERNIGHT-AZ.md` and
`audit/capcut-fix/v135/AUDIT.md` (764 controls inventoried;
audits A 28 gaps, B 38 findings, C 1,411 checks, D ~170 checks).

- Dead controls found by clicking everything: Showroom cards,
  prompt "+", Settings→Shortcuts from Home, panel Filter funnel,
  window Min/Max/Close (Electron bridge), Home AI tiles,
  Subprojects, AI text FX — all wired to real flows.
- Critical preview-black-during-playback fixed; context menu
  viewport clamp; empty tracks visible; range/seek clamp;
  freeze-frame insert; type-gated clip ops.
- Adjust Contrast/Highlights/Shadows/Whites/Blacks/Brilliance +
  all-row adjustment keyframes rendering in preview AND export.
- Text rail desktop order; Details ref rows + real Free-layer/
  Proxy switches; captions timeline lane (click seek/edit).
- Export range (timeline/in-out/clip/track), custom size, audio
  bitrate; WAV/native range honoured.
- Owner grant/registry validation; template chips all distinct
  non-empty; light theme on Home/Settings; fake loading removed;
  Home i18n labels; user-visible rival-brand strings removed.
- PlaceholderPanel dead code deleted (push cannot delete files —
  deletion rides the zip/full tree; note for the pusher).

Still open: proprietary content (1), server accounts/OAuth (2),
unobserved surfaces (6) — Export/Settings/login/font/Audio
ASSUMED, internal rows (8), ffi-napi/Docker proof (9), CF-143
icons (needs one user hover screenshot in real CapCut),
captions-lane drag/trim, ML approximations labelled not-ML.
