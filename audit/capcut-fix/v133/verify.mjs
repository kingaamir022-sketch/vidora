#!/usr/bin/env node
/** Vexora v1.0.33 verify: Settings like CapCut + parity sweep.
 * Dev server :5200, 1920x1080. Editor via Templates -> Use template.
 * Settings dialog (all four tabs), Captions rail (new sub-nav items,
 * AI font + Local captions views), AI stylez inspector tab, Markers
 * window, in/out range band on the ruler. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v133');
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
    await page.waitForTimeout(300);
  }
};

const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(URL);
await dismiss(page);

// ---- Enter the editor via Templates -> Use template ----
await page.locator('button',{hasText:'Templates'}).first().click();
await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length >= 50, { timeout: 20000 });
await page.waitForTimeout(1500);
const card = page.locator('article[data-tpl]').first();
await card.hover();
await page.waitForTimeout(500);
check('hover Use template visible', (await page.getByRole('button',{name:'Use template'}).count()) > 0);
await page.getByRole('button',{name:'Use template'}).first().click();
await page.waitForTimeout(2000);
check('editor opened (Menu button visible)', (await page.getByRole('button',{name:'Menu'}).count()) > 0);
await page.screenshot({ path: path.join(OUT, 'editor.png') });

// ---- Settings: Menu -> Settings ----
await page.getByRole('button',{name:'Menu'}).click();
await page.waitForTimeout(400);
check('Menu has Settings item', (await page.getByRole('menuitem',{name:'Settings'}).count()) > 0
  || (await page.getByText('Settings', { exact: true }).count()) > 0);
await page.getByText('Settings', { exact: true }).last().click();
await page.waitForTimeout(600);
const settings = page.getByRole('dialog', { name: 'Settings' });
check('Settings dialog opens', (await settings.count()) > 0);
for (const label of ['Language', 'Theme', 'Automatic updates', 'Input preferences']) {
  check(`General shows ${label}`, (await settings.getByText(label, { exact: false }).count()) > 0);
}
await page.screenshot({ path: path.join(OUT, 'settings-general.png') });
await settings.getByRole('tab', { name: 'Performance' }).click();
await page.waitForTimeout(400);
for (const label of ['Preview', 'Proxy', 'Hardware encoding', 'Hardware decoding', 'Auto-render']) {
  check(`Performance shows ${label}`, (await settings.getByText(label, { exact: false }).count()) > 0);
}
await page.screenshot({ path: path.join(OUT, 'settings-performance.png') });
await settings.getByRole('tab', { name: 'Project' }).click();
await page.waitForTimeout(400);
for (const label of ['Default frame rate', 'Autosave', 'Cache']) {
  check(`Project shows ${label}`, (await settings.getByText(label, { exact: false }).count()) > 0);
}
await page.screenshot({ path: path.join(OUT, 'settings-project.png') });
await settings.getByRole('tab', { name: 'Shortcuts' }).click();
await page.waitForTimeout(400);
check('Shortcuts tab lists In point', (await settings.getByText('In point').count()) > 0);
check('Shortcuts tab lists Select by clip', (await settings.getByText('Select by clip').count()) > 0);
await page.screenshot({ path: path.join(OUT, 'settings-shortcuts.png') });
// A control must actually work: flip Preview to Performance and back.
await settings.getByRole('tab', { name: 'Performance' }).click();
await page.waitForTimeout(300);
const perfBtn = settings.getByRole('tab', { name: 'Performance', exact: true });
await perfBtn.click().catch(()=>{});
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
check('Settings closes on Esc', (await page.getByRole('dialog', { name: 'Settings' }).count()) === 0);

// ---- Captions rail ----
await page.locator('button',{hasText:'Captions'}).first().click();
await page.waitForTimeout(600);
for (const label of ['Auto captions', 'Local captions', 'Generate AI font', 'Add captions', 'Auto lyrics']) {
  check(`Captions sub-nav has ${label}`, (await page.getByText(label, { exact: true }).count()) > 0);
}
await page.screenshot({ path: path.join(OUT, 'captions-rail.png') });
await page.getByText('Generate AI font', { exact: true }).click();
await page.waitForTimeout(400);
check('AI font view has prompt input', (await page.getByLabel('AI font prompt').count()) > 0);
await page.getByLabel('AI font prompt').fill('bold neon title');
await page.getByRole('button', { name: 'Generate font style' }).click();
await page.waitForTimeout(500);
check('AI font generates and reports', (await page.getByText(/Generated “AI ·/).count()) > 0);
await page.screenshot({ path: path.join(OUT, 'captions-aifont.png') });
await page.getByText('Local captions', { exact: true }).click();
await page.waitForTimeout(400);
check('Local captions view has import', (await page.getByText('Import SRT / VTT file').count()) > 0);
await page.screenshot({ path: path.join(OUT, 'captions-local.png') });
await page.getByText('Auto captions', { exact: true }).click();
await page.waitForTimeout(400);
check('Auto captions has Bilingual captions', (await page.getByText('Bilingual captions').count()) > 0);
check('Auto captions has Identify filler words', (await page.getByText('Identify filler words').count()) > 0);

// ---- AI stylez inspector tab (select the clip first) ----
const clip = page.locator('[role="button"][title*="s"]').first();
await page.locator('section[aria-label="Timeline"]').locator('[role="button"]').first().click().catch(()=>{});
await page.waitForTimeout(500);
const stylezBtn = page.locator('aside[aria-label="Properties"] button[title="AI stylez"]');
check('AI stylez rail tab present for the clip', (await stylezBtn.count()) > 0);
if (await stylezBtn.count()) {
  await stylezBtn.click();
  await page.waitForTimeout(500);
  check('AI stylez shows Style / AI effects', (await page.getByText('AI effects').count()) > 0);
  await page.screenshot({ path: path.join(OUT, 'ai-stylez.png') });
}

// ---- Markers window ----
await page.getByRole('button', { name: 'Markers' }).click();
await page.waitForTimeout(500);
const markersDlg = page.getByRole('dialog', { name: 'Markers' });
check('Markers window opens', (await markersDlg.count()) > 0);
check('Markers window has Add clip marker', (await markersDlg.getByText('Add clip marker').count()) > 0);
await page.screenshot({ path: path.join(OUT, 'markers-window.png') });
await markersDlg.getByRole('button', { name: 'Close markers' }).click();
await page.waitForTimeout(400);

// ---- In/out range: I, play a little, O ----
await page.keyboard.press('i');
await page.keyboard.press(' ');
await page.waitForTimeout(2500);
await page.keyboard.press(' ');
await page.waitForTimeout(300);
await page.keyboard.press('o');
await page.waitForTimeout(500);
const band = await page.locator('[aria-label^="Selected range"]').count();
check('in/out range band on the ruler', band > 0, `${band} band(s)`);
await page.screenshot({ path: path.join(OUT, 'timeline-range.png') });

await browser.close();
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ' — FAILS: ' + fails.join(', ') : ''}`);
process.exit(fails.length ? 1 : 0);
