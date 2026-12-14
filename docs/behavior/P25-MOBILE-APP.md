# P25 — Mobile app (v1.0.43)

Trigger: user 2026-12-14 "yaar mobile wala bi bnana".
Sources: `docs/reference/capcut/MOBILE-CHECK-2026-12-14.md`.

## What was built
- Capacitor (@capacitor/core, @capacitor/android, @capacitor/cli)
  wrapping the existing Vite build. appId `com.vidora.app`, name
  Vexora, icon from existing `build/icon.png`, versionName 1.0.43.
- Mobile shell activates in the Capacitor app or at phone widths
  (<= 820px); desktop layout unchanged at desktop widths.
- Bottom tabs: Home, Templates, ＋ Create, Projects, Me.
- Mobile home: New project, AI tools row (same six as desktop),
  My projects, Templates feed. Templates tab: search + grid,
  Use template opens the editor. Projects: tap to continue.
- Me: same account/login (AuthDialog), plan, plans in PKR from Owner
  Panel config, JazzCash/Easypaisa/bank payment submission
  (same approval queue), Owner Panel for the owner.
- Mobile editor: back + title + Export, preview top, timeline,
  bottom tool rail (Edit/Audio/Text/Stickers/Effects/Transitions/
  Filters/Captions/Animation/Adjust/Media/Templates) opening the
  existing panels as sheets. Same store/engine/catalogs/tiles.
- Touch targets >= 44px, safe-area insets top/bottom.
- APK: `.github/workflows/build-apk.yml` (prepared copy at
  `~/workspace/build-apk.yml` for website upload) builds a debug-signed
  installable APK on ubuntu and uploads artifact
  `Vexora-Mobile-1.0.43.apk`. Debug signing now; Play Store release
  signing later. No Android SDK locally, so the workflow is the build
  path (honest label).

## Limits (labelled in app)
- Native FFmpeg export and offline AI engines (Vosk/Piper/MediaPipe)
  are desktop-only; mobile export uses the built-in web encoder.
- Accounts/plans/payments are the same local + Drive-config system;
  cross-device realtime sync still needs a server.
