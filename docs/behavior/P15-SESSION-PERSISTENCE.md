# P15 — Session persistence (v1.0.31)

## User report (2026-12-10)

"jab bi app ko band karky dubhara chala ta hon phir login balky singup
krna padta hy" — every close + reopen forced a fresh login/signup.

## Root cause

The desktop app serves its own build over a tiny localhost HTTP server
(`electron/main.cjs`). It listened on a RANDOM port (`listen(0)`), so
every launch was a NEW origin (`http://127.0.0.1:<random-port>`).
`localStorage` is scoped per origin, so every restart threw away ALL
localStorage data — accounts (`vidora.accounts.v1`), session
(`vidora.session.v1`), projects, settings. `Dashboard` did try to
restore the session on mount (`currentUser()`), but there was nothing
left to restore. The login code itself was correct; the storage under
it was wiped by the changing origin.

## Fix (two layers)

1. **Fixed port** — the server now pins the first free port of
   17843–17845 (falls back to a random port only if all three are
   busy). The origin is stable, so localStorage survives restarts.
   Side benefit: projects and settings persistence shared the same
   wipe and are fixed by this too.
2. **Electron userData file store** — accounts + session ALSO live in
   `auth-store.json` under `app.getPath('userData')`, reached through a
   narrow preload bridge (`vidoraDesktop.authStore`, IPC
   `vidora:auth-store-get` / `vidora:auth-store-set`). Only the four
   `vidora.*` auth keys travel here. The renderer hydrates an
   in-memory cache from the bridge at startup (localStorage data is
   migrated into the file on first run) and every write updates the
   cache + the bridge. The login therefore survives even if the port
   ever has to change.

## Session shape

- Was: the bare email string. Now: `{email, createdAt, expiresAt}`
  with a 90-day expiry (`SESSION_TTL_MS`). Legacy bare-email values
  still restore and are rewritten in the new format once.
- Expired or corrupt session → signed out, login screen. Never a
  fresh signup: the account still exists, so login is the way back.
- Sign out clears the session at once; writes are chained
  (`flushAuthStore()`) so a quit right after sign-out cannot
  resurrect the session.
- "Remember me" is default-on: the session persists until sign-out
  or its 90-day expiry. No password is ever stored — accounts keep
  salted SHA-256 hashes only.

## Launch flow

`src/main.tsx` hydrates before first paint (2 s cap — a stuck store
can never block launch). `Dashboard` re-reads the session after
hydration and shows "Signing you in…" while waiting, so a signed-in
user never flashes "Sign in". Sign out: button under the account card
on Home, plus the existing Log out inside the account dialog.

## Tests

`src/test/v131-session-persistence.test.ts` (8 tests) — restart
simulation by dropping the hydrated cache and re-hydrating from the
bridge; expiry, corruption, legacy format, no-password-persisted,
sign-out, version pins. Playwright verify in
`audit/capcut-fix/v131/verify.mjs` — sign up, reload, still signed in.

## Honest limits

- Accounts are still local to one PC (no server); the owner account
  persists like any other, with lifetime Ultra resolved by email.
- If all three fixed ports are busy, the app falls back to a random
  port — localStorage would wipe again for that launch, but the
  userData file store still restores the login.
