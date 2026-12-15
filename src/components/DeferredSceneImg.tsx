import { useEffect, useState } from 'react';
import { tileSceneDataUrl } from '../lib/tileScene';

/**
 * v1.0.44: Home suite/project card scenes are procedural canvas art +
 * PNG encode. Doing all of them synchronously during first render was
 * part of the startup main-thread block behind the user's
 * "(Not Responding)" report. The card gradient (already behind the
 * img) paints first; the scene fills in on idle — same final visuals.
 */
export default function DeferredSceneImg({
  seed,
  width,
  height,
  className,
}: {
  seed: string;
  width: number;
  height: number;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const run = () => {
      if (alive) setSrc(tileSceneDataUrl(seed, width, height));
    };
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback;
    const id = ric ? ric(run, { timeout: 1200 }) : window.setTimeout(run, 30);
    return () => {
      alive = false;
      const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (ric && cic) cic(id);
      else window.clearTimeout(id);
    };
  }, [seed, width, height]);
  if (!src) return null;
  return <img src={src} alt="" aria-hidden className={className} />;
}
