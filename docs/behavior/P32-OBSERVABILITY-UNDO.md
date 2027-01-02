# P32 — Privacy-safe observability + undo-first (v1.0.50)

User approved 2027-01-02 ("kro") two Search Team software notes.
Locked list in order, checked after each item. CapCut surface: only
evidenced places changed (project delete flow on Home, project menu);
new surfaces are Owner Panel / Trash / version-history dialog, labelled.

## Item 1 — Observability with SLOs / error budget (`src/lib/observability.ts`)

- Local-first, no server: metrics live in `vexora.metrics.v1`
  (cap 500) on this device only. Nothing is sent anywhere; the owner
  may export a redacted JSON from Owner Panel → System → App health.
- Recorded: launch success + time (App), export success/failure +
  duration (export queue; user-cancel is not a failure), update
  success/failure (post-update health check), error counts by fixed
  class only (render/export/update/storage/network/unknown — never
  the message). Every event tagged app version + environment
  (desktop/mobile/web) + feature-flag state (registry keys only).
- Cardinality guard: kind/outcome/env/errorClass are fixed sets;
  free-form labels are coerced/dropped in `recordMetric`. No emails,
  names, file paths, project content or secrets can enter the store.
  `redactText`/`redactValue` strip emails, bearer/api tokens, long
  hex/base64, Windows/UNC/unix paths, URL paths/queries, phone runs;
  secret-looking object keys are dropped. Tested.
- SLOs (30-day rolling): launch 99%, export 98%, update 95%.
  Owner Panel health card shows SLI vs SLO, total/failures, error
  budget remaining, burn rate (observed ÷ allowed error rate),
  average duration, state ok/warning/exhausted/no-data.
- Budget exhausted → local banner in app + pre-agreed action text
  (freeze new features / pause rollout / hold next update). Alert is
  on symptom (budget burn), not on raw error count.
- LIMIT (stated in UI): single-device data only — fleet-wide SLOs
  need a server, which does not exist yet. Telemetry cost is zero
  (local, capped); privacy leak surface is the redacted export only.

## Item 2 — Undo-first, version history, soft-delete (`src/lib/projectTrash.ts`)

- Project Delete/Archive (Home project menu) is immediate and
  reversible — no "Are you sure" for a routine action. Labelled Undo
  toast ("Project … Trash mein gaya — 30 din mein Restore kar sakte
  hain", Undo button, 10 s). Editor undo (Ctrl+Z) already existed and
  is unchanged.
- Trash (Home → Trash button with count): soft-deleted projects,
  deleted date + days left, Restore, permanent delete only from
  Trash with specific two-step confirmation ("Pakka? Yeh wapas nahi
  ayega."). Retention 30 days stated in UI; after that purge
  hard-deletes the project AND its version history (soft-delete is
  not erasure — stated). Purge runs on store load; tested with fake
  clock.
- Version history (project menu → Version history): snapshot on
  save (deduped, at most one/minute unless clip count changes, cap
  last 20), list with time + clip/track counts + honest diff summary
  vs current (counts only, no fake line-diff). Restore creates a new
  current version; pre-restore state is snapshotted first, so restore
  itself is reversible and history is never destroyed.
- Irreversible actions keep specific confirmation and no undo is
  promised there: permanent delete from Trash, payment approval/
  refund and publish flows (unchanged), metrics clear in Owner Panel.
- Removed-record behaviour: a trashed project disappears from My
  projects/search/totals and appears only in Trash; Restore returns
  it with history intact.

## Verification

- Tests `src/test/v150-observability-undo.test.ts`: redaction,
  cardinality guard, budget math (ok/warning/exhausted/no-data,
  window expiry), trash/restore/permanent/purge (fake clock),
  version dedupe/cap/restore-reversible, wiring.
- Playwright `audit/v150-audit.mjs`: health card, trash, version
  history, undo toast screenshots 1280 + 1920 (`audit/v150/`),
  panels overflow 0.
- Version 1.0.50 everywhere; SBOM regenerated (715 components).
