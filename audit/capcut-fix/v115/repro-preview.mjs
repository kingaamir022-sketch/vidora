#!/usr/bin/env node
/** Repro probe for the user's v19 report: a real imported video (1080x1080)
 *  on the timeline shows only a sliver in the preview instead of filling
 *  it like CapCut. Imports /tmp/test-square.mp4 (testsrc2, non-black
 *  everywhere), adds it to the timeline, then measures the preview canvas
 *  pixels: bounding box of non-black content + a coarse brightness grid.
 *  Run: node audit/capcut-fix/v115/repro-preview.mjs (dev server :5200). */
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

const browser = await chromium.launch({ executablePath: EXE });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));

console.log('\n[repro] Import a real 1080x1080 video and look at the preview');
await page.goto(URL);
await dismissDialogs(page);
await waitForLoad(page);
await page.getByRole('button', { name: 'Create new project' }).first().click();
await page.waitForTimeout(800);
await dismissDialogs(page);
await waitForLoad(page);

// Media tab -> file input -> import the test video.
const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Media' });
await tab.first().scrollIntoViewIfNeeded().catch(() => {});
await tab.first().click();
await page.waitForTimeout(700);
const fileInput = page.locator('.panel-content input[type="file"]').first();
await fileInput.setInputFiles('/tmp/test-square.webm');
await page.waitForTimeout(1500);
// Imported media live in the "Media" sub-section (PanelShell nav), not the Import drop zone.
const mediaNav = page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Media' }).first();
await mediaNav.click().catch(() => {});
await page.waitForTimeout(1500);
let card = page.locator('.panel-content button', { hasText: 'test-square' }).first();
try { await card.waitFor({ timeout: 15000 }); } catch { /* fall through to the check */ }
check('repro: imported test-square.mp4 card appears', (await card.count()) > 0);
if ((await card.count()) === 0) {
  console.log('MEDIA PANEL TEXT:', (await page.locator('.panel-content').first().innerText().catch(() => '' )).slice(0, 500));
  await browser.close();
  process.exit(1);
}
await card.click();
await page.waitForTimeout(3500); // video metadata + seek + draw
const clip = page.locator('section[aria-label="Timeline"] [title^="test-square"]');
check('repro: test-square clip on timeline', (await clip.count()) > 0);

// Measure the preview canvas pixels.
const measure = await page.evaluate(() => {
  const cv = document.querySelector('#vidora-export-canvas');
  if (!cv) return null;
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const img = ctx.getImageData(0, 0, W, H).data;
  let minX = W, maxX = -1, minY = H, maxY = -1, nonBlack = 0;
  for (let y = 0; y < H; y += 4) {
    for (let x = 0; x < W; x += 4) {
      const i = (y * W + x) * 4;
      const lum = img[i] + img[i + 1] + img[i + 2];
      if (lum > 30) {
        nonBlack++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  // Coarse 12x7 brightness grid (0-9 per cell).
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
  return { W, H, nonBlack, bbox: { minX, maxX, minY, maxY }, grid };
});
console.log('canvas:', measure ? `${measure.W}x${measure.H}` : 'NOT FOUND');
if (measure) {
  console.log('non-black px (sampled):', measure.nonBlack);
  console.log('content bbox:', JSON.stringify(measure.bbox));
  console.log('brightness grid (12x7, #=bright +=mid .=dim):');
  measure.grid.forEach((r) => console.log(`  |${r}|`));
  // Expectation for a square video, fit=contain, in a 1920x1080 frame:
  // centered square: x from 420 to 1500, y from 0 to 1080 (full height).
  const b = measure.bbox;
  const centeredSquare = b.minX > 350 && b.minX < 500 && b.maxX > 1400 && b.maxX < 1580 && b.minY < 60 && b.maxY > 1020;
  check('repro: square video draws as a CENTERED square (x~420-1500, full height)', centeredSquare, JSON.stringify(b));
  check('repro: content covers a large area, not a sliver', (b.maxX - b.minX) > 600 && (b.maxY - b.minY) > 600, `w=${b.maxX - b.minX} h=${b.maxY - b.minY}`);
}
await page.screenshot({ path: path.join(OUT, 'repro-preview.png') });
console.log(`\n===== RESULT: ${fails.length === 0 ? 'NO BUG REPRODUCED' : fails.length + ' FAIL (BUG REPRODUCED)'} — page errors: ${pageErrors.length} =====`);
if (pageErrors.length) console.log('pageErrors:', pageErrors.slice(0, 3));
await browser.close();
process.exit(fails.length ? 1 : 0);
