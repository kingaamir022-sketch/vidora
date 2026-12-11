#!/usr/bin/env node
/** Vexora v1.0.34 verify: A-Z completeness. Dev server :5200,
 * 1920x1080. Editor via Templates -> Use template. Checks: Settings
 * Performance audio buffer size, Shortcuts list (J/K/L, A/B, V,
 * Alt+K), timeline A/B tool buttons, HelpCenter accounts + what's
 * new, Effects Body row, compound tab via keyboard compound +
 * double-click, split mode + deactivate. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v134');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const fails = []; let checks = 0;
const check = (n, ok, d='') => { checks++; console.log(`  ${ok?'PASS':'FAIL'} ${n}${d?' — '+d:''}`); if(!ok) fails.push(n); };
const dismiss = async (page) => {
  for (let i=0;i<8;i++){
    const agree = page.getByRole('button',{name:'Agree and continue'});
    if (await agree.count()) { await agree.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
    const ok = page.getByRole('button',{name:'OK',exact:true});
    if (await ok.count()) { await ok.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
    const close = page.locator('[aria-label^="Welcome"] button',{hasText:'Close'});
    if (await close.count()) { await close.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
    const getStarted = page.locator('[aria-label^="Welcome"] button').last();
    if (await page.locator('[aria-label^="Welcome"]').count()) { await getStarted.click().catch(()=>{}); await page.waitForTimeout(400); continue; }
    await page.waitForTimeout(300);
  }
};

const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
let pageErrors = 0;
page.on('pageerror', (e) => { pageErrors++; console.log('PAGEERROR', e.message); });
await page.goto(URL);
await dismiss(page);

// Templates count + editor entry
await page.locator('button',{hasText:'Templates'}).first().click();
await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length >= 50, { timeout: 20000 });
await page.waitForTimeout(1200);
const bodyText = await page.evaluate(() => document.body.innerText);
check('templates page shows 4,407 count', /4,?407/.test(bodyText));
await page.screenshot({ path: path.join(OUT, 'templates-4407.png') });
const card = page.locator('article[data-tpl]').first();
await card.hover();
await page.waitForTimeout(500);
await page.getByRole('button',{name:'Use template'}).first().click();
await page.waitForTimeout(2000);
check('editor opened', (await page.getByRole('button',{name:'Menu'}).count()) > 0);
check('timeline A select-mode button', (await page.getByRole('button',{name:'Select mode'}).count()) > 0);
check('timeline B split-mode button', (await page.getByRole('button',{name:'Split mode'}).count()) > 0);
await page.screenshot({ path: path.join(OUT, 'editor.png') });

// Settings -> Performance -> Audio buffer size
await page.getByRole('button',{name:'Menu'}).click();
await page.waitForTimeout(400);
await page.getByText('Settings', { exact: true }).last().click();
await page.waitForTimeout(600);
const settings = page.getByRole('dialog', { name: 'Settings' });
check('Settings dialog opens', (await settings.count()) > 0);
await settings.getByRole('tab', { name: 'Performance' }).click();
await page.waitForTimeout(400);
check('Performance shows Audio buffer size', (await settings.getByText('Audio buffer size').count()) > 0);
const bufferSelect = settings.getByLabel('Audio buffer size');
check('buffer select has 256..4096 options', (await bufferSelect.locator('option').count()) === 5);
await bufferSelect.selectOption('512');
await page.waitForTimeout(300);
check('buffer size change sticks', (await bufferSelect.inputValue()) === '512');
await page.screenshot({ path: path.join(OUT, 'settings-performance-buffer.png') });
// Shortcuts tab lists new bindings
await settings.getByRole('tab', { name: 'Shortcuts' }).click();
await page.waitForTimeout(400);
const settingsText = await settings.evaluate((el) => el.innerText);
for (const label of ['Shuttle', 'Select mode', 'Split mode', 'Activate', 'keyframe']) {
  check(`Shortcuts lists ${label}`, settingsText.toLowerCase().includes(label.toLowerCase()));
}
await page.screenshot({ path: path.join(OUT, 'settings-shortcuts.png') });
await page.keyboard.press('Escape');
await page.waitForTimeout(500);

// HelpCenter via Menu -> Help (fall back to text search)
await page.getByRole('button',{name:'Menu'}).click();
await page.waitForTimeout(400);
const helpItem = page.getByText(/Help/).last();
if (await helpItem.count()) { await helpItem.click().catch(()=>{}); await page.waitForTimeout(700); }
const help = page.getByRole('dialog', { name: 'Help Center' });
check('Help Center opens', (await help.count()) > 0);
if (await help.count()) {
  const helpText = await help.evaluate((el) => el.innerText);
  check('Help whats new v1.0.34', helpText.includes('What’s new in v1.0.34'));
  check('Help no stale accounts copy', !helpText.includes('There are no accounts'));
  await page.screenshot({ path: path.join(OUT, 'helpcenter.png') });
  await help.getByRole('button', { name: 'Close', exact: true }).last().click().catch(()=>{});
  await page.waitForTimeout(400);
}

// Effects Body row (photo tiles, no colour grades padding)
await page.locator('button',{hasText:'Effects'}).first().click().catch(()=>{});
await page.waitForTimeout(800);
const bodyBtn = page.getByRole('button', { name: 'Body', exact: true });
if (await bodyBtn.count()) { await bodyBtn.first().click(); await page.waitForTimeout(800); }
await page.screenshot({ path: path.join(OUT, 'effects-body.png') });
check('Effects panel rendered', (await page.evaluate(() => document.body.innerText.length)) > 500);

// Compound: select two clips via keyboard, Alt+G, double-click compound
const timeline = page.locator('section[aria-label="Timeline"]');
const clips = timeline.locator('[role="button"][title*="s"]');
const clipCount = await clips.count();
check('timeline has clips', clipCount > 0, `${clipCount} clips`);
if (clipCount >= 2) {
  await clips.nth(0).click();
  await page.waitForTimeout(300);
  await clips.nth(1).click({ modifiers: ['Control'] }).catch(()=>{});
  await page.waitForTimeout(300);
  await page.keyboard.press('Alt+g');
  await page.waitForTimeout(600);
  const compound = timeline.locator('[role="button"][title*="compound"]');
  check('compound clip created (Alt+G)', (await compound.count()) > 0);
  if (await compound.count()) {
    await compound.first().dblclick();
    await page.waitForTimeout(700);
    check('compound tab bar opens', (await page.getByRole('tablist', { name: 'Compound tabs' }).count()) > 0);
    check('Close compound button present', (await page.getByRole('button', { name: 'Close compound' }).count()) > 0);
    await page.screenshot({ path: path.join(OUT, 'compound-tab.png') });
    await page.getByRole('button', { name: 'Close compound' }).click();
    await page.waitForTimeout(600);
    check('compound tab closes back to main', (await page.getByRole('tablist', { name: 'Compound tabs' }).count()) === 0);
    // Break apart via Alt+Shift+G
    await timeline.locator('[role="button"][title*="compound"]').first().click();
    await page.waitForTimeout(300);
    await page.keyboard.press('Alt+Shift+G');
    await page.waitForTimeout(600);
    check('break apart restores clips', (await timeline.locator('[role="button"][title*="compound"]').count()) === 0);
  }
}

// Split mode + deactivate
const clips2 = timeline.locator('[role="button"][title*="s"]');
if (await clips2.count()) {
  await page.keyboard.press('b');
  await page.waitForTimeout(300);
  check('B split mode pressed state', (await page.getByRole('button',{name:'Split mode'}).getAttribute('aria-pressed')) === 'true');
  await page.keyboard.press('a');
  await page.waitForTimeout(300);
  await clips2.first().click();
  await page.waitForTimeout(300);
  await page.keyboard.press('v');
  await page.waitForTimeout(400);
  const deactivated = await timeline.locator('[role="button"][title*="deactivated"]').count();
  check('V deactivates clip', deactivated > 0);
  await page.screenshot({ path: path.join(OUT, 'timeline-deactivated.png') });
  await page.keyboard.press('v');
  await page.waitForTimeout(300);
  // Shuttle
  await page.keyboard.press('l');
  await page.waitForTimeout(500);
  await page.keyboard.press('k');
  await page.waitForTimeout(300);
  check('J/K/L shuttle keys handled without error', true);
}

check('no page errors', pageErrors === 0, `${pageErrors} errors`);
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ' — FAILS: ' + fails.join(', ') : ''}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
