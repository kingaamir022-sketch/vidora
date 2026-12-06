// Prove the 7 failing GIFs have 1 s-period motion: frame(t) == frame(t+1s).
import fs from 'node:fs';
import { parseGIF, decompressFrames } from 'gifuct-js';
function frames(file) {
  const buf = fs.readFileSync(file).buffer.slice(0);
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
for (const id of ['gif-bouncing-ball', 'gif-beating-heart', 'gif-blinking-sale', 'gif-arrow-bounce', 'gif-star-twinkle', 'gif-jumping-dot', 'gif-sparkle-heart', 'gif-rolling-ball', 'gif-falling-snow']) {
  const fr = frames(`public/gifs/${id}.gif`);
  // 20 frames x 100 ms: frame 5 = 0.5 s, frame 10 = 1.0 s, frame 15 = 1.5 s
  console.log(id, `frames=${fr.length}`, `f5-vs-f15 (0.5 vs 1.5s): ${diff(fr[5], fr[15])?.toFixed(2)}`, `f5-vs-f10 (0.5 vs 1.0s): ${diff(fr[5], fr[10])?.toFixed(2)}`);
}
