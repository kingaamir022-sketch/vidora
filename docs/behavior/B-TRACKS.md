# B-TRACKS — Timeline tracks — add, lock, hide, mute
- **Phase:** 2 (v1.0.17; desktop research 2026-12-03 added solo button, rename, volume, track menu)
- **Reference behaviour:** The timeline has unlimited tracks of kind video, audio or text. Each track header shows its name, kind and lock/hide/mute controls. New projects start with Video 1 and Audio 1. [ASSUMED] A locked track cannot be edited; a hidden track is dimmed and excluded from the preview; a muted audio track is silent — the standard meanings. Desktop additions (Rewivo Timeline docs): a track header also has a **Solo (S)** toggle ("hear only soloed tracks"), **Track volume 0–200%** (on tall enough tracks), **double-click the name to rename**, **drag the bottom edge to change the track height**, **Shift-click the eye or speaker sets every track of that kind at once**, and a track-header right-click menu: Rename, Enable/Disable, Lock/Unlock, Audio ▸ (Mute, Solo, Duck under voice), Order ▸ (Move track forward/back), Add track ▸ (Above/Below), Delete track. Audio tracks have a Role (Voice / Music / Effects) and a Mic button for voice-over; video tracks have a Role (Scene / Background / Overlay). "Duck under voice" lowers a track while a voice-over plays.
- **Where it lives:** Timeline left header column (`src/components/TimelineShell.tsx`).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Button | + Video track | — | — | — | — | Appends a video track |
| Button | + Audio | — | — | — | — | Appends an audio track |
| Button | + Text | — | — | — | — | Appends a text track |
| Button | Lock (🔒/🔓) | — | — | unlocked | — | Per track |
| Button | Hide (👁/🙈) | — | — | visible | — | Per track |
| Button | Mute (🔊/🔇) | — | — | — | — | Per track |
| Button | Solo (S) | — | — | off | — | Per track; hear only soloed tracks (v1.0.17: header button — solo exists only in the "…" menu today) |
| Slider | Track volume | 0 | 200% | 100% | 1 | On tall enough tracks (v1.0.17: header control — volume exists in the store only today) |
| Drag | Track bottom edge | — | — | 56 px | — | Change the track height (v1.0.17: stretch — row height is fixed 56 px today) |

## Interactions
Click '+ Video track' / '+ Audio' / '+ Text'. Click a track header to select it. Click lock/hide/mute to toggle. Click Solo (S) to hear only soloed tracks. Double-click a track name to rename it. Shift-click the eye or speaker to set every track of that kind at once. Right-click a track header for Rename, Enable/Disable, Lock/Unlock, Audio ▸ (Mute, Solo, Duck under voice), Order ▸ (Move track forward/back), Add track ▸ (Above/Below), Delete track. Drag a track's bottom edge to change its height.

## States
Hidden track rows render at 35% opacity. A new track is named '<Kind> <n>'. Renaming is inline (double-click the name, Enter commits, Escape cancels). Track height drag resizes only that row (min 32 px, max 120 px).

## Result
The track appears (or its state changes) immediately; hidden video tracks disappear from the preview.

## Edge cases
Adding a track while a clip is selected does not move the selection. Track headers have no rename control yet (Phase 8).

## Evidence
`src/components/TimelineShell.tsx`, `src/store/projectStore.ts` (addTrack, setTrackProp) · Rewivo `https://www.rewivo.com/en/docs/video-editor/timeline` (solo, volume, rename, height, track menu) · Audit: `audit/phase2/B-TRACKS/`

## Status
PARTIAL (add/lock/hide/mute MATCH; solo header button, track volume control, inline rename, height drag, full track right-click menu missing — build in v1.0.17)

## Still ASSUMED
- **Duck under voice, track Roles (Voice/Music/Effects, Scene/Background/Overlay), Mic voice-over button:** described by Rewivo only; NOT built in v1.0.17 — ASSUMED, out of scope (audio/voiceover is Phase 5+ territory).
