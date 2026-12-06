# P5-TEMPLATES-NEW — 14 new templates + 12 row-less fixes (Phase 5)

- **Phase:** 5 (implementation target v1.0.20)
- **Reference behaviour:** CapCut Web editor Templates tab
  (FULL-WALKTHROUGH-2026-11-23.md; WEB-CHECK-2026-11-23.md §4):
  29 sections with "View all" and duration thumbnails — Editor's
  Picks, New Year, Logo reveal, Intro, Outro, Daily VLOG, Travel
  VLOG, Gaming, Fitness, Collage, Slideshow, Promo, Business 16:9,
  Course Promo, Student, Christmas, Christmas Promo, Business,
  Premium, Graduation, Lifestyle, TikTok, Aesthetic, Lyrics,
  Velocity, Friends, Memes, Effects, Celebrate, Fandom. **No names,
  counts, or durations are recorded for any individual template
  inside the Outro or Promo rows** — only the row names. Desktop
  editor Templates tab (screenshot 29; video v11): For you + category
  chips only — NO Outro or Promo rows on desktop (desktop wins on
  conflict, so Outro/Promo rows are Web-only evidence). Home
  Templates page (screenshots 05/06; videos v02, v17): search, 3
  dropdowns (Orientation / Clips / Duration), 17 chips, cards with
  view counts + clip counts (1–5), hover popup with duration, clip
  count, `Use template` + `Edit more` (◆ Pro). **"Use template" was
  never clicked in any CapCut recording** — slot behaviour is
  ASSUMED. All Vidora template names, layouts and placeholder
  content are ORIGINAL.
- **Where it lives:** `src/data/templates.json` (flat array);
  `src/lib/templates.ts` (`TEMPLATE_CATALOG`,
  `applyTemplate`/`applyTemplateWithSlots`,
  `assertTemplateReferences`); `src/components/TemplatesPanel.tsx`
  (nav `TEMPLATE_NAV`, slot pickers in the expanded card).

## 1. Row-less fixes (12 templates — data, after the code change)

Code first: add 7 rows to `TEMPLATE_ROWS` (`src/lib/catalog.ts`)
+ `TEMPLATE_NAV` (`src/components/TemplatesPanel.tsx`): **Outro,
Promo, Gaming, Fitness, Business, Christmas, Celebration**.
Then data:

| id | Name | Category | New rows |
|---|---|---|---|
| thanks-outro | Thanks Outro | Outro | Outro |
| subscribe-outro | Subscribe Outro | Outro | Outro |
| next-video-outro | Next Video Outro | Outro | Outro |
| credits-outro | Credits Outro | Outro | Outro |
| wave-outro | Wave Outro | Outro | Outro |
| see-you-outro | See You Outro | Outro | Outro |
| flash-sale | Flash Sale | Promo | Promo |
| brand-story | Brand Story | Promo | Promo |
| event-invite | Event Invite | Promo | Promo |
| app-promo | App Promo | Promo | Promo |
| launch-teaser | Launch Teaser | Promo | Promo |
| coupon-promo | Coupon Promo | Promo | Promo |
| product-launch | Product Launch | Promo | Pro, Promo (append Promo to existing `['Pro']`) |

After the fix: zero templates with empty `rows` (assert in
`src/test/v120-templates.test.ts`).

## 2. New templates (14 → 60 total)

Every template: data-only — new id + items referencing EXISTING
preset/sticker/background ids only (loader +
`assertTemplateReferences` enforce validity at import) + 0–1 slot
(keep the 1-slot-per-template pattern; a slot only where the
template is a media vehicle). Template `category` is a free string
(loader `reqString` only) — new categories are data-only. All 14:
`pro: false`, `featured: false` (Featured is a curated set; no
evidence any new template is Pro). Ratio/duration follow the kind
(16:9 for landscape kinds, 9:16 for vertical kinds).

| # | id | Name | Category | Rows | Ratio | Dur. | Slot | Items (kind sketch) |
|---|---|---|---|---|---|---|---|---|
| 1 | logo-reveal-spin | Logo Reveal Spin | Logo | Intro | 16:9 | 5 s | — | Background + text (logo title, pop in) + sticker accent |
| 2 | logo-reveal-glow | Logo Reveal Glow | Logo | Intro | 16:9 | 6 s | — | Background + text (glow preset) + sticker accent |
| 3 | gaming-intro | Gaming Intro | Gaming | Gaming | 16:9 | 6 s | — | Background + text (bold title) + sticker |
| 4 | victory-screen | Victory Screen | Gaming | Gaming | 16:9 | 8 s | — | Background + text (victory title) + sticker |
| 5 | workout-countdown | Workout Countdown | Fitness | Fitness | 9:16 | 7 s | — | Background + text (countdown style) |
| 6 | fitness-challenge | Fitness Challenge | Fitness | Fitness | 9:16 | 8 s | main "Workout clip" | Slot + text overlay |
| 7 | business-pitch | Business Pitch | Business | Business | 16:9 | 10 s | story "Pitch clip" | Slot + text overlays |
| 8 | team-intro | Team Intro | Business | Business | 16:9 | 8 s | — | Background + text (team title) |
| 9 | photo-collage | Photo Collage | Social | Daily life | 16:9 | 8 s | main "Photo clip" | Slot + text + sticker |
| 10 | memory-slideshow | Memory Slideshow | Vlog | Daily life | 16:9 | 10 s | main "Memory clip" | Slot + text overlay |
| 11 | graduation-day | Graduation Day | School | School life | 16:9 | 8 s | — | Background + text (congrats title) + sticker |
| 12 | christmas-greeting | Christmas Greeting | Christmas | Christmas | 16:9 | 6 s | — | Background + text (seasonal title) + sticker |
| 13 | birthday-bash | Birthday Bash | Celebration | Celebration | 9:16 | 7 s | — | Background + text (party title) + sticker |
| 14 | friends-forever | Friends Forever | Social | Daily life | 9:16 | 7 s | main "Friends clip" | Slot + text overlay |

New categories (data-only): Logo, Gaming, Fitness, Business,
Christmas, Celebration. (Collage/Slideshow use existing Social/Vlog;
Graduation Day uses School; Friends Forever uses Social.)

## 3. What "done" means

- All 14 new templates load; zero templates with empty `rows`;
  every new row resolves against `TEMPLATE_ROWS`/`TEMPLATE_NAV`.
- Every new template builds a valid project via "Use template"
  (new project, correct ratio, tracks split Video 1 / Text 1 /
  Stickers 1 as designed); slots fill from chosen media (video:
  min(slot, media duration); image/gif: slot duration); unfilled
  slots become "▶ `<label>`" placeholders.
- The 12 fixed templates appear under their Outro/Promo rows in
  the panel (not only via For you / Search / Favorites).
- `assertTemplateReferences` passes (no dangling preset/sticker/
  background ids); template `motion`/`animationIn` values are valid
  (the loader does not validate them — the verify script must).

## 4. How it is tested

- Unit: `src/test/v120-templates.test.ts` (loader accepts all 14;
  zero empty `rows`; every new row resolves; every new template
  builds a valid project; references valid).
- Playwright `audit/capcut-fix/v120/verify.mjs` at 5 sizes, 0 page
  errors: every new template card renders + "Use template" builds
  the project + slot fill works for at least one slotted template;
  Outro/Promo rows list their 6 templates each.
- Re-run v117 + v118 + v119 verifies (no regressions).

## Status

RESEARCH (Phase 5) — not implemented. Counts today (v1.0.19): 46
templates in 14 categories; 12 row-less (6 Outro + 6 Promo).
View counts: CapCut cards show view counts; Vidora has no
view-count backend — INTENTIONAL-DIFF, no invented counts.
