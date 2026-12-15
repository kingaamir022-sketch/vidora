#!/usr/bin/env node
/** v1.0.46 tiles look audit: EVERY panel, EVERY rail category.
 * Usage: node audit/v146-audit.mjs [before|after]
 * Collects text-overflow violations inside tiles + screenshots. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const PHASE = process.argv[2] || 'after';
const OUT = 'audit/v146';
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let pageErrors = 0;
const ctx = await browser.newContext({ viewport: { height: Number(process.env.VH||1080), width: Number(process.env.VW||1920) } });
await ctx.addInitScript(() => {
  for (const k of ['vidora.terms.v1', 'vidora.onboarding.v1', 'vidora.updates.v1', 'vidora.envcheck.v1']) {
    try { localStorage.setItem(k, '1'); } catch { /* ignore */ }
  }
});
const page = await ctx.newPage();
page.on('pageerror', (e) => { pageErrors++; console.log('PAGEERROR', e.message); });
await page.goto('http://127.0.0.1:5200/');
await page.waitForTimeout(1200);
await page.locator('button', { hasText: 'Templates' }).first().click();
await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length >= 20, { timeout: 20000 });
await page.locator('article[data-tpl]').first().hover();
await page.waitForTimeout(400);
await page.getByRole('button', { name: 'Use template' }).first().click();
await page.waitForTimeout(2500);

const openPanel = async (tab) => {
  const clicked = await page.evaluate((label) => {
    const btns = [...document.querySelectorAll('button')];
    const btn = btns.find((b) => b.textContent.trim() === label && b.getBoundingClientRect().top < 200)
      || btns.find((b) => b.textContent.trim().startsWith(label) && b.getBoundingClientRect().top < 200);
    if (!btn) return false;
    btn.scrollIntoView({ inline: 'center', block: 'nearest' });
    btn.click();
    return true;
  }, tab);
  if (!clicked) { console.log('TAB NOT FOUND', tab); return false; }
  await page.waitForTimeout(450);
  return true;
};

const collectViolations = () => page.evaluate(() => {
  const out = [];
  const tiles = [...document.querySelectorAll('[data-tile-preview]')];
  tiles.forEach((tile, ti) => {
    const tr = tile.getBoundingClientRect();
    if (tr.width === 0) return;
    tile.querySelectorAll('*').forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') return;
      if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
        out.push({ tile: ti, kind: 'scrollW', text: (el.textContent || '').trim().slice(0, 40), sw: el.scrollWidth, cw: el.clientWidth });
      }
      // text-bearing leaf extending beyond tile box
      if (el.children.length === 0 && (el.textContent || '').trim()) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > tr.right + 1 || r.left < tr.left - 1 || r.bottom > tr.bottom + 1)) {
          out.push({ tile: ti, kind: 'outside', text: (el.textContent || '').trim().slice(0, 40), dx: Math.round(r.right - tr.right), dy: Math.round(r.bottom - tr.bottom) });
        }
      }
    });
  });
  // name labels below tiles clipped horizontally by panel
  return { tiles: tiles.length, violations: out.slice(0, 30), total: out.length };
});

const railCategories = () => page.evaluate(() => {
  const seen = new Set(); const cats = [];
  document.querySelectorAll('button').forEach((b) => {
    const r = b.getBoundingClientRect();
    const t = b.textContent.trim().replace(/\s+/g, ' ');
    const isGroup = b.className.includes('bg-[#2B2B2B]');
    if (r.left < 195 && r.top > 110 && r.width > 40 && t && t.length < 26 && !isGroup
      && !/♪|↗|·|Cover/.test(t) && !seen.has(t)) { seen.add(t); cats.push(t); }
  });
  return cats;
});

const clickRail = (label) => page.evaluate((lab) => {
  const b = [...document.querySelectorAll('button')].find((x) => {
    const r = x.getBoundingClientRect();
    return r.left < 195 && r.top > 110 && x.textContent.trim().replace(/\s+/g, ' ') === lab;
  });
  if (!b) return false;
  b.scrollIntoView({ block: 'nearest' });
  b.click();
  return true;
}, label);

const panels = ['Media', 'Audio', 'Text', 'Stickers', 'Effects', 'Transitions', 'Captions', 'Filters', 'Adjustment', 'AI'];
const report = {};
for (const panel of panels) {
  if (!(await openPanel(panel))) { report[panel] = { error: 'tab not found' }; continue; }
  if (panel === 'Media') {
    await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Library'))?.click());
    await page.waitForTimeout(800);
  }
  const cats = await railCategories();
  report[panel] = { categories: {} };
  let worst = null;
  for (const cat of cats) {
    await openPanel(panel);
    if (panel === 'Media') { await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Library'))?.click()); await page.waitForTimeout(500); }
    if (!(await clickRail(cat))) { console.log(panel, '>', cat, 'NOT CLICKABLE'); continue; }
    await page.waitForTimeout(350);
    const res = await collectViolations();
    report[panel].categories[cat] = res;
    if (!worst || res.total > worst.total) worst = { cat, ...res };
    console.log(`${panel} > ${cat}: tiles=${res.tiles} violations=${res.total}`);
  }
  report[panel].worst = worst;
  // screenshot panel (current category) + captions Hits special
  await page.screenshot({ path: path.join(OUT, `${panel.toLowerCase()}-${PHASE}.png`) });
  if (panel === 'Captions') {
    await clickRail('Hits');
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT, `captions-hits-${PHASE}.png`) });
    report.Captions.hitsShot = await collectViolations();
  }
}
report.pageErrors = pageErrors;
fs.writeFileSync(path.join(OUT, `violations-${PHASE}.json`), JSON.stringify(report, null, 1));
const totalV = Object.values(report).reduce((s, p) => s + Object.values(p.categories || {}).reduce((a, c) => a + (c.total || 0), 0), 0);
console.log(`TOTAL violations=${totalV} pageErrors=${pageErrors}`);
await browser.close();
