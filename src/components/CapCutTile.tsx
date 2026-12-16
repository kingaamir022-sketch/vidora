import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import {
  downloadTile,
  isTileDownloaded,
  subscribeTileLibrary,
  tileDownloadProgress,
} from '../lib/tileLibrary';
import { encodePanelDrag, PANEL_DRAG_MIME, type PanelDragPayload } from '../lib/panelDrag';
import { tilePhotosReady } from '../lib/tilePhotos';

/**
 * v1.0.45 — ONE shared CapCut tile for every panel (user: "sab panels
 * ki tiles"). Anatomy from the audit vs desktop CapCut reference:
 * square 128×128 preview, name BELOW the tile outside (truncated),
 * purple Pro diamond top-left, download circle bottom-right, "+"
 * only on hover (never at rest), heart favourite top-right.
 *
 * Behavior (tiles-behavior-research-2026-12-14.md):
 * - hover: preview animates (slow zoom + sheen), "+" appears.
 * - download circle = download asset into the local library; while
 *   downloading it shows progress; once downloaded the icon is gone
 *   and "+" / drag apply the tile. Download never auto-applies and
 *   never saves a file to the PC.
 * - click / "+" / drag semantics stay with the panel (library panels
 *   click=preview, inspector panels click=apply).
 */

export function useTileDownloaded(key: string | undefined): { downloaded: boolean; progress: number | null } {
  const [, force] = useState(0);
  useEffect(() => {
    if (!key) return undefined;
    return subscribeTileLibrary(() => force((n) => n + 1));
  }, [key]);
  if (!key) return { downloaded: true, progress: null };
  return { downloaded: isTileDownloaded(key), progress: tileDownloadProgress(key) };
}

export interface CapCutTileProps {
  /** Preview artwork (img / canvas / styled text). Fills the square. */
  children: ReactNode;
  /** Name shown BELOW the tile; omit for stickers/captions. */
  name?: string;
  pro?: boolean;
  selected?: boolean;
  favorite?: boolean;
  onFavorite?: () => void;
  /** 'heart' top-right hover-only (most panels); 'star' bottom-right
   *  pair with download, visible at rest (Captions reference). */
  favoriteStyle?: 'heart' | 'star';
  /** 'filled' = #2B2B2B grey tile, no border (Stickers/Captions ref). */
  surface?: 'photo' | 'filled';
  /** Library download key, e.g. "effect:glitch-1". Omit = always available. */
  downloadKey?: string;
  /** "+" apply handler. Shown on hover only, after download. */
  onApply?: () => void;
  applyLabel?: string;
  applyDisabled?: boolean;
  onClick?: () => void;
  dragPayload?: PanelDragPayload;
  testId?: string;
  title?: string;
}

export default function CapCutTile({
  applyDisabled,
  applyLabel,
  children,
  downloadKey,
  dragPayload,
  favorite,
  favoriteStyle = 'heart',
  name,
  onApply,
  onClick,
  onFavorite,
  pro,
  selected,
  surface = 'photo',
  testId,
  title,
}: CapCutTileProps) {
  const { downloaded, progress } = useTileDownloaded(downloadKey);
  const [hover, setHover] = useState(false);

  const onDragStart = (e: DragEvent) => {
    if (!dragPayload || !downloaded) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(PANEL_DRAG_MIME, encodePanelDrag(dragPayload));
    e.dataTransfer.setData('text/plain', encodePanelDrag(dragPayload));
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div
      data-testid={testId}
      data-tile-downloaded={downloaded ? '1' : '0'}
      className="group min-w-0"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        aria-label={title ?? name}
        title={title ?? name}
        draggable={Boolean(dragPayload && downloaded)}
        onDragStart={onDragStart}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick?.();
          }
        }}
        style={{ containerType: 'inline-size' }}
        className={`relative aspect-square w-full cursor-pointer overflow-hidden rounded-lg transition ${
          surface === 'filled' ? 'bg-[#2B2B2B]' : 'bg-[#242424]'
        } ${selected ? 'ring-2 ring-inset ring-[#00D9D9]' : ''}`}
      >
        {/* Preview — animates on hover like CapCut (slow zoom). */}
        <div
          data-tile-preview
          className="absolute inset-0 transition-transform duration-700 ease-out"
          style={{ transform: hover ? 'scale(1.12)' : 'scale(1)', containerType: 'inline-size' }}
        >
          {children}
        </div>
        {hover && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent"
          />
        )}

        {pro && (
          <span
            data-tile-pro
            aria-label="Pro"
            title="Pro — preview and apply freely; export needs a Pro or Ultra plan."
            className="absolute left-1 top-1 z-10 text-[13px] leading-none text-[#A78BFA] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
          >
            ◆
          </span>
        )}

        {onFavorite && (
          <button
            type="button"
            data-tile-favorite
            aria-label={favorite ? `Remove ${name ?? 'tile'} from favorites` : `Add ${name ?? 'tile'} to favorites`}
            aria-pressed={Boolean(favorite)}
            title={favorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={(e) => {
              e.stopPropagation();
              onFavorite();
            }}
            style={
              favoriteStyle === 'star'
                ? { width: '20cqw', height: '20cqw', fontSize: '11cqw', right: downloadKey && !downloaded ? 'calc(20cqw + 8px)' : '4px' }
                : { width: '20cqw', height: '20cqw', fontSize: '11cqw' }
            }
            className={`absolute z-10 flex items-center justify-center rounded-full bg-black/55 leading-none transition ${
              favoriteStyle === 'star'
                ? `bottom-1 ${favorite ? 'text-[#FFD34D]' : 'text-white'}`
                : `right-1 top-1 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 ${favorite ? '!text-[#FF4D6D]' : ''}`
            }`}
          >
            {favoriteStyle === 'star' ? (favorite ? '★' : '☆') : favorite ? '♥' : '♡'}
          </button>
        )}

        {/* Download circle bottom-right until the asset is in the library. */}
        {downloadKey && !downloaded && (
          <button
            type="button"
            data-tile-download
            aria-label={`Download ${name ?? 'tile'} to library`}
            title="Download to library"
            onClick={(e) => {
              e.stopPropagation();
              void downloadTile(downloadKey);
            }}
            style={{ width: '20cqw', height: '20cqw', fontSize: progress !== null ? '7.5cqw' : '11cqw' }}
            className="absolute bottom-1 right-1 z-10 flex items-center justify-center rounded-full bg-black/60 font-semibold text-white ring-1 ring-white/40 transition hover:bg-black/80"
          >
            {progress !== null ? `${progress}%` : '↓'}
          </button>
        )}

        {/* "+" — hover only, after download, bottom-right. */}
        {onApply && downloaded && (
          <button
            type="button"
            data-tile-apply
            aria-label={applyLabel ?? `Apply ${name ?? 'tile'}`}
            title={applyLabel ?? `Apply ${name ?? 'tile'}`}
            disabled={applyDisabled}
            onClick={(e) => {
              e.stopPropagation();
              onApply();
            }}
            style={{ width: '20cqw', height: '20cqw', fontSize: '13cqw' }}
            className="absolute bottom-1 right-1 z-10 flex items-center justify-center rounded-full bg-[#00D9D9] font-bold leading-none text-[#062A2A] opacity-0 transition hover:bg-[#00E5E5] focus:opacity-100 group-hover:opacity-100 disabled:opacity-0"
          >
            +
          </button>
        )}
      </div>
      {name && (
        <p className="mt-1 truncate text-[11px] leading-tight text-[#8F8F8F]" title={name}>
          {name}
        </p>
      )}
    </div>
  );
}

/**
 * Deferred tile preview image: the (procedural canvas) artwork is
 * generated on idle / when near the viewport and cached, so a grid
 * of distinct previews never blocks the main thread (v1.0.44
 * DeferredSceneImg pattern). Placeholder is a seeded gradient.
 */
const previewCache = new Map<string, string>();

export function DeferredTileImg({
  cacheKey,
  className,
  make,
}: {
  cacheKey: string;
  className?: string;
  make: () => string;
}) {
  const [src, setSrc] = useState<string | null>(() => previewCache.get(cacheKey) ?? null);
  const ref = useRef<HTMLSpanElement>(null);
  const makeRef = useRef(make);
  makeRef.current = make;

  useEffect(() => {
    if (src) return undefined;
    let alive = true;
    let idleId: number | undefined;
    const generate = () => {
      if (!alive) return;
      const url = makeRef.current();
      if (url) {
        previewCache.set(cacheKey, url);
        setSrc(url);
      }
    };
    const schedule = () => {
      // Wait for tile photos to decode so a procedural fallback is
      // never cached as the tile preview (v1.0.47 photo tiles).
      void Promise.race([
        tilePhotosReady,
        new Promise((r) => window.setTimeout(r, 900)),
      ]).then(() => { if (alive) scheduleNow(); });
    };
    const scheduleNow = () => {
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
        .requestIdleCallback;
      idleId = ric ? ric(generate, { timeout: 250 }) : window.setTimeout(generate, 16);
    };
    const el = ref.current;
    if (el && typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((en) => en.isIntersecting)) {
            io.disconnect();
            schedule();
          }
        },
        { rootMargin: '240px' },
      );
      io.observe(el);
      return () => {
        alive = false;
        io.disconnect();
        if (idleId !== undefined) window.clearTimeout(idleId);
      };
    }
    schedule();
    return () => {
      alive = false;
      if (idleId !== undefined) window.clearTimeout(idleId);
    };
  }, [cacheKey, src]);

  if (!src) {
    // Seeded colourful placeholder (never a blank dark tile while the
    // artwork generates): hue derives from the cache key so every
    // tile already looks distinct before its preview lands.
    let hash = 0;
    for (let i = 0; i < cacheKey.length; i += 1) hash = (hash * 31 + cacheKey.charCodeAt(i)) >>> 0;
    const hue = hash % 360;
    return (
      <span
        ref={ref}
        aria-hidden="true"
        className={`block h-full w-full ${className ?? ''}`}
        style={{
          background: `linear-gradient(150deg, hsl(${hue} 80% 76%) 0%, hsl(${(hue + 50) % 360} 75% 64%) 55%, hsl(${(hue + 110) % 360} 70% 54%) 100%)`,
        }}
      />
    );
  }
  return <img src={src} alt="" aria-hidden draggable={false} className={`h-full w-full object-cover ${className ?? ''}`} />;
}
