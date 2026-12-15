# P26 — Update/install click freeze fix (v1.0.44)

Trigger: user PC screenshot 2026-12-14 17:32 PST — title
"Vexora — Create. Cut. Shine. (Not Responding)", Help Center open,
v1.0.41, "Update v1.0.43 downloaded — restart Vexora to install it."
User: "ek click karty hin to kuch nhi huta, double click karty hin to
istrha huta hy phir kuch dir baad chalta hy" (one click nothing
happens; double-click freezes, then it runs after a while).

## Root causes (verified in code)
1. `electron/main.cjs` had NO `requestSingleInstanceLock` — every
   double-click on the desktop icon spawned a second full Electron
   instance fighting over pinned ports 17843–45 + auth-store.json.
2. `UpdatesPanel.onDownload/onInstall` gave NO UI feedback before the
   await and buttons stayed enabled — first click looked dead, user
   double-clicked, `bridge.download()/install()` ran twice.
3. Panel state reset to idle on every mount; bridge events missed
   while panel closed — reopening Help Center after a download showed
   "Check for updates" again.
4. `quitAndInstall(false,true)` called synchronously in the IPC
   handler — window froze before any "Installing" state could paint.
5. Home suite/project card scenes (canvas + PNG encode) ran
   synchronously during first render: measured 981 ms single long
   task on production build (this VM), TTI 1828 ms.
6. Installer: NSIS already assisted (`oneClick: false`,
   `allowToChangeInstallationDirectory: true`) — progress visible.
   Kept as-is; switching to oneClick would hide progress and is not
   needed. electron-updater flow unchanged.

## Fixes
- Single-instance lock; `second-instance` restores/shows/focuses the
  existing window. quitAndInstall relaunch unaffected (old process
  quits first).
- Reducer `download-start`/`install-start` busy states dispatched
  BEFORE any await; ref + shared-state guards; double-click = no-op.
  Install shows "Installing… Vexora will restart", paints (rAF+60 ms),
  then bridge call. Main guards double download/quitAndInstall and
  defers quitAndInstall 250 ms.
- One shared module-level updater store; bridge wired once;
  downloaded/available survives Help Center/Settings reopen.
- `DeferredSceneImg`: card gradient paints first, scene fills on
  `requestIdleCallback`. Same final visuals, no redesign.

## Evidence
- Playwright fake-bridge run (`audit/v144-shots.mjs`): double-click
  Update Now → "Downloading… 0%" immediately, `download` called once;
  close/reopen Help Center → still "Update v1.0.45 downloaded";
  double-click Restart → "Installing… Vexora will restart",
  `install` called once. Screenshots `audit/v144/`.
- Profile (`audit/profile-v144.mjs`, production build): before
  TTI 1828 ms, long tasks [172, 981] ms, Help open 190 ms; after
  TTI 1143 ms, long tasks max 165 ms (no single ~1 s block),
  Help open 132 ms.
- Tests: `src/test/v144-update-click-fix.test.ts` (9 regression
  tests). Full suite + tsc in release report.
- NOT verifiable on Linux: real Windows NSIS install and real
  quitAndInstall relaunch — user PC test is the proof.
