// v1.0.44 verification: fake updater bridge, exercise every Updates
// state in the running app incl. double-click guard + reopen persistence.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const out = 'audit/v144';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  for (const k of ['vidora.terms.v1', 'vidora.updates.v1', 'vidora.onboarding.v1', 'vidora.envcheck.v1']) localStorage.setItem(k, '1');
  window.__calls = { check: 0, download: 0, install: 0 };
  let cb = null;
  window.vidoraDesktop = {
    platform: 'win32', isDesktop: true,
    getVersion: async () => '1.0.44',
    updates: {
      check: async () => { window.__calls.check++; return { status: 'available', version: '1.0.45' }; },
      download: async () => {
        window.__calls.download++;
        for (const p of [25, 60, 100]) { await new Promise((r) => setTimeout(r, 700)); cb && cb({ type: 'progress', percent: p }); }
        cb && cb({ type: 'downloaded', version: '1.0.45' });
      },
      install: async () => { window.__calls.install++; await new Promise((r) => setTimeout(r, 1500)); },
      onEvent: (fn) => { cb = fn; return () => {}; },
    },
    window: { minimise() {}, maximise() {}, close() {} },
  };
});
await page.goto('http://127.0.0.1:5200/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/home.png` });
await page.locator('[aria-label="Help"]').first().click();
await page.locator('[data-testid="updates-section"]').waitFor();
await page.screenshot({ path: `${out}/help-idle.png` });
await page.locator('[data-testid="updates-check"]').click();
await page.locator('[data-testid="updates-download"]').waitFor();
await page.screenshot({ path: `${out}/help-available.png` });
// double-click Update Now fast
await page.locator('[data-testid="updates-download"]').dblclick();
await page.waitForTimeout(300);
const dlText = await page.locator('[data-testid="updates-downloading"]').innerText().catch(() => 'MISSING');
await page.screenshot({ path: `${out}/help-downloading.png` });
await page.locator('[data-testid="updates-install"]').waitFor({ timeout: 8000 });
await page.screenshot({ path: `${out}/help-downloaded.png` });
// close + reopen Help Center: downloaded state must persist
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
await page.locator('[aria-label="Help"]').first().click();
await page.locator('[data-testid="updates-section"]').waitFor();
const reopened = await page.locator('[data-testid="updates-status"]').innerText();
await page.screenshot({ path: `${out}/help-downloaded-reopened.png` });
// double-click Restart to install
await page.locator('[data-testid="updates-install"]').dblclick();
await page.waitForTimeout(400);
const instText = await page.locator('[data-testid="updates-installing"]').innerText().catch(() => 'MISSING');
await page.screenshot({ path: `${out}/help-installing.png` });
const calls = await page.evaluate(() => window.__calls);
console.log(JSON.stringify({ dlText, reopened, instText, calls }, null, 1));
// mobile home
const mp = await browser.newPage({ viewport: { width: 390, height: 844 } });
await mp.addInitScript(() => { for (const k of ['vidora.terms.v1', 'vidora.updates.v1', 'vidora.onboarding.v1', 'vidora.envcheck.v1']) localStorage.setItem(k, '1'); });
await mp.goto('http://127.0.0.1:5200/', { waitUntil: 'domcontentloaded' });
await mp.waitForTimeout(2500);
await mp.screenshot({ path: `${out}/mobile-home.png` });
await browser.close();
