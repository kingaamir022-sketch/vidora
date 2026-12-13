#!/usr/bin/env node
/** Vexora v1.0.37 video-evidence screenshots at 1920x1080.
 * Dev server http://127.0.0.1:5200/ — home (6 AI tiles + suite),
 * editor empty (Details + Import card), imported clip previewing
 * ("Previewing — video"), clip added (inspector tabs), export
 * (AV1 + 8K options). 0 page errors expected. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v137');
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
let t = await text(page);
check('home Create project banner', t.includes('Create project'));
for (const s of ['AI video', 'Set ideas into motion', 'AI image', 'Extend video', 'AI edit', 'Enhance quality', 'AI remove', 'AI-powered creative suite', 'Video generation', 'Create sounds, voiceovers, dubbing, and more.']) {
  check(`home shows "${s}"`, t.includes(s));
}
check('home no CapCut model names', !t.includes('HappyWan') && !t.includes('Seedance'));
await page.screenshot({ path: path.join(OUT, 'home.png') });

// Editor: create project.
await page.getByRole('button', { name: /Create project/ }).first().click();
await page.waitForTimeout(1200);
await dismiss(page);
t = await text(page);
for (const s of ['Details', 'Imported media:', 'Stay in original location', 'Arrange layers', 'Turned on', 'Proxy:', 'Turned off', 'Aspect ratio:', 'Original', 'Resolution:', 'Adapted', 'Modify', 'Unlock for -', 'Drag and drop videos, photos, and audio files here', 'No media? Create with these tools', 'Generate', 'AI avatars', 'Record', 'Player-Timeline 01', 'Drag material here and start to create']) {
  check(`editor shows "${s}"`, t.includes(s));
}
check('editor no superseded wording', !t.includes('Free layer') && !t.includes('Import material'));
await page.screenshot({ path: path.join(OUT, 'editor-empty.png') });

// Import a clip -> previewing state.
const fileInput = page.locator('input[type="file"][accept*="video"]').first();
await fileInput.setInputFiles('/tmp/v137-clip.mp4');
await page.waitForTimeout(2500);
t = await text(page);
check('previewing header', t.includes('Previewing — video'));
check('media header All + Import/Record', t.includes('All') && t.includes('Import') && t.includes('Record'));
check('auto saved wording', /Auto saved: \d{2}:\d{2}:\d{2}/.test(t));
await page.screenshot({ path: path.join(OUT, 'editor-previewing.png') });

// Add via + button -> inspector.
await page.getByRole('button', { name: /Add .* to timeline/ }).first().click();
await page.waitForTimeout(1200);
t = await text(page);
check('header back to Player-Timeline 01', t.includes('Player-Timeline 01') && !t.includes('Previewing —'));
check('Added badge', t.includes('Added'));
for (const s of ['Video', 'Audio', 'Speed', 'Animation', 'Adjust', 'Basic', 'Remove BG', 'Mask', 'Retouch', 'Uniform scale']) {
  check(`inspector shows "${s}"`, t.includes(s));
}
await page.screenshot({ path: path.join(OUT, 'editor-added.png') });

// Export dialog: AV1 + 8K options present.
await page.getByRole('button', { name: 'Export', exact: true }).first().click();
await page.waitForTimeout(600);
// Export menu -> Export item opens the dialog.
const menuItem = page.getByRole('menuitem', { name: 'Export', exact: true });
if (await menuItem.count()) { await menuItem.first().click(); await page.waitForTimeout(900); }
t = await text(page);
check('export shows AV1 + 8K', t.includes('AV1') && t.includes('8K'));
await page.screenshot({ path: path.join(OUT, 'export.png') });

check('0 page errors', pageErrors === 0, `${pageErrors} errors`);
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ' — FAILS: ' + fails.join(', ') : ''}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
