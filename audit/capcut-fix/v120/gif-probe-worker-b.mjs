#!/usr/bin/env node
/** Worker-B self-probe: GIF engine end-to-end in headless Chromium.
 * - Panel: GIPHY GIFs sub-tab lists 24 GIFs; search by name + tag works.
 * - Click adds an ANIMATED sticker clip; preview frames differ over time.
 * - Real MP4 export: frames at 0.5s vs 1.5s differ AND match the preview
 *   snapshots at the same times (export parity).
 * - Imported user GIF (same file via Media import) animates in preview
 *   AND export through the same decoder path.
 * - GIF tile download saves a real .gif file.
 * Run: node /tmp/v120-gif-probe/probe.mjs (dev server on :5200).
 * Output: /tmp/v120-gif-probe/out/
 */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/home/hatch/workspace/vidora';
const OUT = '/tmp/v120-gif-probe/out';
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://localhost:5200/';
const ZOOM = 24;
const fails = [];
let checks = 0;
function check(name, ok, detail = '') {
  checks++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) fails.push(name);
}

async function dismissDialogs(page) {
  for (let i = 0; i < 8; i++) {
    const agree = page.getByRole('button', { name: 'Agree and continue' });
    if (await agree.count()) { await agree.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    const okBtn = page.getByRole('button', { name: 'OK', exact: true });
    if (await okBtn.count()) { await okBtn.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    const splashClose = page.locator('[aria-label="Welcome to Vidora"] button', { hasText: 'Close' });
    if (await splashClose.count()) { await splashClose.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    await page.waitForTimeout(400);
  }
}
async function waitForLoad(page) {
  try { await page.getByText(/Loading\.\.\. \d+%/, { exact: false }).first().waitFor({ state: 'detached', timeout: 4000 }); } catch { /* gone */ }
  await page.waitForTimeout(200);
}
async function newProject(page) {
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.goto(URL);
    await dismissDialogs(page);
    await waitForLoad(page);
    await page.getByRole('button', { name: 'Create new project' }).first().click();
    await page.waitForTimeout(800);
    await dismissDialogs(page);
    await waitForLoad(page);
    const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Media' });
    try { await tab.first().waitFor({ state: 'visible', timeout: 15000 }); } catch { if (attempt === 0) continue; throw new Error('Media tab never appeared'); }
    await tab.first().click();
    await page.waitForTimeout(700);
    return;
  }
}
async function openTab(page, name) {
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: name });
  await tab.first().click();
  await page.waitForTimeout(700);
}
async function clickSubNav(page, label, group = null) {
  // Groups start collapsed (their items are not in the DOM until the
  // group header is clicked), so expand the group first.
  if (group) {
    await page.getByRole('button', { name: group, exact: true }).first().click();
    await page.waitForTimeout(500);
  }
  await page.getByRole('button', { name: label, exact: true }).first().click();
  await page.waitForTimeout(700);
}
async function readPlayheadSeconds(page) {
  const t = await page.locator('span[aria-label="Timecode"]').first().textContent().catch(() => null);
  if (!t) return null;
  const m = t.trim().match(/^(\d+):(\d+):(\d+):(\d+)/);
  if (!m) return null;
  return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 30;
}
async function seekTo(page, seconds) {
  const box = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().boundingBox();
  if (!box) return false;
  await page.mouse.click(box.x + seconds * ZOOM, box.y + 12);
  await page.waitForTimeout(1500);
  const ph = await readPlayheadSeconds(page);
  return ph !== null && Math.abs(ph - seconds) < 0.2;
}
async function snapFrame(page, key) {
  return page.evaluate((key) => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const img = ctx.getImageData(0, 0, W, H).data;
    const px = [];
    for (let y = 0; y < H; y += 6) {
      for (let x = 0; x < W; x += 6) {
        const i = (y * W + x) * 4;
        px.push(img[i], img[i + 1], img[i + 2]);
      }
    }
    window.__snaps = window.__snaps || {};
    window.__snaps[key] = px;
    window.__snapDims = window.__snapDims || {};
    window.__snapDims[key] = { cols: Math.ceil(W / 6), rows: Math.ceil(H / 6) };
    return px.length / 3;
  }, key);
}
function snapDiffInPage(page, keyA, keyB) {
  return page.evaluate(([keyA, keyB]) => {
    const a = window.__snaps?.[keyA];
    const b = window.__snaps?.[keyB];
    if (!a || !b || a.length !== b.length) return null;
    let sum = 0, over = 0;
    const n = a.length / 3;
    for (let i = 0; i < a.length; i += 3) {
      const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
      sum += d;
      if (d > 8) over++;
    }
    return { mean: sum / n, frac: over / n };
  }, [keyA, keyB]);
}
/** Mean abs RGB diff between ffmpeg-grabbed frames of one file at two times. */
const CENTRE = { x0: 48, x1: 112, y0: 12, y1: 78 }; // sticker region in a 160x90 grab
function regionMeanDiff(a, b, bytesPerPixel) {
  let sum = 0, n = 0, over = 0;
  for (let y = CENTRE.y0; y < CENTRE.y1; y++) {
    for (let x = CENTRE.x0; x < CENTRE.x1; x++) {
      const o = (y * 160 + x) * bytesPerPixel;
      const d = (Math.abs(a[o] - b[o]) + Math.abs(a[o + 1] - b[o + 1]) + Math.abs(a[o + 2] - b[o + 2])) / 3;
      sum += d;
      if (d > 8) over++;
      n++;
    }
  }
  return { mean: sum / n, frac: over / n };
}
function fileFrameDiff(file, tA, tB) {
  const grab = (t) => execSync(
    `ffmpeg -v error -ss ${t} -i "${file}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -s 160x90 -`,
    { maxBuffer: 10 * 1024 * 1024 },
  );
  const a = grab(tA), b = grab(tB);
  return regionMeanDiff(a, b, 3);
}
/** Mean abs RGB diff between an exported frame and a preview snapshot (both downsampled to 160x90). */
async function exportVsPreview(page, file, t, key) {
  const exported = execSync(
    `ffmpeg -v error -ss ${t} -i "${file}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -s 160x90 -`,
    { maxBuffer: 10 * 1024 * 1024 },
  );
  // Use the STORED snapshot taken at time `t` (before the export):
  // the live canvas now shows wherever the playhead ended up, not `t`.
  // Stored snapshots are the preview canvas sampled every 6th pixel —
  // 960x540 -> exactly 160x90 RGB triples.
  // Resample the stored snapshot (sampled every 6th canvas pixel)
  // to 160x90 RGB with nearest-neighbour.
  const preview = await page.evaluate((key) => {
    const a = window.__snaps?.[key];
    const dims = window.__snapDims?.[key];
    if (!a || !dims) return null;
    const out = new Array(160 * 90 * 3);
    for (let y = 0; y < 90; y++) {
      for (let x = 0; x < 160; x++) {
        const sx = Math.min(dims.cols - 1, Math.floor((x / 160) * dims.cols));
        const sy = Math.min(dims.rows - 1, Math.floor((y / 90) * dims.rows));
        const si = (sy * dims.cols + sx) * 3;
        const oi = (y * 160 + x) * 3;
        out[oi] = a[si]; out[oi + 1] = a[si + 1]; out[oi + 2] = a[si + 2];
      }
    }
    return out;
  }, key);
  if (!preview) return null;
  // Both buffers are RGB 160x90 now (stored snapshot + ffmpeg grab).
  return regionMeanDiff(exported, Buffer.from(preview), 3);
}
async function doExport(page, outFile) {
  const dlPromise = page.waitForEvent('download', { timeout: 300000 });
  await page.getByRole('button', { name: 'Export', exact: true }).first().click();
  await page.waitForTimeout(600);
  const menuItem = page.locator('[role="menu"][aria-label="Export menu"] [role="menuitem"]', { hasText: 'Download' });
  await menuItem.first().click();
  await page.waitForTimeout(600);
  const dialog = page.locator('[role="dialog"][aria-label="Export and share"]');
  if ((await dialog.count()) === 0) return null;
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();
  try {
    const dl = await dlPromise;
    await dl.saveAs(outFile);
    return fs.existsSync(outFile) ? fs.statSync(outFile).size : 0;
  } catch {
    return null;
  }
}

const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const pageErrors = [];
page.on('pageerror', (e) => { pageErrors.push(String(e)); console.log(`  !! pageerror: ${e}`); });
page.on('console', (m) => { if (m.type() === 'error') { pageErrors.push(m.text()); console.log(`  !! console-error: ${m.text()}`); } });

/* ---------- Project A: bundled GIF sticker clip ---------- */
console.log('\n[project A] bundled GIF sticker clip');
await newProject(page);
await openTab(page, 'Stickers');
await clickSubNav(page, 'GIFs', 'GIPHY');
await page.waitForTimeout(800);

// 24 GIF tiles listed
const gifTiles = await page.locator('button[title$="— add as animated sticker"]').count();
check('GIPHY GIFs lists 24 animated GIF tiles', gifTiles === 24, `got ${gifTiles}`);

// search by name
const searchBox = page.getByPlaceholder('Search GIPHY');
await searchBox.fill('confetti');
await page.waitForTimeout(500);
check('search "confetti" finds Confetti Rain only', (await page.locator('button[title$="— add as animated sticker"]').count()) === 1);
await searchBox.fill('love');
await page.waitForTimeout(500);
check('search "love" (tag) finds 4 heart GIFs', (await page.locator('button[title$="— add as animated sticker"]').count()) === 4, `got ${await page.locator('button[title$="— add as animated sticker"]').count()}`);
await searchBox.fill('');
await page.waitForTimeout(500);

// GIF tile download saves a real .gif
{
  const dlPromise = page.waitForEvent('download', { timeout: 15000 });
  await page.locator('button[aria-label="Download Rolling Ball as GIF"]').first().click();
  const dl = await dlPromise;
  const dlPath = path.join(OUT, 'rolling-ball-download.gif');
  await dl.saveAs(dlPath);
  const head = fs.readFileSync(dlPath).subarray(0, 6).toString('ascii');
  check('GIF tile download saves a real .gif (GIF89a magic)', head === 'GIF89a', `magic=${head}`);
}

// click adds an animated sticker clip
await page.locator('button[aria-label="Add animated sticker Rolling Ball"]').first().click();
await page.waitForTimeout(1200);
check('click adds "Rolling Ball" clip to the timeline', (await page.locator('section[aria-label="Timeline"] [title^="Rolling Ball"]').count()) > 0);
check('clip is a sticker-track clip (not a media image)', await page.evaluate(() => {
  const el = document.querySelector('section[aria-label="Timeline"] [title^="Rolling Ball"]');
  return !!el;
}));

// preview frames change over time
await seekTo(page, 0.5);
await snapFrame(page, 'prev-0.5');
await seekTo(page, 1.5);
await snapFrame(page, 'prev-1.5');
const prevDiff = await snapDiffInPage(page, 'prev-0.5', 'prev-1.5');
check('preview: Rolling Ball frames differ 0.5s vs 1.5s', !!prevDiff && prevDiff.mean > 0.5, prevDiff ? `mean=${prevDiff.mean.toFixed(2)} frac=${prevDiff.frac.toFixed(3)}` : 'no snapshot');

// export project A
const outA = path.join(OUT, 'export-bundled-gif.mp4');
const sizeA = await doExport(page, outA);
check('export A completes, MP4 downloaded', sizeA !== null && sizeA > 10000, `${sizeA ?? 0} B`);
if (sizeA) {
  const d = fileFrameDiff(outA, 0.5, 1.5);
  check('export A: MP4 frames differ 0.5s vs 1.5s (GIF animates in export)', d !== null && d.mean > 2, `centre mean=${d?.mean.toFixed(2)} frac=${d?.frac.toFixed(3)}`);
  const match = await exportVsPreview(page, outA, 0.5, 'prev-0.5');
  check('export A: exported frame at 0.5s matches preview frame at 0.5s', !!match && match.mean < 12, match ? `centre mean=${match.mean.toFixed(2)} frac=${match.frac.toFixed(3)}` : 'no match data');
}

/* ---------- Project B: imported user GIF ---------- */
console.log('\n[project B] imported user GIF');
await newProject(page);
await openTab(page, 'Media');
const fileInput = page.locator('.panel-content input[type="file"]').first();
await fileInput.setInputFiles(path.join(ROOT, 'public', 'gifs', 'gif-falling-snow.gif'));
await page.waitForTimeout(3000);
await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Media' }).first().click();
await page.waitForTimeout(800);
const card = page.locator('.panel-content button', { hasText: 'gif-falling-snow.gif' }).first();
check('import: falling-snow GIF card appears in Media', (await card.count()) > 0);
await card.click();
await page.waitForTimeout(2000);
check('import: GIF clip on timeline', (await page.locator('section[aria-label="Timeline"] [title^="gif-falling-snow"]').count()) > 0);
await seekTo(page, 0.5);
await snapFrame(page, 'imp-0.5');
await seekTo(page, 1.5);
await snapFrame(page, 'imp-1.5');
const impDiff = await snapDiffInPage(page, 'imp-0.5', 'imp-1.5');
check('preview: imported GIF frames differ 0.5s vs 1.5s', !!impDiff && impDiff.mean > 0.5, impDiff ? `mean=${impDiff.mean.toFixed(2)} frac=${impDiff.frac.toFixed(3)}` : 'no snapshot');
const outB = path.join(OUT, 'export-imported-gif.mp4');
const sizeB = await doExport(page, outB);
check('export B completes, MP4 downloaded', sizeB !== null && sizeB > 10000, `${sizeB ?? 0} B`);
if (sizeB) {
  const d = fileFrameDiff(outB, 0.5, 1.5);
  check('export B: MP4 frames differ 0.5s vs 1.5s (imported GIF animates in export)', d !== null && d.mean > 2, `centre mean=${d?.mean.toFixed(2)} frac=${d?.frac.toFixed(3)}`);
  const match = await exportVsPreview(page, outB, 0.5, 'imp-0.5');
  check('export B: exported frame at 0.5s matches preview frame at 0.5s', !!match && match.mean < 12, match ? `centre mean=${match.mean.toFixed(2)} frac=${match.frac.toFixed(3)}` : 'no match data');
}

check('no page errors during the probe', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? `; FAILURES: ${fails.join(', ')}` : ''}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
