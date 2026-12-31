#!/usr/bin/env node
/** v1.0.49 — feature flags Owner Panel check + panels overflow.
 * Usage: node audit/v149-audit.mjs (dev server on :5200) */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = 'audit/v149';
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
    // Seed owner account + session (audit only, throwaway profile).
    const email = 'kingaamir022@gmail.com';
    localStorage.setItem('vidora.accounts.v1', JSON.stringify([
      { createdAt: Date.now(), email, hash: 'x', plan: 'ultra', planExpiresAt: null, salt: 'audit' },
    ]));
    localStorage.setItem('vidora.session.v1', JSON.stringify({
      createdAt: Date.now(), email, expiresAt: Date.now() + 90 * 24 * 3600 * 1000,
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

for (const [name, w, h] of [['1280', 1280, 720], ['1920', 1920, 1080]]) {
  const { ctx, page } = await newPage(w, h);
  await page.goto('http://127.0.0.1:5200/', { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(2500);
  report.checks[`ownerNav-${name}`] = await clickText(page, 'Owner');
  await page.waitForTimeout(1200);
  report.checks[`systemModule-${name}`] = await clickText(page, 'System');
  await page.waitForTimeout(1200);
  // Scroll flags section into view.
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('h2,h3,div')].find((e) => e.textContent.includes('Feature flags (gradual rollout'));
    let node = el;
    while (node && node !== document.body) {
      if (node.scrollHeight > node.clientHeight + 10) node.scrollTop += el.getBoundingClientRect().top - 80;
      node = node.parentElement;
    }
    el?.scrollIntoView({ block: 'start' });
  });
  await page.mouse.move(w - 200, Math.floor(h / 2));
  for (let i = 0; i < 2; i++) { await page.mouse.wheel(0, 350); await page.waitForTimeout(150); }
  await page.waitForTimeout(600);
  const text = await page.evaluate(() => document.body.innerText);
  report.checks[`flagsVisible-${name}`] = text.includes('Feature flags (gradual rollout');
  report.checks[`allFlagKeys-${name}`] = ['ai-tools', 'passkey-unlock', 'sbom-view'].every((k) => text.includes(k));
  report.checks[`bucketShown-${name}`] = /bucket: \d+/.test(text);
  report.checks[`hOverflow-${name}`] = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.screenshot({ path: `${OUT}/owner-flags-${name}.png` });

  if (name === '1280') {
    // Kill switch sbom-view locally -> SBOM section must hide instantly.
    await page.evaluate(() => {
      const sel = document.querySelector('select[aria-label="Rollout sbom-view"]');
      const li = sel?.closest('li');
      const toggle = li?.querySelector('button[role="switch"], input[type="checkbox"], button');
      // Toggle component: click the switch control inside this flag row.
      const switches = li ? [...li.querySelectorAll('button')] : [];
      (switches[switches.length - 1] || toggle)?.click();
    });
    await page.waitForTimeout(600);
    const after = await page.evaluate(() => document.body.innerText);
    report.checks.killSwitchHidesSbom = after.includes('SBOM view feature flag (sbom-view) se band hai');
    report.checks.killBadge = after.includes('KILL SWITCH ON');
    await page.screenshot({ path: `${OUT}/owner-flags-kill-1280.png` });
    // Restore: clear local overrides.
    await clickText(page, 'Local tabdeeliyan saaf karo');
    await page.waitForTimeout(600);
    const restored = await page.evaluate(() => document.body.innerText);
    report.checks.restoreAfterClear = !restored.includes('SBOM view feature flag (sbom-view) se band hai');
  }
  await ctx.close();
}

fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
