/**
 * .3dl LUT parsing (v1.0.14, BUG-CF-123). CapCut's LUT import tile
 * accepts ".cube/.3dl", so Vidora accepts both: .cube stays in
 * src/lib/lut.ts (parseCube), .3dl lives here.
 *
 * The Autodesk/Discreet .3dl format has no size header — it is a flat
 * list of RGB triplets, one per line, in 10-bit (0–1023) or 12-bit
 * (0–4095) integers, with `#` comment lines. The grid size is inferred
 * from the entry count, which must be a perfect cube (17^3 = 4913 and
 * 32^3 = 32768 are the common meshes). The value scale is detected
 * from the largest value seen: anything above 1023 means 12-bit.
 * Pure functions — no DOM, no file access.
 */

export interface Parsed3dl {
  data: number[];
  size: number;
  title: string;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Cube root that must be an exact integer in range, else 0. */
function cubeSize(count: number): number {
  const size = Math.round(Math.cbrt(count));
  if (size < 2 || size > 64) return 0;
  return size * size * size === count ? size : 0;
}

/** Parse .3dl text. Throws with a readable message on bad input. */
export function parse3dl(text: string, title = 'Untitled LUT'): Parsed3dl {
  const values: number[] = [];
  let maxSeen = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/[\s,]+/).map(Number);
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n) && Number.isInteger(n) && n >= 0)) {
      for (const n of parts) {
        values.push(n);
        if (n > maxSeen) maxSeen = n;
      }
    }
    // Any other line (headers, keywords) is ignored — classic .3dl
    // files carry none, but a stray line must not kill the import.
  }
  const entries = values.length / 3;
  if (entries === 0) throw new Error('Invalid .3dl file: no RGB entries found.');
  const size = cubeSize(entries);
  if (!size) {
    throw new Error(`Invalid .3dl file: found ${entries} RGB entries, which is not a cube (expected 17³ = 4913 or 32³ = 32768).`);
  }
  if (maxSeen > 4095) throw new Error(`Invalid .3dl file: value ${maxSeen} is out of range (0–4095).`);
  const scale = maxSeen > 1023 ? 4095 : 1023;
  return { data: values.map((v) => clamp01(v / scale)), size, title };
}

/** File extension of a LUT file, lower-cased without the dot. */
export function lutExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot + 1).toLowerCase() : '';
}
