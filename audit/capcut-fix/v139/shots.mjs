#!/usr/bin/env node
/** Vexora v1.0.39 desktop-home-tour walk at 1920x1080.
 * Dev server http://127.0.0.1:5200/ — Home, Templates, Video Studio,
 * Design Studio, Create with AI (+flyout), Marketing tools, Library
 * (signed out), Spaces. 0 page errors expected. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v139');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const fails = []; let checks = 0;
const check = (n, ok, d = '') => { checks++; console.log(`  ${ok ? 'PASS' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); if (!ok) fails.push(n); };
const text = (page) => page.evaluate(() => document.body.innerText);
const shot = async (page, name) => { await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, name) }); console.log('shot', name); };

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
await page.waitForTimeout(1200);
let t = await text(page);
check('home banner + tiles', t.includes('Create project') && t.includes('AI video') && t.includes('AI remove'));
check('rail promo rotating card', t.includes('Vexora Audio') || t.includes('Vexora plugin'));
await shot(page, 'home.png');

// Templates
await page.getByRole('button', { name: /Templates/ }).first().click();
await page.waitForTimeout(900);
t = await text(page);
check('templates search + chips', t.includes('For you') && t.includes('Motivation'));
await shot(page, 'templates.png');

// Video Studio (rail)
await page.getByRole('button', { name: /Video Studio/ }).first().click();
await page.waitForTimeout(900);
t = await text(page);
check('video studio headline', t.includes('Direct your videos, all in one canvas.'));
check('video studio chips', t.includes('Try Vexora Video 2.5') && t.includes('TikTok trends'));
await shot(page, 'video-studio.png');

// Design Studio via studio bar
await page.getByRole('button', { name: 'Design Studio', exact: true }).first().click();
await page.waitForTimeout(900);
t = await text(page);
check('design studio headline + chips', t.includes('Imagine it. Design it.') && t.includes('Vexora Banana Pro'));
await shot(page, 'design-studio.png');

// Create with AI via studio bar Create
await page.getByRole('button', { name: 'Create', exact: true }).first().click();
await page.waitForTimeout(900);
t = await text(page);
check('create headline + menu', t.includes('Create anything you imagine') && t.includes('All studios') && t.includes('MCP & CLI'));
check('create tabs + model', t.includes('3D Model') && t.includes('Vexora Seed 2.0 Lite'));
await shot(page, 'create-ai.png');
// Hover flyout: AI Video
const aiVideo = page.getByRole('button', { name: /AI Video/ }).first();
await aiVideo.hover();
await page.waitForTimeout(600);
t = await text(page);
check('ai video flyout tools', t.includes('Clay renderer') && t.includes('Video dubbing'));
await shot(page, 'create-ai-flyout.png');

// Back home, Marketing tools (rail, under More tools)
await page.getByRole('button', { name: 'Back to Home' }).click();
await page.waitForTimeout(700);
await page.getByRole('button', { name: /Marketing tools/ }).first().click();
await page.waitForTimeout(900);
t = await text(page);
check('marketing page', t.includes('Vexora Marketing AI') && t.includes('Anything to Video') && t.includes('Start for free'));
await shot(page, 'marketing.png');

// Library signed out
await page.getByRole('button', { name: /Library/ }).first().click();
await page.waitForTimeout(800);
t = await text(page);
check('library signed-out state', t.includes('Your AI-generated assets and elements live here. Sign in to manage and reuse them.'));
await shot(page, 'library.png');

// Spaces + expandable rail
await page.getByRole('button', { name: 'Expand Spaces' }).click();
await page.waitForTimeout(400);
t = await text(page);
check('spaces expandable', t.includes('Invite member') && t.includes('Create or join'));
await page.getByRole('button', { name: /Spaces/ }).first().click();
await page.waitForTimeout(900);
t = await text(page);
check('spaces header + folders', t.includes('My space') && t.includes('Auto upload') && t.includes('Brand kit'));
await shot(page, 'spaces.png');

check('0 page errors', pageErrors === 0, `${pageErrors}`);
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ' — FAILS: ' + fails.join(', ') : ''}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
