import { z } from 'zod';

/**
 * Vexora project document schema (Phase 3, v0.4.0).
 * Non-destructive: the project JSON describes tracks, clips, effects,
 * keyframes and markers. Source media is never modified (SPEC Section 2).
 * v0.1.0 / v0.2.0 / v0.3.0 documents still validate and are migrated by
 * `migrateProject` (additive changes only — old documents keep validating).
 */

export const aspectRatioSchema = z.enum(['9:16', '16:9', '1:1', '4:5', '21:9', '4:3', '2:1', '3:4', 'custom']);
export type AspectRatio = z.infer<typeof aspectRatioSchema>;

export const clipTypeSchema = z.enum(['video', 'audio', 'image', 'text', 'sticker', 'adjustment']);
export type ClipType = z.infer<typeof clipTypeSchema>;

export const trackKindSchema = z.enum(['video', 'audio', 'text', 'sticker', 'adjustment', 'effect']);
export type TrackKind = z.infer<typeof trackKindSchema>;

export const mediaKindSchema = z.enum(['video', 'image', 'audio', 'gif']);
export type MediaKind = z.infer<typeof mediaKindSchema>;

/** Phase 4 (J): what an audio clip is used as — decides ducking (Voice ducks Music). */
export const audioRoleSchema = z.enum(['music', 'voice', 'sfx']);
export type AudioRole = z.infer<typeof audioRoleSchema>;

/** Phase 4 (J): 3-band EQ gains in dB (lowshelf 200 Hz / peaking 1 kHz / highshelf 4 kHz). */
export const eqSchema = z.object({
  high: z.number().min(-12).max(12).default(0),
  low: z.number().min(-12).max(12).default(0),
  mid: z.number().min(-12).max(12).default(0),
});
export type EqSettings = z.infer<typeof eqSchema>;

/** Phase 4 (J): project mixer settings (master volume, ducking). */
export const mixerSchema = z.object({
  duckAmountDb: z.number().min(0).max(24).default(12),
  ducking: z.boolean().default(false),
  masterVolume: z.number().min(0).max(2).default(1),
});
export type MixerSettings = z.infer<typeof mixerSchema>;

export const easingSchema = z.enum(['linear', 'ease', 'ease-in', 'ease-out', 'bezier']);
export type Easing = z.infer<typeof easingSchema>;

/** A keyframe on a clip. `time` is seconds relative to the clip start. */
export const keyframeSchema = z.object({
  bezier: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
  easing: easingSchema.default('linear'),
  id: z.string().min(1),
  property: z.string().min(1),
  time: z.number().min(0),
  value: z.number(),
});
export type Keyframe = z.infer<typeof keyframeSchema>;

/** Keyframe-able clip properties. */
export const KEYFRAME_PROPERTIES = [
  'positionX',
  'positionY',
  'scale',
  'rotation',
  'opacity',
  'volume',
  'brightness',
  'maskFeather',
] as const;
export type KeyframeProperty = (typeof KEYFRAME_PROPERTIES)[number];

export const animationKindSchema = z.enum([
  'none',
  'fade',
  'slide-left',
  'slide-right',
  'slide-up',
  'slide-down',
  'zoom-in',
  'zoom-out',
  'spin',
  'bounce',
  'pop',
  // Phase 5 (Section N): 20 more original in/out kinds (31 total).
  'rise',
  'drop',
  'flip-x',
  'flip-y',
  'roll',
  'swing',
  'elastic',
  'blur',
  'slide-diagonal',
  'zoom-rotate',
  'skew',
  'heartbeat',
  'jitter',
  'float-up',
  'scale-x',
  'scale-y',
  'rotate',
  'rubber',
  'wobble',
  'sway',
  // v1.0.25 (P10-MATCH): true clip-path wipes + per-letter kinds.
  // Original Vexora kinds in CapCut's animation slots; the per-letter
  // engine is src/lib/textAnim.ts, wipes reveal via AnimationState
  // revealX/revealY (src/lib/keyframes.ts).
  'wipe-left',
  'wipe-right',
  'wipe-up',
  'letters-rise',
  'letters-drop',
  'letters-fade',
  'letters-pop',
  'letters-wave',
  'letters-type',
  'letters-gather',
  'letters-flip',
  'letters-spin',
  'letters-zoom',
  'letters-slide',
  'letters-glitter',
  'letters-karaoke',
  // v1.0.34 (P16 A-Z): 27 more distinct kinds so the named In/Out list
  // reaches the 73 names observed in CapCut evidence (v09 categories
  // Trending/Basic/Light/Glitch/Mask/3D/Vibration). Names/motion are
  // Vexora originals in those slots; exact CapCut motion per name was
  // never observed (names only), recorded ASSUMED in P16.
  'fade-zoom',
  'slide-blur',
  'glitch-shift',
  'rgb-split-in',
  'mask-circle',
  'mask-diamond',
  'tilt-in',
  'swing-drop',
  'elastic-pop',
  'blur-zoom',
  'rotate-flip',
  'stretch-in',
  'squash-in',
  'vibrate',
  'shake-in',
  'wave-in',
  'spiral-in',
  'fold-in',
  'curtain-in',
  'letters-bounce',
  'letters-swing',
  'letters-elastic',
  'letters-blur',
  'letters-rotate',
  'letters-stretch',
  'letters-shake',
  'letters-spiral',
]);
export type AnimationKind = z.infer<typeof animationKindSchema>;

export const animationSchema = z.object({
  duration: z.number().min(0.05).max(5).default(0.5),
  kind: animationKindSchema.default('none'),
});
export type ClipAnimation = z.infer<typeof animationSchema>;

/** Looping text animations (Phase 3, H-TEXTANIM; Phase 5 adds 28 motion
 * variants from `src/lib/stickerAnim.ts`). Evaluated per frame
 * in the preview compositor; `duration` is one loop cycle in seconds. */
export const loopAnimationSchema = z.enum([
  'none',
  'pulse',
  'wiggle',
  'float',
  'blink',
  'spin-slow',
  'shimmer',
  'bounce-loop',
  // Phase 5 (Section N): 28 original motion presets, one per entry in
  // `src/lib/stickerAnim.ts` (STICKER_MOTION_SPECS) — the spec id after
  // `motion-` is the lookup key, so every kind has real motion behind it.
  'motion-heart',
  'motion-star',
  'motion-smile',
  'motion-sparkle',
  'motion-crown',
  'motion-flame',
  'motion-sun',
  'motion-moon',
  'motion-lightning',
  'motion-music-note',
  'motion-camera',
  'motion-gift',
  'motion-party',
  'motion-rocket',
  'motion-flower',
  'motion-leaf',
  'motion-drop',
  'motion-bubble',
  'motion-arrow',
  'motion-check',
  'motion-warning',
  'motion-thumbs-up',
  'motion-clapper',
  'motion-mic',
  'motion-play',
  'motion-pause',
  'motion-shield',
  'motion-bell',
]);
export type LoopAnimationKind = z.infer<typeof loopAnimationSchema>;

export const loopAnimationObjectSchema = z.object({
  duration: z.number().min(0.2).max(10).default(2),
  kind: loopAnimationSchema.default('none'),
});
export type LoopAnimation = z.infer<typeof loopAnimationObjectSchema>;

/** Full text style for a text clip (Phase 3, H-TEXT). */
export const textShadowSchema = z.object({
  blur: z.number().min(0).max(50).default(4),
  color: z.string().default('#000000'),
  enabled: z.boolean().default(false),
  offsetX: z.number().min(-50).max(50).default(2),
  offsetY: z.number().min(-50).max(50).default(2),
});
export type TextShadow = z.infer<typeof textShadowSchema>;

export const textGlowSchema = z.object({
  blur: z.number().min(0).max(60).default(16),
  color: z.string().default('#06B6D4'),
  enabled: z.boolean().default(false),
});
export type TextGlow = z.infer<typeof textGlowSchema>;

export const textStyleSchema = z.object({
  align: z.enum(['left', 'center', 'right']).default('center'),
  backgroundColor: z.string().default('transparent'),
  backgroundPadding: z.number().min(0).max(60).default(8),
  bold: z.boolean().default(false),
  content: z.string().default(''),
  fill: z.string().default('#FFFFFF'),
  /** CSS gradient for the fill (e.g. linear-gradient(...)); null = solid fill. */
  fillGradient: z.string().nullable().default(null),
  fontFamily: z.string().default('Inter, system-ui, sans-serif'),
  fontSize: z.number().min(8).max(200).default(20),
  glow: textGlowSchema.default({ blur: 16, color: '#06B6D4', enabled: false }),
  italic: z.boolean().default(false),
  lineSpacing: z.number().min(0.8).max(3).default(1.2),
  shadow: textShadowSchema.default({ blur: 4, color: '#000000', enabled: false, offsetX: 2, offsetY: 2 }),
  strokeColor: z.string().default('#000000'),
  strokeWidth: z.number().min(0).max(20).default(0),
  underline: z.boolean().default(false),
});
export type TextStyle = z.infer<typeof textStyleSchema>;

/** Text-to-speech narration stored on a text clip (Phase 3, I-TTS).
 * The clip is spoken once via speechSynthesis when the playhead enters
 * it during preview; rendered TTS audio in export needs an offline
 * engine (Phase 4/7) and is NOT claimed here. */
export const ttsNarrationSchema = z.object({
  pitch: z.number().min(0.5).max(2).default(1),
  rate: z.number().min(0.5).max(2).default(1),
  voice: z.string().default(''),
});
export type TtsNarration = z.infer<typeof ttsNarrationSchema>;

/** Procedural sticker / shape stored on a sticker clip (Phase 3, H-STICKER, H-SHAPE). */
export const stickerSchema = z.object({
  category: z.string().min(1),
  id: z.string().min(1),
  kind: z.enum(['sticker', 'shape']),
  /** Inline SVG (viewBox 0 0 120 120) rendered in the preview. */
  svg: z.string().min(1),
});
export type StickerRef = z.infer<typeof stickerSchema>;

/** One freehand stroke on a drawing clip (Phase 3, H-DRAW). Points are
 * normalised preview coordinates (0–1). */
export const drawingStrokeSchema = z.object({
  color: z.string().default('#FFFFFF'),
  points: z.array(z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) })).min(1),
  width: z.number().min(1).max(40).default(4),
});
export type DrawingStroke = z.infer<typeof drawingStrokeSchema>;

export const drawingSchema = z.object({
  strokes: z.array(drawingStrokeSchema).default([]),
});
export type Drawing = z.infer<typeof drawingSchema>;

/** Manual motion tracking (Phase 3, H-TRACK). The overlay clip follows
 * the target clip, interpolating between manually placed points.
 * Automatic detection is Phase 7 — this is honest manual tracking. */
export const trackPointSchema = z.object({
  time: z.number().min(0),
  x: z.number().min(-1).max(2),
  y: z.number().min(-1).max(2),
});
export type TrackPoint = z.infer<typeof trackPointSchema>;

export const trackingSchema = z.object({
  points: z.array(trackPointSchema).default([]),
  targetClipId: z.string().min(1),
});
export type Tracking = z.infer<typeof trackingSchema>;

/** One caption cue (Phase 3, I). Words carry word-level timing for the
 * highlight during playback. */
export const captionWordSchema = z.object({
  end: z.number().min(0),
  /** v1.0.33 (Captions rail, "Identify filler words"): true when the
   * word is a filler ("um", "uh", "like", …) — flagged at generation
   * time, highlighted in the transcript, removable in one click. */
  filler: z.boolean().optional(),
  start: z.number().min(0),
  text: z.string().min(1),
});
export type CaptionWord = z.infer<typeof captionWordSchema>;

export const captionCueSchema = z.object({
  end: z.number().min(0),
  id: z.string().min(1),
  start: z.number().min(0),
  styleId: z.string().optional(),
  text: z.string(),
  /** Manual translation text per language code (e.g. 'ur', 'hi', 'ar'). */
  translations: z.record(z.string(), z.string()).default({}),
  words: z.array(captionWordSchema).default([]),
});
export type CaptionCue = z.infer<typeof captionCueSchema>;

export const effectSchema = z.object({
  id: z.string().min(1),
  intensity: z.number().min(0).max(1).default(1),
  name: z.string().min(1),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
});
export type Effect = z.infer<typeof effectSchema>;

/**
 * v1.0.16 (GAP-02/03/06) — an effect / filter-tool SEGMENT on a track
 * above its target clip (CapCut's model). A segment is a separate
 * timeline object with its own id, span and effect; it applies ONLY
 * within [start, start + duration) — see `activeSegmentEffects` in
 * `src/lib/timeline.ts` and the gating in `src/lib/renderFrame.ts`.
 * `kind: 'tool'` = one of the 7 Filters Tools (intensity-only);
 * `kind: 'effect'` = a classic/GLSL effect. Segments live on
 * `Track.segments` (track kind 'effect'); the target clip keeps its
 * own whole-clip `effects` array untouched (backward compatible).
 */
export const effectSegmentSchema = z.object({
  duration: z.number().positive(),
  effect: effectSchema,
  id: z.string().min(1),
  kind: z.enum(['effect', 'tool']),
  // v1.0.17 (B-SEGLINK): `linked === false` = the segment is
  // free-floating — it keeps its absolute span when its target clip
  // moves/trims/splits. Undefined means linked (older segments keep
  // following their clip without a migration).
  linked: z.boolean().optional(),
  start: z.number().min(0),
  targetClipId: z.string().min(1),
  trackId: z.string().min(1),
});
export type EffectSegment = z.infer<typeof effectSegmentSchema>;

export const transitionTypeSchema = z.enum([
  'fade',
  'dissolve',
  'slide',
  'push',
  'zoom',
  'wipe',
  'blur',
  'spin',
  // Phase 5 (Section N): 24 more original transitions (32 total).
  'dip-black',
  'dip-white',
  'flash',
  'slide-blur',
  'cube',
  'flip',
  'split',
  'diagonal',
  'venetian',
  'bars',
  'shutter',
  'circle',
  'diamond',
  'clock',
  'iris',
  'heart',
  'star',
  'checker',
  'pixel-dissolve',
  'blinds',
  'zoom-rotate',
  'ripple',
  'wave',
  'glitch-cut',
  // Phase 4 (v1.0.19): 63 more transitions (95 total).
  // Basic (P1)
  'crossfade-ii',
  'soft-dissolve',
  'fade-through-black',
  'fade-through-white',
  // Camera (P1)
  'whip-pan',
  'page-turn',
  'fold',
  'zoom-in',
  'zoom-out',
  'camera-roll',
  // Overlay (P1)
  'negative-blend',
  'color-ghosting',
  'oil-ripple',
  'center-expand',
  'diagonal-flash',
  'smooth-spin',
  'snow-veil-wipe',
  'christmas-wipe',
  'dissolve-ii',
  // Light (P1)
  'firework-spiral',
  'prism-flash',
  'stroke-wipe',
  'glowburst',
  'glare',
  'blue-flare-wipe',
  'neon-ring-grow',
  'neon-slash-wipe',
  'light-leak',
  'molten-rift',
  // Split (P1)
  'slice',
  'split-screen',
  'split-blur',
  // Distortion (P1)
  'warp',
  'stretch',
  'ripple-cut',
  'liquid',
  'mosaic',
  // Glitch (P1)
  'rgb-split',
  'tv-static',
  'shake',
  'digital-glitch',
  // Blur (P1)
  'radial-blur',
  'motion-blur',
  'blur-in',
  // Social Media (P1 1 + P2 3)
  'emoji-burst',
  'sticker-pop',
  'heart-pop',
  'star-pop',
  // Slide (P1)
  'slide-rotate',
  'slide-zoom',
  'push-blur',
  // MG (P1 1 + P2 2)
  'mg-wipe',
  'mg-slide',
  'mg-pop',
  // Mask (P2)
  'triangle',
  'hexagon',
  'cross',
  // Trending (P2)
  'rainbow-gift',
  'crooked-slide',
  'mosaic-swap',
  'rotate-blocks',
  'cave-scroll',
  'liquid-mutation',
  // v1.0.41 tiles round (originals in evidenced rows)
  'vx-tr-smooth-zoom',
  'vx-tr-whip-pan',
  'vx-tr-flash-cut',
  'vx-tr-spin-blur',
  'vx-tr-slide-push',
  'vx-tr-fade-zoom',
  'vx-tr-cross-fade',
  'vx-tr-dip-black',
  'vx-tr-dip-white',
  'vx-tr-soft-wipe',
  'vx-tr-circle-open',
  'vx-tr-bar-wipe',
  'vx-tr-glitch-cut',
  'vx-tr-zoom-punch',
  'vx-tr-shake-cut',
  'vx-tr-light-flash',
  'vx-tr-speed-ramp',
  'vx-tr-impact-zoom',
  'vx-tr-bounce-in',
  'vx-tr-pop-swap',
  'vx-tr-wiggle-cut',
  'vx-tr-star-burst',
  'vx-tr-heart-pop',
  'vx-tr-comic-slide',
  'vx-tr-bubble-pop',
  'vx-tr-squash-swap',
  'vx-tr-film-burn',
  'vx-tr-light-leak',
  'vx-tr-dust-overlay',
  'vx-tr-rain-overlay',
  'vx-tr-snow-overlay',
  'vx-tr-spark-overlay',
  'vx-tr-glow-fade',
  'vx-tr-sun-flare',
  'vx-tr-neon-flash',
  'vx-tr-soft-light',
  'vx-tr-prism-light',
  'vx-tr-halo-fade',  'vx-tr-camera-whip',
  'vx-tr-lens-zoom',
  'vx-tr-focus-pull',
  'vx-tr-shutter-cut',
  'vx-tr-dolly-zoom',
  'vx-tr-pan-blur',
  'vx-tr-tilt-shift-cut',
  'vx-tr-roll-cut',
  'vx-tr-blur-fade',
  'vx-tr-motion-blur-cut',
  'vx-tr-soft-blur',
  'vx-tr-zoom-blur',
  'vx-tr-radial-blur',
  'vx-tr-dream-blur',
  'vx-tr-speed-blur',
  'vx-tr-ghost-blur',
  'vx-tr-simple-fade',
  'vx-tr-simple-slide',
  'vx-tr-simple-wipe',
  'vx-tr-simple-zoom',
  'vx-tr-simple-push',
  'vx-tr-simple-cut',
  'vx-tr-soft-dissolve',
  'vx-tr-clean-fade',
  'vx-tr-circle-mask',
  'vx-tr-diamond-mask',
  'vx-tr-triangle-mask',
  'vx-tr-hex-mask',
  'vx-tr-bar-mask',
  'vx-tr-star-mask',
  'vx-tr-heart-mask',
  'vx-tr-split-mask',
  'vx-tr-slide-left',
  'vx-tr-slide-right',
  'vx-tr-slide-up',
  'vx-tr-slide-down',
  'vx-tr-diagonal-slide',
  'vx-tr-push-slide',
  'vx-tr-cover-slide',
  'vx-tr-reveal-slide',
  'vx-tr-glitch-shift',
  'vx-tr-rgb-glitch',
  'vx-tr-data-glitch',
  'vx-tr-static-glitch',
  'vx-tr-tear-glitch',
  'vx-tr-pixel-glitch',
  'vx-tr-signal-glitch',
  'vx-tr-noise-glitch',
  'vx-tr-wave-distort',
  'vx-tr-swirl-cut',
  'vx-tr-ripple-cut',
  'vx-tr-warp-cut',
  'vx-tr-stretch-cut',
  'vx-tr-twist-cut',
  'vx-tr-liquid-cut',
  'vx-tr-prism-cut',
]);
export type TransitionType = z.infer<typeof transitionTypeSchema>;

export const transitionSchema = z.object({
  direction: z.enum(['left', 'right', 'up', 'down']).default('right'),
  duration: z.number().min(0.05).max(5).default(0.5),
  type: transitionTypeSchema,
});
export type ClipTransition = z.infer<typeof transitionSchema>;

/** A parsed .cube LUT stored in the project (flat RGB grid, size^3 * 3 values). */
export const lutSchema = z
  .object({
    data: z.array(z.number().min(0).max(1)),
    intensity: z.number().min(0).max(1).default(1),
    name: z.string().min(1),
    size: z.number().int().min(2).max(64),
    source: z.enum(['builtin', 'imported']).default('builtin'),
  })
  .refine((lut) => lut.data.length === lut.size ** 3 * 3, { message: 'LUT data length must equal size^3 * 3' });
export type Lut = z.infer<typeof lutSchema>;

export const curvePointSchema = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });
export type CurvePoint = z.infer<typeof curvePointSchema>;

export const curvesSchema = z.object({
  b: z.array(curvePointSchema).default([{ x: 0, y: 0 }, { x: 1, y: 1 }]),
  g: z.array(curvePointSchema).default([{ x: 0, y: 0 }, { x: 1, y: 1 }]),
  r: z.array(curvePointSchema).default([{ x: 0, y: 0 }, { x: 1, y: 1 }]),
});
export type Curves = z.infer<typeof curvesSchema>;

export const colorWheelSchema = z.object({
  b: z.number().min(-1).max(1).default(0),
  g: z.number().min(-1).max(1).default(0),
  r: z.number().min(-1).max(1).default(0),
});
export type ColorWheel = z.infer<typeof colorWheelSchema>;

/** Per-colour HSL values for the Adjust > HSL tab (CapCut v1.0.14,
 * BUG-CF-130): one Hue/Saturation/Brightness triple per colour circle
 * (red, orange, yellow, green, teal, blue, purple, magenta). */
export const hslColorSchema = z.object({
  brightness: z.number().min(-1).max(1).default(0),
  hue: z.number().min(-180).max(180).default(0),
  saturation: z.number().min(-1).max(1).default(0),
});
export type HslColor = z.infer<typeof hslColorSchema>;

export const blendModeSchema = z.enum([
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'soft-light',
  'hard-light',
  'difference',
  /** CapCut's Blend dropdown also lists Color burn / Color dodge. */
  'color-burn',
  'color-dodge',
]);
export type BlendMode = z.infer<typeof blendModeSchema>;

export const adjustmentSchema = z.object({
  blendMode: blendModeSchema.default('normal'),
  brightness: z.number().min(-1).max(1).default(0),
  /** CapCut Basic sliders (v1.0.14, BUG-CF-126): Contrast, Exposure,
   * Highlights, Shadows and Tint are NOT in CapCut's Basic list, so
   * the Adjust UI no longer offers them — but the fields stay in the
   * schema: lib/color.ts still applies them in the preview for old
   * projects/presets, and removing them would break that file.
   * The five fields below are CapCut's missing Basic sliders. */
  clarity: z.number().min(0).max(1).default(0),
  /** v1.0.34: CapCut Adjust "Color match" / "Color correction" (Pro
   * rows) — real on-device passes in lib/color.ts (grey-world white
   * balance / auto contrast+saturation), not stored-only toggles. */
  colorMatch: z.boolean().default(false),
  colorCorrection: z.boolean().default(false),
  contrast: z.number().min(-1).max(1).default(0),
  curves: curvesSchema.default({ b: [{ x: 0, y: 0 }, { x: 1, y: 1 }], g: [{ x: 0, y: 0 }, { x: 1, y: 1 }], r: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }),
  denoise: z.number().min(0).max(1).default(0),
  exposure: z.number().min(-2).max(2).default(0),
  fade: z.number().min(0).max(1).default(0),
  gain: colorWheelSchema.default({ b: 0, g: 0, r: 0 }),
  gamma: colorWheelSchema.default({ b: 0, g: 0, r: 0 }),
  highlights: z.number().min(-1).max(1).default(0),
  hslHue: z.number().min(-180).max(180).default(0),
  hslLightness: z.number().min(-1).max(1).default(0),
  hslSaturation: z.number().min(-1).max(1).default(0),
  /** Per-colour HSL (BUG-CF-130) — keyed by colour name. The legacy
   * hslHue/hslSaturation/hslLightness fields mirror the selected
   * colour so the existing preview pass shows its values. */
  hslPerColor: z.record(z.string(), hslColorSchema).default({}),
  hue: z.number().min(-180).max(180).default(0),
  /** Lens correction (Phase 9, M-LENS): real generic radial correction; strength −1…1, 0 = no change. No camera profiles. */
  lensCorrection: z.boolean().default(false),
  lensStrength: z.number().min(-1).max(1).default(0),
  lift: colorWheelSchema.default({ b: 0, g: 0, r: 0 }),
  /** CapCut Basic "Lightness" (BUG-CF-126). Stored with the clip;
   * the preview pass for it lives in lib/color.ts (not wired yet). */
  lightness: z.number().min(-1).max(1).default(0),
  particles: z.number().min(0).max(1).default(0),
  saturation: z.number().min(-1).max(1).default(0),
  shadows: z.number().min(-1).max(1).default(0),
  sharpen: z.number().min(0).max(1).default(0),
  /** Stabilization: stored flag only. Real stabilization needs motion analysis (Phase 7). */
  stabilization: z.boolean().default(false),
  temperature: z.number().min(-1).max(1).default(0),
  tint: z.number().min(-1).max(1).default(0),
  vignette: z.number().min(0).max(1).default(0),
  /** CapCut Adjust > Basic (v09 order, v1.0.35 G3): Whites / Blacks /
   * Brilliance join Contrast / Highlight / Shadow at the top of the
   * Basic list. Rendered in lib/color.ts pixel pass. */
  whites: z.number().min(-1).max(1).default(0),
  blacks: z.number().min(-1).max(1).default(0),
  brilliance: z.number().min(-1).max(1).default(0),
});
export type Adjustment = z.infer<typeof adjustmentSchema>;

export function defaultAdjustment(): Adjustment {
  return {
    blendMode: 'normal',
    brightness: 0,
    clarity: 0,
    colorCorrection: false,
    colorMatch: false,
    contrast: 0,
    curves: { b: [{ x: 0, y: 0 }, { x: 1, y: 1 }], g: [{ x: 0, y: 0 }, { x: 1, y: 1 }], r: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
    denoise: 0,
    exposure: 0,
    fade: 0,
    gain: { b: 0, g: 0, r: 0 },
    gamma: { b: 0, g: 0, r: 0 },
    highlights: 0,
    hslHue: 0,
    hslLightness: 0,
    hslSaturation: 0,
    hslPerColor: {},
    hue: 0,
    lensCorrection: false,
    lensStrength: 0,
    lift: { b: 0, g: 0, r: 0 },
    lightness: 0,
    particles: 0,
    saturation: 0,
    shadows: 0,
    sharpen: 0,
    stabilization: false,
    temperature: 0,
    tint: 0,
    vignette: 0,
    whites: 0,
    blacks: 0,
    brilliance: 0,
  };
}

export const maskShapeSchema = z.enum(['linear', 'mirror', 'circle', 'rectangle', 'heart', 'star', 'pen']);
export type MaskShape = z.infer<typeof maskShapeSchema>;

export const maskSchema = z.object({
  feather: z.number().min(0).max(1).default(0),
  invert: z.boolean().default(false),
  points: z.array(z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) })).default([]),
  shape: maskShapeSchema,
});
export type ClipMask = z.infer<typeof maskSchema>;

export const chromaKeySchema = z.object({
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#00FF00'),
  enabled: z.boolean().default(false),
  smoothness: z.number().min(0).max(1).default(0.2),
  tolerance: z.number().min(0).max(1).default(0.3),
});
export type ChromaKey = z.infer<typeof chromaKeySchema>;

export const layoutModeSchema = z.enum(['full', 'pip', 'split2', 'split3', 'split4']);
export type LayoutMode = z.infer<typeof layoutModeSchema>;

export const backgroundSchema = z.object({
  color: z.string().default('#000000'),
  gradient: z.string().default('linear-gradient(135deg, #7C3AED 0%, #06B6D4 100%)'),
  imageSrc: z.string().optional(),
  type: z.enum(['blur', 'color', 'gradient', 'image']).default('blur'),
});
export type ClipBackground = z.infer<typeof backgroundSchema>;

export const mediaFolderSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
});
export type MediaFolder = z.infer<typeof mediaFolderSchema>;

export const mediaItemSchema = z.object({
  createdAt: z.string().datetime(),
  duration: z.number().min(0).optional(),
  folderId: z.string().min(1).default('folder-all'),
  height: z.number().int().positive().optional(),
  id: z.string().min(1),
  kind: mediaKindSchema,
  mime: z.string().min(1),
  name: z.string().min(1),
  size: z.number().min(0),
  /** Object URL (session only) or data URL. Never persisted as file bytes. */
  src: z.string().min(1),
  thumbnail: z.string().optional(),
  /** Normalised audio peaks (0–1), 64 buckets, for the timeline waveform. */
  peaks: z.array(z.number().min(0).max(1)).max(256).optional(),
  /** Absolute peak amplitude (0–1) of the audio file, for Normalize (Phase 4, J). */
  peakLevel: z.number().min(0).max(1).optional(),
  width: z.number().int().positive().optional(),
});
export type MediaItem = z.infer<typeof mediaItemSchema>;

export const cropSchema = z.object({
  height: z.number().min(0).max(1),
  width: z.number().min(0).max(1),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});
export type Crop = z.infer<typeof cropSchema>;

export const clipSchema = z.object({
  adjustment: adjustmentSchema.default(defaultAdjustment()),
  animationIn: animationSchema.default({ duration: 0.5, kind: 'none' }),
  animationOut: animationSchema.default({ duration: 0.5, kind: 'none' }),
  /** CapCut-fix (Q3/Animation Combo): combined in+out preset, stored with
   * the clip. Optional so old project files (without this field) still
   * load; the preview plays the In/Out animations (see PropertiesPanel). */
  animationCombo: animationSchema.optional(),
  /** Phase 4 (J-DETACH): true once this video clip's audio was separated onto its own track. */
  audioDetached: z.boolean().default(false),
  /** Phase 4 (J): Music / Voice / SFX — decides ducking. */
  audioRole: audioRoleSchema.default('music'),
  background: backgroundSchema.default({ color: '#000000', gradient: 'linear-gradient(135deg, #7C3AED 0%, #06B6D4 100%)', type: 'blur' }),
  /** v1.0.25 (J-BEAT, P10-MATCH): beat marker times in seconds,
   * clip-local (0 = clip start), sorted ascending. Rendered as dots
   * on the audio waveform; split/trim/speed keep them consistent
   * (src/lib/timeline.ts). Default [] so old projects validate. */
  beatMarkers: z.array(z.number().min(0)).default([]),
  chromaKey: chromaKeySchema.default({ color: '#00FF00', enabled: false, smoothness: 0.2, tolerance: 0.3 }),
  compoundId: z.string().optional(),
  /** v1.0.34 (compound tabs, B-GROUP): the compound's inner tracks,
   * normalised to start at 0. Opening the compound swaps these in as
   * the timeline (its own tab); closing writes edits back here and
   * recomputes duration. Stored as plain track records (a recursive
   * z.lazy here breaks Clip type inference across the app); the
   * compound helpers in lib/timeline.ts validate them against
   * trackSchema on open/break-apart. Absent on old compounds. */
  compoundTracks: z.array(z.record(z.string(), z.unknown())).optional(),
  /** v1.0.34 (V = Activate/Deactivate clip): a deactivated clip stays
   * on the timeline but renders/sounds nothing (CapCut behaviour). */
  disabled: z.boolean().default(false),
  crop: cropSchema.optional(),
  duration: z.number().positive(),
  effects: z.array(effectSchema).default([]),
  /** Phase 4 (J): 3-band EQ gains in dB. */
  eq: eqSchema.default({ high: 0, low: 0, mid: 0 }),
  /** Phase 4 (J): fade-in / fade-out durations in seconds (linear ramps). */
  fadeIn: z.number().min(0).max(10).default(0),
  fadeOut: z.number().min(0).max(10).default(0),
  fit: z.enum(['fit', 'fill']).default('fit'),
  flipH: z.boolean().default(false),
  flipV: z.boolean().default(false),
  frozen: z.boolean().default(false),
  groupId: z.string().optional(),
  id: z.string().min(1),
  isCompound: z.boolean().default(false),
  keyframes: z.array(keyframeSchema).default([]),
  layoutMode: layoutModeSchema.default('full'),
  layoutSlot: z.number().int().min(0).max(3).default(0),
  /** Phase 4 (J-DETACH): video clip id this audio clip was separated from. */
  linkedClipId: z.string().optional(),
  /** v1.0.17 (B-LINK): overlay → main clip — an overlay (text /
   * sticker / adjustment) points at the main-track clip it belongs
   * to. Together with linkedClipId this is the linked set.
   * `linked === false` = UNLINKED (the clip no longer follows its
   * leader); undefined means linked, so older projects keep their
   * links without a migration. */
  linkedToClipId: z.string().optional(),
  linked: z.boolean().optional(),
  lut: lutSchema.optional(),
  mask: maskSchema.optional(),
  mediaId: z.string().optional(),
  /** Phase 4 (J): silences only this clip (track mute is separate). */
  muted: z.boolean().default(false),
  name: z.string().min(1),
  /** Phase 4 (J): gate + high-pass noise reduction (honest label — not spectral cleanup). */
  noiseReduction: z.boolean().default(false),
  opacity: z.number().min(0).max(1).default(1),
  pitchPreserved: z.boolean().default(true),
  /** Smooth slow-mo switch (CapCut Speed panel). Stored flag; the
   * optical-flow slow-motion engine is Phase 7 work. */
  smoothSlowMo: z.boolean().default(false),
  /** Phase 7 (K-ENHANCE): AI enhance amounts 0–1 (low-light, retouch, relight). */
  aiLowLight: z.number().min(0).max(1).default(0),
  aiRetouch: z.number().min(0).max(1).default(0),
  aiRelight: z.number().min(0).max(1).default(0),
  /** Phase 7 (K-BGREMOVE): heuristic background removal + edge tolerance. */
  aiBgRemove: z.boolean().default(false),
  aiBgThreshold: z.number().min(5).max(80).default(25),
  /** Phase 7 (v1.0.22): 'ml' = real person segmentation (MediaPipe);
   * 'heuristic' = edge flood-fill. Default stays heuristic so old
   * projects render exactly as before. */
  aiBgMode: z.enum(['heuristic', 'ml']).default('heuristic'),
  /** Phase 7 (K-STABILIZE): translation stabilisation; samples at 4 Hz. */
  aiStabilize: z.boolean().default(false),
  aiStabilization: z.array(z.object({ dx: z.number(), dy: z.number() })).default([]),
  aiStabilizeSmooth: z.number().min(0).max(1).default(0.6),
  aiStabilizeZoom: z.number().min(1).max(1.2).default(1.05),
  /** Phase 7 (K-REFRAME): crop windows, one per second, normalised. */
  aiReframe: z.object({ ratio: z.string(), windows: z.array(cropSchema) }).optional(),
  /** Phase 7 (K-MOVEMENT): camera-move kind ('none' = no move). */
  aiMovement: z.string().default('none'),
  /** Phase 7 (K-OPTFLOW): render slowed playback with interpolated frames. */
  aiOpticalFlow: z.boolean().default(false),
  /** Phase 7 (K-VOCAL): stem mode for audio clips ('none' | 'voice' | 'music'). */
  aiVocalMode: z.enum(['none', 'voice', 'music', 'vocals', 'instruments', 'drums', 'bass']).default('none'),
  positionX: z.number().default(0),
  positionY: z.number().default(0),
  reversed: z.boolean().default(false),
  rotation: z.number().min(-360).max(360).default(0),
  scale: z.number().min(0.05).max(10).default(1),
  /** CapCut "Position & Size" (v1.0.14, BUG-CF-133): per-axis scale.
   * `uniformScale` ON (default) keeps scaleX/scaleY locked to `scale`;
   * OFF lets them diverge. Phase 8 (v1.0.23, GAP-08): the compositor
   * renders both axes — evaluated scaleX = keyframed scale ×
   * (scaleX / scale), same for Y (see evaluateClipAt). */
  scaleX: z.number().min(0.05).max(10).default(1),
  scaleY: z.number().min(0.05).max(10).default(1),
  uniformScale: z.boolean().default(true),
  sourceDuration: z.number().positive().optional(),
  sourceStart: z.number().min(0).default(0),
  /** Timeline length in seconds. sourceDuration / speed = duration when speed changes. */
  speed: z.number().min(0.1).max(100).default(1),
  /** CapCut-fix (Q3/Q-Speed): speed-curve preset. Stored with the clip;
   * the preview/export play the constant speed above — variable-speed
   * playback is not rendered in this build. */
  speedCurve: z.enum(['none', 'custom', 'montage', 'hero', 'bullet', 'jump-cut', 'flash-in', 'flash-out']).default('none'),
  /** CapCut-fix (Q3): "Remove flicker" switch (Pro). Stored with the
   * clip; flicker removal is not rendered in this build. */
  removeFlicker: z.boolean().default(false),
  src: z.string().optional(),
  /** Phase 5 (v1.0.20, GIF engine): source URL of the animated GIF
   * this clip plays, decoded frame-by-frame by src/lib/gifDecoder.ts.
   * Set on GIF sticker clips (bundled /gifs/*.gif) and on image clips
   * whose media is an imported user GIF. Absent for every other clip;
   * when set, the renderer draws the decoded frame for the clip-local
   * time instead of the browser's uncontrolled GIF frame. */
  gifSrc: z.string().optional(),
  start: z.number().min(0),
  trackId: z.string().min(1),
  /** Phase 3: loop animation (text/sticker clips), text content + style,
   * sticker/shape reference, freehand drawing strokes, manual tracking. */
  animationLoop: loopAnimationObjectSchema.default({ duration: 2, kind: 'none' }),
  drawing: drawingSchema.optional(),
  sticker: stickerSchema.optional(),
  text: z.object({ content: z.string(), style: textStyleSchema, tts: ttsNarrationSchema.nullable().default(null) }).optional(),
  /** v1.0.34 (per-tile Pro rule): text style preset this clip was
   * created/applied from, so Pro preset use is detectable at export
   * exactly like Pro stickers/effects. Absent = hand-styled text. */
  textPresetId: z.string().optional(),
  tracking: trackingSchema.optional(),
  transitionIn: transitionSchema.optional(),
  type: clipTypeSchema,
  /** Phase 4 (J-VOICE): voice-changer preset id ('none' = no processing). */
  voice: z.string().default('none'),
  volume: z.number().min(0).max(2).default(1),
});
export type Clip = z.infer<typeof clipSchema>;

export const trackSchema = z.object({
  clips: z.array(clipSchema).default([]),
  /** CapCut timeline track header "Cover" (v1.0.14, BUG-CF-140): a
   * thumbnail (media thumbnail URL) shown as this track's cover. */
  coverSrc: z.string().optional(),
  hidden: z.boolean().default(false),
  id: z.string().min(1),
  kind: trackKindSchema,
  locked: z.boolean().default(false),
  muted: z.boolean().default(false),
  name: z.string().min(1),
  /** v1.0.16 (GAP-02/03): effect / filter-tool segments on this track
   * (only 'effect' tracks carry them). Default [] so old documents
   * without the field still validate unchanged. */
  segments: z.array(effectSegmentSchema).default([]),
  /** Phase 4 (J-MIXER): when any track is soloed, only soloed tracks sound. */
  solo: z.boolean().default(false),
  /** Phase 4 (J-MIXER): per-track volume multiplier (0–2, default 1). */
  volume: z.number().min(0).max(2).default(1),
  /** v1.0.17 (B-TRACKS): row height in px, 32–120, draggable from the
   * header's bottom edge. Undefined = the 56 px default, so older
   * projects need no migration. */
  height: z.number().min(32).max(120).optional(),
});
export type Track = z.infer<typeof trackSchema>;

export const markerSchema = z.object({
  /** v1.0.33 (Markers window): a clip marker — bound to a clip, so it
   * moves with the clip. `time` stays the absolute timeline time;
   * `clipTime` is the offset into the clip. Absent = project marker. */
  clipId: z.string().min(1).optional(),
  clipTime: z.number().min(0).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  // v1.0.17 (B-MARKER): a stable id so markers can be renamed /
  // recoloured / deleted. Older markers have no id — the store falls
  // back to matching on time + label.
  id: z.string().min(1).optional(),
  label: z.string().min(1),
  time: z.number().min(0),
});
export type Marker = z.infer<typeof markerSchema>;

/** Phase 8 (L-COLLAB): a timecoded review comment on the project. */
export const commentSchema = z.object({
  author: z.string().min(1).max(80),
  createdAt: z.string().datetime(),
  id: z.string().min(1),
  resolved: z.boolean().default(false),
  text: z.string().min(1).max(1000),
  time: z.number().min(0),
});
export type ProjectComment = z.infer<typeof commentSchema>;

export const projectSchema = z.object({
  aspectRatio: aspectRatioSchema,
  /** Project-level caption cues (Phase 3, I). Default [] for old documents. */
  captions: z.array(captionCueSchema).default([]),
  /** Active caption style preset id (Phase 3, I-CAPTION-STYLE). */
  captionStyleId: z.string().optional(),
  /** v1.0.33 (Captions rail — "Bilingual captions", v03): second
   * language shown under the main caption line when a cue has a
   * translation in it. Absent = captions in one language only. */
  bilingualLanguage: z.string().optional(),
  /** Phase 8 (L-COLLAB): timecoded review comments. */
  comments: z.array(commentSchema).default([]),
  createdAt: z.string().datetime(),
  customRatio: z.object({ height: z.number().int().positive(), width: z.number().int().positive() }).optional(),
  folders: z.array(mediaFolderSchema).default([{ id: 'folder-all', name: 'All media' }]),
  fps: z.number().int().min(1).max(120),
  id: z.string().min(1),
  isDraft: z.boolean().default(false),
  markers: z.array(markerSchema).default([]),
  media: z.array(mediaItemSchema).default([]),
  /** Phase 4 (J-MIXER): master volume + ducking. */
  mixer: mixerSchema.default({ duckAmountDb: 12, ducking: false, masterVolume: 1 }),
  name: z.string().min(1).max(120),
  resolution: z.object({ height: z.number().int().positive(), width: z.number().int().positive() }),
  /** Phase 8 (L-COLLAB): names of people the project file was shared with (local record only). */
  sharedWith: z.array(z.string().min(1).max(80)).default([]),
  tracks: z.array(trackSchema).default([]),
  updatedAt: z.string().datetime(),
  version: z.enum(['0.1.0', '0.2.0', '0.3.0', '0.4.0', '0.5.0', '0.6.0', '0.7.0', '0.8.0', '0.9.0', '1.0.0']),
});
export type VidoraProject = z.infer<typeof projectSchema>;

export function validateProject(data: unknown) {
  return projectSchema.safeParse(data);
}

export function parseProject(data: unknown): VidoraProject {
  return projectSchema.parse(data);
}

/**
 * Migrate a v0.1.0 … v0.9.0 document to v1.0.0 (fills new fields with
 * defaults). Old keyframes (no `id`) gain one; old effects keep
 * working. Captions, comments and sharedWith default to [] and new
 * clip fields are optional, so old documents validate unchanged.
 * Lens correction migrates to off / strength 0 — nothing changes
 * visually for old projects.
 */
export function migrateProject(data: unknown): VidoraProject {
  const raw = data as Record<string, unknown>;
  const tracks = Array.isArray(raw?.tracks) ? (raw.tracks as Record<string, unknown>[]) : [];
  const migratedTracks = tracks.map((t) => {
    const clips = Array.isArray(t.clips) ? (t.clips as Record<string, unknown>[]) : [];
    return {
      ...t,
      clips: clips.map((c) => {
        const kfs = Array.isArray(c.keyframes) ? (c.keyframes as Record<string, unknown>[]) : [];
        return {
          ...c,
          keyframes: kfs.map((k) => ({ ...k, id: typeof k.id === 'string' ? k.id : newId('kf') })),
        };
      }),
    };
  });
  const parsed = projectSchema.parse({ ...raw, tracks: migratedTracks });
  return { ...parsed, version: '1.0.0' };
}

/** Resolution for an aspect ratio, given a custom size when ratio is 'custom'. */
export function resolutionForRatio(
  ratio: AspectRatio,
  custom?: { width: number; height: number },
): { width: number; height: number } {
  switch (ratio) {
    case '9:16':
      return { height: 1920, width: 1080 };
    case '1:1':
      return { height: 1080, width: 1080 };
    case '4:5':
      return { height: 1350, width: 1080 };
    case '21:9':
      return { height: 1080, width: 2520 };
    case 'custom':
      return custom && custom.width > 0 && custom.height > 0 ? custom : { height: 1080, width: 1920 };
    case '16:9':
    default:
      return { height: 1080, width: 1920 };
  }
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Default text style for a new text clip (Phase 3, H-TEXT). */
export function defaultTextStyle(content = 'Heading'): TextStyle {
  return {
    align: 'center',
    backgroundColor: 'transparent',
    backgroundPadding: 8,
    bold: true,
    content,
    fill: '#FFFFFF',
    fillGradient: null,
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize: 20,
    glow: { blur: 16, color: '#06B6D4', enabled: false },
    italic: false,
    lineSpacing: 1.2,
    shadow: { blur: 4, color: '#000000', enabled: false, offsetX: 2, offsetY: 2 },
    strokeColor: '#000000',
    strokeWidth: 0,
    underline: false,
  };
}

/** The one sample project shipped with Phase 0 (original content, no real media). */
export const SAMPLE_PROJECT: VidoraProject = {
  aspectRatio: '16:9',
  captions: [],
  comments: [],
  createdAt: '2026-11-22T00:00:00.000Z',
  folders: [{ id: 'folder-all', name: 'All media' }],
  fps: 30,
  id: 'sample-sunset-coast',
  isDraft: false,
  markers: [{ color: '#7C3AED', label: 'Intro', time: 0 }],
  media: [],
  mixer: { duckAmountDb: 12, ducking: false, masterVolume: 1 },
  sharedWith: [],
  name: 'Sunset Coast — Sample Project',
  resolution: { height: 1080, width: 1920 },
  tracks: [
    {
      clips: [
        {
          adjustment: defaultAdjustment(),
          animationIn: { duration: 0.5, kind: 'none' },
          animationLoop: { duration: 2, kind: 'none' },
          animationOut: { duration: 0.5, kind: 'none' },
          audioDetached: false,
          audioRole: 'music',
          background: { color: '#000000', gradient: 'linear-gradient(135deg, #7C3AED 0%, #06B6D4 100%)', type: 'blur' },
          chromaKey: { color: '#00FF00', enabled: false, smoothness: 0.2, tolerance: 0.3 },
          duration: 10,
          disabled: false,
          effects: [],
          eq: { high: 0, low: 0, mid: 0 },
          fadeIn: 0,
          fadeOut: 0,
          fit: 'fit',
          flipH: false,
          flipV: false,
          frozen: false,
          id: 'clip-sample-1',
          isCompound: false,
          keyframes: [],
          layoutMode: 'full',
          layoutSlot: 0,
          name: 'Sunset Coast — Title Card',
          muted: false,
          noiseReduction: false,
          opacity: 1,
          pitchPreserved: true,
          positionX: 0,
          positionY: 0,
          reversed: false,
          rotation: 0,
          scale: 1,
          scaleX: 1,
          scaleY: 1,
          uniformScale: true,
          smoothSlowMo: false,
          aiLowLight: 0,
          aiRetouch: 0,
          aiRelight: 0,
          aiBgRemove: false,
          aiBgMode: 'heuristic',
          aiBgThreshold: 25,
          aiStabilize: false,
          aiStabilization: [],
          aiStabilizeSmooth: 0.6,
          aiStabilizeZoom: 1.05,
          aiMovement: 'none',
          aiOpticalFlow: false,
          aiVocalMode: 'none',
          beatMarkers: [],
          sourceDuration: 10,
          sourceStart: 0,
          speedCurve: 'none',
          removeFlicker: false,
          speed: 1,
          start: 0,
          trackId: 'track-video-1',
          type: 'video',
          voice: 'none',
          volume: 1,
        },
      ],
      hidden: false,
      id: 'track-video-1',
      kind: 'video',
      locked: false,
      muted: false,
      name: 'Video 1',
      segments: [],
      solo: false,
      volume: 1,
    },
    {
      clips: [],
      hidden: false,
      id: 'track-audio-1',
      kind: 'audio',
      locked: false,
      muted: false,
      name: 'Audio 1',
      segments: [],
      solo: false,
      volume: 1,
    },
  ],
  updatedAt: '2026-11-22T00:00:00.000Z',
  version: '1.0.0',
};
