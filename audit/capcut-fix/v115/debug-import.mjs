#!/usr/bin/env node
/** Debug: why does the file import not land in the repro probe? */
import { chromium } from 'playwright-core';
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
page.on('pageerror', (e) => console.log('PAGEERROR:', String(e).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE-ERROR:', m.text().slice(0, 200)); });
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
const inputs = await page.evaluate(() => [...document.querySelectorAll('input[type="file"]')].map((el, i) => ({
  i, accept: el.accept, cls: el.className, inPanel: !!el.closest('.panel-content'),
  visible: el.offsetParent !== null,
})));
console.log('file inputs:', JSON.stringify(inputs, null, 1));
const panelInput = page.locator('.panel-content input[type="file"]').first();
console.log('panel input count:', await panelInput.count());
await panelInput.setInputFiles('/tmp/test-square.mp4');
console.log('set files done, waiting 6s…');
await page.waitForTimeout(6000);
const bodyHas = await page.evaluate(() => document.body.innerText.includes('test-square'));
console.log('body mentions test-square:', bodyHas);
const panelText = await page.locator('.panel-content').first().innerText().catch(() => '(no panel)');
console.log('PANEL TEXT:\n', panelText.slice(0, 900));
await page.screenshot({ path: '/tmp/debug-import.png' });
await browser.close();
