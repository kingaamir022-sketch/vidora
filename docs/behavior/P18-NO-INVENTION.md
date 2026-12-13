# P18 — No-invention round (v1.0.36)

Date: 2026-12-13. Rule applied (user): **nothing invented/guessed; only a
complete CapCut clone** — name (Vexora) and logo are the only standing
originals. Every surface that was guessed instead of evidenced was
inventoried, checked against evidence, then aligned, removed, or left
explicitly marked **NEEDS USER SCREENSHOT** / **user decision**. Nothing in
this round was promoted to "verified" on guesswork.

Source audits (read-only, in `audit/capcut-fix/v136/`):

- `INVENTORY.md` — ASSUMED/invented inventory of v1.0.35.
- `EVIDENCE-WEB.md` — official CapCut help / live-page evidence hunt for the
  surfaces never observed in the user's videos (Settings, login, Export,
  Audio, fonts, plans). Anything not found is marked NOT FOUND there.
- `INVENTED-UI.md` — invented buttons/sections/wording audit of `src/`.

## Inventory summary

**120 grouped inventory items: A = 36, B = 36, C = 48.**

- **A (36)** — evidence may already exist in `docs/reference/capcut/`
  (30 desktop screenshots, 322 video frames, CapCut Web checks). The slot
  may be settleable by re-reading frames; the part never extracted is
  invented until checked frame-by-frame.
- **B (36)** — evidence may exist on official CapCut Web/help. A Web/help
  match still does not prove the desktop layout.
- **C (48)** — no evidence likely: NEEDS USER SCREENSHOT, user decision,
  server, or remove (each row says which).

Each row groups sub-items sharing one evidence question, so individual
invented labels/tiles/strings are far more numerous — catalogs alone are
thousands of tiles (4,407 templates). Raw grep at inventory time:
`docs/PARITY.md` 99 matching lines, behaviour cards 323 lines (129/165
cards), `src/` 142 lines. PARITY then read 102 rows = 86 MATCH +
16 INTENTIONAL-DIFF + 0 ASSUMED, with the ASSUMED items folded inside
MATCH rows — that overstated certainty and is corrected below and in
`docs/PARITY.md`.

`INVENTED-UI.md` separately counted **87 rows** (84 invented/flagged +
3 keep-as-original): A extra buttons/sections/panels 33, B invented
wording 20, C demo/placeholder/fake/coming-soon 14, D owner/admin visible
5, E HelpCenter copy 5, F template names/categories/scene content 7,
G keep (legal originals) 3. By recommendation: remove ≈38,
NEEDS USER SCREENSHOT ≈26, align to evidence label ≈12, keep as
original ≈8.

## Evidence found (EVIDENCE-WEB.md) and rebuilds

### Settings — rebuilt to evidenced tabs/rows only

Official help confirms tab names **General** (> Language, restart if
prompted), **Draft** (> Clear Cache, trash icon next to Cache Size),
**Performance** (> Proxy; Hardware-accelerated encoding/decoding, then
Save + restart) and **Version** (> Check for updates). No source lists
the full tab set or its order; **Edit** (Image duration) is third-party
only; one official article says Settings > About > Check for Updates
(conflict, likely stale). Theme / Input preferences / Automatic updates
come from the repo Web walkthrough + updates popup.

v1.0.36 `SettingsDialog.tsx`: tabs **General / Draft / Performance /
Version / Shortcuts** (Shortcuts = the evidenced shortcuts panel, shown
read-only). Removed invented UI: Project tab (default frame
rate/resolution, autosave interval, cache limit), Preview quality/mode,
Proxy resolution, Auto-render, audio-buffer control, old hardware
wording, Reset all / Done footer, explanatory notes. Performance edits
apply on **Save** (official flow). Tab order and exact window layout
remain **NEEDS USER SCREENSHOT**.

### Login / Plans — official order, Apple and phone removed

Official live sign-in page (fetched 2026-12-13): "Welcome to CapCut" /
"Sign up to unlock all features", then **Continue with Google, Continue
with email, Continue with TikTok, Continue with Facebook, Continue with
CapCut Mobile**. Official help: desktop methods QR code / Facebook /
Google / TikTok; "CapCut PC does not support phone number login";
"CapCut Web does not support Apple ID or phone number login". Exact
desktop button order/wording and desktop email: NOT FOUND.

v1.0.36 `AuthDialog.tsx`: Google → email → TikTok → Facebook → QR code
(official web order; desktop order NEEDS USER SCREENSHOT). **Apple and
phone sign-in removed** (including the phone demo code). Email
login/signup stays (user-ordered local accounts; "Continue with email"
is web-verified). Social buttons stay honest "needs a server"; QR stays
honest same-PC pairing. Plans now show the official pricing display
(capcut.com/pricing, fetched 2026-12-13): **Free $0, Pro $19.99/month,
Ultra $79/month, Team $12.49/month per seat**, with the official feature
lines (1200 / 8645 monthly AI credits, all premium templates, 1 TB of
space storage, …). Display only — no payment server, Join Pro / Unlock
say so. Yearly display and PKR prices: NOT FOUND (Rs200 promo in the
user's videos is regional promo pricing, not a plan list).

### Export — evidenced desktop fields, invented kinds removed

Official help/resource + dated third-party (8.5.0): Export dialog with
cover, title, destination, **Resolution** (up to 4K), **Frame rate**
(up to 60fps; 24/25/30/50/60 third-party), **Bit rate**
(Lower/Recommended/Higher/Custom + Kbps), **Codec** (H.264 / HEVC
(H.265)), **Format** (MP4/MOV), **Export audio** checkbox with audio
format (MP3/WAV/FLAC; AAC in one resource variant — conflict), Export
button; then TikTok/YouTube share. Exact field order, resolution label
list and destination/name labels: NOT FOUND. "Run a copyright check" is
evidenced but omitted — there is no checker behind it.

v1.0.36 `ExportPanel.tsx`: exactly those fields. Removed invented UI:
export queue list, review comments / `.vidora` review package,
presentation page, social caption flow, Web quality tiers, "More export
kinds" (GIF / frames / cover). The internal queue still runs the export;
it is not shown as a CapCut surface. `ExportMenu.tsx` now has only the
evidenced **Export** entry — Share for review / Share as presentation /
Share on social / disabled Free Schedule removed (local-file mechanics
had no desktop evidence; social/scheduling need connected accounts and
a server). Timeline range-export entries were neutralised to the
evidenced **Export** label (Download clip / Download track / Export
project (whole timeline) removed as invented labels; the range function
itself is unchanged).

### Audio — Music / Sound effects only

Official: desktop **Audio > Music** and **Sound effects** tabs;
inspector Audio > Basic (Loudness normalization, Noise reduction, Vocal
isolation, Enhance voice). Full desktop sub-tab list, categories and
search label: NOT FOUND (Web structure is Categories/View all/
Recommended/Favorites).

v1.0.36 `AudioPanel.tsx`: Music / Sound effects with Favorites,
Categories + View all, Recommended (Web-evidenced structure, desktop
contents NEEDS USER SCREENSHOT). Removed invented sections: AI music,
AI sound effects, Your imported audio, Tools (beat markers / mixer).
Track content stays original in the slot (legal exception below).

### Fonts — flat list, Commercial Use, My Favorites

Official desktop help: Text font gallery with search, **"Commercial
Use"** filter, **"My Favorites"** section. Desktop category list, full
font list and default font: NOT FOUND (the Recently Used / Serif /
Sans-Serif / Display / Handwriting list found online is low-quality
inference — not used).

v1.0.36: Text tab font gallery = search + Commercial Use + My
Favorites, flat list. PropertiesPanel font dropdown is now flat too —
invented Sans/Serif/Mono/Display/Handwriting groupings removed, with a
"My Favorites" group (same storage key as the Text tab) and a
Commercial Use note (all 40 shipped families are open-license). The
families themselves are originals in the slot.

### Invented extras removed (verified in code)

- Apple + phone sign-in and the phone demo code; fake plan feature
  lists/prices replaced by the official pricing display.
- Settings Project tab and invented Performance/Project controls (above).
- Export queue UI, `.vidora` review package, presentation page, social
  caption flow, "More export kinds", review/presentation/social menu
  entries, disabled Free Schedule, invented range-export labels.
- Audio AI music / AI sound effects / Your imported audio / Tools
  sections; "Synthesized in your browser" section copy.
- Font category groupings (Text gallery + PropertiesPanel dropdown).
- Fake model versions and notifications (e.g. "Video 2.5", "Image 2.0",
  "Voice 1.5", "Video Mini", "Creator Week", "free all week" promos,
  "Try Vexora Voice / Marketing Studio" cards, More-tools subtitle).
- "Included in this build — nothing is charged" wording everywhere in
  `src/` (Pro badges now say Join Pro / Pro feature).
- Template labelled placeholder clips ("▶ label" → plain slot label)
  and the non-owner "Sign in as owner" fallback screen.
- HelpCenter internal release-notes/installer claims; Help topics
  aligned to the new Export/login reality; honest "What's new in
  v1.0.36" added.

Still present and **not** claimed as CapCut (see conflicts): Scopes,
Cleanup/Lens correction rows, tagline "Create. Cut. Shine.", honest
"local generation / no credits / Vexora Originals" labels, Spaces
`.vidora` backup, owner identity lines, sticker/filter/effect/template
nav rows beyond the evidenced sets, British "colour" copy. These are
either user-ordered, honest-label exceptions awaiting the user's
decision, or screenshot-pending — they are listed, not silently kept as
MATCH.

## Conflicts needing user decision

1. **Originals-in-slots legal exception vs nothing-invented.** CapCut's
   effect/transition/sticker/filter/template artwork, music, fonts,
   avatar photos and template videos are copyrighted/proprietary; a
   literal 1:1 copy is not legally shippable. All of it is currently
   original content in CapCut-shaped slots (4,407 templates, 152
   effects, 95 transitions, 39 filters/LUTs, 83 stickers, 78 text
   presets, 40 fonts, music/SFX/AI libraries, 24 avatars, …), including
   per-tile Pro attribution, which is unprovable in principle for
   original tiles. Either originals-in-the-same-slot stay as a named
   exception, or those catalogs must be removed/replaced. A screenshot
   can settle slot/order only, never content.
2. **Owner / accounts / templates vs nothing-invented.** Owner Panel,
   sidebar Owner entry/OWNER badge, grant Pro/Ultra by email, HMAC
   access keys, Drive grants registry, owner template upload, local
   accounts, Plans gating and the "7 videos per effect" template volume
   were explicit earlier user orders; none has a CapCut counterpart.
   Removing them reverses those orders — keep as named exceptions or
   remove, on the user's say-so. Owner identity shown to non-owners
   (footer/Help/template credit) is part of this decision.
3. **Honest labels vs nothing-invented.** "Local generation · no
   credits", "Vexora Originals", "on-device / not ML / approximation",
   "needs a server — coming soon" and similar lines are truthful but
   not CapCut wording. Keep honest labels as an exception, or remove
   the lines (the content/engines stay original/local either way).
   Dead/coming-soon buttons (social sign-in) are the sharp end of this.
4. **Server-blocked surfaces.** Social OAuth, cross-device QR, SMS,
   cloud sync, real AI generation/ML engines, payments and direct
   social posting cannot be made CapCut without a server/budget.
   Screenshot settles UI only, never engine equivalence.

## NEEDS USER SCREENSHOT

One desktop CapCut session; capture each screen fully (scroll where
noted). Until captured, these stay NEEDS-SCREENSHOT in PARITY — not
MATCH, not ASSUMED-as-verified.

1. **Settings window, all tabs** — open Settings (gear and/or Menu >
   Settings); screenshot every tab top-to-bottom (General, Draft, Edit
   if present, Performance, Version/About, any others), including tab
   order, every row label/option/default, and Save/Cancel buttons.
   Settles: tab set+order, About vs Version, Theme on desktop, proxy
   options, draft save location label, auto-delete cache wording.
2. **Sign in screen** — click Sign in (top-left/sidebar); screenshot the
   method list exactly as shown (order + button wording), then each
   method's screen (Google/TikTok/Facebook/QR, and email if present).
   Settles: desktop order/wording, desktop email yes/no.
3. **Export dialog** — click Export on a project; screenshot the whole
   dialog scrolled, every dropdown opened (Resolution, Frame rate,
   Bit rate, Codec, Format, Export audio formats), cover/title/
   destination area, and the screen after Export (share tabs).
   Settles: field order, resolution labels, destination/name/size
   labels, Video/Audio/Image tabs vs Export audio checkbox.
4. **Audio tab** — editor left rail > Audio; screenshot Music and Sound
   effects, each scrolled (search label, chips, Categories/View all,
   Recommended, Favorites, any other sub-tabs), plus the Voiceover
   recorder opened. Settles: desktop sub-tab list/order, categories,
   track row layout, recorder controls.
5. **Text / font gallery** — Text tab with a text clip selected; open
   the font dropdown/gallery and screenshot it scrolled (search,
   Commercial Use, My Favorites, any category tabs in order, default
   font), plus Animation In/Out/Combo/Loop grids. Settles: font
   categories/order/default, animation grid contents.
6. **Menu** — editor Menu dropdown and "…" menu, fully open; also Home
   sidebar/top-bar menus. Settles: menu contents/order (Feature usage,
   Task bar, Sidebar, Help, Settings, Check for updates placement).
7. **Help Center** — Help > Help Center (and What's new / About /
   Feedback if present), each screen. Settles: in-app help structure
   and copy.
8. **CF-143 hover tooltips** — timeline toolbar: hover each of the two
   `✦23` icons and screenshot the tooltip text for both. Settles what
   the two unidentified icons do; they stay unimplemented until then.
9. **Use-template flow** — Templates > pick a template > Use template;
   screenshot every step (slot/clip replace screens, "Clip to be
   replaced", empty-slot behaviour, filter dropdown option values for
   Orientation/Clips/Duration). Settles slot flow + filter values.
10. **Captions generate** — Captions tab > Auto captions; screenshot
    language dropdown opened, Generate flow, resulting caption track,
    style apply, and Auto lyrics. Settles languages/limits/style scope.
11. **Text-animation previews (recording, not stills)** — short screen
    recording applying text Animation In/Out/Combo/Loop presets (and
    clip animations/transitions) so exact motion/duration/stagger can
    be matched. A still screenshot cannot settle motion.
12. **Per-tile Pro** — zoomed screenshots where ◆ Pro diamonds and tile
    names are both legible (Stickers, Effects, Filters, Templates,
    Text), row by row. Settles attribution for named CapCut tiles;
    original Vexora tiles remain a user decision (conflict 1).

Also useful in the same session: apply one effect/filter/transition and
show timeline + inspector (segment length/track/intensity), Uniform
scale OFF, Adjust Color wheel + Mask sub-tabs opened, AI avatar
Add-speech step, first-launch dialogs.

## Verification (v1.0.36)

- New tests `src/test/v136-no-invention.test.ts` (14): login order /
  no Apple / no phone, Settings tabs, Export fields / no queue /
  no `.vidora`, Audio tabs, Plans pricing, flat fonts, no fake model
  versions/notifications, version pins.
- `npx tsc -b` clean; `npm run build` passes; full suite green
  (counts in CHANGELOG [1.0.36]).
- Playwright 1920×1080 screenshots in `audit/capcut-fix/v136/`
  (settings, login, plans, export, audio, fonts, home).
- Version 1.0.36 everywhere: package.json, `src/lib/updater.ts`
  APP_VERSION, HelpCenter What's new, `audit/run-audit-phase9.mjs`
  pin, EXE workflow artifact `Vexora-Setup-1.0.36`, CHANGELOG, test
  pins. Historical docs keep their historical versions.
