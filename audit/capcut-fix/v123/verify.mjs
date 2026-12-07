#!/usr/bin/env node
/** Vidora v1.0.23 — verify: Phase 8 non-uniform scale (GAP-08).
 * Covers the Phase 8 spec (docs/behavior/P8-SCALE.md):
 *  P8-SCALE  Scale X / Scale Y sliders stretch the clip per axis in
 *           the preview AND in a real exported MP4. Uniform mode is
 *           byte-identical to v1.0.22. Preview hit-testing and the
 *           selection box follow the stretch.
 * Fixture: /tmp/v123-square.png — 400x400 black with a sharp white
 *  200x200 square centred (100,100). Generated here if missing. The
 *  source is SQUARE so the fitted clip rect (min(W,H) on a side) is
 *  smaller than the frame — that leaves clickable points which are
 *  inside the stretched rect but outside the uniform rect and vice
 *  versa (a full-frame clip's stretched rect covers the whole frame,
 *  so no such points exist). The square's bright-pixel bounding box
 *  is the ruler: uniform 1.0 → ratio w/h ≈ 1.0; Scale X 200% /
 *  Scale Y 50% → w ≈ 2x, h ≈ 0.5x, ratio ≈ 4.0. Threshold 200 keeps
 *  the blurred-cover background (dim glow) out of the measurement —
 *  only the sharp square counts.
 * Run: node audit/capcut-fix/v123/verify.mjs (dev server :5200).
 * Sizes: 1920, 150pct, 1366, 1280, 1024. Export parity: 1920 only. */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v123', 'verify');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const FIXTURE = '/tmp/v123-square.png';
const fails = [];
let checks = 0;
function check(name, ok, detail = '') {
  checks++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) fails.push(name);
}

// Fixture: black 400x400, white 200x200 square at (100,100).
if (!fs.existsSync(FIXTURE)) {
  execSync(`ffmpeg -v error -y -f lavfi -i color=c=black:s=400x400:d=1 -frames:v 1 -vf "drawbox=x=100:y=100:w=200:h=200:color=white:t=fill" ${FIXTURE}`);
}
check('fixture v123-square.png exists', fs.existsSync(FIXTURE));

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
    try { await tab.first().waitFor({ state: 'visible', timeout: 15000 }); } catch { if (attempt === 0) continue; throw new Error('Media tab never appeared after Create new project'); }
    await tab.first().scrollIntoViewIfNeeded().catch(() => {});
    await tab.first().click();
    await page.waitForTimeout(700);
    return;
  }
}
async function importAndAdd(page, file, name) {
  const fileInput = page.locator('.panel-content input[type="file"]').first();
  await fileInput.setInputFiles(file);
  await page.waitForTimeout(1500);
  const mediaNav = page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Media' }).first();
  await mediaNav.click().catch(() => {});
  await page.waitForTimeout(1500);
  const card = page.locator('.panel-content button', { hasText: name }).first();
  try { await card.waitFor({ timeout: 15000 }); } catch { /* fall through */ }
  check(`import: ${name} card appears`, (await card.count()) > 0);
  if ((await card.count()) === 0) return false;
  await card.click();
  await page.waitForTimeout(2500);
  const clip = page.locator(`section[aria-label="Timeline"] [title^="${name}"]`);
  check(`import: ${name} clip on timeline`, (await clip.count()) > 0);
  return (await clip.count()) > 0;
}
/** Bright-pixel bounding box of the preview canvas (threshold 200). */
async function brightBox(page) {
  return page.evaluate(() => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const W = cv.width;
    const H = cv.height;
    const img = ctx.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y += 2) {
      for (let x = 0; x < W; x += 2) {
        const i = (y * W + x) * 4;
        if (img[i] > 200 || img[i + 1] > 200 || img[i + 2] > 200) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return { W, H, empty: true };
    return { W, H, x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  });
}
async function canvasCssBox(page) {
  return page.locator('#vidora-export-canvas').first().boundingBox();
}
function frameToPage(cssBox, canvasW, canvasH, fx, fy) {
  return { x: cssBox.x + (fx / canvasW) * cssBox.width, y: cssBox.y + (fy / canvasH) * cssBox.height };
}
async function isClipSelected(page) {
  const clip = page.locator('section[aria-label="Timeline"] [title^="v123-square"]').first();
  if ((await clip.count()) === 0) return false;
  const cls = (await clip.getAttribute('class')) ?? '';
  return cls.includes('ring-white');
}
async function setScalePercent(page, axis, pct) {
  const input = page.locator(`[aria-label="Scale ${axis} percent"]`).first();
  await input.fill(String(pct));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
}
async function readScalePercent(page, axis) {
  const input = page.locator(`[aria-label="Scale ${axis} percent"]`).first();
  if ((await input.count()) === 0) return null;
  return Number(await input.inputValue());
}
/** Sample the preview canvas into window.__v123snaps[key] (every 6th px). */
async function snapFrame(page, key) {
  return page.evaluate((key) => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const img = ctx.getImageData(0, 0, cv.width, cv.height).data;
    const px = [];
    for (let y = 0; y < cv.height; y += 6) {
      for (let x = 0; x < cv.width; x += 6) {
        const i = (y * cv.width + x) * 4;
        px.push(img[i], img[i + 1], img[i + 2]);
      }
    }
    window.__v123snaps = window.__v123snaps || {};
    window.__v123snaps[key] = px;
    window.__v123dims = window.__v123dims || {};
    window.__v123dims[key] = { cols: Math.ceil(cv.width / 6), rows: Math.ceil(cv.height / 6) };
    return px.length / 3;
  }, key);
}
function grabFrame(file, t, size = '160x90') {
  return execSync(
    `ffmpeg -v error -ss ${t} -i "${file}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -s ${size} -`,
    { maxBuffer: 10 * 1024 * 1024 },
  );
}
async function exportVsPreview(page, file, t, key) {
  const exported = grabFrame(file, t);
  const preview = await page.evaluate((key) => {
    const a = window.__v123snaps?.[key];
    const dims = window.__v123dims?.[key];
    if (!a || !dims) return null;
    const out = new Array(160 * 90 * 3);
    for (let y = 0; y < 90; y++) for (let x = 0; x < 160; x++) {
      const sx = Math.min(dims.cols - 1, Math.floor((x / 160) * dims.cols));
      const sy = Math.min(dims.rows - 1, Math.floor((y / 90) * dims.rows));
      const si = (sy * dims.cols + sx) * 3;
      const oi = (y * 160 + x) * 3;
      out[oi] = a[si]; out[oi + 1] = a[si + 1]; out[oi + 2] = a[si + 2];
    }
    return out;
  }, key);
  if (!preview) return null;
  let sum = 0, n = 0;
  for (let i = 0; i < exported.length; i += 3) {
    sum += Math.abs(exported[i] - preview[i]) + Math.abs(exported[i + 1] - preview[i + 1]) + Math.abs(exported[i + 2] - preview[i + 2]);
    n++;
  }
  return n ? sum / n / 3 : null;
}
/** Bright-box ratio of an exported file's frame at t (480x270 probe). */
function exportBrightRatio(file, t) {
  const g = grabFrame(file, t, '480x270');
  const W = 480, H = 270;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      if (g[i] > 200 || g[i + 1] > 200 || g[i + 2] > 200) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  return { w: x1 - x0 + 1, h: y1 - y0 + 1, ratio: (x1 - x0 + 1) / (y1 - y0 + 1) };
}
async function doExport(page, outFile) {
  const dlPromise = page.waitForEvent('download', { timeout: 300000 });
  await page.getByRole('button', { name: 'Export', exact: true }).first().click();
  await page.waitForTimeout(600);
  await page.locator('[role="menu"][aria-label="Export menu"] [role="menuitem"]', { hasText: 'Download' }).first().click();
  await page.waitForTimeout(600);
  const dialog = page.locator('[role="dialog"][aria-label="Export and share"]');
  if ((await dialog.count()) === 0) return null;
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();
  try {
    const dl = await dlPromise;
    await dl.saveAs(outFile);
    return fs.existsSync(outFile) ? fs.statSync(outFile).size : 0;
  } catch { return null; }
}

const SIZES_ALL = [
  { name: '1920', w: 1920, h: 1080, dsf: 1 },
  { name: '150pct', w: 1280, h: 720, dsf: 1.5 },
  { name: '1366', w: 1366, h: 768, dsf: 1 },
  { name: '1280', w: 1280, h: 800, dsf: 1 },
  { name: '1024', w: 1024, h: 768, dsf: 1 },
];
const SIZES = process.env.V123_SIZES
  ? SIZES_ALL.filter((s) => process.env.V123_SIZES.split(',').includes(s.name))
  : SIZES_ALL;

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
const pageErrors = [];
const results = {};
for (const s of SIZES) {
  console.log(`\n== ${s.name} ==`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { pageErrors.push(`scale/${s.name}: ${e}`); console.log(`  !! pageerror ${s.name}: ${e}`); });
  try {
    await newProject(page);
    if (!(await importAndAdd(page, FIXTURE, 'v123-square'))) { results[s.name] = { done: false }; await ctx.close(); continue; }

    // Select the clip on the timeline.
    await page.locator('section[aria-label="Timeline"] [title^="v123-square"]').first().click();
    await page.waitForTimeout(900);
    check(`select/${s.name}: timeline clip selects on click`, await isClipSelected(page));
    const uniformToggle = page.locator('[aria-label="Uniform scale"]').first();
    check(`panel/${s.name}: Uniform scale toggle visible`, (await uniformToggle.count()) > 0);

    // Baseline: uniform scale 1 → square box, ratio ~1. The fitted
    // image is min(W,H) on a side and the white square is half the
    // image, so the bright box is ~0.5 * min(W,H) wide.
    const base = await brightBox(page);
    const expW = 0.5 * Math.min(base?.W ?? 1920, base?.H ?? 1080);
    check(`base/${s.name}: bright box found`, !!base && !base.empty, base ? `w=${base.w} h=${base.h}` : 'empty');
    const baseRatio = base && !base.empty ? base.w / base.h : null;
    check(`base/${s.name}: uniform box is square (ratio ~1)`, baseRatio !== null && baseRatio > 0.85 && baseRatio < 1.18, `ratio=${baseRatio?.toFixed(2)}`);
    check(`base/${s.name}: uniform box width matches 200px square`, base !== null && !base.empty && Math.abs(base.w - expW) / expW < 0.25, `w=${base?.w} expected~${expW.toFixed(0)}`);

    // Turn Uniform scale OFF and set X 200% / Y 50%.
    await uniformToggle.click();
    await page.waitForTimeout(800);
    check(`panel/${s.name}: Scale X/Y rows appear when uniform is OFF`, (await page.locator('[aria-label="Scale X"]').count()) > 0 && (await page.locator('[aria-label="Scale Y"]').count()) > 0);
    await setScalePercent(page, 'X', 200);
    await setScalePercent(page, 'Y', 50);
    check(`panel/${s.name}: Scale X reads 200%`, (await readScalePercent(page, 'X')) === 200, `got ${await readScalePercent(page, 'X')}`);
    check(`panel/${s.name}: Scale Y reads 50%`, (await readScalePercent(page, 'Y')) === 50, `got ${await readScalePercent(page, 'Y')}`);

    // Stretched: w ~2x baseline, h ~0.5x baseline, ratio ~4.
    const stretched = await brightBox(page);
    const sRatio = stretched && !stretched.empty ? stretched.w / stretched.h : null;
    check(`stretch/${s.name}: stretched box found`, !!stretched && !stretched.empty, stretched ? `w=${stretched.w} h=${stretched.h}` : 'empty');
    check(`stretch/${s.name}: width ~2x baseline`, !!stretched && !stretched.empty && Math.abs(stretched.w / base.w - 2) < 0.4, `w=${stretched?.w} base=${base?.w}`);
    check(`stretch/${s.name}: height ~0.5x baseline`, !!stretched && !stretched.empty && Math.abs(stretched.h / base.h - 0.5) < 0.25, `h=${stretched?.h} base=${base?.h}`);
    check(`stretch/${s.name}: ratio ~4.0`, sRatio !== null && sRatio > 3.0 && sRatio < 5.0, `ratio=${sRatio?.toFixed(2)}`);

    // Hit-test: points are computed from the CLIP rect (fitted image
    // min(W,H) on a side), not the bright box — the clip rect is what
    // clipFrameRect tests. Uniform rect: half-side 0.5*w0. Stretched
    // rect: half-width w0, half-height 0.25*h0.
    //  A = (cx + 0.75*w0, cy): inside stretched, outside uniform.
    //  B = (cx, cy - 0.375*h0): inside uniform, outside stretched.
    const cssBox = await canvasCssBox(page);
    const w0 = Math.min(stretched.W, stretched.H);
    const h0 = w0;
    const ccx = stretched.W / 2;
    const ccy = stretched.H / 2;
    const ptA = frameToPage(cssBox, stretched.W, stretched.H, ccx + 0.75 * w0, ccy);
    const ptB = frameToPage(cssBox, stretched.W, stretched.H, ccx, ccy - 0.375 * h0);
    // Deselect first (click empty corner of the canvas), then click A.
    await page.mouse.click(cssBox.x + 8, cssBox.y + 8);
    await page.waitForTimeout(600);
    check(`hit/${s.name}: corner click deselects`, !(await isClipSelected(page)));
    await page.mouse.click(ptA.x, ptA.y);
    await page.waitForTimeout(800);
    check(`hit/${s.name}: click inside stretched rect (outside uniform) selects`, await isClipSelected(page));
    await page.mouse.click(cssBox.x + 8, cssBox.y + 8);
    await page.waitForTimeout(600);
    await page.mouse.click(ptB.x, ptB.y);
    await page.waitForTimeout(800);
    check(`hit/${s.name}: click inside uniform rect (outside stretched) does NOT select`, !(await isClipSelected(page)));

    // Uniform ON again: it re-locks scaleX/scaleY to the current
    // Scale (= 2, set by the Scale X slider), so the box is square
    // again at 2x baseline. Resetting Scale to 100% restores baseline.
    await page.locator('section[aria-label="Timeline"] [title^="v123-square"]').first().click();
    await page.waitForTimeout(800);
    await page.locator('[aria-label="Uniform scale"]').first().click();
    await page.waitForTimeout(900);
    check(`panel/${s.name}: Scale X/Y rows hide when uniform is ON`, (await page.locator('[aria-label="Scale X"]').count()) === 0);
    const back = await brightBox(page);
    const backRatio = back && !back.empty ? back.w / back.h : null;
    check(`uniform/${s.name}: box is square again`, backRatio !== null && backRatio > 0.85 && backRatio < 1.18, `ratio=${backRatio?.toFixed(2)}`);
    check(`uniform/${s.name}: box is 2x baseline (re-locked at Scale 200%)`, !!back && !back.empty && Math.abs(back.w - 2 * base.w) / (2 * base.w) < 0.2 && Math.abs(back.h - 2 * base.h) / (2 * base.h) < 0.2, `w=${back?.w} h=${back?.h} base=${base?.w}x${base?.h}`);
    const scaleInput = page.locator('[aria-label="Scale percent"]').first();
    await scaleInput.fill('100');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(900);
    const back100 = await brightBox(page);
    check(`uniform/${s.name}: Scale 100% restores baseline box`, !!back100 && !back100.empty && Math.abs(back100.w - base.w) / base.w < 0.2 && Math.abs(back100.h - base.h) / base.h < 0.2, `w=${back100?.w} h=${back100?.h} base=${base?.w}x${base?.h}`);

    // ---- Export parity (1920 only): stretch again, export, compare.
    if (s.name === '1920') {
      await page.locator('[aria-label="Uniform scale"]').first().click();
      await page.waitForTimeout(800);
      await setScalePercent(page, 'X', 200);
      await setScalePercent(page, 'Y', 50);
      await page.waitForTimeout(600);
      await snapFrame(page, 'stretch');
      const outFile = path.join(OUT, 'export-stretch-1920.mp4');
      const size = await doExport(page, outFile);
      check('export/1920: MP4 downloads (>10 KB)', typeof size === 'number' && size > 10000, `${size ?? 0} B`);
      if (typeof size === 'number' && size > 10000) {
        const expRatio = exportBrightRatio(outFile, 1.0);
        check('export/1920: exported frame is stretched (ratio ~4)', expRatio !== null && expRatio.ratio > 3.0 && expRatio.ratio < 5.0, expRatio ? `ratio=${expRatio.ratio.toFixed(2)} w=${expRatio.w} h=${expRatio.h}` : 'no bright box');
        const diff = await exportVsPreview(page, outFile, 1.0, 'stretch');
        check('export/1920: exported frame matches preview (mean diff < 25)', diff !== null && diff < 25, `mean diff ${diff?.toFixed(1)}`);
      }
    }

    await page.screenshot({ path: path.join(OUT, `shot-${s.name}.png`) }).catch(() => {});
    results[s.name] = { done: true };
  } catch (e) {
    check(`panel/${s.name}: section completed without an aborted page`, false, String(e.message ?? e));
    results[s.name] = { done: false, error: String(e.message ?? e) };
  } finally {
    await ctx.close().catch(() => {});
  }
}

check('0 page errors across all pages', pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
fs.writeFileSync(path.join(OUT, 'verify.json'), JSON.stringify({ checks, fails, pageErrors, results }, null, 2));
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ` — FAILURES: ${fails.join(' | ')}` : ''}`);
process.exit(fails.length ? 1 : 0);
