# P4-FX-NEW — Phase 4 new effect kinds (research, no code yet)

- **Phase:** 4 (effects expansion: 76 → 152 effects)
- **Reference behaviour:** CapCut Desktop Effects tab, Video effects rows
  Trending / New Year / Classic / Magic cutout / NEW / Hits / Intro & Outro /
  Wild Pics / Party / Motion / 3D / Light / Edits, and Body effects rows
  Trending / Pro / Clone / Glowing lines / Stroke (video v15, f012–f019;
  Web check 2026-11-25 §2; capcut.com AI-effects guide; capcutguide.com
  effects guide). Video effects are whole-frame looks; Body effects are
  person-centred (the tile shows a person with the effect on the body/face
  only). CapCut names are content — every Vidora name below is ORIGINAL.
- **Apply model (unchanged, v1.0.16 GAP-02):** drag a tile onto the timeline
  clip, or click its "+" — a SEGMENT appears on an "Effects N" track above
  the clip at the playhead (2 s default, ASSUMED). Click the segment = teal
  outline; right rail shows Basic (Intensity + p1/p2 sliders where the
  effect defines them); drag moves it, either edge resizes it, Backspace
  deletes it. The effect applies ONLY within the segment's span, in preview
  AND export. A plain tile click does NOT apply.
- **Engine rule:** a new GLSL effect is DATA ONLY — one JSON entry in
  `src/data/glsl-effects.json` with a new shader `body` (uniforms u_tex,
  u_res, u_time, u_intensity, u_p1, u_p2; see `src/lib/glsl.ts`). Its
  `category` must be one of the six GLSL categories (Colour, Light,
  Distort, Stylize, Retro, Motion — validated by `src/lib/catalog.ts`);
  its `rows.video` / `rows.body` must be CapCut nav rows. Thumbnails are
  auto-generated (test gradient through the shader). No new classic (CSS)
  entries are planned — the 14 CSS/pixel formulas already cover basic
  grades; every new look below is a GLSL shader.
- **Where it lives:** `src/data/glsl-effects.json` (new entries) +
  `src/data/effects.json` (unchanged) + `src/lib/glslEffects.ts`
  (loader only) + `src/components/EffectsPanel.tsx` (nav rows, unchanged).
  The 10 row-less GLSL effects (pixel-mosaic, wave-bend, ripple-pond,
  barrel-bend, pinch, stretch-warp, wobble, eight-mm, cross-process,
  lomo-pop) get rows in the same data edit — Phase 3's Phase 5 content gap.

## New kinds (each row = one new GLSL entry; Pro stays `false` — see below)

### Frame effects (NEW KIND — no Vidora equivalent)
| Vidora name (original) | CapCut kind it answers | Category | Rows (video) | Look |
|---|---|---|---|---|
| Thorn Border | Thorn Frame (v15 f012) | Stylize | Classic, Edits | Spiky thorn frame drawn over the frame edges; the video stays visible inside |
| Sparkle Border | Sparkle Frame (v15 f013) | Stylize | New Year, Edits | Glittering sparkle frame around the edges |

### Orbit / planet (NEW KIND)
| Vidora name | CapCut kind | Category | Rows | Look |
|---|---|---|---|---|
| Orbit Rings | Planets Orbit (v15 f012) | Motion | Trending, Motion | Small glowing orbs orbit a centre point over the video |

### Glass (NEW KIND)
| Vidora name | CapCut kind | Category | Rows | Look |
|---|---|---|---|---|
| Glass Shatter | Glass Fracture (v15 f013) | Distort | Magic cutout, Wild Pics | Frame cracks into refractive glass shards |
| Glass Refract | Glass Collapse (v15 f013) | Distort | Magic cutout | Image bends as if seen through collapsing glass |

### Light falls, flashes, zooms (EXTENDS Light/Motion)
| Vidora name | CapCut kind | Category | Rows | Look |
|---|---|---|---|---|
| Light Cascade | Light Fall (v15 f015) | Light | Light, Hits | Streaks of light fall from the top of the frame |
| Diamond Flash | Diamond Zoom (v15 f014) | Light | Light, Hits | Zoom punch with a diamond-shaped flash |
| White Burst | White Flash (v15 f014) | Light | Light | Whole frame flashes white, then clears |
| Flash Zoom | — (zoom + flash family) | Motion | Motion, NEW | Fast zoom-in with a white flash at the peak |

### Smoke / pulse / web (EXTENDS Motion/Hits)
| Vidora name | CapCut kind | Category | Rows | Look |
|---|---|---|---|---|
| Smoke Glitch | Smoky Glitch (v15 f016) | Motion | Hits, Motion | Smoke drifts across a glitching frame |
| Pulse Cross | Cross Pulse (v15 f015) | Motion | Motion, NEW | A cross-shaped pulse expands from the centre |
| Web Zoom | Cobweb Zoom (v15 f016) | Distort | Motion, NEW | Zoom with a cobweb-line overlay |

### Particle overlays — rain, snow, dust, confetti, fireworks (NEW KIND)
CapCut's Overlay family is light leaks, bokeh, dust, rain, snow
(sheetly.org CapCut cheat sheet; capcut.com transitions page). Vidora has
no particle overlays today.
| Vidora name | CapCut kind | Category | Rows | Look |
|---|---|---|---|---|
| Snowfall | Snowfall Blast (v15 f012) | Light | New Year, Party | Snowflakes fall over the video |
| Confetti Burst | Party / New Year | Light | Party, New Year | Confetti bursts and falls |
| Firework Burst | Party | Light | Party | Firework blooms over the video |
| Rain Veil | Rain overlay | Light | Light | Rain streaks over the video |
| Dust Motes | Dust overlay | Light | Light | Dust motes drift in light |
| Bokeh Drift | Bokeh overlay | Light | Light | Soft bokeh circles drift |
| Ember Drift | Party | Light | Party, NEW | Glowing embers float upward |

### 3D (EXTENDS the 3D row — today only tilt-shift sits there)
| Vidora name | CapCut kind | Category | Rows | Look |
|---|---|---|---|---|
| Perspective Tilt | 3D row | Distort | 3D | Frame tilts in 3D perspective |
| Depth Tilt | 3D row | Distort | 3D | Frame tilts with a depth falloff |
| Card Flip | 3D row | Motion | 3D, Motion | Frame flips like a card |

### Distortion (EXTENDS Distort)
| Vidora name | Category | Rows | Look |
|---|---|---|---|
| Warp Stretch | Distort | Wild Pics | Image stretches and warps |
| Bulge | Distort | Wild Pics | Centre bulges outward |
| Twirl | Distort | Wild Pics | Image twirls around the centre |
| Melt | Distort | Wild Pics, Edits | Image melts downward |
| Shatter | Distort | Wild Pics | Image shatters into pieces |
| Slice Shift | Distort | Edits | Horizontal slices shift apart |
| Pixel Sort | Distort | Edits, NEW | Pixels sort into streaks |

### Colour (EXTENDS Colour)
| Vidora name | Category | Rows | Look |
|---|---|---|---|
| Teal Orange | Colour | Trending | Cinematic teal shadows / orange highlights |
| Golden Hour | Colour | Trending, Party | Warm golden-hour grade |
| Frost Blue | Colour | NEW | Cold blue grade |
| Rose Tint | Colour | NEW | Warm rose grade |
| Infrared | Colour | Wild Pics | Infrared false-colour look |
| Night Vision | Colour | Wild Pics | Green night-vision look |
| X-Ray | Colour | Wild Pics | Inverted-luminance X-ray look |
| Pop Art | Colour | NEW, Party | High-contrast pop-art poster look |

### Stylize (EXTENDS Stylize)
| Vidora name | Category | Rows | Look |
|---|---|---|---|
| Watercolor | Stylize | Magic cutout, Edits | Watercolour-painting look |
| Charcoal | Stylize | Magic cutout | Charcoal-drawing look |
| Mosaic Tile | Stylize | Magic cutout, Edits | Mosaic-tile look |
| Stained Glass | Stylize | Magic cutout | Stained-glass look |
| Neon Sign | Stylize | NEW, Party | Neon-sign glow look |
| ASCII Art | Stylize | NEW, Edits | ASCII-text-art look |
| Grid Manga | Stylize | Edits | Manga-panel grid overlay (v15 f015 tile "Grid Manga") |
| Cutout Glow | Stylize | Magic cutout | **APPROXIMATION:** edge-based glow that suggests a cutout subject — no person tracking; the glow follows high-contrast edges across the whole frame. Labelled honestly in the UI. True subject isolation needs segmentation (Phase 7). |
| Cutout Outline | Stylize | Magic cutout | **APPROXIMATION:** edge-detect outline that suggests a cutout subject — whole-frame edges, not the person. Labelled honestly in the UI. True subject isolation needs segmentation (Phase 7). |

### Retro (EXTENDS Retro)
| Vidora name | Category | Rows | Look |
|---|---|---|---|
| VHS Tracking | Retro | NEW | VHS tracking-line wobble |
| Film Burn | Retro | NEW, Intro & Outro | Film-burn light leak at the edges |
| Super 8 | Retro | NEW | Super-8 grain + flicker + frame jitter |
| Silent Film | Retro | Intro & Outro | Silent-film sepia + scratches + flicker |
| Disco Lights | Retro | Party | Disco light flashes |
| Flash Frame | Retro | Intro & Outro | Vignette-flash frame (Vignette flash kind, v15 f016) |

### Motion (EXTENDS Motion)
| Vidora name | Category | Rows | Look |
|---|---|---|---|
| Zoom Punch | Motion | Motion | Hard zoom punch on the beat |
| Whip Pan | Motion | Motion | Whip-pan motion blur |
| Speed Lines | Motion | Motion | Speed lines radiate from the centre |
| Strobe | Motion | Motion, Party | Strobe flashing |
| Jitter | Motion | Motion | Small random frame jitter |
| Bounce | Motion | Motion | Frame bounces gently |
| Trail Zoom | Motion | Motion | Zoom with a motion trail |

### Light (EXTENDS Light)
| Vidora name | Category | Rows | Look |
|---|---|---|---|
| Light Sweep | Light | Light, Intro & Outro | A band of light sweeps across |
| Prism Rays | Light | Light | Prism rainbow rays |
| Aurora | Light | Light, NEW | Aurora ribbons across the frame |
| Candle Flicker | Light | Light | Warm flickering candle light |
| Spotlight | Light | Intro & Outro, Light | A spotlight cone over the frame |

## Body effects — HONEST APPROXIMATIONS (no person tracking in Vidora)

CapCut Body effects are person-centred: the effect follows the detected
person (Clone duplicates the person; Glowing lines outline the figure;
Face Glitch glitches the face; Lightning Eyes puts lightning on the eyes;
v15 f017–f019; Web check §2; capcutguide.com §"Use Body effects").
**Vidora has no person segmentation or tracking.** The 12 entries below
are whole-frame shaders that mimic the LOOK (edge outlines, centre-weighted
regions, offset duplicates) — they are labelled as approximations in the
card and in the UI, and they must never be described as tracking the
person. True person-tracked body effects need a segmentation model
(MediaPipe Selfie Segmentation or equivalent, bundled offline in
Electron) — that is Phase 7 scope, recorded here as an open item, not
faked in Phase 4.

| Vidora name (original) | CapCut kind it answers | Base category | Rows (body) | What it really does |
|---|---|---|---|---|
| Neon Silhouette | Neon Figure / Glowing lines | Light | Glowing lines, Trending | Edge-detect + glow on ALL high-contrast edges in the frame |
| Figure Sketch | Sketch Border / Stroke | Stylize | Stroke, Trending | Pencil-sketch edge outline of the whole frame |
| Glitch Visage | Face Glitch | Distort | Trending | RGB-split glitch weighted to the upper-centre of the frame |
| Echo Clone | Clone (trail) | Motion | Clone, Trending | Offset semi-transparent duplicates of the WHOLE frame |
| Twin Frame | Clone | Distort | Clone | Side-by-side mirrored duplicate of the whole frame |
| Storm Gaze | Lightning Eyes | Light | Trending | Procedural lightning bolts in the upper frame |
| Mosaic Portrait | Mosaic… | Stylize | Trending | Centre-weighted pixelation |
| Dream Warp | Hallucination | Distort | Trending | Hue-cycling wave warp |
| Power Surge | Superpowers | Light | Trending | Energy glow burst from the centre |
| Mood Shift | Mood | Colour | Trending | Slow colour-mood cycling |
| Clone Trail | Clone Trail | Motion | Clone, Trending | Trailing offset duplicates of the whole frame |
| Outline Pop | Glowing lines / Stroke | Stylize | Glowing lines, Stroke | Bold pop outline on frame edges |

## Controls
Same as E-FX: search box; nav rows (13 video + 5 body + Favorites);
tile grid (photo thumbnail auto-rendered through the shader + name +
Pro diamond + download ↓); drag or "+" creates a segment; segment Basic
panel = Intensity + p1/p2 sliders where the entry defines them.

## States
No clip selected: the panel asks to select one. WebGL2 missing: GLSL
cards show a "WebGL unavailable" note and are disabled; the 14 CSS/pixel
effects still work. A shader that fails to compile is caught at render
time, logged once, and skipped for that frame (existing behaviour).

## Result
Preview updates live with the effect inside the segment's span only;
export renders the same span (renderFrame gating, unchanged). Every new
effect gets a regression test in `src/test/v119-effects.test.ts`
(loader accepts it, rows resolve, shader compiles, thumbnail renders,
segment apply works) + Playwright checks at 5 sizes.

## Edge cases
Two effects with the same look in different rows share one shader body
only if the look is identical — otherwise each gets its own body.
`pro` is `true` only for the 7 Web-check matches (2026-12-05,
WEB-CHECK-2026-12-05.md — Whip Pan ← Whiplash, Zoom Punch ← Throb,
Spotlight ← Super-large Spot, Light Sweep ← Horizontal Flash,
Figure Sketch ← Paper Stroke, Echo Clone ← Infinite Echoes,
Outline Pop ← Electro Border 2); `false` on the other 69 new entries.
Body approximations must carry the approximation note in their
description field so the UI can show it.

## Evidence
Video v15 f012–f019 (frames + names above); Web check 2026-11-25 §2;
capcut.com AI-effects guide (Video effects library: classic, party,
motion, light; Body effects library: stroke, portrait, mood, funny
faces); capcutguide.com effects guide (drag onto clip/effect track;
body effects built around a detected person); sheetly.org CapCut cheat
sheet (Overlay: light leaks, bokeh, dust, rain, snow).

## Status
DIFF (GAP-01) — research done; implementation is Phase 4.
