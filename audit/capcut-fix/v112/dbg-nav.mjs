import { chromium } from 'playwright-core';
const exe = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('http://127.0.0.1:5200/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const state = async (label) => {
  const info = await page.evaluate(() => ({
    url: location.href,
    bodyStart: document.body.innerText.slice(0, 120).replace(/\n/g, ' | '),
    buttons: [...document.querySelectorAll('button')].map(b => (b.textContent||'').trim().slice(0,30)).filter(Boolean).slice(0, 25),
  }));
  console.log('---', label, JSON.stringify(info, null, 1));
};
await state('initial');
// dismiss dialogs
for (const name of ['Agree and continue', 'OK', 'Got it']) {
  const b = page.getByRole('button', { name }).first();
  if (await b.count()) { await b.click().catch(()=>{}); await page.waitForTimeout(400); }
}
await state('after dismiss');
const homeBtn = page.getByRole('button', { name: 'Home', exact: true });
console.log('homeBtn count:', await homeBtn.count());
if (await homeBtn.count()) { await homeBtn.first().click(); await page.waitForTimeout(800); }
await state('after Home click');
const create = page.getByRole('button', { name: 'Create project' });
console.log('create count:', await create.count());
if (await create.count()) { await create.first().click(); await page.waitForTimeout(1500); }
await state('after Create click');
console.log('tablist:', await page.locator('div[role="tablist"][aria-label="Editor tools"]').count());
await browser.close();
