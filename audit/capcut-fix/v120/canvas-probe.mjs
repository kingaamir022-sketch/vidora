import { chromium } from 'playwright-core';
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.log('pageerror:', String(e)));
await page.goto('http://127.0.0.1:5200/');
for (let i = 0; i < 8; i++) {
  const agree = page.getByRole('button', { name: 'Agree and continue' });
  if (await agree.count()) { await agree.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
  const okBtn = page.getByRole('button', { name: 'OK', exact: true });
  if (await okBtn.count()) { await okBtn.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
  const splashClose = page.locator('[aria-label="Welcome to Vidora"] button', { hasText: 'Close' });
  if (await splashClose.count()) { await splashClose.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
  await page.waitForTimeout(300);
}
try { await page.getByText(/Loading\.\.\. \d+%/).first().waitFor({ state: 'detached', timeout: 4000 }); } catch {}
await page.getByRole('button', { name: 'Create new project' }).first().click();
await page.waitForTimeout(1500);
console.log(await page.evaluate(() => {
  const cv = document.querySelector('#vidora-export-canvas');
  if (!cv) return 'NO CANVAS';
  const r = cv.getBoundingClientRect();
  return { width: cv.width, height: cv.height, cssW: r.width, cssH: r.height };
}));
await browser.close();
