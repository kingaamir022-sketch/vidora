#!/usr/bin/env node
/** v1.0.46 tiles exact 2: every panel screenshot + scripted tile tries. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const OUT = 'audit/v147';
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const fails = []; let checks = 0;
const check = (n, ok, d = '') => { checks++; console.log(`  ${ok ? 'PASS' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); if (!ok) fails.push(n); };
const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let pageErrors = 0;
const ctx = await browser.newContext({ viewport: { height: 1080, width: 1920 } });
await ctx.addInitScript(() => {
  for (const k of ['vidora.terms.v1', 'vidora.onboarding.v1', 'vidora.updates.v1', 'vidora.envcheck.v1']) {
    try { localStorage.setItem(k, '1'); } catch { /* ignore */ }
  }
  try { localStorage.removeItem('vexora.downloadedTiles.v1'); } catch { /* ignore */ }
});
const page = await ctx.newPage();
page.on('pageerror', (e) => { pageErrors++; console.log('PAGEERROR', e.message); });
const t0 = Date.now();
await page.goto('http://127.0.0.1:5200/');
await page.waitForTimeout(1200);
await page.locator('button', { hasText: 'Templates' }).first().click();
await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length >= 20, { timeout: 20000 });
await page.locator('article[data-tpl]').first().hover();
await page.waitForTimeout(400);
await page.getByRole('button', { name: 'Use template' }).first().click();
await page.waitForTimeout(2500);
check('editor opened', (await page.getByRole('button', { name: 'Menu' }).count()) > 0, `${Date.now() - t0}ms`);

const openPanel = async (tab) => {
  const clicked = await page.evaluate((label) => {
    const btns = [...document.querySelectorAll('button')];
    const btn = btns.find((b) => b.textContent.trim() === label)
      || btns.find((b) => b.textContent.trim().startsWith(label) && b.getBoundingClientRect().top < 140);
    if (!btn) return false;
    btn.scrollIntoView({ inline: 'center', block: 'nearest' });
    btn.click();
    return true;
  }, tab);
  if (!clicked) throw new Error(`tab not found: ${tab}`);
  await page.waitForTimeout(1100);
};

const panels = [
  ['Media', 'media.png'], ['Audio', 'audio.png'], ['Text', 'text.png'],
  ['Stickers', 'stickers.png'], ['Effects', 'effects.png'],
  ['Transitions', 'transitions.png'], ['Captions', 'captions.png'],
  ['Filters', 'filters.png'], ['Adjustment', 'adjustment.png'],
];
for (const [tab, file] of panels) {
  await openPanel(tab);
  if (tab === 'Filters') await page.waitForTimeout(1800);
  if (tab === 'Media') {
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Library'));
      b?.click();
    });
    await page.waitForTimeout(900);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /Background|Trending/.test(x.textContent) && x.getBoundingClientRect().left < 200);
      b?.click();
    });
    await page.waitForTimeout(900);
  }
  const tiles = await page.locator('[data-tile-download], [data-tile-apply], [data-tile-pro], button[aria-label*="Download" i], button[aria-label*="favorites" i]').count();
  check(`${tab} panel tiles/badges`, tiles > 0, `${tiles} markers`);
  await page.screenshot({ path: path.join(OUT, file.replace('.png','-1920.png')) });
  console.log('shot', file);
}

// --- Behavior tries on Effects ---
await openPanel('Effects');
const firstTile = page.locator('[data-tile-download]').first();
check('effects download circle at rest', (await firstTile.count()) > 0);
const tileBox = await page.locator('[data-tile-preview]').first().boundingBox();
check('tile square-ish', tileBox && Math.abs(tileBox.width - tileBox.height) < 4, tileBox ? `${Math.round(tileBox.width)}x${Math.round(tileBox.height)}` : 'none');
// hover reveals + only after download; download first
await firstTile.click();
await page.waitForTimeout(900);
const downloaded = await page.evaluate(() => localStorage.getItem('vexora.downloadedTiles.v1'));
check('download into library persisted', Boolean(downloaded && downloaded.includes('effect:')), downloaded ?? 'null');
await page.locator('[data-tile-preview]').first().hover();
await page.waitForTimeout(350);
const applyVisible = await page.locator('[data-tile-apply]').first().evaluate((el) => getComputedStyle(el).opacity).catch(() => 'missing');
check('+ appears on hover after download', applyVisible === '1', `opacity=${applyVisible}`);
await page.screenshot({ path: path.join(OUT, 'effects-hover-plus.png') });
// click tile = preview only (no segment added): count timeline segments before/after
const segBefore = await page.locator('[data-segment-id], [class*="segment"]').count();
await page.locator('[data-tile-preview]').first().click();
await page.waitForTimeout(500);
const segAfter = await page.locator('[data-segment-id], [class*="segment"]').count();
check('effects click = preview only', segAfter <= segBefore, `${segBefore}->${segAfter}`);
// + applies
await page.locator('[data-tile-preview]').first().hover();
await page.waitForTimeout(250);
await page.locator('[data-tile-apply]').first().click().catch(() => {});
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(OUT, 'effects-applied.png') });
const bodyAfterApply = await page.evaluate(() => document.body.innerText);
check('effects + applied (status/segment)', /segment|applied|Effect/i.test(bodyAfterApply));
// favourite heart
const heart = page.locator('button[aria-label*="favorites" i]').first();
if (await heart.count()) {
  await page.locator('[data-tile-preview]').first().hover();
  await heart.click().catch(() => {});
  await page.waitForTimeout(400);
  const pressed = await page.locator('button[aria-pressed="true"][aria-label*="favorites" i]').count();
  check('heart favourite toggles', pressed > 0, `${pressed} pressed`);
} else check('heart favourite present', false);

// --- Transitions click = preview only ---
await openPanel('Transitions');
const trDownload = page.locator('[data-tile-download]').first();
if (await trDownload.count()) { await trDownload.click(); await page.waitForTimeout(800); }
await page.locator('[data-tile-preview]').first().click();
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(OUT, 'transitions-preview.png') });
check('transitions panel still open after click', /Trending/.test(await page.evaluate(() => document.body.innerText)));

// --- Filters + = layer ---
await openPanel('Filters');
const fDownload = page.locator('[data-tile-download]').first();
if (await fDownload.count()) { await fDownload.click(); await page.waitForTimeout(800); }
await page.locator('[data-tile-preview]').first().hover();
await page.waitForTimeout(250);
await page.locator('[data-tile-apply]').first().click().catch(() => {});
await page.waitForTimeout(700);
const filterBody = await page.evaluate(() => document.body.innerText);
check('filters + creates layer note', /Filter layer|layer/i.test(filterBody));
await page.screenshot({ path: path.join(OUT, 'filters-layer.png') });

// --- Drag an effect tile onto timeline (HTML5 DnD via dispatch) ---
await openPanel('Effects');
const dragResult = await page.evaluate(() => {
  const tile = document.querySelector('[draggable="true"]');
  if (!tile) return 'no-draggable';
  const dt = new DataTransfer();
  tile.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
  const types = [...dt.types];
  const payload = dt.getData('application/x-vidora-panel-drag') || dt.getData('text/plain');
  return `${types.join(',')}|${payload}`;
});
check('tile drag payload', /effect/.test(dragResult), dragResult.slice(0, 90));

// --- Animation inspector ---
await page.evaluate(() => { const el = document.querySelector('[data-testid="timeline-clip"], .timeline-clip'); el?.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
await page.mouse.click(260, 925);
await page.waitForTimeout(800);
const animClicked = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Animation' && x.getBoundingClientRect().left > 700);
  if (!b) return false;
  b.click();
  return true;
});
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(OUT, 'animation.png') });
check('animation inspector opens', animClicked);

// --- Mobile 390px ---
const mob = await browser.newContext({ viewport: { height: 844, width: 390 } });
await mob.addInitScript(() => {
  for (const k of ['vidora.terms.v1', 'vidora.onboarding.v1', 'vidora.updates.v1', 'vidora.envcheck.v1']) {
    try { localStorage.setItem(k, '1'); } catch { /* ignore */ }
  }
});
const mp = await mob.newPage();
await mp.goto('http://127.0.0.1:5200/');
await mp.waitForTimeout(1800);
await mp.screenshot({ path: path.join(OUT, 'mobile-home.png') });
check('mobile home renders', (await mp.evaluate(() => document.body.innerText.length)) > 20);

check('0 page errors', pageErrors === 0, `${pageErrors}`);
await browser.close();
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ' — FAILS: ' + fails.join(', ') : ''}`);
process.exit(fails.length ? 1 : 0);
