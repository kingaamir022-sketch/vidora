# P4-TRANS-NEW — Phase 4 new transition kinds (research, no code yet)

- **Phase:** 4 (transitions expansion: 32 → 94 types)
- **Reference behaviour:** CapCut Desktop Transitions tab, rail
  Favorites / Transitions / Trending / Classic / NEW / Hits / B.Duck /
  Overlay / Light (video v15 f020–f022; desktop screenshot #25). Web rows
  (14): Trending, Classic, Hits, B.Duck, Overlay, Light, Movement, 3D,
  Blur, Basic, Mask, Slide, Glitch, Distortion (Web check 2026-11-25 §4).
  CapCut's own transitions page lists 13 categories: Trending, Basic,
  Camera, Overlay, Light Effect, Split, Distortion, Glitch, Blur, Social
  Media, Slide, MG, Mask (capcut.com/tools/free-video-transitions).
  Tiles are photo thumbnails with a name below, Pro diamond top-left,
  download ↓ bottom-right. Clicking the tab first shows a "Loading..."
  spinner. CapCut names are content — every Vidora name below is ORIGINAL.
- **Apply model (unchanged, GAP-05 MATCH):** drag-and-drop BETWEEN TWO
  CONSECUTIVE clips only. With a single clip (or a non-adjacent drop) a
  toast appears: "Transitions can only be added between 2 consecutive
  clips"; the panel banner says "Drag and drop a transition between two
  clips on the timeline". Clicking a tile does NOT apply. The transition
  plays at the start of the incoming clip for its duration (panel:
  Duration 0.05–5 s, Direction left/right/up/down where the pattern uses
  it); the preview shows a 'TRANSITION: <TYPE>' badge while it plays.
  Export renders the same blend (`src/lib/renderFrame.ts` calls
  `drawTransition` with the same pattern + progress + direction).
- **Engine rule:** a new transition is DATA ONLY when it reuses an
  existing `pattern` (one entry in `src/data/transitions.json` + its id
  added to `transitionTypeSchema` in `src/schema/project.ts`). A new
  `pattern` needs code: a new `case` in `drawTransition`
  (`src/lib/transitions.ts`) + the pattern name added to
  `TRANSITION_PATTERNS` in `src/lib/catalog.ts` (the loader throws on an
  unknown pattern). 29 new patterns are listed below. The `category`
  field is search/display text (the panel filters by nav `rows`, not by
  category); new categories use CapCut's category names so search matches
  them. `pro` is `false` on every new entry (see Pro note in RESEARCH.md
  — diamonds cannot be attributed to named tiles at 640w; Phase 9
  re-check).
- **Where it lives:** `src/data/transitions.json` (new entries) +
  `src/lib/transitions.ts` (29 new draw cases) + `src/lib/catalog.ts`
  (TRANSITION_PATTERNS) + `src/schema/project.ts` (transitionTypeSchema
  enum grows 32 → 94). Panel nav rows unchanged (7 rows + Favorites).
  Thumbnails are real mid-transition stills (existing behaviour).

## New patterns (29 — each is a new `case` in drawTransition)

| Pattern | What it draws | Used by |
|---|---|---|
| whip-pan | Fast directional pan with motion blur | Whip Pan |
| page-turn | Page curl revealing the next clip | Page Turn |
| fold | Frame folds in 3D to the next clip | Fold |
| zoom-out | Incoming clip scales down from full (mirror of zoom) | Zoom Out |
| blend | Next clip composited over the previous with a blend mode (screen / difference) | Negative Blend, Color Ghosting |
| oil-ripple | Rippling distortion with a rainbow shift | Oil Ripple |
| firework | Firework bursts that reveal the next clip | Firework Spiral |
| prism-flash | Prism rainbow flash across the cut | Prism Flash |
| stroke-wipe | A glowing brush stroke wipes the next clip in | Stroke Wipe |
| glowburst | Radial glow burst at the cut | Glowburst, Glare, Blue Flare Wipe, Molten Rift |
| neon-ring | A neon ring grows and the next clip appears inside it | Neon Ring Grow, Neon Slash Wipe |
| light-leak | Warm light leak washes across the cut | Light Leak |
| slice | Frame slices apart to reveal the next clip | Slice |
| split-screen | Split-screen halves slide apart | Split Screen |
| warp | Image warps/morphs into the next clip | Warp |
| stretch | Image stretches into the next clip | Stretch |
| rgb-split | RGB channels split apart at the cut | RGB Split |
| tv-static | TV static noise cut | TV Static |
| shake | Frame shakes violently across the cut | Shake |
| radial-blur | Radial blur zoom at the cut | Radial Blur |
| motion-blur | Directional motion blur across the cut | Motion Blur |
| emoji-burst | Square pixel blocks scatter outward; centre stays clear | Pixel Burst |
| slide-rotate | Slide with rotation | Slide Rotate |
| slide-zoom | Slide with a zoom | Slide Zoom |
| push-blur | Push with a blur | Push Blur |
| mg-wipe | Motion-graphics wipe (animated graphic band) | MG Wipe |
| triangle | Triangle mask reveal | Triangle |
| hexagon | Hexagon mask reveal | Hexagon |
| cross-wipe | Cross-shaped mask reveal | Cross |

## New transitions (62 — P1 = 48 core, P2 = 14 stretch)

P1 alone reaches the 80+ target (32 + 48 = 80). P2 items are reuse-only
renames/variants; they ship after P1 if quality holds.

### Basic (P1, 4 — all reuse `fade` / `dip-black` / `dip-white`)
| Vidora name (original) | Pattern | Rows | CapCut kind |
|---|---|---|---|
| Crossfade II | fade | Classic | Basic crossfade |
| Soft Dissolve | fade | Classic | Basic dissolve |
| Fade Through Black | dip-black | Classic | Basic fade |
| Fade Through White | dip-white | Classic | Basic fade |

### Camera (P1, 6)
| Vidora name | Pattern | Rows | CapCut kind |
|---|---|---|---|
| Whip Pan | whip-pan (N) | NEW, Trending | Camera / Movement whip pan |
| Page Turn | page-turn (N) | NEW | 3D page turn |
| Fold | fold (N) | NEW | 3D fold |
| Zoom In | zoom | NEW | Camera zoom in |
| Zoom Out | zoom-out (N) | NEW | Camera zoom out |
| Camera Roll | spin | NEW | Spin / rotate |

### Overlay (P1, 9 — CapCut's named Overlay list, Web check §4)
| Vidora name | Pattern | Rows | CapCut kind |
|---|---|---|---|
| Negative Blend | blend (N) | Overlay | Negative Blend |
| Color Ghosting | blend (N) | Overlay | Color Ghosting |
| Oil Ripple | oil-ripple (N) | Overlay | Oil Ripple |
| Center Expand | zoom | Overlay | Center Expand |
| Diagonal Flash | diagonal | Overlay | Diagonal Flash |
| Smooth Spin | spin | Overlay | Smooth Spin |
| Snow Veil Wipe | wipe | Overlay | Snow Veil Wipe — APPROXIMATION: plain wipe motion; no snow particles |
| Christmas Wipe | wipe | Overlay | Christmas Wipe — APPROXIMATION: plain wipe motion; the seasonal look is tile art only |
| Dissolve II | fade | Overlay | Dissolve II |

### Light (P1, 10 — CapCut's named Light list, Web check §4)
| Vidora name | Pattern | Rows | CapCut kind |
|---|---|---|---|
| Firework Spiral | firework (Y) | Light | Pattern is CapCut's Confetti Rush look (Overlay, Pro, Web check 2026-12-05): golden triangular shards, shattered mirror, golden flares |
| Prism Flash | prism-flash (N) | Light | Prism Flash |
| Stroke Wipe | stroke-wipe (N) | Light | Stroke Wipe |
| Glowburst | glowburst (N) | Light | Glowburst |
| Glare | glowburst (N) | Light | Glare |
| Blue Flare Wipe | glowburst (N) | Light | Blue Flare Wipe |
| Neon Ring Grow | neon-ring (N) | Light | Neon Ring Grow |
| Neon Slash Wipe | neon-ring (N) | Light | Neon Slash Wipe |
| Light Leak | light-leak (N) | Light | Light leak |
| Molten Rift | glowburst (N) | Light | Molten Rift — APPROXIMATION: glow-burst reveal; the crack shape is not drawn |

### Split (P1, 3)
| Vidora name | Pattern | Rows | CapCut kind |
|---|---|---|---|
| Slice | slice (N) | NEW | Split / slice |
| Split Screen | split-screen (N) | NEW | Split screen |
| Split Blur | slide-blur | NEW | Split blur |

### Distortion (P1, 5)
| Vidora name | Pattern | Rows | CapCut kind |
|---|---|---|---|
| Warp | warp (N) | NEW | Distortion warp |
| Stretch | stretch (N) | NEW | Distortion stretch |
| Ripple | ripple | NEW | Distortion ripple (existing pattern, new row) |
| Liquid | wave | NEW | Liquid / water |
| Mosaic | checker | NEW | Mosaic |

### Glitch (P1, 4)
| Vidora name | Pattern | Rows | CapCut kind |
|---|---|---|---|
| RGB Split | rgb-split (N) | NEW | Glitch RGB split |
| TV Static | tv-static (N) | NEW | Glitch TV static |
| Shake | shake (N) | NEW | Shake |
| Digital Glitch | glitch-cut | NEW | Digital glitch |

### Blur (P1, 3)
| Vidora name | Pattern | Rows | CapCut kind |
|---|---|---|---|
| Radial Blur | radial-blur (N) | NEW | Blur radial |
| Motion Blur | motion-blur (N) | NEW | Blur motion |
| Blur In | blur | NEW | Blur in |

### Social Media (P1, 1 + P2, 3)
| Vidora name | Pattern | Rows | Priority |
|---|---|---|---|
| Pixel Burst | emoji-burst (Y) | NEW | P1 — pattern is CapCut's Radial Confetti look (Light, Pro, Web check 2026-12-05): square pixel blocks, centre clear; tile renamed from Emoji Burst — the pattern draws squares, not emoji |
| Sticker Pop | zoom | NEW | P2 |
| Heart Pop | heart | NEW | P2 |
| Star Pop | star | NEW | P2 |

### Slide (P1, 3 — directional variants do NOT count: the Direction
control already covers slide/push/wipe directions; these are new motions)
| Vidora name | Pattern | Rows | Priority |
|---|---|---|---|
| Slide Rotate | slide-rotate (N) | Hits | P1 |
| Slide Zoom | slide-zoom (N) | Hits | P1 |
| Push Blur | push-blur (N) | Hits | P1 |

### MG (P1, 1 + P2, 2)
| Vidora name | Pattern | Rows | Priority |
|---|---|---|---|
| MG Wipe | mg-wipe (N) | NEW | P1 |
| MG Slide | slide | NEW | P2 |
| MG Pop | zoom | NEW | P2 |

### Mask (P2, 3 — shape reveals; the Shape category already covers
circle/diamond/clock/iris/heart/star)
| Vidora name | Pattern | Rows | Priority |
|---|---|---|---|
| Triangle | triangle (N) | B.Duck | P2 |
| Hexagon | hexagon (N) | B.Duck | P2 |
| Cross | cross-wipe (N) | B.Duck | P2 |

### Trending (P2, 6 — CapCut's named Trending tiles, v15 f021–f022;
looks ASSUMED, never observed in motion — reuse only, never a new pattern
on an unobserved look)
| Vidora name | Pattern | Rows | CapCut kind |
|---|---|---|---|
| Rainbow Gift | wipe | Trending | Rainbow Gift — APPROXIMATION: plain wipe; rainbow colouring unobserved |
| Crooked Slide | slide | Trending | Crooked Slide — APPROXIMATION: straight slide; the crooked angle unobserved |
| Mosaic Swap | checker | Trending | Mosaic Swap |
| Rotate Blocks | cube | Trending | Rotate Blocks |
| Cave Scroll | slide-blur | Trending | Cave Scroll — APPROXIMATION: scrolling reveal unobserved |
| Liquid Mutation | wave | Trending | Liquid Mutation |

## Totals
- P1: Basic 4 + Camera 6 + Overlay 9 + Light 10 + Split 3 + Distortion 5
  + Glitch 4 + Blur 3 + Social 1 + Slide 3 + MG 1 = **49** (32 + 49 = 81 ≥ 80)
- P2: Social 3 + MG 2 + Mask 3 + Trending 6 = **14**
- All: **63 new** → **95 total** transitions; **29 new patterns**.

## Controls
Same as E-TRANS, corrected: search box; sub-nav Favorites + 7 rows
(Trending, Classic, NEW, Hits, B.Duck, Overlay, Light) — there is NO
separate category chip row; the panel filters by nav `rows`, and `category`
is search/display text only. Tile grid (real mid-transition still + name +
Pro diamond + download ↓); drag a tile between two consecutive clips;
Duration slider (0.05–5 s) + Direction select (left/right/up/down) for
the applied transition.

## States
No two consecutive clips: the toast appears and nothing is applied.
Single clip: same toast. Duration clamped 0.05–5 s. Every pattern draws
deterministically (seeded by progress) so the same frame always looks
the same (existing behaviour).

## Result
Playing across the cut blends the two clips for the transition duration;
the badge shows during the blend. The transition is stored on the
incoming clip, undoable and autosaved. Export renders the identical
blend (renderFrame → drawTransition).

## Edge cases
A transition on the first clip (no previous clip) plays normally with
nothing to blend from. A pattern that receives a null `from` frame draws
the `to` frame directly (existing behaviour). New ids must be added to
`transitionTypeSchema` or old projects fail validation — the schema enum
grows with the catalog in the same change.

## Evidence
Video v15 f020–f022 (Trending tiles: Rainbow Gift, Crooked Slide,
Mosaic Swap, Rotate Blocks, Cave Scroll, Liquid Mutation; Loading...
spinner on tab open); Web check 2026-11-25 §4 (14 rows; Overlay + Light
named lists); capcut.com/tools/free-video-transitions (13 categories:
Trending, Basic, Camera, Overlay, Light Effect, Split, Distortion,
Glitch, Blur, Social Media, Slide, MG, Mask); capcut.com
add-video-transition-online (same 13); cepctapk.com transitions guide
(fade, blur, slide, dissolve, spin, pull, shake, flash, glitch,
distortion, split); sheetly.org CapCut cheat sheet (Basic/Dissolve/Fade,
Zoom, Slide, 3D/Cube/Flip, Blur, Glitch/RGB Split, Light/Flash, Mask/
Circle/Heart/Star).

## Status
DIFF (GAP-05) — research done; implementation is Phase 4.
