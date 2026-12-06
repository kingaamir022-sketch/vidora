# P5-STICKERS-NEW — 20 new sticker bases + 24 real GIFs (Phase 5)

- **Phase:** 5 (implementation target v1.0.20)
- **Reference behaviour:** CapCut desktop Stickers tab (video v15,
  Dec 3 — freshest; screenshot 22; video v03). Sub-nav rows: Trending,
  Black Friday, Christmas, Vision Board (Pro), Classic, NEW, Shapes,
  Plog, Cyber, Stylish, Food, Pumpkin Spice (Pro), GIPHY (GIFs /
  Stickers + "Search GIPHY"). Tiles are 2-column artwork-only images
  with a Pro diamond top-left and download ↓ bottom-right. Sticker
  tile names are NEVER printed — kinds are read from artwork only.
  No sticker is ever applied in any CapCut recording (all browsing
  only), so the apply model is ASSUMED (see RESEARCH.md §10.4).
  All Vidora sticker artwork and names are ORIGINAL procedural SVG —
  no reference sticker art or names are copied.
- **Where it lives:** `src/data/stickers.json` (`bases[]`, `gifs[]`);
  `src/lib/stickers.ts` (`STICKER_CATALOG` = bases × 8 palettes);
  `src/components/StickersPanel.tsx` (nav `STICKER_NAV`, GIPHY
  section); rendering `src/components/PreviewArea.tsx`
  (`renderStickerFrame`); motion `src/lib/stickerAnim.ts`.

## 1. New sticker bases (20 → 49 bases, 392 tiles)

Every base: original SVG body with `{c1}/{c2}/{c3}` placeholders
(loader throws without them), `pro: false`, `giphySticker: false`.
Palettes (8): violet, sunset, forest, rose, ocean, gold, mono, candy.

| # | id | Name | Category | Rows | CapCut kind (evidence) |
|---|---|---|---|---|---|
| 1 | cat | Cat | Nature | Animal Meme, Trending | Cats (v15 Trending tiles; v03 cat) |
| 2 | dog | Dog | Nature | Animal Meme, Trending | Dogs (v15 GIPHY GIF thumbnails) |
| 3 | butterfly | Butterfly | Nature | Animal Meme, Trending | Butterflies (v15 Trending; v03 butterfly) |
| 4 | bird | Bird | Nature | Animal Meme | Animals kind (row gap) |
| 5 | bee | Bee | Nature | Animal Meme | Animals kind (row gap) |
| 6 | rabbit | Rabbit | Nature | Animal Meme | Animals kind (row gap) |
| 7 | subscribe-btn | Subscribe Button | Badges | Trending, Stylish | Red `SUBSCRIBE` button (v15 Trending) |
| 8 | follow-badge | Follow Badge | Badges | Trending, Stylish | Red/blue `FOLLOW` badge (v03) |
| 9 | like-btn | Like Button | Badges | Stylish | Text-button kind (row gap) |
| 10 | thanks-banner | Thanks Banner | Speech | Stylish, NEW | "Thanks FOR WATCHING" lettering (shot 22) |
| 11 | xmas-tree | Christmas Tree | Celebration | Christmas, Trending | Christmas tree (v03) |
| 12 | snowman | Snowman | Celebration | Christmas | Seasonal kind (row gap) |
| 13 | gift-box | Gift Box | Celebration | Christmas, Trending | Seasonal kind (row gap) |
| 14 | candy-cane | Candy Cane | Celebration | Christmas | Seasonal kind (row gap) |
| 15 | pizza | Pizza Slice | Food | Food | Food kind (row gap — Food row holds no food art today) |
| 16 | coffee | Coffee Cup | Food | Food, Plog | Food kind (row gap) |
| 17 | burger | Burger | Food | Food | Food kind (row gap) |
| 18 | ice-cream | Ice Cream | Food | Food | Food kind (row gap) |
| 19 | rainbow | Rainbow | Nature | NEW, Plog | Playful kind (row gap) |
| 20 | mushroom | Mushroom | Nature | NEW, Cyber | Playful kind (row gap) |

New nav row: **Animal Meme** (code: `STICKER_ROWS` in
`src/lib/catalog.ts` + `STICKER_NAV` in `StickersPanel.tsx`).
New category: **Food** (code: `StickerCategory` union in
`src/lib/stickers.ts` + any place categories are enumerated; panel
nav is row-driven). No new base goes to Vision Board or Pumpkin
Spice (the Pro rows) — all 20 are `pro: false` by the row rule
(RESEARCH.md §6). Skull deliberately NOT added as a named look
(CapCut's skull tile is a seasonal Halloween look; Mushroom/Rainbow
cover the playful kind without copying it).
Optional (not required): motion specs for new bases where a motion
fits (`src/lib/stickerAnim.ts` + schema kind); generic loops work
without one. Also fix `giphySticker`: wire it into the GIPHY
Stickers filter or remove the field — do not leave it dead.

## 2. What "done" means for stickers

- All 20 bases load (loader accepts; expanded count 392); every
  `svgTemplate` renders as an image in the panel and in the preview.
- Each new base appears under every row in its `rows` list at all 5
  sizes, and under NO row it is not assigned to.
- Click AND drag apply: a 3 s clip on the Stickers track at the
  playhead, selected; drag-to-move in preview works; inspector
  scale/position/rotate apply; per-tile SVG download saves the SVG.
- Pro rule test: `pro: true` ⟺ member of Vision Board or Pumpkin
  Spice (all 20 new bases false).

## 3. Real GIFs (24 → GIPHY section becomes real)

Each GIF: real `.gif` under `public/gifs/`, ~2 s loop, ≤320 px,
procedurally generated from original canvas-drawn frames with
`gifenc` (already a dependency) by a build script (e.g.
`scripts/build-gifs.mjs`). No third-party GIF content, no downloaded
GIFs. Data list reuses the `gifs[]` shape (`id, name, tags, src`)
with `src` pointing at the real `.gif` files. The 12 fake JPG
entries are REMOVED from `gifs[]` (their JPGs stay as AI clip
posters under `/ai-library/clips/posters/`).

| # | id | Name | Tags | Motion (2 s loop) |
|---|---|---|---|---|
| 1 | gif-confetti-rain | Confetti Rain | party, celebration, confetti | Coloured pieces fall + sway |
| 2 | gif-firework-pop | Firework Pop | party, fireworks, boom | Burst expands + fades |
| 3 | gif-balloon-float | Balloon Float | party, balloon, up | Balloon bobs upward, string sways |
| 4 | gif-party-popper | Party Popper | party, pop, celebrate | Cone pops, streamers burst |
| 5 | gif-falling-snow | Falling Snow | winter, snow, weather | Flakes drift down |
| 6 | gif-rain-drops | Rain Drops | weather, rain, drops | Streaks fall, splash rings |
| 7 | gif-ocean-wave | Ocean Wave | nature, sea, wave | Wave crest rolls left→right |
| 8 | gif-falling-leaves | Falling Leaves | nature, autumn, leaves | Leaves flutter down |
| 9 | gif-bouncing-ball | Bouncing Ball | motion, ball, bounce | Ball bounces with squash |
| 10 | gif-spinning-star | Spinning Star | motion, star, spin | Star rotates + pulses |
| 11 | gif-orbiting-dots | Orbiting Dots | motion, orbit, dots | Dots orbit a centre |
| 12 | gif-pulsing-rings | Pulsing Rings | motion, rings, pulse | Rings expand outward |
| 13 | gif-beating-heart | Beating Heart | love, heart, beat | Heart scales lub-dub |
| 14 | gif-floating-hearts | Floating Hearts | love, hearts, float | Small hearts rise + fade |
| 15 | gif-heart-burst | Heart Burst | love, heart, burst | Heart pops into particles |
| 16 | gif-sparkle-heart | Sparkle Heart | love, sparkle, heart | Heart with twinkling sparkles |
| 17 | gif-blinking-sale | Blinking SALE | sale, text, deal | "SALE" text blinks on/off |
| 18 | gif-new-badge | NEW Badge | new, badge, text | "NEW" badge pulses |
| 19 | gif-arrow-bounce | Arrow Bounce | arrow, point, text | Arrow bounces down |
| 20 | gif-star-twinkle | Star Twinkle | star, sparkle, shine | Star twinkles |
| 21 | gif-wobble-blob | Wobble Blob | funny, blob, wobble | Blob wobbles side to side |
| 22 | gif-jumping-dot | Jumping Dot | funny, dot, jump | Dot hops |
| 23 | gif-swinging-pendulum | Swinging Pendulum | motion, swing, pendulum | Pendulum swings |
| 24 | gif-rolling-ball | Rolling Ball | motion, ball, roll | Ball rolls across |

Engine work (not data-only): decoder (`gifuct-js`, MIT — new
dependency; record in `/LICENSES` + provenance), frame selection by
clip-local time in the renderer, export parity (export must sample
the same frames — currently export samples uncontrolled browser
frames), panel search UI (local substring over name/tags), and making
imported user GIFs animate through the same decoder path.
**Trap:** do not ship a `.gif` `src` through the current
`addGifToMedia` JPG flow — it flattens to a still image.

## 4. What "done" means for GIFs

- All 24 GIF files exist, decode to ≥2 frames, loop; search finds
  each by name and by tag.
- Clicking a GIF adds an ANIMATED sticker clip (not a JPG image);
  the preview shows frames changing over time; scrubbing shows
  different frames.
- Export MP4 frames prove the animation for at least 2 GIFs
  (frames differ across time, matching the preview's frames).
- An imported user GIF animates in preview AND export through the
  same decoder path.
- GIF tile download saves the real `.gif` file.

## 5. How it is tested

- Unit: `src/test/v120-stickers.test.ts` (loader, 392 count,
  svgTemplate renders, Pro rule), `src/test/v120-gifs.test.ts`
  (files exist, decode, loop, search, imported-GIF animation).
- Playwright `audit/capcut-fix/v120/verify.mjs` at 5 sizes, 0 page
  errors: every new sticker tile renders + applies (click AND drag)
  + drag-to-move + inspector controls; every GIF plays in preview +
  search by name and by tag; export MP4 probes for 2 GIFs.
- Re-run v117 + v118 + v119 verifies (no regressions).

## Status

RESEARCH (Phase 5) — not implemented. Counts today (v1.0.19): 29
bases / 232 tiles, 12 fake JPG "GIFs", 0 real GIFs.
