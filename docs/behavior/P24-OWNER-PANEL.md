# P24 — Owner Panel (v1.0.42)

User spec 2026-12-14 (21 modules), plan approved same day.
Owner: kingaamir022@gmail.com, lifetime Ultra. Existing app not
rebuilt; panel connected to existing accounts/templates/plans.

## Architecture
- `src/lib/ownerPanel.ts` — single versioned owner store
  (localStorage `vexora.ownerPanel.v1`, in-memory fallback),
  Drive-sync-ready JSON export/import, behind functions so a real
  server can replace it later.
- `src/components/OwnerPanel.tsx` — 21 module screens, sidebar
  entry (owner/team) + account dialog path kept.
- Live config: home banners/sections/featured, template
  overrides + owner templates, help pages/FAQs, export limits,
  payment submission — app reads owner config and subscribes to
  changes, no new code needed for owner edits.

## Rules
- Permission check (`can`/`assertCan`) on every owner mutation;
  roles owner/admin/moderator/support with matrix.
- Backup snapshot before destructive ops; confirm before
  delete/restore/refund.
- Every button works on real local data; empty states honest.
- Server-only parts labelled "needs paid service": push
  notifications, true online presence, cross-device accounts and
  permission enforcement, automatic payment-gateway verification,
  cloud AI APIs, global analytics, server IP blocking.

## Checklist
See `docs/OWNER-PANEL-CHECKLIST.md` — all 21 modules with
working / partial / needs-paid-service status.
