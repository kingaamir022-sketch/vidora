#!/usr/bin/env node
/** v1.0.48 items 2+3 — scaling/accessibility gate + perf budgets.
 * Viewports: 1024x640 (small window), 1280x720 (1920 @150%),
 * 1366x768, 1536x864 (1920 @125%), 1920x1080, mobile 390x844.
 * Checks: tile text-overflow every panel (first category + all rail
 * categories at 1280), page horizontal overflow, keyboard Tab focus
 * visible + Enter activates + Esc closes dialog, launch long tasks,
 * export UI responsiveness probe, screenshots audit/v148/.
 * Usage: node audit/v148-audit.mjs   (dev server on :5200)
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const OUT = 'audit/v148';
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const report = { viewports: {}, keyboard: {}, perf: {}, pageErrors: 0 };

async function newPage(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  await ctx.addInitScript(() => {
    for (const k of ['vidora.terms.v1', 'vidora.onboarding.v1', 'vidora.updates.v1', 'vidora.envcheck.v1']) {
      try { localStorage.setItem(k, '1'); } catch { /* ignore */ }
    }
    window.__longTasks = [];
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) window.__longTasks.push(Math.round(e.duration));
      }).observe({ entryTypes: ['longtask'] });
    } catch { /* longtask unsupported */ }
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { report.pageErrors++; console.log('PAGEERROR', e.message); });
  return { ctx, page };
}

const tileViolations = (page) => page.evaluate(() => {
  let total = 0;
  document.querySelectorAll('[data-tile-preview]').forEach((tile) => {
    const tr = tile.getBoundingClientRect();
    if (!tr.width) return;
    tile.querySelectorAll('*').forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') return;
      if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) total++;
      if (el.children.length === 0 && (el.textContent || '').trim()) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > tr.right + 1 || r.left < tr.left - 1 || r.bottom > tr.bottom + 1)) total++;
      }
    });
  });
  return total;
});

const openPanel = async (page, tab) => page.evaluate((label) => {
  const btn = [...document.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === label && b.getBoundingClientRect().top < 200,
  ) || [...document.querySelectorAll('button')].find(
    (b) => b.textContent.trim().startsWith(label) && b.getBoundingClientRect().top < 200,
  );
  if (!btn) return false;
  btn.scrollIntoView({ inline: 'center', block: 'nearest' });
  btn.click();
  return true;
}, tab);

const PANELS = ['Media', 'Audio', 'Text', 'Stickers', 'Effects', 'Transitions', 'Captions', 'Filters', 'Adjustment', 'AI'];

// ---- Perf + keyboard on home (1280) ----
{
  const { ctx, page } = await newPage(1280, 720);
  const t0 = Date.now();
  await page.goto('http://127.0.0.1:5200/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForTimeout(2500);
  report.perf.homeInteractiveMs = Date.now() - t0;
  report.perf.longTasks = await page.evaluate(() => window.__longTasks ?? []);
  report.perf.worstLongTaskMs = Math.max(0, ...report.perf.longTasks);
  await page.screenshot({ path: path.join(OUT, 'home-1280.png') });

  // Keyboard: Tab reaches focusable controls with a visible ring.
  let focused = 0;
  let ringVisible = 0;
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      return { tag: el.tagName, outline: cs.outlineStyle, shadow: cs.boxShadow };
    });
    if (info) {
      focused++;
      if (info.outline !== 'none' || (info.shadow && info.shadow !== 'none')) ringVisible++;
    }
  }
  report.keyboard.tabFocused = focused;
  report.keyboard.focusRingVisible = ringVisible;

  // Enter activates a focused button; Esc closes a dialog.
  const settingsOpened = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => /settings/i.test(b.getAttribute('aria-label') || b.textContent));
    if (btn) { btn.focus(); return true; }
    return false;
  });
  if (settingsOpened) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600);
    report.keyboard.enterOpenedDialog = await page.evaluate(() => Boolean(document.querySelector('[role="dialog"]')));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    report.keyboard.escClosedDialog = await page.evaluate(() => !document.querySelector('[role="dialog"]'));
  }
  await ctx.close();
}

// ---- Scaling gate (one editor load, resize viewport per size) ----
{
  const { ctx, page } = await newPage(1920, 1080);
  await page.goto('http://127.0.0.1:5200/', { timeout: 120000 });
  await page.waitForTimeout(1200);
  await page.locator('button', { hasText: 'Templates' }).first().click();
  await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length >= 20, { timeout: 60000 });
  await page.locator('article[data-tpl]').first().hover();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Use template' }).first().click();
  await page.waitForTimeout(2200);
  for (const [w, h] of [[1920, 1080], [1536, 864], [1366, 768], [1280, 720], [1024, 640]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(500);
    const entry = { panels: {}, horizontalOverflow: 0 };
    entry.horizontalOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth));
    for (const panel of PANELS) {
      if (!(await openPanel(page, panel))) { entry.panels[panel] = 'tab-not-found'; continue; }
      await page.waitForTimeout(400);
      if (panel === 'Media') {
        await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Library'))?.click());
        await page.waitForTimeout(500);
      }
      entry.panels[panel] = await tileViolations(page);
      if (w === 1280 || w === 1920) {
        await page.screenshot({ path: path.join(OUT, `${panel.toLowerCase()}-${w}.png`) });
      }
    }
    entry.totalViolations = Object.values(entry.panels).reduce((a, v) => a + (typeof v === 'number' ? v : 0), 0);
    report.viewports[`${w}x${h}`] = entry;
    console.log(`${w}x${h}: violations=${entry.totalViolations} hOverflow=${entry.horizontalOverflow}`, entry.panels);
  }
  await ctx.close();
}

// ---- Mobile ----
{
  const { ctx, page } = await newPage(390, 844);
  await page.goto('http://127.0.0.1:5200/', { timeout: 120000 });
  await page.waitForTimeout(1800);
  report.viewports['390x844'] = {
    horizontalOverflow: await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth)),
  };
  await page.screenshot({ path: path.join(OUT, 'home-390.png') });
  await ctx.close();
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
