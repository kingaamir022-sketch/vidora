# P7-TTS — Narration render (Piper, offline) (Phase 7, Section K)
- **Phase:** 7 (Section K)
- **Reference behaviour:** CapCut's Text inspector has a TTS section (voice pick → narration) and the home "Magic tools" list includes "Text to speech". No CapCut voice list or render UI was ever observed. Vidora's narration clips speak during preview via browser speechSynthesis (unchanged). Phase 7 adds a real render on desktop: the offline Piper binary renders text to a 22050 Hz WAV that imports as a normal audio clip (volume, fades, EQ, ducking all work) and is included in export. The panel says plainly the render is local Piper, not a cloud voice. ASSUMED — the reference TTS flow (pick voice → narration clip) is matched; the engine is Vidora's own.
- **Where it lives:** `src/components/AIToolsPanel.tsx` (Narration section), `src/lib/aiEngines.ts` (`renderNarration`), `electron/aiEngines.cjs` (Piper probe + render), `src/lib/tts.ts` (preview helpers, unchanged).

## Controls
| Type | Label | Min | Max | Default | Step | Notes |
|---|---|---|---|---|---|---|
| Textarea | Narration text | — | — | — | — | Any text; one WAV per render |
| Select | Voice | — | — | Lessac (US English) | — | Only the downloaded voice is listed; others say "not downloaded" |
| Button | Render narration WAV | — | — | — | — | Desktop + Piper: renders and imports as an audio clip; otherwise shows the script command |
| Button | Import WAV | — | — | — | — | Existing; normal media import |
| Note | Honest note | — | — | — | — | "Preview = browser voices; rendered file = Piper voice Lessac (offline)." / web: "Rendered narration needs the desktop app." |

## Interactions
- Desktop, Piper available: type text, click "Render narration WAV" → progress line → a real audio clip appears on the first free audio track, playable in preview and included in export.
- Desktop, Piper unavailable: the panel shows the exact `tools/narrate.py` command (unchanged script path) and Import WAV still works.
- Web: preview voices only; the note says the render needs the desktop app.
- Empty text: render button disabled.

## States
- Rendering: progress line, button disabled.
- Render error: readable error, nothing added.

## Result
A real audio clip with the narration, on the timeline, playable in preview and in export.

## Edge cases
- Very long text (> 5000 chars): split into sentence chunks and concatenated; the panel says so.
- Text the voice cannot pronounce: Piper substitutes; the WAV still renders.

## Evidence
`audit/capcut-fix/v122/RESEARCH.md` §3c/§8; `src/test/v122-ai.test.ts` (sentence-split + venv Piper render + ffprobe WAV check); `tools/test_pipeline.sh`.

## Status
ASSUMED
