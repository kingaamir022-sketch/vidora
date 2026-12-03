#!/usr/bin/env node
/** v17 probe 2: Templates hover popup + Pro chip (correct selectors). */
import { chromium } from 'playwright-core';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v114', 'v17probe');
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
async function waitForLoad(page) {
  try { await page.getByText(/Loading\.\.\. \d+%/, { exact: false }).first().waitFor({ state: 'detached', timeout: 4000 }); } catch { /* gone */ }
  await page.waitForTimeout(300);
}

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1792, height: 1008 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(URL);
await dismissDialogs(page);
await waitForLoad(page);
await page.locator('aside').getByRole('button', { name: 'Templates' }).first().click();
await page.waitForTimeout(1000);
await waitForLoad(page);

// Hover the first card
const card = page.locator('article[data-tpl]').first();
console.log('cards:', await page.locator('article[data-tpl]').count());
await card.hover();
await page.waitForTimeout(700);
const popup = page.locator('article[data-tpl] div', { hasText: 'Use template' }).first();
console.log('Use template buttons visible:', await page.getByRole('button', { name: 'Use template', exact: true }).count());
console.log('Edit more buttons visible:', await page.getByRole('button', { name: 'Edit more', exact: true }).count());
console.log('Pro badge in popup:', await page.getByText('◆ Pro').count());
const geo = await page.evaluate(() => {
  const art = document.querySelector('article[data-tpl]');
  const pop = art?.querySelector(':scope > div:last-child');
  if (!art || !pop) return null;
  const a = art.getBoundingClientRect();
  const p = pop.getBoundingClientRect();
  const img = art.querySelector(':scope > div.relative');
  const c = img?.getBoundingClientRect();
  return { card: { x: a.x, y: a.y, w: a.width, h: a.height }, cardImg: c ? { x: c.x, y: c.y, w: c.width, h: c.height } : null, popup: { x: p.x, y: p.y, w: p.width, h: p.height }, ratio: c ? p.width / c.width : null, centredY: c ? Math.round((p.y + p.height / 2) - (c.y + c.height / 2)) : null };
});
console.log('popup geometry:', JSON.stringify(geo));
await page.screenshot({ path: path.join(OUT, 'templates-hover2.png') });

// Pro chip (role=tab)
const proTab = page.getByRole('tab', { name: 'Pro', exact: true }).first();
console.log('Pro tab found:', await proTab.count());
await proTab.click();
await page.waitForTimeout(300);
console.log('loading pill right after Pro click:', await page.getByText('Loading…').count());
await page.waitForTimeout(1200);
const afterCards = await page.locator('article[data-tpl]').count();
const afterTitles = await page.evaluate(() => [...document.querySelectorAll('article[data-tpl] p')].map((p) => p.textContent.trim()).slice(0, 12));
console.log('cards after Pro click:', afterCards, 'titles:', JSON.stringify(afterTitles));
await page.screenshot({ path: path.join(OUT, 'templates-pro2.png') });

// "For you" back
await page.getByRole('tab', { name: 'For you', exact: true }).first().click();
await page.waitForTimeout(900);
console.log('cards after For you click:', await page.locator('article[data-tpl]').count());

// Video Studio Skills button: click it, see where it goes
await page.locator('aside').getByRole('button', { name: 'Video Studio' }).first().click();
await page.waitForTimeout(900);
await waitForLoad(page);
const skillsBtn = page.getByRole('button', { name: '📖 Skills' }).first();
console.log('Video Studio Skills button found:', await skillsBtn.count());
const beforeUrl = page.url();
await skillsBtn.click().catch((e) => console.log('Skills click error:', String(e).slice(0, 120)));
await page.waitForTimeout(800);
const afterText = await page.evaluate(() => (document.querySelector('main') || document.body).innerText.slice(0, 300));
console.log('after Skills click, page starts with:', JSON.stringify(afterText.replace(/\n/g, ' | ')));

console.log('page errors:', errors.length, errors.slice(0, 2).join(' | '));
await browser.close();
console.log('PROBE2 DONE');
