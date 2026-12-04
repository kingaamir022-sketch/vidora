#!/usr/bin/env node
/** Debug 3: instrument the import input — native change listener + Importing
 *  button state + localStorage autosave — to find where the import dies. */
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
await page.evaluate(() => {
  window.__changeFires = 0;
  const input = document.querySelector('.panel-content input[type="file"]');
  input.addEventListener('change', () => { window.__changeFires++; });
  input.addEventListener('input', () => { window.__inputFires = (window.__inputFires || 0) + 1; });
});
const input = page.locator('.panel-content input[type="file"]').first();
await input.setInputFiles('/tmp/test-square.mp4');
const snap1 = await page.evaluate(() => ({
  filesLen: document.querySelector('.panel-content input[type="file"]').files.length,
  changeFires: window.__changeFires,
  inputFires: window.__inputFires || 0,
  importBtn: (document.querySelector('[aria-label="Import media"]')?.textContent || '').trim().slice(0, 40),
}));
console.log('right after setInputFiles:', JSON.stringify(snap1));
await page.waitForTimeout(1500);
const snap2 = await page.evaluate(() => ({
  changeFires: window.__changeFires,
  importBtn: (document.querySelector('[aria-label="Import media"]')?.textContent || '').trim().slice(0, 40),
  bodyHas: document.body.innerText.includes('test-square'),
}));
console.log('after 1.5s:', JSON.stringify(snap2));
await page.waitForTimeout(7000);
const snap3 = await page.evaluate(() => {
  const keys = Object.keys(localStorage).filter((k) => k.startsWith('vidora.autosave.'));
  const saved = keys.map((k) => localStorage.getItem(k) || '').join(' ');
  return {
    changeFires: window.__changeFires,
    bodyHas: document.body.innerText.includes('test-square'),
    autosaveHas: saved.includes('test-square'),
    autosaveKeys: keys,
  };
});
console.log('after 8.5s:', JSON.stringify(snap3));
await browser.close();
