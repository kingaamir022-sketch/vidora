# P13 — CapCut-style login + visible owner tools (v1.0.32)

Trigger: user order 2026-12-10 — "ur kya is mein owner wala tool nhi hy kya ur login sab capcut mein jasy hy wsy hi karna"
(is there no owner tool, and login must be exactly like CapCut).

## What was wrong

- Owner tools existed (since v1.0.25) but were buried inside the login
  dialog, visible only when already signed in as owner. There was no
  sidebar entry and no owner badge anywhere else, so the user could
  not find them.
- The login screen was a bare email/password form with three tabs. It
  did not look or flow like CapCut's sign-in at all.

## Owner tools now (v1.0.32)

- `src/components/OwnerPanel.tsx` — the owner panel as a proper
  component: owner account info (Muhammad Aamir, kingaamir022@gmail.com,
  ULTRA · Lifetime), grant form (email + Pro/Ultra + days, empty =
  lifetime), generated access key + Drive registry entry, Drive grants
  registry URL, list of grants made on this PC, and a link to template
  upload. It reuses the `auth.ts` grant functions; no crypto was
  re-implemented.
- Dashboard sidebar, Management section: an **Owner** entry with a
  teal **OWNER** badge, visible only when signed in as owner
  (`data-testid="sidebar-owner-entry"`). It opens the Owner Panel in
  the main area.
- The account area shows an **OWNER** badge next to the owner's email.
  When not signed in as owner it shows a hint: "Owner? Sign in with
  the owner account to open Owner tools →", which opens the login
  dialog.
- The same panel still renders inside the account dialog for the
  signed-in owner, so the old path keeps working. Nothing about
  grants, keys, or the Drive registry changed.

## CapCut-style login now (v1.0.32)

`src/components/AuthDialog.tsx` is a method picker first, like
CapCut's login card. Methods in CapCut's order:

1. Continue with Google — coming soon
2. Continue with TikTok — coming soon
3. Continue with Facebook — coming soon
4. Continue with Apple — coming soon
5. Continue with email — works (existing local accounts)
6. Continue with phone — works locally, demo code shown in-app
7. Sign in with QR code — works same-PC via pairing code

Tapping a method opens its form (email / phone / QR). The signup
tab is still the email form; after signing up, a phone can be linked
from the signed-in account area, and a pairing code can be approved
there too.

## Honest limits (shown in the UI itself, not hidden in docs)

- **Social sign-in (Google / TikTok / Facebook / Apple) does NOT
  work yet.** OAuth needs a server; Drive-as-server cannot do it.
  The buttons are labelled "Coming soon" and tapping one says so
  ("<name> sign-in needs a server — coming soon"). No OAuth
  redirect or popup is ever attempted. Nothing is faked.
- **Phone sign-in is local-only.** There is no SMS server, so the
  6-digit code is shown inside the app and labelled "Demo code — no
  SMS server yet". Codes live only in memory (never persisted),
  expire after 10 minutes, cannot be reused, and sign in ONLY an
  account that already linked that phone on this PC
  (`requestPhoneCode` / `verifyPhoneCode` / `loginWithPhone` /
  `linkPhoneToAccount` in `src/lib/auth.ts`). A phone cannot link to
  two accounts.
- **QR sign-in across devices does NOT work yet.** A second device
  could approve a pairing code only through a server. What works on
  this PC: the QR screen shows a pairing code (`XXXX-XXXX`, 10-minute
  expiry); a signed-in account approves it from its account area
  (`approvePairing`); the QR screen polls the same local store and
  signs in as that account (`completePairingLogin`). The dialog says
  this plainly. No fake scan is ever shown.
- **Accounts still stay on this PC** (v1.0.25 design, zero budget).
  The owner grant flow (signed keys + Drive registry) is unchanged.
- **Session persistence (v1.0.31) is untouched**: `SESSION_KEY`
  (`vidora.session.v1`) and the 90-day session are unchanged;
  `src/test/v131-session-persistence.test.ts` still passes unmodified
  (only its version-pin assertions moved to 1.0.32 with the rest).

## CapCut evidence — what is verified and what is assumed

- There is **no dedicated CapCut Desktop login screenshot** in
  `docs/reference/capcut` (checked `02-home-terms-dialog.png`,
  `05-templates-grid.png`, `WEB-CHECK-2026-11-25.md`,
  `WEB-CHECK-2026-11-23.md`, `WEB-CHECK-2026-11-22.md`).
- The only recorded evidence is `WEB-CHECK-2026-11-23` §3: the user
  logged in via "the secure login card ('Continue with email', saved
  CapCut login)". So "Continue with email" as a named method is
  verified; the full method list and its order are **ASSUMED** from
  CapCut Web's sign-in order (Google, TikTok, Facebook, Apple, email,
  phone) with QR as the desktop tab — not screenshot-verified against
  CapCut Desktop. If the user supplies a desktop login screenshot,
  the order/layout must be re-checked against it.
- PARITY.md M-AUTH records this as ASSUMED, not MATCH.

## Tests

- New `src/test/v132-owner-login.test.ts` (13 tests): phone-code
  sign-in (linked phone, wrong/unknown/unlinked rejection, no reuse,
  one phone per account, short numbers), QR pairing (create →
  approve → complete, approval requires a signed-in account, wrong
  code / expired request), session-persistence keys unchanged, owner
  panel + sidebar entry + badge + hint present in source, dialog
  still shows the owner panel, method order, social-note honesty,
  phone demo-code labelling, QR limit text, version pins on 1.0.32.
- Playwright verify `audit/capcut-fix/v132/verify.mjs`: login method
  list, phone screen with demo code, QR screen with pairing code,
  owner signup → sidebar Owner entry + badge → Owner Panel, at
  1920×1080.
