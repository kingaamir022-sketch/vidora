# P31 — Feature flags: gradual rollout + kill switch (v1.0.49)

User approved 2026-12-31 ("ok") after Search Team note. CapCut-clone
surface unchanged — flags are under-the-hood + Owner Panel only.

## System (`src/lib/featureFlags.ts`)
- Registry: key, name, owner, expiry date, rolloutPercent
  (0/1/5/25/100 only), killSwitch, defaultEnabled.
- Deterministic bucket per persisted installId
  (`vexora.installId.v1`): FNV-1a + Murmur3 fmix, bucket in [0,100).
  Same install = same bucket forever; raising rollout only adds
  installs, never removes. `isEnabled = !killSwitch && bucket <
  rolloutPercent` (100% = everyone, 0% = nobody).
- Effective order: bundled defaults <- remote cache <- local Owner
  Panel overrides (local test wins on this install).

## Remote config without a new version
- `flags.json` in repo root, fetched on launch from
  `https://raw.githubusercontent.com/kingaamir022-sketch/vidora/main/flags.json`
  plus manual "Remote flags refresh karo" in Owner Panel → System.
- Schema-validated whole-file (bad step, duplicate key, missing
  owner/expiry = refused); last-good copy cached
  (`vexora.flagRemoteCache.v1`); offline/invalid falls back to cache,
  then bundled defaults. Nothing breaks offline.
- LIMIT (stated in UI): no push server, so a remote kill switch
  takes effect on next launch or manual refresh — not instantly on
  already-running apps. Local kill switch in Owner Panel is instant
  in-app.

## Owner Panel → System → Feature flags
- Per flag: name, ON/OFF on this PC, key, owner, expiry, this
  install's bucket, rollout select (0/1/5/25/100), kill switch
  toggle. Changes are local overrides, audit-logged
  (`flags.rollout`, `flags.kill.on/off`).
- Expired flags show a cleanup warning naming key/expiry/owner.
- "flags.json export karo" downloads the effective config to publish
  in the repo for everyone; "Local tabdeeliyan saaf karo" clears
  overrides back to remote/defaults.

## Proof gates (all 100% — nothing changes for users today)
- `ai-tools`: wired into `aiAllowed()` together with the v1.0.48
  owner AI kill switch; AI panels react via `vexora:flags` event.
- `passkey-unlock`: gates passkey button + setup section in
  AuthDialog (`useFlag`).
- `sbom-view`: gates Signed SBOM section body in Owner Panel System;
  kill switch hides it instantly with a plain notice (Playwright
  verified, restore after clearing overrides verified).

## Verification
- `src/test/v149-feature-flags.test.ts`: bucket determinism +
  distribution, rollout boundaries/monotonicity, kill precedence,
  installId persistence, bundled 100%, repo flags.json parse,
  invalid-config refusal, remote success/cache/bundled fallback,
  local override instant hide, aiAllowed gating, expiry, wiring.
- Playwright `audit/v149-audit.mjs`: Owner Panel flags at 1280/1920,
  all keys + bucket shown, kill switch hides SBOM + badge, restore,
  horizontal overflow 0, 0 page errors. Screenshots `audit/v149/`.
