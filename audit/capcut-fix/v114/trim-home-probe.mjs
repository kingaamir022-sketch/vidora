#!/usr/bin/env node
/** Focused re-check for the user: (1) Home dark + teal banner like CapCut v11,
 *  (2) trim round-trip with REAL mouse drags (CF-169). 1920x1080 only.
 *  Run: node audit/capcut-fix/v114/trim-home-probe.mjs (dev server :5200). */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v114', 'verify');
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

// ---- HOME ----
console.log('\n[1920] Home — CapCut v11 jaisa?');
await page.goto(URL);
await dismissDialogs(page);
await waitForLoad(page);
const banner = page.getByRole('button', { name: '+ Create project' });
check('home: "+ Create project" banner visible', (await banner.count()) >= 1);
const bannerBg = await banner.first().evaluate((el) => getComputedStyle(el).backgroundImage).catch(() => '');
check('home: banner teal/cyan gradient', /teal|cyan|00d9d9|0ea5|gradient/i.test(bannerBg), bannerBg.slice(0, 120));
const suite = await page.getByText('AI-powered creative suite').count();
check('home: "AI-powered creative suite" heading present', suite >= 1);
const homeBg = await page.evaluate(() => {
  const el = document.querySelector('main') || document.body;
  return getComputedStyle(el).backgroundColor;
});
check('home: dark background (near-black)', /rgb\(1[0-9]|rgb\([0-9],|rgb\(0/.test(homeBg), homeBg);
await page.screenshot({ path: path.join(OUT, 'home-probe.png') });

// ---- TRIM ----
console.log('\n[1920] Trim round-trip — real mouse drags (CF-169)');
await page.goto(URL);
await dismissDialogs(page);
await waitForLoad(page);
await page.getByRole('button', { name: 'Create new project' }).first().click();
await page.waitForTimeout(800);
await dismissDialogs(page);
await waitForLoad(page);
const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Templates' });
await tab.first().scrollIntoViewIfNeeded().catch(() => {});
await tab.first().click();
await page.waitForTimeout(700);
const card = page.locator('.panel-content').first().locator('div.relative.rounded-md', { hasText: 'Bold Opening' }).first();
check('trim: Bold Opening card present', (await card.count()) > 0);
await card.getByRole('button', { name: 'Use template', exact: true }).click();
await page.waitForTimeout(1000);
const clip = page.locator('section[aria-label="Timeline"] [title^="Violet Dusk"]');
try { await clip.first().waitFor({ timeout: 5000 }); } catch { check('trim: Violet Dusk clip on timeline', false, 'clip not found'); }
const durOf = async () => {
  const t = await clip.first().getAttribute('title');
  const m = t && t.match(/· ([\d.]+)s/);
  return m ? parseFloat(m[1]) : null;
};
const dragEdge = async (edge, dx) => {
  const handle = clip.first().locator(`[data-edge="${edge}"]`);
  const box = await handle.boundingBox();
  if (!box) return false;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + dx, cy, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  return true;
};
const d0 = await durOf();
check('trim: Violet Dusk starts at 5.00s', d0 !== null && Math.abs(d0 - 5) < 0.05, `d0=${d0}`);
const box0 = await clip.first().boundingBox();
const zoom = box0.width / d0;
await dragEdge('end', -2 * zoom);
const d1 = await durOf();
check('trim: end drag left shortens to ~3.00s', d1 !== null && Math.abs(d1 - 3) < 0.15, `d1=${d1}`);
await dragEdge('end', 2 * zoom);
const d2 = await durOf();
check('trim: end drag right GROWS BACK to ~5.00s', d2 !== null && Math.abs(d2 - 5) < 0.15, `d2=${d2}`);
await dragEdge('end', 2 * zoom);
const d3 = await durOf();
check('trim: end drag right extends past 5s to ~7.00s', d3 !== null && Math.abs(d3 - 7) < 0.15, `d3=${d3}`);
await dragEdge('start', 1 * zoom);
const d4 = await durOf();
check('trim: start drag right shortens to ~6.00s (start edge independent)', d4 !== null && Math.abs(d4 - 6) < 0.15, `d4=${d4}`);
await dragEdge('start', -1 * zoom);
const d5 = await durOf();
check('trim: start drag left GROWS BACK to ~7.00s', d5 !== null && Math.abs(d5 - 7) < 0.15, `d5=${d5}`);
await page.screenshot({ path: path.join(OUT, 'trim-probe.png') });

console.log(`\n===== RESULT: ${fails.length === 0 ? 'ALL PASS' : fails.length + ' FAIL'} — page errors: ${pageErrors.length} =====`);
if (pageErrors.length) console.log('pageErrors:', pageErrors.slice(0, 3));
await browser.close();
process.exit(fails.length ? 1 : 0);
