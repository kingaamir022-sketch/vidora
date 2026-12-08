# P9-VOICEOVER — Voiceover recording closes the CapCut flow gap (v1.0.24)

Date: 2026-12-07. Row: J-VOICEOVER (was ASSUMED → MATCH after this change).
CapCut evidence (desktop help, via guides): the microphone icon on the
timeline toolbar opens a recording panel with an Input device dropdown, a
Volume slider (0–200), Echo reduction / Mute project / Enhance voice
options, a 3-second countdown, and recording while the video plays; the
recording lands as a new audio clip at the playhead.

## What Vidora already had (v1.0.22)
- Timeline toolbar mic button → opens the Audio tab (CapCut's toolbar
  placement already matched).
- Audio panel Voiceover section: "● Record voiceover" → MediaRecorder
  (`startVoiceoverRecording` in `src/lib/audio.ts`) → stop → the blob is
  added as an audio clip at the playhead (`addVoiceoverClip`).
- Missing vs CapCut: no countdown, no input-device choice, no playback
  during recording, no volume slider, no mute-project toggle.

## What changes in v1.0.24
1. **3-second countdown** — clicking "Record voiceover" now shows 3 → 2 →
   1 (one second each, with a Cancel button) before the microphone starts.
   Same as CapCut's countdown.
2. **Microphone picker** — `listMicrophones()` (`src/lib/audio.ts`)
   lists `audioinput` devices; the Audio panel shows a Microphone
   dropdown (default = system default mic) and remembers the choice in
   `localStorage` (`vidora.voiceover.mic.v1`). The chosen device is passed
   to `getUserMedia` as an exact `deviceId`.
3. **Record while the video plays** — preview playback starts when the
   countdown finishes and stops when recording stops (the previous
   playing state is restored, so a paused timeline stays paused).
4. **Echo reduction, on by default** — `getUserMedia` now requests
   `echoCancellation: true` and `noiseSuppression: true`. There is no
   toggle; the behaviour is CapCut's Echo reduction in effect.

## What is NOT built (remaining sub-gap, recorded honestly)
- Volume slider (0–200 input gain): needs a GainNode in the recording
  path; not built in this phase.
- Mute-project toggle while recording: needs the preview audio muted
  during the take; not built in this phase.
- Enhance-voice toggle: no equivalent in the web recording path.

## Tests
- `src/test/v124-voiceover.test.ts` (unit, mocked mediaDevices /
  MediaRecorder): deviceId + constraints are passed through; no-device
  call passes echo/noise constraints; `listMicrophones` returns
  audioinput devices with fallback labels; denied → `VoiceoverError`
  'denied'; no mediaDevices → 'unavailable'.
- Playwright (`audit/capcut-fix/v124/verify.mjs`): with the fake media
  stream flags, click Record → countdown 3/2/1 is visible → recording
  state appears → Stop adds a "Voiceover" audio clip at the playhead.
