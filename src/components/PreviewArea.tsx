import { useEffect, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip, flattenSoundingClips, projectDuration } from '../lib/timeline';
import { speedCurveMultiplier, speedCurveSourceOffset } from '../lib/speedCurve';
import {
  IconFit,
  IconFullscreen,
  IconMenu,
  IconPause,
  IconPlay,
} from './icons';
import type { Clip, Track } from '../schema/project';
import { shouldSpeak } from '../lib/tts';
import { effectiveClipGainForProject } from '../lib/audio';
import { AudioEngine, type ClipAudioState } from '../lib/audioEngine';
import {
  createRenderPool,
  disposeRenderPool,
  formatTimecode,
  renderTimelineFrame,
  stickerElementFor,
  videoElementFor,
  type RenderPool,
} from '../lib/renderFrame';
import { clipFrameRect, hitTestPreview, type SourceSizeFor } from '../lib/previewHitTest';
import { adjustmentAtKeyframes } from '../lib/keyframes';
import { decodePanelDrag } from '../lib/panelDrag';

/** Center preview (Phase 2): canvas compositor with keyframes, effects,
 * LUT, colour, masks, transitions, PiP / split-screen and backgrounds.
 * CapCut-fix (P1–P4, v1.0.1; v1.0.2 D2): title is ALWAYS the
 * constant "Player-Timeline 01" (never the project name) + ≡ menu,
 * bottom bar (timecode / plain play icon / Full / fit / Ratio /
 * fullscreen), preview axis, hand/move tools.
 * v1.0.4: NO floating toolbar above the preview — CapCut desktop has
 * none (v09 frame_010 with a clip selected, #04/#19/#25/#27 empty:
 * clean preview, tools only in the bottom bar + right inspector).
 * The pill's jobs live where desktop puts them: Crop in the inspector
 * Basic tab + timeline right-click menu; Edit with AI / Auto reframe /
 * Smart tools in the inspector Smart tools tab; the "…" clip actions in
 * the timeline toolbar + right-click menu. Ratio menu lives as a
 * direct child of this section (BUG-CF-029: inside the bottom bar's
 * overflow-hidden group it was clipped and unclickable).
 * No "Click to upload" overlay — CapCut #19 has none; drag-drop
 * still works on the section and the hidden file input stays. */
export default function PreviewArea() {
  const project = useProjectStore((s) => s.project);
  const aspectRatio = useProjectStore((s) => s.aspectRatio);
  const setAspectRatio = useProjectStore((s) => s.setAspectRatio);
  const customRatio = useProjectStore((s) => s.customRatio);
  const playhead = useProjectStore((s) => s.playhead);
  const playing = useProjectStore((s) => s.playing);
  const shuttleRate = useProjectStore((s) => s.shuttleRate);
  // v1.0.25 (J-VOICEOVER): CapCut Mute project during a voiceover take.
  const voiceoverMuteProject = useProjectStore((s) => s.voiceoverMuteProject);
  const setPlaying = useProjectStore((s) => s.setPlaying);
  const setPlayhead = useProjectStore((s) => s.setPlayhead);
  const previewAxis = useProjectStore((s) => s.previewAxis);
  // v1.0.37 (v20): "Previewing — video" while a Media item is previewed.
  const previewingMediaId = useProjectStore((s) => s.previewingMediaId);
  const previewingMedia = previewingMediaId ? (project?.media.find((m) => m.id === previewingMediaId) ?? null) : null;
  const previewTool = useProjectStore((s) => s.previewTool);
  const addMediaFiles = useProjectStore((s) => s.addMediaFiles);
  const addEffectSegment = useProjectStore((s) => s.addEffectSegment);
  const setBuiltinLut = useProjectStore((s) => s.setBuiltinLut);
  const setTransition = useProjectStore((s) => s.setTransition);
  const addStickerClip = useProjectStore((s) => s.addStickerClip);
  const addGifClip = useProjectStore((s) => s.addGifClip);
  const addShapeClip = useProjectStore((s) => s.addShapeClip);
  const addTextClip = useProjectStore((s) => s.addTextClip);
  const maskEditing = useProjectStore((s) => s.maskEditing);
  // v1.0.33 (Settings → Performance): the preview backing store
  // follows Preview Quality / Proxy — Performance halves the render
  // resolution, Proxy caps it at the proxy height. The CSS box (and
  // the layout) never changes, and export is untouched.
  const previewQuality = useProjectStore((s) => s.previewQuality);
  const proxyEnabled = useProjectStore((s) => s.proxyEnabled);
  const proxyResolution = useProjectStore((s) => s.proxyResolution);
  const hardwareDecoding = useProjectStore((s) => s.hardwareDecoding);
  const previewScale = (() => {
    let scale = previewQuality === 'performance' ? 0.5 : 1;
    const resH = project?.resolution.height ?? 1080;
    if (proxyEnabled && resH > 0) scale = Math.min(scale, proxyResolution / resH);
    return Math.min(1, Math.max(0.1, scale));
  })();
  const previewBacking = (() => {
    const w = project?.resolution.width ?? 1920;
    const h = project?.resolution.height ?? 1080;
    return {
      height: Math.max(2, Math.round((h * previewScale) / 2) * 2),
      width: Math.max(2, Math.round((w * previewScale) / 2) * 2),
    };
  })();
  const addPenPoint = useProjectStore((s) => s.addPenPoint);
  const setAiToolsOverlay = useProjectStore((s) => s.setAiToolsOverlay);
  const updateSelectedClip = useProjectStore((s) => s.updateSelectedClip);
  const setLayout = useProjectStore((s) => s.setLayout);
  const duplicateSelected = useProjectStore((s) => s.duplicateSelected);
  const addMediaToTimeline = useProjectStore((s) => s.addMediaToTimeline);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const selectClip = useProjectStore((s) => s.selectClip);
  const selectTrack = useProjectStore((s) => s.selectTrack);
  const snapshot = useProjectStore((s) => s.snapshot);
  const moveSelectedClipPosition = useProjectStore((s) => s.moveSelectedClipPosition);
  const drawMode = useProjectStore((s) => s.drawMode);
  const addDrawingStroke = useProjectStore((s) => s.addDrawingStroke);
  const trackingMode = useProjectStore((s) => s.trackingMode);
  const addTrackPoint = useProjectStore((s) => s.addTrackPoint);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [loop, setLoop] = useState(false);
  const [showSafe, setShowSafe] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  // v1.0.4 (BUG-CF-030): the fitted preview box, computed from the
  // container size + aspect ratio. CSS alone cannot keep the ratio:
  // `width: 100%` + `max-height: 100%` caps the height for ratios
  // near square (1:1 rendered 756×622 instead of square) because the
  // width does not shrink when the height is clamped.
  // v1.0.5: the observer below finally SETS this state — it never did
  // in v1.0.4, so the wrapper fell back to the CSS sizing and the
  // canvas shrank whenever height was the limiting dimension (at 150%
  // zoom with a short window the empty canvas rendered ~206x115
  // instead of the fitted ~265x149; S2).
  const [fitSize, setFitSize] = useState<{ w: number; h: number } | null>(null);
  // CapCut-fix (P1–P4): ≡ menu, Ratio menu, clip "…" menu, pan/zoom.
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  const [overlayMenuOpen, setOverlayMenuOpen] = useState(false);
  const topMenuRef = useRef<HTMLDivElement>(null);
  const overlayInputRef = useRef<HTMLInputElement>(null);
  const [ratioOpen, setRatioOpen] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [viewZoom, setViewZoom] = useState(1);
  const panDragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);
  // v1.0.12 (BUG-CF-046/047): canvas click-to-select + drag-to-move.
  // Set on pointer-down over an element; snapshot() is taken on the
  // first real move (not on click) so a plain click leaves no no-op
  // undo entry, and one undo undoes the whole drag.
  const canvasDragRef = useRef<{
    clipId: string;
    moved: boolean;
    origX: number;
    origY: number;
    startNormX: number;
    startNormY: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoPoolRef = useRef(new Map<string, HTMLVideoElement>());
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  // Shared frame renderer (Phase 8): the preview and the offline export
  // draw through the same code, so they can never drift apart.
  const renderPoolRef = useRef<RenderPool | null>(null);
  const drawSeqRef = useRef(0);
  const getRenderPool = (): RenderPool => {
    if (!renderPoolRef.current) renderPoolRef.current = createRenderPool();
    return renderPoolRef.current;
  };
  const [videoReady, setVideoReady] = useState(false);
  // v1.0.2 (W4, D-b): re-draw trigger for sticker images that finish
  // loading AFTER the first frame was drawn (see the draw effect).
  const [, setImgTick] = useState(0);
  const stickerRedrawRef = useRef(new Set<string>());
  const prevPlayheadRef = useRef(0);
  const drawingStrokeRef = useRef<{ x: number; y: number }[] | null>(null);

  const duration = project ? projectDuration(project) : 0;
  const fps = project?.fps ?? 30;

  // All visible clips under the playhead (video/image/text), track order.
  const visibleClips: Clip[] = (() => {
    if (!project) return [];
    const out: Clip[] = [];
    for (const track of project.tracks) {
      if (track.hidden || track.kind === 'audio') continue;
      for (const clip of track.clips) {
        if (clip.disabled) continue; // v1.0.34 V deactivate
        if (playhead >= clip.start && playhead < clip.start + clip.duration) out.push(clip);
      }
    }
    return out;
  })();
  const primaryClip = visibleClips.length > 0 ? visibleClips[visibleClips.length - 1] : null;

  // v1.0.12 (BUG-CF-046/047): media source size for hit-testing — the
  // drawn rect of a video/image clip depends on its source aspect.
  // Video elements come from the render pool; images from its cache.
  // Unknown (not loaded yet) falls back to the frame aspect inside
  // clipFrameRect.
  const sourceSizeFor: SourceSizeFor = (clip) => {
    const pool = getRenderPool();
    if (clip.type === 'video') {
      const el = videoElementFor(pool, clip);
      if (el && el.videoWidth > 0) return { h: el.videoHeight, w: el.videoWidth };
      return undefined;
    }
    if (clip.type === 'image' || clip.type === 'sticker') {
      const img = clip.src ? pool.images.get(clip.src) : undefined;
      if (img && img.naturalWidth > 0) return { h: img.naturalHeight, w: img.naturalWidth };
      return undefined;
    }
    return undefined;
  };

  // v1.0.12 (BUG-CF-046): selection box for the selected clip, in
  // normalized frame coords (the overlay div positions itself in %,
  // so it tracks pan/zoom for free). Only when the clip is visible
  // under the playhead.
  const selectedClip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  const selectedRect =
    selectedClip && project && playhead >= selectedClip.start && playhead < selectedClip.start + selectedClip.duration
      ? clipFrameRect(
          selectedClip,
          Math.max(0, playhead - selectedClip.start),
          playhead,
          project.resolution.width,
          project.resolution.height,
          sourceSizeFor,
        )
      : null;

  // Phase 4 audio engine: one AudioContext; every sounding clip (audio
  // clips AND video clips' embedded audio) routes through it, so volume,
  // fades, keyframes, EQ, voice, noise reduction, ducking, mute/solo and
  // pitch-preserving speed all apply in one place. When Web Audio is
  // unavailable the engine falls back to plain element volume.
  const engineRef = useRef<AudioEngine | null>(null);
  const engineBufferRef = useRef<number>(1024);
  const getEngine = (): AudioEngine => {
    const bufferSize = useProjectStore.getState().audioBufferSize;
    if (!engineRef.current || engineBufferRef.current !== bufferSize) {
      engineRef.current?.dispose();
      engineRef.current = new AudioEngine(bufferSize);
      engineBufferRef.current = bufferSize;
    }
    return engineRef.current;
  };

  /** Per-clip audio state for one tick (gain already includes fades,
   * keyframes, ducking, mute, solo and master volume). */
  const audioStateFor = (clip: Clip, track: Track): ClipAudioState => {
    const local = Math.max(0, playhead - clip.start);
    const curveOffset = speedCurveSourceOffset(clip.speedCurve ?? 'none', local, clip.duration, clip.speed);
    const seekTo = clip.reversed
      ? clip.sourceStart + Math.max(0, (clip.sourceDuration ?? clip.duration) - curveOffset)
      : clip.sourceStart + curveOffset;
    return {
      chainKey: `${clip.voice}|${clip.noiseReduction}|${clip.eq.low},${clip.eq.mid},${clip.eq.high}`,
      clipId: clip.id,
      eq: clip.eq,
      gain: voiceoverMuteProject ? 0 : project ? effectiveClipGainForProject(clip, track, project, playhead) : 0,
      localTime: local,
      noiseReduction: clip.noiseReduction,
      pitchPreserved: clip.pitchPreserved,
      reversed: clip.reversed,
      seekTo,
      speed: clip.speed * speedCurveMultiplier(clip.speedCurve ?? 'none', clip.duration > 0 ? local / clip.duration : 0),
      src: clip.src,
      voiceId: clip.voice,
    };
  };

  /** Sync every audio clip under the playhead through the engine. */
  const syncAllAudio = () => {
    if (!project) return;
    const engine = getEngine();
    const activeIds = new Set<string>(visibleClips.map((c) => c.id));
    // v1.0.34: flattened sounding clips — compound inner audio plays
    // too; top-level visible video clips keep their element route.
    for (const { clip, track } of flattenSoundingClips(project)) {
      const isTopVideo = track.kind === 'video' && visibleClips.some((c) => c.id === clip.id);
      if (isTopVideo) continue;
      if (track.kind !== 'audio' && clip.type !== 'video') continue;
      if (!clip.src) continue;
      if (playhead < clip.start || playhead >= clip.start + clip.duration) continue;
      const state = audioStateFor(clip, track);
      if (engine.syncAudioClip(state, playing)) activeIds.add(clip.id);
    }
    engine.prune(activeIds);
  };

  // Video element pool: one hidden <video> per video clip, synced to the playhead.
  const getVideoEl = (clip: Clip): HTMLVideoElement | null => {
    if (clip.type !== 'video' || !clip.src) return null;
    let el = videoPoolRef.current.get(clip.id);
    if (!el) {
      el = document.createElement('video');
      el.muted = false;
      el.playsInline = true;
      el.preload = 'auto';
      el.addEventListener('canplay', () => setVideoReady(true));
      videoPoolRef.current.set(clip.id, el);
    }
    if (el.getAttribute('data-clip') !== clip.id || el.src !== clip.src) {
      el.setAttribute('data-clip', clip.id);
      el.src = clip.src;
      el.load();
    }
    return el;
  };

  // TTS narration: speak once when the playhead enters a narration clip.
  useEffect(() => {
    const prev = prevPlayheadRef.current;
    prevPlayheadRef.current = playhead;
    if (!project || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!playing || voiceoverMuteProject) {
      window.speechSynthesis.cancel();
      return;
    }
    for (const track of project.tracks) {
      for (const clip of track.clips) {
        if (!shouldSpeak(clip, prev, playhead) || !clip.text?.tts) continue;
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(clip.text.content);
        const voice = window.speechSynthesis.getVoices().find((v) => v.name === clip.text!.tts!.voice);
        if (voice) utter.voice = voice;
        utter.rate = clip.text.tts.rate;
        utter.pitch = clip.text.tts.pitch;
        window.speechSynthesis.speak(utter);
      }
    }
  }, [playhead, playing, project, voiceoverMuteProject]);

  const syncVideo = (clip: Clip) => {
    const el = getVideoEl(clip);
    if (!el || !project) return;
    const local = Math.max(0, playhead - clip.start);
    const curveOffset = speedCurveSourceOffset(clip.speedCurve ?? 'none', local, clip.duration, clip.speed);
    const target = clip.frozen
      ? clip.sourceStart
      : clip.reversed
        ? clip.sourceStart + Math.max(0, (clip.sourceDuration ?? clip.duration) - curveOffset)
        : clip.sourceStart + curveOffset;
    if (Math.abs(el.currentTime - target) > 0.3) el.currentTime = target;
    el.playbackRate = clip.speed * speedCurveMultiplier(clip.speedCurve ?? 'none', clip.duration > 0 ? local / clip.duration : 0) * (useProjectStore.getState().shuttleRate ? Math.abs(useProjectStore.getState().shuttleRate) : 1);
    // Route the video's embedded audio through the engine (volume, fades,
    // keyframes, ducking, mute/solo, pitch). Falls back to el.volume.
    const track = project.tracks.find((t) => t.clips.some((c) => c.id === clip.id));
    if (track) {
      const routed = getEngine().syncMediaElement(el, audioStateFor(clip, track));
      if (!routed) el.volume = audioStateFor(clip, track).gain;
    } else {
      el.volume = voiceoverMuteProject ? 0 : clip.volume;
    }
    if (playing && !clip.frozen) void el.play().catch(() => undefined);
    else el.pause();
  };

  // Sync every visible video clip + every audio clip under the playhead.
  useEffect(() => {
    for (const clip of visibleClips) syncVideo(clip);
    syncAllAudio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleClips.map((c) => c.id).join(','), playing, Math.round(playhead * 4)]);

  // Resume the AudioContext on play (browsers require a user gesture)
  // and release it when the preview unmounts.
  useEffect(() => {
    if (playing) getEngine().resume();
  }, [playing]);
  useEffect(
    () => () => {
      engineRef.current?.dispose();
      engineRef.current = null;
      if (renderPoolRef.current) disposeRenderPool(renderPoolRef.current);
      renderPoolRef.current = null;
    },
    [],
  );

  // Playhead driver.
  useEffect(() => {
    if (!playing || !project) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      // v1.0.34 (J/K/L shuttle): rate 0 = normal play; ±1/±2/±4 shuttle.
      const rate = useProjectStore.getState().shuttleRate || 1;
      const next = useProjectStore.getState().playhead + dt * rate;
      if (next <= 0 && rate < 0) {
        useProjectStore.getState().setPlayhead(0);
        useProjectStore.getState().shuttle(0);
        return;
      }
      if (next >= duration) {
        if (loop && duration > 0) {
          useProjectStore.getState().setPlayhead(0);
          last = now;
          raf = requestAnimationFrame(tick);
          return;
        }
        useProjectStore.getState().setPlayhead(duration);
        useProjectStore.getState().setPlaying(false);
        return;
      }
      useProjectStore.getState().setPlayhead(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, project, duration, loop]);

  // Background image for the primary clip.
  useEffect(() => {
    const src = primaryClip?.background.imageSrc;
    if (primaryClip?.background.type === 'image' && src) {
      const img = new Image();
      img.onload = () => {
        bgImageRef.current = img;
        // The ref alone never re-renders: without this tick a
        // freshly applied template's background stays black while
        // paused (same class as the sticker case below, v1.0.30).
        setImgTick((t) => t + 1);
      };
      img.src = src;
    } else {
      bgImageRef.current = null;
    }
  }, [primaryClip?.background.type, primaryClip?.background.imageSrc]);

  // Main compositor draw — shared with the offline export (Phase 8,
  // src/lib/renderFrame.ts).
  //
  // v1.0.35 CRITICAL FIX (black preview during playback): the old draw
  // effect ran on EVERY render and renderTimelineFrame clears the
  // canvas to black synchronously, then awaits a video seek. During
  // playback the playhead advances ~60x/s, so each new draw aborted
  // the previous one (sequence token) AFTER it had cleared the canvas
  // but BEFORE it painted — the canvas stayed pure black while
  // playing and only a paused/seeked frame ever completed. Three
  // fixes together:
  //  1. Coalescing scheduler: at most one draw in flight; renders
  //     during a draw only replace the pending request (latest wins).
  //  2. Double-buffer: frames render into an offscreen canvas and are
  //     blitted to the visible canvas only when complete, so the
  //     visible canvas is never cleared to black mid-seek.
  //  3. The render pool's video elements PLAY during playback (muted,
  //     rate-matched), so their currentTime tracks the playhead and
  //     seekVideoForFrame rarely needs a seek at all.
  const drawInFlightRef = useRef(false);
  const drawPendingRef = useRef<(() => void) | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !project) return;
    const runDraw = () => {
      drawInFlightRef.current = true;
      const seq = ++drawSeqRef.current;
      const pool = getRenderPool();
      pool.bgImage = bgImageRef.current;
      // (3) keep pool videos playing/paused with the transport.
      for (const track of project.tracks) {
        if (track.hidden || track.kind === 'audio') continue;
        for (const clip of track.clips) {
          if (clip.type !== 'video' || !clip.src) continue;
          const el = pool.videos.get(clip.id);
          if (!el) continue;
          const visible = !clip.disabled && playhead >= clip.start && playhead < clip.start + clip.duration;
          if (playing && visible && !clip.frozen) {
            el.muted = true;
            el.playbackRate = Math.max(0.05, clip.speed * (shuttleRate ? Math.abs(shuttleRate) : 1));
            if (el.paused) void el.play().catch(() => undefined);
          } else if (!el.paused) {
            el.pause();
          }
        }
      }
      // G14: evaluate adjustment keyframes for this frame (preview;
      // the stored keyframes are the same ones ColorPanel writes).
      let frameProject = project;
      const needsKeyframed = project.tracks.some((t) =>
        t.clips.some((c) => c.keyframes.some((k) => k.property !== 'brightness')),
      );
      if (needsKeyframed) {
        frameProject = {
          ...project,
          tracks: project.tracks.map((t) => ({
            ...t,
            clips: t.clips.map((c) => {
              const local = Math.max(0, Math.min(c.duration, playhead - c.start));
              const adj = adjustmentAtKeyframes(c.adjustment, c.keyframes, local);
              return adj === c.adjustment ? c : { ...c, adjustment: adj };
            }),
          })),
        };
      }
      // (2) offscreen buffer, blit when complete.
      if (!offscreenRef.current) offscreenRef.current = document.createElement('canvas');
      const off = offscreenRef.current;
      if (off.width !== canvas.width || off.height !== canvas.height) {
        off.width = canvas.width;
        off.height = canvas.height;
      }
      const offCtx = off.getContext('2d');
      if (!offCtx) {
        drawInFlightRef.current = false;
        return;
      }
      void renderTimelineFrame(offCtx, frameProject, playhead, off.width, off.height, fps, pool, {
        disableGlsl: !hardwareDecoding,
        isCurrent: () => drawSeqRef.current === seq,
        maskEditing,
        showBadges: true,
      }).then(() => {
        drawInFlightRef.current = false;
        if (drawSeqRef.current === seq) {
          const ctx = canvas.getContext('2d');
          if (ctx) ctx.drawImage(off, 0, 0);
          // v1.0.2 (W4, D-b): redraw once a visible sticker SVG that
          // was still loading finishes (once per SVG, never loops).
          for (const track of project.tracks) {
            if (track.hidden || track.kind === 'audio') continue;
            for (const clip of track.clips) {
              if (!clip.sticker || playhead < clip.start || playhead >= clip.start + clip.duration) continue;
              const svg = clip.sticker.svg;
              if (stickerRedrawRef.current.has(svg)) continue;
              const img = pool.stickers.get(svg) ?? stickerElementFor(pool, svg);
              if (!img) continue;
              stickerRedrawRef.current.add(svg);
              if (img.complete && img.naturalWidth > 0) setImgTick((t) => t + 1);
              else img.addEventListener('load', () => setImgTick((t) => t + 1), { once: true });
            }
          }
        }
        // (1) run the coalesced latest request, if any.
        const pending = drawPendingRef.current;
        drawPendingRef.current = null;
        if (pending) pending();
      });
    };
    if (drawInFlightRef.current) {
      drawPendingRef.current = runDraw;
    } else {
      runDraw();
    }
    void videoReady;
  });

  // v1.0.35: Preview options / Ratio / Overlay menus close on Escape
  // and outside click (they used to stay open across rail changes).
  useEffect(() => {
    if (!topMenuOpen && !ratioOpen && !overlayMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setTopMenuOpen(false); setRatioOpen(false); setOverlayMenuOpen(false); }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (topMenuOpen && topMenuRef.current && !topMenuRef.current.contains(t)) setTopMenuOpen(false);
      if (ratioOpen && !t.closest('[data-ratio-menu]') && !t.closest('[data-ratio-button]')) setRatioOpen(false);
      if (overlayMenuOpen && !t.closest('[data-overlay-menu]')) setOverlayMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [topMenuOpen, ratioOpen, overlayMenuOpen]);

  const canvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // CapCut-fix (P4): hand tool (H) drags the preview to pan; move tool
    // (V) is the default. Pan is a view transform only — it never edits.
    if (previewTool === 'hand') {
      (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
      panDragRef.current = { panX: pan.x, panY: pan.y, startX: e.clientX, startY: e.clientY };
      return;
    }
    if (drawMode) {
      (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
      drawingStrokeRef.current = [canvasPoint(e)];
      return;
    }
    if (trackingMode) {
      const clip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
      if (clip?.tracking) {
        const p = canvasPoint(e);
        addTrackPoint(p.x, p.y);
      }
      return;
    }
    if (maskEditing && primaryClip?.mask && primaryClip.mask.shape === 'pen') {
      const p = canvasPoint(e);
      addPenPoint(p.x, p.y);
      return;
    }
    // v1.0.12 (BUG-CF-046/047): default move tool — click selects the
    // element under the cursor (its timeline clip + Details), drag
    // moves it. Empty space deselects. Mirrors the timeline: the clip
    // is selected on pointer-down, the drag snapshots once on its
    // first real move.
    const canvas = canvasRef.current;
    if (!canvas || !project) return;
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
    const p = canvasPoint(e);
    const hit = hitTestPreview(project, playhead, canvas.width, canvas.height, p.x * canvas.width, p.y * canvas.height, sourceSizeFor);
    if (!hit) {
      selectClip(null);
      selectTrack(null);
      return;
    }
    selectClip(hit.clip.id);
    selectTrack(hit.trackId);
    canvasDragRef.current = {
      clipId: hit.clip.id,
      moved: false,
      origX: hit.clip.positionX,
      origY: hit.clip.positionY,
      startNormX: p.x,
      startNormY: p.y,
    };
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panDragRef.current) {
      setPan({
        x: panDragRef.current.panX + (e.clientX - panDragRef.current.startX),
        y: panDragRef.current.panY + (e.clientY - panDragRef.current.startY),
      });
      return;
    }
    // v1.0.12 (BUG-CF-047): drag the selected element on the canvas.
    // positionX/Y are percent-of-frame (centre = 50% + value), so a
    // normalized delta maps 1:1 to a 100x position delta. Clamped so
    // the centre stays near the frame; one snapshot covers the drag.
    const cd = canvasDragRef.current;
    if (cd) {
      const p = canvasPoint(e);
      const dxNorm = p.x - cd.startNormX;
      const dyNorm = p.y - cd.startNormY;
      const canvas = canvasRef.current;
      const rect = canvas?.getBoundingClientRect();
      const movedPx = rect ? Math.hypot(dxNorm * rect.width, dyNorm * rect.height) : 0;
      if (!cd.moved) {
        if (movedPx < 3) return;
        cd.moved = true;
        snapshot();
      }
      const clampPos = (v: number) => Math.round(Math.min(75, Math.max(-75, v)) * 100) / 100;
      moveSelectedClipPosition(clampPos(cd.origX + dxNorm * 100), clampPos(cd.origY + dyNorm * 100));
      return;
    }
    if (!drawMode || !drawingStrokeRef.current) {
      // v1.0.12: hover affordance — the move cursor over an element.
      // Direct style mutation (no re-render per mousemove).
      if (previewTool === 'move' && !maskEditing && !trackingMode) {
        const canvas = canvasRef.current;
        if (canvas && project) {
          const p = canvasPoint(e);
          const hit = hitTestPreview(project, playhead, canvas.width, canvas.height, p.x * canvas.width, p.y * canvas.height, sourceSizeFor);
          canvas.style.cursor = hit ? 'move' : '';
        }
      }
      return;
    }
    drawingStrokeRef.current.push(canvasPoint(e));
  };

  const onCanvasPointerUp = () => {
    if (panDragRef.current) {
      panDragRef.current = null;
      return;
    }
    if (canvasDragRef.current) {
      canvasDragRef.current = null;
      return;
    }
    if (!drawMode || !drawingStrokeRef.current) return;
    const points = drawingStrokeRef.current;
    drawingStrokeRef.current = null;
    if (points.length >= 2) addDrawingStroke(points);
  };

  // CapCut-fix (W1): Ctrl+Shift+F (fullscreen action) toggles the
  // preview fullscreen from anywhere in the editor.
  useEffect(() => {
    const onFullscreenEvent = () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void sectionRef.current?.requestFullscreen().catch(() => undefined);
    };
    window.addEventListener('vidora:preview-fullscreen', onFullscreenEvent);
    return () => window.removeEventListener('vidora:preview-fullscreen', onFullscreenEvent);
  }, []);

  // v1.0.5 (BUG-CF-030, completed): actually compute the fit size.
  // The state + comment landed in v1.0.4 but the observer that sets it
  // never did — so the wrapper fell back to CSS `width: 100%` +
  // `max-height: 100%`, which shrinks the canvas whenever height is
  // the limiting dimension (at 150% zoom with a short window the empty
  // canvas rendered ~206x115 instead of the fitted ~265x149, S2).
  // A ResizeObserver on the container keeps an explicit contain-fit
  // box at all times, for every ratio.
  const ratioNumber = (): number => {
    if (aspectRatio === 'custom') {
      const w = customRatio?.width ?? 1920;
      const h = customRatio?.height ?? 1080;
      return w / h;
    }
    const [a, b] = aspectRatio.split(':').map(Number);
    return a / b;
  };
  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    const compute = () => {
      const availW = Math.max(1, c.clientWidth - 32);
      const availH = Math.max(1, c.clientHeight - 32);
      const r = ratioNumber();
      let w = availW;
      let h = w / r;
      if (h > availH) {
        h = availH;
        w = h * r;
      }
      const nw = Math.max(1, Math.floor(w));
      const nh = Math.max(1, Math.floor(h));
      setFitSize((prev) => (prev && prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }));
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(c);
    return () => ro.disconnect();
  }, [aspectRatio, customRatio]);

  const aspectClass =
    aspectRatio === '9:16'
      ? 'aspect-[9/16]'
      : aspectRatio === '1:1'
        ? 'aspect-square'
        : aspectRatio === '4:5'
          ? 'aspect-[4/5]'
          : aspectRatio === '21:9'
            ? 'aspect-[21/9]'
            : aspectRatio === '4:3'
              ? 'aspect-[4/3]'
              : aspectRatio === '2:1'
                ? 'aspect-[2/1]'
                : aspectRatio === '3:4'
                  ? 'aspect-[3/4]'
                  : 'aspect-video';

  const stepFrame = (dir: 1 | -1) => setPlayhead(Math.max(0, Math.min(duration, playhead + dir / fps)));
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void sectionRef.current?.requestFullscreen().catch(() => undefined);
  };
  void stepFrame;

  /** v1.0.4: "Full" fills the preview area (cover) instead of a fixed
   * 1.5× zoom — the zoom that covers the container is computed from
   * the wrapper's untransformed size (offsetWidth/Height ignore the
   * transform). Clicking again returns to fit (zoom 1). */
  const applyFull = () => {
    if (viewZoom !== 1) {
      setViewZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const c = containerRef.current;
    const w = wrapperRef.current;
    if (!c || !w) {
      setViewZoom(1.5);
      setPan({ x: 0, y: 0 });
      return;
    }
    const availW = Math.max(1, c.clientWidth - 32);
    const availH = Math.max(1, c.clientHeight - 32);
    // v1.0.4 (BUG-CF-032): measure the CANVAS, not the wrapper — the
    // wrapper has a 1px border, so its offset size is 2px larger than
    // the canvas in each dimension and the old zoom left a ~3px gap.
    const cv = canvasRef.current;
    const baseW = Math.max(1, cv ? cv.offsetWidth : w.offsetWidth);
    const baseH = Math.max(1, cv ? cv.offsetHeight : w.offsetHeight);
    const z = Math.max(availW / baseW, availH / baseH);
    setViewZoom(Math.min(Math.max(z, 1), 4));
    setPan({ x: 0, y: 0 });
  };

  /** "Original" ratio = the project's own resolution, snapped to the nearest known ratio. */
  const originalRatio = (): '9:16' | '16:9' | '1:1' | '4:5' | '21:9' | '4:3' | '2:1' | '3:4' | 'custom' => {
    const w = project?.resolution.width ?? 1920;
    const h = project?.resolution.height ?? 1080;
    const r = w / h;
    const candidates: { ratio: number; value: '9:16' | '16:9' | '1:1' | '4:5' | '21:9' | '4:3' | '2:1' | '3:4' }[] = [
      { ratio: 16 / 9, value: '16:9' },
      { ratio: 9 / 16, value: '9:16' },
      { ratio: 1, value: '1:1' },
      { ratio: 4 / 3, value: '4:3' },
      { ratio: 2, value: '2:1' },
      { ratio: 3 / 4, value: '3:4' },
      { ratio: 4 / 5, value: '4:5' },
      { ratio: 21 / 9, value: '21:9' },
    ];
    let best = candidates[0];
    for (const c of candidates) if (Math.abs(c.ratio - r) < Math.abs(best.ratio - r)) best = c;
    return Math.abs(best.ratio - r) < 0.02 ? best.value : 'custom';
  };

  /** Numeric aspect ratio (width / height) for the current setting. */
  const ratioValue = (): number => {
    if (aspectRatio === 'custom') {
      const w = customRatio?.width ?? 1920;
      const h = customRatio?.height ?? 1080;
      return Math.max(0.05, w / Math.max(1, h));
    }
    const [w, h] = aspectRatio.split(':').map(Number);
    return w > 0 && h > 0 ? w / h : 16 / 9;
  };

  // v1.0.4 (BUG-CF-030): keep the fitted box at the true ratio on
  // every container resize / ratio change.
  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    const compute = () => {
      const availW = Math.max(1, c.clientWidth - 32);
      const availH = Math.max(1, c.clientHeight - 32);
      const r = ratioValue();
      const w = Math.min(availW, availH * r);
      setFitSize({ w: Math.floor(w), h: Math.floor(w / r) });
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(c);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aspectRatio, customRatio, project?.resolution]);

  return (
    <section
      ref={sectionRef}
      className="relative flex min-w-0 flex-1 flex-col bg-[#141414]"
      aria-label="Preview"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        // v1.0.2 (W4, D15): panel-tile drops — an effect/filter goes to
        // the selected clip (redirecting to the video under the
        // playhead when the selection can't show it); a transition goes
        // to the topmost video clip under the playhead; a sticker /
        // shape / text tile adds a clip at the playhead.
        const payload = decodePanelDrag(e.dataTransfer);
        if (payload) {
          // v1.0.16 (GAP-02): a dropped effect creates a SEGMENT at the
          // playhead on the track above the clip — never whole-clip.
          if (payload.kind === 'effect') void addEffectSegment(payload.id);
          else if (payload.kind === 'filter') void setBuiltinLut(payload.id);
          else if (payload.kind === 'transition') {
            const top = (() => {
              let found: Clip | null = null;
              for (const track of project?.tracks ?? []) {
                if (track.hidden || track.kind === 'audio') continue;
                for (const clip of track.clips) {
                  if (clip.type !== 'video' && clip.type !== 'image') continue;
                  if (playhead >= clip.start && playhead < clip.start + clip.duration) found = clip;
                }
              }
              return found;
            })();
            if (top) setTransition({ direction: 'right', duration: 0.5, type: payload.id as never }, top.id);
          } else if (payload.kind === 'sticker') addStickerClip(payload.id);
          else if (payload.kind === 'gif') addGifClip(payload.id);
          else if (payload.kind === 'shape') addShapeClip(payload.id, payload.fill ?? '#7C3AED');
          else addTextClip(payload.id);
          return;
        }
        if (e.dataTransfer.files.length > 0) void addMediaFiles(e.dataTransfer.files);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*,audio/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) void addMediaFiles(e.target.files);
          e.target.value = '';
        }}
      />
      {/* CapCut-fix (P1): preview title top-left, ≡ menu top-right. */}
      <div className="flex h-10 shrink-0 items-center justify-between px-3">
        <span className="truncate text-[13px] font-medium text-[#F2F2F2]">{previewingMedia ? `Previewing — ${previewingMedia.kind}` : 'Player-Timeline 01'}</span>
        <div className="relative" ref={topMenuRef}>
          <button
            type="button"
            aria-haspopup="menu"
            onClick={() => setTopMenuOpen((v) => !v)}
            aria-label="Preview options"
            aria-expanded={topMenuOpen}
            className="rounded-md p-1.5 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]"
          >
            <IconMenu size={18} />
          </button>
          {topMenuOpen && (
            <div role="menu" aria-label="Preview options" className="absolute right-0 top-9 z-40 w-48 rounded-lg border border-[#3D3D3D] bg-[#1E1E1E] py-1 text-sm shadow-xl">
              <button type="button" onClick={() => { setLoop(!loop); setTopMenuOpen(false); }} aria-pressed={loop} role="menuitemcheckbox" className="block w-full px-3 py-1.5 text-left hover:bg-[#242424]">
                Loop {loop ? '✓' : ''}
              </button>
              <button type="button" onClick={() => { setShowSafe(!showSafe); setTopMenuOpen(false); }} aria-pressed={showSafe} role="menuitemcheckbox" className="block w-full px-3 py-1.5 text-left hover:bg-[#242424]">
                Safe zones {showSafe ? '✓' : ''}
              </button>
              <button type="button" onClick={() => { setShowGrid(!showGrid); setTopMenuOpen(false); }} aria-pressed={showGrid} aria-label="Thirds grid" role="menuitemcheckbox" className="block w-full px-3 py-1.5 text-left hover:bg-[#242424]">
                Thirds grid {showGrid ? '✓' : ''}
              </button>
              <button type="button" onClick={() => { setTopMenuOpen(false); toggleFullscreen(); }} role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#242424]">
                Fullscreen
              </button>
            </div>
          )}
        </div>
      </div>

      <div ref={containerRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4">
        <div
          ref={wrapperRef}
          className={`${aspectClass} relative max-h-full max-w-full overflow-hidden rounded-lg border border-[#2E2E2E] bg-black shadow-2xl`}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${viewZoom})`,
            width: fitSize ? fitSize.w : aspectRatio === '9:16' || aspectRatio === '4:5' || aspectRatio === '3:4' ? 'auto' : '100%',
            height: fitSize ? fitSize.h : aspectRatio === '9:16' || aspectRatio === '4:5' || aspectRatio === '3:4' ? '100%' : 'auto',
          }}
        >
          <canvas
            id="vidora-export-canvas"
            ref={canvasRef}
            width={previewBacking.width}
            height={previewBacking.height}
            className={`h-full w-full ${maskEditing || drawMode || trackingMode ? 'cursor-crosshair' : previewTool === 'hand' ? 'cursor-grab' : ''}`}
            aria-label="Preview canvas"
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove}
            onPointerUp={onCanvasPointerUp}
          />
          {/* v1.0.37 (v20 frame 013): previewing a Media item shows the
              item itself in the preview (video plays muted-looped,
              image fills, audio shows its name) until it is added. */}
          {previewingMedia && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-black" aria-label={`Previewing ${previewingMedia.name}`}>
              {previewingMedia.kind === 'video' && previewingMedia.src ? (
                <video src={previewingMedia.src} className="h-full w-full object-contain" autoPlay muted loop playsInline />
              ) : previewingMedia.kind === 'image' && (previewingMedia.src || previewingMedia.thumbnail) ? (
                <img src={previewingMedia.src || previewingMedia.thumbnail} alt={previewingMedia.name} className="h-full w-full object-contain" />
              ) : (
                <span className="px-4 text-center text-sm text-[#A8A8A8]">{previewingMedia.name}</span>
              )}
            </div>
          )}
          {/* v1.0.12 (BUG-CF-046): CapCut-style selection box around the
              selected canvas element (teal border + corner handles).
              Positioned in % so it tracks pan/zoom with the wrapper;
              pointer-events-none so canvas dragging still works. */}
          {selectedRect && project && (
            <div
              aria-label="Selected element bounds"
              className="pointer-events-none absolute z-10 border-[1.5px] border-[#00D9D9]"
              style={{
                height: `${(selectedRect.h / project.resolution.height) * 100}%`,
                left: `${((selectedRect.cx - selectedRect.w / 2) / project.resolution.width) * 100}%`,
                top: `${((selectedRect.cy - selectedRect.h / 2) / project.resolution.height) * 100}%`,
                transform: `rotate(${selectedRect.rotation}deg)`,
                width: `${(selectedRect.w / project.resolution.width) * 100}%`,
              }}
            >
              {(['-top-1 -left-1', '-top-1 -right-1', '-bottom-1 -left-1', '-bottom-1 -right-1'] as const).map((pos) => (
                <span key={pos} className={`absolute ${pos} h-2 w-2 rounded-[2px] border border-[#00D9D9] bg-white`} />
              ))}
            </div>
          )}
          {showSafe && (
            <div className="pointer-events-none absolute inset-0" aria-label="Safe zones overlay">
              <div className="absolute border border-yellow-400/70" style={{ inset: '5%' }} />
              <div className="absolute border border-cyan-400/70" style={{ inset: '10%' }} />
            </div>
          )}
          {showGrid && (
            <div className="pointer-events-none absolute inset-0" aria-label="Thirds grid overlay">
              <div className="absolute top-0 bottom-0 border-l border-white/40" style={{ left: '33.33%' }} />
              <div className="absolute top-0 bottom-0 border-l border-white/40" style={{ left: '66.66%' }} />
              <div className="absolute right-0 left-0 border-t border-white/40" style={{ top: '33.33%' }} />
              <div className="absolute right-0 left-0 border-t border-white/40" style={{ top: '66.66%' }} />
            </div>
          )}
          {previewAxis && (
            <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-px bg-[#00D9D9]" aria-label="Preview axis" />
          )}
          {/* v1.0.2 D2: no upload overlay — CapCut shows an empty
              canvas here; files arrive via drag-drop or Media → Import.
              The hidden file input above stays for drag-drop. */}
        </div>
      </div>

      {/* v1.0.35 (G12): CapCut Web floating pill when a clip is
          selected — Edit with AI / Add overlay / Fill / Crop /
          Overlay menu, wired to the existing AI-tools overlay, media
          import, fit toggle, inspector Basic (crop) and layout modes. */}
      {selectedClip && (
        <div
          data-overlay-menu
          className="absolute bottom-16 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[#3D3D3D] bg-[#1E1E1E]/95 px-2 py-1 text-[11px] shadow-xl"
          role="toolbar"
          aria-label="Clip quick actions"
        >
          <button type="button" onClick={() => setAiToolsOverlay('auto-reframe')} className="rounded-full px-2 py-1 text-[#F2F2F2] hover:bg-[#242424]">✦ Edit with AI</button>
          <button type="button" onClick={() => overlayInputRef.current?.click()} className="rounded-full px-2 py-1 text-[#F2F2F2] hover:bg-[#242424]">Add overlay</button>
          <button
            type="button"
            aria-pressed={selectedClip.fit === 'fill'}
            onClick={() => updateSelectedClip({ fit: selectedClip.fit === 'fill' ? 'fit' : 'fill' })}
            className={`rounded-full px-2 py-1 hover:bg-[#242424] ${selectedClip.fit === 'fill' ? 'text-[#00D9D9]' : 'text-[#F2F2F2]'}`}
          >
            Fill
          </button>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('vidora:open-inspector-basic'))} className="rounded-full px-2 py-1 text-[#F2F2F2] hover:bg-[#242424]">Crop</button>
          <span className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={overlayMenuOpen}
              onClick={() => setOverlayMenuOpen((v) => !v)}
              className="rounded-full px-2 py-1 text-[#F2F2F2] hover:bg-[#242424]"
            >
              Overlay ▾
            </button>
            {overlayMenuOpen && (
              <span role="menu" aria-label="Overlay layout" className="absolute bottom-full right-0 z-40 mb-1 block w-40 rounded-lg border border-[#3D3D3D] bg-[#1E1E1E] py-1 text-xs shadow-xl">
                {([
                  ['full', 'Full frame'],
                  ['pip', 'Picture in picture'],
                  ['split2', 'Split · 2'],
                  ['split3', 'Split · 3'],
                  ['split4', 'Split · 4'],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selectedClip.layoutMode === mode}
                    onClick={() => { setLayout(mode); setOverlayMenuOpen(false); }}
                    className={`block w-full px-3 py-1.5 text-left hover:bg-[#242424] ${selectedClip.layoutMode === mode ? 'text-[#00D9D9]' : 'text-[#F2F2F2]'}`}
                  >
                    {label}{selectedClip.layoutMode === mode ? ' ✓' : ''}
                  </button>
                ))}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { duplicateSelected(); setOverlayMenuOpen(false); }}
                  className="block w-full border-t border-[#2E2E2E] px-3 py-1.5 text-left text-[#F2F2F2] hover:bg-[#242424]"
                >
                  Duplicate as overlay
                </button>
              </span>
            )}
          </span>
          <input
            ref={overlayInputRef}
            type="file"
            accept="video/*,image/*"
            className="hidden"
            aria-label="Add overlay media"
            onChange={(e) => {
              const files = e.target.files;
              e.target.value = '';
              if (!files || files.length === 0) return;
              const before = new Set((useProjectStore.getState().project?.media ?? []).map((m) => m.id));
              void addMediaFiles(files).then(() => {
                const added = (useProjectStore.getState().project?.media ?? []).filter((m) => !before.has(m.id));
                for (const m of added) addMediaToTimeline(m.id);
              });
            }}
          />
        </div>
      )}

      {/* CapCut-fix (P2): bottom bar — timecode left, play center, Full / fit / Ratio / fullscreen right. Seek stays on the timeline ruler.
          v1.0.2 D2: min-w-0 + overflow-hidden + whitespace-nowrap guards
          so the bar can NEVER overflow into the Details panel (D6 root
          cause); play is a PLAIN gray triangle icon button — CapCut #19
          has no teal circle. Order verified vs #19. */}
      <div className="flex h-12 min-w-0 shrink-0 items-center justify-between gap-2 overflow-hidden border-t border-[#2E2E2E] bg-[#141414] px-3">
        <span className="min-w-0 shrink-0 truncate font-mono text-xs whitespace-nowrap text-[#00D9D9]" aria-label="Timecode">
          {formatTimecode(playhead, fps)}  {formatTimecode(duration, fps)}
        </span>
        <button type="button" onClick={() => setPlaying(!playing)} className="shrink-0 rounded-md p-2 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]" aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause (Space)' : 'Play (Space)'}>
          {playing ? <IconPause size={18} /> : <IconPlay size={18} />}
        </button>
        {shuttleRate !== 0 && (
          <span className="shrink-0 rounded bg-[#00D9D9]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#00D9D9]" title="Shuttle (J/K/L)">
            {shuttleRate > 0 ? `▶▶ ${shuttleRate}×` : `◀◀ ${Math.abs(shuttleRate)}×`}
          </span>
        )}
        <div className="flex min-w-0 shrink-0 items-center gap-1 overflow-hidden whitespace-nowrap">
          <button
            type="button"
            onClick={applyFull}
            aria-pressed={viewZoom !== 1}
            className="rounded-md px-2 py-1 text-[11px] text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]"
            title="Fill the preview area"
          >
            Full
          </button>
          <button
            type="button"
            onClick={() => { setViewZoom(1); setPan({ x: 0, y: 0 }); }}
            aria-label="Fit preview"
            title="Fit preview"
            className="rounded-md p-1.5 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]"
          >
            <IconFit size={16} />
          </button>
          <button
            type="button"
            onClick={() => setRatioOpen((v) => !v)}
            data-ratio-button
            aria-haspopup="menu"
            aria-expanded={ratioOpen}
            className="rounded-md px-2 py-1 text-[11px] text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]"
            title="Aspect ratio"
          >
            Ratio
          </button>
          <button type="button" onClick={toggleFullscreen} aria-label="Fullscreen preview" title="Fullscreen preview" className="rounded-md p-1.5 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]">
            <IconFullscreen size={16} />
          </button>
        </div>
      </div>
      {/* v1.0.4 (BUG-CF-029): the Ratio menu MUST live here, as a direct
          child of the section — it used to sit inside the bottom bar's
          `overflow-hidden` button group, which clipped it entirely, so
          no ratio option could ever be clicked. Anchored above the
          bottom bar (bottom-14), right-aligned with the bar's padding. */}
      {ratioOpen && (
        <div data-ratio-menu role="menu" aria-label="Aspect ratio" className="absolute right-3 bottom-14 z-40 w-36 rounded-lg border border-[#3D3D3D] bg-[#1E1E1E] py-1 text-sm shadow-xl">
          {(['Original', '16:9', '4:3', '2:1', '9:16', '1:1', '3:4', '4:5', '21:9'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => { setAspectRatio(r === 'Original' ? originalRatio() : r); setRatioOpen(false); }}
              className="block w-full px-3 py-1.5 text-left hover:bg-[#242424]"
            >
              {r}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
