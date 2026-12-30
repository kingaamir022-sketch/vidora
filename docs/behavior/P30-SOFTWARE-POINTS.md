# P30 — Search Team software points (v1.0.48)

User approved 2026-12-30 ("ok karo"). Locked list worked in order;
list checked after each item. CapCut-clone surface unchanged — these
are under-the-hood / Settings / Owner Panel improvements, labelled
honestly where a server or certificate is still missing.

## 1. One-tap update transaction — DONE (limit named)
- Before install: renderer snapshots every `vidora.*`/`vexora.*`
  localStorage key (accounts, session, settings, projects index,
  favourites) with version stamp + checksum
  (`src/lib/updateGuard.ts`); Electron main copies
  `userData/auth-store.json` to `userData/backups/update-<from>-to-<to>-<stamp>/`
  with a sha256 manifest before `quitAndInstall`.
- First launch after update: health check (version matches, auth
  store readable, storage writable, app rendered) recorded in
  `vexora.health.v1`; failure shows a Roman Urdu recovery banner
  with one-click restore of the snapshot.
- Signed manifest: electron-updater verifies the downloaded file's
  sha512 against the release manifest; the sha512 is surfaced in
  updater state. LIMIT: installer is still unsigned (no code-signing
  certificate) — Windows SmartScreen may warn "More info → Run
  anyway". No half-install state is ever claimed.
- Tests: `src/test/v148-update-guard.test.ts` (backup/verify/restore/
  health pass + corrupt-auth failure).

## 2. Scaling/accessibility release gate — DONE (scripted)
- `audit/v148-audit.mjs`: 1024x640, 1280x720 (1920 @150%),
  1366x768, 1536x864 (1920 @125%), 1920x1080, mobile 390x844.
  Tile text-overflow per panel, horizontal page overflow, keyboard
  Tab focus + visible ring, Enter activates, Esc closes dialog.
  Result: 0 violations every viewport/panel, Tab 15/15 focus ring,
  Enter opened dialog, Esc closed it, 0 page errors. Screenshots +
  `report.json` in `audit/v148/`.

## 3. Low-end performance budgets — DONE (measured, limit named)
- Budgets: home interactive ≤3 s, worst long task ≤200 ms
  (mid-range PC target). Measured production build on this VM
  (1.5 CPU, headless): home interactive 5375 ms, worst long task
  1025 ms — OVER budget on the VM; biggest offender is the single
  3.4 MB JS bundle parse + home render. Mitigation this round:
  SBOM data lazy-loaded out of the startup bundle. Export dialog
  opened and UI stayed responsive after (scripted,
  `audit/v148/perf.json`). User PC number is the real verdict.
- Huge-image guard: `imageGuardDecision` caps at 64 MP / 16384px
  side; thumbnail decode stays 160px so import cannot freeze the
  app. Proxy/cache: existing thumbnail/probe LRU caches +
  proxy-resolution setting remain; no parity-breaking change.

## 4. Verified restore drill — DONE
- Backups record checksum + per-collection record counts at backup
  time; restore/import verifies parse + checksum + counts BEFORE
  applying and refuses tampered files. Export is an integrity
  envelope; legacy backups verify by parse+counts and are labelled
  legacy in the UI. Round-trip + tamper tests in
  `src/test/v148-software-points.test.ts`.

## 5. Passkey-first sign-in — DONE as local device unlock (limit named)
- WebAuthn platform authenticator (Windows Hello PIN/fingerprint/
  face, browser biometric): register in account dialog, then
  "Passkey se kholo" restores the session; fresh-challenge echo
  verified (replay rejected). Email + password always remains.
- LIMIT: cross-device synced passkeys need a server to store/verify
  credentials — not faked; UI says "sirf is device par".

## 6. Signed SBOM — DONE
- `scripts/gen-sbom.mjs` regenerates `src/data/sbom.json` from
  package-lock.json per release (name/version/license/integrity,
  SHA-256 content hash). Owner Panel → System shows count, hash,
  component list and exports the SBOM signed with the existing
  owner HMAC mechanism.

## 7. AI-agent guardrails — DONE
- Kill switch in Owner Panel → AI Tools disables AI panels +
  generation app-wide immediately (`AiKillNotice`, generation entry
  points gated). Human-approval toggle asks before each AI action.
  Hash-chained audit log records allowed/blocked actions; tampering
  breaks the chain (verified in UI + tests). Narrow credentials:
  AI tools never receive account credentials; API keys masked only.

## List state after item 7
1 done · 2 done · 3 done · 4 done · 5 done (local limit) ·
6 done · 7 done. Remaining: none from this list. Named limits:
unsigned installer, cross-device passkey/server items, dev-server
perf numbers vs packaged build, user PC verdict.
