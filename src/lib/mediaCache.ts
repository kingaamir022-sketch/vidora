/**
 * Vexora caches (Phase 9, Section M — M-PERF).
 * Media thumbnails + probe results are generated once and reused: an
 * LRU cache (default 200 entries). A failed generation is never
 * cached as failed — the next import retries.
 */

export interface LruCache<T> {
  clear: () => void;
  get: (key: string) => T | undefined;
  has: (key: string) => boolean;
  set: (key: string, value: T) => void;
  /** v1.0.33 (Settings → Cache): shrink the cap live, dropping the
   * oldest entries first; raising it never drops anything. */
  setLimit: (maxEntries: number) => void;
  size: () => number;
}

const MAX_ENTRIES = 200;

export function createLruCache<T>(maxEntries = MAX_ENTRIES): LruCache<T> {
  const map = new Map<string, T>();
  let limit = maxEntries;
  const trim = () => {
    while (map.size > limit) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
  };
  return {
    clear: () => map.clear(),
    get: (key) => {
      const value = map.get(key);
      if (value !== undefined) {
        // LRU touch: re-insert so it becomes most-recently-used.
        map.delete(key);
        map.set(key, value);
      }
      return value;
    },
    has: (key) => map.has(key),
    set: (key, value) => {
      if (map.has(key)) map.delete(key);
      map.set(key, value);
      trim();
    },
    setLimit: (next) => {
      limit = Math.max(0, Math.floor(next));
      trim();
    },
    size: () => map.size,
  };
}

/** Thumbnail data URLs, keyed by media id. */
export const thumbnailCache = createLruCache<string>();

/** Probe results (duration/dimensions/thumbnail), keyed by `name:size`. */
export interface ProbeResult {
  duration?: number;
  height?: number;
  thumbnail?: string;
  width?: number;
}
export const probeCache = createLruCache<ProbeResult>();

/**
 * v1.0.33 (Settings → Cache): the caches are in-memory only (this
 * session's thumbnails + probe results — nothing is written to disk),
 * so "Clear cache" drops both and reports how many entries went.
 * Returns the number of entries cleared.
 */
export function clearAllCaches(): number {
  const n = thumbnailCache.size() + probeCache.size();
  thumbnailCache.clear();
  probeCache.clear();
  return n;
}

/** Total cached entries across both caches (for the Settings readout). */
export function cacheEntryCount(): number {
  return thumbnailCache.size() + probeCache.size();
}

/** v1.0.33 (Settings → Cache): apply the stored cache-size limit live. */
export function setCacheLimit(limit: number): void {
  thumbnailCache.setLimit(limit);
  probeCache.setLimit(limit);
}

/** Backwards-compatible name for the thumbnail cache type. */
export type ThumbnailCache = LruCache<string>;
