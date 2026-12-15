// v1.0.44 profile: Home TTI, long tasks, Help Center open latency.
import { chromium } from 'playwright-core';
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const out = process.argv[2] || 'audit/v144';
import fs from 'node:fs';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  for (const k of ['vidora.terms.v1','vidora.updates.v1','vidora.onboarding.v1','vidora.envcheck.v1']) localStorage.setItem(k, '1');
  window.__long = [];
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] }); } catch {}
});
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${process.env.PORT || '5200'}/`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(500);
const homeVisible = await page.evaluate(() => document.body.innerText.slice(0, 200));
const tti = Date.now() - t0;
await page.waitForTimeout(3000);
const long = await page.evaluate(() => window.__long);
await page.screenshot({ path: `${out}/home.png` });
// Help Center: click ? / Help if present
await page.locator('text=Agree and continue').click().catch(() => {});
await page.locator('[aria-label="Close account dialog"]').click().catch(() => {});
await page.waitForTimeout(400);
const t1 = Date.now();
const help = page.locator('text=Help Center').first();
let helpMs = null;
const btns = page.locator('button');
const n = await btns.count();
for (let i = 0; i < n; i++) {
  const label = (await btns.nth(i).getAttribute('aria-label')) || (await btns.nth(i).innerText().catch(() => ''));
  if (/help/i.test(label || '')) { await btns.nth(i).click(); break; }
}
try { await help.waitFor({ timeout: 5000 }); helpMs = Date.now() - t1; } catch {}
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/help-center.png` });
const status = await page.locator('[data-testid="updates-status"]').innerText().catch(() => 'n/a');
console.log(JSON.stringify({ ttiMs: tti, longTasks: long, longTaskTotalMs: long.reduce((a, b) => a + b, 0), helpOpenMs: helpMs, updatesStatus: status, homeStart: homeVisible.replace(/\n/g, ' | ').slice(0, 120) }, null, 1));
await browser.close();
