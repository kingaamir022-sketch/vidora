// Which two clip-local times prove animation for EVERY GIF, including the
// 0.5 s-period ones (beating heart, blinking SALE)?
import fs from 'node:fs';
import { parseGIF, decompressFrames } from 'gifuct-js';
function frames(file) {
  const gif = parseGIF(new Uint8Array(fs.readFileSync(file)));
  return decompressFrames(gif, true);
}
function diff(a, b) {
  let sum = 0, n = 0;
  for (let i = 0; i < a.patch.length; i += 12) {
    sum += Math.abs(a.patch[i] - b.patch[i]) + Math.abs(a.patch[i+1] - b.patch[i+1]) + Math.abs(a.patch[i+2] - b.patch[i+2]);
    n++;
  }
  return n ? sum / n / 3 : null;
}
const ids = ['gif-bouncing-ball','gif-beating-heart','gif-blinking-sale','gif-arrow-bounce','gif-star-twinkle','gif-jumping-dot','gif-sparkle-heart','gif-rolling-ball','gif-falling-snow','gif-confetti-rain','gif-spinning-star','gif-orbiting-dots','gif-pulsing-rings','gif-party-popper','gif-balloon-float','gif-firework-pop','gif-floating-hearts','gif-heart-burst','gif-new-badge','gif-ocean-wave','gif-rain-drops','gif-falling-leaves','gif-wobble-blob','gif-swinging-pendulum'];
for (const id of ids) {
  const fr = frames(`public/gifs/${id}.gif`);
  console.log(id, `f2-f5 (0.25v0.5s): ${diff(fr[2], fr[5])?.toFixed(2)}`, `f5-f7 (0.5v0.75s): ${diff(fr[5], fr[7])?.toFixed(2)}`, `f2-f7 (0.25v0.75s): ${diff(fr[2], fr[7])?.toFixed(2)}`);
}
