#!/usr/bin/env node
/** Decisive investigation for the user's v19 report (Vidora v1.0.15).
 * A dragged-in 1080x1080 video shows only a strip in the preview.
 * Test 1: /tmp/test-blackopen.webm — 1080x1080 VP9, 6 s. First 2 s are
 *   "left 21% = test pattern, rest black" (mimics 03.mp4's presumed
 *   CapCut-loading opening), then 4 s of full-frame test pattern.
 *   If the preview at t=0 shows a strip and at t=3 shows the full
 *   square, Vidora is FAITHFUL to the source frames (hypothesis 1)
 *   and the fix is UX (representative frame + blur-filled bars).
 * Test 2: /tmp/test-halves.webm — left half red, right half blue,
 *   full frame, 5 s. If both halves show at t=0, no crop is applied
 *   (hypothesis 2 ruled out with evidence).
 * Run: node audit/capcut-fix/v115/investigate-v19.mjs (dev server :5200). */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v115');
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const fails = [];
function check(name, ok, detail = '') {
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
  await page.goto(URL);
  await dismissDialogs(page);
  await waitForLoad(page);
  await page.getByRole('button', { name: 'Create new project' }).first().click();
  await page.waitForTimeout(800);
  await dismissDialogs(page);
  await waitForLoad(page);
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Media' });
  await tab.first().scrollIntoViewIfNeeded().catch(() => {});
  await tab.first().click();
  await page.waitForTimeout(700);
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
  await page.waitForTimeout(3500);
  const clip = page.locator(`section[aria-label="Timeline"] [title^="${name}"]`);
  check(`import: ${name} clip on timeline`, (await clip.count()) > 0);
  return (await clip.count()) > 0;
}
async function measureCanvas(page) {
  return page.evaluate(() => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const img = ctx.getImageData(0, 0, W, H).data;
    let minX = W, maxX = -1, minY = H, maxY = -1, nonBlack = 0;
    for (let y = 0; y < H; y += 4) {
      for (let x = 0; x < W; x += 4) {
        const i = (y * W + x) * 4;
        if (img[i] + img[i + 1] + img[i + 2] > 30) {
          nonBlack++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const grid = [];
    for (let gy = 0; gy < 7; gy++) {
      let row = '';
      for (let gx = 0; gx < 12; gx++) {
        const x0 = Math.floor((gx / 12) * W), x1 = Math.floor(((gx + 1) / 12) * W);
        const y0 = Math.floor((gy / 7) * H), y1 = Math.floor(((gy + 1) / 7) * H);
        let sum = 0, n = 0;
        for (let y = y0; y < y1; y += 8) for (let x = x0; x < x1; x += 8) { const i = (y * W + x) * 4; sum += img[i] + img[i + 1] + img[i + 2]; n++; }
        const avg = n ? sum / n : 0;
        row += avg > 200 ? '#' : avg > 90 ? '+' : avg > 30 ? '.' : ' ';
      }
      grid.push(row);
    }
    // Sample colours at the centre of the left/right quarters of the frame.
    const px = (x, y) => { const i = (y * W + x) * 4; return [img[i], img[i + 1], img[i + 2]]; };
    return {
      W, H, nonBlack, bbox: { minX, maxX, minY, maxY }, grid,
      leftQ: px(Math.floor(W * 0.25), Math.floor(H * 0.5)),
      midLeft: px(Math.floor(W * 0.375), Math.floor(H * 0.5)),
      midRight: px(Math.floor(W * 0.625), Math.floor(H * 0.5)),
      rightQ: px(Math.floor(W * 0.75), Math.floor(H * 0.5)),
      centre: px(Math.floor(W * 0.5), Math.floor(H * 0.5)),
    };
  });
}
async function seekTo(page, seconds, clipName, clipDuration) {
  const clip = page.locator(`section[aria-label="Timeline"] [title^="${clipName}"]`).first();
  const box = await clip.boundingBox();
  if (!box) return false;
  const zoom = box.width / clipDuration;
  const container = page.locator('section[aria-label="Timeline"] div.min-w-0.flex-1.overflow-x-auto').first();
  const cbox = await container.boundingBox();
  if (!cbox) return false;
  await page.mouse.click(cbox.x + seconds * zoom, cbox.y + 12);
  await page.waitForTimeout(2500);
  return true;
}
function report(label, m) {
  if (!m) { console.log(`${label}: canvas NOT FOUND`); return; }
  console.log(`${label}: canvas ${m.W}x${m.H}, non-black ${m.nonBlack}, bbox ${JSON.stringify(m.bbox)}`);
  m.grid.forEach((r) => console.log(`  |${r}|`));
  console.log(`  samples L-quarter ${JSON.stringify(m.leftQ)} mid-L ${JSON.stringify(m.midLeft)} centre ${JSON.stringify(m.centre)} mid-R ${JSON.stringify(m.midRight)} R-quarter ${JSON.stringify(m.rightQ)}`);
}

const browser = await chromium.launch({ executablePath: EXE });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));

// ---- Test 1: black-opening video ----
console.log('\n[test1] black-opening video (strip 0-2s, full 2-6s)');
await newProject(page);
if (await importAndAdd(page, '/tmp/test-blackopen.webm', 'test-blackopen')) {
  const m0 = await measureCanvas(page);
  report('t=0 (expect STRIP left, rest black)', m0);
  if (m0) {
    const strip = m0.bbox.maxX - m0.bbox.minX < 400 && m0.bbox.minX < 500 && m0.bbox.maxY - m0.bbox.minY > 800;
    check('test1 t=0: preview shows a NARROW left strip (faithful to source frames)', strip, JSON.stringify(m0.bbox));
  }
  await page.screenshot({ path: path.join(OUT, 'v19-blackopen-t0.png') });
  const sought = await seekTo(page, 3, 'test-blackopen', 6);
  check('test1: seek to t=3s via ruler click', sought);
  const m3 = await measureCanvas(page);
  report('t=3 (expect FULL centred square)', m3);
  if (m3) {
    const full = m3.bbox.minX > 350 && m3.bbox.minX < 500 && m3.bbox.maxX > 1400 && m3.bbox.maxX < 1580 && m3.bbox.maxY - m3.bbox.minY > 900;
    check('test1 t=3: same file draws FULL square (renderer is fine; t=0 strip is the source)', full, JSON.stringify(m3.bbox));
    const barsBlack = m3.grid.every((r) => r[0] === ' ' && r[1] === ' ' && r[10] === ' ' && r[11] === ' ');
    check('test1 t=3: side bars are PURE BLACK (blur bg does not fill — hypothesis 3 baseline)', barsBlack, m3.grid.map((r) => r).join('/'));
  }
  await page.screenshot({ path: path.join(OUT, 'v19-blackopen-t3.png') });
}

// ---- Test 2: halves video (crop check) ----
console.log('\n[test2] halves video (red left / blue right, full frame)');
await newProject(page);
if (await importAndAdd(page, '/tmp/test-halves.webm', 'test-halves')) {
  const m = await measureCanvas(page);
  report('t=0 (expect FULL square, red left + blue right)', m);
  if (m) {
    const [lr, lg, lb] = m.midLeft;
    const [rr, rg, rb] = m.midRight;
    const leftRed = lr > 150 && lg < 80 && lb < 80;
    const rightBlue = rb > 150 && rr < 80 && rg < 80;
    check('test2: left half of frame is RED', leftRed, JSON.stringify(m.midLeft));
    check('test2: right half of frame is BLUE', rightBlue, JSON.stringify(m.midRight));
    check('test2: NO crop applied (both halves visible in the preview)', leftRed && rightBlue);
  }
  await page.screenshot({ path: path.join(OUT, 'v19-halves-t0.png') });
}

console.log(`\n===== RESULT: ${fails.length === 0 ? 'ALL PASS' : fails.length + ' FAIL'} — page errors: ${pageErrors.length} =====`);
if (pageErrors.length) console.log('pageErrors:', pageErrors.slice(0, 3));
await browser.close();
process.exit(fails.length ? 1 : 0);
