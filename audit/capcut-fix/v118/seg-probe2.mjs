#!/usr/bin/env node
/** v118 probe #2: isolate the two open questions from the v116 re-run.
 *  Q1: does panel drag-and-drop create a segment in a CLEAN state?
 *  Q2: with the magnet OFF (P), does a clip drag land where dropped?
 * Run: node audit/capcut-fix/v118/seg-probe2.mjs (dev server :5200). */
import { chromium } from 'playwright-core';

const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const ZOOM = 24;
const VIDEO = '/tmp/v116-square.webm';

const browser = await chromium.launch({ executablePath: EXE });
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 200)));

async function dismissDialogs() {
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
async function waitForLoad() {
  try { await page.getByText(/Loading\.\.\. \d+%/, { exact: false }).first().waitFor({ state: 'detached', timeout: 4000 }); } catch { /* gone */ }
  await page.waitForTimeout(200);
}
async function newProject() {
  await page.goto(URL);
  await dismissDialogs();
  await waitForLoad();
  await page.getByRole('button', { name: 'Create new project' }).first().click();
  await page.waitForTimeout(800);
  await dismissDialogs();
  await waitForLoad();
}
async function importClip() {
  const fileInput = page.locator('.panel-content input[type="file"]').first();
  await fileInput.setInputFiles(VIDEO);
  await page.waitForTimeout(1500);
  const mediaNav = page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Media' }).first();
  await mediaNav.click().catch(() => {});
  await page.waitForTimeout(1500);
  const card = page.locator('.panel-content button', { hasText: 'v116-square' }).first();
  await card.waitFor({ timeout: 15000 });
  await card.click();
  await page.waitForTimeout(2500);
}
async function clipStart() {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.includes('vidora')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k));
        const p = v?.project ?? v;
        if (p?.tracks) {
          const c = (p.tracks ?? []).flatMap((t) => t.clips ?? []).find((c) => c.name.startsWith('v116-square'));
          return c ? `${c.start.toFixed(2)}/${c.duration.toFixed(2)}` : 'no clip';
        }
      } catch { /* ignore */ }
    }
    return '?';
  });
}
async function segCount() { return page.locator('[data-testid="effect-segment"]').count(); }
async function magnetPressed() {
  return page.locator('section[aria-label="Timeline"] button[aria-label="Main track magnet"]').first().getAttribute('aria-pressed');
}

// ---- Q1: drag-and-drop create in a clean state ----
await newProject();
await importClip();
const clip = page.locator('section[aria-label="Timeline"] [title^="v116-square"]').first();
await clip.click();
await page.waitForTimeout(300);
await page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Effects' }).first().click();
await page.waitForTimeout(800);
await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Classic' }).first().click();
await page.waitForTimeout(600);
console.log('[Q1] segments before drag:', await segCount());
const tile = page.locator('.panel-content div[draggable="true"]', { hasText: 'Grayscale' }).first();
try {
  await tile.dragTo(clip, { timeout: 8000 });
  await page.waitForTimeout(800);
} catch (e) { console.log('[Q1] dragTo threw:', String(e).slice(0, 150)); }
console.log('[Q1] segments after dragging Grayscale tile onto the clip (expect 1):', await segCount());

// ---- Q2: magnet OFF, free drag ----
console.log('[Q2] magnet pressed before P:', await magnetPressed());
await page.keyboard.press('p');
await page.waitForTimeout(500);
console.log('[Q2] magnet pressed after P (expect false):', await magnetPressed());
{
  const cb = await clip.boundingBox();
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
  await page.mouse.down();
  await page.mouse.move(cb.x + cb.width / 2 + 2 * ZOOM, cb.y + cb.height / 2, { steps: 12 });
  await page.waitForTimeout(350);
  await page.mouse.up();
  await page.waitForTimeout(600);
}
console.log('[Q2] clip after +2s drag with magnet OFF (expect 2.00/10.00):', await clipStart());
console.log('[Q2] magnet pressed after drag (expect false):', await magnetPressed());
await browser.close();
console.log('PROBE2 DONE');
