#!/usr/bin/env node
/** Debug 2: does setInputFiles actually populate the import input, and does
 *  the change handler run? Also tries the in-page DataTransfer route. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
async function dismissDialogs(page) {
  for (let i = 0; i < 8; i++) {
    const agree = page.getByRole('button', { name: 'Agree and continue' });
    if (await agree.count()) { await agree.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    const okBtn = page.getByRole('button', { name: 'OK', exact: true });
    if (await okBtn.count()) { await okBtn.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    const splashClose = page.locator('[aria-label="Welcome to Vidora"] button', { hasText: 'Close' });
    if (await splashClose.count()) { await splashClose.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    await page.waitForTimeout(400);
  }
}
const browser = await chromium.launch({ executablePath: EXE });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR:', String(e).slice(0, 300)));
await page.goto(URL);
await dismissDialogs(page);
await page.waitForTimeout(500);
await page.getByRole('button', { name: 'Create new project' }).first().click();
await page.waitForTimeout(800);
await dismissDialogs(page);
await page.waitForTimeout(500);
const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Media' });
await tab.first().click();
await page.waitForTimeout(700);
const input = page.locator('.panel-content input[type="file"]').first();
await input.setInputFiles('/tmp/test-square.mp4');
const filesLen = await page.evaluate(() => document.querySelector('.panel-content input[type="file"]').files.length);
console.log('input.files.length after setInputFiles:', filesLen);
await page.waitForTimeout(2000);
console.log('body mentions test-square after 2s:', await page.evaluate(() => document.body.innerText.includes('test-square')));
// In-page DataTransfer route: fetch the file from the dev server.
fs.copyFileSync('/tmp/test-square.mp4', '/home/hatch/workspace/vidora/public/test-square-probe.mp4');
const dtResult = await page.evaluate(async () => {
  const res = await fetch('/test-square-probe.mp4');
  const blob = await res.blob();
  const file = new File([blob], 'test-square.mp4', { type: 'video/mp4' });
  const dt = new DataTransfer();
  dt.items.add(file);
  const input = document.querySelector('.panel-content input[type="file"]');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return { size: file.size, type: file.type };
});
console.log('DataTransfer route:', JSON.stringify(dtResult));
await page.waitForTimeout(6000);
console.log('body mentions test-square after DataTransfer:', await page.evaluate(() => document.body.innerText.includes('test-square')));
await page.screenshot({ path: '/tmp/debug-import2.png' });
await browser.close();
fs.unlinkSync('/home/hatch/workspace/vidora/public/test-square-probe.mp4');
