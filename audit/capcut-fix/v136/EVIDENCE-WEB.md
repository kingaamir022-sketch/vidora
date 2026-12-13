# EVIDENCE-WEB — CapCut surfaces never observed in user videos (v136 hunt)

Date of hunt: 2026-12-13. Method: READ-ONLY. Public web text search/fetch only
(`browser.search` / `browser.open`), no live browser, no sign-in, no app code edited.
Repo reference files under `docs/reference/capcut/` were also checked.

Source-quality key (used throughout):
- **OFFICIAL-HELP** = capcut.com/help article — highest quality for UI labels/paths,
  but note several are dated 2025-12-23 / 2026-01-30 and UI moves between versions.
- **OFFICIAL-LIVE** = capcut.com/login and capcut.com/pricing fetched 2026-12-13 —
  highest quality for current web login order and current plan display.
- **OFFICIAL-RESOURCE** = capcut.com/resource/* SEO/marketing guides — official domain
  but written for search traffic; labels quoted from them are weaker evidence than
  help articles and sometimes describe older/other-platform UI. Treat as corroboration.
- **THIRD-PARTY** = non-CapCut sites. Quality varies; dated/versioned ones noted.
  Never treat a third-party label as confirmed CapCut UI on its own.
- **REPO** = this repo's own reference notes (user videos/screenshots + earlier
  CapCut Web checks). Desktop videos are the project's primary reference; Web
  checks are explicitly secondary ("desktop wins conflicts").

Anything not found is marked **NOT FOUND** — nothing below is invented.

---

## 0. What the repo already had (docs/reference/capcut/)

- `VIDEOS-2026-11-25.md` NOT-SHOWN list: "Export — the `Export` button is never
  clicked"; "Audio tab (editor top rail) — never opened"; "Settings / preferences —
  never opened"; "Text on canvas — no text is added or edited".
- `VIDEOS-2026-12-03.md` NOT-shown list: "Export dialog, Share/Menu contents";
  "Editor Audio tab, Text tab, Captions tab"; "`Go to Settings` is never clicked —
  the Settings destination is not shown." Sidebar order IS settled there:
  `Sign in` / `Join Pro` / `Home` / …; a `Pricing` label exists on a marketing
  page but was never opened. Pro upsell popup seen in videos: `CapCut Pro`;
  "Start your first month of Pro for just Rs200…"; purple `Purchase` button;
  top bar `Unlock for Rs200` (VIDEOS-2026-11-25.md) — regional promo pricing,
  not a plan list.
- `WEB-CHECK-2026-11-23.md` (CapCut **Web**, not desktop): Audio tab = sub-tabs
  "Music" (selected) and "Sound effects", with "Search music" / "Search sound
  effects", suggestion chips, "Categories" + "View all", "Recommended" lists.
  Export (signed-in Web): menu "Share for review", "Share as presentation",
  "Share on social" (TikTok, TikTok Ads Manager, YouTube, YouTube Shorts,
  Facebook Page, Instagram Reels, Free Schedule), plus Download; Download panel:
  Name (auto-generated), Resolution 360p/480p/720p/1080p/2k/4k, Quality
  "High quality" / "Recommended quality" / "Fast exporting", Frame rate
  24/25/30/50/60fps, Format MP4/MOV, Export button. Login noted only as
  "Continue with email" (the method the user used); a "Welcome to CapCut"
  sign-in modal appeared. Text: font dropdown default "Default".
- `FULL-WALKTHROUGH-2026-11-23.md` (CapCut **Web**, signed-in): editor "…"
  menu → Settings: "Language: English", "Theme", "Input preferences" (Web
  settings, NOT the desktop Settings dialog). Export same fields as above.
  Audio left-rail: sub-tabs Music / Sound effects, "Favorites", "Categories",
  "Recommended". Right inspector Audio: sub-tabs Basic / Voice changer
  (Volume, "Fade in and out", "Noise reduction" Pro; voice-effect grid).
  Still-open list in that file: "desktop Export (Web only), desktop Text/Audio
  tabs (Web only)".
- `WEB-CHECK-2026-11-22.md`: Export could not be verified without sign-in.
  `WEB-CHECK-2026-11-25.md`: nothing on Settings/login/fonts/pricing.
- Repo has **no** desktop Settings dialog structure, **no** desktop login-method
  order, **no** desktop Export dialog field order, **no** desktop Audio-tab
  structure, **no** font list/categories, **no** plan names/prices beyond the
  Rs200 Pro promo and `Join Pro` / `Pricing` labels.

---

## 1. CapCut Desktop Settings dialog — structure / sections / labels

### OFFICIAL-HELP (capcut.com/help)

Confirmed Settings sections/tabs named in official help (each from a separate
article; **no official page lists the full tab set or its order**):

- **General** — "Click **Settings** in the upper-right corner of the screen.
  Go to the **General** > **Language** tab. Select your preferred language.
  Restart the app if prompted."
  https://www.capcut.com/help/how-to-switch-languages-in-capcut
- **Draft** — "Go to **Settings** > **Draft** > **Clear Cache** (The small trash
  bin icon next to the Cache Size)."
  https://www.capcut.com/help/editing-not-match-displayed
- **Performance** — "Click **Settings** (top-right) → **Performance** → Turn OFF:
  *Hardware-accelerated encoding*, *Hardware-accelerated decoding* → Click Save
  and restart CapCut." Same article also says "Go to Settings → About → Check
  for Updates" (see conflict note below).
  https://www.capcut.com/help/what-to-do-if-no-internet-connection-on-capcut
- **Performance > Proxy** — "Open **CapCut PC** → go to **Menu > Settings** →
  **Performance** → turn off **Proxy**."
  https://www.capcut.com/help/video-quality-change-after-exporting
- **Version** — "Click **Settings** in the top right corner. Go to **Version**.
  Select **Check for updates**."
  https://www.capcut.com/help/update-capcut-pc-for-latest-version
  Corroborated by OFFICIAL-RESOURCE: "To update CapCut Desktop, open Settings,
  go to Version, and select Check for updates."
  https://www.capcut.com/resource/ai-generation-and-full-timeline-editing-in-capcut-desktop
- Settings entry point is described two ways officially: "Settings in the
  upper-right corner" (language + update articles) and "Menu > Settings"
  (proxy article). Both may exist (gear icon vs Menu); not resolved by text.
- The official help index "User Interface & Settings | Customize UI &
  Preferences" exists but its fetched text lists only article titles, no
  Settings structure. https://www.capcut.com/help/interface-and-settings
- One help snippet mentions "**Settings** > **Language & Speech**" for ASR
  language packs (search-result snippet only, not opened/verified in full):
  https://www.capcut.com/help/recognition-of-subtitles-lagging — treat as
  unverified label.

### THIRD-PARTY (corroboration, quality noted)

- **Edit** tab with **Image duration** (default 5 seconds per course
  transcript), **Frame rate**, **Timecode**; Draft tab with draft save folder,
  cache size + clear, auto-delete cache; Performance tab with three
  acceleration options + Proxy. Source: Skillshare course transcript
  (instructor walking through the real dialog; undated, version unstated).
  https://www.skillshare.com/en/classes/capcut-for-desktop-the-ultimate-video-editing-course-for-reels-and-tiktok-creators/950814434
- "Menu → Settings → Edit" + "Image duration" also in:
  https://capcutguide.com/capcut-stop-motion/ and
  https://designers-choice.net/how-to-make-all-clips-the-same-length-in-capcut/
  (the latter says it read CapCut's own desktop pages on 2026-12-12).
- Draft tab: "Cache size" + trash icon, confirm "OK", then "Save"; Version →
  "Check for updates" → "Install Now"; Performance tab: "Render interface with
  GPU" checkbox. Source: Wondershare Repairit guide (vendor SEO, but labels
  match official Draft/Version paths).
  https://repairit.wondershare.com/video-playback-issue/capcut-black-screen.html
- Settings → Draft → "Save to" folder label; Settings → Version:
  https://capcutguide.com/capcut-after-update/ and
  https://capcutguide.com/capcut-keeps-crashing/ (third-party, cite official
  paths; also note official conflict: one CapCut page says Draft-tab cache
  control exists, another says no in-app cache button).
- Performance > Proxy with resolution choice 720p/540p, "Save proxies to":
  https://capcutguide.com/capcut-proxy-editing/ ;
  https://creatortribune.com/capcut-lagging/ (also: Settings → Draft → delete
  icon next to cache size readout).
- Hardware labels variant: "Acceleration" section, checkboxes "Speed up
  hardware encoding" / "Speed up hardware decoding", Menu > Settings >
  Performance: https://theeditflows.com/fix-capcut-lag-4gb-ram/ — label wording
  conflicts with official "Hardware-accelerated encoding/decoding"; version
  difference likely. Do not pick one as canonical without a screenshot.
- Version 8.5.0 (Windows) filmed walkthrough: home gear icon → Settings menu
  shows version 8.5.0; Settings → Draft tab → "Cache size" + trash icon;
  NOTE: in that version Proxy lived in **Project settings** (Details → Modify
  → Performance tab, Resolution dropdown, lowest 540P), not general Settings.
  https://www.delftstack.net/apps/capcut/fix-dropped-frames-in-capcut/
  (dated, screenshot-based — relatively strong third-party evidence; also
  shows official help paths may lag the current UI.)

### NOT FOUND (Settings)
- Full ordered list of Settings tabs/sections in one source: **NOT FOUND**
  (official or third-party). Confirmed tab names: General, Draft, Edit
  (third-party only), Performance, Version. Their left-to-right/top-to-bottom
  order: **NOT FOUND**.
- General tab contents beyond Language (e.g. Theme on desktop): **NOT FOUND**
  officially. ("Theme" is only evidenced for CapCut Web in repo walkthrough.)
- Exact labels for draft save location ("Save to" is third-party only),
  auto-delete cache wording, shortcut-remapping section inside Settings:
  shortcut panel is described as separate ("Shortcut" panel via Help menu /
  keyboard icon, categories timeline/player/basic) by
  https://editlogic.io/capcut-keyboard-shortcuts-pc/ and
  https://droidcrunch.com/keyboard-shortcuts-for-capcut/ — whether it is a
  Settings section: **NOT FOUND**.
- Conflict to resolve by screenshot: "Settings → About → Check for Updates"
  (official no-internet article) vs "Settings → Version → Check for updates"
  (official update article + resource). One is likely stale.

---

## 2. CapCut login / sign-in methods and order

### OFFICIAL-LIVE (fetched 2026-12-13)

CapCut Web sign-in page, exact order top-to-bottom:
1. Heading "Welcome to CapCut", subheading "Sign up to unlock all features"
2. "Continue with Google"
3. "Continue with email"
4. "Continue with TikTok"
5. "Continue with Facebook"
6. "Continue with CapCut Mobile"

https://www.capcut.com/login
(No Apple, no phone option on this page. Terms/Privacy line appears in
search-indexed variants of the page: "By clicking Continue, you accept our
Terms of Service and Privacy Policy".)

### OFFICIAL-HELP

https://www.capcut.com/help/log-in-to-capcut (published 2025-12-23):
- Web sign-up methods listed: Google account, TikTok account, Facebook
  account, email address. Web login list: "Google account", "TikTok account",
  "Facebook account", "CapCut Mobile" (QR scan). "CapCut Web does not support
  Apple ID or phone number login."
- **PC/desktop**: "Click 'Sign in' in the top left corner"; methods listed:
  "Use QR code", "Facebook", "Google", "Tiktok" [sic]. "CapCut PC does not
  support phone number login." NOTE: email is **not** in the PC list in this
  article, and the list order in prose is not stated to be the on-screen
  button order.
- Mobile: TikTok, Google, Email, Facebook.
- Same-method rule: "make sure to use the same login method you used during
  registration"; different methods can create separate accounts (also
  https://www.capcut.com/help/how-to-log-in-one-account-to-multiple-devices).

https://www.capcut.com/help/create-capcut-account (search snippet):
- Web registration order listed: Google, TikTok, Facebook, QR code, Email.
  "CapCut Web does not support Apple ID or phone number sign-up."
- Desktop registration: Google, TikTok, Facebook, QR code.
  "CapCut desktop does not support phone number login."

https://www.capcut.com/help/switch-account-on-capcut (search snippet):
- Web re-login: Google, TikTok, Facebook, Email, QR code.
- Desktop: Google, TikTok, Facebook, QR code.
- Mobile: TikTok, Google, Facebook, Email.

https://www.capcut.com/help/link-capcut-mobile-and-pc-account (search snippet):
- Desktop: "Click **Sign in** and select **QR code login**"; mobile side:
  "Me" → "Scan". QR is the recommended cross-platform method.

### NOT FOUND / conflicts (login)
- Exact on-screen **desktop** button order and exact button wording
  ("Continue with …" vs bare provider names): **NOT FOUND** in text sources.
  Help articles list methods in prose with inconsistent ordering between
  articles (QR first in log-in article; Google first in create/switch
  articles), so prose order cannot be used as UI order.
- Whether desktop offers email login: help PC lists omit email, but repo
  memory of the user's own flow and Web evidence show email exists on Web;
  desktop email: **NOT FOUND** (neither confirmed nor denied for desktop;
  phone and Apple are explicitly denied for PC/Web).
- Any Apple sign-in on desktop/Windows: **NOT FOUND** (explicitly unsupported
  on Web; silent for desktop).

---

## 3. CapCut Desktop Export dialog — fields / labels / order

### OFFICIAL-HELP + OFFICIAL-RESOURCE

- "Go to **Export** → set **Bit rate** to **Custom** → enter a suitable value
  in **Kbps**." https://www.capcut.com/help/video-quality-change-after-exporting
- Desktop export described (resource guide): click "Export"; "edit the video
  cover, add a title, and select a destination to save the edited output";
  "change the frame rate up to 60fps, resolution up to 4K, format (MOV/MP4),
  codec, and bit rate"; checkbox "Export audio" → audio format "MP3, WAV, or
  FLAC"; toggle "Run a copyright check"; then "Export". Next window: quick
  sharing tabs for TikTok and YouTube (title, visibility, allow commenting/
  duets/stitches), "Share" button.
  https://www.capcut.com/resource/how-to-use-capcut
- Repeated official-resource phrasing: "Customize the video's title,
  resolution (up to 4K), bit rate, codec, format (MP4 or MOV), and frame rate
  (up to 60fps). Click Export." e.g.
  https://www.capcut.com/resource/custom-brand-stickers ,
  https://www.capcut.com/resource/elevenlabs-ai ,
  https://www.capcut.com/resource/free-animation-software
  (SEO boilerplate — field set corroborated, order in sentence is not proven
  UI order.)
- Audio-export variant: "Click Export audio… select a preferred audio format
  such as MP3, AAC, FLAC, and more. Toggle on the Run a copyright check
  button… then click Export."
  https://www.capcut.com/resource/youtube-audio-recorder
  (AAC appears here; WAV appears in how-to-use-capcut — conflict/older text.)

### THIRD-PARTY (dated/versioned where possible)

- Hollyland guide, explicitly "These settings match CapCut PC Desktop version
  8.5.0" (2026-06-22): Export (top-right) → **Video Settings**: Resolution;
  **Bit rate** dropdown: **Lower, Recommended, Higher, Custom**; **Codec**
  dropdown: **H.264**, **HEVC (H.265)**; video format MP4/MOV; then scroll to
  **audio section**, **Format** dropdown: **MP3, WAV, AAC**; **Export**
  button. Frame rate choices at export: 24, 25, 30, 50, 60fps. Project
  settings (Modify) separately hold Aspect ratio, Resolution, Frame rate,
  Color space.
  https://store.hollyland.com/apps/arenza/blogs/creator-hub/best-export-settings-from-capcut-desktop-for-youtube-shorts
  (Note internal inconsistency: later section calls bitrate tiers
  "Recommended / High / Higher" — "High" vs dropdown list's "Lower" conflict.)
- EditLogic (2026): export window has Video tab (not Audio or Image);
  order worked through: Resolution, Frame Rate, Bitrate (Recommended →
  Custom, CBR/VBR, Higher, Kbps values), Codec (H.264, HEVC (H.265)),
  Format (MP4). https://editlogic.io/best-export-settings-for-capcut-pc/
- ProfessionalsToolkit: "The export panel offers 1080p, 2K (2560×1440) and
  4K (3840×2160), 30 or 60 fps, and a custom bit rate, in MP4 or MOV";
  non-Pro locks 4K, 60 fps and "No Watermark" option.
  https://professionalstoolkit.com/articles/capcut-desktop
- ClipLint (checked 2026-10-27, citing CapCut pages): desktop Codec control
  H.264 / HEVC (H.265), Format MP4/MOV, Bit rate Custom + Kbps, "Recommended"
  bit rate exists. https://cliplint.com/capcut-export-settings

### Repo Web evidence (for contrast, NOT desktop)
Web Download panel order: Name → Resolution (360p…4k) → Quality (High quality /
Recommended quality / Fast exporting) → Frame rate (24…60fps) → Format
(MP4/MOV) → Export. Desktop evidently differs (Bit rate/Codec/Export audio/
copyright check/title/cover/destination instead of Web "Quality").

### NOT FOUND (Export)
- Exact top-to-bottom field order of the current desktop dialog in one
  authoritative source: **NOT FOUND**. Best partial order is Hollyland 8.5.0
  above (Resolution → Bit rate → Codec → Format → audio Format), but it does
  not place Title/Cover/Destination/Export audio/Run a copyright check/
  Frame rate within the dialog.
- Exact resolution option labels on desktop (1080p/2K/4K vs pixel sizes):
  partially third-party only; full list **NOT FOUND** officially.
- "Export to" destination label wording, file-name field label, estimated
  size/duration display, Cancel button label: **NOT FOUND** in text sources.
- Whether Video/Audio/Image are tabs in current desktop export: single
  third-party claim (EditLogic); official text says "Export audio" checkbox —
  conflict unresolved.

---

## 4. CapCut Audio tab / panel structure (desktop)

### OFFICIAL-RESOURCE
- "In CapCut Desktop, use **Media > Library** for stock visuals and
  **Audio > Music** for a soundtrack… Open **Audio > Music** and browse the
  available themes. Use **Sound effects** separately…"
  https://www.capcut.com/resource/how-to-use-stock-footage-and-music-in-capcut
  (published 2026-11-13)
- "Click 'Audio' under the left-side panel and open 'Music' to access free
  background music. Click the 'Sound effects' tab to access free sound
  effects." https://www.capcut.com/resource/how-to-use-capcut
- Older official-resource mentions (weaker, possibly older UI): "go to the
  Audio tab and explore this tool's library options or select Extracted Audio
  to obtain the audio from a video on your PC"; "select Sounds in the Audio
  tab to add TikTok sounds, local music, and others… click Extract".
  https://www.capcut.com/resource/music-studio-app
- Right-panel (inspector) Audio for a selected clip: "Audio" → "Basic":
  "Loudness normalization", "Noise reduction", "Vocal isolation" (remove/keep
  vocals dropdown), "Enhance voice" + intensity slider.
  https://www.capcut.com/resource/how-to-use-capcut

### THIRD-PARTY
- Desktop: Audio (left panel) → Music tab / Sound effects tab; Extract Audio
  via right-click clip; Export Audio at export.
  https://designers-choice.net/how-to-add-music-in-capcut/
- Older desktop description: Music library, Sound effects, "Brand music",
  Copyright Check; "select Extracted Audio".
  https://shotkit.com/add-music-capcut/ (810 days old — stale; "Brand music"
  not corroborated by current official text.)
- Copyright checker path "Audio, then Copyright, then Check", result text
  "Your video can be posted on TikTok" (attributed to CapCut guide):
  https://mubert.com/blog/capcut-music-licence-youtube-tiktok-muted

### Repo Web evidence (contrast)
Web Audio: Music / Sound effects sub-tabs, search + chips + Categories +
Recommended (+ Favorites in walkthrough). Desktop category names/chips:
**NOT FOUND** in text sources (official resource only says Music has
"themes"/categories like Vlog, Travel, Sale, Game in an older article:
https://www.capcut.com/resource/music-recording-software-for-windows).

### NOT FOUND (Audio)
- Full desktop Audio sub-tab list beyond **Music** and **Sound effects**
  (e.g. whether Extracted/Brand music/Copyright/My favorites/TikTok sounds
  are current desktop sub-tabs, and their order): **NOT FOUND** in current
  official text; only older/stale mentions.
- Desktop Audio search box label, category list, track row layout:
  **NOT FOUND** (Web structure is in repo notes; do not assume desktop = Web).

---

## 5. CapCut font list / categories

### OFFICIAL-HELP
- Desktop text/font gallery: "click the 'Text' tool and browse fonts or
  templates"; filter/toggle labeled "Commercial Use" (near top-right of the
  font/template library); search box (keywords); "My Favorites" section;
  "Help > Check for Updates". Web variant: "Commercial" or "Licensed Content"
  filter; search by name/style; favorites limited on Web. Mobile: "Font" /
  "Template", "Commercial Use"/"Licensed" filter, search keywords
  ("handwriting," "modern," "retro"), "Favorites"/"Collections".
  https://www.capcut.com/help/material-of-text?from_page=a1.b5.0.0&enter_from=content_section
  (published 2026-01-30)
- Fonts can be region-restricted / require internet (same article).

### OFFICIAL-RESOURCE (font names mentioned; SEO articles, not a catalog)
- Subtitle-font article names: UniversLT, Typewriter, ComicSans, Radiance,
  Montserrat, Roboto, Open Sans, Noto Sans, Pontano Sans, GaramondLibre;
  caption style options "Glow, Trending, or Aesthetic" (Web AI captions).
  https://www.capcut.com/resource/subtitle-font
- English-font article names: Arvo, Helvetica, Roboto, Calibri, Futura,
  Georgia, UniSans, Sequel, Verdana, Quicksand; "font library has many
  fonts, from modern to classic and spark to news".
  https://www.capcut.com/resource/font-english-style
- Other named examples: Poppins - Bold, Anson, ComicSans, Luxury;
  Roboto-BlkCn, Cabin-Rg, PlayfairDisplay-Bold
  (https://www.capcut.com/resource/3d-text-maker-online);
  FmMalithi, Arial Bold, Berlin Sans (desktop); bungee-regular, DMSans,
  constane (Web) (https://www.capcut.com/resource/fancy-font-style);
  Verdana / Open Sans / Helvetica claimed built into desktop
  (https://www.capcut.com/resource/verdana-font ,
  https://www.capcut.com/resource/open-sans-generators ,
  https://www.capcut.com/resource/helvetica-font);
  Arial, Comic Sans, Times New Roman
  (https://www.capcut.com/resource/best-cute-font-generators).
- Custom fonts: upload via Space/cloud ("In the Space section, find the
  option to upload fonts"), then they appear in the font menu.
  https://www.capcut.com/resource/font-maker-online

### THIRD-PARTY
- Mobile (iPhone, Nov 2026 capture description): Text Fonts tab categories
  "(fonts, Brand fonts, Trending, Classic, NEW)"; font tiles incl. System
  (selected), Modern, Elegant, Doodle, Lovetto, Funny Cute, Rough Hand,
  Dance, ArtDeco, Blithe, SoftLove. **Mobile, not desktop.**
  https://www.marvlous.com/ios/capcut
- Desktop font dropdown + search by name/style + Favorites/My Favorites +
  Commercial filter (consistent with official help):
  https://www.itechguides.com/the-best-capcut-fonts-for-captions-titles-and-every-video-style/
  (also warns: no universal catalog; varies by platform/region/account/
  version/Pro).
- A GitHub "knowledge base" claiming desktop font categories Recently Used /
  Favorites / All / Serif / Sans-Serif / Display / Handwriting / Monospace —
  **low quality**: admits font names unreadable, structure appears generic/
  inferred. Do not use as evidence.
  https://github.com/tashisleepy/capcut-ai-director/blob/HEAD/knowledge-base/KF-05-text-captions.md

### NOT FOUND (Fonts)
- Official desktop font **category list** (tab/chip names and order):
  **NOT FOUND**. Only "My Favorites" + "Commercial Use" filter + search are
  officially evidenced for desktop.
- Complete/official desktop font name list: **NOT FOUND** (only scattered
  SEO-article examples above; availability varies by region/version/Pro).
- Default font name on desktop: **NOT FOUND** (repo Web evidence: dropdown
  default "Default"; mobile third-party: "System" selected).

---

## 6. CapCut subscription plans — names / prices display

### OFFICIAL-LIVE (fetched 2026-12-13) — https://www.capcut.com/pricing
Plan cards in order, monthly display as fetched (USD):
1. **Free** — USD 0 — "Start for free with the basics you need to create."
   - "Free templates to start fast", "Basic editing tools"
2. **Pro** — USD 19.99 /month
   - "1200 monthly AI credits", "Buy credits", "Access to AI features",
     "All premium templates", "All premium Pro features",
     "1 TB of space storage" (+ Seedance per-second lines)
3. **Ultra** — USD 79 /month
   - "8645 monthly AI credits", "Buy credits", "Access to AI features",
     "All premium templates",
     "Everything in Pro, plus exclusive AI features",
     "1 TB of space storage" (+ Seedance per-second lines)
4. **Team** — USD 12.49 /month per seat — "Renews automatically. Cancel anytime."
   - "1200 monthly AI credits per seat", "Access to Pro features for all
     seats", "Brand kit", "1 TB of space storage", etc.

FAQ on same page: 7-day free trial of CapCut Pro for new users, no credit
card required to begin; plan availability/features vary by region/platform.
Yearly prices were **not** in the fetched text (monthly view only) — see
below. No "Standard" plan card on the fetched pricing page.

### OFFICIAL-RESOURCE
- "Monthly plan: $19.99 per month for individual users. Yearly plan: $179.99
  per year… Team plan: Starts at around $24.99 per month" + "Prices can vary
  by region, platform (mobile, desktop, or web), taxes, and promotional
  discounts." NOTE: Team $24.99 conflicts with live pricing page
  $12.49/seat (resource article likely stale or quoting 2-seat total).
  Also calls the free tier "CapCut Standard plan, commonly referred to as
  the free version" — conflicts with third-party reports of a paid mobile
  "Standard" tier; treat "Standard" naming as unsettled.
  https://www.capcut.com/resource/capcut-standard-vs-pro
- Regional variant example (JPY): Monthly ¥2,180 / Yearly ¥19,800 / Teams
  ¥2,590 per seat, "800 monthly credits" (search snippet; credits figure
  conflicts with live page's 1200 — regional/stale).
  https://www.capcut.com/resource/capcut-pro-pc?ref=the-ugc-playbook.ghost.io

### THIRD-PARTY (consistent cluster, all citing capcut.com/pricing reads
Oct–Dec 2026; use only where official fetch was silent)
- Yearly: Pro $179.99/yr, Ultra $900/yr, Team $107.50/seat/yr;
  "Displayed pricing is for reference only. Sign in to see final pricing,
  taxes, and any applicable offers for your account."
  https://askgpu.com/capcut-pro-price/ (read 2026-12-04),
  https://aipresso.com/blog/capcut-pricing (read 2026-10-19),
  https://www.toolincomelab.com/articles/capcut-pro-pricing/ (read 2026-11-23)
- Paid mobile-only "Standard" $9.99/month (US App Store), not on web pricing
  page: same sources. Official confirmation: **NOT FOUND** in this hunt
  (official resource uses "Standard" for free tier instead).
- One outlier lists Pro $14/month / $89.99/year
  (https://goodgoodclips.com/blog/capcut-pricing) — conflicts with official
  live page; disregard vs OFFICIAL-LIVE.

### Repo evidence
`Join Pro` pill in desktop sidebar; Pro promo "first month… Rs200",
`Purchase` button, `Unlock for Rs200` (regional promo, Nov 2025 videos);
`Pricing` label on marketing page, never opened. No plan table in repo.

### NOT FOUND (Pricing)
- Yearly toggle labels/prices in official fetched text: **NOT FOUND**
  (monthly view only; yearly figures above are third-party reads of the
  official page + official-resource Pro yearly).
- Pakistan/PKR plan prices (beyond Rs200 promo): **NOT FOUND**.
- In-app (desktop) paywall layout/labels/order: **NOT FOUND** in text sources.

---

## Summary table

| Surface | Best evidence | Still missing |
|---|---|---|
| Desktop Settings | Official tabs: General>Language, Draft>Clear Cache/Cache Size, Performance>Proxy + Hardware-accelerated encoding/decoding + Save, Version>Check for updates; Edit>Image duration (3rd-party) | Full tab list + order; General contents beyond Language; About vs Version conflict |
| Login | Web order official-live: Google, email, TikTok, Facebook, CapCut Mobile ("Continue with …", "Welcome to CapCut"); desktop methods official-help: QR, Facebook, Google, TikTok; no phone/Apple | Desktop button order/wording; desktop email yes/no |
| Desktop Export | Fields: title, cover, destination, resolution ≤4K, frame rate ≤60fps (24/25/30/50/60 3rd-party), Bit rate (Lower/Recommended/Higher/Custom+Kbps), Codec H.264/HEVC (H.265), Format MP4/MOV, Export audio (MP3/WAV/FLAC/AAC conflict), Run a copyright check, Export; then TikTok/YouTube share | Exact field order; resolution label list; destination/name/size labels |
| Desktop Audio | Audio > Music, Sound effects (official); inspector Audio>Basic labels | Full sub-tab list/order; categories/search label on desktop |
| Fonts | Desktop: Text gallery, search, "Commercial Use" filter, "My Favorites"; scattered official font names | Desktop category list/order; full font list; default font |
| Plans | Official-live: Free $0, Pro $19.99/mo, Ultra $79/mo, Team $12.49/seat/mo + feature bullets; Pro yearly $179.99 official-resource | Yearly display official fetch; PKR prices; desktop paywall layout; "Standard" status |
