# P20 — Live-check round (v1.0.38)

Date: 2026-12-13. Rule applied (user): **build ONLY the CapCut
clone, invent NOTHING** — name/logo the only standing originals.
Desktop evidence wins every conflict with the Web.

Evidence: `docs/reference/capcut/LIVE-CHECK-2026-12-13.md` — live
CapCut Web observed signed in (observation only; nothing
published/exported/deleted/changed; a blank project was created to
reach Export/fonts and Export was closed without exporting), read
against the desktop evidence already on file (Dec 13 desktop
recordings `videos-2026-12-13/VIDEOS-2026-12-13.md`, P18/P19, and
the official desktop resource listings cited there).

## What the live check showed, and what was built (source per item)

1. **Login (source: Web).** Split screen; right white panel with
   logo, "Welcome to CapCut", "Sign up to unlock all features",
   five outlined pill buttons in order — Continue with Google,
   Continue with email, Continue with TikTok, Continue with
   Facebook, Continue with CapCut Mobile (QR icon) — and the
   footer "By clicking Continue, you accept our Terms of Service
   and Privacy Policy." Built in `AuthDialog.tsx` in that order and
   wording, name-original rule applied: "Welcome to Vexora" and
   "Continue with Vexora Mobile" (supersedes the old "Use QR code"
   label). Email login/signup stays the real local account flow;
   social buttons keep the honest "needs a server — coming soon"
   note; the Mobile entry keeps honest same-PC pairing. The email
   sub-form was not opened live (signed-in redirect), so nothing
   was changed there. Exact desktop button order/wording is still
   NEEDS USER SCREENSHOT (desktop recordings never open Sign in).
2. **Export drawer (source: Web).** The Export button opens a
   right drawer "Export": Share for review, Share as presentation,
   a Share on social grid (TikTok, TikTok Ads Manager, YouTube,
   YouTube Shorts, Facebook Page, Instagram Reels, Free Schedule),
   and Download at the bottom (plus a trailing "..." whose
   contents were not observed — omitted, not invented). Built in
   `ExportMenu.tsx`. Share/social/scheduling need connected
   accounts and a server this build does not have, so every such
   entry carries a visible "Coming soon" label and, on click,
   says nothing was posted or shared. Download is the real path
   and opens Export settings. Desktop v20 shows Share and Export
   in the top bar but never clicks either, so the exact desktop
   drawer contents remain NEEDS USER SCREENSHOT; the Web drawer
   fills the gap until then.
3. **Export settings (source: Web fields + desktop fields kept).**
   Download opens "Export settings": Video cover, Name, Resolution
   dropdown (360p, 480p, 720p "Recommended on TikTok Ads Manager",
   1080p "Recommended on TikTok", 2k, 4k), Quality (High quality,
   Recommended quality, Fast exporting), Frame rate
   (24/25/30/50/60fps), Format (MP4, MOV), cyan Export button. The
   Web dialog has NO Bit rate field and NO Codec field. Decision:
   **Bit rate and Codec are kept** — official desktop resource
   pages list the desktop export fields as Title / destination
   folder / Resolution / Bit rate (Lower / Recommended / Higher /
   Custom) / Codec (H.264, HEVC (H.265), AV1) / Format (MP4, MOV)
   / Frame rate, resolution up to 8K, and desktop wins. So the
   dialog (`ExportPanel.tsx`) now reads Video cover, Name (Web
   label; desktop "Title" superseded for this field), Destination,
   Resolution 360p–4k plus the desktop-evidenced 8K with the live
   recommended subtexts, Quality, Frame rate, Format, Bit rate,
   Codec. Quality really drives the encoder: it is
   `ExportOptions.quality` in `exportEngine.ts`
   (`qualityBitrate`: Fast = 0.5×, Recommended = 1×, High = 1.6×
   of the per-resolution base; the desktop FFmpeg path maps the
   same tier to preset/CRF), and it is kept in sync with the
   desktop Bit rate tiers (Lower = Fast exporting, Recommended =
   Recommended quality, Higher = High quality) so neither control
   is dead; Bit rate Custom (+ Kbps) overrides the tier bitrate.
   Exact desktop Export dialog layout/order is still
   NEEDS-SCREENSHOT (X-EXPORT stays NEEDS-SCREENSHOT).
4. **Text + fonts (source: Web shape, original catalogue).** Text
   panel tabs Templates, Effects, AI text FX; Basic: Add heading,
   Add body text; chips All, Commercial. The font list lives in
   the right-rail Basic panel: Font dropdown "Default" plus an
   "AI fonts" button; the dropdown has the heading "CapCut
   preset", a flat font list, a Commercial use toggle footer, and
   no search. Built: `PropertiesPanel.tsx` font dropdown is now a
   button + listbox with a flat list under "Vexora preset"
   (name-original), a Commercial use toggle footer (keeps the
   open-license catalogue, hides uploaded fonts whose licence is
   unknown), and no search inside the dropdown; the Text gallery
   (`TextPanel.tsx`) carries the same "Vexora preset" heading
   (its gallery search stays — desktop help evidences search +
   Commercial Use + My Favorites there; the no-search rule is the
   dropdown's). Decision: **the "AI fonts" button is omitted** —
   there is no fitting feature behind it in this build, and a dead
   or invented button would break the no-invention rule. CapCut's
   proprietary preset fonts are not shipped; the catalogue stays
   the original open-license list in the same slot. Exact desktop
   font list/order is still NEEDS USER SCREENSHOT.
5. **Audio (source: Web).** Tabs Music, Sound effects. Music:
   Search music, chips, Favorites, Categories, Recommended.
   Sound effects: Search sound effects, chips, sections All /
   Favorites / Recommended / Social / Trending / Transition /
   Whoosh / Cartoon / Click / Bubble / Animal / Game / Meme.
   Built in `AudioPanel.tsx` with those tabs, searches, chips and
   sections mapped onto the existing original catalogue. Decision:
   **"Trending" is omitted honestly** — there is no usage data
   behind it, so a Trending section would be invented ranking.
   Desktop Audio contents were never shown in the recordings.
6. **Timeline toolbar (source: Web tooltips, desktop binding
   kept).** Split (Ctrl B), Delete, Download clip (when selected),
   play, timecode, Attach magnet "Turn off Attach" (N), preview
   axis (S), Zoom out (Ctrl -), slider, Zoom in (Ctrl +), Full
   screen (Shift Ctrl F), Hide timeline (Ctrl .). No star icon in
   the timeline toolbar. Built in `TimelineShell.tsx`: tooltips
   Split (Ctrl B), Turn off/Turn on Attach (N), Zoom out (Ctrl -),
   Zoom in (Ctrl +), Full screen (Shift Ctrl F), Hide timeline /
   Show timeline, and Download clip rendered only when a clip is
   selected. Decision: **Hide timeline carries no Ctrl+. tooltip**
   — desktop shortcuts bind Ctrl+. to volume, and desktop wins;
   the button itself works. Play + timecode stay in the preview
   bottom bar (desktop v20), not duplicated into the toolbar.
7. **Settings (source: Web observed, NOT adopted — desktop
   wins).** Web Settings has only two left-nav tabs: Account
   information (Profile, Email + Change, Password + Change,
   Third-party accounts Google/TikTok/Facebook Bind, Management:
   Download your data / Deactivate account / Delete account,
   User ID + Copy, Device ID + Copy) and Spaces (search, New
   space, Space/Members/Space ID table). Decision: **the Web
   account settings are not adopted.** `SettingsDialog.tsx` is
   unchanged — the desktop-evidenced tabs General / Draft /
   Performance / Version / Shortcuts stay (official desktop help
   labels, P18), because this is a desktop app and desktop wins
   conflicts. M-SETTINGS stays NEEDS-SCREENSHOT for the exact
   desktop interior layout. The Web avatar-menu order (name+email;
   Pro box; View profile; Redeem code; Theme; Language; Settings;
   Trust Center; Terms and Policies; Sign out) and the Web editor
   left rail (Media, Templates, Elements, Audio, Text, Captions,
   Transcript, Effects, Transitions, Filters, Adjustment, Brand
   kit, Plugins) were recorded in the evidence file; no change
   was made from them in this round (desktop rail evidence
   governs).

## Decisions summary

- Bit rate / Codec kept in Export settings (desktop evidence;
  Web dialog lacks them).
- "AI fonts" button omitted (no fitting feature; not invented).
- Audio "Trending" section omitted (no usage data; not invented).
- Hide timeline has no Ctrl+. tooltip (desktop binds Ctrl+. to
  volume).
- Web Settings (Account information / Spaces) not adopted;
  desktop General / Draft / Performance / Version / Shortcuts
  stay unchanged.
- Share/social Export entries are shown (live-evidenced) with
  honest "Coming soon" labels; nothing is posted or shared.
- Name-original rule: "Welcome to Vexora", "Continue with Vexora
  Mobile", "Vexora preset" in CapCut's slots.

## Still unseen (NEEDS USER SCREENSHOT, not invented)

- Desktop Export dialog/menu exact interior layout and field
  order (X-EXPORT stays NEEDS-SCREENSHOT).
- Desktop Settings interior exact layout, all tabs (M-SETTINGS
  stays NEEDS-SCREENSHOT).
- Desktop login screen exact button order/wording/layout.
- Desktop font dropdown exact list/order/layout.
- CF-143 hover names (timeline/inspector icon tooltips beyond the
  live-checked toolbar set).
- Contents of the Web Export drawer's trailing "...", the Web
  login email sub-form, and the desktop Audio tab contents.

## Verification

Version 1.0.38 everywhere (package.json, updater APP_VERSION,
HelpCenter What's new, CHANGELOG, audit phase9 pin, workflow
artifact `Vexora-Setup-1.0.38`, all test version pins). New
`src/test/v138-live-check.test.ts` pins the items above; stale
pins updated (login "Use QR code" → "Continue with Vexora Mobile"
in v136/v132, Export "Title" → "Name", share entries now
live-evidenced with Coming soon labels). Audit phase5 font
selector updated to the listbox/option buttons. Full-suite,
typecheck, build and Playwright results are recorded in
CHANGELOG [1.0.38]; screenshots in `audit/capcut-fix/v138/`.
PARITY counts unchanged: 102 rows = 84 MATCH + 16
INTENTIONAL-DIFF + 2 NEEDS-SCREENSHOT (M-SETTINGS, X-EXPORT).
