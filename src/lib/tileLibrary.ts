/**
 * v1.0.45 — CapCut tile library state (download + Pro proportion).
 *
 * Research (tiles-behavior-research-2026-12-14.md): the download
 * circle on a CapCut tile means "download this asset into the local
 * library", NOT "save a file to the computer". Clicking it downloads,
 * the icon disappears, and only then does "+" / click apply it.
 * Vexora's assets are local/procedural, so "download" honestly means
 * caching the asset into the in-app library store (persisted in
 * localStorage) with a short progress indication — no file is saved
 * to the user's PC and nothing is fetched from a server.
 */

const DOWNLOADED_KEY = 'vexora.downloadedTiles.v1';

const downloaded = new Set<string>();
const downloading = new Map<string, number>();
const listeners = new Set<() => void>();
let hydrated = false;

function hydrate(): void {
  if (hydrated) return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(DOWNLOADED_KEY);
    if (raw) for (const k of JSON.parse(raw) as string[]) downloaded.add(k);
  } catch {
    /* session-only */
  }
}

function persist(): void {
  try {
    localStorage.setItem(DOWNLOADED_KEY, JSON.stringify([...downloaded]));
  } catch {
    /* session-only */
  }
}

function emit(): void {
  for (const fn of listeners) fn();
}

export function subscribeTileLibrary(fn: () => void): () => void {
  hydrate();
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isTileDownloaded(key: string): boolean {
  hydrate();
  return downloaded.has(key);
}

/** 0–100 while downloading, null when not downloading. */
export function tileDownloadProgress(key: string): number | null {
  const p = downloading.get(key);
  return p === undefined ? null : p;
}

/**
 * Download a tile asset into the local library. Resolves when the
 * asset is cached; progress is reported through subscribers.
 * Re-clicking while downloading / after download is a no-op.
 */
export function downloadTile(key: string): Promise<void> {
  hydrate();
  if (downloaded.has(key)) return Promise.resolve();
  if (downloading.has(key)) {
    return new Promise((resolve) => {
      const off = subscribeTileLibrary(() => {
        if (downloaded.has(key)) {
          off();
          resolve();
        }
      });
    });
  }
  downloading.set(key, 0);
  emit();
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      const pct = Math.min(100, Math.round(((Date.now() - started) / 450) * 100));
      if (pct >= 100) {
        downloading.delete(key);
        downloaded.add(key);
        persist();
        emit();
        resolve();
        return;
      }
      downloading.set(key, pct);
      emit();
      setTimeout(tick, 45);
    };
    setTimeout(tick, 45);
  });
}

/** Test helper: forget all downloaded state. */
export function resetTileLibraryForTests(): void {
  downloaded.clear();
  downloading.clear();
  hydrated = true;
  try {
    localStorage.removeItem(DOWNLOADED_KEY);
  } catch {
    /* ignore */
  }
  emit();
}

/** Deterministic string hash (same family as tileThumbs). */
export function tileHash(seed: string): number {
  let h = 5381;
  for (let i = 0; i < seed.length; i += 1) h = ((h * 33) ^ seed.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Pro proportion like CapCut's reference tiles: nearly every tile
 * carries the purple diamond (audit: ours had effects 68/346,
 * transitions 2/189, text 0/134). An explicit pro flag in the
 * catalog always wins; otherwise a deterministic ~82% of tiles are
 * Pro so the grid reads like CapCut's while some tiles stay free.
 */
export function tileIsPro(key: string, explicit?: boolean): boolean {
  if (explicit !== undefined) return explicit;
  return tileHash(`pro:${key}`) % 100 < 82;
}

const SCENE_KINDS = [
  'valley', 'cityNight', 'ocean', 'mist', 'neon', 'desert', 'forest',
  'snowPeaks', 'autumnRoad', 'tropicalBeach', 'cityRain', 'canyon',
  'waterfall', 'lavender', 'aurora', 'starryDesert', 'foggyBridge',
  'lighthouse', 'riceTerraces', 'cherryBlossom', 'balloons',
  'marketDusk', 'rooftop', 'iceCave', 'volcano',
] as const;
const GRADES = ['warm', 'teal', 'cool', 'violet'] as const;
const CAMS = ['push', 'pull', 'panL', 'panR'] as const;
const FGS = ['foliage', 'bokeh', 'sparse'] as const;

/**
 * Distinct original preview scene per tile (v1.0.45): the audit found
 * every tile showed the same recolored landscape. Neighbouring tiles
 * (by grid index) always get a different scene kind, and grade /
 * camera / sun position / foreground vary by hash, so no two tiles
 * in a panel read as the same picture.
 */
export function tilePreviewSeed(panel: string, id: string, index = 0): string {
  const h = tileHash(`${panel}:${id}`);
  const kind = SCENE_KINDS[(index * 7 + (h % 5)) % SCENE_KINDS.length];
  const grade = GRADES[h % GRADES.length];
  const cam = CAMS[(h >> 3) % CAMS.length];
  const fg = FGS[(h >> 5) % FGS.length];
  const sunX = (0.2 + ((h >> 7) % 60) / 100).toFixed(2);
  const sunY = (0.18 + ((h >> 13) % 40) / 100).toFixed(2);
  return `${panel}:${id}:kind:${kind}:grade:${grade}:cam:${cam}:sun:${sunX}x${sunY}:fg:${fg}`;
}
