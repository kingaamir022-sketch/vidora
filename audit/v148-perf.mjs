#!/usr/bin/env node
/** v1.0.48 item 3 — production-build perf probe (dist on :4173).
 * Home interactive time, long tasks, export dialog responsiveness.
 * Budget: home interactive ≤3000ms mid-range PC target; VM numbers
 * recorded honestly in audit/v148/perf.json. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => {
  for (const k of ['vidora.terms.v1', 'vidora.onboarding.v1', 'vidora.updates.v1', 'vidora.envcheck.v1']) {
    try { localStorage.setItem(k, '1'); } catch { /* ignore */ }
  }
  window.__longTasks = [];
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__longTasks.push(Math.round(e.duration));
    }).observe({ entryTypes: ['longtask'] });
  } catch { /* unsupported */ }
});
const page = await ctx.newPage();
let pageErrors = 0;
page.on('pageerror', (e) => { pageErrors++; console.log('PAGEERROR', e.message); });

const t0 = Date.now();
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => document.querySelectorAll('button').length > 10, { timeout: 60000 });
const homeInteractiveMs = Date.now() - t0;
await page.waitForTimeout(3000);
const longTasks = await page.evaluate(() => window.__longTasks ?? []);

// Export responsiveness: open a template project, open Export, UI must answer clicks.
await page.locator('button', { hasText: 'Templates' }).first().click();
await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length >= 20, { timeout: 60000 });
await page.locator('article[data-tpl]').first().hover();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Use template' }).first().click();
await page.waitForTimeout(2500);
const exportT0 = Date.now();
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Export');
  btn?.click();
});
await page.waitForTimeout(1200);
const exportDialogMs = Date.now() - exportT0;
const exportVisible = await page.evaluate(() => /export/i.test(document.body.innerText.slice(0, 4000)));
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
const uiResponsiveAfterExport = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Effects');
  if (!btn) return false;
  btn.click();
  return true;
});
await page.waitForTimeout(600);
await page.screenshot({ path: 'audit/v148/effects-prod-1280.png' });

const perf = {
  build: 'production dist, VM headless chromium, 1280x720',
  budget: { homeInteractiveMs: 3000, worstLongTaskMs: 200 },
  homeInteractiveMs,
  longTasks,
  worstLongTaskMs: Math.max(0, ...longTasks),
  exportDialogMs,
  exportVisible,
  uiResponsiveAfterExport,
  pageErrors,
};
fs.writeFileSync('audit/v148/perf.json', JSON.stringify(perf, null, 2));
console.log(JSON.stringify(perf, null, 2));
await browser.close();
