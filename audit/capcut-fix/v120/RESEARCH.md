# Phase 5 RESEARCH — Stickers / GIF / text presets / templates expansion (v1.0.20 target)

Research only — no app code changed, no version bump, no packaging.
Date: 2026-12-05. Researcher: Phase 5 research coordinator.
Target (Master Build Prompt, Phase 5): **stickers/GIF/text presets
expansion, incl. honest GIPHY (local GIFs with search unless a free
no-key API works) + the 12 row-less Outro/Promo templates.**

## 0. Correction to the brief

The task brief labelled this phase "GAP-02/GAP-03/GAP-06 (stickers,
GIFs, text presets, templates)". That is a mislabel: GAP-02 (effects
apply model), GAP-03 (filters-tools apply model) and GAP-06 (marker
segments as objects) are the timeline apply-model gaps — all **FIXED
in v1.0.16, now MATCH**. Phase 5's real gaps are:

- **GAP-04 — Stickers CONTENT** (user complaint: "content is not the
  same"): categories, tile art, and the GIPHY section.
- **GAP-13 — Text tab: presets and animations vs CapCut.**
- **GAP-12 — Templates: content and "Use template" flow vs CapCut.**

No MASTER-PROMPT.md gap verdict was changed by this research.

## 1. Verdict up front

| Area | Vidora today (v1.0.19) | CapCut (evidence) | Phase 5 target | Verdict |
|---|---|---|---|---|
| Stickers | 29 bases × 8 palettes = 232 tiles; 12 rows; 8 categories | Desktop rows (Dec 3, freshest): Trending, Black Friday, Christmas, Vision Board (Pro), Classic, NEW, Shapes, Plog, Cyber, Stylish, Food, Pumpkin Spice (Pro), GIPHY; Nov rows add Animal Meme, Free Fire. Tiles are artwork-only images (cats, flowers, butterflies, SUBSCRIBE button, skull…) | **49 bases (+20) = 392 tiles; +1 row (Animal Meme)** | DIFF (GAP-04) — kinds missing (animals, text buttons, seasonal art, food art) |
| GIFs / GIPHY | NO real GIFs. "GIPHY GIFs" = 12 still JPG posters; `giphySticker` field is dead data; no decoder; only the `gifenc` encoder | GIPHY expands to GIFs / Stickers with its own "Search GIPHY" box; GIF tiles are photo/video thumbnails (people, dogs, cats); Sticker tiles are cut-out images | **24 real local animated GIFs + decoder + renderer + search** | DIFF (GAP-04) — GIPHY GIFs missing |
| Text presets | 50 presets, 6 categories (Titles 14, Subtitles 11, Effects 10, Social 6, Retro 5, Minimal 4); no animation field; no pro field | Web rows: Templates Trending/Classic/Hits/B.Duck/Nailoong/Free Fire/Icons/Title/3D/Retro; Effects rows Trending/Black Friday/Classic/Hits/B.Duck/Food/Textile Art/Manuscript/Metal. Desktop rows: Add text, Yours, Text effects, Text template, Trending, Black Friday, Christmas, Classic, Auto captions | **80 presets (+30); +4 categories (3D, Seasonal, Textures, Handwritten)** | DIFF (GAP-13) — kinds missing (3D, seasonal, material, handwritten) |
| Templates | 46 templates, 14 categories, 13 nav rows + For you; **12 row-less (all 6 Outro + 6 of 7 Promo)**; no Outro/Promo nav rows | Web editor Templates: 29 sections incl. Intro, Outro, Logo reveal, Daily VLOG, Travel VLOG, Gaming, Fitness, Collage, Slideshow, Promo, Business 16:9, Course Promo, Christmas, Christmas Promo, Business, Premium, Graduation, Lifestyle, TikTok, Aesthetic, Lyrics, Velocity, Friends, Memes, Effects, Celebrate, Fandom. Desktop editor tab: only For you + category chips (no Outro/Promo rows on desktop) | **60 templates (+14); +7 nav rows (Outro, Promo, Gaming, Fitness, Business, Christmas, Celebration); 12 row-less fixed** | DIFF (GAP-12) — kinds missing + rows missing |
| Apply models | Stickers: click/drag → 3 s clip on Stickers track, inspector scale/position/rotate, drag-to-move in preview (no canvas corner-resize). Text: click preset → style replace or new 3 s clip. Templates: "Use template" always builds a NEW project; 25 templates have 1 slot each | No CapCut evidence for any apply gesture in this phase (all sources browse only; nothing is ever applied in any video/screenshot) | Unchanged | ASSUMED — no CapCut apply evidence exists to compare against; Vidora's models are the honest best-effort shapes |

GAP-04, GAP-12 and GAP-13 stay DIFF until implementation lands.

## 2. Sources (≥3 independent sources per area)

### Stickers
1. **User's own CapCut videos, v15 frames** (`docs/reference/capcut/
   videos-2026-12-03/v15/`, f001–f011, re-read 2026-12-05): Stickers
   sub-nav Yours / Stickers (expanded) / Trending (selected) /
   Black Friday / Christmas / Vision Board (Pro badge) / Classic /
   NEW / Shapes; scrolled: Plog / Cyber / Stylish / Food /
   Pumpkin Spice (Pro badge) / Shapes / GIPHY (expanded). GIPHY
   expands to GIFs / Stickers; active GIPHY shows "Search GIPHY".
   Tiles are 2-column artwork-only images (cats, flowers,
   butterflies, smiley faces, red arrow, red `SUBSCRIBE` button,
   skull), purple diamond top-left, download ↓ bottom-right.
   GIPHY GIF tiles are photo thumbnails (woman, dog, cat);
   Sticker tiles are cut-out images (black cat, pink flower).
2. **Desktop screenshot 22** (`docs/reference/capcut/
   22-editor-stickers.png`, read directly 2026-12-05): sub-nav Yours
   / Stickers (expanded) → Trending (selected), Black Friday,
   Classic, NEW, Animal Meme, Free Fire (flame icon), Shapes.
   Search placeholder "People are searching follow". Every visible
   Trending tile carries a Pro diamond top-left + download ↓
   bottom-right. Tiles: line-art couple, "Thanks FOR WATCHING"
   lettering, red down arrow, red location pin.
3. **Nov 25 video v03** (`VIDEOS-2026-11-25.md` v03 Stickers):
   rail Yours / Stickers / Trending / Black Friday / Christmas /
   Classic / NEW / Animal Meme / Shapes. Tiles: Christmas tree, cat,
   butterfly, "4" countdown, red/blue `FOLLOW` badge; some tiles show
   a download/lock icon.
4. **CapCut Web, FULL-WALKTHROUGH-2026-11-23.md** (Elements panel):
   Web has NO Stickers tab; its Elements panel lists "Stock videos,
   Photos, AI avatars (Free), Stickers (some Pro), Giphy". Brand kit
   groups saved assets by type incl. Stickers.
5. **Vidora today** (read from `src/data/stickers.json`,
   `src/lib/stickers.ts`, `src/components/StickersPanel.tsx`,
   2026-12-05): file is an object `{ bases: 29, palettes: 8,
   shapes: 10, gifs: 12, proRows: 2 }`. Expanded catalog = 29 bases
   × 8 palettes = 232 tiles (id `{base}-{palette}`). Base schema:
   `id, name, category, pro, rows, svgTemplate` (full `<svg>` with
   `{c1}/{c2}/{c3}` placeholders), `giphySticker` (bool, validated
   by the loader then DROPPED — `stickers.ts:52-58` maps bases
   without it; nothing reads it). Categories (8): Faces 4, Arrows 4,
   Shapes 4, Badges 3, Speech 3, Nature 4, Celebration 3, Symbols 4.
   Rows (12): Trending 7, Black Friday 6, Christmas 7, Vision Board
   8, Classic 8, NEW 7, Plog 8, Cyber 8, Stylish 6, Food 7, Pumpkin
   Spice 6, Shapes 4 (base counts; ×8 for tiles). **No base has an
   empty `rows`.** Row assignment is lumpy: only 8 distinct row-sets
   across 29 bases (all 4 Faces share one set; all 4 Arrows share
   `['Cyber']`; all 4 Shapes share `['Shapes']`). Pro bases: 14/29
   — and they are EXACTLY the bases in the two Pro rows
   (`proRows: ['Vision Board', 'Pumpkin Spice']`): Faces 4 +
   Symbols 4 in Vision Board; Badges 3 + Celebration 3 in Pumpkin
   Spice. **Pro in the data is row-driven, and the rows are
   evidence-backed** (v15 shows Pro badges on Vision Board and
   Pumpkin Spice in the sub-nav). The 10 `shapes` have no panel
   picker (removed per CF-107); reachable only via drag-drop
   payloads and templates.

### GIFs
1. **v15 frames f009/f011** (see §2 Stickers, source 1): GIPHY GIFs
   = photo/video thumbnails; GIPHY Stickers = cut-out images; own
   "Search GIPHY" box. No GIF ever applied to a timeline in any
   source; no durations, loop behaviour, counts, or search results
   recorded.
2. **Web search 2026-12-05 (GIF APIs, no-key check)** — see §6.
   Verdict: **no verified free no-key general GIF search API
   exists.** GIPHY now charges new developers (beta key 100
   calls/hour per one source, but requires signup + attribution and
   is not no-key); Tenor API **shut down 2026-06-30**; KLIPY needs a
   key from its partner dashboard; memecub keyless trial is 20
   searches/day, meme-focused, unclear licensing. **Local GIFs with
   search is the baseline. Never claim a GIPHY integration that
   needs a key we do not have.**
3. **Vidora today**: no GIPHY integration, no GIF search of real
   GIFs, no GIF decode path. `gifs[]` (12 entries,
   `giphy-golden-hour` … `giphy-festival-glow`) point at local still
   JPGs (`/ai-library/clips/posters/ai-clip-001…012.jpg`); clicking
   one fetches the JPG and adds it to the media library as an
   **image** (`addGifToMedia`, `StickersPanel.tsx:116-129`). The
   "Search GIPHY" box is a local name-substring filter over those
   12. Imported user GIFs DO work as media, as stills:
   `kindForFile` maps `image/gif` → kind `'gif'`
   (`src/lib/media.ts:8,11`); probed as a static image
   (`probeImage` — no frame extraction); 5 s timeline clip of type
   `'image'`; rendered through the normal image path
   (`renderFrame.ts:540`, `new Image()` with the file URL) — an
   animated GIF drawn to canvas shows whatever frame the browser's
   decoder is currently on: **no frame timing control, no loop
   control, no decode library**. The only real GIF codec is the
   **encoder**: `gifenc` (`package.json` `^1.0.3`,
   `src/lib/exportEngine.ts:36,459-502`) — GIF *export* (10 fps,
   ≤320 px, first 30 s, no audio). No decoder dependency exists.
   **Trap (for implementation):** wiring a real `.gif` `src` into
   `gifs[]` today would be flattened to a JPG image by
   `addGifToMedia` — it would not animate.

### Text presets
1. **CapCut Web, WEB-CHECK-2026-11-23.md §2** (Text tab): sub-tabs
   Templates / Effects. Templates: Basic section ("Add heading",
   "Add body text"); All / Commercial filters; rows with "View
   all": **Trending, Classic, Hits, B.Duck, Nailoong, Free Fire,
   Icons, Title, 3D, Retro**. Clicking "Add heading" places text
   centred on the 16:9 canvas + a text clip on the timeline
   (00:03:00); inspector: Presets, Basic, Text to speech, AI
   avatars, Animation. Basic controls: editable text, font dropdown
   (default "Default"), size 20, Bold/Italic/Underline, alignment,
   line spacing, Fill, Stroke, Background, Shadow, Glow toggle,
   Opacity 100%, Transform (Scale 100%, Position X/Y, Rotate 0°),
   "Apply to all". Animation: In / Out / Loop tabs, named grid
   (None, Zoom In, Crystal Wipe, Ember Sweep, Slide Right, Shard
   Assemble, Glow Scribble, Type 1, Spark Outline, Gold Spark Flow,
   Shimmer Sweep, Karaoke, Glitch). Effects sub-tab rows: **Trending,
   Black Friday, Classic, Hits, B.Duck, Food, Textile Art,
   Manuscript, Metal**.
2. **FULL-WALKTHROUGH-2026-11-23.md** (Text section): sub-tabs
   Templates / Effects / **AI text FX** (no items until a text clip
   is selected). Same 10 Templates rows. Animation described as
   **In / Out / Combo** (Out tab: "200+ named exit presets") —
   **disagrees with source 1 (In / Out / Loop)**. Desktop v09
   (`VIDEOS-2026-11-25.md` v09 Animation) also says In / Out /
   Combo, so Combo is corroborated 2-to-1 and Loop appears only in
   the Nov 23 Web check. **Unresolved in the sources — see §8.**
   Desktop v09 In categories: Trending, Basic, Light, Glitch, Mask,
   3D, Vibration; grid 4/row, first tile always None; hint "People
   are searching Rock Vertically". Named In animations incl.
   Tesseract, Flipbook, Ice Cube, Fade In, Zoom Out, Swing…Right,
   Grain…er, Pixel Strings, Hemisphere, Tunnel Push-I, Smoke, Rock
   V…olley.
3. **Desktop v03 Text tab** (`VIDEOS-2026-11-25.md` v03): left rail
   Add text, Yours, Text effects, Text template, Trending, Black
   Friday, Christmas, Classic, Auto captions. Search "Search for
   text templates". Only readable cards: `End of a chapter`, a
   `BLACK FRIDAY` card, a fireworks card. No preset ever applied; no
   text edited on canvas in any recording.
4. **Vidora today** (read from `src/data/text-presets.json`,
   `src/lib/text.ts`, `src/components/TextPanel.tsx`): **50 presets,
   flat array.** Schema: `id, name, category, description, style`
   — **no `rows`, no `pro`, no animation field** (0/50 have any).
   Categories (6): Titles 14, Subtitles 11, Effects 10, Social 6,
   Retro 5, Minimal 4. Panel groups by these categories (derived
   set); first 4 per category shown, rest behind "View all".
   `style` = full `TextStyle` (16 keys): content, fontFamily,
   fontSize, fill, fillGradient (string|null), bold, italic,
   underline, align, lineSpacing, strokeColor, strokeWidth,
   backgroundColor, backgroundPadding, shadow, glow. Distribution:
   gradient fill 5, glow enabled 3, shadow enabled 12,
   non-transparent background 8, strokeWidth > 0 in 5. Font sizes
   16–120. 16 distinct font stacks used (mostly Inter; display
   faces Playfair Display, Anton, Bebas Neue, Caveat, Montserrat,
   Poppins, Nunito, Lora, Raleway, Roboto Mono/Slab). **Animations
   are NOT part of a preset** (by design): In/Out (31 kinds,
   0.05–5 s) and Loop (36 kinds: 8 generic + 28 `motion-*`,
   0.2–10 s cycle) are set per-clip afterwards. Presets never ship
   an animation; two presets can look identical in motion.

### Templates
1. **CapCut Web editor Templates** (FULL-WALKTHROUGH-2026-11-23.md;
   WEB-CHECK-2026-11-23.md §4): "Search templates" + filter button;
   `For You` with a `Change` button; sections with "View all" and
   duration thumbnails — **Editor's Picks, New Year, Logo reveal,
   Intro, Outro, Daily VLOG, Travel VLOG, Gaming, Fitness, Collage,
   Slideshow, Promo, Business 16:9, Course Promo, Student,
   Christmas, Christmas Promo, Business, Premium, Graduation,
   Lifestyle, TikTok, Aesthetic, Lyrics, Velocity, Friends, Memes,
   Effects, Celebrate, Fandom** (29 sections, in that order). **No
   names, counts, or durations are recorded for any individual
   template inside the Outro or Promo rows** — only the row names
   and that cards show durations.
2. **Desktop home Templates page** (screenshots 05/06; videos v02,
   v17): search "Search for templates"; filters Orientation: All,
   Clips: No limit, Duration: No limit; 17 category chips (row 1:
   Favorites, Purchased, For you, Pro, Daily life, Selfie, Velocity,
   AI, Lyrics, Relationship, Friendship, Family, Meme; row 2:
   School life, Travel, Anniversary, Fashion, Sports, Motivation).
   Cards: thumbnail, view count (1.2M, 43.3K, 75.0K…), clip count
   (1–5), title (e.g. `viral template`, `New trend`, `Trending
   slowmo edit`); some carry a `Featured` tag. Hover popup:
   enlarged preview, title, duration (00:16, 00:19), clip count,
   `Use template` (teal) + `Edit more` (◆ Pro badge). **"Use
   template" was never clicked in any CapCut recording**; no slot
   behaviour, no template opened in the editor.
3. **Desktop editor Templates tab** (screenshot 29; video v11):
   sub-nav Yours / Templates (expanded) → For you (selected), Pro,
   Daily life, Selfie, Velocity, AI, Lyrics, Meme, School life,
   Travel, Anniversary, Fashion, Sports, Motivation; same three
   dropdowns; content shows `Loading....` then For you + a Featured
   card. **No Outro or Promo rows exist in the desktop editor
   Templates tab in any source.** Desktop wins on conflict, so
   Outro/Promo rows are Web-only evidence.
4. **Vidora today** (read from `src/data/templates.json`,
   `src/lib/templates.ts`, `src/components/TemplatesPanel.tsx`):
   **46 templates, flat array.** Schema: `id, name, category,
   description, duration (s), ratio, featured, pro, rows, slots,
   items`. Categories (14): Promo 7, Intro 6, Outro 6, Social 6,
   Vlog 3, AI 3, Lyrics 2, Travel 2, Sports 2, School 2,
   Anniversary 2, Fashion 2, Motivation 2, Meme 1. Rows
   (`TEMPLATE_ROWS`, 13; panel `TEMPLATE_NAV` = For you + those
   13): Velocity 6, Pro 8, Selfie 6, Lyrics 2, Meme 1, Daily life 3,
   Travel 2, Sports 2, AI 3, School life 2, Anniversary 2,
   Fashion 2, Motivation 2. **Pro = Featured, exactly**: 8
   templates, identical sets (bold-open, neon-intro, reel-hook,
   sale-reel, product-launch, travel-vlog, sunrise-intro,
   dance-reel) — the loader does NOT enforce this. Ratios 16:9
   ×34, 9:16 ×12, **1:1 ×0** (loader allows 1:1, filter offers it,
   no template uses it). Durations 4–15 s. Items: 115 total — text
   74, background 22, sticker 18, shape 1. Only 6 distinct
   `presetId`s used (bold-title, clean-subtitle, neon-glow,
   quote-card, retro-stamp, sunset-banner), 8 sticker ids, 11
   background ids. `animationIn`: pop 19, fade 13, rise 11,
   slide-left 2, zoom-in 1 (69 items have none). **Slots: 25
   templates have exactly 1 slot each (25 slots total); 21 have
   none.** "Use template" **always creates a NEW project** (never
   inserts into the current one); slots become "▶ `<label>`"
   placeholder clips filled from chosen media (video: min(slot,
   media duration); image/gif: slot duration). **No broken
   references**: `assertTemplateReferences` runs at import and would
   throw on any dangling preset/sticker/background id. One latent
   gap (not a break): template `motion`/`animationIn` values are
   NOT validated against the animation schemas by the loader; a
   typo'd value would silently become an `animationLoop` kind. All
   18 current values happen to be valid.

## 3. Gap analysis

### 3.1 Stickers — missing kinds
| CapCut kind (evidence) | Vidora today | Phase 5 answer |
|---|---|---|
| Animals: cats, butterfly, dog (v15 GIFs + Trending tiles; v03 cat, butterfly) | No animal art at all (Nature = Sun/Leaf/Flower/Wave) | 6 new bases: Cat, Dog, Butterfly, Bird, Bee, Rabbit (category Nature; new row Animal Meme) |
| Text buttons: red `SUBSCRIBE` button, red/blue `FOLLOW` badge, "Thanks FOR WATCHING" lettering (v15, shot 22, v03) | Speech bubbles only; no text-button stickers | 4 new bases: Subscribe Button, Follow Badge, Like Button (Badges), Thanks Banner (Speech) |
| Seasonal art: Christmas tree, "4" countdown (v03); Christmas row exists in Vidora but holds Nature/Celebration bases only | No Christmas-specific art | 4 new bases: Christmas Tree, Snowman, Gift Box, Candy Cane (Celebration; row Christmas) |
| Food art: Food row exists in Vidora (7 bases) but holds Nature/Celebration bases only — no food art | No food art; no Food category | 4 new bases: Pizza Slice, Coffee Cup, Burger, Ice Cream (NEW category Food — code, see §5) |
| Playful/misc: skull (v15 Trending), rainbow-ish looks | No skull/rainbow/mushroom | 2 new bases: Rainbow, Mushroom (Nature; row NEW) |
| Rows Animal Meme, Free Fire (Nov sources) | Neither row exists | Animal Meme row ADDED (code). Free Fire NOT added — it is a licensed game brand (Garena); Vidora must not copy the brand row. (INTENTIONAL-DIFF, recorded.) |
| Row assignment | Lumpy: 8 distinct row-sets for 29 bases; Arrows live ONLY in Cyber; Shapes ONLY in Shapes | New bases get deliberate multi-row sets (see P5-STICKERS-NEW.md). Re-balancing the old 29 is optional polish, not required. |
| `giphySticker` field | Validated by the loader, then dropped; panel uses a hard-coded `category === 'Faces' \|\| 'Shapes'` filter instead | Implementation either wires the field into the panel filter (one-line) or removes the dead field. Do not leave a validated-but-unused field. |
| Motion specs vs bases | 18 of 28 `motion-*` specs have NO matching sticker base; 19 of 29 bases have NO motion spec (auditor) | Optional: add motion specs for the 20 new bases where a motion fits (spec is data + schema kind). Generic loops work without one — not a blocker. |
| Pro rows | Vision Board + Pumpkin Spice carry Pro badges in CapCut's sub-nav (v15); Vidora's proRows match exactly | No new base goes to a Pro row; all 20 new bases `pro: false` (see §6). |

### 3.2 GIFs — missing entirely
| CapCut behaviour (evidence) | Vidora today | Phase 5 answer |
|---|---|---|
| GIPHY section with GIFs / Stickers sub-items + "Search GIPHY" box (v15) | GIPHY section exists but its "GIFs" are 12 still JPGs; search is a local filter over 12 names | 24 real animated GIFs (procedurally generated with `gifenc`, original content — §4.2) under `public/gifs/` + data list with name/tags; real search over name/tags |
| GIF playback on timeline | Imported GIFs render as uncontrolled browser frames; no decode, no loop control | New decoder (`gifuct-js`, MIT — new dependency) + frame selection by clip-local time in `renderStickerFrame`/`renderFrame.ts` + export parity (export must sample the same frames, not uncontrolled browser frames) |
| GIF as sticker vs media | GIFs can only enter as media (still) | Bundled GIFs apply as animated sticker clips (new clip kind or sticker-clip with a `gifSrc`); imported GIFs animate via the same decoder path |
| Free no-key GIF API | — | NONE VERIFIED (§6). Local GIFs are the shipped answer. An owner-signed-up KLIPY/GIPHY beta key is a post-Phase-5 option, not Phase 5 scope. |

### 3.3 Text presets — missing kinds
| CapCut kind (evidence) | Vidora today | Phase 5 answer |
|---|---|---|
| 3D text (Web Templates rows Title, 3D; desktop v09 In categories incl. 3D) | No 3D/extruded preset (metal-text/hologram-text are flat gradients) | 6 new 3D presets (new category 3D) |
| Seasonal text (Web rows Black Friday, Christmas; desktop rail Black Friday, Christmas) | No seasonal preset | 6 new Seasonal presets (new category Seasonal) |
| Material/texture text (Web Effects rows Food, Textile Art, Manuscript, Metal) | No material preset (5 gradients exist, no metal/wood/marble/denim) | 6 new Textures presets (new category Textures) |
| Handwritten text (no direct evidence; Caveat font ships unused by any preset) | Caveat ships but no preset uses it | 4 new Handwritten presets (new category Handwritten) |
| Titles / Social depth | Titles 14, Social 6 | +4 Titles, +4 Social |
| Animation bundled in presets | CapCut evidence does NOT state presets bundle an animation (see §2 Text, source 1–2) | Presets stay animation-free by design; In/Out/Loop remain per-clip choices. NOT a gap. |
| In/Out/Loop vs In/Out/Combo | Web check says Loop; full walkthrough + desktop v09 say Combo | Unresolved in sources — Vidora KEEPS Loop (ASSUMED). See §8 check 5. NOT changed in Phase 5. |

### 3.4 Templates — missing kinds + missing rows
| CapCut kind (evidence) | Vidora today | Phase 5 answer |
|---|---|---|
| Logo reveal (Web section) | No logo template (Intro 6 are title openers, none is a logo reveal) | 2 new: Logo Reveal Spin, Logo Reveal Glow (category Logo; row Intro) |
| Gaming (Web section) | None | 2 new: Gaming Intro, Victory Screen (category Gaming; NEW row Gaming) |
| Fitness (Web section) | None (Sports 2 are vlogs, not fitness) | 2 new: Workout Countdown, Fitness Challenge (category Fitness; NEW row Fitness) |
| Business (Web sections Business, Business 16:9, Course Promo) | None | 2 new: Business Pitch, Team Intro (category Business; NEW row Business) |
| Collage / Slideshow (Web sections) | None | 1 + 1: Photo Collage, Memory Slideshow (rows Daily life) |
| Graduation (Web section) | None | 1 new: Graduation Day (row School life) |
| Christmas / Christmas Promo (Web sections) | None | 1 new: Christmas Greeting (NEW row Christmas) |
| Celebrate / Friends (Web sections Celebrate, Friends) | None (Anniversary 2 are cards, not parties) | 2 new: Birthday Bash (NEW row Celebration), Friends Forever (row Daily life) |
| Outro / Promo rows | 12 templates row-less; NO Outro/Promo nav rows exist | Code: add rows Outro, Promo (+ Gaming, Fitness, Business, Christmas, Celebration = 7 new rows); data: assign Outro 6 → `['Outro']`, Promo 6 → `['Promo']`, product-launch → `['Pro','Promo']` |
| 1:1 ratio | Loader allows it, filter offers it, 0 templates use it | Optional: 1–2 of the new 9:16 templates could be 1:1 instead — NOT required; leave 0 unless implementation has a reason. |
| View counts / clip counts on cards | CapCut cards show views + clip counts; Vidora cards show duration + item count, no views | INTENTIONAL-DIFF (Vidora has no view-count backend; inventing counts would be fake data). Clip count is already shown as item count. |

### 3.5 What is NOT missing
- Sticker apply model (click/drag → 3 s clip on Stickers track) — no CapCut evidence contradicts it; unchanged.
- Text apply model (click preset → style replace / new 3 s clip) — matches the Web "Add heading" behaviour (centred text + timeline clip); unchanged.
- Template "Use template" (always a NEW project) — matches the standing rule and the hover-popup buttons; unchanged. Slot filling (1 slot per template, pickers in the expanded card) — ASSUMED, unchanged.
- The 10 row-less GLSL effects from Phase 3 — FIXED in Phase 4; do not re-list.
- Filters Tools (7), Effects (152), Transitions (95) — not Phase 5 scope.

## 4. Target lists (full)

### 4.1 Stickers — 20 new bases → 49 bases × 8 palettes = 392 tiles
Full per-item table (name, category, rows, CapCut kind, palette behaviour) is in
`docs/behavior/P5-STICKERS-NEW.md`. By kind: animals 6, text buttons 4,
seasonal 4, food 4, playful 2 = 20. Every new base: `pro: false`,
`giphySticker: false` (none goes to the GIPHY Stickers filter), `rows`
from the table. New nav row: **Animal Meme** (code: `STICKER_ROWS` in
`src/lib/catalog.ts` + `STICKER_NAV` in `src/components/StickersPanel.tsx`).
New category: **Food** (code: `StickerCategory` union in
`src/lib/stickers.ts` + any place categories are enumerated; panel nav
is row-driven, so this is small).
Plus: wire-or-remove the `giphySticker` dead field (see §3.1).

### 4.2 GIFs — 24 real local animated GIFs → GIPHY section becomes real
Full per-item table (name, group, tags, motion, duration, size) is in
`docs/behavior/P5-STICKERS-NEW.md` §3. 6 groups × 4: Celebration
(Confetti Rain, Firework Pop, Balloon Float, Party Popper), Nature
(Falling Snow, Rain Drops, Ocean Wave, Falling Leaves), Motion
(Bouncing Ball, Spinning Star, Orbiting Dots, Pulsing Rings), Hearts
(Beating Heart, Floating Hearts, Heart Burst, Sparkle Heart), Text
badges (Blinking SALE, NEW Badge, Arrow Bounce, Star Twinkle),
Playful (Wobble Blob, Jumping Dot, Swinging Pendulum, Rolling Ball).
Each: real `.gif` under `public/gifs/`, ~2 s loop, ≤320 px, generated
procedurally from original canvas-drawn frames with `gifenc` (already
a dependency) by a build script — **no third-party GIF content, no
downloaded GIFs**. Data list reuses the `gifs[]` shape (`id, name,
tags, src`) with `src` pointing at the real `.gif` files; the 12
fake JPG entries are REMOVED from `gifs[]` (their JPGs stay as AI
clip posters under `/ai-library/clips/posters/` — they never belonged
in the GIPHY section). Search: local substring over name/tags (same
shape as sticker search). Engine work (not data-only): decoder
(`gifuct-js`, MIT — new dependency), frame selection by clip-local
time in the renderer, export parity, panel search UI, and making
imported user GIFs animate through the same path. **Trap:** do not
ship a `.gif` `src` through the current `addGifToMedia` JPG flow —
it flattens to a still image.

### 4.3 Text presets — 30 new presets → 80 total
Full per-item table (name, category, style notes) is in
`docs/behavior/P5-TEXT-NEW.md`. By category: 3D 6 (Extruded Block,
Chrome Bevel, Neon 3D, Pop Shadow 3D, Layered Depth, Isometric
Title), Seasonal 6 (Christmas Lights, Black Friday Deal, Halloween
Spook, New Year Gold, Valentine Rose, Summer Splash), Textures 6
(Metal Plate, Gold Foil, Marble Serif, Wood Type, Denim Stamp, Neon
Sign), Handwritten 4 (Marker Note, Chalk Board, Brush Script, Pencil
Sketch), Titles +4 (Cinematic Wide, Breaking News, Magazine Cover,
Podcast Title), Social +4 (Hashtag Pop, Handle Tag, Comment Bubble,
Live Badge). All data-only: full `TextStyle` entries in
`src/data/text-presets.json`. New categories auto-appear in the panel
(derived set). **Constraints:** `fontFamily` must be an
already-shipped stack (44 in `FONT_STACKS`) or it falls back
silently — a genuinely new font needs the fonts catalog + asset
download (NOT Phase 5 scope). No animation field (by design). No
`pro` field (no evidence; stays absent).

### 4.4 Templates — 14 new templates → 60 total + 12 row-less fixed
Full per-item table (name, category, rows, ratio, duration, slots,
items) is in `docs/behavior/P5-TEMPLATES-NEW.md`. New: Logo Reveal
Spin, Logo Reveal Glow (Logo / Intro row); Gaming Intro, Victory
Screen (Gaming / NEW row Gaming); Workout Countdown, Fitness
Challenge (Fitness / NEW row Fitness); Business Pitch, Team Intro
(Business / NEW row Business); Photo Collage, Memory Slideshow
(Social/Vlog / Daily life row); Graduation Day (School / School life
row); Christmas Greeting (Christmas / NEW row Christmas); Birthday
Bash (Celebration / NEW row Celebration); Friends Forever (Social /
Daily life row). All data-only: new ids + items referencing EXISTING
preset/sticker/background ids only (loader + `assertTemplateReferences`
enforce validity at import) + 0–1 slot each (keep the 1-slot-per-template
pattern; 21 of 46 current templates have no slot — new ones follow the
same judgement: a slot only where the template is a media vehicle).
Code (small): add 7 rows to `TEMPLATE_ROWS` (`src/lib/catalog.ts`) +
`TEMPLATE_NAV` (`src/components/TemplatesPanel.tsx`): Outro, Promo,
Gaming, Fitness, Business, Christmas, Celebration. Data: the 12
row-less templates get rows (Outro 6 → `['Outro']`; Promo 6 →
`['Promo']`; append `'Promo'` to product-launch's `['Pro']`).
Template `category` is a free string (loader `reqString` only) — new
categories are data-only.

## 5. File-change plan (for the Phase 5 implementation coordinator)

### Step 0 — Scaffolding + tests first
- New test files: `src/test/v120-stickers.test.ts` (loader accepts all
  20 new bases + new row/category; expanded count 392; every
  `svgTemplate` renders as an image; Pro rule: pro:true ⟺ member of
  a Pro row), `src/test/v120-gifs.test.ts` (all 24 GIF files exist,
  decode to ≥2 frames, loop; search finds each by name and by tag;
  an imported GIF animates in preview AND export), `src/test/v120-text.test.ts`
  (loader accepts all 30 new presets; every `fontFamily` is a shipped
  stack; every preset applies keeping content), `src/test/v120-templates.test.ts`
  (loader accepts all 14 new templates; zero templates with empty
  `rows`; every new row resolves; every new template builds a valid
  project; `assertTemplateReferences` passes).
- Snapshot: record the current catalog counts (29 bases / 232 tiles /
  50 presets / 46 templates) before the edit.

### Step 1 — Stickers (data + 2 small code changes)
- `src/data/stickers.json`: +20 bases (original SVG bodies written by
  the implementation coordinator — each body must be original SVG
  code, never copied from anywhere; `{c1}/{c2}/{c3}` placeholders
  required; loader throws without them).
- `src/lib/catalog.ts`: `STICKER_ROWS` + `Animal Meme`.
- `src/components/StickersPanel.tsx`: `STICKER_NAV` + `Animal Meme`.
- `src/lib/stickers.ts`: `StickerCategory` union + `Food`.
- `giphySticker`: wire it into the GIPHY Stickers filter OR remove
  the field (and the loader's `optBool`) — do not leave it dead.
- Optional: motion specs for new bases where a motion fits
  (`src/lib/stickerAnim.ts` + schema kind); generic loops work
  without one.

### Step 2 — GIFs (data + engine — the biggest Phase 5 item)
- Build script (new, e.g. `scripts/build-gifs.mjs`): procedurally
  draw frames on canvas + encode with `gifenc` → 24 files under
  `public/gifs/` (~2 s loop, ≤320 px). Original content only.
- `src/data/stickers.json`: `gifs[]` replaced with the 24 real GIF
  entries (`id, name, tags, src` → real `.gif` paths); the 12 fake
  JPG entries removed from `gifs[]`.
- New dependency: `gifuct-js` (MIT) for decoding (or an equivalent
  MIT GIF89a decoder — the implementation picks, and records the
  choice + licence in `/LICENSES` + provenance).
- Renderer: frame selection by clip-local time for GIF sticker clips
  AND for imported GIF media; export must sample the same frames
  (currently export samples uncontrolled browser frames — fix this
  as part of the work, with a real exported-MP4 probe proving it).
- Panel: GIPHY section search over name/tags; click adds an
  ANIMATED sticker clip (not a JPG image). `addGifToMedia`'s
  JPG-flattening flow must not apply to bundled GIFs.
- `src/lib/stickers.ts` / `src/components/StickersPanel.tsx`:
  GIF clip kind (new clip kind or sticker-clip with `gifSrc`) —
  the implementation designs this, keeping the segment/clip model
  intact (GIF clips are free clips like stickers).

### Step 3 — Text presets (data only)
- `src/data/text-presets.json`: +30 entries (full `TextStyle`
  each; `fontFamily` from shipped stacks only). New categories
  (3D, Seasonal, Textures, Handwritten) auto-appear in the panel.
- No code change. No animation field. No `pro` field.

### Step 4 — Templates (data + 2 small code changes)
- `src/lib/catalog.ts`: `TEMPLATE_ROWS` + 7 rows (Outro, Promo,
  Gaming, Fitness, Business, Christmas, Celebration).
- `src/components/TemplatesPanel.tsx`: `TEMPLATE_NAV` + the same 7.
- `src/data/templates.json`: +14 templates (items reference EXISTING
  preset/sticker/background ids only); the 12 row-less templates get
  rows; append `'Promo'` to product-launch.
- `docs/BUGS.md`: new CF numbers for anything the verify finds.

### Step 5 — Docs + version
- `docs/PARITY.md`: Phase 5 section; GAP-04/GAP-12/GAP-13 move to
  MATCH only when every P1 item is verified in preview AND export —
  a partial P1 keeps them DIFF. (Note: PARITY's N-TEMPLATES row says
  MATCH while its card said ASSUMED — corrected in this research,
  see §7.)
- `docs/CAPCUT-FIX-2026-11-25.md`: v1.0.20 section.
- `docs/behavior/H-STICKER.md`, `N-TEXTPRESETS.md`,
  `N-TEMPLATES.md`: counts updated (29→49 bases, 50→80 presets,
  46→60 templates) at implementation time.
- Version 1.0.20: package.json + package-lock.json + CHANGELOG +
  HelpCenter + `src/lib/updater.ts` APP_VERSION +
  `audit/run-audit-phase9.mjs`.
- `docs/MASTER-PROMPT.md`: GAP-04/GAP-12/GAP-13 verdicts change ONLY
  when the implementation verifies — not in this research.

### Step 6 — Verify (per-phase loop)
- tsc clean, build pass, unit tests (new files above + full suite).
- Playwright `audit/capcut-fix/v120/verify.mjs` at 5 sizes, 0 page
  errors: every new sticker tile renders + applies as a 3 s clip
  (click AND drag) + drag-to-move in preview works + inspector
  scale/position/rotate apply; every GIF plays in preview (frame
  changes over time) + search finds it by name and by tag + export
  MP4 frames prove the animation (at least 2 GIFs, frames differ
  across time); every new preset applies (keeping content) +
  renders its style; every new template builds a valid project via
  "Use template" + slots fill from chosen media; the 12 fixed
  templates appear under their Outro/Promo rows.
- Re-run v117 + v118 + v119 verifies (no regressions).
- Package as v1.0.20 (delta manifest, zip → Drive, workflow file
  v1020). Do NOT push / touch workflow / message the user.

## 6. Pro / download / GIF APIs

- **Stickers Pro: ROW-EVIDENCE rule.** CapCut v15 shows Pro badges
  on the Vision Board and Pumpkin Spice categories in the Stickers
  sub-nav, and every visible Trending tile in shot 22 carries a Pro
  diamond — but sticker tiles are artwork-only with NO readable
  names, so a diamond can NEVER be attributed to a named Vidora
  base. Vidora's data rule (pro:true ⟺ member of a Pro row) is the
  only evidence-backed assignment, and it is already satisfied by
  the current 14. **All 20 new bases ship `pro: false`** (none is
  assigned to Vision Board or Pumpkin Spice). Phase 9 re-checks the
  Pro set at higher resolution (see §8). Do NOT guess Pro for any
  individual base.
- **Text presets Pro:** no `pro` field exists and no source records
  a Pro badge on a named text preset. The field stays absent; all 30
  new presets are free. ASSUMED for Phase 9.
- **Templates Pro:** `pro` = `featured` (8, identical sets) is the
  current data rule; the loader does not enforce it. All 14 new
  templates ship `pro: false` + `featured: false` (Featured is a
  curated set; no evidence any new template is Pro — CapCut's Pro
  chip results were never seen, v17). If the implementation wants a
  new template featured, that is a product decision, not evidence —
  record it as such.
- **GIFs Pro:** `pro: false` on all 24 (no evidence).
- **Download arrows:** already REAL on stickers (per-tile SVG
  download). New sticker tiles get the same automatically (panel
  behaviour, unchanged). GIF tiles get a download that saves the
  real `.gif` file (not a JPG) — verify in the v120 verify script.
- **GIF APIs — VERIFIED 2026-12-05 (web search, 3+ sources):**
  - GIPHY API: **no longer free for new developers** (dev.to,
    2026: "Giphy has officially started charging for access").
    One source mentions a beta key at 100 calls/hour, but it
    requires signup + 'Powered By GIPHY' attribution and is NOT
    no-key. No GIPHY integration in Phase 5.
  - Tenor API (Google): **SHUT DOWN 2026-06-30** (agentdeals.dev,
    2026-11-26: "Google shut down the Tenor GIF API on June 30,
    2026. New API key sign-ups stopped January 13, 2026… every API
    request now fails with an error"). Dead — do not build on it.
  - KLIPY: free test key 100 calls/hour, production key on request
    via partner dashboard; requires a key + attribution; client-side
    requests only. A key needs the OWNER to sign up — not Phase 5
    scope, and not no-key.
  - memecub: keyless trial 20 searches/day, free plan 1000
    credits/month — meme-focused, not general GIFs; licensing
    unclear ("not for commercial use" for memes). Not a GIF
    catalogue replacement.
  - Imgur API: free for non-commercial use with a key; not a GIF
    search API.
  - **Conclusion: no free no-key general GIF search API is verified
    to exist. Local GIFs with search is the shipped answer.** If the
    owner later signs up for a KLIPY/GIPHY beta key, that is a
    post-Phase-5 integration (needs the key + attribution + a
    network dependency the offline desktop app does not have today).

## 7. Stale cards corrected during this research

- `docs/behavior/H-STICKER.md`: heavily stale — said categories are
  the 8 base categories with default Faces (actual nav is the 12
  data rows, default Trending); "64 shown per page … refine your
  search" (cap removed, grid scrolls uncapped); "3-second sticker
  clip added on a **text track**" (now a Stickers track); "Vidora
  has no downloads or Pro badges" (now per-tile SVG download + ◆
  Pro diamonds); "28 motion presets, **one per base design**" is
  FALSE (18 specs have no matching base, 19 bases have no spec);
  Motion list names do not match the real 28 `motion-*` specs.
  Corrected to the audited behaviour. The 49-base count update is
  left to implementation.
- `docs/behavior/H-TEXTANIM.md`: stale counts — "11 kinds" In/Out
  (actual **31**, `schema/project.ts:85-105`) and "8 original" Loop
  kinds (actual **36**: 8 generic + 28 `motion-*`). Corrected.
- `docs/behavior/N-TEXTPRESETS.md`: mostly current, but search is
  name+description only, NOT category; tiles are NOT "live text
  preview in the preset's own style" — each row shows only the
  preset name in its fill colour; the "grid" is a list with
  4-per-category collapse. Corrected. The 80-preset count update is
  left to implementation.
- `docs/behavior/N-TEMPLATES.md`: stale count "**25 templates**"
  (actual 46); category list wrong (Business/Celebration/Travel/
  Lyric — actual 14 categories, no Business/Celebration); slot flow
  wrong ("slots listed in the Media panel; import a video and click
  a slot" — actual: pickers live in the expanded template card) and
  placeholder label wrong (`"Slot: Hero video"` — actual `"▶
  {label}"`); Phase note wrong (slots are NOT Phase 8 — they exist
  now). Status corrected ASSUMED → MATCH (agrees with PARITY.md
  N-TEMPLATES row). The 60-template count update is left to
  implementation.
- `docs/behavior/L-TEMPLATES-SLOTS.md`: "**35 templates** (25 Phase
  5 + 10 Phase 8)" (actual 46); "**Use template disabled until
  every slot has media**" — FALSE, the button instead expands the
  card (`TemplatesPanel.tsx:243-248`); "**a clip shorter than the
  slot is looped to fill the slot**" — FALSE, video is capped at
  `min(slot, duration)`, no looping (`templates.ts:136-142`);
  picker "lists video/image" — code also includes `gif`; category
  chips wrong (All/Intro/Outro/Social/Promo/Vlog — actual nav is
  For you + 13 rows). Corrected. Status stays ASSUMED (slot flow
  itself is unobserved in CapCut).
- `docs/behavior/L-TEMPLATES-EDITOR.md` / `L-TEMPLATES-HOME.md`:
  "35 templates", "17 chips incl. Relationship, Friendship,
  Family" (actual editor nav is 14 items — For you + 13 rows; no
  Relationship/Friendship/Family rows); HOME said "NOT BUILT —
  Vidora has no home Templates section yet" (the home Templates
  screen EXISTS now — v1.0.14 Hot templates + Create page).
  Corrected.
- `docs/behavior/H-TEXT.md`: one stale line — inspector "Presets,
  Basic, Text to speech, **AI avatars** and Animation" (no
  AI-avatar section exists in `PropertiesPanel.tsx`; only a TTS
  note line; AI text FX is honestly labelled Phase 7 in the panel).
  Corrected.
- `E-FX.md` / `E-TRANS.md`: checked, current (152 effects / 95
  transitions post-Phase 4). No correction needed.

## 8. Open checks for the parent (CapCut Web, before/during implementation)

Run these in the cloud browser (capcut.com, signed-in session) and
file the results in `audit/capcut-fix/v120/` before the implementation
coordinator finishes. Note: Web has NO Stickers tab (its Elements
panel has the Stickers/Giphy sections instead), so checks 1–2 use
Elements; checks 3–5 use the Text and Templates tabs.

1. **Web Elements → Stickers section:** open Elements, find the
   Stickers section — list the sticker names/rows shown (if any are
   named), which carry a Pro diamond, and whether there is a search
   box. This checks whether Web's sticker offering names anything
   Vidora's rows miss.
2. **Web Elements → Giphy section:** open Elements, find the Giphy
   section — does it have GIFs / Stickers sub-tabs? Is there a
   "Search GIPHY" box? What do the first 6 GIF tiles show (describe
   the thumbnails)? Do GIF tiles animate on hover? This is the only
   Web evidence for GIPHY behaviour — it validates the local-GIF
   search shape.
3. **Web Text tab → Templates rows, Pro per tile:** for each Templates
   row (Trending, Classic, Hits, B.Duck, Nailoong, Free Fire, Icons,
   Title, 3D, Retro) record the first 6 tile names + which named
   tiles carry a Pro diamond. Same for the Effects sub-tab rows
   (Trending, Black Friday, Classic, Hits, B.Duck, Food, Textile
   Art, Manuscript, Metal). This settles whether text presets carry
   Pro badges at all (Phase 5 assumes none).
4. **Web Templates tab → Outro + Promo rows:** open the Templates
   tab, scroll to the Outro row and the Promo row — record the first
   6 template names + durations in each. This is the ONLY source
   that names Outro/Promo templates; it checks Vidora's 6+6 against
   the real kinds (are they title cards? logo stings? sale cards?).
5. **Text animation tabs — resolve Loop vs Combo:** open a text clip's
   inspector Animation section on Web and record the exact sub-tab
   names (In / Out / Loop, or In / Out / Combo, or something else)
   and what the third tab contains. This resolves the disagreement
   between WEB-CHECK-2026-11-23 (Loop) and FULL-WALKTHROUGH +
   desktop v09 (Combo).

## 9. §J per-item report (research)

| ID | CapCut behaviour + sources | Vidora today | Verdict |
|---|---|---|---|
| P5-ST-ANIMALS | Cats, butterfly, dog (v15; v03) | No animal art | DIFF — 6 new bases (P5-STICKERS-NEW.md) |
| P5-ST-BUTTONS | Red SUBSCRIBE button, FOLLOW badge, "Thanks FOR WATCHING" (v15, shot 22, v03) | Speech bubbles only | DIFF — 4 new bases |
| P5-ST-SEASONAL | Christmas tree, "4" countdown (v03); Christmas row holds non-seasonal bases | No Christmas-specific art | DIFF — 4 new bases |
| P5-ST-FOOD | Food row holds non-food bases | No food art; no Food category | DIFF — 4 new bases + Food category (code) |
| P5-ST-PLAYFUL | Skull (v15 Trending) | No skull/rainbow/mushroom | DIFF — 2 new bases (Rainbow, Mushroom; skull deliberately NOT copied as a named look — generic mushroom/rainbow instead) |
| P5-ST-ROWMEME | Animal Meme row (shot 22, v03) | No such row | DIFF — Animal Meme row (code) |
| P5-ST-ROWFREEFIRE | Free Fire row (shot 22) | No such row | INTENTIONAL-DIFF — licensed game brand; no Free Fire row or content |
| P5-ST-GIPHYSTICK | `giphySticker` field | Validated, never read; panel uses hard-coded category filter | DIFF — wire it into the filter or remove the field |
| P5-GIF-LOCAL | GIPHY GIFs / Stickers + "Search GIPHY" (v15) | 12 still JPGs, no decoder, no search over real GIFs | DIFF — 24 real local GIFs + decoder + renderer + search (engine work) |
| P5-GIF-API | GIPHY/Tenor/KLIPY/memecub (web search §6) | No integration | INTENTIONAL-DIFF — no verified free no-key API exists; GIPHY charges, Tenor is dead, KLIPY needs a key. Local GIFs ship instead. |
| P5-GIF-IMPORT | Imported GIFs as media | Work as stills only (uncontrolled browser frames) | DIFF — imported GIFs animate via the new decoder path |
| P5-TX-3D | 3D / Title rows (Web); 3D In category (v09) | No 3D preset | DIFF — 6 new presets |
| P5-TX-SEASONAL | Black Friday / Christmas rows (Web + desktop rail) | No seasonal preset | DIFF — 6 new presets |
| P5-TX-TEXTURE | Food / Textile Art / Manuscript / Metal rows (Web Effects) | No material preset | DIFF — 6 new presets |
| P5-TX-HAND | Caveat font ships, unused by any preset | No handwritten preset | DIFF — 4 new presets |
| P5-TX-TITLES | Titles row exists (14 presets) | Titles 14 | DIFF — +4 presets (depth) |
| P5-TX-SOCIAL | Social 6 | Social 6 | DIFF — +4 presets (depth) |
| P5-TX-ANIM | Animation In/Out/Loop vs In/Out/Combo (sources disagree) | Loop kept; presets carry no animation | ASSUMED — Loop stays; §8 check 5 resolves the disagreement for Phase 9 |
| P5-TP-ROWLESS | Outro/Promo rows (Web only; desktop has none) | 12 templates with `rows: []`; no Outro/Promo nav rows | DIFF — 7 new nav rows (code) + row assignment (data) |
| P5-TP-LOGO | Logo reveal section (Web) | No logo template | DIFF — 2 new templates |
| P5-TP-GAMING | Gaming section (Web) | None | DIFF — 2 new templates |
| P5-TP-FITNESS | Fitness section (Web) | None (Sports 2 are vlogs) | DIFF — 2 new templates |
| P5-TP-BUSINESS | Business / Business 16:9 / Course Promo (Web) | None | DIFF — 2 new templates |
| P5-TP-COLLAGE | Collage / Slideshow sections (Web) | None | DIFF — 1 + 1 new templates |
| P5-TP-GRAD | Graduation section (Web) | None | DIFF — 1 new template |
| P5-TP-XMAS | Christmas / Christmas Promo (Web) | None | DIFF — 1 new template |
| P5-TP-CELEB | Celebrate / Friends sections (Web) | None | DIFF — 2 new templates |
| P5-TP-VIEWS | Cards show view counts + clip counts (desktop) | Duration + item count, no views | INTENTIONAL-DIFF — Vidora has no view-count backend; inventing counts would be fake data |
| P5-PRO | Pro diamonds on named sticker/text/template tiles | Pro:true only via the row rule (stickers) / featured set (templates); text presets have no pro field | MATCH for the rule; ASSUMED for individual tiles — sticker tiles are artwork-only (no names), text Pro unrecorded, template Pro results never seen; Phase 9 re-check (see §6, §8) |

## 10. ASSUMED (carried into implementation)

1. **Sticker Pro per tile** — tiles are artwork-only; diamonds cannot
   be attributed to named bases (§6). All new bases `pro: false`.
2. **Text preset Pro** — no source records a Pro badge on a named
   text preset; the `pro` field stays absent (§8 check 3 may change
   this).
3. **Template Pro for new templates** — `featured` is a curated set,
   not evidence; all 14 new templates `pro: false` + `featured:
   false`.
4. **Sticker apply model** — no CapCut evidence for click-vs-drag,
   target track, default duration, or preview resize (all sources
   browse only). Vidora's 3 s clip on the Stickers track + inspector
   controls + drag-to-move stays as the honest best-effort shape.
5. **GIF loop behaviour** — no source states GIF durations or loop
   behaviour; ~2 s loops are the implementation's choice (matches
   the existing GIF-export 10 fps / ≤320 px shape and the sticker
   2 s loop cycles).
6. **Text animation Loop vs Combo** — unresolved; Vidora keeps Loop.
7. **Template slot flow** — never observed in CapCut ("Use template"
   never clicked in any recording); 1-slot-per-template + pickers in
   the expanded card stays ASSUMED.
8. **2 s default segment length** (Phase 1) — still unobserved in
   CapCut; unchanged by Phase 5.
9. **CapCut's catalogue changes over time** (seasonal rotation:
   Free Fire present Nov 23, gone Nov 25; Christmas appears Nov 25;
   GIPHY appears Dec 3). The target lists are a 2026-12-05 snapshot
   — if the implementation finds a CapCut name retired, it
   substitutes the nearest same-kind look and notes it.
10. **Template categories, Tools download arrow, template Pro flags,
    snap-line look, B-SEGLINK split rule** — carried from Phase 3/4.

## 11. Deliverables of this research

- `audit/capcut-fix/v120/RESEARCH.md` (this file)
- `docs/behavior/P5-STICKERS-NEW.md` (20 new sticker bases + 24 GIFs)
- `docs/behavior/P5-TEXT-NEW.md` (30 new text presets)
- `docs/behavior/P5-TEMPLATES-NEW.md` (14 new templates + 12 row-less fixes)
- `docs/behavior/H-STICKER.md`, `H-TEXTANIM.md`,
  `N-TEXTPRESETS.md`, `N-TEMPLATES.md`, `L-TEMPLATES-SLOTS.md`,
  `L-TEMPLATES-EDITOR.md`, `L-TEMPLATES-HOME.md`, `H-TEXT.md`:
  stale claims corrected (§7). No app source file touched; no
  version bump; no push; no workflow change; no user message.
