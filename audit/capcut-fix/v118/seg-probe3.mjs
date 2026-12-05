#!/usr/bin/env node
/** v118 probe #3: drag the clip with v117's dragClipTo (absolute target)
 * and read the clip start mid-drag (before mouse.up) vs after release.
 * State: fresh project, 1 clip, 1 segment above it (from a DnD), magnet OFF.
 * Run: node audit/capcut-fix/v118/seg-probe3.mjs (dev server :5200). */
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
async function state(label) {
  const s = await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.includes('vidora')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k));
        const p = v?.project ?? v;
        if (p?.tracks) {
          const clips = (p.tracks ?? []).flatMap((t) => (t.clips ?? []).map((c) => `${c.name} ${c.start.toFixed(2)}/${c.duration.toFixed(2)}`));
          const segs = (p.tracks ?? []).flatMap((t) => (t.segments ?? []).map((s) => `${s.effect.name} ${s.start.toFixed(2)}–${(s.start + s.duration).toFixed(2)}`));
          return { clips, segs };
        }
      } catch { /* ignore */ }
    }
    return { clips: [], segs: [] };
  });
  console.log(`[${label}] clips=${JSON.stringify(s.clips)} segs=${JSON.stringify(s.segs)}`);
}

await page.goto(URL);
await dismissDialogs();
await waitForLoad();
await page.getByRole('button', { name: 'Create new project' }).first().click();
await page.waitForTimeout(800);
await dismissDialogs();
await waitForLoad();
{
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
const clip = page.locator('section[aria-label="Timeline"] [title^="v116-square"]').first();
await clip.click();
await page.waitForTimeout(300);
// DnD a Grayscale segment onto the clip (as in probe2 Q1)
await page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Effects' }).first().click();
await page.waitForTimeout(800);
await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Classic' }).first().click();
await page.waitForTimeout(600);
const tile = page.locator('.panel-content div[draggable="true"]', { hasText: 'Grayscale' }).first();
await tile.dragTo(clip, { timeout: 8000 });
await page.waitForTimeout(800);
await state('after DnD (segment should be 5-7s at drop point)');
// magnet OFF
await page.keyboard.press('p');
await page.waitForTimeout(500);
console.log('[magnet] pressed:', await page.locator('section[aria-label="Timeline"] button[aria-label="Main track magnet"]').first().getAttribute('aria-pressed'));
// dragClipTo absolute: grab 1s into the clip, target start 2.00s
{
  const { box, scrollLeft } = await (async () => {
    const b = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().boundingBox();
    const sl = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().evaluate((el) => el.scrollLeft);
    return { box: b, scrollLeft: sl };
  })();
  const clipBox = await clip.boundingBox();
  const gx = box.x + (0 + 1) * ZOOM - scrollLeft;
  const gy = clipBox.y + clipBox.height / 2;
  const tx = box.x + (2 + 1) * ZOOM - scrollLeft;
  console.log(`[drag] grab x=${gx} (1s into clip), target x=${tx} (start 2s), clip box x=${clipBox.x} w=${clipBox.width}`);
  await page.mouse.move(gx, gy);
  await page.mouse.down();
  await page.mouse.move(tx, gy, { steps: 12 });
  await page.waitForTimeout(350);
  await state('mid-drag (before mouse.up)');
  await page.mouse.up();
  await page.waitForTimeout(500);
}
await state('after release (expect clip 2.00/10.00)');
await browser.close();
console.log('PROBE3 DONE');
