#!/usr/bin/env node
/** Vexora v1.0.35 finishing smoke: home + settings + editor playing
 * preview at 1920x1080 and 1280x720. Dev server :5215.
 * Checks: no fake loading overlay, settings opens from Home gear,
 * editor opens via template, preview canvas non-black WHILE playing
 * (the C-audit critical), no horizontal overflow, 0 page errors. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v135');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5215/';
const fails = []; let checks = 0;
const check = (n, ok, d = '') => { checks++; console.log(`  ${ok ? 'PASS' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); if (!ok) fails.push(n); };
const dismiss = async (page) => {
  for (let i = 0; i < 8; i++) {
    const agree = page.getByRole('button', { name: 'Agree and continue' });
    if (await agree.count()) { await agree.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    const ok = page.getByRole('button', { name: 'OK', exact: true });
    if (await ok.count()) { await ok.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    if (await page.locator('[aria-label^="Welcome"]').count()) {
      await page.locator('[aria-label^="Welcome"] button').first().click().catch(() => {});
      await page.waitForTimeout(400); continue;
    }
    await page.waitForTimeout(300);
  }
};
const canvasAvg = (page) => page.evaluate(() => {
  const c = document.getElementById('vidora-export-canvas');
  if (!c) return -1;
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let sum = 0, n = 0;
  for (let i = 0; i < d.length; i += 400) { sum += d[i] + d[i + 1] + d[i + 2]; n += 3; }
  return sum / n;
});
const noHOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let pageErrors = 0;

for (const vp of [{ h: 1080, tag: '1920', w: 1920 }, { h: 720, tag: '1280', w: 1280 }]) {
  const ctx = await browser.newContext({ viewport: { height: vp.h, width: vp.w } });
  // Returning user: first-run dialogs already seen.
  await ctx.addInitScript(() => {
    for (const k of ['vidora.terms.v1', 'vidora.onboarding.v1', 'vidora.updates.v1', 'vidora.envcheck.v1']) {
      try { localStorage.setItem(k, '1'); } catch { /* ignore */ }
    }
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { pageErrors++; console.log('PAGEERROR', e.message); });
  await page.goto(URL);
  await dismiss(page);
  await page.waitForTimeout(800);
  const homeText = await page.evaluate(() => document.body.innerText);
  check(`${vp.tag} home renders`, /Create project/.test(homeText));
  check(`${vp.tag} no fake loading overlay`, !/Loading\.\.\. \d+%/.test(homeText));
  check(`${vp.tag} home no horizontal overflow`, await noHOverflow(page));
  await page.screenshot({ path: path.join(OUT, `smoke-home-${vp.tag}.png`) });

  // Settings from the Home gear (B22).
  await page.getByRole('button', { name: 'Settings', exact: true }).first().click();
  await page.waitForTimeout(700);
  const settingsText = await page.evaluate(() => document.body.innerText);
  check(`${vp.tag} settings opens from Home`, /General/.test(settingsText) && /Performance/.test(settingsText));
  await page.screenshot({ path: path.join(OUT, `smoke-settings-${vp.tag}.png`) });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // Editor via Templates -> Use template, then play.
  await page.locator('button', { hasText: 'Templates' }).first().click();
  await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length >= 20, { timeout: 20000 });
  const card = page.locator('article[data-tpl]').first();
  await card.hover();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Use template' }).first().click();
  await page.waitForTimeout(2500);
  check(`${vp.tag} editor opened`, (await page.getByRole('button', { name: 'Menu' }).count()) > 0);
  check(`${vp.tag} editor no horizontal overflow`, await noHOverflow(page));
  const pausedAvg = await canvasAvg(page);
  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);
  const playingAvg = await canvasAvg(page);
  check(`${vp.tag} preview non-black while playing`, playingAvg > 5, `paused=${pausedAvg.toFixed(1)} playing=${playingAvg.toFixed(1)}`);
  await page.screenshot({ path: path.join(OUT, `smoke-editor-playing-${vp.tag}.png`) });
  await page.keyboard.press('Space');
  await ctx.close();
}

check('0 page errors', pageErrors === 0, `${pageErrors}`);
await browser.close();
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ' — FAILS: ' + fails.join(', ') : ''}`);
process.exit(fails.length ? 1 : 0);
