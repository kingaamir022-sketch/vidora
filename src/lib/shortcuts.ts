/**
 * Customizable keyboard shortcuts (master spec § Shortcuts; CapCut-fix
 * 2026-11-25, W1). The DEFAULT bindings match CapCut desktop, in
 * CapCut's listed order: Select all Ctrl+A, Copy Ctrl+C, Cut Ctrl+X,
 * Paste Ctrl+V, Delete Backspace, Undo Ctrl+Z, Redo Ctrl+Shift+Z (and
 * Ctrl+Y), Play/pause Space, Split Ctrl+B, Zoom in/out Ctrl+/-, Last/
 * Next frame Left/Right, Preview axis S, Attach N, Separate audio
 * Ctrl+Shift+S, Full screen Ctrl+Shift+F, Hand tool H, Move V, Zoom
 * to fit Shift+Z.
 *
 * v1.0.17 (B-SHORTCUTS, B-MARKER, B-RIPPLE, B-SPLIT, B-GROUP) — the
 * v1.0.1 header above was WRONG for CapCut desktop (Web-only
 * evidence): desktop DOES have markers (M adds one, Shift+M jumps to
 * the next), a ripple delete (Shift+Delete, plus the right-click
 * menu), and Duplicate (Ctrl+D). All three bindings are restored
 * here, and the Phase 2 additions land with them: Q/W ripple-trim to
 * the playhead, P main-track magnet, `~` linkage, Escape clear
 * selection, Up/Down prev/next edit point, Home/End go to start/end,
 * Shift+M next marker, Ctrl+Shift+M previous marker, Ctrl+Shift+B
 * split all, Ctrl+G group, Ctrl+Shift+G ungroup, Ctrl+T insert text,
 * Ctrl+L lock the selected track, Ctrl+Y redo. J/K/L and quote are
 * NOT bound — no desktop source confirmed them (ASSUMED).
 *
 * v1.0.33 (P10-COMPLETENESS, timeline sub-gaps): the "/"+"X" gap is
 * really Shift+X / Alt+X — CapCut 9.9.0's own Shortcuts panel (read
 * from the installed app, inputzen.com/shortcuts/capcut) lists
 * "Select by clip Shift+X" and "Deselect Alt+X", plus "In point I"
 * and "Out point O" for the same range. A bare "/" key is NOT in
 * that panel, so it stays unbound. Range = in/out points on the
 * timeline ruler; Shift+X sets the range to the selected clip's span.
 *
 * NOTE: Ctrl+T and Ctrl+D are browser-reserved in Chrome (new tab /
 * bookmark) — they still fire in the Electron desktop app and in the
 * Playwright headless shell; in a plain browser tab the browser wins.
 */

export type ShortcutAction =
  | 'selectAll'
  | 'copy'
  | 'cut'
  | 'paste'
  | 'delete'
  | 'rippleDelete'
  | 'undo'
  | 'redo'
  | 'redoAlt'
  | 'togglePlay'
  | 'split'
  | 'splitAll'
  | 'trimStartToPlayhead'
  | 'trimEndToPlayhead'
  | 'zoomIn'
  | 'zoomOut'
  | 'frameStepPrev'
  | 'frameStepNext'
  | 'prevEdit'
  | 'nextEdit'
  | 'goToStart'
  | 'goToEnd'
  | 'previewAxis'
  | 'attachToggle'
  | 'toggleMainTrackMagnet'
  | 'toggleLinkage'
  | 'separateAudio'
  | 'fullscreen'
  | 'handTool'
  | 'moveTool'
  | 'zoomToFit'
  | 'addMarker'
  | 'nextMarker'
  | 'prevMarker'
  | 'clearSelection'
  | 'duplicate'
  | 'group'
  | 'ungroup'
  | 'insertText'
  | 'toggleTrackLock'
  | 'markIn'
  | 'markOut'
  | 'selectByClip'
  | 'clearRange';

/** CapCut's order in the shortcuts list. */
export const SHORTCUT_ORDER: ShortcutAction[] = [
  'selectAll',
  'copy',
  'cut',
  'paste',
  'delete',
  'rippleDelete',
  'undo',
  'redo',
  'redoAlt',
  'togglePlay',
  'split',
  'splitAll',
  'trimStartToPlayhead',
  'trimEndToPlayhead',
  'zoomIn',
  'zoomOut',
  'frameStepPrev',
  'frameStepNext',
  'prevEdit',
  'nextEdit',
  'goToStart',
  'goToEnd',
  'previewAxis',
  'attachToggle',
  'toggleMainTrackMagnet',
  'toggleLinkage',
  'separateAudio',
  'fullscreen',
  'handTool',
  'moveTool',
  'zoomToFit',
  'addMarker',
  'nextMarker',
  'prevMarker',
  'clearSelection',
  'duplicate',
  'group',
  'ungroup',
  'insertText',
  'toggleTrackLock',
  'markIn',
  'markOut',
  'selectByClip',
  'clearRange',
];

export const SHORTCUT_LABELS: Record<ShortcutAction, string> = {
  selectAll: 'Select all',
  copy: 'Copy',
  cut: 'Cut',
  paste: 'Paste',
  delete: 'Delete',
  rippleDelete: 'Ripple delete',
  undo: 'Undo',
  redo: 'Redo',
  redoAlt: 'Redo (alt)',
  togglePlay: 'Play/pause',
  split: 'Split',
  splitAll: 'Split all',
  trimStartToPlayhead: 'Ripple trim start to playhead',
  trimEndToPlayhead: 'Ripple trim end to playhead',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  frameStepPrev: 'Last frame',
  frameStepNext: 'Next frame',
  prevEdit: 'Previous edit point',
  nextEdit: 'Next edit point',
  goToStart: 'Go to start',
  goToEnd: 'Go to end',
  previewAxis: 'Preview axis',
  attachToggle: 'Attach',
  toggleMainTrackMagnet: 'Main track magnet',
  toggleLinkage: 'Linkage',
  separateAudio: 'Separate audio',
  fullscreen: 'Full screen',
  handTool: 'Hand tool',
  moveTool: 'Move',
  zoomToFit: 'Zoom to fit',
  addMarker: 'Add marker',
  nextMarker: 'Next marker',
  prevMarker: 'Previous marker',
  clearSelection: 'Clear selection',
  duplicate: 'Duplicate',
  group: 'Group',
  ungroup: 'Ungroup',
  insertText: 'Insert text',
  toggleTrackLock: 'Lock track',
  markIn: 'In point',
  markOut: 'Out point',
  selectByClip: 'Select by clip',
  clearRange: 'Deselect range',
};

export const DEFAULT_SHORTCUTS: Record<ShortcutAction, string> = {
  selectAll: 'ctrl+a',
  copy: 'ctrl+c',
  cut: 'ctrl+x',
  paste: 'ctrl+v',
  delete: 'backspace',
  rippleDelete: 'shift+delete',
  undo: 'ctrl+z',
  redo: 'ctrl+shift+z',
  redoAlt: 'ctrl+y',
  togglePlay: 'space',
  split: 'ctrl+b',
  splitAll: 'ctrl+shift+b',
  trimStartToPlayhead: 'q',
  trimEndToPlayhead: 'w',
  zoomIn: 'ctrl+=',
  zoomOut: 'ctrl+-',
  frameStepPrev: 'arrowleft',
  frameStepNext: 'arrowright',
  prevEdit: 'arrowup',
  nextEdit: 'arrowdown',
  goToStart: 'home',
  goToEnd: 'end',
  previewAxis: 's',
  attachToggle: 'n',
  toggleMainTrackMagnet: 'p',
  toggleLinkage: 'shift+~',
  separateAudio: 'ctrl+shift+s',
  fullscreen: 'ctrl+shift+f',
  handTool: 'h',
  moveTool: 'v',
  zoomToFit: 'shift+z',
  addMarker: 'm',
  nextMarker: 'shift+m',
  prevMarker: 'ctrl+shift+m',
  clearSelection: 'escape',
  duplicate: 'ctrl+d',
  group: 'ctrl+g',
  ungroup: 'ctrl+shift+g',
  insertText: 'ctrl+t',
  toggleTrackLock: 'ctrl+l',
  markIn: 'i',
  markOut: 'o',
  selectByClip: 'shift+x',
  clearRange: 'alt+x',
};

export const SHORTCUTS_STORAGE_KEY = 'vidora.shortcuts.v1';

export function loadShortcuts(): Record<ShortcutAction, string> {
  try {
    const raw = localStorage.getItem(SHORTCUTS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SHORTCUTS };
    const parsed = JSON.parse(raw) as Partial<Record<string, string>>;
    // Drop stored bindings for actions that no longer exist, and fill
    // in the defaults for actions added since the stored map was
    // saved (e.g. the v1.0.17 additions). A stored custom binding
    // always wins over a changed default for the same action.
    const kept: Partial<Record<ShortcutAction, string>> = {};
    for (const action of SHORTCUT_ORDER) {
      if (typeof parsed[action] === 'string') kept[action] = parsed[action] as string;
    }
    return { ...DEFAULT_SHORTCUTS, ...kept };
  } catch {
    return { ...DEFAULT_SHORTCUTS };
  }
}

export function saveShortcuts(map: Record<ShortcutAction, string>): void {
  localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(map));
}

/** Normalise a KeyboardEvent to the stored combo format, e.g. "ctrl+shift+z". */
export function eventToCombo(e: KeyboardEvent): string {
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('ctrl');
  if (e.shiftKey) parts.push('shift');
  if (e.altKey) parts.push('alt');
  const key = e.key.toLowerCase();
  if (key !== 'control' && key !== 'shift' && key !== 'alt' && key !== 'meta') parts.push(key === ' ' ? 'space' : key);
  return parts.join('+');
}

export function actionForCombo(map: Record<ShortcutAction, string>, combo: string): ShortcutAction | null {
  const entry = (Object.entries(map) as [ShortcutAction, string][]).find(([, v]) => v === combo);
  return entry ? entry[0] : null;
}

/** Human-readable label for a combo, e.g. "ctrl+shift+z" → "Ctrl + Shift + Z". */
export function formatCombo(combo: string): string {
  return combo
    .split('+')
    .map((k) =>
      k === 'ctrl'
        ? 'Ctrl'
        : k === 'shift'
          ? 'Shift'
          : k === 'alt'
            ? 'Alt'
            : k === 'space'
              ? 'Space'
              : k === 'backspace'
                ? 'Backspace'
                : k === 'delete'
                  ? 'Delete'
                  : k === 'escape'
                    ? 'Esc'
                    : k.startsWith('arrow')
                      ? k.replace('arrow', '')[0].toUpperCase() + k.replace('arrow', '').slice(1)
                      : k.toUpperCase(),
    )
    .join(' + ');
}
