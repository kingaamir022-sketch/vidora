#!/usr/bin/env node
/** Vexora v1.0.27 verify: realistic template videos + owner
 *  templates + Use template opens editor. Dev server :5200, 1920x1080. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v128');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const fails = []; let checks = 0;
const check = (n, ok, d='') => { checks++; console.log(`  ${ok?'PASS':'FAIL'} ${n}${d?' — '+d:''}`); if(!ok) fails.push(n); };
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(URL);
for (let i=0;i<8;i++){
  const agree = page.getByRole('button',{name:'Agree and continue'});
  if (await agree.count()) { await agree.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
  const ok = page.getByRole('button',{name:'OK',exact:true});
  if (await ok.count()) { await ok.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
  const close = page.locator('[aria-label^="Welcome"] button',{hasText:'Close'});
  if (await close.count()) { await close.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
  await page.waitForTimeout(300);
}
await page.locator('button',{hasText:'Templates'}).first().click();
await page.waitForTimeout(1600);
const previews = page.locator('[data-template-preview="animated-video"]');
check('animated template previews present', (await previews.count()) >= 5, `${await previews.count()} cards`);
check('owner credit visible', (await page.getByText('@Muhammad Aamir').count()) > 0);
await page.screenshot({ path: path.join(OUT,'templates-frame-1.png') });
const px1 = await previews.first().screenshot();
await page.waitForTimeout(2200);
await page.screenshot({ path: path.join(OUT,'templates-frame-2.png') });
const px2 = await previews.first().screenshot();
check('preview animates between frames', !px1.equals(px2), `${px1.length} vs ${px2.length} bytes`);
fs.writeFileSync(path.join(OUT,'card-frame-1.png'), px1);
fs.writeFileSync(path.join(OUT,'card-frame-2.png'), px2);
// Close-up crops of the first cards for realism judging
const cardCount = Math.min(8, await previews.count());
for (let i=0;i<cardCount;i++){
  const buf = await previews.nth(i).screenshot();
  fs.writeFileSync(path.join(OUT,`card-closeup-${i+1}.png`), buf);
}
check('realistic preview marker', (await page.locator('[data-realistic-preview="true"]').count()) >= 5);
// Hover popup + Use template opens editor
const card = page.locator('article[data-tpl]').first();
await card.hover();
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(OUT,'templates-hover.png') });
check('hover Use template visible', (await page.getByRole('button',{name:'Use template'}).count()) > 0);
await page.getByRole('button',{name:'Use template'}).first().click();
await page.waitForTimeout(1800);
const mediaTab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]',{hasText:'Media'});
check('Use template opens editor', (await mediaTab.count()) > 0);
await page.screenshot({ path: path.join(OUT,'editor-after-use-template.png') });
await browser.close();
console.log(`v128 verify: ${checks-fails.length}/${checks} passed`);
if (fails.length) process.exit(1);
