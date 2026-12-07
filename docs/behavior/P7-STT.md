# P7-STT — Auto captions from real speech (Vosk, offline) (Phase 7, Section K)
- **Phase:** 7 (Section K)
- **Reference behaviour:** CapCut's Captions tab Auto captions (video v03, f003): `Spoken language` dropdown (English), `Bilingual captions` dropdown (None), `Identify filler words` toggle (OFF), `Delete current captions` button, `Generate captions` teal button. Vidora's Captions tab already has this shape (Auto captions section: language dropdown + transcript + Generate). Phase 7 wires Generate to real speech-to-text on desktop: Vosk transcribes the selected clip's audio, word timings come from the recogniser (not even spreading), and the words become editable cues. The pasted-transcript path stays (it is the only path on the web build). ASSUMED — the reference flow (language pick → generate → timed cues) is matched; the engine is Vidora's own (Vosk, not Whisper, not cloud).
- **Where it lives:** `src/components/CaptionsPanel.tsx` (Auto captions section), `src/lib/aiEngines.ts` (`transcribeClip`), `electron/aiEngines.cjs` (Vosk probe + transcribe), `src/lib/captions.ts` (`wordsToCues`), `src/store/projectStore.ts` (`generateCaptionsFromWords`).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Select | Language | — | — | English | — | All languages listed; Vosk generation is English-only (small model) and says so |
| Button | Generate captions | — | — | — | — | Desktop + Vosk: transcribes the selected clip; otherwise paste-transcript flow |
| Textarea | Transcript for auto captions | — | — | — | — | Paste-transcript path (web + fallback) |
| Button | Delete current captions | — | — | — | — | Existing; unchanged |
| Note | Honest note | — | — | — | — | "Offline Vosk, English (small model). Check the words after — small models mishear names." / "Speech-to-text models are not served on the live site." on web |

## Interactions
- Desktop, Vosk available, clip selected: click "Generate captions" → progress line ("Listening to the clip…") → word-timed cues appear in the project (editable in the Captions tab, SRT/VTT export works). Words come from the recogniser; cues group 8 words.
- Desktop, Vosk unavailable: the button generates from the pasted transcript (existing flow) and the note explains the offline script path (`tools/transcribe.py` + SRT import).
- Web: paste-transcript flow only; the note says models are not served on the live site.
- No speech in the clip: "No speech detected — no captions added."
- No clip selected: "Select a clip first."

## States
- Transcribing: progress line, Generate disabled.
- Recogniser error: readable error, nothing added.
- Empty transcript + no Vosk: Generate disabled.

## Result
Timed caption cues with real word timings appear in the project.

## Edge cases
- Clip longer than 2 min: transcription runs on the whole clip audio; progress line stays until done.
- Music-only clip: no cues, "No speech detected."
- Non-English speech: small English model mishears; the note warns to check the words.

## Evidence
`audit/capcut-fix/v122/RESEARCH.md` §3b/§8; `src/test/v122-ai.test.ts` (wordsToCues + venv Vosk loop); `tools/test_pipeline.sh`.

## Status
ASSUMED
