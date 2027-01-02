import { create } from 'zustand';
import {
  defaultAdjustment,
  migrateProject,
  newId,
  parseProject,
  resolutionForRatio,
  SAMPLE_PROJECT,
  type Adjustment,
  type AnimationKind,
  type AspectRatio,
  type Clip,
  type ClipBackground,
  type ClipMask,
  type ClipTransition,
  type Keyframe,
  type LayoutMode,
  type Lut,
  type MediaItem,
  type Track,
  type TrackKind,
  type VidoraProject,
} from '../schema/project';
import { findFirstContentTime, importFile } from '../lib/media';
import { addKeyframe, removeKeyframe, updateKeyframe } from '../lib/keyframes';
import { anyEffectDef, defaultEffectParams, toolEffectDef } from '../lib/effects';
import { BUILTIN_LUTS, parseCube } from '../lib/lut';
import { lutExtension, parse3dl } from '../lib/lutImport';
import { DEFAULT_SHORTCUTS, loadShortcuts, saveShortcuts, type ShortcutAction } from '../lib/shortcuts';
import { canShowEffects } from '../lib/panelDrag';
import {
  allClipIds,
  addClipToAudioTrack,
  addClipToStickerTrack,
  addClipToTextTrack,
  addClipToVideoTrack,
  addEffectSegment as addEffectSegmentOp,
  clipSourceLength,
  closeGap as closeGapOp,
  closeGapsOnMainTrack,
  deleteClips,
  deleteSegment as deleteSegmentOp,
  detachAudio,
  duplicateClip,
  durationAtSpeed,
  editPoints,
  findClip,
  findSegment,
  groupClips,
  linkedSetFor,
  mainTrack,
  makeCompound,
  breakApartCompound,
  compoundInnerDuration,
  compoundInnerTracks,
  moveClips,
  moveSegment as moveSegmentOp,
  moveTrack as moveTrackOp,
  projectDuration,
  rippleDeleteClip,
  SEGMENT_DEFAULT_DURATION,
  SEGMENT_MIN_DURATION,
  speedForDuration,
  splitAllAtPlayhead as splitAllAtPlayheadOp,
  splitClipAt,
  splitClipAtTimes,
  syncClipMarkerTimes,
  trimClip,
  trimSegment as trimSegmentOp,
  trimToPlayhead as trimToPlayheadOp,
  ungroupClips,
  updateClip,
  updateSegment as updateSegmentOp,
} from '../lib/timeline';
import { defaultTextStyle, type TextStyle } from '../schema/project';
import { TEXT_STYLE_PRESETS } from '../lib/text';
import { GIPHY_GIFS, shapeSvg, stickerById } from '../lib/stickers';
import { backgroundDef } from '../lib/backgrounds';
import { applyTemplate, applyTemplateWithSlots } from '../lib/templates';
import { addComment, mergeComments, setCommentResolved } from '../lib/collab';
import { parseBundle, relinkMedia } from '../lib/cloudBackup';
import { normalizeGain } from '../lib/audio';
import { loadLocale, saveLocale, type Locale } from '../lib/i18n';
import {
  parseCaptionFile,
  removeFillerWords as removeFillerWordsFromCues,
  retimeWords,
  serializeSrt,
  serializeVtt,
  splitCue,
  transcriptToCues,
  wordsToCues,
  type RecognisedWord,
} from '../lib/captions';
import { setCacheLimit as applyCacheLimit } from '../lib/mediaCache';
import {
  listVersions,
  moveToTrash,
  permanentlyDeleteFromTrash,
  purgeExpiredTrash,
  restoreFromTrash,
  restoreVersion,
  snapshotProject,
  type TrashEntry,
} from '../lib/projectTrash';

/**
 * Phase 1 store (Zustand). Command pattern is real now: every project
 * mutation pushes the previous document onto the undo stack. Autosave
 * runs every 3 s while dirty; crash recovery restores the newest autosave.
 */

export const LEFT_TABS = [
  'Media',
  'Audio',
  'Text',
  'Stickers',
  'Effects',
  'Transitions',
  'Captions',
  'Filters',
  'Adjustment',
  'Templates',
  'AI avatar',
] as const;
export type LeftTab = (typeof LEFT_TABS)[number];

export type View = 'dashboard' | 'editor';

const PROJECTS_KEY = 'vidora.projects.v1';
const LAST_OPEN_KEY = 'vidora.lastOpen.v1';
const autosaveKey = (id: string) => `vidora.autosave.${id}`;

function readProjects(): VidoraProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [structuredClone(SAMPLE_PROJECT)];
    const parsed = JSON.parse(raw) as unknown[];
    const projects = parsed.map((p) => migrateProject(p));
    return projects.length > 0 ? projects : [structuredClone(SAMPLE_PROJECT)];
  } catch {
    return [structuredClone(SAMPLE_PROJECT)];
  }
}

function writeProjects(projects: VidoraProject[]): void {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // Storage full / unavailable: autosave still keeps the open project.
  }
}

function readAutosave(id: string): VidoraProject | null {
  try {
    const raw = localStorage.getItem(autosaveKey(id));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { project: unknown; savedAt: string };
    return migrateProject(parsed.project);
  } catch {
    return null;
  }
}

/** On load: if an autosave is newer than the saved project, recover it. */
function loadWithRecovery(): { projects: VidoraProject[]; recovered: string | null } {
  const projects = readProjects();
  let recovered: string | null = null;
  const merged = projects.map((p) => {
    const auto = readAutosave(p.id);
    if (auto && new Date(auto.updatedAt).getTime() > new Date(p.updatedAt).getTime()) {
      recovered = `Recovered unsaved changes for "${p.name}" from autosave.`;
      return auto;
    }
    return p;
  });
  if (recovered) writeProjects(merged);
  return { projects: merged, recovered };
}

const initial = loadWithRecovery();

/** Base clip for Phase 3 text/sticker/drawing clips (3s at the playhead by default). */
function baseClip(type: Clip['type'], name: string, duration: number, start: number): Clip {
  return {
    adjustment: defaultAdjustment(),
    animationIn: { duration: 0.5, kind: 'none' },
    animationLoop: { duration: 2, kind: 'none' },
    animationOut: { duration: 0.5, kind: 'none' },
    audioDetached: false,
    audioRole: 'music',
    background: { color: '#000000', gradient: 'linear-gradient(135deg, #7C3AED 0%, #06B6D4 100%)', type: 'blur' },
    chromaKey: { color: '#00FF00', enabled: false, smoothness: 0.2, tolerance: 0.3 },
    duration,
    disabled: false,
    effects: [],
    eq: { high: 0, low: 0, mid: 0 },
    fadeIn: 0,
    fadeOut: 0,
    fit: 'fit',
    flipH: false,
    flipV: false,
    frozen: false,
    removeFlicker: false,
    id: newId('clip'),
    isCompound: false,
    keyframes: [],
    layoutMode: 'full',
    layoutSlot: 0,
    name,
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
    // BUG-CF-169: only real timed media gets a source length. Free
    // clips (text, sticker, image, adjustment) have no source to run
    // out of — baking their creation length here would cap later trims
    // at that length, so a sticker could never be stretched past the
    // 3 s it was added with. Callers that add real media overwrite
    // this with the true media duration right after baseClip.
    ...(type === 'video' || type === 'audio' ? { sourceDuration: duration } : {}),
    sourceStart: 0,
    speed: 1,
    speedCurve: 'none',
    start: Math.max(0, start),
    trackId: '',
    type,
    voice: 'none',
    volume: 1,
  };
}

/** Append a clip to the first unlocked text track (creating one if needed). */
interface ProjectState {
  activeTab: LeftTab;
  aspectRatio: AspectRatio;
  clipboard: Clip[] | null;
  customRatio: { height: number; width: number };
  dirty: boolean;
  exportOpen: boolean;
  /** Phase 8 (L-SHARE): fullscreen presentation playback (no editing UI). */
  presentMode: boolean;
  lastSavedAt: string | null;
  magnetic: boolean;
  /** CapCut-fix (Q2): Details "Arrange layers" toggle — when off, clips
   * cannot be dragged between tracks (layer order is locked). */
  arrangeLayers: boolean;
  maskEditing: boolean;
  playhead: number;
  playing: boolean;
  /** v1.0.25 (J-VOICEOVER, P10-MATCH): CapCut's "Mute project" —
   * transient, recording-session only. While true the preview zeroes
   * project audio gain and TTS; project data is never touched. */
  voiceoverMuteProject: boolean;
  setVoiceoverMuteProject: (v: boolean) => void;
  /** CapCut-fix (W1): preview axis guide (S) and the active preview tool (V move / H hand). */
  previewAxis: boolean;
  previewTool: 'move' | 'hand';
  /** v1.0.37 (v20 frames 009-013): media item being previewed from
   * the Media panel before it is added — preview header reads
   * "Previewing — video" (kind) instead of "Player-Timeline 01".
   * Cleared when the item is added to the timeline. Transient. */
  previewingMediaId: string | null;
  setPreviewingMediaId: (id: string | null) => void;
  project: VidoraProject | null;
  projects: VidoraProject[];
  recoveredNotice: string | null;
  redoStack: string[];
  ripple: boolean;
  selectedClipIds: string[];
  /** v1.0.17 (B-SELECT): the anchor clip of a Shift+click range. */
  selectionAnchorId: string | null;
  /** v1.0.17 (B-RIPPLE): the selected empty gap on a track, if any. */
  selectedGap: { end: number; start: number; trackId: string } | null;
  selectedTrackId: string | null;
  /** v1.0.16 (GAP-02/03): the selected effect/filter segment, if any.
   * Segment selection is exclusive with clip selection: selecting a
   * segment clears selectedClipIds and vice versa. */
  selectedSegmentId: string | null;
  shortcuts: Record<ShortcutAction, string>;
  shortcutsOpen: boolean;
  theme: 'dark' | 'light';
  // Phase 9 — settings, locale, onboarding (Section M)
  locale: Locale;
  settingsOpen: boolean;
  showTaskBar: boolean;
  showSidebar: boolean;
  inputPreference: 'default' | 'left-handed';
  /** v1.0.33 (Settings rebuild — CapCut General/Performance/Project):
   * every option below is persisted and takes effect (see each
   * setter). Defaults match CapCut's: Quality preview, proxy off at
   * 540p, hardware accel on, auto-render on, 3 s autosave, 30 fps,
   * 1080p, 200-entry cache. */
  previewQuality: 'quality' | 'performance';
  proxyEnabled: boolean;
  proxyResolution: 540 | 720 | 1080;
  hardwareEncoding: boolean;
  hardwareDecoding: boolean;
  autoRender: boolean;
  autosaveIntervalSec: number;
  defaultFrameRate: number;
  defaultResolution: '720p' | '1080p' | '4K';
  cacheLimit: number;
  /** v1.0.33 (timeline range — I/O, Shift+X, Alt+X): the in/out range
   * on the ruler. Null = no point set. Not stored in the project. */
  inPoint: number | null;
  outPoint: number | null;
  /** v1.0.34 (P16): J/K/L shuttle rate (0 = stopped, ±1/±2/±4). */
  shuttleRate: number;
  /** v1.0.34: A select mode / B split mode (CapCut tool modes). */
  timelineTool: 'select' | 'split';
  /** v1.0.34: Alt+K show/hide keyframe panel. */
  keyframesPanelOpen: boolean;
  /** v1.0.34: Ctrl+R / Shift+B ask the inspector to open a rail. */
  inspectorRequest: { nonce: number; rail: string } | null;
  /** v1.0.34 (compound tabs): open compound tabs, innermost last.
   * While non-empty, project.tracks are the innermost compound's
   * inner tracks; the parent timeline lives here and autosave
   * reconstructs the full project (see reconstructProject). */
  compoundStack: { clipId: string; name: string; parentPlayhead: number; parentSelected: string[]; parentTracks: Track[] }[];
  /** v1.0.34: Ctrl+Shift+C copied clip attributes. */
  attributeClipboard: Partial<Clip> | null;
  /** v1.0.34 (Settings → Performance): audio buffer size in frames;
   * consumed by the AudioContext latencyHint + voiceover recorder. */
  audioBufferSize: number;
  undoStack: string[];
  view: View;
  zoom: number;
  // Phase 3 — drawing / tracking modes (read by PreviewArea)
  drawMode: boolean;
  drawColor: string;
  drawWidth: number;
  trackingMode: boolean;
  /** CapCut-fix (O3): which AI tool the floating AI-tools overlay is open on (null = closed). */
  aiToolsOverlay: string | null;
  /** CapCut-fix (V1): which Export panel section the Export menu opened (download / review / present / social). */
  exportTab: 'download' | 'review' | 'present' | 'social';
  /** v1.0.35 (G11): single-clip / track range export — when set, the
   * Download panel exports only this span of the timeline. */
  exportRange: { end: number; label: string; start: number } | null;
  setExportRange: (range: { end: number; label: string; start: number } | null) => void;
  // dashboard / projects
  createProject: (name?: string) => void;
  /** v1.0.50: soft-delete — project Trash mein jata hai (30 din), Undo toast ke saath. */
  deleteProject: (id: string) => void;
  archiveProject: (id: string) => void;
  trash: TrashEntry[];
  /** Undo toast for reversible routine actions (delete/archive). */
  undoToast: { label: string; projectId: string } | null;
  dismissUndoToast: () => void;
  undoTrash: () => void;
  restoreProject: (id: string) => void;
  permanentlyDeleteProject: (id: string) => void;
  /** Restore a saved version as the new current version. */
  restoreProjectVersion: (id: string, versionAt: string) => boolean;
  duplicateProject: (id: string) => void;
  openDashboard: () => void;
  openProject: (project: VidoraProject) => void;
  renameProject: (id: string, name: string) => void;
  /** CapCut-fix (Q2): project settings from the Details "Modify" dialog. */
  updateProjectSettings: (patch: { fps?: number; name?: string; resolution?: { height: number; width: number } }) => void;
  setArrangeLayers: (v: boolean) => void;
  /** CapCut-fix (Q-Background): apply one background to every video/image clip. */
  applyBackgroundToAll: (background: ClipBackground) => void;
  // editing
  addMediaFiles: (files: FileList | File[], folderId?: string) => Promise<void>;
  addMediaToTimeline: (mediaId: string, atTime?: number) => void;
  addTrack: (kind: TrackKind) => void;
  copySelected: () => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  freezeSelected: () => void;
  moveSelected: (newStart: number, trackId?: string) => void;
  /** v1.0.12 (BUG-CF-047): transient canvas-drag position update — no
   *  undo entry per pointer-move (the drag snapshots once at its start,
   *  exactly like the timeline's moveSelected). */
  moveSelectedClipPosition: (positionX: number, positionY: number) => void;
  pasteClipboard: () => void;
  /** v1.0.17 (B-RIPPLE): paste the clipboard at a time on a track
   * (empty-lane menu "Paste here") — the clips keep their relative
   * offsets, the first one lands at `time`. */
  pasteClipboardAt: (trackId: string, time: number) => void;
  reverseSelected: () => void;
  selectClip: (clipId: string | null, additive?: boolean, alone?: boolean) => void;
  selectAllClips: () => void;
  /** v1.0.17 (B-SELECT): Shift+click range-select — every clip on the
   * anchor's track between the anchor and `clipId` (time order). */
  selectRange: (anchorId: string, clipId: string) => void;
  /** v1.0.17 (B-SELECT): box-marquee select — the clips the marquee
   * box touched (additive = Shift). */
  selectBox: (clipIds: string[], additive: boolean) => void;
  /** v1.0.17 (B-RIPPLE): select the empty gap [start, end) on a track. */
  selectGap: (trackId: string, start: number, end: number) => void;
  /** v1.0.17 (B-SELECT): clear clip, segment, gap and anchor selection. */
  clearSelection: () => void;
  selectTrack: (trackId: string | null) => void;
  setClipSpeed: (speed: number) => void;
  setClipDuration: (seconds: number) => void;
  setMagnetic: (v: boolean) => void;
  /** v1.0.17 (B-MAGNET): the main-track magnet — while ON, the first
   * video track is always packed from 0 (no gaps). Default ON. */
  mainTrackMagnet: boolean;
  setMainTrackMagnet: (v: boolean) => void;
  /** v1.0.17 (B-LINK): linked clips/segments follow their leader.
   * Default ON; `~` toggles. */
  linkage: boolean;
  setLinkage: (v: boolean) => void;
  setPreviewAxis: (v: boolean) => void;
  setPreviewTool: (v: 'move' | 'hand') => void;
  setPlayhead: (t: number) => void;
  setPlaying: (v: boolean) => void;
  setRipple: (v: boolean) => void;
  /** v1.0.17 (B-RIPPLE): ripple-delete the selection (Shift+Delete). */
  rippleDeleteSelected: () => void;
  /** v1.0.17 (B-RIPPLE): close the gap at `time` on `trackId`. */
  closeGapAt: (trackId: string, time: number) => void;
  /** v1.0.17 (B-MAGNET): pack the first video track now (no undo
   * entry unless `pushUndo` — the magnet toggle passes true). */
  packMainTrack: (pushUndo?: boolean) => void;
  /** v1.0.17 (B-SPLIT): Q/W — ripple-trim the selected (or
   * main-track) clip to the playhead. */
  trimToPlayhead: (edge: 'start' | 'end') => void;
  /** v1.0.17 (B-SPLIT): split every clip the playhead crosses. */
  splitAllAtPlayhead: () => void;
  /** v1.0.17 (B-GROUP): group / ungroup / compound the selection. */
  groupSelected: () => void;
  ungroupSelected: () => void;
  makeCompoundSelected: () => void;
  /** v1.0.34 (compound tabs): open/break/close compounds. */
  openCompound: (clipId: string) => void;
  closeCompound: () => void;
  breakApartSelected: () => void;
  /** v1.0.34 (P16 shortcuts): shuttle, tool modes, adjacent select,
   * activate/deactivate, volume step, copy/paste attributes. */
  shuttle: (dir: -1 | 0 | 1) => void;
  setTimelineTool: (tool: 'select' | 'split') => void;
  setKeyframesPanelOpen: (v: boolean) => void;
  requestInspectorRail: (rail: string) => void;
  selectAdjacentClip: (dir: -1 | 1) => void;
  toggleSelectedClipActive: () => void;
  adjustSelectedVolume: (deltaDb: number) => void;
  copyAttributes: () => void;
  pasteAttributes: () => void;
  addMarkerNewColor: () => void;
  setAudioBufferSize: (v: number) => void;
  /** v1.0.17 (B-LINK): link an overlay to the clip below it, unlink
   * it, or toggle its link. */
  linkClipToBelow: (clipId: string) => void;
  unlinkClip: (clipId: string) => void;
  toggleClipLink: (clipId: string) => void;
  /** v1.0.17 (B-LINK): toggle the link of the detached audio on a
   * track (video track) or the linked audio clip (audio track). */
  toggleTrackLink: (trackId: string) => void;
  /** v1.0.17 (B-SEGLINK): set a segment's link flag. */
  setSegmentLinked: (id: string, linked: boolean) => void;
  /** v1.0.17 (B-MARKER): M adds a marker at the playhead (or removes
   * one within 0.05 s of it); the rest manage markers by id. */
  toggleMarkerAtPlayhead: () => void;
  addMarkerAt: (time: number) => void;
  deleteMarker: (id: string) => void;
  renameMarker: (id: string, label: string) => void;
  cycleMarkerColor: (id: string) => void;
  nextMarker: () => void;
  prevMarker: () => void;
  /** v1.0.17 (B-SHORTCUTS): jump to the previous / next edit point. */
  prevEditPoint: () => void;
  nextEditPoint: () => void;
  /** v1.0.17 (B-TRACKS): move a track one step in the stack; add a
   * track above / below another; lock the selected track. */
  moveTrack: (trackId: string, direction: 'forward' | 'back') => void;
  addTrackAt: (kind: TrackKind, trackId: string, position: 'above' | 'below') => void;
  toggleSelectedTrackLock: () => void;
  setTrackProp: (trackId: string, patch: Partial<{ coverSrc: string | undefined; height: number; hidden: boolean; locked: boolean; muted: boolean; name: string; solo: boolean; volume: number }>, pushUndo?: boolean) => void;
  setZoom: (z: number) => void;
  /** v1.0.14 (BUG-CF-140): delete a whole track and its clips. */
  deleteTrack: (trackId: string) => void;
  splitAtPlayhead: () => void;
  trimSelected: (edge: 'start' | 'end', delta: number) => void;
  updateSelectedClip: (patch: Partial<Clip>) => void;
  // Phase 2 — keyframes & animation
  addKeyframeAtPlayhead: (property: string) => void;
  updateKeyframe: (id: string, patch: Partial<Keyframe>) => void;
  removeKeyframe: (id: string) => void;
  setAnimation: (phase: 'in' | 'out', kind: AnimationKind, duration: number) => void;
  // Phase 2 — effects / transitions / LUT
  /** v1.0.2 (W4, D15): returns what happened — effects/LUTs only show
   * on video/image clips (the compositor's effect passes run there).
   * Applying to a sticker/text/audio clip redirects to the topmost
   * video/image clip under the playhead ('redirected'); with no such
   * clip the apply is refused ('blocked') instead of stacking
   * invisibly. An explicit clipId targets that clip ('blocked' when
   * it cannot show the effect). */
  addEffect: (name: string, clipId?: string) => { status: 'applied' | 'already' | 'blocked' | 'no-clip' | 'redirected'; targetName?: string };
  removeEffect: (id: string) => void;
  updateEffect: (id: string, patch: Partial<{ intensity: number; params: Record<string, number | string | boolean> }>) => void;
  /** v1.0.16 (GAP-02/03): effect / filter-tool SEGMENTS — the CapCut
   * model. Drag / "+" / Tools click creates a segment on an "Effects N"
   * track above the target clip at the playhead (2 s default, clamped
   * to the clip's end). Same target-resolution rules as addEffect
   * (explicit clip, selected clip, redirect to the video under the
   * playhead, 'blocked' when nothing can show it). 'already' = the
   * same effect already has an overlapping segment on that clip. */
  addEffectSegment: (name: string, clipId?: string) => { segmentId?: string; status: 'applied' | 'already' | 'blocked' | 'no-clip' | 'redirected'; targetName?: string };
  removeEffectSegment: (id: string) => void;
  updateEffectSegment: (id: string, patch: Partial<{ intensity: number; params: Record<string, number | string | boolean> }>) => void;
  /** Transient drag updates — no undo entry per pointer-move (the drag
   * snapshots once at its start, exactly like moveSelected). */
  moveEffectSegment: (id: string, newStart: number) => void;
  trimEffectSegment: (id: string, edge: 'start' | 'end', delta: number) => void;
  selectSegment: (segmentId: string | null) => void;
  setTransition: (transition: ClipTransition | null, clipId?: string) => void;
  setLut: (lut: Lut | null) => void;
  setBuiltinLut: (name: string, clipId?: string) => { status: 'applied' | 'blocked' | 'no-clip' | 'redirected'; targetName?: string };
  importLutFile: (file: File) => Promise<string | null>;
  /** v1.0.14 (BUG-CF-121/122/124): create (or select, if one already
   * spans the same range) an amber adjustment clip on the adjustment
   * track above the video track, spanning the selected clip. Returns
   * the clip id, or null when there is no project. */
  addAdjustmentClip: (startTime?: number, duration?: number) => string | null;
  /** v1.0.45: filter layer (adjustment clip carrying a LUT) above clips. */
  addFilterLayer: (lutName: string, startTime?: number) => string | null;
  // Phase 2 — colour & adjustment
  updateAdjustment: (patch: Partial<Adjustment>) => void;
  // Phase 2 — masks / chroma / layout / background
  setMask: (mask: ClipMask | null) => void;
  updateMask: (patch: Partial<ClipMask>) => void;
  updateChromaKey: (patch: Partial<{ color: string; enabled: boolean; smoothness: number; tolerance: number }>) => void;
  setLayout: (mode: LayoutMode, slot?: number) => void;
  setBackground: (patch: Partial<ClipBackground>) => void;
  setMaskEditing: (v: boolean) => void;
  addPenPoint: (x: number, y: number) => void;
  clearPenPoints: () => void;
  // Phase 3 — text & graphics
  addTextClip: (presetId?: string, startTime?: number) => void;
  updateTextStyle: (patch: Partial<TextStyle>) => void;
  applyTextStyleToAll: () => void;
  addStickerClip: (stickerId: string, startTime?: number) => void;
  /** Phase 5 (v1.0.20, GIF engine): add a bundled animated GIF as a
   * 3 s sticker-track clip (`gifSrc`, decoded frame-by-frame). */
  addGifClip: (gifId: string, startTime?: number) => void;
  addShapeClip: (shapeId: string, fill: string, startTime?: number) => void;
  // Phase 5 — procedural backgrounds + templates (Section N)
  addBackgroundClip: (backgroundId: string, startTime?: number) => void;
  useTemplate: (templateId: string, slotMedia?: Record<string, string>) => void;
  // Phase 8 — collaboration + cloud (Section L)
  addComment: (author: string, text: string) => void;
  setCommentResolved: (id: string, resolved: boolean) => void;
  shareWith: (name: string) => void;
  importBundle: (bundleText: string) => { error?: string; projectId?: string };
  setPresentMode: (v: boolean) => void;
  setDrawMode: (v: boolean) => void;
  setDrawColor: (color: string) => void;
  setDrawWidth: (w: number) => void;
  addDrawingStroke: (points: { x: number; y: number }[]) => void;
  clearDrawing: () => void;
  setTracking: (targetClipId: string | null) => void;
  setTrackingMode: (v: boolean) => void;
  addTrackPoint: (x: number, y: number) => void;
  clearTrackPoints: () => void;
  // Phase 3 — captions & speech
  addCaptionCue: () => void;
  updateCaptionCue: (id: string, patch: Partial<{ end: number; start: number; styleId: string; text: string }>) => void;
  deleteCaptionCue: (id: string) => void;
  deleteAllCaptions: () => void;
  splitCaptionCueAtPlayhead: () => void;
  setCaptionStyle: (styleId: string) => void;
  importCaptionsFile: (file: File) => Promise<string | null>;
  exportCaptions: (format: 'srt' | 'vtt') => string;
  generateCaptionsFromTranscript: (transcript: string, language: string, identifyFillers?: boolean) => void;
  /** Phase 7 (Vosk): add cues from recogniser words (times relative to
   * the transcribed range; `offset` = the clip's timeline start). */
  generateCaptionsFromWords: (words: RecognisedWord[], offset: number, identifyFillers?: boolean) => void;
  translateCaptionCue: (id: string, language: string, text: string) => void;
  addTtsNarration: (text: string, voice: string, rate: number, pitch: number) => void;
  // Phase 4 — audio (Section J)
  detachAudio: () => void;
  setMixer: (patch: Partial<{ duckAmountDb: number; ducking: boolean; masterVolume: number }>) => void;
  normalizeSelectedClip: () => number | null;
  applyVoiceToAll: (voiceId: string) => void;
  splitSelectedAtTimes: (times: number[]) => void;
  addVoiceoverClip: (blob: Blob, name: string, durationSeconds?: number) => Promise<void>;
  addAudioClip: (mediaId: string, start?: number) => void;
  addMediaItem: (item: MediaItem) => void;
  /** Phase 6 (O) — place an AI video/image media item as a clip at the
   * playhead on the first free video track (overlays land over the video
   * under the playhead). */
  addAiMediaClip: (mediaId: string) => void;
  // Phase 7 — AI tools (Section K)
  addRenderedMedia: (blob: Blob, name: string, durationSeconds?: number) => Promise<void>;
  smartCutRanges: (ranges: { end: number; start: number }[]) => void;
  buildReelProject: (name: string, mediaId: string, segments: { duration: number; start: number }[]) => void;
  buildScriptProject: (
    name: string,
    scenes: { duration: number; imageDataUrl: string | null; line: string }[],
    withNarration: boolean,
  ) => void;
  // media library
  addFolder: (name: string) => void;
  // view / misc
  setActiveTab: (tab: LeftTab) => void;
  setAspectRatio: (ratio: AspectRatio) => void;
  setCustomRatio: (width: number, height: number) => void;
  setExportOpen: (v: boolean) => void;
  setExportTab: (tab: 'download' | 'review' | 'present' | 'social') => void;
  setShortcutsOpen: (v: boolean) => void;
  setAiToolsOverlay: (tool: string | null) => void;
  setShortcut: (action: ShortcutAction, combo: string) => void;
  resetShortcuts: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  // Phase 9 — settings, locale, onboarding (Section M)
  setLocale: (locale: Locale) => void;
  setSettingsOpen: (v: boolean) => void;
  setShowTaskBar: (v: boolean) => void;
  setShowSidebar: (v: boolean) => void;
  setInputPreference: (v: 'default' | 'left-handed') => void;
  setPreviewQuality: (v: 'quality' | 'performance') => void;
  setProxyEnabled: (v: boolean) => void;
  setProxyResolution: (v: 540 | 720 | 1080) => void;
  setHardwareEncoding: (v: boolean) => void;
  setHardwareDecoding: (v: boolean) => void;
  setAutoRender: (v: boolean) => void;
  setAutosaveIntervalSec: (v: number) => void;
  setDefaultFrameRate: (v: number) => void;
  setDefaultResolution: (v: '720p' | '1080p' | '4K') => void;
  setCacheLimit: (v: number) => void;
  setInPoint: (v: number | null) => void;
  setOutPoint: (v: number | null) => void;
  selectRangeByClip: () => void;
  clearRange: () => void;
  /** v1.0.33 (timeline sub-gaps — sync-slip warning): snap a slipped
   * linked audio clip back onto its video clip's span. */
  fixSyncSlip: (audioId: string) => void;
  /** v1.0.33 (Captions rail): the project's second caption language. */
  setBilingualLanguage: (language: string | null) => void;
  /** v1.0.33 (Markers window): add a marker bound to the selected
   * clip at the playhead — it follows the clip on move/trim. */
  addClipMarker: () => void;
  /** v1.0.33 (Captions rail): drop flagged filler words from all cues. */
  removeFillerWordsFromCaptions: () => number;
  resetSettings: () => void;
  dismissRecovery: () => void;
  snapshot: () => void;
  saveNow: () => void;
  undo: () => void;
  redo: () => void;
}

/** Phase 9 (M-ONBOARD): tour/guide removed in the CapCut-fix (v1.0.1, Y1/Y2). */

/** Phase 9 (M-SETTINGS): theme / task bar / sidebar / input prefs. */
const SETTINGS_KEY = 'vidora.settings.v1';
interface PersistedSettings {
  inputPreference?: 'default' | 'left-handed';
  showSidebar?: boolean;
  showTaskBar?: boolean;
  theme?: 'dark' | 'light';
  /** v1.0.33 (Settings rebuild): every new option is persisted too. */
  previewQuality?: 'quality' | 'performance';
  proxyEnabled?: boolean;
  proxyResolution?: 540 | 720 | 1080;
  hardwareEncoding?: boolean;
  hardwareDecoding?: boolean;
  autoRender?: boolean;
  autosaveIntervalSec?: number;
  defaultFrameRate?: number;
  defaultResolution?: '720p' | '1080p' | '4K';
  cacheLimit?: number;
  audioBufferSize?: number;
}
function loadSettings(): PersistedSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return typeof parsed === 'object' && parsed !== null ? (parsed as PersistedSettings) : {};
  } catch {
    return {};
  }
}

const savedSettings = loadSettings();

/** v1.0.33 (Settings → Cache): the stored cache-size limit applies
 * to the in-memory thumbnail/probe caches from the first import. */
applyCacheLimit(savedSettings.cacheLimit ?? 200);

/** v1.0.2 (W4, D15): the topmost video/image clip under the playhead —
 * the clip the compositor draws as the base frame (same "last visible
 * video/image clip wins" order as renderTimelineFrame). Effects and
 * LUTs applied to a sticker/text/audio selection redirect here. */
function topVideoClipUnderPlayhead(project: VidoraProject, playhead: number): Clip | null {
  let found: Clip | null = null;
  for (const track of project.tracks) {
    if (track.hidden || track.kind === 'audio') continue;
    for (const clip of track.clips) {
      if (!canShowEffects(clip.type)) continue;
      if (playhead >= clip.start && playhead < clip.start + clip.duration) found = clip;
    }
  }
  return found;
}

export const useProjectStore = create<ProjectState>()((set, get) => {
  const persistSettings = () => {
    const s = get();
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          audioBufferSize: s.audioBufferSize,
          autoRender: s.autoRender,
          autosaveIntervalSec: s.autosaveIntervalSec,
          cacheLimit: s.cacheLimit,
          defaultFrameRate: s.defaultFrameRate,
          defaultResolution: s.defaultResolution,
          hardwareDecoding: s.hardwareDecoding,
          hardwareEncoding: s.hardwareEncoding,
          inputPreference: s.inputPreference,
          previewQuality: s.previewQuality,
          proxyEnabled: s.proxyEnabled,
          proxyResolution: s.proxyResolution,
          showSidebar: s.showSidebar,
          showTaskBar: s.showTaskBar,
          theme: s.theme,
        }),
      );
    } catch {
      /* session-only */
    }
  };

  /** v1.0.34 (compound tabs): fold the open compound stack back into
   * a complete project document — inner edits land on the compound
   * clip (inner tracks + recomputed duration), so the projects list
   * and autosave always hold the FULL project, never just the inner
   * timeline. Identity when no compound tab is open. */
  const reconstructProject = (project: VidoraProject): VidoraProject => {
    const stack = get().compoundStack;
    if (stack.length === 0) return project;
    let tracks = project.tracks;
    for (let i = stack.length - 1; i >= 0; i -= 1) {
      const tab = stack[i];
      const inner = tracks;
      tracks = tab.parentTracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) =>
          c.id === tab.clipId
            ? {
                ...c,
                compoundTracks: structuredClone(inner) as unknown as Record<string, unknown>[],
                duration: Math.max(0.1, compoundInnerDuration(inner) || c.duration),
              }
            : c,
        ),
      }));
    }
    return { ...project, tracks };
  };

  /** CapCut-fix (Y3): no accounts, no read-only gate — full access always. */
  const applyProject = (next: VidoraProject, pushUndo = true) => {
    const s = get();
    if (!s.project) return;
    // v1.0.33 (clip markers): keep clip-bound markers on their clip —
    // a move/trim/ripple that shifts the clip re-times its markers,
    // and markers of a deleted clip disappear with it.
    const synced = syncClipMarkerTimes(next);
    const stamped: VidoraProject = { ...synced, updatedAt: new Date().toISOString() };
    const undoStack = pushUndo ? [...s.undoStack, JSON.stringify(s.project)].slice(-100) : s.undoStack;
    const projects = s.projects.map((p) => (p.id === stamped.id ? reconstructProject(stamped) : p));
    set({ dirty: true, project: stamped, projects, redoStack: pushUndo ? [] : s.redoStack, undoStack });
  };

  const commit = (fn: (p: VidoraProject) => VidoraProject | null) => {
    const s = get();
    if (!s.project) return;
    const next = fn(s.project);
    if (next) applyProject(next);
  };

  return {
    activeTab: 'Media',
    aspectRatio: '16:9',
    clipboard: null,
    customRatio: { height: 1080, width: 1920 },
    dirty: false,
    drawColor: '#FFFFFF',
    drawMode: false,
    drawWidth: 4,
    exportOpen: false,
    presentMode: false,
    lastSavedAt: null,
    magnetic: true,
    arrangeLayers: true,
    // v1.0.17 (B-MAGNET/B-LINK): main-track magnet and linkage both
    // default ON (see B-MAGNET.md, B-LINK.md).
    mainTrackMagnet: true,
    linkage: true,
    maskEditing: false,
    playhead: 0,
    playing: false,
    voiceoverMuteProject: false,
    previewAxis: false,
    previewTool: 'move',
    previewingMediaId: null,
    setPreviewingMediaId: (id) => set({ previewingMediaId: id }),
    project: null,
    projects: initial.projects,
    trash: purgeExpiredTrash().entries,
    undoToast: null,
    recoveredNotice: initial.recovered,
    redoStack: [],
    ripple: false,
    selectedClipIds: [],
    selectionAnchorId: null,
    selectedGap: null,
    selectedSegmentId: null,
    selectedTrackId: null,
    shortcuts: loadShortcuts(),
    shortcutsOpen: false,
    aiToolsOverlay: null,
    exportTab: 'download',
    exportRange: null,
    theme: savedSettings.theme ?? 'dark',
    locale: loadLocale(),
    settingsOpen: false,
    showTaskBar: savedSettings.showTaskBar ?? true,
    showSidebar: savedSettings.showSidebar ?? true,
    inputPreference: savedSettings.inputPreference ?? 'default',
    previewQuality: savedSettings.previewQuality ?? 'quality',
    proxyEnabled: savedSettings.proxyEnabled ?? false,
    proxyResolution: savedSettings.proxyResolution ?? 540,
    hardwareEncoding: savedSettings.hardwareEncoding ?? true,
    hardwareDecoding: savedSettings.hardwareDecoding ?? true,
    autoRender: savedSettings.autoRender ?? true,
    autosaveIntervalSec: savedSettings.autosaveIntervalSec ?? 3,
    defaultFrameRate: savedSettings.defaultFrameRate ?? 30,
    defaultResolution: savedSettings.defaultResolution ?? '1080p',
    cacheLimit: savedSettings.cacheLimit ?? 200,
    inPoint: null,
    outPoint: null,
    shuttleRate: 0,
    timelineTool: 'select',
    keyframesPanelOpen: true,
    inspectorRequest: null,
    compoundStack: [],
    attributeClipboard: null,
    audioBufferSize: savedSettings.audioBufferSize ?? 1024,
    trackingMode: false,
    undoStack: [],
    view: 'dashboard',
    zoom: 24,

    createProject: (name) => {
      const now = new Date().toISOString();
      // v1.0.33 (Settings → Project): new projects start at the
      // stored default frame rate / resolution instead of the sample's.
      const s = get();
      const defaultResolution = s.defaultResolution === '720p'
        ? { height: 720, width: 1280 }
        : s.defaultResolution === '4K'
          ? { height: 2160, width: 3840 }
          : { height: 1080, width: 1920 };
      const project: VidoraProject = {
        ...structuredClone(SAMPLE_PROJECT),
        createdAt: now,
        folders: [{ id: 'folder-all', name: 'All media' }],
        fps: s.defaultFrameRate,
        resolution: defaultResolution,
        id: newId('project'),
        isDraft: true,
        markers: [],
        media: [],
        name: name?.trim() || 'Untitled Project',
        tracks: [
          { clips: [], hidden: false, id: newId('track'), kind: 'video', locked: false, muted: false, name: 'Video 1', segments: [], solo: false, volume: 1 },
          { clips: [], hidden: false, id: newId('track'), kind: 'audio', locked: false, muted: false, name: 'Audio 1', segments: [], solo: false, volume: 1 },
        ],
        updatedAt: now,
      };
      const projects = [project, ...get().projects];
      writeProjects(projects);
      set({ aspectRatio: '16:9', compoundStack: [], playhead: 0, project, projects, redoStack: [], selectedClipIds: [], selectedSegmentId: null, shuttleRate: 0, undoStack: [], view: 'editor' });
    },
    deleteProject: (id) => {
      const target = get().projects.find((p) => p.id === id);
      if (!target) return;
      const trash = moveToTrash(target);
      const projects = get().projects.filter((p) => p.id !== id);
      writeProjects(projects);
      set({
        projects,
        trash,
        undoToast: { label: `Project "${target.name}" Trash mein gaya — 30 din mein Restore kar sakte hain.`, projectId: id },
        project: get().project?.id === id ? null : get().project,
        view: get().project?.id === id ? 'dashboard' : get().view,
      });
    },
    archiveProject: (id) => {
      const target = get().projects.find((p) => p.id === id);
      if (!target) return;
      const trash = moveToTrash(target);
      const projects = get().projects.filter((p) => p.id !== id);
      writeProjects(projects);
      set({
        projects,
        trash,
        undoToast: { label: `Project "${target.name}" archive ho gaya (Trash mein hai) — Undo kar sakte hain.`, projectId: id },
        project: get().project?.id === id ? null : get().project,
        view: get().project?.id === id ? 'dashboard' : get().view,
      });
    },
    dismissUndoToast: () => set({ undoToast: null }),
    undoTrash: () => {
      const toast = get().undoToast;
      if (!toast) return;
      get().restoreProject(toast.projectId);
      set({ undoToast: null });
    },
    restoreProject: (id) => {
      const { entries, project } = restoreFromTrash(id);
      if (!project) { set({ trash: entries }); return; }
      const projects = [project, ...get().projects.filter((p) => p.id !== id)];
      writeProjects(projects);
      set({ projects, trash: entries });
    },
    permanentlyDeleteProject: (id) => {
      const trash = permanentlyDeleteFromTrash(id);
      try {
        localStorage.removeItem(autosaveKey(id));
      } catch {
        /* ignore */
      }
      set({ trash, undoToast: get().undoToast?.projectId === id ? null : get().undoToast });
    },
    restoreProjectVersion: (id, versionAt) => {
      const current = get().projects.find((p) => p.id === id) ?? (get().project?.id === id ? get().project : null);
      if (!current) return false;
      const restored = restoreVersion(id, versionAt, current);
      if (!restored) return false;
      const projects = get().projects.map((p) => (p.id === id ? restored : p));
      writeProjects(projects);
      set({
        dirty: true,
        project: get().project?.id === id ? restored : get().project,
        projects,
        undoToast: { label: 'Purani version current ban gayi — pehle wali halat history mein mehfooz hai.', projectId: id },
      });
      return true;
    },
    duplicateProject: (id) => {
      const src = get().projects.find((p) => p.id === id);
      if (!src) return;
      const now = new Date().toISOString();
      const copy: VidoraProject = { ...structuredClone(src), createdAt: now, id: newId('project'), name: `${src.name} copy`, updatedAt: now };
      const projects = [copy, ...get().projects];
      writeProjects(projects);
      set({ projects });
    },
    openDashboard: () => set({ playing: false, view: 'dashboard' }),
    openProject: (project) => {
      const migrated = migrateProject(project);
      set({
        compoundStack: [],
        shuttleRate: 0,
        aspectRatio: migrated.aspectRatio,
        customRatio: migrated.customRatio ?? { height: 1080, width: 1920 },
        playhead: 0,
        project: migrated,
        redoStack: [],
        selectedClipIds: [], selectedSegmentId: null,
        undoStack: [],
        view: 'editor',
      });
      try {
        localStorage.setItem(LAST_OPEN_KEY, migrated.id);
      } catch {
        /* ignore */
      }
    },
    renameProject: (id, name) => {
      const clean = name.trim().slice(0, 120);
      if (!clean) return;
      const projects = get().projects.map((p) => (p.id === id ? { ...p, name: clean, updatedAt: new Date().toISOString() } : p));
      writeProjects(projects);
      set({ project: get().project?.id === id ? { ...get().project!, name: clean } : get().project, projects });
    },
    updateProjectSettings: (patch) => {
      const s = get();
      if (!s.project) return;
      const next = {
        ...s.project,
        ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 120) || s.project.name } : {}),
        ...(patch.resolution ? { resolution: patch.resolution } : {}),
        ...(patch.fps ? { fps: Math.min(120, Math.max(1, Math.round(patch.fps))) } : {}),
        updatedAt: new Date().toISOString(),
      };
      const projects = s.projects.map((p) => (p.id === next.id ? next : p));
      writeProjects(projects);
      set({ project: next, projects });
    },
    setArrangeLayers: (v) => set({ arrangeLayers: v }),
    applyBackgroundToAll: (background) => {
      const s = get();
      if (!s.project) return;
      commit((p) => ({
        ...p,
        tracks: p.tracks.map((t) => ({
          ...t,
          clips: t.clips.map((c) => (c.type === 'video' || c.type === 'image' ? { ...c, background: { ...background } } : c)),
        })),
      }));
    },

    addMediaFiles: async (files, folderId = 'folder-all') => {
      const s = get();
      if (!s.project) return;
      const items: MediaItem[] = [];
      for (const file of Array.from(files)) {
        const item = await importFile(file, folderId);
        if (item) items.push(item);
      }
      if (items.length === 0) return;
      const project = get().project;
      if (!project) return;
      applyProject({ ...project, media: [...project.media, ...items] });
    },
    addMediaToTimeline: (mediaId, atTime) => {
      const s = get();
      if (!s.project) return;
      const media = s.project.media.find((m) => m.id === mediaId);
      if (!media) return;
      const kind: TrackKind = media.kind === 'audio' ? 'audio' : 'video';
      let tracks = s.project.tracks;
      let track = tracks.find((t) => t.kind === kind && !t.locked);
      if (!track) {
        track = { clips: [], hidden: false, id: newId('track'), kind, locked: false, muted: false, name: `${kind === 'audio' ? 'Audio' : 'Video'} ${tracks.filter((t) => t.kind === kind).length + 1}`, segments: [], solo: false, volume: 1 };
        tracks = [...tracks, track];
      }
      const duration = media.kind === 'image' || media.kind === 'gif' ? 5 : media.duration && media.duration > 0 ? media.duration : 5;
      const start = atTime !== undefined ? Math.max(0, atTime) : Math.max(0, ...track.clips.map((c) => c.start + c.duration));
      const clip: Clip = {
        adjustment: defaultAdjustment(),
        animationIn: { duration: 0.5, kind: 'none' },
        animationLoop: { duration: 2, kind: 'none' },
        animationOut: { duration: 0.5, kind: 'none' },
        audioDetached: false,
        audioRole: 'music',
        background: { color: '#000000', gradient: 'linear-gradient(135deg, #7C3AED 0%, #06B6D4 100%)', type: 'blur' },
        chromaKey: { color: '#00FF00', enabled: false, smoothness: 0.2, tolerance: 0.3 },
        duration,
        disabled: false,
        effects: [],
        eq: { high: 0, low: 0, mid: 0 },
        fadeIn: 0,
        fadeOut: 0,
        fit: 'fit',
        flipH: false,
        flipV: false,
        frozen: false,
        id: newId('clip'),
        isCompound: false,
        keyframes: [],
        layoutMode: 'full',
        layoutSlot: 0,
        mediaId: media.id,
        name: media.name,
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
        // BUG-CF-169: still images get no source length (they stretch
        // freely); real video/audio keep the true media duration as
        // the trim cap — never the 5 s fallback duration.
        ...(media.kind !== 'image' && media.kind !== 'gif' && media.duration !== undefined && media.duration > 0
          ? { sourceDuration: media.duration }
          : {}),
        sourceStart: 0,
        speed: 1,
        speedCurve: 'none',
        removeFlicker: false,
        src: media.src,
        // Phase 5 (v1.0.20, GIF engine): an imported GIF keeps its
        // animated source on the clip so the renderer decodes frames
        // by clip-local time instead of the browser's uncontrolled
        // frame. Still images are untouched (no gifSrc).
        ...(media.kind === 'gif' ? { gifSrc: media.src } : {}),
        start,
        trackId: track.id,
        type: media.kind === 'audio' ? 'audio' : media.kind === 'image' || media.kind === 'gif' ? 'image' : 'video',
        voice: 'none',
        volume: 1,
      };
      applyProject({
        ...s.project,
        tracks: tracks.map((t) => (t.id === track!.id ? { ...t, clips: [...t.clips, clip] } : t)),
      });
      set({ selectedClipIds: [clip.id], selectedTrackId: track.id });
      // v1.0.15 (BUG-CF-178): a video whose opening frames are (near-)
      // black — e.g. a screen recording that starts while the app is
      // still loading — leaves the preview black and the user thinks
      // the video did not load. Find the first frame with real content
      // and move the playhead there, but ONLY if the user is still
      // looking at this clip (still selected, playhead still over it
      // and unmoved since the add). Fire-and-forget: the probe never
      // blocks the add, and a dark video (no content found) resolves 0
      // so the playhead stays put.
      if (clip.type === 'video' && clip.src && duration > 1) {
        const clipId = clip.id;
        const playheadAtAdd = get().playhead;
        void findFirstContentTime(clip.src, duration).then((t) => {
          if (t <= 0.5) return;
          const cur = get();
          if (!cur.project || !cur.selectedClipIds.includes(clipId)) return;
          const found = findClip(cur.project, clipId)?.clip;
          if (!found) return;
          const ph = cur.playhead;
          if (ph < found.start - 0.01 || ph > found.start + found.duration) return;
          if (Math.abs(ph - playheadAtAdd) > 0.5) return;
          cur.setPlayhead(found.start + Math.min(t, found.duration - 0.05));
        });
      }
    },
    addTrack: (kind) => {
      const s = get();
      if (!s.project) return;
      const count = s.project.tracks.filter((t) => t.kind === kind).length + 1;
      const label = kind === 'video' ? 'Video' : kind === 'audio' ? 'Audio' : kind === 'sticker' ? 'Stickers' : kind === 'effect' ? 'Effects' : kind === 'adjustment' ? 'Adjustment' : 'Text';
      const track = { clips: [], hidden: false, id: newId('track'), kind, locked: false, muted: false, name: `${label} ${count}`, segments: [], solo: false, volume: 1 };
      applyProject({ ...s.project, tracks: [...s.project.tracks, track] });
      set({ selectedTrackId: track.id });
    },
    copySelected: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const clips = s.selectedClipIds.map((id) => findClip(s.project!, id)?.clip).filter((c): c is Clip => Boolean(c));
      set({ clipboard: clips });
    },
    deleteSelected: () => {
      const s = get();
      if (!s.project) return;
      // v1.0.16: a selected segment deletes with Backspace/Delete —
      // the clip underneath is untouched (CapCut: Backspace deletes
      // the segment, not the clip).
      if (s.selectedSegmentId) {
        const id = s.selectedSegmentId;
        commit((p) => deleteSegmentOp(p, id));
        set({ selectedSegmentId: null });
        return;
      }
      // v1.0.17 (B-RIPPLE): a selected gap closes with Delete.
      if (s.selectedGap) {
        const gap = s.selectedGap;
        const next = closeGapOp(s.project, gap.trackId, gap.start + 0.01, { linkage: s.linkage });
        if (next) applyProject(next);
        set({ selectedGap: null });
        return;
      }
      if (s.selectedClipIds.length === 0) return;
      // v1.0.17 (B-RIPPLE): with the Ripple toggle on, Delete ripples.
      if (s.ripple) {
        get().rippleDeleteSelected();
        return;
      }
      // v1.0.17 (B-LINK/B-MAGNET): linked followers go with the
      // deleted clips; the main track packs when the magnet is on.
      const next = deleteClips(s.project, s.selectedClipIds, { linkage: s.linkage, magnet: s.mainTrackMagnet });
      applyProject(next);
      set({ selectedClipIds: [], selectedSegmentId: null, selectionAnchorId: null });
    },
    rippleDeleteSelected: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      // Time order per track, so each ripple shifts from a stable base.
      const ordered = [...s.selectedClipIds].sort((a, b) => {
        const fa = findClip(s.project!, a);
        const fb = findClip(s.project!, b);
        if (!fa || !fb) return 0;
        return fa.trackIndex - fb.trackIndex || fa.clip.start - fb.clip.start;
      });
      let next = s.project;
      for (const id of ordered) next = rippleDeleteClip(next, id, { linkage: s.linkage });
      applyProject(next);
      set({ selectedClipIds: [], selectedSegmentId: null, selectionAnchorId: null });
    },
    closeGapAt: (trackId, time) => {
      const s = get();
      if (!s.project) return;
      const next = closeGapOp(s.project, trackId, time, { linkage: s.linkage });
      if (next) {
        applyProject(next);
        set({ selectedGap: null });
      }
    },
    packMainTrack: (pushUndo = false) => {
      const s = get();
      if (!s.project) return;
      const next = closeGapsOnMainTrack(s.project, { linkage: s.linkage });
      if (next !== s.project) applyProject(next, pushUndo);
    },
    setMainTrackMagnet: (v) => {
      set({ mainTrackMagnet: v });
      // Turning the magnet ON packs the main track immediately
      // (with an undo entry, so the repack is reversible).
      if (v) get().packMainTrack(true);
    },
    setLinkage: (v) => set({ linkage: v }),
    duplicateSelected: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      let next = s.project;
      for (const id of s.selectedClipIds) {
        const dup = duplicateClip(next, id);
        if (dup) next = dup;
      }
      applyProject(next);
    },
    freezeSelected: () => {
      // v1.0.35: CapCut Freeze inserts a freeze-frame clip (3 s still
      // of the frame at the playhead) and pushes the rest of the track
      // later — it is not a flag toggle on the whole clip. Video only.
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const found = findClip(s.project, id);
      if (!found || found.clip.type !== 'video') return;
      const clip = found.clip;
      const FREEZE = 3;
      const at = s.playhead > clip.start + 0.05 && s.playhead < clip.start + clip.duration - 0.05 ? s.playhead : clip.start + clip.duration;
      const local = Math.max(0, Math.min(clip.duration, at - clip.start));
      const sourceAt = clip.reversed
        ? Math.max(0, (clip.sourceStart ?? 0) + Math.max(0, clip.duration - local) * (clip.speed || 1))
        : (clip.sourceStart ?? 0) + local * (clip.speed || 1);
      const freezeClip: Clip = {
        ...clip,
        beatMarkers: [],
        duration: FREEZE,
        frozen: true,
        id: newId('clip'),
        keyframes: [],
        linkedClipId: undefined,
        linkedToClipId: undefined,
        muted: true,
        name: `${clip.name} (freeze frame)`,
        reversed: false,
        sourceStart: sourceAt,
        start: at,
      };
      const tracks = s.project.tracks.map((t) => {
        if (t.id !== clip.trackId) return t;
        const clips: Clip[] = [];
        for (const c of [...t.clips].sort((a, b) => a.start - b.start)) {
          if (c.id === clip.id && at < clip.start + clip.duration - 0.05) {
            // Split the original around the freeze frame.
            clips.push({ ...c, duration: local });
            clips.push(freezeClip);
            clips.push({
              ...c,
              beatMarkers: (c.beatMarkers ?? []).filter((b) => b > local).map((b) => b - local),
              duration: clip.duration - local,
              id: newId('clip'),
              keyframes: (c.keyframes ?? []).filter((k) => k.time > local).map((k) => ({ ...k, time: k.time - local })),
              sourceStart: sourceAt,
              start: at + FREEZE,
            });
          } else if (c.id === clip.id) {
            clips.push(c, freezeClip);
          } else if (c.start >= at - 0.001) {
            clips.push({ ...c, start: c.start + FREEZE });
          } else {
            clips.push(c);
          }
        }
        return { ...t, clips };
      });
      applyProject({ ...s.project, tracks });
      set({ playhead: at, selectedClipIds: [freezeClip.id], selectedSegmentId: null });
    },
    moveSelected: (newStart, trackId) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      // v1.0.17 (B-SELECT/B-LINK): a multi-select drag moves every
      // selected clip by the same delta (the first clip is the anchor
      // for `newStart`); linked clips/segments ride along.
      const primary = findClip(s.project, s.selectedClipIds[0]);
      if (!primary) return;
      const delta = newStart - primary.clip.start;
      const moves = s.selectedClipIds
        .map((id) => findClip(s.project!, id))
        .filter((f): f is NonNullable<typeof f> => Boolean(f))
        .map((f) => ({
          clipId: f.clip.id,
          newStart: f.clip.start + delta,
          ...(f.clip.id === primary.clip.id && trackId ? { newTrackId: trackId } : {}),
        }));
      const next = moveClips(s.project, moves, { linkage: s.linkage });
      if (next) applyProject(next, false);
    },
    moveSelectedClipPosition: (positionX, positionY) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const next = updateClip(s.project, s.selectedClipIds[0], { positionX, positionY });
      if (next) applyProject(next, false);
    },
    pasteClipboard: () => {
      const s = get();
      if (!s.project || !s.clipboard || s.clipboard.length === 0) return;
      let next = s.project;
      const newIds: string[] = [];
      for (const src of s.clipboard) {
        const track = next.tracks.find((t) => t.id === src.trackId) ?? next.tracks[0];
        if (!track) continue;
        const end = Math.max(0, ...track.clips.map((c) => c.start + c.duration));
        const copy: Clip = { ...src, id: newId('clip'), name: `${src.name} copy`, start: end, trackId: track.id };
        newIds.push(copy.id);
        next = { ...next, tracks: next.tracks.map((t) => (t.id === track.id ? { ...t, clips: [...t.clips, copy] } : t)) };
      }
      applyProject(next);
      set({ selectedClipIds: newIds });
    },
    pasteClipboardAt: (trackId, time) => {
      const s = get();
      if (!s.project || !s.clipboard || s.clipboard.length === 0) return;
      let next = s.project;
      const newIds: string[] = [];
      const base = Math.min(...s.clipboard.map((c) => c.start));
      for (const src of s.clipboard) {
        const copy: Clip = { ...src, id: newId('clip'), name: `${src.name} copy`, start: time + (src.start - base), trackId };
        newIds.push(copy.id);
        next = { ...next, tracks: next.tracks.map((t) => (t.id === trackId ? { ...t, clips: [...t.clips, copy] } : t)) };
      }
      applyProject(next);
      set({ selectedClipIds: newIds });
    },
    reverseSelected: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (clip && clip.type === 'video') commit((p) => updateClip(p, id, { reversed: !clip.reversed }));
    },
    selectClip: (clipId, additive, alone) => {
      if (!clipId) return set({ selectedClipIds: [], selectedSegmentId: null, selectedGap: null, selectionAnchorId: null });
      const s = get();
      if (additive) {
        // v1.0.16 §B: Ctrl/Cmd+click toggles — an already-selected
        // clip leaves the selection, an unselected one joins it.
        const has = s.selectedClipIds.includes(clipId);
        set({
          selectedClipIds: has ? s.selectedClipIds.filter((id) => id !== clipId) : [...s.selectedClipIds, clipId],
          selectedSegmentId: null,
          selectedGap: null,
        });
        return;
      }
      if (alone) {
        // v1.0.17 (B-SELECT): Alt+click selects ONLY this clip —
        // no linked followers, no matter what is linked to it.
        set({ selectedClipIds: [clipId], selectedSegmentId: null, selectedGap: null, selectionAnchorId: clipId });
        return;
      }
      // v1.0.17 (B-LINK): a plain click selects the whole linked set
      // (the clip, its leader and the leader's followers) while
      // linkage is on. Clip and segment selection stay exclusive.
      const ids = s.linkage && s.project ? linkedSetFor(s.project, clipId).map((c) => c.id) : [clipId];
      set({ selectedClipIds: ids, selectedSegmentId: null, selectedGap: null, selectionAnchorId: clipId });
    },
    selectRange: (anchorId, clipId) => {
      const s = get();
      if (!s.project) return;
      const anchor = findClip(s.project, anchorId);
      const target = findClip(s.project, clipId);
      if (!anchor || !target) {
        get().selectClip(clipId);
        return;
      }
      if (anchor.trackIndex !== target.trackIndex) {
        // Cross-track range: CapCut's behaviour here is unverified —
        // fall back to a plain select of the clicked clip.
        get().selectClip(clipId);
        return;
      }
      const track = s.project.tracks[anchor.trackIndex];
      const ordered = [...track.clips].sort((a, b) => a.start - b.start);
      const ai = ordered.findIndex((c) => c.id === anchorId);
      const bi = ordered.findIndex((c) => c.id === clipId);
      if (ai < 0 || bi < 0) {
        get().selectClip(clipId);
        return;
      }
      const ids = ordered.slice(Math.min(ai, bi), Math.max(ai, bi) + 1).map((c) => c.id);
      set({ selectedClipIds: ids, selectedSegmentId: null, selectedGap: null, selectionAnchorId: anchorId });
    },
    selectBox: (clipIds, additive) => {
      const s = get();
      const ids = additive ? [...new Set([...s.selectedClipIds, ...clipIds])] : [...clipIds];
      set({ selectedClipIds: ids, selectedSegmentId: null, selectedGap: null });
    },
    selectGap: (trackId, start, end) => {
      set({ selectedGap: { end, start, trackId }, selectedClipIds: [], selectedSegmentId: null });
    },
    clearSelection: () => {
      set({ selectedClipIds: [], selectedSegmentId: null, selectedGap: null, selectionAnchorId: null });
    },
    selectSegment: (segmentId) => {
      // v1.0.16: selecting a segment clears the clip selection.
      set({ selectedClipIds: [], selectedSegmentId: segmentId });
    },
    selectAllClips: () => {
      const s = get();
      if (!s.project) return;
      set({ selectedClipIds: allClipIds(s.project), selectedSegmentId: null });
    },
    selectTrack: (trackId) => set({ selectedTrackId: trackId }),
    setClipSpeed: (speed) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip) return;
      const clamped = Math.min(100, Math.max(0.1, speed));
      // BUG-CF-169: only persist a source length when one is truly
      // known (real media). For a free clip the "source" is just its
      // current length — persisting it would cap later trims.
      const known = clipSourceLength(s.project, clip);
      const source = known ?? clip.duration * clip.speed;
      const nd = durationAtSpeed(source, clamped);
      const patch: Partial<Clip> = {
        beatMarkers: (clip.beatMarkers ?? []).map((t) => (clip.duration > 0 ? (t * nd) / clip.duration : t)),
        duration: nd,
        speed: clamped,
      };
      if (known !== null) patch.sourceDuration = known;
      commit((p) => updateClip(p, id, patch));
    },
    setClipDuration: (seconds) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip) return;
      const known = clipSourceLength(s.project, clip);
      const source = known ?? clip.duration * clip.speed;
      const speed = speedForDuration(source, seconds);
      const nd = durationAtSpeed(source, speed);
      const patch: Partial<Clip> = {
        beatMarkers: (clip.beatMarkers ?? []).map((t) => (clip.duration > 0 ? (t * nd) / clip.duration : t)),
        duration: nd,
        speed,
      };
      if (known !== null) patch.sourceDuration = known;
      commit((p) => updateClip(p, id, patch));
    },
    setMagnetic: (v) => set({ magnetic: v }),
    setPreviewAxis: (v) => set({ previewAxis: v }),
    setPreviewTool: (v) => set({ previewTool: v }),
    setPlayhead: (t) => {
      const dur = get().project ? projectDuration(get().project!) : 0;
      set({ playhead: dur > 0 ? Math.max(0, Math.min(t, dur)) : Math.max(0, t) });
    },
    setPlaying: (v) => set(v ? { playing: true } : { playing: false, shuttleRate: 0 }),
    setVoiceoverMuteProject: (v) => set({ voiceoverMuteProject: v }),
    setRipple: (v) => set({ ripple: v }),
    setTrackProp: (trackId, patch, pushUndo = true) => {
      const s = get();
      if (!s.project) return;
      applyProject({ ...s.project, tracks: s.project.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)) }, pushUndo);
    },
    deleteTrack: (trackId) => {
      const s = get();
      if (!s.project) return;
      const track = s.project.tracks.find((t) => t.id === trackId);
      if (!track) return;
      const removedIds = new Set(track.clips.map((c) => c.id));
      const removedSegIds = new Set((track.segments ?? []).map((sg) => sg.id));
      applyProject({ ...s.project, tracks: s.project.tracks.filter((t) => t.id !== trackId) });
      set({
        selectedClipIds: s.selectedClipIds.filter((id) => !removedIds.has(id)),
        // v1.0.16: also clear a selected segment that lived on (or
        // targeted a clip on) the deleted track.
        selectedSegmentId: s.selectedSegmentId && (removedSegIds.has(s.selectedSegmentId) || removedIds.has(findSegment(s.project, s.selectedSegmentId)?.segment.targetClipId ?? '')) ? null : s.selectedSegmentId,
        selectedTrackId: s.selectedTrackId === trackId ? null : s.selectedTrackId,
      });
    },
    setZoom: (z) => set({ zoom: Math.min(120, Math.max(8, z)) }),
    splitAtPlayhead: () => {
      const s = get();
      if (!s.project) return;
      // v1.0.17 (B-SPLIT): no selection → split the main-track clip
      // under the playhead, if there is one.
      let clipId: string | undefined = s.selectedClipIds[0];
      if (!clipId) {
        const main = mainTrack(s.project);
        clipId = main?.clips.find((c) => s.playhead > c.start && s.playhead < c.start + c.duration)?.id;
        if (!clipId) return;
      }
      const next = splitClipAt(s.project, clipId, s.playhead, { linkage: s.linkage });
      if (next) applyProject(next);
    },
    splitAllAtPlayhead: () => {
      const s = get();
      if (!s.project) return;
      const next = splitAllAtPlayheadOp(s.project, s.playhead, { linkage: s.linkage });
      if (next) applyProject(next);
    },
    trimToPlayhead: (edge) => {
      const s = get();
      if (!s.project) return;
      // v1.0.17 (B-SPLIT): Q/W with no selection fall back to the
      // main-track clip under the playhead.
      let clipId: string | undefined = s.selectedClipIds[0];
      if (!clipId) {
        const main = mainTrack(s.project);
        clipId = main?.clips.find((c) => s.playhead > c.start && s.playhead < c.start + c.duration)?.id;
        if (!clipId) return;
      }
      const next = trimToPlayheadOp(s.project, clipId, edge, s.playhead, { linkage: s.linkage });
      if (next) applyProject(next);
    },
    groupSelected: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length < 2) return;
      const { project } = groupClips(s.project, s.selectedClipIds);
      applyProject(project);
    },
    ungroupSelected: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const groupIds = new Set(
        s.selectedClipIds
          .map((id) => findClip(s.project!, id)?.clip.groupId)
          .filter((g): g is string => Boolean(g)),
      );
      if (groupIds.size === 0) return;
      let next = s.project;
      for (const g of groupIds) next = ungroupClips(next, g);
      applyProject(next);
    },
    makeCompoundSelected: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length < 2) return;
      const next = makeCompound(s.project, s.selectedClipIds, `Compound ${s.selectedClipIds.length} clips`);
      if (next) applyProject(next);
    },
    // v1.0.34 (compound tabs, B-GROUP): double-click / Open compound
    // swaps the inner tracks in as the timeline (its own tab);
    // closing writes edits back onto the compound clip. Undo history
    // is per-tab (cleared on open/close) so it can never restore a
    // parent timeline inside a compound tab.
    openCompound: (clipId) => {
      const s = get();
      if (!s.project) return;
      const found = findClip(s.project, clipId);
      if (!found || !found.clip.isCompound) return;
      const inner = compoundInnerTracks(found.clip);
      if (inner.length === 0) return;
      set({
        compoundStack: [
          ...s.compoundStack,
          {
            clipId,
            name: found.clip.name,
            parentPlayhead: s.playhead,
            parentSelected: [...s.selectedClipIds],
            parentTracks: structuredClone(s.project.tracks),
          },
        ],
        playhead: 0,
        playing: false,
        project: { ...s.project, tracks: structuredClone(inner) },
        redoStack: [],
        selectedClipIds: [],
        selectedSegmentId: null,
        shuttleRate: 0,
        undoStack: [],
      });
    },
    closeCompound: () => {
      const s = get();
      if (!s.project || s.compoundStack.length === 0) return;
      const tab = s.compoundStack[s.compoundStack.length - 1];
      const inner = structuredClone(s.project.tracks);
      const parentTracks = tab.parentTracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) =>
          c.id === tab.clipId
            ? {
                ...c,
                compoundTracks: inner as unknown as Record<string, unknown>[],
                duration: Math.max(0.1, compoundInnerDuration(inner) || c.duration),
              }
            : c,
        ),
      }));
      const project = { ...s.project, tracks: parentTracks, updatedAt: new Date().toISOString() };
      const stack = s.compoundStack.slice(0, -1);
      set({ compoundStack: stack, playhead: tab.parentPlayhead, playing: false, project, redoStack: [], selectedClipIds: tab.parentSelected, shuttleRate: 0, undoStack: [], dirty: true });
      const full = reconstructProject(project);
      set({ projects: get().projects.map((p) => (p.id === full.id ? full : p)) });
    },
    breakApartSelected: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const target = s.selectedClipIds.find((id) => findClip(s.project!, id)?.clip.isCompound);
      if (!target) return;
      const next = breakApartCompound(s.project, target);
      if (next) applyProject(next);
    },
    // v1.0.34 (P16 shortcuts).
    shuttle: (dir) => {
      const s = get();
      if (dir === 0) {
        set({ playing: false, shuttleRate: 0 });
        return;
      }
      const cur = s.shuttleRate;
      const next = dir > 0
        ? (cur <= 0 ? 1 : Math.min(4, cur * 2))
        : (cur >= 0 ? -1 : Math.max(-4, cur * 2));
      set({ playing: true, shuttleRate: next });
    },
    setTimelineTool: (tool) => set({ timelineTool: tool }),
    setKeyframesPanelOpen: (v) => set({ keyframesPanelOpen: v }),
    requestInspectorRail: (rail) => set({ inspectorRequest: { nonce: Date.now(), rail } }),
    selectAdjacentClip: (dir) => {
      const s = get();
      if (!s.project) return;
      const all = s.project.tracks.flatMap((t) => t.clips.map((c) => ({ clip: c, trackId: t.id })));
      if (all.length === 0) return;
      const currentId = s.selectedClipIds[0];
      const current = all.find((a) => a.clip.id === currentId);
      const pool = current ? all.filter((a) => a.trackId === current.trackId) : all;
      const sorted = [...pool].sort((a, b) => a.clip.start - b.clip.start || a.clip.id.localeCompare(b.clip.id));
      const idx = sorted.findIndex((a) => a.clip.id === currentId);
      const next = idx === -1
        ? (dir > 0 ? sorted[0] : sorted[sorted.length - 1])
        : sorted[Math.min(sorted.length - 1, Math.max(0, idx + dir))];
      if (next) set({ selectedClipIds: [next.clip.id], selectedSegmentId: null, selectionAnchorId: next.clip.id });
    },
    toggleSelectedClipActive: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const ids = new Set(s.selectedClipIds);
      const anyEnabled = s.project.tracks.some((t) => t.clips.some((c) => ids.has(c.id) && !c.disabled));
      commit((p) => ({
        ...p,
        tracks: p.tracks.map((t) => ({
          ...t,
          clips: t.clips.map((c) => (ids.has(c.id) ? { ...c, disabled: anyEnabled } : c)),
        })),
      }));
    },
    adjustSelectedVolume: (deltaDb) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const factor = Math.pow(10, deltaDb / 20);
      const ids = new Set(s.selectedClipIds);
      commit((p) => ({
        ...p,
        tracks: p.tracks.map((t) => ({
          ...t,
          clips: t.clips.map((c) =>
            ids.has(c.id) ? { ...c, volume: Math.min(2, Math.max(0, c.volume * factor)) } : c,
          ),
        })),
      }));
    },
    copyAttributes: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const clip = findClip(s.project, s.selectedClipIds[0])?.clip;
      if (!clip) return;
      set({
        attributeClipboard: structuredClone({
          adjustment: clip.adjustment,
          animationIn: clip.animationIn,
          animationLoop: clip.animationLoop,
          animationOut: clip.animationOut,
          background: clip.background,
          chromaKey: clip.chromaKey,
          effects: clip.effects,
          eq: clip.eq,
          fadeIn: clip.fadeIn,
          fadeOut: clip.fadeOut,
          flipH: clip.flipH,
          flipV: clip.flipV,
          lut: clip.lut,
          mask: clip.mask,
          opacity: clip.opacity,
          rotation: clip.rotation,
          scale: clip.scale,
          scaleX: clip.scaleX,
          scaleY: clip.scaleY,
          speed: clip.speed,
          transitionIn: clip.transitionIn,
          volume: clip.volume,
        }),
      });
    },
    pasteAttributes: () => {
      const s = get();
      if (!s.project || !s.attributeClipboard || s.selectedClipIds.length === 0) return;
      const ids = new Set(s.selectedClipIds);
      const attrs = structuredClone(s.attributeClipboard);
      commit((p) => ({
        ...p,
        tracks: p.tracks.map((t) => ({
          ...t,
          clips: t.clips.map((c) => (ids.has(c.id) ? { ...c, ...structuredClone(attrs) } : c)),
        })),
      }));
    },
    addMarkerNewColor: () => {
      const s = get();
      if (!s.project) return;
      const colors = ['#00D9D9', '#F59E0B', '#A855F7', '#22C55E', '#EF4444'];
      const used = new Set(s.project.markers.map((m) => m.color));
      const color = colors.find((c) => !used.has(c)) ?? colors[s.project.markers.length % colors.length];
      commit((p) => ({
        ...p,
        markers: [...p.markers, { color, id: newId('marker'), label: `Marker ${p.markers.length + 1}`, time: s.playhead }],
      }));
    },
    setAudioBufferSize: (v) => {
      set({ audioBufferSize: [256, 512, 1024, 2048, 4096].includes(v) ? v : 1024 });
      persistSettings();
    },
    linkClipToBelow: (clipId) => {
      const s = get();
      if (!s.project) return;
      const found = findClip(s.project, clipId);
      if (!found) return;
      // "Below" is CapCut's layer sense: the clip on the track
      // directly underneath this one in the layer stack. Vexora
      // renders the main track at the TOP of the timeline, so the
      // layer below is toward LOWER track indices — search from the
      // track just above this one up to the first track (the main
      // track) for the first clip covering this clip's start.
      for (let ti = found.trackIndex - 1; ti >= 0; ti -= 1) {
        const below = s.project.tracks[ti].clips.find((c) => found.clip.start >= c.start && found.clip.start < c.start + c.duration);
        if (below) {
          commit((p) => updateClip(p, clipId, { linked: true, linkedToClipId: below.id }));
          return;
        }
      }
    },
    unlinkClip: (clipId) => {
      const s = get();
      if (!s.project) return;
      commit((p) => updateClip(p, clipId, { linked: false, linkedClipId: undefined, linkedToClipId: undefined }));
    },
    toggleClipLink: (clipId) => {
      const s = get();
      if (!s.project) return;
      const clip = findClip(s.project, clipId)?.clip;
      if (!clip) return;
      if (clip.linked === false) get().linkClipToBelow(clipId);
      else get().unlinkClip(clipId);
    },
    toggleTrackLink: (trackId) => {
      const s = get();
      if (!s.project) return;
      const track = s.project.tracks.find((t) => t.id === trackId);
      if (!track) return;
      let clip: Clip | undefined;
      if (track.kind === 'audio') {
        clip = track.clips.find((c) => c.linkedClipId);
      } else {
        const video = track.clips.find((c) => c.audioDetached);
        if (video) clip = s.project.tracks.flatMap((t) => t.clips).find((c) => c.linkedClipId === video.id);
      }
      if (clip) get().toggleClipLink(clip.id);
    },
    setSegmentLinked: (id, linked) => {
      const s = get();
      if (!s.project) return;
      commit((p) => updateSegmentOp(p, id, { linked }));
    },
    toggleMarkerAtPlayhead: () => {
      const s = get();
      if (!s.project) return;
      const near = s.project.markers.find((m) => Math.abs(m.time - s.playhead) < 0.05);
      if (near) {
        get().deleteMarker(near.id ?? `t${near.time}-${near.label}`);
        return;
      }
      get().addMarkerAt(s.playhead);
    },
    addMarkerAt: (time) => {
      const s = get();
      if (!s.project) return;
      const colors = ['#00D9D9', '#F59E0B', '#A855F7', '#22C55E', '#EF4444'];
      const color = colors[s.project.markers.length % colors.length];
      commit((p) => ({
        ...p,
        markers: [...p.markers, { color, id: newId('marker'), label: `Marker ${p.markers.length + 1}`, time }],
      }));
    },
    deleteMarker: (id) => {
      const s = get();
      if (!s.project) return;
      commit((p) => ({ ...p, markers: p.markers.filter((m) => (m.id ?? `t${m.time}-${m.label}`) !== id) }));
    },
    renameMarker: (id, label) => {
      const s = get();
      if (!s.project || !label.trim()) return;
      commit((p) => ({
        ...p,
        markers: p.markers.map((m) => ((m.id ?? `t${m.time}-${m.label}`) === id ? { ...m, label: label.trim() } : m)),
      }));
    },
    cycleMarkerColor: (id) => {
      const s = get();
      if (!s.project) return;
      const colors = ['#00D9D9', '#F59E0B', '#A855F7', '#22C55E', '#EF4444'];
      commit((p) => ({
        ...p,
        markers: p.markers.map((m) => {
          const key = m.id ?? `t${m.time}-${m.label}`;
          if (key !== id) return m;
          const i = colors.indexOf(m.color);
          return { ...m, color: colors[(i + 1) % colors.length] };
        }),
      }));
    },
    nextMarker: () => {
      const s = get();
      if (!s.project) return;
      const frame = 1 / (s.project.fps ?? 30);
      const next = [...s.project.markers].map((m) => m.time).sort((a, b) => a - b).find((t) => t > s.playhead + frame / 2);
      if (next !== undefined) s.setPlayhead(next);
    },
    prevMarker: () => {
      const s = get();
      if (!s.project) return;
      const frame = 1 / (s.project.fps ?? 30);
      const prev = [...s.project.markers]
        .map((m) => m.time)
        .sort((a, b) => b - a)
        .find((t) => t < s.playhead - frame / 2);
      if (prev !== undefined) s.setPlayhead(prev);
    },
    prevEditPoint: () => {
      const s = get();
      if (!s.project) return;
      const frame = 1 / (s.project.fps ?? 30);
      const prev = [...editPoints(s.project)].reverse().find((t) => t < s.playhead - frame / 2);
      if (prev !== undefined) s.setPlayhead(prev);
    },
    nextEditPoint: () => {
      const s = get();
      if (!s.project) return;
      const frame = 1 / (s.project.fps ?? 30);
      const next = editPoints(s.project).find((t) => t > s.playhead + frame / 2);
      if (next !== undefined) s.setPlayhead(next);
    },
    moveTrack: (trackId, direction) => {
      const s = get();
      if (!s.project) return;
      const next = moveTrackOp(s.project, trackId, direction);
      if (next) applyProject(next);
    },
    addTrackAt: (kind, trackId, position) => {
      const s = get();
      if (!s.project) return;
      const idx = s.project.tracks.findIndex((t) => t.id === trackId);
      if (idx < 0) return;
      const count = s.project.tracks.filter((t) => t.kind === kind).length + 1;
      const track = {
        clips: [],
        hidden: false,
        id: newId('track'),
        kind,
        locked: false,
        muted: false,
        name: `${kind === 'video' ? 'Video' : kind === 'audio' ? 'Audio' : kind === 'sticker' ? 'Stickers' : kind === 'effect' ? 'Effects' : kind === 'adjustment' ? 'Adjustment' : 'Text'} ${count}`,
        segments: [],
        solo: false,
        volume: 1,
      };
      const at = position === 'above' ? idx : idx + 1;
      applyProject({ ...s.project, tracks: [...s.project.tracks.slice(0, at), track, ...s.project.tracks.slice(at)] });
      set({ selectedTrackId: track.id });
    },
    toggleSelectedTrackLock: () => {
      const s = get();
      if (!s.project) return;
      const trackId =
        s.selectedTrackId ?? (s.selectedClipIds.length > 0 ? findClip(s.project, s.selectedClipIds[0])?.clip.trackId : undefined);
      if (!trackId) return;
      const track = s.project.tracks.find((t) => t.id === trackId);
      if (track) get().setTrackProp(trackId, { locked: !track.locked });
    },
    trimSelected: (edge, delta) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const next = trimClip(s.project, s.selectedClipIds[0], edge, delta, { linkage: s.linkage });
      if (next) applyProject(next, false);
    },
    updateSelectedClip: (patch) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      commit((p) => updateClip(p, s.selectedClipIds[0], patch));
    },

    // ---- Phase 2: keyframes & animation (all undo-covered via commit) ----
    addKeyframeAtPlayhead: (property) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip) return;
      const local = Math.max(0, Math.min(clip.duration, s.playhead - clip.start));
      const fallback =
        property === 'positionX' ? clip.positionX
        : property === 'positionY' ? clip.positionY
        : property === 'scale' ? clip.scale
        : property === 'rotation' ? clip.rotation
        : property === 'opacity' ? clip.opacity
        : property === 'volume' ? clip.volume
        : property === 'brightness' ? clip.adjustment.brightness
        : property === 'maskFeather' ? clip.mask?.feather ?? 0
        : 0;
      commit((p) => updateClip(p, id, { keyframes: addKeyframe(clip.keyframes, property, local, fallback) }));
    },
    updateKeyframe: (kfId, patch) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip) return;
      commit((p) => updateClip(p, id, { keyframes: updateKeyframe(clip.keyframes, kfId, patch) }));
    },
    removeKeyframe: (kfId) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip) return;
      commit((p) => updateClip(p, id, { keyframes: removeKeyframe(clip.keyframes, kfId) }));
    },
    setAnimation: (phase, kind, duration) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      commit((p) => updateClip(p, id, phase === 'in' ? { animationIn: { duration, kind } } : { animationOut: { duration, kind } }));
    },

    // ---- Phase 2: effects / transitions / LUT ----
    addEffect: (name, clipId) => {
      const s = get();
      if (!s.project) return { status: 'no-clip' };
      const def = anyEffectDef(name);
      if (!def) return { status: 'no-clip' };
      const explicit = clipId ? findClip(s.project, clipId)?.clip ?? null : null;
      const selected = !clipId && s.selectedClipIds.length > 0 ? findClip(s.project, s.selectedClipIds[0])?.clip ?? null : null;
      let target = explicit ?? selected;
      let redirected = false;
      if (!target) return { status: 'no-clip' };
      if (!canShowEffects(target.type)) {
        // Explicit drop on a sticker/text/audio clip: refuse, don't stack.
        if (explicit) return { status: 'blocked' };
        // Tile click with a non-video selection: redirect to the video
        // under the playhead so the user sees the effect work.
        const top = topVideoClipUnderPlayhead(s.project, s.playhead);
        if (!top) return { status: 'blocked' };
        target = top;
        redirected = true;
      }
      if (target.effects.some((e) => e.name === name)) return { status: 'already', targetName: target.name };
      const effect = { id: newId('fx'), intensity: 1, name, params: defaultEffectParams(def) };
      const id = target.id;
      commit((p) => updateClip(p, id, { effects: [...target.effects, effect] }));
      return { status: redirected ? 'redirected' : 'applied', targetName: target.name };
    },
    removeEffect: (fxId) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip) return;
      commit((p) => updateClip(p, id, { effects: clip.effects.filter((e) => e.id !== fxId) }));
    },
    updateEffect: (fxId, patch) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip) return;
      commit((p) =>
        updateClip(p, id, {
          effects: clip.effects.map((e) => (e.id === fxId ? { ...e, ...patch, params: { ...e.params, ...(patch.params ?? {}) } } : e)),
        }),
      );
    },
    // ---- v1.0.16: effect / filter-tool segments (GAP-02/03) ----
    addEffectSegment: (name, clipId) => {
      const s = get();
      if (!s.project) return { status: 'no-clip' };
      const def = anyEffectDef(name);
      if (!def) return { status: 'no-clip' };
      // Same target resolution as addEffect: explicit clip, selected
      // clip, else redirect to the top video/image clip under the
      // playhead; refuse ('blocked') when nothing can show it.
      const explicit = clipId ? findClip(s.project, clipId)?.clip ?? null : null;
      const selected = !clipId && s.selectedClipIds.length > 0 ? findClip(s.project, s.selectedClipIds[0])?.clip ?? null : null;
      let target = explicit ?? selected;
      let redirected = false;
      if (!target) return { status: 'no-clip' };
      if (!canShowEffects(target.type)) {
        if (explicit) return { status: 'blocked' };
        const top = topVideoClipUnderPlayhead(s.project, s.playhead);
        if (!top) return { status: 'blocked' };
        target = top;
        redirected = true;
      }
      // Segment span: start at the playhead clamped into the target
      // clip, 2 s by default (ASSUMED — see E-FX-SEGMENT.md), clamped
      // to the clip's end. The pure op clamps again and refuses an
      // overlapping same-effect segment ('already').
      const start = Math.min(
        Math.max(s.playhead, target.start),
        target.start + target.duration - SEGMENT_MIN_DURATION,
      );
      const effect = { id: newId('fx'), intensity: 1, name, params: defaultEffectParams(def) };
      const kind = toolEffectDef(name) ? 'tool' : 'effect';
      let created: { segmentId: string } | null = null;
      commit((p) => {
        const made = addEffectSegmentOp(p, { duration: SEGMENT_DEFAULT_DURATION, effect, kind, start, targetClipId: target.id });
        if (!made) return null;
        created = { segmentId: made.segment.id };
        return made.project;
      });
      if (!created) return { status: 'already', targetName: target.name };
      // Select the new segment (exclusive with clip selection).
      set({ selectedClipIds: [], selectedSegmentId: (created as { segmentId: string }).segmentId });
      return { segmentId: (created as { segmentId: string }).segmentId, status: redirected ? 'redirected' : 'applied', targetName: target.name };
    },
    removeEffectSegment: (id) => {
      const s = get();
      if (!s.project) return;
      commit((p) => deleteSegmentOp(p, id));
      if (s.selectedSegmentId === id) set({ selectedSegmentId: null });
    },
    updateEffectSegment: (id, patch) => {
      const s = get();
      if (!s.project) return;
      const found = findSegment(s.project, id);
      if (!found) return;
      const effect = found.segment.effect;
      commit((p) =>
        updateSegmentOp(p, id, {
          effect: { ...effect, ...patch, params: { ...effect.params, ...(patch.params ?? {}) } },
        }),
      );
    },
    moveEffectSegment: (id, newStart) => {
      const s = get();
      if (!s.project) return;
      const next = moveSegmentOp(s.project, id, newStart);
      if (next) applyProject(next, false);
    },
    trimEffectSegment: (id, edge, delta) => {
      const s = get();
      if (!s.project) return;
      const next = trimSegmentOp(s.project, id, edge, delta);
      if (next) applyProject(next, false);
    },
    setTransition: (transition, clipId) => {
      const s = get();
      if (!s.project) return;
      const id = clipId ?? (s.selectedClipIds.length > 0 ? s.selectedClipIds[0] : undefined);
      if (!id) return;
      commit((p) => updateClip(p, id, transition ? { transitionIn: transition } : { transitionIn: undefined }));
    },
    setLut: (lut) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      commit((p) => updateClip(p, id, lut ? { lut } : { lut: undefined }));
    },
    setBuiltinLut: (name, clipId) => {
      const s = get();
      if (!s.project) return { status: 'no-clip' };
      const found = BUILTIN_LUTS.find((l) => l.name === name);
      if (!found) return { status: 'no-clip' };
      const explicit = clipId ? findClip(s.project, clipId)?.clip ?? null : null;
      const selected = !clipId && s.selectedClipIds.length > 0 ? findClip(s.project, s.selectedClipIds[0])?.clip ?? null : null;
      let target = explicit ?? selected;
      let redirected = false;
      if (!target) return { status: 'no-clip' };
      if (!canShowEffects(target.type)) {
        if (explicit) return { status: 'blocked' };
        const top = topVideoClipUnderPlayhead(s.project, s.playhead);
        if (!top) return { status: 'blocked' };
        target = top;
        redirected = true;
      }
      const id = target.id;
      commit((p) => updateClip(p, id, { lut: { data: found.data, intensity: 1, name: found.name, size: found.size, source: 'builtin' } }));
      return { status: redirected ? 'redirected' : 'applied', targetName: target.name };
    },
    importLutFile: async (file) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return 'Select a clip first.';
      const ext = lutExtension(file.name);
      let parsed: { data: number[]; size: number; title: string };
      try {
        const text = await file.text();
        if (ext === '3dl') {
          parsed = parse3dl(text, file.name.replace(/\.3dl$/i, ''));
        } else if (ext === 'cube') {
          parsed = parseCube(text);
        } else {
          return 'Only .cube and .3dl LUT files are supported.';
        }
      } catch (err) {
        return err instanceof Error ? err.message : `Could not parse this .${ext || 'lut'} file.`;
      }
      const id = s.selectedClipIds[0];
      commit((p) =>
        updateClip(p, id, { lut: { data: parsed.data, intensity: 1, name: parsed.title, size: parsed.size, source: 'imported' } }),
      );
      return null;
    },
    addAdjustmentClip: (startTime, duration) => {
      const s = get();
      if (!s.project) return null;
      const project = s.project;
      // Span: explicit drop span, else selected clip, else whole project.
      const selected = s.selectedClipIds.length > 0 ? findClip(project, s.selectedClipIds[0])?.clip ?? null : null;
      const spanStart = startTime !== undefined ? Math.max(0, startTime) : selected ? selected.start : 0;
      const spanDuration = duration ?? (selected && startTime === undefined ? selected.duration : Math.max(1, projectDuration(project) - spanStart));
      // Re-select an adjustment clip that already spans this exact range.
      const existing = project.tracks
        .flatMap((t) => t.clips)
        .find((c) => c.type === 'adjustment' && c.start === spanStart && c.duration === spanDuration);
      if (existing) {
        set({ selectedClipIds: [existing.id], selectedTrackId: existing.trackId });
        return existing.id;
      }
      const count = project.tracks.flatMap((t) => t.clips).filter((c) => c.type === 'adjustment').length;
      const name = `Adjust${count + 1}`;
      let tracks = project.tracks;
      let track = tracks.find((t) => t.kind === 'adjustment' && !t.locked);
      if (!track) {
        track = { clips: [], hidden: false, id: newId('track'), kind: 'adjustment', locked: false, muted: false, name: 'Adjustment', segments: [],
      solo: false, volume: 1 };
        // The adjustment track sits ABOVE the video track (first).
        tracks = [track, ...tracks];
      }
      const base = baseClip('adjustment', name, spanDuration, spanStart);
      const clip: Clip = { ...base, trackId: track.id };
      applyProject({
        ...project,
        tracks: tracks.map((t) => (t.id === track!.id ? { ...t, clips: [...t.clips, clip] } : t)),
      });
      set({ selectedClipIds: [clip.id], selectedTrackId: track.id });
      return clip.id;
    },

    addFilterLayer: (lutName, startTime) => {
      const found = BUILTIN_LUTS.find((l) => l.name === lutName || l.id === lutName);
      if (!found) return null;
      const id = get().addAdjustmentClip(startTime);
      if (!id) return null;
      commit((p) => updateClip(p, id, { lut: { data: found.data, intensity: 1, name: found.name, size: found.size, source: 'builtin' }, name: found.name }));
      return id;
    },

    // ---- Phase 2: colour & adjustment ----
    updateAdjustment: (patch) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip) return;
      const adjustment = { ...clip.adjustment, ...patch };
      commit((p) => updateClip(p, id, { adjustment }));
    },

    // ---- Phase 2: masks / chroma / layout / background ----
    setMask: (mask) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      commit((p) => updateClip(p, id, mask ? { mask } : { mask: undefined }));
    },
    updateMask: (patch) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip?.mask) return;
      commit((p) => updateClip(p, id, { mask: { ...clip.mask!, ...patch } }));
    },
    updateChromaKey: (patch) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip) return;
      commit((p) => updateClip(p, id, { chromaKey: { ...clip.chromaKey, ...patch } }));
    },
    setLayout: (mode, slot = 0) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      commit((p) => updateClip(p, id, { layoutMode: mode, layoutSlot: slot }));
    },
    setBackground: (patch) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip) return;
      commit((p) => updateClip(p, id, { background: { ...clip.background, ...patch } }));
    },
    setMaskEditing: (v) => set({ maskEditing: v }),
    addPenPoint: (x, y) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip?.mask || clip.mask.shape !== 'pen') return;
      commit((p) => updateClip(p, id, { mask: { ...clip.mask!, points: [...clip.mask!.points, { x, y }] } }));
    },
    clearPenPoints: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip?.mask) return;
      commit((p) => updateClip(p, id, { mask: { ...clip.mask!, points: [] } }));
    },

    // ---- Phase 3: text & graphics (all undo-covered via commit) ----
    addTextClip: (presetId, startTime) => {
      const s = get();
      if (!s.project) return;
      const preset = presetId ? TEXT_STYLE_PRESETS.find((p) => p.id === presetId) : undefined;
      const style = preset ? { ...preset.style, content: preset.style.content } : defaultTextStyle('Heading');
      const base = baseClip('text', preset?.name ?? 'Text', 3, startTime ?? Math.min(s.playhead, projectDuration(s.project)));
      const clip: Clip = { ...base, text: { content: style.content, style, tts: null }, textPresetId: preset?.id };
      commit((p) => addClipToTextTrack(p, clip));
      set({ selectedClipIds: [clip.id] });
    },
    updateTextStyle: (patch) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip?.text) return;
      const style = { ...clip.text.style, ...patch };
      commit((p) => updateClip(p, id, { text: { ...clip.text!, content: style.content, style } }));
    },
    applyTextStyleToAll: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const src = findClip(s.project, s.selectedClipIds[0])?.clip;
      if (!src?.text) return;
      const { content: _content, ...styleOnly } = src.text.style;
      void _content;
      let next = s.project;
      for (const track of next.tracks) {
        for (const c of track.clips) {
          if (c.type === 'text' && c.text) {
            next = updateClip(next, c.id, { text: { ...c.text, style: { ...styleOnly, content: c.text.style.content } } });
          }
        }
      }
      applyProject(next);
    },
    addStickerClip: (stickerId, startTime) => {
      const s = get();
      if (!s.project) return;
      const def = stickerById(stickerId);
      if (!def) return;
      const base = baseClip('sticker', def.name, 3, startTime ?? Math.min(s.playhead, projectDuration(s.project)));
      const clip: Clip = { ...base, sticker: { category: def.category, id: def.id, kind: 'sticker', svg: def.svg } };
      // v1.0.2 (W4, D15): stickers land on a "Stickers N" track, never on
      // a text track (templates already did this; manual adds did not).
      commit((p) => addClipToStickerTrack(p, clip));
      set({ selectedClipIds: [clip.id] });
    },
    // Phase 5 (v1.0.20, GIF engine): a bundled GIF lands as an ANIMATED
    // sticker clip — `gifSrc` + `src` (the src is the fallback the
    // browser draws if the decoder ever fails), 3 s on a Stickers
    // track, exactly like a sticker. No `sticker` ref: the renderer
    // dispatches on `gifSrc` first.
    addGifClip: (gifId, startTime) => {
      const s = get();
      if (!s.project) return;
      const def = GIPHY_GIFS.find((g) => g.id === gifId);
      if (!def) return;
      const base = baseClip('sticker', def.name, 3, startTime ?? Math.min(s.playhead, projectDuration(s.project)));
      const clip: Clip = { ...base, gifSrc: def.src, src: def.src };
      commit((p) => addClipToStickerTrack(p, clip));
      set({ selectedClipIds: [clip.id] });
    },
    addShapeClip: (shapeId, fill, startTime) => {
      const s = get();
      if (!s.project) return;
      const base = baseClip('sticker', shapeId, 3, startTime ?? Math.min(s.playhead, projectDuration(s.project)));
      const clip: Clip = { ...base, sticker: { category: 'Shapes', id: `shape-${shapeId}`, kind: 'shape', svg: shapeSvg(shapeId, fill) } };
      commit((p) => addClipToStickerTrack(p, clip));
      set({ selectedClipIds: [clip.id] });
    },
    // ---- Phase 5: procedural backgrounds + templates (Section N) ----
    addBackgroundClip: (backgroundId, startTime) => {
      const s = get();
      if (!s.project) return;
      const def = backgroundDef(backgroundId);
      if (!def) return;
      const base = baseClip('sticker', def.name, 5, startTime ?? Math.min(s.playhead, projectDuration(s.project)));
      const clip: Clip = { ...base, sticker: { category: 'Backgrounds', id: `bg-${def.id}`, kind: 'sticker', svg: def.svg } };
      commit((p) => addClipToStickerTrack(p, clip));
      set({ selectedClipIds: [clip.id] });
    },
    useTemplate: (templateId, slotMedia) => {
      let base = get().project;
      if (!base) {
        get().createProject('Untitled Project');
        base = get().project;
      }
      if (!base) return;
      const next = slotMedia ? applyTemplateWithSlots(base, templateId, slotMedia) : applyTemplate(base, templateId);
      if (!next) return;
      const projects = [next, ...get().projects.filter((p) => p.id !== next.id)];
      writeProjects(projects);
      set({ aspectRatio: next.aspectRatio, playhead: 0, project: next, projects, redoStack: [], selectedClipIds: [], selectedSegmentId: null, undoStack: [], view: 'editor' });
    },
    // Phase 8 — collaboration + cloud (Section L)
    addComment: (author, text) => {
      const s = get();
      if (!s.project) return;
      const comments = addComment(s.project.comments ?? [], author, s.playhead, text);
      if (comments.length === (s.project.comments ?? []).length) return;
      applyProject({ ...s.project, comments });
    },
    setCommentResolved: (id, resolved) => {
      const s = get();
      if (!s.project) return;
      applyProject({ ...s.project, comments: setCommentResolved(s.project.comments ?? [], id, resolved) });
    },
    shareWith: (name) => {
      const s = get();
      if (!s.project) return;
      const trimmed = name.trim();
      if (!trimmed || (s.project.sharedWith ?? []).includes(trimmed)) return;
      applyProject({ ...s.project, sharedWith: [...(s.project.sharedWith ?? []), trimmed] });
    },
    importBundle: (bundleText) => {
      let bundle;
      try {
        bundle = parseBundle(bundleText);
      } catch (e) {
        return { error: (e as Error).message };
      }
      const migrated = migrateProject(bundle.project);
      const sessionMedia = get().projects.flatMap((p) => p.media);
      const { project: relinked, relinked: names } = relinkMedia(migrated, sessionMedia);
      const next: VidoraProject = {
        ...relinked,
        comments: mergeComments([], bundle.project.comments ?? []).merged,
        id: newId('project'),
        name: `${relinked.name} (restored)`.slice(0, 120),
        sharedWith: bundle.project.sharedWith ?? [],
      };
      const projects = [next, ...get().projects];
      writeProjects(projects);
      set({ aspectRatio: next.aspectRatio, playhead: 0, project: next, projects, redoStack: [], selectedClipIds: [], selectedSegmentId: null, undoStack: [], view: 'editor' });
      void names;
      return { projectId: next.id };
    },
    setPresentMode: (v) => set({ presentMode: v }),
    setDrawMode: (v) => set({ drawMode: v }),
    setDrawColor: (color) => set({ drawColor: color }),
    setDrawWidth: (w) => set({ drawWidth: Math.min(40, Math.max(1, w)) }),
    addDrawingStroke: (points) => {
      const s = get();
      if (!s.project || points.length < 2) return;
      const stroke = { color: s.drawColor, points, width: s.drawWidth };
      const selected = s.selectedClipIds.length > 0 ? findClip(s.project, s.selectedClipIds[0])?.clip : undefined;
      if (selected?.drawing) {
        const id = selected.id;
        commit((p) => updateClip(p, id, { drawing: { strokes: [...selected.drawing!.strokes, stroke] } }));
        return;
      }
      const base = baseClip('sticker', 'Drawing', 5, Math.min(s.playhead, projectDuration(s.project)));
      const clip: Clip = { ...base, drawing: { strokes: [stroke] } };
      commit((p) => addClipToStickerTrack(p, clip));
      set({ selectedClipIds: [clip.id] });
    },
    clearDrawing: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip?.drawing) return;
      commit((p) => updateClip(p, id, { drawing: { strokes: [] } }));
    },
    setTracking: (targetClipId) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip) return;
      if (!targetClipId) {
        commit((p) => updateClip(p, id, { tracking: undefined }));
        return;
      }
      const target = findClip(s.project, targetClipId)?.clip;
      if (!target || target.id === id) return;
      commit((p) => updateClip(p, id, { tracking: { points: clip.tracking?.points ?? [], targetClipId } }));
    },
    setTrackingMode: (v) => set({ trackingMode: v }),
    addTrackPoint: (x, y) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip?.tracking) return;
      const time = Math.round(s.playhead * 100) / 100;
      const points = clip.tracking.points.filter((pt) => Math.abs(pt.time - time) > 0.05);
      points.push({ time, x, y });
      points.sort((a, b) => a.time - b.time);
      commit((p) => updateClip(p, id, { tracking: { ...clip.tracking!, points } }));
    },
    clearTrackPoints: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      const clip = findClip(s.project, id)?.clip;
      if (!clip?.tracking) return;
      commit((p) => updateClip(p, id, { tracking: { ...clip.tracking!, points: [] } }));
    },

    // ---- Phase 3: captions & speech ----
    addCaptionCue: () => {
      const s = get();
      if (!s.project) return;
      const start = Math.round(s.playhead * 100) / 100;
      const cue = { end: start + 2, id: newId('cue'), start, text: 'New caption', translations: {}, words: retimeWords('New caption', start, start + 2) };
      applyProject({ ...s.project, captions: [...s.project.captions, cue].sort((a, b) => a.start - b.start) });
    },
    updateCaptionCue: (id, patch) => {
      const s = get();
      if (!s.project) return;
      const cue = s.project.captions.find((c) => c.id === id);
      if (!cue) return;
      const next = { ...cue, ...patch };
      if (patch.text !== undefined || patch.start !== undefined || patch.end !== undefined) {
        next.words = retimeWords(next.text, next.start, next.end);
      }
      applyProject({ ...s.project, captions: s.project.captions.map((c) => (c.id === id ? next : c)).sort((a, b) => a.start - b.start) });
    },
    deleteCaptionCue: (id) => {
      const s = get();
      if (!s.project) return;
      applyProject({ ...s.project, captions: s.project.captions.filter((c) => c.id !== id) });
    },
    deleteAllCaptions: () => {
      const s = get();
      if (!s.project) return;
      applyProject({ ...s.project, captions: [] });
    },
    splitCaptionCueAtPlayhead: () => {
      const s = get();
      if (!s.project) return;
      const cue = s.project.captions.find((c) => s.playhead > c.start && s.playhead < c.end);
      if (!cue) return;
      const halves = splitCue(cue, s.playhead);
      if (!halves) return;
      applyProject({
        ...s.project,
        captions: [...s.project.captions.filter((c) => c.id !== cue.id), halves[0], halves[1]].sort((a, b) => a.start - b.start),
      });
    },
    setCaptionStyle: (styleId) => {
      const s = get();
      if (!s.project) return;
      applyProject({ ...s.project, captionStyleId: styleId });
    },
    importCaptionsFile: async (file) => {
      const s = get();
      if (!s.project) return 'No project is open.';
      let cues;
      try {
        cues = parseCaptionFile(file.name, await file.text());
      } catch (err) {
        return err instanceof Error ? err.message : 'Could not parse this caption file.';
      }
      const project = get().project;
      if (!project) return 'No project is open.';
      const merged = [...project.captions, ...cues].sort((a, b) => a.start - b.start);
      applyProject({ ...project, captions: merged });
      return null;
    },
    exportCaptions: (format) => {
      const s = get();
      if (!s.project) return '';
      return format === 'srt' ? serializeSrt(s.project.captions) : serializeVtt(s.project.captions);
    },
    generateCaptionsFromTranscript: (transcript, _language, identifyFillers = false) => {
      const s = get();
      if (!s.project) return;
      void _language; // language is a UI choice for now; cues store text only (Vosk STT is Phase 7)
      const selected = s.selectedClipIds.length > 0 ? findClip(s.project, s.selectedClipIds[0])?.clip : undefined;
      const start = selected ? selected.start : 0;
      const end = selected ? selected.start + selected.duration : Math.max(5, projectDuration(s.project));
      const cues = transcriptToCues(transcript, start, end, 8, identifyFillers);
      if (cues.length === 0) return;
      applyProject({ ...s.project, captions: [...s.project.captions, ...cues].sort((a, b) => a.start - b.start) });
    },
    generateCaptionsFromWords: (words, offset, identifyFillers = false) => {
      const s = get();
      if (!s.project) return;
      const cues = wordsToCues(words, offset, 8, identifyFillers);
      if (cues.length === 0) return;
      applyProject({ ...s.project, captions: [...s.project.captions, ...cues].sort((a, b) => a.start - b.start) });
    },
    translateCaptionCue: (id, language, text) => {
      const s = get();
      if (!s.project) return;
      applyProject({
        ...s.project,
        captions: s.project.captions.map((c) => (c.id === id ? { ...c, translations: { ...c.translations, [language]: text } } : c)),
      });
    },
    addTtsNarration: (text, voice, rate, pitch) => {
      const s = get();
      if (!s.project || !text.trim()) return;
      const words = text.trim().split(/\s+/).length;
      const duration = Math.min(30, Math.max(3, Math.round(words * 0.45)));
      const style = defaultTextStyle(text.trim());
      const base = baseClip('text', 'Narration', duration, Math.min(s.playhead, projectDuration(s.project)));
      const clip: Clip = {
        ...base,
        text: { content: text.trim(), style: { ...style, fontSize: 20 }, tts: { pitch, rate, voice } },
      };
      commit((p) => addClipToTextTrack(p, clip));
      set({ selectedClipIds: [clip.id] });
    },

    // Phase 4 — audio (Section J)
    detachAudio: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const id = s.selectedClipIds[0];
      let audioClipId: string | null = null;
      commit((p) => {
        const result = detachAudio(p, id);
        if (!result) return null;
        audioClipId = result.audioClipId;
        return result.project;
      });
      if (audioClipId) set({ selectedClipIds: [audioClipId] });
    },
    setMixer: (patch) => {
      const s = get();
      if (!s.project) return;
      applyProject({ ...s.project, mixer: { ...s.project.mixer, ...patch } });
    },
    normalizeSelectedClip: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return null;
      const found = findClip(s.project, s.selectedClipIds[0]);
      if (!found || found.clip.type !== 'audio') return null;
      const media = s.project.media.find((m) => m.id === found.clip.mediaId);
      const gain = normalizeGain(media?.peakLevel);
      if (gain === null) return null;
      commit((p) => updateClip(p, found.clip.id, { volume: gain }));
      return gain;
    },
    applyVoiceToAll: (voiceId) => {
      const s = get();
      if (!s.project) return;
      commit((p) => ({
        ...p,
        tracks: p.tracks.map((t) => ({ ...t, clips: t.clips.map((c) => (c.type === 'audio' ? { ...c, voice: voiceId } : c)) })),
      }));
    },
    splitSelectedAtTimes: (times) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0 || times.length === 0) return;
      commit((p) => splitClipAtTimes(p, s.selectedClipIds[0], times));
    },
    addVoiceoverClip: async (blob, name, durationSeconds) => {
      const s = get();
      if (!s.project) return;
      const file = new File([blob], name, { type: blob.type || 'audio/webm' });
      const item = await importFile(file);
      if (!item) return;
      // MediaRecorder webm often reports no (finite) duration — fall back
      // to the seconds actually recorded, so a real recording never vanishes.
      const duration = item.duration && item.duration > 0 ? item.duration : durationSeconds;
      if (!duration || duration <= 0) return;
      const timedItem = { ...item, duration };
      const state = get();
      if (!state.project) return;
      const base = baseClip('audio', timedItem.name, timedItem.duration, Math.min(state.playhead, projectDuration(state.project)));
      const clip: Clip = { ...base, mediaId: timedItem.id, src: timedItem.src, sourceDuration: timedItem.duration };
      commit((p) => addClipToAudioTrack({ ...p, media: [...p.media, timedItem] }, clip));
      set({ selectedClipIds: [clip.id] });
    },
    addAudioClip: (mediaId, start) => {
      const s = get();
      if (!s.project) return;
      const media = s.project.media.find((m) => m.id === mediaId);
      if (!media || media.kind !== 'audio') return;
      const duration = media.duration && media.duration > 0 ? media.duration : 5;
      const base = baseClip('audio', media.name, duration, start ?? Math.min(s.playhead, projectDuration(s.project)));
      const clip: Clip = { ...base, mediaId: media.id, src: media.src, sourceDuration: duration };
      commit((p) => addClipToAudioTrack(p, clip));
      set({ selectedClipIds: [clip.id] });
    },
    addAiMediaClip: (mediaId) => {
      const s = get();
      if (!s.project) return;
      const media = s.project.media.find((m) => m.id === mediaId);
      if (!media || media.kind === 'audio') return;
      const duration = media.kind === 'image' || media.kind === 'gif' ? 5 : media.duration && media.duration > 0 ? media.duration : 5;
      const type = media.kind === 'image' || media.kind === 'gif' ? 'image' : 'video';
      const base = baseClip(type, media.name, duration, Math.min(s.playhead, projectDuration(s.project)));
      // BUG-CF-169: still images get no source length (they stretch
      // freely); real video keeps its true media duration as the cap.
      const clip: Clip = {
        ...base,
        mediaId: media.id,
        src: media.src,
        // Phase 5 (v1.0.20, GIF engine): imported GIFs animate via the
        // decoder path (same as addMediaToTimeline above).
        ...(media.kind === 'gif' ? { gifSrc: media.src } : {}),
        ...(type === 'video' && media.duration !== undefined && media.duration > 0 ? { sourceDuration: media.duration } : {}),
      };
      commit((p) => addClipToVideoTrack(p, clip));
      set({ selectedClipIds: [clip.id] });
    },
    // Phase 7 — AI tools (Section K)
    addRenderedMedia: async (blob, name, durationSeconds) => {
      const s = get();
      if (!s.project) return;
      const file = new File([blob], name, { type: blob.type || 'video/webm' });
      const item = await importFile(file);
      if (!item) return;
      const duration = item.duration && item.duration > 0 ? item.duration : durationSeconds;
      if (!duration || duration <= 0) return;
      const timedItem = { ...item, duration };
      const state = get();
      if (!state.project) return;
      const kind = timedItem.kind === 'audio' ? 'audio' : 'video';
      const base = baseClip(kind, timedItem.name, timedItem.duration, Math.min(state.playhead, projectDuration(state.project)));
      const clip: Clip = { ...base, mediaId: timedItem.id, src: timedItem.src, sourceDuration: timedItem.duration };
      const add = kind === 'audio' ? addClipToAudioTrack : addClipToVideoTrack;
      commit((p) => add({ ...p, media: [...p.media, timedItem] }, clip));
      set({ selectedClipIds: [clip.id] });
    },
    smartCutRanges: (ranges) => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0 || ranges.length === 0) return;
      const found = findClip(s.project, s.selectedClipIds[0]);
      if (!found) return;
      const clip = found.clip;
      const abs = ranges
        .map((r) => ({ end: clip.start + r.end, start: clip.start + r.start }))
        .filter((r) => r.end > clip.start + 0.05 && r.start < clip.start + clip.duration - 0.05)
        .map((r) => ({ end: Math.min(clip.start + clip.duration, r.end), start: Math.max(clip.start, r.start) }));
      if (abs.length === 0) return;
      const edges = [...new Set(abs.flatMap((r) => [r.start, r.end]))].sort((a, b) => a - b);
      commit((p) => {
        let next = splitClipAtTimes(p, clip.id, edges);
        const track = next.tracks.find((t) => t.id === clip.trackId);
        if (!track) return next;
        const victims = track.clips
          .filter((c) => abs.some((r) => c.start >= r.start - 0.01 && c.start + c.duration <= r.end + 0.01))
          .map((c) => c.id);
        // v1.0.17: smart-cut removes ONLY the cut pieces — a linked
        // follower must NOT be deleted wholesale with its video piece
        // (it was never ripple-cut to match), so linkage is off here.
        for (const id of victims) next = rippleDeleteClip(next, id, { linkage: false });
        return next;
      });
      set({ selectedClipIds: [], selectedSegmentId: null });
    },
    buildReelProject: (name, mediaId, segments) => {
      const s = get();
      if (!s.project) return;
      const media = s.project.media.find((m) => m.id === mediaId);
      if (!media || segments.length === 0) return;
      get().createProject(name);
      const state = get();
      const project = state.project;
      if (!project) return;
      const item: MediaItem = { ...media, id: newId('media') };
      const kind = media.kind === 'audio' ? 'audio' : 'video';
      const track = project.tracks.find((t) => t.kind === kind);
      if (!track) return;
      let t = 0;
      const clips = segments.map((seg) => {
        const base = baseClip(kind, media.name, seg.duration, t);
        const clip: Clip = { ...base, mediaId: item.id, src: item.src, sourceDuration: media.duration ?? seg.duration, sourceStart: seg.start, trackId: track.id };
        t += seg.duration;
        return clip;
      });
      applyProject({ ...project, media: [item], tracks: project.tracks.map((tr) => (tr.id === track.id ? { ...tr, clips } : tr)) }, false);
      set({ playhead: 0, selectedClipIds: [], selectedSegmentId: null });
    },
    buildScriptProject: (name, scenes, withNarration) => {
      if (scenes.length === 0) return;
      get().createProject(name);
      const state = get();
      if (!state.project) return;
      let t = 0;
      const mediaItems: MediaItem[] = [];
      const videoClips: Clip[] = [];
      const textClips: Clip[] = [];
      for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        if (scene.imageDataUrl) {
          const item: MediaItem = {
            createdAt: new Date().toISOString(),
            duration: scene.duration,
            folderId: 'folder-all',
            height: 1080,
            id: newId('media'),
            kind: 'image',
            mime: 'image/png',
            name: `Scene ${i + 1}`,
            size: scene.imageDataUrl.length,
            src: scene.imageDataUrl,
            width: 1920,
          };
          mediaItems.push(item);
          const base = baseClip('image', item.name, scene.duration, t);
          // BUG-CF-169: a still image has no source length — it
          // stretches freely, so no sourceDuration is baked in.
          videoClips.push({ ...base, mediaId: item.id, src: item.src });
        }
        const style = defaultTextStyle(scene.line);
        const base = baseClip('text', `Scene ${i + 1} text`, scene.duration, t);
        textClips.push({
          ...base,
          text: {
            content: scene.line,
            style,
            tts: withNarration ? { pitch: 1, rate: 1, voice: 'Narrator' } : null,
          },
        });
        t += scene.duration;
      }
      commit((p) => {
        let next: VidoraProject = { ...p, media: [...p.media, ...mediaItems] };
        for (const c of videoClips) next = addClipToVideoTrack(next, c);
        for (const c of textClips) next = addClipToTextTrack(next, c);
        return next;
      });
      set({ playhead: 0, selectedClipIds: [], selectedSegmentId: null });
    },
    addMediaItem: (item) => {
      const s = get();
      if (!s.project) return;
      if (s.project.media.some((m) => m.id === item.id)) return;
      applyProject({ ...s.project, media: [...s.project.media, item] });
    },

    addFolder: (name) => {
      const s = get();
      if (!s.project || !name.trim()) return;
      applyProject({ ...s.project, folders: [...s.project.folders, { id: newId('folder'), name: name.trim().slice(0, 80) }] });
    },

    setActiveTab: (tab) => set({ activeTab: tab }),
    setAspectRatio: (ratio) => {
      const s = get();
      if (!s.project) return set({ aspectRatio: ratio });
      const resolution = resolutionForRatio(ratio, s.customRatio);
      applyProject({ ...s.project, aspectRatio: ratio, resolution });
      set({ aspectRatio: ratio });
    },
    setCustomRatio: (width, height) => {
      const s = get();
      const customRatio = { height: Math.max(1, height), width: Math.max(1, width) };
      set({ customRatio });
      if (!s.project) return;
      applyProject({ ...s.project, aspectRatio: 'custom', customRatio, resolution: customRatio });
      set({ aspectRatio: 'custom' });
    },
    setExportOpen: (v) => set({ exportOpen: v }),
    setExportTab: (tab) => set({ exportTab: tab }),
    setExportRange: (range) => {
      if (!range) return set({ exportRange: null });
      const dur = get().project ? projectDuration(get().project!) : 0;
      const start = Math.max(0, Math.min(range.start, dur > 0 ? dur : range.start));
      const end = Math.max(start, dur > 0 ? Math.min(range.end, dur) : range.end);
      set({ exportRange: { end, label: range.label, start } });
    },
    setShortcutsOpen: (v) => set({ shortcutsOpen: v }),
    setAiToolsOverlay: (tool) => set({ aiToolsOverlay: tool }),
    setShortcut: (action, combo) => {
      const shortcuts = { ...get().shortcuts, [action]: combo };
      saveShortcuts(shortcuts);
      set({ shortcuts });
    },
    resetShortcuts: () => {
      saveShortcuts({ ...DEFAULT_SHORTCUTS });
      set({ shortcuts: { ...DEFAULT_SHORTCUTS } });
    },
    setTheme: (theme) => {
      set({ theme });
      persistSettings();
    },
    // Phase 9 — settings, locale, onboarding (Section M)
    setLocale: (locale) => {
      saveLocale(locale);
      set({ locale });
    },
    setSettingsOpen: (v) => set({ settingsOpen: v }),
    setShowTaskBar: (v) => {
      set({ showTaskBar: v });
      persistSettings();
    },
    setShowSidebar: (v) => {
      set({ showSidebar: v });
      persistSettings();
    },
    setInputPreference: (v) => {
      set({ inputPreference: v });
      persistSettings();
    },
    // v1.0.33 (Settings rebuild): every setter persists at once, so a
    // choice survives a reload. The cache limit also applies live to
    // the in-memory caches (oldest entries drop first).
    setPreviewQuality: (v) => {
      set({ previewQuality: v });
      persistSettings();
    },
    setProxyEnabled: (v) => {
      set({ proxyEnabled: v });
      persistSettings();
    },
    setProxyResolution: (v) => {
      set({ proxyResolution: v });
      persistSettings();
    },
    setHardwareEncoding: (v) => {
      set({ hardwareEncoding: v });
      persistSettings();
    },
    setHardwareDecoding: (v) => {
      set({ hardwareDecoding: v });
      persistSettings();
    },
    setAutoRender: (v) => {
      set({ autoRender: v });
      persistSettings();
    },
    setAutosaveIntervalSec: (v) => {
      set({ autosaveIntervalSec: Math.min(600, Math.max(3, Math.round(v))) });
      persistSettings();
    },
    setDefaultFrameRate: (v) => {
      set({ defaultFrameRate: [24, 25, 30, 50, 60].includes(v) ? v : 30 });
      persistSettings();
    },
    setDefaultResolution: (v) => {
      set({ defaultResolution: v });
      persistSettings();
    },
    setCacheLimit: (v) => {
      const limit = [100, 200, 500].includes(v) ? v : 200;
      set({ cacheLimit: limit });
      applyCacheLimit(limit);
      persistSettings();
    },
    setInPoint: (v) => {
      const dur = get().project ? projectDuration(get().project!) : 0;
      set({ inPoint: v === null ? null : dur > 0 ? Math.max(0, Math.min(v, dur)) : Math.max(0, v) });
    },
    setOutPoint: (v) => {
      const dur = get().project ? projectDuration(get().project!) : 0;
      set({ outPoint: v === null ? null : dur > 0 ? Math.max(0, Math.min(v, dur)) : Math.max(0, v) });
    },
    clearRange: () => set({ inPoint: null, outPoint: null }),
    selectRangeByClip: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const found = findClip(s.project, s.selectedClipIds[0]);
      if (!found) return;
      set({ inPoint: found.clip.start, outPoint: found.clip.start + found.clip.duration });
    },
    fixSyncSlip: (audioId) => {
      const s = get();
      if (!s.project) return;
      const found = findClip(s.project, audioId);
      if (!found || found.clip.type !== 'audio' || !found.clip.linkedClipId) return;
      const video = findClip(s.project, found.clip.linkedClipId)?.clip;
      if (!video) return;
      commit((p) => updateClip(p, audioId, { duration: video.duration, start: video.start }));
    },
    addClipMarker: () => {
      const s = get();
      if (!s.project || s.selectedClipIds.length === 0) return;
      const found = findClip(s.project, s.selectedClipIds[0]);
      if (!found) return;
      const clip = found.clip;
      const local = Math.min(Math.max(0, s.playhead - clip.start), clip.duration);
      const marker = {
        clipId: clip.id,
        clipTime: local,
        color: '#F59E0B',
        id: newId('marker'),
        label: `${clip.name} @ ${local.toFixed(1)}s`,
        time: clip.start + local,
      };
      applyProject({ ...s.project, markers: [...(s.project.markers ?? []), marker] });
    },
    setBilingualLanguage: (language) => {
      const s = get();
      if (!s.project) return;
      const next = { ...s.project };
      if (language) next.bilingualLanguage = language;
      else delete next.bilingualLanguage;
      applyProject(next);
    },
    removeFillerWordsFromCaptions: () => {
      const s = get();
      if (!s.project) return 0;
      const before = s.project.captions.reduce((n, c) => n + c.words.filter((w) => w.filler).length, 0);
      if (before === 0) return 0;
      applyProject({ ...s.project, captions: removeFillerWordsFromCues(s.project.captions) });
      return before;
    },
    resetSettings: () => {
      saveLocale('en');
      set({
        autoRender: true,
        autosaveIntervalSec: 3,
        cacheLimit: 200,
        defaultFrameRate: 30,
        defaultResolution: '1080p',
        hardwareDecoding: true,
        hardwareEncoding: true,
        inputPreference: 'default',
        locale: 'en',
        previewQuality: 'quality',
        proxyEnabled: false,
        proxyResolution: 540,
        settingsOpen: false,
        showSidebar: true,
        showTaskBar: true,
        theme: 'dark',
      });
      applyCacheLimit(200);
      persistSettings();
    },
    dismissRecovery: () => set({ recoveredNotice: null }),
    snapshot: () => {
      const s = get();
      if (!s.project) return;
      set({ redoStack: [], undoStack: [...s.undoStack, JSON.stringify(s.project)].slice(-100) });
    },
    saveNow: () => {
      const s = get();
      if (!s.project) return;
      writeProjects(s.projects);
      // v1.0.50: version-history snapshot on save (cap 20, deduped;
      // at most one per minute unless clip count changed).
      try {
        const full = reconstructProject(s.project);
        const versions = listVersions(full.id);
        const last = versions[0];
        const clips = full.tracks.reduce((n, t) => n + t.clips.length, 0);
        if (!last || Date.now() - new Date(last.at).getTime() >= 60_000 || last.clips !== clips) {
          snapshotProject(full);
        }
      } catch {
        /* history best-effort */
      }
      try {
        localStorage.setItem(autosaveKey(s.project.id), JSON.stringify({ project: reconstructProject(s.project), savedAt: new Date().toISOString() }));
      } catch {
        /* ignore */
      }
      set({ dirty: false, lastSavedAt: new Date().toISOString() });
    },
    undo: () => {
      const s = get();
      if (s.undoStack.length === 0 || !s.project) return;
      const prev = s.undoStack[s.undoStack.length - 1];
      const project = parseProject(JSON.parse(prev) as unknown);
      const projects = s.projects.map((p) => (p.id === project.id ? reconstructProject(project) : p));
      set({ project, projects, redoStack: [...s.redoStack, JSON.stringify(s.project)], undoStack: s.undoStack.slice(0, -1), dirty: true });
    },
    redo: () => {
      const s = get();
      if (s.redoStack.length === 0 || !s.project) return;
      const nextRaw = s.redoStack[s.redoStack.length - 1];
      const project = parseProject(JSON.parse(nextRaw) as unknown);
      const projects = s.projects.map((p) => (p.id === project.id ? reconstructProject(project) : p));
      set({ project, projects, redoStack: s.redoStack.slice(0, -1), undoStack: [...s.undoStack, JSON.stringify(s.project)], dirty: true });
    },
  };
});

/** Autosave loop: call once from App. Saves while dirty, at the
 * stored interval (Settings → Project; default 3 s).
 * v1.0.4 (BUG-CF-031): also flush on beforeunload/pagehide — without
 * it, a change made less than 3 s before a reload or close was lost
 * (e.g. picking a Ratio then reloading at once came back 16:9).
 * v1.0.33: the interval is read fresh on every tick, so changing the
 * setting takes effect without restarting the loop. */
export function startAutosave(): () => void {
  const flush = () => {
    const s = useProjectStore.getState();
    if (s.dirty && s.project) s.saveNow();
  };
  let timer: number | undefined;
  let stopped = false;
  const tick = () => {
    if (stopped) return;
    const s = useProjectStore.getState();
    if (s.dirty && s.project) s.saveNow();
    timer = window.setTimeout(tick, Math.max(3000, (s.autosaveIntervalSec ?? 3) * 1000));
  };
  timer = window.setTimeout(tick, Math.max(3000, (useProjectStore.getState().autosaveIntervalSec ?? 3) * 1000));
  window.addEventListener('beforeunload', flush);
  window.addEventListener('pagehide', flush);
  return () => {
    stopped = true;
    if (timer !== undefined) window.clearTimeout(timer);
    window.removeEventListener('beforeunload', flush);
    window.removeEventListener('pagehide', flush);
  };
}

export function projectDurationNow(): number {
  const p = useProjectStore.getState().project;
  return p ? projectDuration(p) : 0;
}
