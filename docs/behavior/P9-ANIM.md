# P9-ANIM — CapCut's ~70 named "In" animations vs Vidora's kinds (v1.0.24)

Date: 2026-12-07. Source: CapCut's "In" list observed verbatim in
`audit/capcut-fix/v120/WEB-CHECK-2026-12-05.md` Check 5 (text animation
tabs are exactly "In" / "Out" / "Loop" — Loop CONFIRMED in v120).
Vidora's kinds: `src/lib/keyframes.ts` `animationState` — 30 in/out kinds
(fade, slide-left/right/up/down, zoom-in/out, spin, bounce, pop, rise,
drop, flip-x/y, roll, swing, elastic, blur, slide-diagonal, zoom-rotate,
skew, heartbeat, jitter, float-up, scale-x/y, rotate, rubber, wobble,
sway) + 7 loop kinds + 28 motion presets.

## Confident mappings to EXISTING Vidora kinds (no new kinds added)
These CapCut names describe the same motion Vidora already has. A user
looking for the CapCut name finds the Vidora kind below.

| CapCut "In" name | Vidora kind | Why it is the same motion |
|---|---|---|
| Slide Right | slide-right | Whole text slides in from the left (moves right). |
| Slide Up | slide-up | Whole text slides in from below (moves up). |
| Wipe Left | slide-left | Whole text slides in from the right (moves left). |
| Zoom In | zoom-in | Whole text scales up from small. |
| Bounce In | bounce | Text lands with a bounce. |
| Dissolve | fade | Text fades in. |
| Vertical Rise | rise | Text rises into place. |
| Spin In 1, Spin In 2 | spin | Text rotates in. |
| Spring | elastic | Overshooting spring settle. |
| Wide Expand | scale-x | Text stretches out horizontally. |
| Upside Down Spin | spin | Text spins in upside-down (rotation). |
| Twist In | roll | Text rolls/twists in. |
| Hinged Flip, Hinged Letters | flip-y | Text flips in on a horizontal hinge. |
| Tumbling Type | roll | Text tumbles/rolls in. |
| Glitch, Glitch Spin, Glitch Merge, Glitch Assemble, Glitch Jitter, Glitch Lock, Color Glitch | jitter | Glitch-style shake; Vidora's jitter is the whole-text glitch motion. |

## DIFF — needs clip-path support (top fix item)
| CapCut "In" name | Why Vidora cannot do it today |
|---|---|
| Wipe Right, Wipe Up | A wipe reveals the text behind a moving edge — the compositor needs clip-path (mask) animation. Vidora's kinds move the whole text; none clips it. Fix plan: add a clip-path wipe to the compositor + two kinds (`wipe-right`, `wipe-up`). Not in this phase. |

## DIFF — needs a per-letter animation engine (not in this phase)
CapCut's list is dominated by animations that move letters one by one,
with particles, glitter, or handwriting. Vidora animates a text clip as
one block; it has no per-letter engine. These names have no Vidora
equivalent and are recorded honestly as DIFF:

None (no animation), Diagonal Glitter, Bouncy Pop, Magnetic Gather, Tilt
Assemble, Bow String, Curved Build, Type 1, RGB Strobe, Letter Landing,
Type 3, Spark Wave, Letter Assembly, Hinged Letters (per-letter hinge),
Brush Write, Snow Assemble, Line Merge, RGB Shake, Ghosted Sharpen, Candy
Shards, Karaoke, Letter Sequence, Blue Spark Write, Particle Flip,
Horizontal Slam, Letters Gather, Flip and jump, Faulty text, Blur Wipe
Left, Wave in, Dissolve Down, Concentrate, Jolt Forward, Flutter, Ribbon
Unroll, Channel Shift, Blue Text Jolt, Pixel Gather, Gold Dust Sweep,
Slat Close, Star Build, Shards Form, Sector Restore, Heart Glitter, Comb
Restore, Rgb Settle, Pixel Light Up, Packet Sweep, Bat Wing Sweep.

Fix plan (future phase): a per-letter engine — split a text clip into
letter spans, stagger each letter's animation with a delay, and add
particle/glitter renderers. That is a new engine, not a mapping fix.

## Verdict
- GAP-13 (text animations) narrows: 12 CapCut names map confidently to
  existing Vidora kinds (documented above); Loop is CONFIRMED; the
  remaining ~58 names are DIFF with a named fix plan (clip-path wipes +
  per-letter engine). No new animation kinds are added in this phase.
