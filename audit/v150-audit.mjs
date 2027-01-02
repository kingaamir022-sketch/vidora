#!/usr/bin/env node
/** v1.0.50 — observability health card + trash/version/undo check.
 * Usage: node audit/v150-audit.mjs (dev server on :5200) */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = 'audit/v150';
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
const report = { pageErrors: 0, checks: {} };

async function newPage(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  await ctx.addInitScript(() => {
    for (const k of ['vidora.terms.v1', 'vidora.onboarding.v1', 'vidora.updates.v1', 'vidora.envcheck.v1']) {
      try { localStorage.setItem(k, '1'); } catch { /* ignore */ }
    }
    const email = 'kingaamir022@gmail.com';
    localStorage.setItem('vidora.accounts.v1', JSON.stringify([
      { createdAt: Date.now(), email, hash: 'x', plan: 'ultra', planExpiresAt: null, salt: 'audit' },
    ]));
    localStorage.setItem('vidora.session.v1', JSON.stringify({
      createdAt: Date.now(), email, expiresAt: Date.now() + 90 * 24 * 3600 * 1000,
    }));
    // Seed local metrics: launch ok, export budget warning.
    const now = Date.now();
    const ev = (kind, outcome, i) => ({
      at: new Date(now - i * 60000).toISOString(), durationMs: 4200, env: 'desktop',
      flags: { 'ai-tools': true }, kind, outcome, version: '1.0.50',
    });
    const metrics = [
      ...Array.from({ length: 50 }, (_, i) => ev('launch', 'success', i)),
      ...Array.from({ length: 98 }, (_, i) => ev('export', 'success', i)),
      ev('export', 'failure', 1), ev('export', 'failure', 2),
      ev('update', 'success', 3),
    ];
    localStorage.setItem('vexora.metrics.v1', JSON.stringify(metrics));
    // Seed one trashed project (30-day retention).
    localStorage.setItem('vexora.trash.v1', JSON.stringify([{
      deletedAt: new Date(now - 2 * 24 * 3600 * 1000).toISOString(),
      purgeAt: new Date(now + 28 * 24 * 3600 * 1000).toISOString(),
      project: { id: 'trashed-1', name: 'Purani Video Draft', tracks: [] },
    }]));
    // Seed version history for the sample project.
    localStorage.setItem('vexora.versions.v1', JSON.stringify({
      'sample-sunset-coast': [{
        at: new Date(now - 3600 * 1000).toISOString(), clips: 3, tracks: 2,
        project: { id: 'sample-sunset-coast', name: 'Sunset Coast — Sample Project', tracks: [] },
      }],
    }));
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { report.pageErrors++; console.log('PAGEERROR', e.message); });
  return { ctx, page };
}

const clickText = async (page, text) => page.evaluate((t) => {
  const el = [...document.querySelectorAll('button, a')].find((b) => b.textContent.trim() === t)
    || [...document.querySelectorAll('button, a')].find((b) => b.textContent.includes(t));
  if (!el) return false;
  el.scrollIntoView(); el.click(); return true;
}, text);

const scrollToText = async (page, text) => page.evaluate((t) => {
  const el = [...document.querySelectorAll('h2,h3,div,section')].find((e) => e.textContent.includes(t));
  el?.scrollIntoView({ block: 'start' });
  return Boolean(el);
}, text);

for (const [name, w, h] of [['1280', 1280, 720], ['1920', 1920, 1080]]) {
  const { ctx, page } = await newPage(w, h);
  await page.goto('http://127.0.0.1:5200/', { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(2500);

  // Trash panel on Home.
  await scrollToText(page, 'My projects');
  await page.waitForTimeout(400);
  report.checks[`trashButton-${name}`] = await clickText(page, 'Trash (1)');
  await page.waitForTimeout(600);
  let text = await page.evaluate(() => document.body.innerText);
  report.checks[`trashVisible-${name}`] = text.includes('Purani Video Draft') && text.includes('din baqi');
  report.checks[`retentionStated-${name}`] = text.includes('30 din');
  await page.screenshot({ path: `${OUT}/trash-${name}.png` });

  // Version history dialog from project menu.
  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label^="More options for"]');
    btn?.scrollIntoView(); btn?.click();
  });
  await page.waitForTimeout(500);
  report.checks[`historyMenu-${name}`] = await clickText(page, 'Version history');
  await page.waitForTimeout(600);
  text = await page.evaluate(() => document.body.innerText);
  report.checks[`historyVisible-${name}`] = text.includes('Version history —') && text.includes('3 clips');
  await page.screenshot({ path: `${OUT}/version-history-${name}.png` });
  await page.evaluate(() => document.querySelector('button[aria-label="Band karo"]')?.click());
  await page.waitForTimeout(400);

  // Delete project -> undo toast (undo-first, no confirm).
  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label^="More options for"]');
    btn?.scrollIntoView(); btn?.click();
  });
  await page.waitForTimeout(500);
  report.checks[`deleteMenu-${name}`] = await clickText(page, 'Delete (Trash mein jayega)');
  await page.waitForTimeout(600);
  text = await page.evaluate(() => document.body.innerText);
  report.checks[`undoToast-${name}`] = text.includes('Trash mein gaya') && text.includes('Undo');
  await page.screenshot({ path: `${OUT}/undo-toast-${name}.png` });
  // Undo restores it.
  await clickText(page, 'Undo');
  await page.waitForTimeout(600);
  text = await page.evaluate(() => document.body.innerText);
  report.checks[`undoRestores-${name}`] = text.includes('Sunset Coast');

  // Owner Panel health card.
  report.checks[`ownerNav-${name}`] = await clickText(page, 'Owner');
  await page.waitForTimeout(1200);
  report.checks[`systemModule-${name}`] = await clickText(page, 'System');
  await page.waitForTimeout(1200);
  await scrollToText(page, 'App health (SLO');
  await page.mouse.move(w - 200, Math.floor(h / 2));
  for (let i = 0; i < 2; i++) { await page.mouse.wheel(0, 350); await page.waitForTimeout(150); }
  await page.waitForTimeout(600);
  text = await page.evaluate(() => document.body.innerText);
  report.checks[`healthVisible-${name}`] = text.includes('App health (SLO');
  report.checks[`sliShown-${name}`] = text.includes('Kamyabi (SLI): 98.0%');
  report.checks[`budgetShown-${name}`] = text.includes('Budget baqi');
  report.checks[`burnShown-${name}`] = text.includes('Burn rate');
  report.checks[`hOverflow-${name}`] = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.screenshot({ path: `${OUT}/owner-health-${name}.png` });
  await ctx.close();
}

fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
