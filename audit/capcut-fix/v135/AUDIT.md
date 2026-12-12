# v1.0.35 audit — overnight A-Z round

Behaviour card: `docs/behavior/P17-OVERNIGHT-AZ.md`. Screenshots in
this folder (fix waves + finishing smoke). Four read-only audits of
v1.0.34 ran in parallel, then three fix waves and a finishing wave.

## Audits

### A — Evidence inventory vs code
764 named controls/slots across 22 surfaces from the full CapCut
evidence set (30 screenshots, v01–v19, Web checks), each checked
against `src/`. **28 gaps: 7 High, 13 Medium, 8 Low (G1–G28).**
High: CF-143 `✦23` icons unidentified; Home AI tiles dead notes;
Adjust Contrast/Highlight/Shadow/Whites/Blacks/Brilliance missing;
Media Subprojects dead; Text AI text FX dead; Text rail followed
Web not desktop; social login server-blocked. Also flagged:
PARITY.md claimed 0 ASSUMED while Export/Settings/login/font/
Audio/animation-motion ASSUMED surfaces were folded into MATCH
rows — certainty overstated, corrected in v1.0.35 (see PARITY.md
note). CF-143 deep-dive: bracket-`+` + wand glyphs, `✦23` badges
in the no-selection toolbar state, no tooltip in 322 frames, web
search inconclusive; needs one user hover screenshot.

### B — Home walk (every control clicked, 1920 + 1280)
**38 findings: 9 High, 17 Medium, 12 Low (B1–B38)**, 0 page
errors. High: Showroom cards dead; floating-prompt "+" dead;
Settings→Shortcuts dead from Home; owner grant with empty email
succeeded (+ `not-a-url` registry accepted); Relationship/
Friendship/Family template chips empty, Velocity duplicated
For-you; light theme broken on Home/Settings; templates
pagination kept scroll at bottom; fake "Loading… N%" overlay
blocked navigation for up to 5.3 s; window Min/Max/Close dead.
Medium included dead Terms/Privacy links, placeholder AI tiles,
More-tools header collapse, Esc inconsistency, stale auth errors,
Plans dead-end, partial i18n/RTL, user-visible rival-brand
strings, first-run dialog stacking, Library DOM weight, Spaces
dead controls, template card duplication, missing top-bar icons,
suite-card shape/subtitle, studio shell extras, 1280 clipping,
sidebar owner hint + rotating promo.

### C — Editor rails + inspector (1,411 checks, 0 errors)
**Critical: preview canvas pure black during playback** (paused/
seeked frames fine). High: panel Filter funnel dead in every
panel; Record buried at Audio panel bottom; Media Spaces/Library
exited the editor; preview options menu never closed (Esc/outside
click ignored). Medium: transition apply on empty timeline
silent; filter/effect segment shrank to 0.1 s at clip end and
then disabled other tiles; captions generated with no timeline
track; import stayed on Import view with no confirmation; LUT
import unverified; template tile details inline vs popup.
Geometry verified at 1920 (top bar 48, left 610, aside 520,
timeline 288); 1280 columns clamp (410/358) with "Filters"
clipped. Details panel rows mismatched ref 19/28.

### D — Timeline / menus / dialogs / export (~170 assertions)
Clip context menu clipped 34 px off-screen at both viewports;
"Add track" looked dead (empty tracks hidden); TopBar Menu and
Export/Share ignored outside clicks; in/out range unclamped
(60.67 s range on a 5 s project); clip ops not type-gated;
Freeze was a flag toggle; Transcript/Create-from-reference/
Voiceover were bare tab switches; CF-143 icons absent (known);
Shortcuts Esc closed the panel during capture; track Cover dead
for template tracks; export had no audio-bitrate/custom-size/
range controls. Code scan: 0 TODO/FIXME, 0 empty onClick,
PlaceholderPanel dead code (0 imports), Free Schedule the only
permanently disabled button (reason in tooltip), social sign-in
honest "coming soon".

## Fixes

- **Wave 1 (Home):** B1–B38 + G2/G9/G18 — see P17. Highlights:
  grant/registry validation, chip categories, light theme,
  loading overlay/pill removed, top-bar icons, tiles route to
  real tools, Esc consistency, i18n labels, brand strings out.
- **Wave 2 (Editor):** C findings + G3–G6/G10/G12–G15 —
  black-playback fix, Filter menu, recorder scroll, in-editor
  Spaces/Library, menu dismissal, Adjust sliders + all-row
  keyframes, desktop Text rail + AI text FX, Subprojects via
  compounds, Details rows + real Free-layer/Proxy switches.
- **Wave 3 (Timeline/export):** D findings + G11 — menu clamp,
  empty tracks visible, outside-click dismissal, range/seek
  clamp, type gating, freeze-frame insert, real transcript/
  reference/voiceover surfaces, Cover for procedural clips,
  range/custom-size/bitrate export, PlaceholderPanel deleted.
- **Finishing wave:** Electron window controls bridge + IPC;
  compositor evaluates ALL adjustment keyframe fields (export =
  preview); exportQueue/native audio pass range options;
  captions timeline lane (click seek + edit; drag/trim not yet);
  Friendship chip de-duplicated from Selfie; stale test pins
  updated to intentional behaviour; 22 new tests
  (`src/test/v135-overnight-az.test.ts`); version 1.0.35.

## Verification

- `npx tsc -b` clean; `npm run build` passes.
- Full suite `npx vitest run --testTimeout=90000`: see CHANGELOG
  v1.0.35 entry for the final counts (76 files).
- Playwright smoke at 1920×1080 + 1280×720 (home, editor with
  playing preview, settings): screenshots in this folder.
- Fix-wave screenshots copied here: preview-playing,
  settings-light-1280, context-menu-1280, templates-1920,
  text-rail, ai-text-fx, export-range, owner-validation,
  captions, adjust, home-1920.

## Still open

CF-143 (needs user hover screenshot); server/OAuth items (social
login, cross-device QR, SMS, Free Schedule, direct posting);
ASSUMED unobserved surfaces (desktop Export/Settings/login/font
list/Audio tab, animation motion, per-tile Pro); proprietary
content originals by design; ML approximations labelled;
captions-lane drag/trim; ffi-napi/Docker proof on user hardware.
Full list with reasons: P17 "Still open".
