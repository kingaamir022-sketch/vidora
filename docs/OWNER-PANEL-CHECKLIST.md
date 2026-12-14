# Owner Panel checklist — v1.0.42

Owner: Muhammad Aamir (kingaamir022@gmail.com), lifetime Ultra.
Data store: local owner store (localStorage, Drive-sync-ready JSON
export/import). No rented server — items that truly need one are
labelled honestly instead of faked.

| # | Module | Status | Notes |
|---|--------|--------|-------|
| 1 | Dashboard | Working (local) | Real local records; online count is local-session based — true cross-device presence needs a paid server. |
| 2 | Users | Working (local) | Local accounts on this PC; cross-device user management needs a paid server. |
| 3 | Team and roles | Working (local) | Permission matrix enforced in app logic on every owner action; server-side enforcement needs a paid server. |
| 4 | Templates | Working | Upload/edit/hide/schedule/featured/trending/free-premium/categories; gallery reads config live. |
| 5 | Media library | Working | Owner add/hide/feature across music/SFX/stickers/filters/effects/transitions/fonts/stock. |
| 6 | Home screen | Working | Banners, section order/enable, featured — home reads config live. |
| 7 | Plans | Working | PKR prices, trial, coupons, discounts, premium features. |
| 8 | Payments | Working (manual approval) | Easypaisa/JazzCash/bank screenshot approval queue, refunds, invoices, renewals/expiry. Automatic gateway verification needs a paid payment service. |
| 9 | Limits | Working | Upload size, video length, export quality, daily exports, storage, AI credits enforced in app. |
| 10 | Exports and storage | Working (local) | Queue/history, failed + retry, cleanup, auto-delete setting. |
| 11 | AI tools | Working (local) | On/off, masked API keys stored locally, usage/cost limits. Cloud AI itself needs paid APIs. |
| 12 | Moderation | Working (local) | Reports, flagged content, bans, appeals. |
| 13 | Notifications | Partial — needs paid service for push | In-app working; email via mailto/queue; push notifications need a paid server/push service. |
| 14 | Support | Working (local) | Tickets, replies, feedback, FAQs shown in Help. |
| 15 | Marketing | Working (local) | Referral codes, promo codes, ads on/off. |
| 16 | Analytics | Working (local scope) | From local event log; global analytics needs a paid server. |
| 17 | Pages | Working | Privacy, terms, about, contact editable and shown in app. |
| 18 | Settings | Working | Name, logo, colors, theme, watermark, languages, maintenance, force update, feature switches. |
| 19 | Security | Working (local) | TOTP 2-step, login history, activity log, blocked-IP list (local), masked API keys. Server IP blocking needs a paid server. |
| 20 | System | Working (local) | Backup/restore with confirm, error logs, local/Drive health. |
| 21 | Reports | Working | Daily/monthly/custom; PDF via print, Excel via CSV export. |

Rules honoured: permission check on every owner action, changes
apply live without new code, no fake buttons, automatic backup
snapshot before destructive operations, confirm before
delete/restore.
