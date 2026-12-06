# P5-TEXT-NEW — 30 new text presets (Phase 5)

- **Phase:** 5 (implementation target v1.0.20)
- **Reference behaviour:** CapCut Web Text tab
  (WEB-CHECK-2026-11-23.md §2; FULL-WALKTHROUGH-2026-11-23.md):
  sub-tabs Templates / Effects (/ AI text FX); Templates rows
  Trending, Classic, Hits, B.Duck, Nailoong, Free Fire, Icons, Title,
  3D, Retro; Effects rows Trending, Black Friday, Classic, Hits,
  B.Duck, Food, Textile Art, Manuscript, Metal. Desktop Text tab
  (video v03): Add text, Yours, Text effects, Text template,
  Trending, Black Friday, Christmas, Classic, Auto captions. No
  preset is ever applied and no text is edited on canvas in any
  recording, so preset contents are evidenced only by the Basic
  inspector controls (font, size 20 default, bold/italic/underline,
  fill, stroke, background, shadow, glow, opacity, transform) — NOT
  by a stated font+size+colour+animation bundle. All Vidora preset
  names and styles are ORIGINAL.
- **Where it lives:** `src/data/text-presets.json` (flat array);
  `src/lib/text.ts` (`TEXT_STYLE_PRESETS`,
  `TEXT_PRESET_CATEGORIES` derived by `new Set(...)`); Text panel
  preset grid (`src/components/TextPanel.tsx`); rendering
  `src/components/PreviewArea.tsx` (`renderTextFrame`).

## 1. New presets (30 → 80 total)

Every preset: a full `TextStyle` entry (`id, name, category,
description, style` — content, fontFamily, fontSize, fill,
fillGradient, bold, italic, underline, align, lineSpacing,
strokeColor, strokeWidth, backgroundColor, backgroundPadding,
shadow, glow). **Constraints:** `fontFamily` must be an
already-shipped stack (44 in `FONT_STACKS`) or it falls back
silently — a genuinely new font needs the fonts catalog + asset
download (NOT Phase 5 scope). **No animation field** (by design —
In/Out/Loop are per-clip choices set afterwards). **No `pro`
field** (no evidence; stays absent).

| # | id | Name | Category | Style notes |
|---|---|---|---|---|
| 1 | extruded-block | Extruded Block | 3D | Heavy display face, layered offset shadow = extruded depth |
| 2 | chrome-bevel | Chrome Bevel | 3D | Metal gradient fill + hard offset shadow |
| 3 | neon-3d | Neon 3D | 3D | Glow enabled + offset shadow, dark background box |
| 4 | pop-shadow-3d | Pop Shadow 3D | 3D | Bold face, large flat offset shadow |
| 5 | layered-depth | Layered Depth | 3D | Two-tone stacked shadows, serif display face |
| 6 | isometric-title | Isometric Title | 3D | Skewed-feel via tight line spacing + double shadow |
| 7 | christmas-lights | Christmas Lights | Seasonal | Red/green gradient fill, glow enabled |
| 8 | black-friday-deal | Black Friday Deal | Seasonal | Black background box, gold fill, extra-bold |
| 9 | halloween-spook | Halloween Spook | Seasonal | Orange fill, dark background box, wide tracking feel |
| 10 | new-year-gold | New Year Gold | Seasonal | Gold gradient fill, glow enabled |
| 11 | valentine-rose | Valentine Rose | Seasonal | Rose fill, soft shadow, script face (Caveat) |
| 12 | summer-splash | Summer Splash | Seasonal | Ocean gradient fill, bold rounded face |
| 13 | metal-plate | Metal Plate | Textures | Metal gradient fill, dark stroke, steel feel |
| 14 | gold-foil | Gold Foil | Textures | Gold gradient fill + glow, serif face |
| 15 | marble-serif | Marble Serif | Textures | Light fill, subtle shadow, elegant serif |
| 16 | wood-type | Wood Type | Textures | Warm brown fill, background box, slab face |
| 17 | denim-stamp | Denim Stamp | Textures | Blue fill, strong stroke, stamped feel |
| 18 | neon-sign | Neon Sign | Textures | Glow enabled, dark background box, mono/script face |
| 19 | marker-note | Marker Note | Handwritten | Caveat face, dark fill, slight rotate feel via style |
| 20 | chalk-board | Chalk Board | Handwritten | Light fill, dark background box, Caveat face |
| 21 | brush-script | Brush Script | Handwritten | Caveat face, bold, ink fill |
| 22 | pencil-sketch | Pencil Sketch | Handwritten | Grey fill, light stroke, Caveat face |
| 23 | cinematic-wide | Cinematic Wide | Titles | Wide-feel caps, letterspaced look, thin stroke |
| 24 | breaking-news | Breaking News | Titles | Red background box, white extra-bold fill |
| 25 | magazine-cover | Magazine Cover | Titles | Serif display face, tight line spacing |
| 26 | podcast-title | Podcast Title | Titles | Rounded bold face, gradient fill |
| 27 | hashtag-pop | Hashtag Pop | Social | Bold face, accent fill, background box |
| 28 | handle-tag | Handle Tag | Social | Mono face, muted fill, background box |
| 29 | comment-bubble | Comment Bubble | Social | Rounded face, white fill on dark background box |
| 30 | live-badge | Live Badge | Social | Red background box, white bold fill |

New categories (4): **3D, Seasonal, Textures, Handwritten** — they
auto-appear in the panel (derived set, `src/lib/text.ts:60`). No
code change needed for categories. Existing categories after Phase 5:
Titles 18, Subtitles 11, Effects 10, Social 10, Retro 5, Minimal 4,
3D 6, Seasonal 6, Textures 6, Handwritten 4 = 80.

## 2. What "done" means

- All 30 presets load (loader accepts; count 80); every
  `fontFamily` is a shipped stack (test asserts this).
- Each preset applies: with a text clip selected it replaces the
  style KEEPING the content; with none selected it creates a new
  3 s text clip at the playhead with the preset's sample content.
- Each preset renders its style in the preview (fill/gradient/
  stroke/shadow/glow/background as specified) and the same way in
  export (canvas export renders the same path).
- New categories appear in the panel with their presets grouped
  under them (first 4 shown, rest behind "View all" — existing
  behaviour).

## 3. How it is tested

- Unit: `src/test/v120-text.test.ts` (loader accepts all 30;
  every `fontFamily` is a shipped stack; every preset applies
  keeping content).
- Playwright `audit/capcut-fix/v120/verify.mjs` at 5 sizes, 0 page
  errors: every new preset tile renders + applies + shows its
  style in the preview; category groups render.
- Re-run v117 + v118 + v119 verifies (no regressions).

## Status

RESEARCH (Phase 5) — not implemented. Counts today (v1.0.19): 50
presets in 6 categories. Animation note: In/Out/Loop vs In/Out/
Combo is unresolved in the sources (Web check says Loop; full
walkthrough + desktop v09 say Combo) — Vidora keeps Loop (ASSUMED);
see RESEARCH.md §8 check 5.
