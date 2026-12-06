# P6-QUEUE — Export queue with native jobs (real files on disk)

- **Phase:** 6
- **Reference behaviour:** Exports run as background jobs, one at a time, while the user keeps editing. The queue already exists on the web engine (Phase 8); Phase 6 adds the native difference: a finished native job is a **real file on the user's disk** (chosen in the Save dialog), so it survives closing the app — the web queue's honest limit ("finished files live in memory only — after a reload the file is gone") does not apply to native jobs. [ASSUMED] No CapCut queue UI was ever observed; the one-at-a-time background shape is the standard editor pattern and is labelled honestly.
- **Desktop evidence:** None observed for a queue in CapCut (PARITY L-EXPORT-QUEUE = ASSUMED). The queue shape follows the web engine's existing, verified behaviour.
- **Where it lives:** `src/lib/exportQueue.ts` (job store, `runQueue`, `engine` + `filePath` on jobs); native execution in `src/lib/nativeExport.ts` (`exportVideoNative`, `exportAudioNative`); queue section in `src/components/ExportPanel.tsx`.

## Controls
| Type | Label | Notes |
|---|---|---|
| List | Export queue (N) | One row per job: name · project, status, progress bar (running/queued), step + %, size, warnings, error |
| Button | Cancel | Running job only — native: kills FFmpeg and deletes the partial file |
| Button | Re-run | Failed / cancelled / interrupted jobs — makes a fresh job (asks for a save location again on native) |
| Button | Download again | Web jobs only — re-downloads the in-memory blob |
| Button | Show in folder | Native done jobs only — opens the file's folder with the file selected |
| Button | Clear finished | Keeps queued/running jobs |

## Interactions
Press Export: a job is queued and runs in the background; the editor stays usable. Enqueue a second export while one runs: it waits (one at a time). Cancel a running native job: FFmpeg is killed, the partial file is deleted, the row says Cancelled. Close the app mid-export: the job is marked "interrupted" on next load (re-run to make it again). Re-open the app later: a native done job still lists its file path and "Show in folder" still works; a web done job's file is gone (panel says so).

## States
Queued / Running (progress bar + step: "Rendering frames" / "Mixing audio" / "Muxing file" + %) / Done (size + file path for native) / Failed (error text) / Cancelled / Interrupted (after app close).

## Result
Each job ends as exactly one file: native jobs on disk at the chosen path; web jobs as a browser download. Job metadata persists in localStorage (`vidora.exportJobs.v1`, max 20).

## Edge cases
Project deleted while its job is queued: job fails with "Project no longer exists." Save-dialog cancel: job is cancelled, no row error. FFmpeg crash: job fails with the last stderr lines. Two jobs for the same project run in order, never at once.

## Evidence
`src/lib/exportQueue.ts`, `src/lib/nativeExport.ts`, `src/components/ExportPanel.tsx` · Audit: `audit/capcut-fix/v121/`

## Status
MATCH (shape) / ASSUMED (no CapCut queue UI observed)
