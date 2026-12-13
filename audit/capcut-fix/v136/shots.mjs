#!/usr/bin/env node
/** Vexora v1.0.36 no-invention screenshots at 1920x1080.
 * Dev server http://127.0.0.1:5200/ — home, settings, login, plans,
 * export, audio, fonts. Checks the evidenced labels render and the
 * removed invented entries are absent; 0 page errors. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v136');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const fails = []; let checks = 0;
const check = (n, ok, d = '') => { checks++; console.log(`  ${ok ? 'PASS' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); if (!ok) fails.push(n); };
const text = (page) => page.evaluate(() => document.body.innerText);
const dismiss = async (page) => {
  for (let i = 0; i < 8; i++) {
    const agree = page.getByRole('button', { name: 'Agree and continue' });
    if (await agree.count()) { await agree.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    const ok = page.getByRole('button', { name: 'OK', exact: true });
    if (await ok.count()) { await ok.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    await page.waitForTimeout(300);
  }
};

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let pageErrors = 0;
const ctx = await browser.newContext({ viewport: { height: 1080, width: 1920 } });
await ctx.addInitScript(() => {
  for (const k of ['vidora.terms.v1', 'vidora.onboarding.v1', 'vidora.updates.v1', 'vidora.envcheck.v1']) {
    try { localStorage.setItem(k, '1'); } catch { /* ignore */ }
  }
});
const page = await ctx.newPage();
page.on('pageerror', (e) => { pageErrors++; console.log('PAGEERROR', e.message); });
await page.goto(URL);
await dismiss(page);
await page.waitForTimeout(900);
check('home renders', /Create project/.test(await text(page)));
await page.screenshot({ path: path.join(OUT, 'home.png') });

// Settings (evidenced tabs).
await page.getByRole('button', { name: 'Settings', exact: true }).first().click();
await page.waitForTimeout(700);
let t = await text(page);
check('settings tabs General/Draft/Performance/Version', ['General', 'Draft', 'Performance', 'Version'].every((x) => t.includes(x)));
const dlg = await page.evaluate(() => document.querySelector('[role="dialog"]')?.innerText ?? '');
check('settings no Project tab', !/\bProject\b/.test(dlg), dlg.slice(0, 120).replace(/\n/g, ' | '));
await page.screenshot({ path: path.join(OUT, 'settings.png') });
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// Login (official order, no Apple/phone).
await page.getByRole('button', { name: 'Sign in', exact: true }).first().click();
await page.waitForTimeout(700);
t = await text(page);
const order = ['Continue with Google', 'Continue with email', 'Continue with TikTok', 'Continue with Facebook', 'Use QR code'].map((x) => t.indexOf(x));
check('login order Google/email/TikTok/Facebook/QR', order.every((i) => i >= 0) && [...order].sort((a, b) => a - b).join() === order.join());
check('login no Apple/phone', !/Apple/.test(t) && !/phone/i.test(t));
await page.screenshot({ path: path.join(OUT, 'login.png') });

// Plans (official pricing).
await page.getByRole('button', { name: 'Plans', exact: true }).first().click();
await page.waitForTimeout(600);
t = await text(page);
check('plans official pricing', ['$0', '$19.99/month', '$79/month', '$12.49/month per seat'].every((x) => t.includes(x)));
await page.screenshot({ path: path.join(OUT, 'plans.png') });
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// Editor via Templates -> Use template.
await page.locator('button', { hasText: 'Templates' }).first().click();
await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length >= 20, { timeout: 20000 });
await page.locator('article[data-tpl]').first().hover();
await page.waitForTimeout(500);
await page.getByRole('button', { name: 'Use template' }).first().click();
await page.waitForTimeout(2500);
check('editor opens', /Export/.test(await text(page)));

// Export dialog (evidenced fields, no invented entries).
await page.getByRole('button', { name: 'Export', exact: true }).first().click();
await page.waitForTimeout(600);
t = await text(page);
check('export menu has no review/presentation/social', !/Share for review|Share as presentation|Share on social|Free Schedule/.test(t));
const menuExport = page.getByRole('menuitem', { name: 'Export', exact: true });
if (await menuExport.count()) { await menuExport.first().click(); await page.waitForTimeout(800); }
t = await text(page);
check('export fields', ['Resolution', 'Frame rate', 'Bit rate', 'Codec', 'Format', 'Export audio'].every((x) => t.includes(x)));
check('export no queue/.vidora/kinds', !/Export queue|\.vidora|More export kinds/.test(t));
await page.screenshot({ path: path.join(OUT, 'export.png') });
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
const closeExport = page.getByRole('button', { name: 'Close export' });
if (await closeExport.count()) { await closeExport.first().click().catch(() => {}); await page.waitForTimeout(400); }

// Audio tab.
await page.locator('button', { hasText: 'Audio' }).first().click();
await page.waitForTimeout(900);
t = await text(page);
check('audio Music/Sound effects', /Music/.test(t) && /Sound effects/.test(t));
check('audio no AI music/Tools sections', !/AI music|AI sound effects|Your imported audio/.test(t));
await page.screenshot({ path: path.join(OUT, 'audio.png') });

// Text tab fonts (flat list, Commercial Use, My Favorites).
await page.locator('button', { hasText: 'Text' }).first().click();
await page.waitForTimeout(900);
await page.evaluate(() => {
  const el = [...document.querySelectorAll('h3')].find((h) => h.textContent === 'Fonts');
  el?.scrollIntoView({ block: 'start' });
});
await page.waitForTimeout(500);
t = await text(page);
check('fonts Commercial Use + My Favorites', /Commercial Use/.test(t) && /My Favorites/.test(t));
await page.screenshot({ path: path.join(OUT, 'fonts.png') });

check('0 page errors', pageErrors === 0, `${pageErrors}`);
await browser.close();
console.log(`\n${checks - fails.length}/${checks} PASS${fails.length ? ' — FAILS: ' + fails.join(', ') : ''}`);
process.exit(fails.length ? 1 : 0);
