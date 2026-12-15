import { loadAdjustmentPresets } from '../lib/adjustmentPresets';
import { BUILTIN_LUTS } from '../lib/lut';
import { useEffect, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { findClip, findSegment, findSyncSlips, projectDuration, snapTarget, snapTime, snapToFrame, snapTrimDelta } from '../lib/timeline';
import type { Track } from '../schema/project';
import { anyEffectDef } from '../lib/effects';
import { formatTimecode } from '../lib/renderFrame';
import { canShowEffects, decodePanelDrag, PANEL_DRAG_MIME } from '../lib/panelDrag';
import { formatCommentTime } from '../lib/collab';
import { importFile } from '../lib/media';
import { TEMPLATE_CATALOG } from '../lib/templates';
import {
  IconAxis,
  IconChevronDown,
  IconCrop,
  IconDownload,
  IconFlip,
  IconFreeze,
  IconFullscreen,
  IconLayout,
  IconLink,
  IconMagnet,
  IconMenu,
  IconMic,
  IconRedo,
  IconReference,
  IconReverse,
  IconScissors,
  IconSplitScene,
  IconTranscript,
  IconTrash,
  IconUndo,
  IconVolume,
  IconVolumeOff,
  IconDots,
  IconEffects,
  IconAdjustment,
  IconAudio,
  IconMedia,
  IconStickers,
  IconText,
  IconPlus,
} from './icons';

/** Small lock / eye / cover glyphs (icons.tsx has none) — inline SVGs,
 * same precedent as the filmstrip icon in the empty state below. */
function LockIcon({ locked, size = 14 }: { locked: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d={locked ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.5-2'} />
    </svg>
  );
}

function EyeIcon({ off, size = 14 }: { off: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
      {off && <line x1="3" y1="3" x2="21" y2="21" />}
    </svg>
  );
}

function CoverIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="M21 15l-5-5-9 9" />
    </svg>
  );
}

/** v1.0.17 (B-MAGNET/B-RIPPLE/B-MARKER): glyphs icons.tsx has none —
 * inline SVGs, same precedent as LockIcon/EyeIcon above. */
function IconMainMagnet({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3v7a6 6 0 0012 0V3M6 3h4v5H6zM14 3h4v5h-4z" />
      <path d="M3 20h18" />
    </svg>
  );
}

function IconRipple({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="7" width="7" height="10" rx="1" />
      <rect x="14" y="7" width="7" height="10" rx="1" />
      <path d="M13 12H11M11 12l2-2M11 12l2 2" />
    </svg>
  );
}

function IconRippleDelete({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="6" cy="5.5" r="2.2" />
      <circle cx="6" cy="14.5" r="2.2" />
      <path d="M8 7L17 13.5M8 13L17 6.5" />
      <path d="M4 20.5h11M12 18l3 2.5-3 2.5" />
    </svg>
  );
}

function IconFlag({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 21V4" />
      <path d="M5 4h13l-2.5 4L18 12H5" />
    </svg>
  );
}

type Drag = {
  clipId: string;
  /** v1.0.16: segments drag with the same modes as clips (generic —
   * the drag only moves start/duration, never effect data). */
  kind: 'clip' | 'segment';
  mode: 'move' | 'trim-start' | 'trim-end';
  origDuration: number;
  origStart: number;
  /** v1.0.17 (B-TRIM): the duration when the drag STARTED — the trim
   * readout shows the TOTAL delta from here, not the per-move step. */
  startDuration: number;
  startX: number;
};

/**
 * Bottom multi-track timeline, rebuilt to CapCut's shape (CAPCUT-FIX R1–R7,
 * F2, W1, Y6/Y7/Y13/Y14). Icon-only ~50px toolbar in CapCut's order, dashed
 * empty state, name + speaker + link track headers, neutral clip bodies with
 * filmstrip/waveform look, teal selection ring, CapCut-order context menu.
 * Drag/trim/snap/seek logic is unchanged from the previous version.
 */
export default function TimelineShell() {
  const project = useProjectStore((s) => s.project);
  const tracks = project?.tracks ?? [];
  const playhead = useProjectStore((s) => s.playhead);
  const zoom = useProjectStore((s) => s.zoom);
  const setZoom = useProjectStore((s) => s.setZoom);
  const magnetic = useProjectStore((s) => s.magnetic);
  const setMagnetic = useProjectStore((s) => s.setMagnetic);
  const previewAxis = useProjectStore((s) => s.previewAxis);
  const setPreviewAxis = useProjectStore((s) => s.setPreviewAxis);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const selectClip = useProjectStore((s) => s.selectClip);
  const selectedSegmentId = useProjectStore((s) => s.selectedSegmentId);
  const selectSegment = useProjectStore((s) => s.selectSegment);
  const selectAllClips = useProjectStore((s) => s.selectAllClips);
  const selectTrack = useProjectStore((s) => s.selectTrack);
  const setPlayhead = useProjectStore((s) => s.setPlayhead);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);
  const undoCount = useProjectStore((s) => s.undoStack.length);
  const redoCount = useProjectStore((s) => s.redoStack.length);
  const clipboard = useProjectStore((s) => s.clipboard);
  const splitAtPlayhead = useProjectStore((s) => s.splitAtPlayhead);
  const deleteSelected = useProjectStore((s) => s.deleteSelected);
  const duplicateSelected = useProjectStore((s) => s.duplicateSelected);
  const freezeSelected = useProjectStore((s) => s.freezeSelected);
  const reverseSelected = useProjectStore((s) => s.reverseSelected);
  const copySelected = useProjectStore((s) => s.copySelected);
  const pasteClipboard = useProjectStore((s) => s.pasteClipboard);
  const pasteClipboardAt = useProjectStore((s) => s.pasteClipboardAt);
  const addTrack = useProjectStore((s) => s.addTrack);
  const setTrackProp = useProjectStore((s) => s.setTrackProp);
  const deleteTrack = useProjectStore((s) => s.deleteTrack);
  const detachAudio = useProjectStore((s) => s.detachAudio);
  const moveSelected = useProjectStore((s) => s.moveSelected);
  const trimSelected = useProjectStore((s) => s.trimSelected);
  const snapshot = useProjectStore((s) => s.snapshot);
  const updateSelectedClip = useProjectStore((s) => s.updateSelectedClip);
  const setActiveTab = useProjectStore((s) => s.setActiveTab);
  const setAiToolsOverlay = useProjectStore((s) => s.setAiToolsOverlay);
  const setExportOpen = useProjectStore((s) => s.setExportOpen);
  const setExportTab = useProjectStore((s) => s.setExportTab);
  const setExportRange = useProjectStore((s) => s.setExportRange);
  const useTemplate = useProjectStore((s) => s.useTemplate);
  const selectedTrackId = useProjectStore((s) => s.selectedTrackId);
  const addMediaItem = useProjectStore((s) => s.addMediaItem);
  const addMediaToTimeline = useProjectStore((s) => s.addMediaToTimeline);
  const addEffectSegment = useProjectStore((s) => s.addEffectSegment);
  const moveEffectSegment = useProjectStore((s) => s.moveEffectSegment);
  const trimEffectSegment = useProjectStore((s) => s.trimEffectSegment);
  // v1.0.17 (Phase 2): magnet / linkage / ripple / selection /
  // markers / groups / track order.
  const mainTrackMagnet = useProjectStore((s) => s.mainTrackMagnet);
  const setMainTrackMagnet = useProjectStore((s) => s.setMainTrackMagnet);
  const linkage = useProjectStore((s) => s.linkage);
  const setLinkage = useProjectStore((s) => s.setLinkage);
  const ripple = useProjectStore((s) => s.ripple);
  const setRipple = useProjectStore((s) => s.setRipple);
  const rippleDeleteSelected = useProjectStore((s) => s.rippleDeleteSelected);
  const selectionAnchorId = useProjectStore((s) => s.selectionAnchorId);
  const selectRange = useProjectStore((s) => s.selectRange);
  const selectBox = useProjectStore((s) => s.selectBox);
  const selectGap = useProjectStore((s) => s.selectGap);
  const selectedGap = useProjectStore((s) => s.selectedGap);
  const clearSelection = useProjectStore((s) => s.clearSelection);
  const closeGapAt = useProjectStore((s) => s.closeGapAt);
  const groupSelected = useProjectStore((s) => s.groupSelected);
  const ungroupSelected = useProjectStore((s) => s.ungroupSelected);
  const makeCompoundSelected = useProjectStore((s) => s.makeCompoundSelected);
  const openCompound = useProjectStore((s) => s.openCompound);
  const closeCompound = useProjectStore((s) => s.closeCompound);
  const breakApartSelected = useProjectStore((s) => s.breakApartSelected);
  const compoundStack = useProjectStore((s) => s.compoundStack);
  const timelineTool = useProjectStore((s) => s.timelineTool);
  const setTimelineTool = useProjectStore((s) => s.setTimelineTool);
  const setMixer = useProjectStore((s) => s.setMixer);
  const linkClipToBelow = useProjectStore((s) => s.linkClipToBelow);
  const unlinkClip = useProjectStore((s) => s.unlinkClip);
  const toggleTrackLink = useProjectStore((s) => s.toggleTrackLink);
  const setSegmentLinked = useProjectStore((s) => s.setSegmentLinked);
  const toggleMarkerAtPlayhead = useProjectStore((s) => s.toggleMarkerAtPlayhead);
  const addMarkerAt = useProjectStore((s) => s.addMarkerAt);
  const deleteMarker = useProjectStore((s) => s.deleteMarker);
  const renameMarker = useProjectStore((s) => s.renameMarker);
  const cycleMarkerColor = useProjectStore((s) => s.cycleMarkerColor);
  // v1.0.33 (Markers window, range, sync-slip): in/out range, clip
  // markers, and the slip fix live on the timeline toolbar/status.
  const inPoint = useProjectStore((s) => s.inPoint);
  const outPoint = useProjectStore((s) => s.outPoint);
  const addClipMarker = useProjectStore((s) => s.addClipMarker);
  const fixSyncSlip = useProjectStore((s) => s.fixSyncSlip);
  const moveTrack = useProjectStore((s) => s.moveTrack);
  const addTrackAt = useProjectStore((s) => s.addTrackAt);
  const packMainTrack = useProjectStore((s) => s.packMainTrack);
  const setBuiltinLut = useProjectStore((s) => s.setBuiltinLut);
  const setTransition = useProjectStore((s) => s.setTransition);
  const addStickerClip = useProjectStore((s) => s.addStickerClip);
  const addGifClip = useProjectStore((s) => s.addGifClip);
  const addShapeClip = useProjectStore((s) => s.addShapeClip);
  const addTextClip = useProjectStore((s) => s.addTextClip);
  const addAudioClip = useProjectStore((s) => s.addAudioClip);
  const addBackgroundClip = useProjectStore((s) => s.addBackgroundClip);
  const addAdjustmentClip = useProjectStore((s) => s.addAdjustmentClip);
  const addFilterLayer = useProjectStore((s) => s.addFilterLayer);
  const updateAdjustment = useProjectStore((s) => s.updateAdjustment);
  // v1.0.2 (W4, D15): HTML5 drop targets on clips + a transient hint
  // line (e.g. "can't apply here" when an effect is dropped on a
  // sticker/text clip — never a silent stack).
  const [dropHint, setDropHint] = useState<string | null>(null);
  const [dragOverClipId, setDragOverClipId] = useState<string | null>(null);
  useEffect(() => {
    if (!dropHint) return;
    const t = window.setTimeout(() => setDropHint(null), 4000);
    return () => window.clearTimeout(t);
  }, [dropHint]);

  /** v1.0.17 (B-SHORTCUTS / CF-202): Shift+Z zoom-to-fit. App.tsx
   * dispatches `vidora:zoom-to-fit` for the `zoomToFit` shortcut, but
   * nothing listened for it — the shortcut was a dead end (the zoom
   * never changed). The fit makes the whole timeline (duration + the
   * 10 s of padding the lanes reserve, at least 30 s) fill the lanes'
   * visible width; `setZoom` clamps to 8–120 px/s. */
  useEffect(() => {
    const onZoomToFit = () => {
      const inner = lanesInnerRef.current;
      if (!inner || !project) return;
      const visible = inner.parentElement?.clientWidth ?? 0;
      const span = Math.max(projectDuration(project) + 10, 30);
      if (visible <= 0 || span <= 0) return;
      setZoom(visible / span);
    };
    window.addEventListener('vidora:zoom-to-fit', onZoomToFit);
    return () => window.removeEventListener('vidora:zoom-to-fit', onZoomToFit);
  }, [project, setZoom]);

  /** v1.0.45 (tiles round): drop targeting per
   * tiles-behavior-research-2026-12-14.md — drop position is where
   * it lands. Effect/filter dropped on a clip applies to that clip
   * (effect = segment starting at the drop point); dropped on empty
   * track area it lands at the drop time on the clip below that
   * point (effect segment above it; filter on that clip — the store
   * has no filter-layer segment model yet). A transition drop snaps
   * to the nearest cut point between two touching clips, never to
   * the dropped clip's start. */
  const dropTimeFromEvent = (e: React.DragEvent): number | null => {
    const inner = lanesInnerRef.current;
    if (!inner) return null;
    const rect = inner.getBoundingClientRect();
    return Math.max(0, (e.clientX - rect.left) / zoom);
  };

  /** Topmost video/image clip covering `time`. */
  const videoClipAtTime = (time: number) => {
    if (!project) return null;
    for (const track of project.tracks) {
      const hit = track.clips.find(
        (c) => canShowEffects(c.type) && time >= c.start && time < c.start + c.duration,
      );
      if (hit) return hit;
    }
    return null;
  };

  /** Second clip of the touching pair whose cut is nearest `time`. */
  const nearestCutClipAt = (time: number) => {
    if (!project) return null;
    let best: (typeof project.tracks)[number]['clips'][number] | null = null;
    let bestDist = Infinity;
    for (const track of project.tracks) {
      const sorted = [...track.clips].sort((a, b) => a.start - b.start);
      for (let i = 1; i < sorted.length; i += 1) {
        const prev = sorted[i - 1];
        const cur = sorted[i];
        if (Math.abs(prev.start + prev.duration - cur.start) >= 1e-6) continue;
        const dist = Math.abs(cur.start - time);
        if (dist < bestDist) {
          bestDist = dist;
          best = cur;
        }
      }
    }
    return best;
  };

  const applyTransitionAtCut = (transitionId: string, time: number) => {
    const cut = nearestCutClipAt(time);
    if (!cut) {
      setDropHint('A transition goes between two clips side by side — drop it near a cut between two touching clips.');
      return;
    }
    const existing = cut.transitionIn;
    setTransition(
      { direction: existing?.direction ?? 'right', duration: existing?.duration ?? 0.5, type: transitionId as never },
      cut.id,
    );
    selectClip(cut.id);
    setDropHint(`Transition applied at the cut before “${cut.name}” (${cut.start.toFixed(2)}s).`);
  };

  const applyEffectAtTime = (effectId: string, time: number) => {
    const target = videoClipAtTime(time);
    if (!target) {
      setDropHint('Drop the effect over a video or image clip — there is no clip under that point to put the segment above.');
      return;
    }
    setPlayhead(Math.min(time, target.start + target.duration - 0.05));
    const res = addEffectSegment(effectId, target.id);
    setDropHint(
      res.status === 'applied'
        ? `Effect segment added above “${target.name}” at ${time.toFixed(2)}s.`
        : res.status === 'already'
          ? 'That effect already covers this time on this clip.'
          : 'That effect could not be applied there.',
    );
  };

  const applyFilterAtTime = (lutName: string, time: number) => {
    // Placement §9: drop on empty track above = filter LAYER over
    // everything below from the drop point; drop ON a clip (onClipDrop)
    // applies to that clip only.
    const id = addFilterLayer(lutName, time);
    setDropHint(id ? `Filter layer added above the clips at ${time.toFixed(2)}s — drag its edges to change its span.` : 'That filter could not be applied there.');
  };

  /** Shared tail for kinds that simply land at a time. */
  const addKindAtTime = (payload: { fill?: string; id: string; kind: string }, at: number): boolean => {
    if (payload.kind === 'sticker') addStickerClip(payload.id, at);
    else if (payload.kind === 'gif') addGifClip(payload.id, at);
    else if (payload.kind === 'shape') addShapeClip(payload.id, payload.fill ?? '#7C3AED', at);
    else if (payload.kind === 'text') addTextClip(payload.id, at);
    else if (payload.kind === 'audio') addAudioClip(payload.id, at);
    else if (payload.kind === 'background') addBackgroundClip(payload.id, at);
    else if (payload.kind === 'adjustment') {
      // Placement §11: preset/LUT drags carry their look onto the layer.
      if (payload.id.startsWith('preset:')) {
        const preset = loadAdjustmentPresets().find((x) => x.id === payload.id.slice(7));
        if (addAdjustmentClip(at) && preset) updateAdjustment(preset.adjustment);
      } else if (payload.id.startsWith('lut:')) {
        const lut = BUILTIN_LUTS.find((x) => x.id === payload.id.slice(4));
        if (lut) addFilterLayer(lut.name, at);
        else addAdjustmentClip(at);
      } else addAdjustmentClip(at);
    }
    else if (payload.kind === 'media') addMediaToTimeline(payload.id, at);
    else return false;
    setDropHint(
      payload.kind === 'media'
        ? 'Added to the timeline.'
        : payload.kind === 'adjustment'
          ? 'Adjustment layer added above the clips.'
          : `Added at ${at.toFixed(2)}s.`,
    );
    return true;
  };

  /** Handle a panel-tile drop on one timeline clip. */
  const onClipDrop = (e: React.DragEvent, clipId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverClipId(null);
    const payload = decodePanelDrag(e.dataTransfer);
    if (!payload || !project) return;
    const target = findClip(project, clipId)?.clip;
    if (!target) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const dropTime = Math.max(
      target.start,
      Math.min(target.start + target.duration, target.start + (e.clientX - rect.left) / zoom),
    );
    if (payload.kind === 'effect') {
      if (!canShowEffects(target.type)) {
        setDropHint(`Effects can't apply to “${target.name}” (${target.type} clips don't show effects) — drop it on a video clip instead.`);
        return;
      }
      // Segment starts at the drop point, not the old playhead.
      setPlayhead(Math.min(dropTime, target.start + target.duration - 0.05));
      const res = addEffectSegment(payload.id, clipId);
      setDropHint(res.status === 'applied' ? `Effect segment added above “${target.name}” at ${dropTime.toFixed(2)}s.` : res.status === 'already' ? 'That effect already covers this time on this clip.' : 'That effect could not be applied there.');
    } else if (payload.kind === 'filter') {
      if (!canShowEffects(target.type)) {
        setDropHint(`Filters can't apply to “${target.name}” (${target.type} clips don't show filters) — drop it on a video clip instead.`);
        return;
      }
      setBuiltinLut(payload.id, clipId);
      setDropHint(`Filter applied to “${target.name}”.`);
    } else if (payload.kind === 'transition') {
      applyTransitionAtCut(payload.id, dropTime);
    } else {
      addKindAtTime(payload, dropTime);
    }
  };

  /** v1.0.45: drop on empty track area (lane background) — the tile
   * lands at the drop time instead of being ignored. */
  const onLaneDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes(PANEL_DRAG_MIME)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const onLaneDrop = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes(PANEL_DRAG_MIME)) return;
    e.preventDefault();
    e.stopPropagation();
    setDragOverClipId(null);
    const payload = decodePanelDrag(e.dataTransfer);
    if (!payload || !project) return;
    const time = dropTimeFromEvent(e);
    if (time === null) return;
    if (payload.kind === 'effect') applyEffectAtTime(payload.id, time);
    else if (payload.kind === 'filter') applyFilterAtTime(payload.id, time);
    else if (payload.kind === 'transition') applyTransitionAtCut(payload.id, time);
    else addKindAtTime(payload, time);
  };

  const [, setDrag] = useState<Drag | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; clipId: string } | null>(null);
  const [subMenu, setSubMenu] = useState<string | null>(null);
  const [toolMenu, setToolMenu] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  // Track header "…" menu (BUG-CF-140): hide / lock / mute / solo /
  // rename / clear cover / delete, all wired to setTrackProp.
  const [trackMenu, setTrackMenu] = useState<{ x: number; y: number; trackId: string } | null>(null);
  const [fileTarget, setFileTarget] = useState<{ kind: 'replace' | 'overlay'; clipId: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<Drag | null>(null);
  // v1.0.17 (Phase 2): snap line, trim readout, marquee, lane/marker/
  // segment menus, inline track rename, track-height drag.
  const [snapLine, setSnapLine] = useState<number | null>(null);
  const [trimReadout, setTrimReadout] = useState<{ text: string; x: number; y: number } | null>(null);
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const marqueeRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const marqueeStartRef = useRef<{ shift: boolean; x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const lanesInnerRef = useRef<HTMLDivElement>(null);
  const [laneMenu, setLaneMenu] = useState<{ time: number; trackId: string; x: number; y: number } | null>(null);
  const [markerMenu, setMarkerMenu] = useState<{ key: string; x: number; y: number } | null>(null);
  // v1.0.33 (Markers window): the list dialog — project markers and
  // clip markers, with seek / rename / delete / add-clip-marker.
  const [markersOpen, setMarkersOpen] = useState(false);
  const [referenceOpen, setReferenceOpen] = useState(false);
  const [referenceQuery, setReferenceQuery] = useState('');
  const referenceInputRef = useRef<HTMLInputElement>(null);
  const clipMenuRef = useRef<HTMLDivElement>(null);
  const [clipMenuHeight, setClipMenuHeight] = useState(0);
  const [segmentMenu, setSegmentMenu] = useState<{ segmentId: string; x: number; y: number } | null>(null);
  const [renamingTrackId, setRenamingTrackId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const heightDragRef = useRef<{ startHeight: number; startY: number; trackId: string } | null>(null);
  useEffect(() => {
    if (!menu && !trackMenu && !laneMenu && !markerMenu && !segmentMenu && !toolMenu && !markersOpen && !referenceOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setMenu(null); setSubMenu(null); setToolMenu(null); setTrackMenu(null); setLaneMenu(null); setMarkerMenu(null); setSegmentMenu(null);
      setMarkersOpen(false);
      setReferenceOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu, trackMenu, laneMenu, markerMenu, segmentMenu, toolMenu, markersOpen, referenceOpen]);

  // v1.0.35: a newly added track lands at the bottom — scroll headers
  // and lanes to it so "Add track" is visibly seen to work.
  const prevTrackCount = useRef(tracks.length);
  useEffect(() => {
    if (tracks.length > prevTrackCount.current) {
      const headers = document.querySelector('[data-track-headers]');
      if (headers) headers.scrollTop = headers.scrollHeight;
      const lanes = lanesInnerRef.current?.parentElement;
      if (lanes) lanes.scrollTop = lanes.scrollHeight;
    }
    prevTrackCount.current = tracks.length;
  }, [tracks.length]);

  // v1.0.35: measure the clip context menu's real height so it can be
  // clamped fully on-screen (it used to clip 34px off the bottom).
  useEffect(() => {
    if (!menu) { setClipMenuHeight(0); return; }
    const el = clipMenuRef.current;
    if (el) setClipMenuHeight(el.scrollHeight);
  }, [menu]);

  const duration = project ? projectDuration(project) : 0;
  const totalWidth = Math.max(duration + 10, 30) * zoom;
  // v1.0.33 (sync-slip warning): linked audio/video pairs whose spans
  // drifted apart by more than a frame — shown in the status strip.
  const syncSlips = project ? findSyncSlips(project, project.fps ?? 30) : [];
  const markers = project?.markers ?? [];
  const menuClip = menu && project ? findClip(project, menu.clipId)?.clip ?? null : null;
  const menuTrack = trackMenu ? tracks.find((t) => t.id === trackMenu.trackId) ?? null : null;
  const selectedClip = project && selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0])?.clip ?? null : null;
  // v1.0.16: an 'effect' track with segments counts as content too.
  const hasClips = tracks.some((t) => t.clips.length > 0 || (t.segments?.length ?? 0) > 0);
  const hasClipSelection = selectedClipIds.length > 0;
  const hasSelection = hasClipSelection || selectedSegmentId !== null;
  /** v1.0.35: every track shows, empty or not — hiding empty tracks
   * made "Add track" look dead (the new header/lane never appeared). */
  const visibleTracks = tracks;
  const fps = project?.fps ?? 30;
  // v1.0.17 (B-TRACKS): row tops in the lanes container's coordinates
  // (ruler 24 px, then one row per visible track at its own height).
  const rowTops: { height: number; top: number; track: Track }[] = [];
  {
    let y = 24;
    for (const t of visibleTracks) {
      const h = t.height ?? 56;
      rowTops.push({ height: h, top: y, track: t });
      y += h;
    }
  }
  const rowAtY = (y: number): { height: number; top: number; track: Track } | null => {
    for (const row of rowTops) if (y >= row.top && y < row.top + row.height) return row;
    return null;
  };
  /** The empty gap containing `time` on a track, if any (null inside a
   * clip or in the trailing space after the last clip). */
  const gapAt = (track: Track, time: number): { end: number; start: number } | null => {
    const sorted = [...track.clips].sort((a, b) => a.start - b.start);
    let prevEnd = 0;
    for (const c of sorted) {
      if (time < c.start) {
        if (c.start - prevEnd >= 0.01) return { end: c.start, start: prevEnd };
        return null;
      }
      if (time < c.start + c.duration) return null;
      prevEnd = Math.max(prevEnd, c.start + c.duration);
    }
    return null;
  };
  /** The main-track clip under the playhead (for the no-selection
   * split / Q/W fallback). */
  const mainTrackClip = tracks.find((t) => t.kind === 'video')?.clips.find((c) => playhead > c.start && playhead < c.start + c.duration);
  const canSplit = hasClipSelection || Boolean(mainTrackClip);
  // Menu targets (after gapAt — laneMenuGap needs it).
  const laneMenuTrack = laneMenu ? tracks.find((t) => t.id === laneMenu.trackId) ?? null : null;
  const laneMenuGap = laneMenuTrack && laneMenu ? gapAt(laneMenuTrack, laneMenu.time) : null;
  const markerMenuMarker =
    markerMenu && project ? project.markers.find((m) => (m.id ?? `t${m.time}-${m.label}`) === markerMenu.key) ?? null : null;
  const segmentMenuSeg = segmentMenu && project ? findSegment(project, segmentMenu.segmentId)?.segment ?? null : null;

  // Frame-level snapping with the "Attach" magnet toggle (CapCut Web:
  // frame-level snap, "Attach" on by default). See lib/timeline.ts.
  // The dragged object's own id is excluded from the snap candidates
  // (v1.0.16: without that, the magnet snaps the drag back to the
  // object's own moving edge and the drag ends ~6 px short). The drag
  // handler below uses snapTime/snapTarget directly (snap line + Alt
  // bypass), so there is no separate `snap` helper any more.

  const onClipPointerDown = (e: React.PointerEvent, clipId: string, start: number, clipDuration: number, locked: boolean) => {
    e.stopPropagation();
    // v1.0.17 (CF-199): a right/middle click must not touch the
    // selection or start a drag — it only opens the context menu.
    // (The pointerdown used to select the clip alone, which silently
    // destroyed a multi-selection before the menu even opened, so
    // Group/Ungroup could never run from the menu.)
    if (e.button !== 0) return;
    // v1.0.34 (B split mode): every click cuts the clip at the click
    // point; A returns to select mode.
    if (timelineTool === 'split' && !locked) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const at = start + Math.min(clipDuration, Math.max(0, (e.clientX - rect.left) / zoom));
      selectClip(clipId, false, true);
      setPlayhead(at);
      splitAtPlayhead();
      return;
    }
    // v1.0.17 (B-SELECT): Alt+click picks this clip alone; Shift+click
    // defers to the click handler (range-select) and must NOT disturb
    // the selection here; Ctrl/Cmd+click toggles (v1.0.16 §B).
    if (e.altKey) selectClip(clipId, false, true);
    else if (!e.shiftKey) selectClip(clipId, e.ctrlKey || e.metaKey);
    // A locked track can be selected and inspected, but its clips
    // cannot be dragged or trimmed.
    if (locked) return;
    const target = e.target as HTMLElement;
    const mode: Drag['mode'] = target.dataset.edge === 'start' ? 'trim-start' : target.dataset.edge === 'end' ? 'trim-end' : 'move';
    const d: Drag = { clipId, kind: 'clip', mode, origDuration: clipDuration, origStart: start, startDuration: clipDuration, startX: e.clientX };
    dragRef.current = d;
    setDrag(d);
    snapshot();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  /** v1.0.16: segment drag — same modes as clips (move / trim-start /
   * trim-end), one undo entry per drag (snapshot at drag start). */
  const onSegmentPointerDown = (e: React.PointerEvent, segmentId: string, start: number, segmentDuration: number, locked: boolean) => {
    e.stopPropagation();
    // v1.0.17 (CF-199): a right/middle click must not select or start
    // a drag (and must not push a spurious undo entry via snapshot).
    if (e.button !== 0) return;
    selectSegment(segmentId);
    // A locked effect track can be selected, but its segments cannot
    // be dragged or trimmed.
    if (locked) return;
    const target = e.target as HTMLElement;
    const mode: Drag['mode'] = target.dataset.edge === 'start' ? 'trim-start' : target.dataset.edge === 'end' ? 'trim-end' : 'move';
    const d: Drag = { clipId: segmentId, kind: 'segment', mode, origDuration: segmentDuration, origStart: start, startDuration: segmentDuration, startX: e.clientX };
    dragRef.current = d;
    setDrag(d);
    snapshot();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onClipPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const deltaSec = (e.clientX - d.startX) / zoom;
    // v1.0.17 (B-SELECT): a drag that started on a clip outside the
    // current selection (e.g. Shift+pointerdown, where pointerdown
    // deliberately did not change the selection) selects that clip
    // alone before moving it.
    if (d.kind === 'clip' && !selectedClipIds.includes(d.clipId)) {
      selectClip(d.clipId, false, true);
    }
    // v1.0.17 (B-SNAP/B-TRIM): Alt drags bypass snapping entirely;
    // otherwise the snap line shows at the snap target while the
    // drag snaps to it, and a trim drag shows the edge delta + the
    // new length near the pointer.
    const snapMaybe = (t: number, excludeId?: string): number => {
      if (e.altKey || !project) return Math.max(0, t);
      const target = snapTarget(t, project, magnetic, playhead, excludeId);
      setSnapLine(target);
      return snapTime(t, project, magnetic, playhead, excludeId);
    };
    const showTrimReadout = (delta: number, newLength: number) => {
      setTrimReadout({ text: `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}s · ${newLength.toFixed(2)}s`, x: e.clientX, y: e.clientY });
    };
    const snapEdge = (edgeTime: number, currentEdge: number): number => {
      if (e.altKey || !project) {
        setSnapLine(null);
        return edgeTime - currentEdge;
      }
      const target = snapTarget(edgeTime, project, magnetic, playhead, d.clipId);
      setSnapLine(target);
      // v1.0.17 (CF-198): snapTrimDelta ignores a snap target that
      // equals the edge's current position — it would zero the delta
      // and trap the trim inside the snap window.
      return snapTrimDelta(edgeTime, currentEdge, target);
    };
    if (d.kind === 'segment') {
      const seg = project ? findSegment(project, d.clipId)?.segment : undefined;
      if (d.mode === 'move') {
        moveEffectSegment(d.clipId, snapMaybe(d.origStart + deltaSec, d.clipId));
      } else if (d.mode === 'trim-start') {
        const curStart = seg?.start ?? d.origStart;
        const effDelta = snapEdge(curStart + deltaSec, curStart);
        trimEffectSegment(d.clipId, 'start', effDelta);
        showTrimReadout(d.origDuration - effDelta - d.startDuration, d.origDuration - effDelta);
        // trimSelected is delta-based from current state; reset the drag origin each move.
        dragRef.current = { ...d, origStart: d.origStart + effDelta, origDuration: d.origDuration - effDelta, startX: e.clientX };
        setDrag(dragRef.current);
      } else {
        const curEnd = (seg?.start ?? d.origStart) + (seg?.duration ?? d.origDuration);
        const effDelta = snapEdge(curEnd + deltaSec, curEnd);
        trimEffectSegment(d.clipId, 'end', effDelta);
        showTrimReadout(d.origDuration + effDelta - d.startDuration, d.origDuration + effDelta);
        dragRef.current = { ...d, origDuration: d.origDuration + effDelta, startX: e.clientX };
        setDrag(dragRef.current);
      }
      return;
    }
    if (d.mode === 'move') {
      moveSelected(snapMaybe(d.origStart + deltaSec, d.clipId));
    } else if (d.mode === 'trim-start') {
      const clip = project ? findClip(project, d.clipId)?.clip : undefined;
      const curStart = clip?.start ?? d.origStart;
      const effDelta = snapEdge(curStart + deltaSec, curStart);
      trimSelected('start', effDelta);
      showTrimReadout(d.origDuration - effDelta - d.startDuration, d.origDuration - effDelta);
      // trimSelected is delta-based from current state; reset the drag origin each move.
      dragRef.current = { ...d, origStart: d.origStart + effDelta, origDuration: d.origDuration - effDelta, startX: e.clientX };
      setDrag(dragRef.current);
    } else {
      const clip = project ? findClip(project, d.clipId)?.clip : undefined;
      const curEnd = (clip?.start ?? d.origStart) + (clip?.duration ?? d.origDuration);
      const effDelta = snapEdge(curEnd + deltaSec, curEnd);
      trimSelected('end', effDelta);
      showTrimReadout(d.origDuration + effDelta - d.startDuration, d.origDuration + effDelta);
      dragRef.current = { ...d, origDuration: d.origDuration + effDelta, startX: e.clientX };
      setDrag(dragRef.current);
    }
  };

  const endDrag = () => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    setSnapLine(null);
    setTrimReadout(null);
    // v1.0.17 (B-MAGNET): a drag that ended on the main track packs it
    // when the magnet is on — the clip follows the pointer freely
    // during the drag and packs on release. The drag's snapshot (taken
    // at drag start) covers the pack, so no new undo entry is pushed.
    if (d && d.kind === 'clip' && mainTrackMagnet) {
      const p = useProjectStore.getState().project;
      const clip = p ? findClip(p, d.clipId)?.clip : undefined;
      const main = p?.tracks.find((t) => t.kind === 'video');
      if (clip && main && clip.trackId === main.id) packMainTrack(false);
    }
  };

  /** v1.0.17 (B-SELECT): box-marquee on empty lane — pointerdown arms
   * it, pointermove draws it, pointerup selects what it touches. A
   * plain click (no box) is left to the container's onClick (seek). */
  const onLanesPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const inner = lanesInnerRef.current;
    if (!inner) return;
    const rect = inner.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (y < 24) return; // ruler — the click seeks
    marqueeStartRef.current = { shift: e.shiftKey, x, y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onLanesPointerMove = (e: React.PointerEvent) => {
    const start = marqueeStartRef.current;
    if (!start) return;
    const inner = lanesInnerRef.current;
    if (!inner) return;
    const rect = inner.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (Math.abs(x - start.x) < 4 && Math.abs(y - start.y) < 4) return;
    const box = { x0: Math.min(start.x, x), x1: Math.max(start.x, x), y0: Math.min(start.y, y), y1: Math.max(start.y, y) };
    marqueeRef.current = box;
    setMarquee(box);
  };

  const onLanesPointerUp = () => {
    const start = marqueeStartRef.current;
    marqueeStartRef.current = null;
    if (!start) return;
    const box = marqueeRef.current;
    marqueeRef.current = null;
    setMarquee(null);
    if (!box) return;
    const clipIds: string[] = [];
    const segIds: string[] = [];
    for (const row of rowTops) {
      if (box.y1 < row.top + 8 || box.y0 > row.top + row.height - 8) continue;
      for (const c of row.track.clips) {
        if ((c.start + c.duration) * zoom > box.x0 && c.start * zoom < box.x1) clipIds.push(c.id);
      }
      for (const sg of row.track.segments ?? []) {
        if ((sg.start + sg.duration) * zoom > box.x0 && sg.start * zoom < box.x1) segIds.push(sg.id);
      }
    }
    // The click that follows a marquee must NOT seek.
    suppressClickRef.current = true;
    if (clipIds.length > 0) selectBox(clipIds, start.shift);
    else if (segIds.length > 0) selectSegment(segIds[0]);
    else clearSelection();
  };

  /** Crop: ask the inspector (worker 1) to open its Basic sub-panel, and
   * focus the inspector panel itself, which is always visible. */
  const openCrop = () => {
    window.dispatchEvent(new CustomEvent('vidora:open-inspector-basic'));
    // Scroll the Crop section itself into view once Basic is open.
    window.setTimeout(() => {
      const headings = [...document.querySelectorAll('[aria-label="Properties"] h3')];
      const crop = headings.find((h) => h.textContent?.trim().startsWith('Crop'));
      (crop ?? document.querySelector('[aria-label="Properties"]'))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  /** v1.0.35 type gating for clip ops (toolbar + context menu). */
  const clipOpGate = (type: string | undefined) => ({
    crop: type === 'video' || type === 'image',
    flip: type === 'video' || type === 'image' || type === 'sticker',
    freeze: type === 'video',
    reverse: type === 'video',
    splitScene: type === 'video',
    transcript: type === 'video' || type === 'audio',
  });
  const gateReason = (op: string, type: string | undefined) =>
    `${op} works on ${op === 'Flip' ? 'video, image and sticker' : op === 'Crop' ? 'video and image' : op === 'Transcript-based editing' ? 'video and audio' : 'video'} clips — this is a ${type ?? 'unknown'} clip`;

  /** Scroll a left-panel section into view after a tab switch, and tell
   * the panel (CustomEvent) so it can open the right section itself.
   * Events: vidora:open-transcript / vidora:open-voiceover. */
  const openPanelSection = (tab: 'Captions' | 'Audio', eventName: string, heading: string, focusLabel?: string) => {
    setActiveTab(tab);
    window.dispatchEvent(new CustomEvent(eventName));
    const go = () => {
      // Captions panel: the Transcript section lives under Auto captions.
      if (heading === 'Transcript' && ![...document.querySelectorAll('h3')].some((h) => h.textContent?.trim() === 'Transcript')) {
        [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Auto captions')?.click();
      }
      const el = [...document.querySelectorAll('h3')].find((h) => h.textContent?.trim() === heading);
      el?.scrollIntoView({ block: 'start' });
      const target = focusLabel
        ? document.querySelector<HTMLElement>(`[aria-label="${focusLabel}"]`)
        : [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Record voiceover'));
      target?.scrollIntoView({ block: 'center' });
      target?.focus({ preventScroll: true });
    };
    window.setTimeout(go, 80);
    window.setTimeout(go, 350);
  };
  const openTranscript = () => openPanelSection('Captions', 'vidora:open-transcript', 'Transcript', 'Transcript for auto captions');
  const openVoiceover = () => openPanelSection('Audio', 'vidora:open-voiceover', 'Voiceover');

  const flipSelected = (vertical: boolean) => {
    if (!selectedClip) return;
    updateSelectedClip(vertical ? { flipV: !selectedClip.flipV } : { flipH: !selectedClip.flipH });
  };

  const cutSelected = () => {
    copySelected();
    deleteSelected();
  };

  /** v1.0.35 (G11): Download = range export of the selected clip's span
   * (whole-timeline picture inside that span), via the export engine's
   * range support. No selection = whole project. */
  const openExportForClip = () => {
    if (selectedClip) {
      setExportRange({ end: selectedClip.start + selectedClip.duration, label: `Clip “${selectedClip.name}”`, start: selectedClip.start });
    } else {
      setExportRange(null);
    }
    setExportTab('download');
    setExportOpen(true);
  };
  const openExportForTrack = (track: Track) => {
    const spans = [...track.clips.map((c) => [c.start, c.start + c.duration] as const), ...(track.segments ?? []).map((sg) => [sg.start, sg.start + sg.duration] as const)];
    if (spans.length === 0) return;
    setExportRange({ end: Math.max(...spans.map((x) => x[1])), label: `Track “${track.name}”`, start: Math.min(...spans.map((x) => x[0])) });
    setExportTab('download');
    setExportOpen(true);
  };

  /** v1.0.35 Cover: works for template/procedural clips too — seek to
   * the track's first clip, capture the preview canvas; if the canvas
   * is blank/unavailable, generate a cover from the clip's scene
   * colours + name. Never permanently disabled on a non-empty track. */
  const setTrackCover = (track: Track) => {
    if (track.coverSrc) {
      setTrackProp(track.id, { coverSrc: undefined });
      return;
    }
    const first = [...track.clips].sort((a, b) => a.start - b.start)[0];
    const thumb = track.clips.map((c) => project?.media.find((m) => m.id === c.mediaId)?.thumbnail).find(Boolean);
    if (thumb) {
      setTrackProp(track.id, { coverSrc: thumb });
      return;
    }
    const generated = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 180;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const grad = ctx.createLinearGradient(0, 0, 320, 180);
      grad.addColorStop(0, '#7C3AED');
      grad.addColorStop(1, '#06B6D4');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '600 20px Inter, system-ui, sans-serif';
      ctx.fillText((first?.name ?? track.name).slice(0, 28), 16, 96, 288);
      setTrackProp(track.id, { coverSrc: canvas.toDataURL('image/png') });
    };
    if (!first) {
      generated();
      return;
    }
    setPlayhead(Math.min(duration, first.start + Math.min(0.5, first.duration / 2)));
    window.setTimeout(() => {
      const src = document.querySelector<HTMLCanvasElement>('#vidora-export-canvas');
      if (!src || src.width === 0) return generated();
      try {
        const tmp = document.createElement('canvas');
        const scale = Math.min(1, 320 / src.width);
        tmp.width = Math.max(1, Math.round(src.width * scale));
        tmp.height = Math.max(1, Math.round(src.height * scale));
        const tctx = tmp.getContext('2d');
        if (!tctx) return generated();
        tctx.drawImage(src, 0, 0, tmp.width, tmp.height);
        // Blank (all-black) canvas = scene not rendered yet — generate.
        const px = tctx.getImageData(0, 0, tmp.width, tmp.height).data;
        let bright = 0;
        for (let i = 0; i < px.length; i += 64) bright += px[i] + px[i + 1] + px[i + 2];
        if (bright < 10) return generated();
        setTrackProp(track.id, { coverSrc: tmp.toDataURL('image/png') });
      } catch {
        generated();
      }
    }, 400);
  };

  const openSplitScene = () => setAiToolsOverlay('smart-cut');

  const onFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !fileTarget || !project) return;
    const item = await importFile(file);
    if (!item) return;
    addMediaItem(item);
    if (fileTarget.kind === 'replace') {
      // Replaces the clip's media in place (same start/duration slot; the
      // duration follows the new media when it has one). Kind is not
      // validated against the old clip type.
      selectClip(fileTarget.clipId);
      updateSelectedClip({ mediaId: item.id, name: item.name, ...(item.duration ? { duration: item.duration } : {}) });
    } else {
      // Adds the file as a new clip (appended to the matching-kind track,
      // or a new track) via the normal add-to-timeline path.
      addMediaToTimeline(item.id);
    }
    setFileTarget(null);
  };

  const pickFile = (kind: 'replace' | 'overlay', clipId: string) => {
    setFileTarget({ clipId, kind });
    fileInputRef.current?.click();
  };

  const iconBtn =
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-zinc-300 hover:bg-[#2E2E2E] hover:text-zinc-100 disabled:opacity-35 disabled:hover:bg-transparent';
  const iconBtnActive = 'text-[#00D9D9] hover:bg-[#2E2E2E]';

  const closeMenus = () => {
    setMenu(null);
    setSubMenu(null);
    setToolMenu(null);
    setTrackMenu(null);
    setLaneMenu(null);
    setMarkerMenu(null);
    setSegmentMenu(null);
  };

  if (collapsed) {
    return (
      <section className="flex h-7 shrink-0 items-center gap-2 border-t border-[#2E2E2E] bg-[#141414] px-3 text-xs text-zinc-400" aria-label="Timeline (collapsed)">
        <span>Timeline</span>
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-300 hover:bg-[#2E2E2E]"
          title="Show timeline"
          aria-label="Show timeline"
        >
          <span className="rotate-180 inline-flex">
            <IconChevronDown size={16} />
          </span>
        </button>
      </section>
    );
  }

  return (
    <section className="flex h-[clamp(200px,26.7vh,288px)] shrink-0 flex-col border-t border-[#2E2E2E] bg-[#141414] text-zinc-100" aria-label="Timeline" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
      {/* v1.0.7 (BUG-CF-040, auto-fit): the timeline is fluid — 288px at
          1080px viewport height (exactly CapCut), 200px on short
          screens (720px tall) so the preview column keeps room. */}
      {/* v1.0.34 (compound tabs): breadcrumb tabs while inside a
          compound — edits write back on close. */}
      {compoundStack.length > 0 && (
        <div className="flex h-8 shrink-0 items-center gap-1 border-b border-[#2E2E2E] bg-[#191919] px-2 text-xs" role="tablist" aria-label="Compound tabs">
          <span className="rounded px-2 py-1 text-[#A8A8A8]">Main timeline</span>
          {compoundStack.map((tab, i) => (
            <span key={`${tab.clipId}-${i}`} className="flex items-center gap-1">
              <span aria-hidden="true" className="text-[#6E6E6E]">›</span>
              <span role="tab" aria-selected={i === compoundStack.length - 1} className={`rounded px-2 py-1 ${i === compoundStack.length - 1 ? 'bg-[#00D9D9]/15 font-semibold text-[#00D9D9]' : 'text-[#A8A8A8]'}`}>
                {tab.name}
              </span>
            </span>
          ))}
          <button type="button" onClick={closeCompound} className="ml-2 rounded-md border border-[#3D3D3D] px-2 py-0.5 hover:border-[#00D9D9]" title="Close compound tab — edits are kept on the compound clip">
            Close compound
          </button>
          <span className="text-[11px] text-[#6E6E6E]">Editing inside the compound — changes reflect on the main timeline.</span>
        </div>
      )}
      {/* Toolbar ~50px, icon-only, CapCut DESKTOP order (R1; v20
          frames: + / select / undo / redo / split-trim icons /
          trash / … / mic / magnet-link icons / zoom slider).
          v1.0.38 live web check (LIVE-CHECK-2026-12-13.md) fills
          only what desktop never showed — tooltip names/shortcuts
          (Split (Ctrl B), Turn off Attach (N), preview axis (S),
          Zoom out (Ctrl -) / Zoom in (Ctrl +), Full screen
          (Shift Ctrl F), Download clip when selected, Hide
          timeline). Play + timecode stay in the preview footer
          (desktop v20), NOT in this toolbar. Hide timeline carries
          no Ctrl+. tooltip: desktop shortcuts bind Ctrl+. to
          volume up (lib/shortcuts.ts), so claiming it would lie.
          CF-143 ✦ icons stay unidentified — not invented. */}
      <div className="flex h-[50px] shrink-0 items-center gap-0.5 border-b border-[#2E2E2E] bg-[#1E1E1E] px-2 text-xs">
        {/* Left group */}
        <div className="relative">
          <button type="button" onClick={() => setToolMenu(toolMenu === 'add' ? null : 'add')} className={iconBtn} title="Add track" aria-label="Add track" aria-haspopup="menu">
            <IconPlus size={18} />
            <IconChevronDown size={12} />
          </button>
          {toolMenu === 'add' && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setToolMenu(null)} />
              <div role="menu" className="absolute left-0 top-9 z-50 w-36 overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 text-xs shadow-2xl">
                {(['video', 'audio', 'text', 'sticker', 'effect', 'adjustment'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    role="menuitem"
                    className="block w-full px-3 py-1.5 text-left capitalize hover:bg-[#2E2E2E]"
                    onClick={() => {
                      addTrack(kind);
                      setToolMenu(null);
                    }}
                  >
                    {kind === 'video' ? 'Video' : kind === 'audio' ? 'Audio' : kind === 'text' ? 'Text' : kind === 'effect' ? 'Effects' : kind === 'adjustment' ? 'Adjustment' : 'Stickers'}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="relative">
          <button type="button" onClick={() => setToolMenu(toolMenu === 'select' ? null : 'select')} className={iconBtn} title="Select" aria-label="Select" aria-haspopup="menu">
            <IconLayout size={18} />
            <IconChevronDown size={12} />
          </button>
          {toolMenu === 'select' && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setToolMenu(null)} />
              <div role="menu" className="absolute left-0 top-9 z-50 w-44 overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 text-xs shadow-2xl">
                <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { selectAllClips(); setToolMenu(null); }}>
                  Select all (Ctrl+A)
                </button>
                <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { selectClip(null); setToolMenu(null); }}>
                  Select none
                </button>
              </div>
            </>
          )}
        </div>
        {/* v1.0.34: A select mode / B split mode tool buttons. */}
        <button type="button" onClick={() => setTimelineTool('select')} aria-pressed={timelineTool === 'select'} className={`${iconBtn} ${timelineTool === 'select' ? iconBtnActive : ''}`} title="Select mode (A)" aria-label="Select mode">
          <span className="text-sm font-semibold">A</span>
        </button>
        <button type="button" onClick={() => setTimelineTool('split')} aria-pressed={timelineTool === 'split'} className={`${iconBtn} ${timelineTool === 'split' ? iconBtnActive : ''}`} title="Split mode (B) — click a clip to cut it there" aria-label="Split mode">
          <span className="text-sm font-semibold">B</span>
        </button>
        <button type="button" onClick={undo} disabled={undoCount === 0} className={iconBtn} title="Undo (Ctrl+Z)" aria-label="Undo">
          <IconUndo size={18} />
        </button>
        <button type="button" onClick={redo} disabled={redoCount === 0} className={iconBtn} title="Redo (Ctrl+Shift+Z / Ctrl+Y)" aria-label="Redo">
          <IconRedo size={18} />
        </button>
        <button type="button" onClick={splitAtPlayhead} disabled={!canSplit} className={iconBtn} title="Split (Ctrl B)" aria-label="Split at playhead">
          <IconScissors size={18} />
        </button>
        <button type="button" onClick={deleteSelected} disabled={!hasSelection} className={iconBtn} title="Delete (Backspace)" aria-label="Delete selected clip or segment">
          <IconTrash size={18} />
        </button>
        {/* v1.0.17 (B-RIPPLE): ripple toggle + ripple-delete button.
            With the toggle on, plain Delete ripples too; Shift+Delete
            always ripples. */}
        <button
          type="button"
          onClick={() => setRipple(!ripple)}
          aria-pressed={ripple}
          className={`${iconBtn} ${ripple ? iconBtnActive : ''}`}
          title={ripple ? 'Ripple off — Delete stops rippling' : 'Ripple on — Delete ripples (Shift+Delete always ripples)'}
          aria-label="Ripple"
        >
          <IconRipple size={18} />
        </button>
        <button type="button" onClick={rippleDeleteSelected} disabled={!hasClipSelection} className={iconBtn} title="Ripple delete (Shift+Delete)" aria-label="Ripple delete">
          <IconRippleDelete size={18} />
        </button>
        {/* v1.0.17 (B-MARKER): add a marker at the playhead (M). */}
        <button type="button" onClick={toggleMarkerAtPlayhead} className={iconBtn} title="Add marker at playhead (M)" aria-label="Add marker">
          <IconFlag size={18} />
        </button>
        {/* v1.0.33 (B-MARKER): the Markers window — every marker in one
            list, with seek / rename / delete, plus clip markers. */}
        <button type="button" onClick={() => setMarkersOpen(true)} className={iconBtn} title={`Markers (${markers.length}) — list, seek, rename, delete`} aria-label="Markers">
          <IconMenu size={18} />
        </button>
        <button type="button" onClick={reverseSelected} disabled={!clipOpGate(selectedClip?.type).reverse} className={iconBtn} title={clipOpGate(selectedClip?.type).reverse ? 'Reverse' : gateReason('Reverse', selectedClip?.type)} aria-label="Reverse clip">
          <IconReverse size={18} />
        </button>
        <button type="button" onClick={openCrop} disabled={!clipOpGate(selectedClip?.type).crop} className={iconBtn} title={clipOpGate(selectedClip?.type).crop ? 'Crop' : gateReason('Crop', selectedClip?.type)} aria-label="Crop selected clip">
          <IconCrop size={18} />
        </button>
        <button type="button" onClick={() => flipSelected(false)} disabled={!clipOpGate(selectedClip?.type).flip} className={iconBtn} title={clipOpGate(selectedClip?.type).flip ? 'Flip horizontal' : gateReason('Flip', selectedClip?.type)} aria-label="Flip horizontal">
          <IconFlip size={18} />
        </button>
        <button type="button" onClick={freezeSelected} disabled={!clipOpGate(selectedClip?.type).freeze} className={iconBtn} title={clipOpGate(selectedClip?.type).freeze ? 'Freeze — insert a freeze-frame clip at the playhead' : gateReason('Freeze', selectedClip?.type)} aria-label="Freeze frame">
          <IconFreeze size={18} />
        </button>
        <button type="button" onClick={openTranscript} className={iconBtn} title="Transcript-based editing" aria-label="Transcript-based editing">
          <IconTranscript size={18} />
        </button>
        <button type="button" onClick={openSplitScene} disabled={!clipOpGate(selectedClip?.type).splitScene} className={iconBtn} title={clipOpGate(selectedClip?.type).splitScene ? 'Split scene — automatically find scenes in a video and split it into several clips' : gateReason('Split scene', selectedClip?.type)} aria-label="Split scene">
          <IconSplitScene size={18} />
        </button>
        <button type="button" onClick={() => setReferenceOpen(true)} className={iconBtn} title="Create from reference — pick media or a template" aria-label="Create from reference">
          <IconReference size={18} />
        </button>
        {selectedClip && (
          <button type="button" onClick={openExportForClip} className={iconBtn} title="Download clip" aria-label="Download clip">
            <IconDownload size={18} />
          </button>
        )}
        <button type="button" onClick={openVoiceover} className={iconBtn} title="Voiceover — record from your microphone" aria-label="Voiceover">
          <IconMic size={18} />
        </button>

        {/* Center: intentionally empty (v1.0.2 D9) — play + timecode live
            ONLY in the preview bottom bar, never in the timeline toolbar. */}

        {/* Right group */}
        <div className="ml-auto flex items-center gap-0.5">
          {/* v1.0.17 (B-MAGNET): main-track magnet — while on, the
              first video track is always packed from 0 (no gaps). */}
          <button
            type="button"
            onClick={() => setMainTrackMagnet(!mainTrackMagnet)}
            aria-pressed={mainTrackMagnet}
            className={`${iconBtn} ${mainTrackMagnet ? iconBtnActive : ''}`}
            title={mainTrackMagnet ? 'Main track magnet off (P) — gaps stay' : 'Main track magnet on (P) — first video track packs from 0'}
            aria-label="Main track magnet"
          >
            <IconMainMagnet size={18} />
          </button>
          {/* v1.0.17 (B-LINK): linkage — linked clips/segments follow
              their leader. Off = every clip moves alone. */}
          <button
            type="button"
            onClick={() => setLinkage(!linkage)}
            aria-pressed={linkage}
            className={`${iconBtn} ${linkage ? iconBtnActive : ''}`}
            title={linkage ? 'Linkage off (~) — linked clips move alone' : 'Linkage on (~) — linked clips move together'}
            aria-label="Linkage"
          >
            <IconLink size={18} />
          </button>
          <button
            type="button"
            onClick={() => setMagnetic(!magnetic)}
            aria-pressed={magnetic}
            className={`${iconBtn} ${magnetic ? iconBtnActive : ''}`}
            title={magnetic ? 'Turn off Attach (N)' : 'Turn on Attach (N)'}
            aria-label="Attach"
          >
            <IconMagnet size={18} />
          </button>
          <button
            type="button"
            onClick={() => setPreviewAxis(!previewAxis)}
            aria-pressed={previewAxis}
            className={`${iconBtn} ${previewAxis ? iconBtnActive : ''}`}
            title={previewAxis ? 'Turn off preview axis (S)' : 'Turn on preview axis (S)'}
            aria-label="Preview axis"
          >
            <IconAxis size={18} />
          </button>
          <span className="mx-1 h-5 w-px bg-[#2E2E2E]" aria-hidden="true" />
          <button type="button" onClick={() => setZoom(Math.max(8, zoom - 8))} className={iconBtn} title="Zoom out (Ctrl -)" aria-label="Zoom out">
            <span className="text-base leading-none">−</span>
          </button>
          <input type="range" min={8} max={120} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Timeline zoom" className="w-24 accent-[#00D9D9]" />
          <button type="button" onClick={() => setZoom(Math.min(120, zoom + 8))} className={iconBtn} title="Zoom in (Ctrl +)" aria-label="Zoom in">
            <span className="text-base leading-none">+</span>
          </button>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('vidora:preview-fullscreen'))}
            className={iconBtn}
            title="Full screen (Shift Ctrl F)"
            aria-label="Full screen"
          >
            <IconFullscreen size={18} />
          </button>
          <button type="button" onClick={() => setCollapsed(true)} className={iconBtn} title="Hide timeline" aria-label="Hide timeline">
            <IconChevronDown size={18} />
          </button>
        </div>
      </div>

      {dropHint && (
        <div className="shrink-0 border-b border-[#2E2E2E] bg-[#1E1E1E] px-3 py-1.5 text-[11px] text-[#A8A8A8]" role="status">
          {dropHint}
        </div>
      )}

      {/* v1.0.33 (sync-slip warning): a linked audio clip drifted off
          its video clip's span — show the drift and offer the fix. */}
      {syncSlips.length > 0 && (
        <div className="shrink-0 border-b border-amber-900 bg-amber-950/60 px-3 py-1.5 text-[11px] text-amber-200" role="alert">
          {syncSlips.map((slip) => (
            <span key={slip.audioId} className="mr-4">
              ⚠ “{slip.audioName}” is out of sync with “{slip.videoName}” by {slip.drift.toFixed(2)}s.
              <button
                type="button"
                onClick={() => fixSyncSlip(slip.audioId)}
                className="ml-2 rounded border border-amber-700 px-1.5 py-0.5 text-[11px] hover:bg-amber-900"
              >
                Snap audio to video
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {visibleTracks.length > 0 && (
          <div data-track-headers className="w-36 shrink-0 overflow-y-auto border-r border-[#2E2E2E] bg-[#1E1E1E]">
            <div className="h-6 border-b border-[#2E2E2E]" aria-hidden="true" />
            {visibleTracks
              .map((track) => {
                const audioBearing = track.kind === 'audio' || track.kind === 'video';
                const TrackIcon =
                  track.kind === 'effect' ? IconEffects
                  : track.kind === 'adjustment' ? IconAdjustment
                  : track.kind === 'audio' ? IconAudio
                  : track.kind === 'text' ? IconText
                  : track.kind === 'sticker' ? IconStickers
                  : IconMedia;
                // v1.0.17 (B-LINK): the clip this track's link icon
                // toggles — the detached audio clip (audio track) or
                // the audio detached from this track's video (video
                // track). Shown only when such a clip exists.
                const linkTarget =
                  track.kind === 'audio'
                    ? track.clips.find((c) => c.linkedClipId)
                    : (() => {
                        const video = track.clips.find((c) => c.audioDetached);
                        return video ? project?.tracks.flatMap((t) => t.clips).find((c) => c.linkedClipId === video.id) : undefined;
                      })();
                return (
                  <div
                    key={track.id}
                    className={`relative flex flex-col justify-center gap-0.5 border-b border-[#2E2E2E] px-2 py-1 ${selectedTrackId === track.id ? 'bg-[#00D9D9]/10' : ''}`}
                    style={{ height: track.height ?? 56 }}
                    onClick={() => selectTrack(track.id)}
                  >
                    <span className="flex min-w-0 items-center gap-1">
                      {track.coverSrc && <img src={track.coverSrc} alt="" className="h-4 w-4 shrink-0 rounded object-cover" />}
                      <span className="shrink-0 text-zinc-400" title={track.kind}>
                        <TrackIcon size={13} />
                      </span>
                      {renamingTrackId === track.id ? (
                        <input
                          autoFocus
                          value={renameValue}
                          aria-label={`Rename ${track.name}`}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter') {
                              if (renameValue.trim()) setTrackProp(track.id, { name: renameValue.trim().slice(0, 80) });
                              setRenamingTrackId(null);
                            } else if (e.key === 'Escape') setRenamingTrackId(null);
                          }}
                          onBlur={() => {
                            if (renameValue.trim()) setTrackProp(track.id, { name: renameValue.trim().slice(0, 80) });
                            setRenamingTrackId(null);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="min-w-0 flex-1 rounded bg-[#2E2E2E] px-1 py-0.5 text-xs text-zinc-100 outline-none ring-1 ring-[#00D9D9]"
                        />
                      ) : (
                        <span
                          className="min-w-0 flex-1 truncate text-xs font-medium text-zinc-200"
                          onDoubleClick={() => {
                            setRenamingTrackId(track.id);
                            setRenameValue(track.name);
                          }}
                          title={`${track.name} — double-click to rename`}
                        >
                          {track.name}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTrackMenu({ x: e.clientX, y: e.clientY, trackId: track.id });
                        }}
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-zinc-300 hover:bg-[#2E2E2E]"
                        title="Track options"
                        aria-label={`Track options for ${track.name}`}
                        aria-haspopup="menu"
                      >
                        <IconDots size={14} />
                      </button>
                    </span>
                    <span className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setTrackProp(track.id, { locked: !track.locked }); }}
                        className={`flex h-5 w-5 items-center justify-center rounded-md hover:bg-[#2E2E2E] ${track.locked ? 'text-[#00D9D9]' : 'text-zinc-400'}`}
                        title={track.locked ? 'Unlock track' : 'Lock track'}
                        aria-label={track.locked ? 'Unlock track' : 'Lock track'}
                        aria-pressed={track.locked}
                      >
                        <LockIcon size={13} locked={track.locked} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setTrackProp(track.id, { hidden: !track.hidden }); }}
                        className={`flex h-5 w-5 items-center justify-center rounded-md hover:bg-[#2E2E2E] ${track.hidden ? 'text-zinc-500' : 'text-zinc-300'}`}
                        title={track.hidden ? 'Show track' : 'Hide track'}
                        aria-label={track.hidden ? 'Show track' : 'Hide track'}
                        aria-pressed={!track.hidden}
                      >
                        <EyeIcon size={14} off={track.hidden} />
                      </button>
                      {audioBearing && (<>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setTrackProp(track.id, { muted: !track.muted }); }}
                        className="flex h-5 w-5 items-center justify-center rounded-md text-zinc-300 hover:bg-[#2E2E2E]"
                        title={track.muted ? 'Unmute track' : 'Mute track'}
                        aria-label={track.muted ? 'Unmute track' : 'Mute track'}
                      >
                        {track.muted ? <IconVolumeOff size={14} /> : <IconVolume size={14} />}
                      </button>
                      {/* v1.0.17 (B-TRACKS): solo — while any track is
                          soloed, only soloed tracks sound. */}
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setTrackProp(track.id, { solo: !track.solo }); }}
                        className={`flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold hover:bg-[#2E2E2E] ${track.solo ? 'text-[#00D9D9]' : 'text-zinc-400'}`}
                        title={track.solo ? 'Unsolo track' : 'Solo track (hear only soloed tracks)'}
                        aria-label={track.solo ? 'Unsolo track' : 'Solo track'}
                        aria-pressed={track.solo}
                      >
                        S
                      </button>
                      </>)}
                      {linkTarget && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); toggleTrackLink(track.id); }}
                          className={`flex h-5 w-5 items-center justify-center rounded-md hover:bg-[#2E2E2E] ${linkTarget.linked === false ? 'text-zinc-500' : 'text-[#00D9D9]'}`}
                          title={linkTarget.linked === false ? 'Link detached audio to its video' : 'Unlink detached audio from its video'}
                          aria-label={linkTarget.linked === false ? 'Link detached audio' : 'Unlink detached audio'}
                          aria-pressed={linkTarget.linked !== false}
                        >
                          <IconLink size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={track.clips.length === 0 && !track.coverSrc}
                        onClick={(e) => {
                          e.stopPropagation();
                          setTrackCover(track);
                        }}
                        className="ml-0.5 flex h-5 items-center gap-1 rounded-md border border-[#3D3D3D] px-1.5 text-[10px] text-zinc-300 hover:bg-[#2E2E2E] disabled:opacity-40"
                        title={track.coverSrc ? 'Cover set — click to clear it' : track.clips.length === 0 ? 'Add a clip to this track first' : 'Set this track’s cover from its first clip'}
                        aria-label={track.coverSrc ? 'Clear track cover' : 'Set track cover'}
                        aria-pressed={Boolean(track.coverSrc)}
                      >
                        <CoverIcon size={11} />
                        Cover
                      </button>
                    </span>
                    {/* v1.0.17 (B-TRACKS): per-track volume — shown
                        once the row is tall enough for it (≥72 px). */}
                    {audioBearing && (track.height ?? 56) >= 72 && (
                      <span className="flex items-center gap-1">
                        <span className="text-zinc-400" title="Track volume">
                          <IconVolume size={12} />
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={2}
                          step={0.05}
                          value={track.volume}
                          aria-label={`Volume for ${track.name}`}
                          onPointerDown={() => snapshot()}
                          onChange={(e) => setTrackProp(track.id, { volume: Number(e.target.value) }, false)}
                          className="w-20 accent-[#00D9D9]"
                        />
                        <span className="text-[10px] text-zinc-400">{Math.round(track.volume * 100)}%</span>
                      </span>
                    )}
                    {/* v1.0.17 (B-TRACKS): drag the bottom edge to
                        resize the row (32–120 px). One undo entry
                        per drag (snapshot at drag start). */}
                    <div
                      role="separator"
                      aria-label={`Resize ${track.name} track height`}
                      className="absolute bottom-0 left-0 right-0 h-1.5 cursor-ns-resize hover:bg-[#00D9D9]/40"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        heightDragRef.current = { startHeight: track.height ?? 56, startY: e.clientY, trackId: track.id };
                        snapshot();
                        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      }}
                      onPointerMove={(e) => {
                        const h = heightDragRef.current;
                        if (!h || h.trackId !== track.id) return;
                        setTrackProp(track.id, { height: Math.round(Math.min(120, Math.max(32, h.startHeight + (e.clientY - h.startY)))) }, false);
                      }}
                      onPointerUp={() => {
                        heightDragRef.current = null;
                      }}
                    />
                  </div>
                );
              })}
            {/* v1.0.35: captions lane header — shown only when cues
                exist, aligned with the cue lane below the tracks. */}
            {(project?.captions.length ?? 0) > 0 && (
              <div className="flex items-center gap-1 border-b border-[#2E2E2E] px-2" style={{ height: 36 }}>
                <span className="shrink-0 text-zinc-400"><IconText size={13} /></span>
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-zinc-200">Captions</span>
                <span className="text-[10px] text-zinc-500">{project?.captions.length}</span>
              </div>
            )}
          </div>
        )}
        <div
          className="min-w-0 flex-1 overflow-x-auto overflow-y-auto"
          onPointerDown={onLanesPointerDown}
          onPointerMove={onLanesPointerMove}
          onPointerUp={onLanesPointerUp}
          onContextMenu={(e) => {
            // v1.0.17 (B-RIPPLE): right-click on empty lane — Paste
            // here / Close Gap / Add marker / Add track. Clips stop
            // propagation, so this only fires on empty lane.
            e.preventDefault();
            const inner = lanesInnerRef.current;
            if (!inner) return;
            const rect = inner.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            if (y < 24) return;
            const row = rowAtY(y);
            if (!row) return;
            setLaneMenu({ time: snapToFrame(Math.max(0, Math.min(x / zoom, duration)), fps), trackId: row.track.id, x: e.clientX, y: e.clientY });
          }}
          onClick={(e) => {
            // v1.0.17 (B-SELECT/B-RIPPLE): a click that followed a
            // marquee must not seek. Otherwise seek to the frame
            // (the inner div's rect is scroll-correct, the outer
            // scroll div's was not — clicking after scrolling right
            // used to seek to the wrong, earlier time).
            if (suppressClickRef.current) {
              suppressClickRef.current = false;
              return;
            }
            const inner = lanesInnerRef.current;
            if (!inner) return;
            const rect = inner.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            // v1.0.35: seek is clamped to the project (empty = 0) so
            // the playhead never sits in phantom time past the end.
            const time = snapToFrame(Math.max(0, Math.min(x / zoom, duration)), fps);
            setPlayhead(time);
            if (y < 24) return;
            const row = rowAtY(y);
            if (!row) {
              clearSelection();
              return;
            }
            const gap = gapAt(row.track, time);
            if (gap) selectGap(row.track.id, gap.start, gap.end);
            else clearSelection();
          }}
        >
          <div ref={lanesInnerRef} className="relative" style={{ width: totalWidth, minWidth: '100%', minHeight: '100%' }}>
            {/* Ruler — neutral, red playhead with handle (R5) */}
            <div className="relative h-6 border-b border-[#2E2E2E]">
              {hasClips &&
                Array.from({ length: Math.ceil(totalWidth / zoom) + 1 }, (_, i) => {
                  // CapCut-fix (2026-11-25, R5): ruler labels every 5 s
                  // ("00:00", "00:05", …) with a minor tick each second.
                  const labelled = i % 5 === 0;
                  const mm = String(Math.floor(i / 60)).padStart(2, '0');
                  const ss = String(i % 60).padStart(2, '0');
                  return (
                    <span
                      key={i}
                      className={`absolute top-0 border-l pl-1 font-mono text-[10px] text-zinc-500 ${labelled ? 'h-full border-[#3A3A3A]' : 'h-1.5 border-[#2E2E2E]'}`}
                      style={{ left: i * zoom }}
                    >
                      {labelled ? `${mm}:${ss}` : ''}
                    </span>
                  );
                })}
              {/* Review comments (Phase 8, L-COLLAB): amber dots on the ruler;
                  click one to jump to that moment. Resolved comments are dimmed. */}
              {(project?.comments ?? []).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPlayhead(c.time);
                  }}
                  className={`absolute top-0.5 h-2.5 w-2.5 -translate-x-1/2 rounded-full ${c.resolved ? 'bg-zinc-600' : 'bg-amber-400'}`}
                  style={{ left: c.time * zoom }}
                  title={`Comment @ ${formatCommentTime(c.time)} — ${c.author}: ${c.text}`}
                  aria-label={`Comment at ${formatCommentTime(c.time)}: ${c.text}`}
                />
              ))}
              {/* v1.0.17 (B-MARKER): markers — cyan lines on the ruler.
                  Click jumps to the marker, double-click renames it,
                  right-click opens the marker menu. */}
              {(project?.markers ?? []).map((m) => {
                const key = m.id ?? `t${m.time}-${m.label}`;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPlayhead(m.time);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      const next = window.prompt('Rename marker', m.label);
                      if (next && next.trim()) renameMarker(key, next.trim());
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setMarkerMenu({ key, x: e.clientX, y: e.clientY });
                    }}
                    className="absolute top-0 h-full w-2 -translate-x-1/2 bg-cyan-400/70 hover:bg-cyan-400"
                    style={{ left: m.time * zoom }}
                    title={`${m.label} @ ${m.time.toFixed(2)}s — click to jump, double-click to rename, right-click for more`}
                    aria-label={`Marker ${m.label} at ${m.time.toFixed(2)} seconds`}
                  />
                );
              })}
              <span className="pointer-events-none absolute top-0 h-full w-0.5 bg-red-500" style={{ left: playhead * zoom }} />
              {/* v1.0.33 (range — I/O, Shift+X, Alt+X): the in/out range
                  as a teal band on the ruler. */}
              {inPoint !== null && outPoint !== null && outPoint > inPoint && (
                <span
                  className="pointer-events-none absolute top-0 h-full bg-[#00D9D9]/20 ring-1 ring-inset ring-[#00D9D9]/50"
                  style={{ left: inPoint * zoom, width: (outPoint - inPoint) * zoom }}
                  title={`Range ${inPoint.toFixed(2)}s – ${outPoint.toFixed(2)}s (I/O set it, Shift+X selects a clip, Alt+X clears it)`}
                  aria-label={`Selected range ${inPoint.toFixed(2)} to ${outPoint.toFixed(2)} seconds`}
                />
              )}
              <span className="pointer-events-none absolute top-0 h-2.5 w-2.5 -translate-x-1/2 rounded-b bg-red-500" style={{ left: playhead * zoom }} aria-hidden="true" />
            </div>
            {visibleTracks
                .map((track) => (
                  <div key={track.id} data-track-lane={track.name} onDragOver={onLaneDragOver} onDrop={onLaneDrop} className="relative border-b border-[#2E2E2E]" style={{ height: track.height ?? 56, opacity: track.hidden ? 0.35 : 1 }}>
                    {track.clips.length === 0 && (track.segments?.length ?? 0) === 0 && (
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-zinc-600">{track.name} — empty track</span>
                    )}
                    {track.clips.map((clip) => {
                      const selected = selectedClipIds.includes(clip.id);
                      const media = project?.media.find((m) => m.id === clip.mediaId);
                      const isAdjustment = clip.type === 'adjustment';
                      return (
                        <div
                          key={clip.id}
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (e.shiftKey) {
                              if (selectionAnchorId) selectRange(selectionAnchorId, clip.id);
                              else selectClip(clip.id);
                            } else if (e.altKey) {
                              selectClip(clip.id, false, true);
                            } else if (!e.ctrlKey && !e.metaKey) {
                              selectClip(clip.id);
                            }
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (!selectedClipIds.includes(clip.id)) selectClip(clip.id);
                            setSubMenu(null);
                            setMenu({ x: e.clientX, y: e.clientY, clipId: clip.id });
                          }}
                          onDoubleClick={() => { if (clip.isCompound) openCompound(clip.id); }}
                          onPointerDown={(e) => onClipPointerDown(e, clip.id, clip.start, clip.duration, track.locked)}
                          onPointerMove={onClipPointerMove}
                          onPointerUp={endDrag}
                          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setDragOverClipId(clip.id); }}
                          onDragLeave={() => setDragOverClipId((cur) => (cur === clip.id ? null : cur))}
                          onDrop={(e) => onClipDrop(e, clip.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Delete' || e.key === 'Backspace') {
                              e.stopPropagation();
                              if (e.shiftKey) rippleDeleteSelected();
                              else deleteSelected();
                            }
                          }}
                          className={`absolute top-2 bottom-2 flex cursor-grab flex-col overflow-hidden rounded-md text-xs select-none ${isAdjustment ? 'bg-[#C9A227]' : 'bg-[#0F766E]'} ${dragOverClipId === clip.id ? 'ring-2 ring-[#00D9D9] brightness-125' : selected ? 'ring-2 ring-white' : 'ring-1 ring-[#0B5E5C]'}`}
                          style={{ left: clip.start * zoom, opacity: clip.disabled ? 0.35 : 1, width: Math.max(clip.duration * zoom, 12) }}
                          title={`${clip.name} · ${clip.duration.toFixed(2)}s · ${clip.speed}×${clip.reversed ? ' · reversed' : ''}${clip.frozen ? ' · frozen' : ''}${clip.groupId ? ' · grouped' : ''}${clip.isCompound ? ' · compound — double-click to open' : ''}${clip.disabled ? ' · deactivated (V)' : ''}`}
                        >
                          <span className="relative shrink-0 truncate px-1 pt-0.5 text-[11px] font-medium text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
                            {isAdjustment ? clip.name : `${clip.name}  ${formatTimecode(clip.duration, fps)}`}
                          </span>
                          {!isAdjustment && media?.thumbnail && (
                            <span className="pointer-events-none min-h-0 flex-1" style={{ backgroundImage: `url(${media.thumbnail})`, backgroundPosition: 'left center', backgroundRepeat: 'repeat-x', backgroundSize: 'auto 100%' }} aria-hidden="true" />
                          )}
                          {clip.type === 'audio' && media?.peaks && media.peaks.length > 0 && (
                            <span className="pointer-events-none absolute inset-x-1 bottom-0.5 flex h-5 items-end gap-px opacity-80" aria-hidden="true">
                              {media.peaks.map((pk, i) => (
                                <span key={i} className="w-0.5 shrink-0 bg-white/80" style={{ height: `${Math.max(8, Math.round(pk * 100))}%` }} />
                              ))}
                            </span>
                          )}
                          {clip.type === 'audio' && (clip.beatMarkers ?? []).map((t, i) => (
                            <span key={`beat-${i}`} data-testid="beat-marker" className="pointer-events-none absolute bottom-1 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#FFD34D] ring-1 ring-black/40" style={{ left: `${clip.duration > 0 ? (t / clip.duration) * 100 : 0}%` }} aria-hidden="true" />
                          ))}
                          {(project?.markers ?? []).filter((m) => m.clipId === clip.id).map((m) => (
                            <button key={m.id ?? `cm-${m.time}`} type="button" onClick={(e) => { e.stopPropagation(); setPlayhead(m.time); }} className="absolute top-0.5 h-2.5 w-2.5 -translate-x-1/2 rotate-45 rounded-[2px] bg-amber-400 ring-1 ring-black/40" style={{ left: `${clip.duration > 0 ? ((m.clipTime ?? 0) / clip.duration) * 100 : 0}%` }} title={`Clip marker: ${m.label} — click to jump`} aria-label={`Clip marker ${m.label}`} />
                          ))}
                          <span data-edge="start" className="absolute top-0 left-0 h-full w-2 cursor-ew-resize bg-white/30" title="Drag to trim start" />
                          <span data-edge="end" className="absolute top-0 right-0 h-full w-2 cursor-ew-resize bg-white/30" title="Drag to trim end" />
                        </div>
                      );
                    })}
                    {(track.segments ?? []).map((seg) => {
                      const selected = selectedSegmentId === seg.id;
                      const def = anyEffectDef(seg.effect.name);
                      const label = def?.name ?? seg.effect.name;
                      return (
                        <div
                          key={seg.id}
                          role="button"
                          tabIndex={0}
                          data-testid="effect-segment"
                          data-segment-id={seg.id}
                          data-segment-name={seg.effect.name}
                          onClick={(e) => { e.stopPropagation(); selectSegment(seg.id); }}
                          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); selectSegment(seg.id); setSegmentMenu({ segmentId: seg.id, x: e.clientX, y: e.clientY }); }}
                          onPointerDown={(e) => onSegmentPointerDown(e, seg.id, seg.start, seg.duration, track.locked)}
                          onPointerMove={onClipPointerMove}
                          onPointerUp={endDrag}
                          onKeyDown={(e) => { if (e.key === 'Delete' || e.key === 'Backspace') { e.stopPropagation(); deleteSelected(); } }}
                          className={`absolute top-2 bottom-2 flex cursor-grab flex-col overflow-hidden rounded-md text-xs select-none bg-[#7C3AED] ${selected ? 'ring-2 ring-[#00D9D9]' : 'ring-1 ring-[#5B21B6]'}`}
                          style={{ left: seg.start * zoom, width: Math.max(seg.duration * zoom, 12) }}
                          title={`${label}${seg.kind === 'tool' ? ' (tool)' : ''} · ${seg.start.toFixed(2)}s–${(seg.start + seg.duration).toFixed(2)}s · drag to move, drag edges to resize, Backspace to delete`}
                          aria-label={`${label} effect segment, ${seg.start.toFixed(2)} to ${(seg.start + seg.duration).toFixed(2)} seconds`}
                        >
                          <span className="relative shrink-0 truncate px-1 pt-0.5 text-[11px] font-medium text-white drop-shadow-[0_1px_1px_rgba(0_0_0_0.8)]">
                            {label} {formatTimecode(seg.duration, fps)}
                          </span>
                          <span data-edge="start" className="absolute top-0 left-0 h-full w-2 cursor-ew-resize bg-white/30" title="Drag to trim segment start" />
                          <span data-edge="end" className="absolute top-0 right-0 h-full w-2 cursor-ew-resize bg-white/30" title="Drag to trim segment end" />
                        </div>
                      );
                    })}
                    <span className="pointer-events-none absolute top-0 h-full w-0.5 bg-red-500/70" style={{ left: playhead * zoom }} />
                  </div>
                ))}
            {/* v1.0.35: caption cues as a timeline lane (model: project
                .captions with start/end/text). Click a cue to seek to
                it and open the Captions panel to edit; the cue under
                the playhead is highlighted. Editing stays in the
                Captions panel — no drag/trim here yet (honest limit,
                recorded in P17). */}
            {(project?.captions.length ?? 0) > 0 && (
              <div data-testid="captions-lane" data-track-lane="Captions" className="relative border-b border-[#2E2E2E]" style={{ height: 36 }}>
                {project!.captions.map((cue) => {
                  const active = playhead >= cue.start && playhead < cue.end;
                  return (
                    <button
                      key={cue.id}
                      type="button"
                      data-testid="caption-cue"
                      onClick={(e) => { e.stopPropagation(); setPlayhead(cue.start); setActiveTab('Captions'); }}
                      className={`absolute top-1.5 bottom-1.5 overflow-hidden rounded-md px-1 text-left text-[11px] text-white ${active ? 'bg-[#B45309] ring-2 ring-white' : 'bg-[#92400E] ring-1 ring-[#78350F] hover:brightness-125'}`}
                      style={{ left: cue.start * zoom, width: Math.max((cue.end - cue.start) * zoom, 12) }}
                      title={`${cue.text} · ${cue.start.toFixed(2)}s–${cue.end.toFixed(2)}s · click to seek and edit in Captions`}
                      aria-label={`Caption ${cue.start.toFixed(2)} to ${cue.end.toFixed(2)} seconds: ${cue.text}`}
                    >
                      <span className="block truncate">{cue.text}</span>
                    </button>
                  );
                })}
                <span className="pointer-events-none absolute top-0 h-full w-0.5 bg-red-500/70" style={{ left: playhead * zoom }} />
              </div>
            )}
            {!hasClips && (
              <div className="flex p-4">
                <div className="flex h-16 w-full items-center justify-start gap-3 rounded-xl border border-dashed border-[#3A3A3A] px-4 text-left text-sm text-zinc-400">
                  {/* Filmstrip icon (v1.0.2 D8) — inline here; icons.tsx is
                      outside this worker's file scope, move it there later. */}
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="M7 4v16M17 4v16M2 9h5M2 15h5M17 9h5M17 15h5" />
                  </svg>
                  <span>Drag material here and start to create</span>
                </div>
              </div>
            )}
            <span className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-red-500" style={{ left: playhead * zoom }} />
            {/* v1.0.17 (B-SNAP): the snap line — 1 px teal, full lane
                height, shown while a drag snaps to a target. Its
                exact CapCut look is ASSUMED (no source observed it —
                see B-SNAP.md). */}
            {snapLine !== null && (
              <span data-testid="snap-line" className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-[#00D9D9]" style={{ left: snapLine * zoom }} />
            )}
            {/* v1.0.17 (B-RIPPLE): the selected gap, highlighted on
                its row. */}
            {selectedGap &&
              rowTops.find((r) => r.track.id === selectedGap.trackId) && (
                <span
                  data-testid="selected-gap"
                  className="pointer-events-none absolute z-10 border border-dashed border-[#00D9D9] bg-[#00D9D9]/10"
                  style={{
                    height: rowTops.find((r) => r.track.id === selectedGap.trackId)!.height,
                    left: selectedGap.start * zoom,
                    top: rowTops.find((r) => r.track.id === selectedGap.trackId)!.top,
                    width: Math.max((selectedGap.end - selectedGap.start) * zoom, 2),
                  }}
                />
              )}
            {/* v1.0.17 (B-SELECT): the marquee box while dragging. */}
            {marquee && (
              <span
                data-testid="marquee"
                className="pointer-events-none absolute z-20 border border-[#00D9D9] bg-[#00D9D9]/10"
                style={{ height: marquee.y1 - marquee.y0, left: marquee.x0, top: marquee.y0, width: marquee.x1 - marquee.x0 }}
              />
            )}
          </div>
        </div>
      </div>
      {/* v1.0.17 (B-TRIM): the trim readout — edge delta + new length,
          floating next to the pointer while trimming. */}
      {trimReadout && (
        <div
          className="pointer-events-none fixed z-50 rounded bg-black/85 px-2 py-1 text-[11px] font-medium text-white shadow-lg"
          style={{ left: Math.min(trimReadout.x + 14, window.innerWidth - 120), top: trimReadout.y + 14 }}
        >
          {trimReadout.text}
        </div>
      )}
      <input ref={fileInputRef} type="file" accept="video/*,image/*,audio/*" className="hidden" aria-hidden="true" tabIndex={-1} onChange={onFilePicked} />
      {trackMenu && menuTrack && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setTrackMenu(null)} />
          <div
            role="menu"
            aria-label="Track options"
            className="fixed z-50 w-48 overflow-visible rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 text-xs text-zinc-100 shadow-2xl"
            style={{ left: Math.max(8, Math.min(trackMenu.x, window.innerWidth - 200)), maxHeight: 'calc(100vh - 16px)', top: Math.max(8, Math.min(trackMenu.y, window.innerHeight - 428)) }}
          >
            <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { setTrackProp(menuTrack.id, { hidden: !menuTrack.hidden }); setTrackMenu(null); }}>
              {menuTrack.hidden ? 'Show track' : 'Hide track'}
            </button>
            {/* v1.0.17 (B-TRACKS): Enable/Disable is the same action as
                Hide/Show (CapCut lists it separately). */}
            <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { setTrackProp(menuTrack.id, { hidden: !menuTrack.hidden }); setTrackMenu(null); }}>
              {menuTrack.hidden ? 'Enable track' : 'Disable track'}
            </button>
            <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { setTrackProp(menuTrack.id, { locked: !menuTrack.locked }); setTrackMenu(null); }}>
              {menuTrack.locked ? 'Unlock track' : 'Lock track'}
            </button>
            {/* Audio (submenu): Mute / Solo / Duck under voice
                (v1.0.34: ducking shipped in v1.0.33 — menu wired). */}
            {(menuTrack.kind === 'audio' || menuTrack.kind === 'video') && (
            <div className="relative" onMouseEnter={() => setSubMenu('track-audio')} onMouseLeave={() => setSubMenu(null)}>
              <button type="button" role="menuitem" aria-haspopup="menu" className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => setSubMenu(subMenu === 'track-audio' ? null : 'track-audio')}>
                Audio <span aria-hidden="true">›</span>
              </button>
              {subMenu === 'track-audio' && (
                <div role="menu" className="absolute bottom-0 left-full z-50 max-h-[70vh] w-44 overflow-y-auto rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 shadow-2xl">
                  <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { setTrackProp(menuTrack.id, { muted: !menuTrack.muted }); setTrackMenu(null); }}>
                    {menuTrack.muted ? 'Unmute track' : 'Mute track'}
                  </button>
                  <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { setTrackProp(menuTrack.id, { solo: !menuTrack.solo }); setTrackMenu(null); }}>
                    {menuTrack.solo ? 'Unsolo track' : 'Solo track'}
                  </button>
                  <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { setMixer({ ducking: !(project?.mixer?.ducking ?? false) }); setTrackMenu(null); }}>
                    {(project?.mixer?.ducking ?? false) ? '✓ Duck under voice' : 'Duck under voice'}
                  </button>
                </div>
              )}
            </div>
            )}
            {/* Order (submenu): move the track in the stack. */}
            <div className="relative" onMouseEnter={() => setSubMenu('track-order')} onMouseLeave={() => setSubMenu(null)}>
              <button type="button" role="menuitem" aria-haspopup="menu" className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => setSubMenu(subMenu === 'track-order' ? null : 'track-order')}>
                Order <span aria-hidden="true">›</span>
              </button>
              {subMenu === 'track-order' && (
                <div role="menu" className="absolute bottom-0 left-full z-50 max-h-[70vh] w-44 overflow-y-auto rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 shadow-2xl">
                  <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { moveTrack(menuTrack.id, 'forward'); setTrackMenu(null); }}>
                    Move track up
                  </button>
                  <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { moveTrack(menuTrack.id, 'back'); setTrackMenu(null); }}>
                    Move track down
                  </button>
                </div>
              )}
            </div>
            {/* Add track (submenu): above / below this track. */}
            <div className="relative" onMouseEnter={() => setSubMenu('track-add')} onMouseLeave={() => setSubMenu(null)}>
              <button type="button" role="menuitem" aria-haspopup="menu" className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => setSubMenu(subMenu === 'track-add' ? null : 'track-add')}>
                Add track <span aria-hidden="true">›</span>
              </button>
              {subMenu === 'track-add' && (
                <div role="menu" className="absolute bottom-0 left-full z-50 max-h-[70vh] w-44 overflow-y-auto rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 shadow-2xl">
                  {(['video', 'audio', 'text', 'sticker', 'effect', 'adjustment'] as const).map((kind) => (
                    <div key={kind}>
                      <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left capitalize hover:bg-[#2E2E2E]" onClick={() => { addTrackAt(kind, menuTrack.id, 'above'); setTrackMenu(null); }}>
                        {kind === 'sticker' ? 'Stickers' : kind === 'effect' ? 'Effects' : kind} track above
                      </button>
                      <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left capitalize hover:bg-[#2E2E2E]" onClick={() => { addTrackAt(kind, menuTrack.id, 'below'); setTrackMenu(null); }}>
                        {kind === 'sticker' ? 'Stickers' : kind === 'effect' ? 'Effects' : kind} track below
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* Volume row (B-TRACKS): same control as the header
                slider, for narrow rows. */}
            {(menuTrack.kind === 'audio' || menuTrack.kind === 'video') && (
            <div className="flex items-center gap-2 px-3 py-1.5">
              <span className="shrink-0 text-zinc-400">Volume</span>
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={menuTrack.volume}
                aria-label={`Volume for ${menuTrack.name}`}
                onPointerDown={() => snapshot()}
                onChange={(e) => setTrackProp(menuTrack.id, { volume: Number(e.target.value) }, false)}
                className="w-full accent-[#00D9D9]"
              />
              <span className="shrink-0 text-zinc-400">{Math.round(menuTrack.volume * 100)}%</span>
            </div>
            )}
            {(menuTrack.kind === 'audio' || menuTrack.kind === 'video') && (
            <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { setTrackProp(menuTrack.id, { solo: !menuTrack.solo }); setTrackMenu(null); }}>
              {menuTrack.solo ? 'Unsolo track' : 'Solo track'}
            </button>
            )}
            <button type="button" role="menuitem" disabled={menuTrack.clips.length === 0 && (menuTrack.segments?.length ?? 0) === 0} title={menuTrack.clips.length === 0 && (menuTrack.segments?.length ?? 0) === 0 ? 'This track is empty' : 'Export'} className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40" onClick={() => { openExportForTrack(menuTrack); setTrackMenu(null); }}>
              Export
            </button>
            <button
              type="button"
              role="menuitem"
              className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]"
              onClick={() => {
                const next = window.prompt('Rename track', menuTrack.name);
                if (next && next.trim()) setTrackProp(menuTrack.id, { name: next.trim().slice(0, 80) });
                setTrackMenu(null);
              }}
            >
              Rename track
            </button>
            {menuTrack.coverSrc && (
              <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { setTrackProp(menuTrack.id, { coverSrc: undefined }); setTrackMenu(null); }}>
                Clear cover
              </button>
            )}
            <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left text-red-300 hover:bg-[#2E2E2E]" onClick={() => { deleteTrack(menuTrack.id); setTrackMenu(null); }}>
              Delete track
            </button>
          </div>
        </>
      )}
      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={closeMenus} onContextMenu={(e) => { e.preventDefault(); closeMenus(); }} />
          <div
            ref={clipMenuRef}
            role="menu"
            aria-label="Clip context menu"
            className="fixed z-50 w-56 rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 text-xs text-zinc-100 shadow-2xl"
            style={{
              left: Math.max(8, Math.min(menu.x, window.innerWidth - 232)),
              maxHeight: 'calc(100vh - 16px)',
              overflowY: clipMenuHeight > window.innerHeight - 16 ? 'auto' : 'visible',
              top: Math.max(8, Math.min(menu.y, window.innerHeight - 8 - Math.min(clipMenuHeight || 560, window.innerHeight - 16))),
            }}
          >
            {/* CapCut order (R6): Split, Copy, Cut, Paste, Duplicate, Delete,
                Replace, Export project, Transcript-based editing, Separate
                audio, Split scene, Freeze, Crop, Flip ⌄, Overlay ⌄, Add overlay. */}
            {[
              { key: 'split', label: 'Split (Ctrl B)', disabled: false, run: () => splitAtPlayhead() },
              { key: 'copy', label: 'Copy (Ctrl C)', disabled: false, run: () => copySelected() },
              { key: 'cut', label: 'Cut (Ctrl X)', disabled: false, run: () => cutSelected() },
              { key: 'paste', label: 'Paste (Ctrl V)', disabled: !clipboard || clipboard.length === 0, disabledReason: 'Clipboard is empty', run: () => pasteClipboard() },
              { key: 'duplicate', label: 'Duplicate (Ctrl D)', disabled: false, run: () => duplicateSelected() },
              { key: 'delete', label: 'Delete (Backspace)', disabled: false, run: () => deleteSelected() },
              // v1.0.17 (B-RIPPLE): ripple delete — removes the clip
              // and pulls later clips on its track earlier.
              { key: 'rippleDelete', label: 'Ripple delete (Shift+Delete)', disabled: false, run: () => rippleDeleteSelected() },
              { key: 'replace', label: 'Replace (Choose File)', disabled: !(menuClip?.type === 'video' || menuClip?.type === 'audio' || menuClip?.type === 'image'), disabledReason: 'Only video, audio and image clips can be replaced with a file', run: () => pickFile('replace', menu.clipId) },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                title={item.disabled ? item.disabledReason : undefined}
                onClick={() => { item.run(); closeMenus(); }}
                className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40 disabled:hover:bg-transparent"
              >
                {item.label}
              </button>
            ))}
            <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { if (menuClip) { setExportRange({ end: menuClip.start + menuClip.duration, label: `Clip “${menuClip.name}”`, start: menuClip.start }); setExportTab('download'); setExportOpen(true); } closeMenus(); }} title="Export">
              Export
            </button>
            {[
              { key: 'transcript', label: 'Transcript-based editing', disabled: !clipOpGate(menuClip?.type).transcript, disabledReason: gateReason('Transcript-based editing', menuClip?.type), run: () => openTranscript() },
              {
                key: 'separate',
                label: 'Separate audio (Ctrl Shift S)',
                disabled: !(menuClip?.type === 'video' && !menuClip.audioDetached),
                disabledReason: menuClip?.type !== 'video' ? 'Only video clips have audio to separate' : 'Audio is already separated',
                run: () => detachAudio(),
              },
              { key: 'splitscene', label: 'Split scene', disabled: !clipOpGate(menuClip?.type).splitScene, disabledReason: gateReason('Split scene', menuClip?.type), run: () => openSplitScene() },
              { key: 'freeze', label: 'Freeze', disabled: !clipOpGate(menuClip?.type).freeze, disabledReason: gateReason('Freeze', menuClip?.type), run: () => freezeSelected() },
              { key: 'crop', label: 'Crop', disabled: !clipOpGate(menuClip?.type).crop, disabledReason: gateReason('Crop', menuClip?.type), run: () => openCrop() },
              { key: 'reverse', label: menuClip?.reversed ? 'Un-reverse' : 'Reverse', disabled: !clipOpGate(menuClip?.type).reverse, disabledReason: gateReason('Reverse', menuClip?.type), run: () => reverseSelected() },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                title={item.disabled ? item.disabledReason : undefined}
                onClick={() => { item.run(); closeMenus(); }}
                className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40 disabled:hover:bg-transparent"
              >
                {item.label}
              </button>
            ))}
            {/* Flip (submenu) */}
            <div className="relative" onMouseEnter={() => setSubMenu('flip')} onMouseLeave={() => setSubMenu(null)}>
              <button type="button" role="menuitem" aria-haspopup="menu" disabled={!clipOpGate(menuClip?.type).flip} title={!clipOpGate(menuClip?.type).flip ? gateReason('Flip', menuClip?.type) : undefined} className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40 disabled:hover:bg-transparent" onClick={() => setSubMenu(subMenu === 'flip' ? null : 'flip')}>
                Flip <span aria-hidden="true">›</span>
              </button>
              {subMenu === 'flip' && clipOpGate(menuClip?.type).flip && (
                <div role="menu" className={`absolute bottom-0 ${menu.x > window.innerWidth - 480 ? 'right-full' : 'left-full'} z-50 w-40 overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 shadow-2xl`}>
                  <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { flipSelected(false); closeMenus(); }}>
                    Horizontal
                  </button>
                  <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { flipSelected(true); closeMenus(); }}>
                    Vertical
                  </button>
                </div>
              )}
            </div>
            {/* Overlay (submenu) */}
            <div className="relative" onMouseEnter={() => setSubMenu('overlay')} onMouseLeave={() => setSubMenu(null)}>
              <button type="button" role="menuitem" aria-haspopup="menu" className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => setSubMenu(subMenu === 'overlay' ? null : 'overlay')}>
                Overlay <span aria-hidden="true">›</span>
              </button>
              {subMenu === 'overlay' && (
                <div role="menu" className={`absolute bottom-0 ${menu.x > window.innerWidth - 480 ? 'right-full' : 'left-full'} z-50 w-48 overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 shadow-2xl`}>
                  <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { pickFile('overlay', menu.clipId); closeMenus(); }}>
                    Add overlay (Choose File)
                  </button>
                </div>
              )}
            </div>
            {/* v1.0.17 (B-LINK/B-GROUP): Arrange — link/unlink, group,
                ungroup, compound. Submenus open UPWARD (bottom-0):
                these menus live in the timeline at the bottom of the
                screen, so a downward submenu (top-0) fell below the
                viewport fold and its items could not be clicked at all
                (CF-201). */}
            <div className="relative" onMouseEnter={() => setSubMenu('arrange')} onMouseLeave={() => setSubMenu(null)}>
              <button type="button" role="menuitem" aria-haspopup="menu" className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => setSubMenu(subMenu === 'arrange' ? null : 'arrange')}>
                Arrange <span aria-hidden="true">›</span>
              </button>
              {subMenu === 'arrange' && (
                <div role="menu" className={`absolute bottom-0 ${menu.x > window.innerWidth - 480 ? 'right-full' : 'left-full'} z-50 w-52 overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 shadow-2xl`}>
                  {menuClip && (menuClip.linkedClipId || menuClip.linkedToClipId) && menuClip.linked !== false ? (
                    <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { unlinkClip(menu.clipId); closeMenus(); }}>
                      Unlink
                    </button>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={menuClip?.trackId === tracks.find((t) => t.kind === 'video')?.id}
                      title={menuClip?.trackId === tracks.find((t) => t.kind === 'video')?.id ? 'Main-track clips are the link target' : undefined}
                      className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40 disabled:hover:bg-transparent"
                      onClick={() => { linkClipToBelow(menu.clipId); closeMenus(); }}
                    >
                      Link to clip below
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={selectedClipIds.length < 2}
                    title={selectedClipIds.length < 2 ? 'Select 2 or more clips to group' : undefined}
                    className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40 disabled:hover:bg-transparent"
                    onClick={() => { groupSelected(); closeMenus(); }}
                  >
                    Group (Ctrl+G)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!selectedClipIds.some((id) => findClip(project!, id)?.clip.groupId)}
                    title="Ungroup the selected clips"
                    className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40 disabled:hover:bg-transparent"
                    onClick={() => { ungroupSelected(); closeMenus(); }}
                  >
                    Ungroup (Ctrl+Shift+G)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={selectedClipIds.length < 2}
                    title={selectedClipIds.length < 2 ? 'Select 2 or more clips to make a compound' : undefined}
                    className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40 disabled:hover:bg-transparent"
                    onClick={() => { makeCompoundSelected(); closeMenus(); }}
                  >
                    Create compound clip
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!selectedClipIds.some((id) => findClip(project!, id)?.clip.isCompound)}
                    title="Break the compound back into its clips (Alt+Shift+G)"
                    className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40 disabled:hover:bg-transparent"
                    onClick={() => { breakApartSelected(); closeMenus(); }}
                  >
                    Undo compound clip (Alt+Shift+G)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!menuClip?.isCompound}
                    title="Open the compound in its own timeline tab (double-click works too)"
                    className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40 disabled:hover:bg-transparent"
                    onClick={() => { if (menuClip) openCompound(menuClip.id); closeMenus(); }}
                  >
                    Open compound
                  </button>
                </div>
              )}
            </div>
            <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => { pickFile('overlay', menu.clipId); closeMenus(); }}>
              Add overlay (Choose File)
            </button>
          </div>
        </>
      )}
      {/* v1.0.17 (B-RIPPLE): empty-lane right-click menu — Paste here /
          Close Gap / Add marker / Add track. */}
      {laneMenu && laneMenuTrack && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setLaneMenu(null)} onContextMenu={(e) => { e.preventDefault(); setLaneMenu(null); }} />
          <div
            role="menu"
            aria-label="Lane options"
            className="fixed z-50 w-48 overflow-visible rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 text-xs text-zinc-100 shadow-2xl"
            style={{ left: Math.max(8, Math.min(laneMenu.x, window.innerWidth - 200)), maxHeight: 'calc(100vh - 16px)', top: Math.max(8, Math.min(laneMenu.y, window.innerHeight - 288)) }}
          >
            <button
              type="button"
              role="menuitem"
              disabled={!clipboard || clipboard.length === 0}
              title={!clipboard || clipboard.length === 0 ? 'Clipboard is empty' : undefined}
              className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40 disabled:hover:bg-transparent"
              onClick={() => {
                pasteClipboardAt(laneMenu.trackId, laneMenu.time);
                setLaneMenu(null);
              }}
            >
              Paste here (Ctrl+V)
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!laneMenuGap}
              title={!laneMenuGap ? 'No gap at this point' : undefined}
              className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E] disabled:opacity-40 disabled:hover:bg-transparent"
              onClick={() => {
                closeGapAt(laneMenu.trackId, laneMenu.time);
                setLaneMenu(null);
              }}
            >
              Close gap
            </button>
            <button
              type="button"
              role="menuitem"
              className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]"
              onClick={() => {
                addMarkerAt(laneMenu.time);
                setLaneMenu(null);
              }}
            >
              Add marker here
            </button>
            <div className="relative" onMouseEnter={() => setSubMenu('lane-add')} onMouseLeave={() => setSubMenu(null)}>
              <button type="button" role="menuitem" aria-haspopup="menu" className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[#2E2E2E]" onClick={() => setSubMenu(subMenu === 'lane-add' ? null : 'lane-add')}>
                Add track <span aria-hidden="true">›</span>
              </button>
              {subMenu === 'lane-add' && (
                <div role="menu" className="absolute bottom-0 left-full z-50 max-h-[70vh] w-44 overflow-y-auto rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 shadow-2xl">
                  {(['video', 'audio', 'text', 'sticker', 'effect', 'adjustment'] as const).map((kind) => (
                    <div key={kind}>
                      <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left capitalize hover:bg-[#2E2E2E]" onClick={() => { addTrackAt(kind, laneMenu.trackId, 'above'); setLaneMenu(null); }}>
                        {kind === 'sticker' ? 'Stickers' : kind === 'effect' ? 'Effects' : kind} track above
                      </button>
                      <button type="button" role="menuitem" className="block w-full px-3 py-1.5 text-left capitalize hover:bg-[#2E2E2E]" onClick={() => { addTrackAt(kind, laneMenu.trackId, 'below'); setLaneMenu(null); }}>
                        {kind === 'sticker' ? 'Stickers' : kind === 'effect' ? 'Effects' : kind} track below
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
      {/* v1.0.17 (B-MARKER): marker right-click menu. */}
      {markerMenu && markerMenuMarker && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMarkerMenu(null)} onContextMenu={(e) => { e.preventDefault(); setMarkerMenu(null); }} />
          <div
            role="menu"
            aria-label="Marker options"
            className="fixed z-50 w-44 overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 text-xs text-zinc-100 shadow-2xl"
            style={{ left: Math.min(markerMenu.x, window.innerWidth - 180), top: Math.min(markerMenu.y, window.innerHeight - 160) }}
          >
            <button
              type="button"
              role="menuitem"
              className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]"
              onClick={() => {
                const next = window.prompt('Rename marker', markerMenuMarker.label);
                if (next && next.trim()) renameMarker(markerMenu.key, next.trim());
                setMarkerMenu(null);
              }}
            >
              Rename marker
            </button>
            <button
              type="button"
              role="menuitem"
              className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]"
              onClick={() => {
                cycleMarkerColor(markerMenu.key);
                setMarkerMenu(null);
              }}
            >
              Change colour
            </button>
            <button
              type="button"
              role="menuitem"
              className="block w-full px-3 py-1.5 text-left text-red-300 hover:bg-[#2E2E2E]"
              onClick={() => {
                deleteMarker(markerMenu.key);
                setMarkerMenu(null);
              }}
            >
              Delete marker
            </button>
          </div>
        </>
      )}
      {/* v1.0.17 (B-SEGLINK): segment right-click menu. */}
      {segmentMenu && segmentMenuSeg && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setSegmentMenu(null)} onContextMenu={(e) => { e.preventDefault(); setSegmentMenu(null); }} />
          <div
            role="menu"
            aria-label="Segment options"
            className="fixed z-50 w-48 overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] py-1 text-xs text-zinc-100 shadow-2xl"
            style={{ left: Math.min(segmentMenu.x, window.innerWidth - 200), top: Math.min(segmentMenu.y, window.innerHeight - 160) }}
          >
            {segmentMenuSeg.linked === false ? (
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]"
                onClick={() => {
                  setSegmentLinked(segmentMenuSeg.id, true);
                  setSegmentMenu(null);
                }}
              >
                Link to clip
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-1.5 text-left hover:bg-[#2E2E2E]"
                onClick={() => {
                  setSegmentLinked(segmentMenuSeg.id, false);
                  setSegmentMenu(null);
                }}
              >
                Unlink from clip
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              className="block w-full px-3 py-1.5 text-left text-red-300 hover:bg-[#2E2E2E]"
              onClick={() => {
                deleteSelected();
                setSegmentMenu(null);
              }}
            >
              Delete segment
            </button>
          </div>
        </>
      )}
      {/* v1.0.35 Create from reference: pick existing media, upload a
          reference file, or start from a template — each creates real
          timeline content (not just a tab switch). */}
      {referenceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Create from reference" onClick={() => setReferenceOpen(false)}>
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#3D3D3D] bg-[#0A0A0A] p-5 text-zinc-100" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Create from reference</h2>
              <button type="button" onClick={() => setReferenceOpen(false)} className="rounded-md border border-zinc-700 px-2 py-1 text-xs" aria-label="Close create from reference">✕ Close</button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">Pick a reference and Vexora builds from it: media becomes a clip on the timeline, a template becomes the project’s timeline.</p>
            <input ref={referenceInputRef} type="file" accept="video/*,image/*,audio/*" className="hidden" aria-hidden="true" tabIndex={-1} onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const item = await importFile(file);
              if (!item) return;
              addMediaItem(item);
              addMediaToTimeline(item.id);
              setReferenceOpen(false);
            }} />
            <button type="button" onClick={() => referenceInputRef.current?.click()} className="mt-3 w-full rounded-lg bg-[#00D9D9] px-4 py-2 text-sm font-semibold text-[#062A2A]">
              Upload reference file…
            </button>
            <h3 className="mt-4 text-sm font-semibold">Your media</h3>
            {(project?.media ?? []).length === 0 ? (
              <p className="mt-1 text-xs text-zinc-500">No media in this project yet — upload a reference file above.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {(project?.media ?? []).slice(0, 12).map((m) => (
                  <li key={m.id} className="flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs">
                    {m.thumbnail ? <img src={m.thumbnail} alt="" className="h-8 w-12 shrink-0 rounded object-cover" /> : <span className="flex h-8 w-12 shrink-0 items-center justify-center rounded bg-zinc-800 text-[10px] uppercase">{m.kind}</span>}
                    <span className="min-w-0 flex-1 truncate">{m.name}</span>
                    <button type="button" onClick={() => { addMediaToTimeline(m.id); setReferenceOpen(false); }} className="shrink-0 rounded border border-zinc-700 px-2 py-1 hover:border-[#00D9D9]">Add as clip</button>
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mt-4 text-sm font-semibold">Templates</h3>
            <input value={referenceQuery} onChange={(e) => setReferenceQuery(e.target.value)} placeholder="Search templates…" aria-label="Search reference templates" className="mt-2 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm" />
            <ul className="mt-2 space-y-1.5">
              {TEMPLATE_CATALOG.filter((t) => !referenceQuery || t.name.toLowerCase().includes(referenceQuery.toLowerCase())).slice(0, 12).map((t) => (
                <li key={t.id} className="flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{t.name}</span>
                    <span className="block text-[11px] text-zinc-500">{t.category} · {t.duration}s · {t.ratio}</span>
                  </span>
                  <button type="button" onClick={() => {
                    if (hasClips && !window.confirm(`Use “${t.name}” as the reference? It replaces the current timeline clips.`)) return;
                    useTemplate(t.id);
                    setReferenceOpen(false);
                  }} className="shrink-0 rounded border border-zinc-700 px-2 py-1 hover:border-[#00D9D9]">Use template</button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {/* v1.0.33 (Markers window): every marker in one list — project
          markers and clip markers — with seek / rename / delete, and
          add-marker / add-clip-marker actions. */}
      {markersOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Markers" onClick={() => setMarkersOpen(false)}>
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-xl border border-[#3D3D3D] bg-[#0A0A0A] p-5 text-zinc-100" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Markers ({markers.length})</h2>
              <button type="button" onClick={() => setMarkersOpen(false)} className="rounded-md border border-zinc-700 px-2 py-1 text-xs" aria-label="Close markers">
                ✕ Close
              </button>
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={toggleMarkerAtPlayhead} className="flex-1 rounded-md border border-zinc-700 px-2 py-1.5 text-xs">
                Add marker at playhead (M)
              </button>
              <button type="button" onClick={addClipMarker} disabled={!selectedClip} className="flex-1 rounded-md border border-zinc-700 px-2 py-1.5 text-xs disabled:opacity-40" title="Add a marker bound to the selected clip — it follows the clip">
                Add clip marker
              </button>
            </div>
            {markers.length === 0 && (
              <p className="mt-4 text-xs leading-relaxed text-zinc-500">
                No markers yet. Press M to drop one at the playhead, or add a clip marker to pin a note to the selected clip.
              </p>
            )}
            <ul className="mt-3 space-y-2">
              {[...markers].sort((a, b) => a.time - b.time).map((m) => {
                const key = m.id ?? `t${m.time}-${m.label}`;
                const clipName = m.clipId ? project?.tracks.flatMap((t) => t.clips).find((c) => c.id === m.clipId)?.name : undefined;
                return (
                  <li key={key} className="flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs">
                    <span className="h-2.5 w-2.5 shrink-0 rotate-45 rounded-[2px]" style={{ backgroundColor: m.color }} aria-hidden="true" />
                    <button type="button" onClick={() => { setPlayhead(m.time); }} className="min-w-0 flex-1 text-left" title="Seek to this marker">
                      <span className="block truncate font-medium">{m.label}</span>
                      <span className="block font-mono text-[11px] text-zinc-500">
                        {m.time.toFixed(2)}s{clipName ? ` · on clip “${clipName}”` : ''}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { const next = window.prompt('Rename marker', m.label); if (next && next.trim()) renameMarker(key, next.trim()); }}
                      className="rounded border border-zinc-700 px-1.5 py-0.5 text-[11px]"
                      aria-label={`Rename marker ${m.label}`}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMarker(key)}
                      className="rounded border border-zinc-700 px-1.5 py-0.5 text-[11px] text-red-300"
                      aria-label={`Delete marker ${m.label}`}
                    >
                      Delete
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
              Markers jump with Shift+M / Ctrl+Shift+M. Clip markers move with their clip; project markers stay at their time.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
