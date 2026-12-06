# P6-SAVE-DIALOG — Native Save dialog (desktop export destination)

- **Phase:** 6
- **Reference behaviour:** On the desktop app, pressing Export for a native job (MP4/MOV video, WAV/MP3 audio) opens the operating system's Save dialog before any rendering starts. The user picks the folder and file name; the finished file lands exactly there. This replaces the browser's download behaviour (Blob → Downloads folder) for native jobs. [ASSUMED] CapCut's desktop save behaviour was never observed; the OS Save dialog is the standard desktop pattern and the dialog itself is the operating system's, not Vidora's.
- **Desktop evidence:** None observed (the desktop Export dialog was never shown in any screenshot or video). The dialog's defaults below are Vidora's own sensible choices, recorded here so they can be checked.
- **Where it lives:** `dialog.showSaveDialog` in `electron/main.cjs` (`nativeExport.start` / `transcodeAudio`); job spec (default name, format filters) built in `src/lib/nativeExport.ts`.

## Controls
| Type | Label | Notes |
|---|---|---|
| Dialog | Save file | OS native dialog. Default folder: the user's Videos folder. Default name: project name, sanitised (`My Project` → `My-Project.mp4`). Filters: MP4 → `*.mp4`, MOV → `*.mov`, WAV → `*.wav`, MP3 → `*.mp3` |
| Button | Save / Cancel | Save: rendering starts. Cancel: the job is cancelled — no file, no error, queue row says Cancelled |

## Interactions
Press Export (native job): dialog opens immediately, before any frame renders. Pick a folder/name and Save: the queue row runs (progress bar, step text). Cancel the dialog: nothing renders, the job ends as Cancelled. Pick an existing file: the OS dialog asks about overwriting (standard OS behaviour — Vidora does not add its own prompt).

## States
Dialog open: the editor waits (rendering has not started, nothing is lost). Dialog cancelled: job Cancelled. File chosen: job Running → Done (path shown in the queue row).

## Result
The finished file exists at exactly the path the user chose, with the chosen name and extension. "Show in folder" in the queue row opens that folder with the file selected.

## Edge cases
Videos folder missing (fresh Windows profile): falls back to the Documents folder, then the home folder. File name with characters Windows forbids (`<>:"/\|?*`): sanitised to `-`/removed before the dialog opens (same `exportFileName` rule as the web path). Read-only destination: FFmpeg fails to write; the job fails with the OS error text.

## Evidence
`electron/main.cjs` (Save dialog + `nativeExport.start`), `electron/ffmpegArgs.cjs` (`saveFiltersFor`), `src/lib/nativeExport.ts` · Audit: `audit/capcut-fix/v121/`

## Status
MATCH (shape) / ASSUMED (CapCut's desktop save behaviour unobserved)
