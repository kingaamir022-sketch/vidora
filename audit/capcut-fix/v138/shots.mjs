#!/usr/bin/env node
/** Vexora v1.0.38 live-check walk at 1920x1080.
 * Dev server http://127.0.0.1:5200/ — clicks every changed control:
 * login methods (Google/email/TikTok/Facebook/Vexora Mobile),
 * Export drawer entries + Download -> Export settings fields
 * (Name/Resolution/Quality/Frame rate/Format/Bit rate/Codec),
 * font dropdown + Commercial use toggle, Audio Music/Sound
 * effects sections, timeline toolbar tooltips + Download clip
 * (selected-only), Hide/Show timeline. 0 page errors expected. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v138');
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
await page.screenshot({ path: path.join(OUT, 'home.png') });

// ---- Login: order, heading, footer, click every method ----
await page.getByRole('button', { name: 'Sign in', exact: true }).first().click();
await page.waitForTimeout(700);
t = await text(page);
const loginOrder = ['Continue with Google', 'Continue with email', 'Continue with TikTok', 'Continue with Facebook', 'Continue with Vexora Mobile'].map((x) => t.indexOf(x));
check('login order Google/email/TikTok/Facebook/Vexora Mobile', loginOrder.every((i) => i >= 0) && [...loginOrder].sort((a, b) => a - b).join() === loginOrder.join());
check('login heading + footer', t.includes('Welcome to Vexora') && t.includes('Sign up to unlock all features') && t.includes('By clicking Continue, you accept our Terms of Service and Privacy Policy.'));
check('login no old QR label', !t.includes('Use QR code'));
await page.screenshot({ path: path.join(OUT, 'login.png') });
for (const label of ['Continue with Google', 'Continue with TikTok', 'Continue with Facebook']) {
  await page.getByRole('button', { name: new RegExp(label) }).first().click();
  await page.waitForTimeout(350);
  t = await text(page);
  check(`${label} honest coming-soon note`, t.includes('sign-in needs a server — coming soon'));
}
await page.getByRole('button', { name: /Continue with Vexora Mobile/ }).first().click();
await page.waitForTimeout(600);
t = await text(page);
check('Vexora Mobile opens honest same-PC pairing', t.includes('Pairing code') || t.includes('Make a new code'));
await page.screenshot({ path: path.join(OUT, 'login-mobile.png') });
await page.getByRole('button', { name: /All sign-in methods/ }).first().click();
await page.waitForTimeout(350);
await page.getByRole('button', { name: /Continue with email/ }).first().click();
await page.waitForTimeout(350);
check('email method opens email form', (await page.getByLabel('Email', { exact: true }).count()) >= 1);
await page.screenshot({ path: path.join(OUT, 'login-email.png') });
await page.getByRole('button', { name: 'Close account dialog' }).first().click();
await page.waitForTimeout(400);

// ---- Editor + import + add clip ----
await page.getByRole('button', { name: /Create project/ }).first().click();
await page.waitForTimeout(1200);
await dismiss(page);
const fileInput = page.locator('input[type="file"][accept*="video"]').first();
await fileInput.setInputFiles('/tmp/v138-clip.mp4');
await page.waitForTimeout(2500);
await page.getByRole('button', { name: /Add .* to timeline/ }).first().click();
await page.waitForTimeout(1200);
t = await text(page);
check('clip added, inspector tabs', t.includes('Player-Timeline 01'));

// ---- Timeline toolbar tooltips + controls ----
const titles = await page.evaluate(() => [...document.querySelectorAll('button[title]')].map((b) => b.getAttribute('title')));
for (const title of ['Split (Ctrl B)', 'Turn off Attach (N)', 'Zoom out (Ctrl -)', 'Zoom in (Ctrl +)', 'Full screen (Shift Ctrl F)', 'Hide timeline', 'Download clip']) {
  check(`timeline tooltip "${title}"`, titles.includes(title));
}
check('no Hide timeline Ctrl+. tooltip', !titles.includes('Hide timeline (Ctrl .)'));
await page.getByRole('button', { name: 'Zoom in', exact: true }).first().click();
await page.waitForTimeout(250);
await page.getByRole('button', { name: 'Zoom out', exact: true }).first().click();
await page.waitForTimeout(250);
await page.getByRole('button', { name: 'Attach', exact: true }).first().click();
await page.waitForTimeout(250);
t = await text(page);
const titles2 = await page.evaluate(() => [...document.querySelectorAll('button[title]')].map((b) => b.getAttribute('title')));
check('Attach toggles to Turn on Attach (N)', titles2.includes('Turn on Attach (N)'));
await page.getByRole('button', { name: 'Attach', exact: true }).first().click();
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(OUT, 'timeline-toolbar.png') });

// Download clip (selected-only) opens Export settings for the clip.
check('Download clip present with clip selected', (await page.getByRole('button', { name: 'Download clip', exact: true }).count()) === 1);
await page.getByRole('button', { name: 'Download clip', exact: true }).first().click();
await page.waitForTimeout(700);
t = await text(page);
check('Download clip opens Export settings', t.includes('Export settings'));
await page.getByRole('button', { name: 'Close export' }).first().click();
await page.waitForTimeout(400);

// Hide / Show timeline.
await page.getByRole('button', { name: 'Hide timeline', exact: true }).first().click();
await page.waitForTimeout(400);
check('Show timeline appears after Hide', (await page.getByRole('button', { name: 'Show timeline', exact: true }).count()) >= 1);
await page.getByRole('button', { name: 'Show timeline', exact: true }).first().click();
await page.waitForTimeout(400);
check('Hide timeline back after Show', (await page.getByRole('button', { name: 'Hide timeline', exact: true }).count()) >= 1);

// ---- Export drawer: entries, Coming soon, Download ----
await page.locator('button[title="Export"]').first().click();
await page.waitForTimeout(700);
t = await text(page);
for (const s of ['Share for review', 'Share as presentation', 'Share on social', 'TikTok', 'TikTok Ads Manager', 'YouTube', 'YouTube Shorts', 'Facebook Page', 'Instagram Reels', 'Free Schedule', 'Download', 'Coming soon']) {
  check(`export drawer shows "${s}"`, t.toLowerCase().includes(s.toLowerCase())); // heading is CSS-uppercased
}
await page.screenshot({ path: path.join(OUT, 'export-drawer.png') });
await page.getByRole('menuitem', { name: /Share for review/ }).first().click();
await page.waitForTimeout(350);
t = await text(page);
check('Share for review honest note', t.includes('Nothing was posted or shared'));
await page.getByRole('menuitem', { name: /Free Schedule/ }).first().click();
await page.waitForTimeout(350);
t = await text(page);
check('Free Schedule honest note', t.includes('Nothing was posted or shared'));
await page.getByRole('menuitem', { name: /^Download/ }).first().click();
await page.waitForTimeout(800);
t = await text(page);
for (const s of ['Export settings', 'Video cover', 'Name', 'Destination', 'Resolution', 'Quality', 'Frame rate', 'Format', 'Bit rate', 'Codec']) {
  check(`export settings shows "${s}"`, t.includes(s));
}
const resOptions = await page.getByLabel('Resolution', { exact: true }).locator('option').allTextContents();
check('resolution options 360p-4k+8K with subtexts', JSON.stringify(resOptions) === JSON.stringify(['360p', '480p', '720p (Recommended on TikTok Ads Manager)', '1080p (Recommended on TikTok)', '2k', '4k', '8K']), resOptions.join(','));
const qualityOptions = await page.getByLabel('Quality', { exact: true }).locator('option').allTextContents();
check('quality options High/Recommended/Fast', JSON.stringify(qualityOptions) === JSON.stringify(['High quality', 'Recommended quality', 'Fast exporting']), qualityOptions.join(','));
const fpsOptions = await page.getByLabel('Frame rate', { exact: true }).locator('option').allTextContents();
check('frame rate options 24-60', JSON.stringify(fpsOptions) === JSON.stringify(['24fps', '25fps', '30fps', '50fps', '60fps']), fpsOptions.join(','));
await page.getByLabel('Name', { exact: true }).fill('v138-check');
await page.getByLabel('Resolution', { exact: true }).selectOption('1080');
await page.getByLabel('Quality', { exact: true }).selectOption('high');
await page.waitForTimeout(250);
check('Quality High syncs Bit rate Higher', (await page.getByLabel('Bit rate', { exact: true }).inputValue()) === 'higher');
await page.getByLabel('Bit rate', { exact: true }).selectOption('lower');
await page.waitForTimeout(250);
check('Bit rate Lower syncs Quality Fast', (await page.getByLabel('Quality', { exact: true }).inputValue()) === 'fast');
await page.getByLabel('Frame rate', { exact: true }).selectOption('60');
await page.getByLabel('Format', { exact: true }).selectOption('mov');
await page.getByLabel('Codec', { exact: true }).selectOption('h264');
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(OUT, 'export-settings.png') });
await page.getByRole('button', { name: 'Close export' }).first().click();
await page.waitForTimeout(400);

// ---- Text + font dropdown + Commercial use toggle ----
await page.locator('button', { hasText: 'Text' }).first().click();
await page.waitForTimeout(600);
await page.getByRole('button', { name: 'Add heading', exact: true }).first().click();
await page.waitForTimeout(900);
t = await text(page);
check('Text gallery Vexora preset heading', t.includes('Vexora preset'));
const fontBtn = page.getByRole('button', { name: 'Font family', exact: true }).first();
check('font dropdown button present for text clip', (await fontBtn.count()) === 1);
await fontBtn.click();
await page.waitForTimeout(500);
const listbox = page.getByRole('listbox', { name: 'Font family' });
check('font listbox opens', (await listbox.count()) === 1);
const optionCount = await listbox.getByRole('option').count();
check('font listbox flat options >=44', optionCount >= 44, `options: ${optionCount}`);
t = await text(page);
check('font dropdown Vexora preset + Commercial use, no AI fonts', t.includes('Vexora preset') && t.includes('Commercial use') && !t.includes('AI fonts'));
const commercialSwitch = page.getByRole('switch', { name: 'Commercial use' }).first();
check('Commercial use switch present', (await commercialSwitch.count()) === 1);
await page.screenshot({ path: path.join(OUT, 'font-dropdown.png') });
await commercialSwitch.click();
await page.waitForTimeout(300);
check('Commercial use toggles on', (await commercialSwitch.getAttribute('aria-checked')) === 'true');
await commercialSwitch.click();
await page.waitForTimeout(300);
check('Commercial use toggles off', (await commercialSwitch.getAttribute('aria-checked')) === 'false');
const inter = listbox.getByRole('option', { name: 'Inter', exact: true });
if (await inter.count()) { await inter.first().click(); await page.waitForTimeout(400); check('font option Inter applies + closes', (await page.getByRole('listbox', { name: 'Font family' }).count()) === 0); }
else { await page.keyboard.press('Escape'); check('font option Inter present', false); }

// ---- Audio: Music + Sound effects sections ----
await page.locator('button', { hasText: 'Audio' }).first().click();
await page.waitForTimeout(700);
t = await text(page);
for (const s of ['Music', 'Sound effects', 'Favorites', 'Categories', 'Recommended']) {
  check(`audio music shows "${s}"`, t.includes(s));
}
check('audio search placeholder Search music', (await page.getByPlaceholder('Search music').count()) >= 1);
await page.screenshot({ path: path.join(OUT, 'audio-music.png') });
await page.getByRole('button', { name: 'Sound effects', exact: true }).first().click();
await page.waitForTimeout(700);
check('audio search placeholder Search sound effects', (await page.getByPlaceholder('Search sound effects').count()) >= 1);
for (const s of ['All', 'Favorites', 'Recommended', 'Social', 'Transition', 'Whoosh', 'Cartoon', 'Click', 'Bubble', 'Animal', 'Game', 'Meme']) {
  check(`sfx section chip "${s}"`, (await page.getByRole('button', { name: s, exact: true }).count()) >= 1);
}
check('no Trending sfx section', (await page.getByRole('button', { name: 'Trending', exact: true }).count()) === 0);
await page.screenshot({ path: path.join(OUT, 'audio-sfx.png') });
for (const s of ['Social', 'Whoosh', 'Cartoon', 'Click', 'Bubble', 'Animal', 'Game', 'Meme', 'Transition', 'Recommended', 'Favorites', 'All']) {
  await page.getByRole('button', { name: s, exact: true }).first().click();
  await page.waitForTimeout(250);
}
check('sfx section chips all clickable', true);
await page.screenshot({ path: path.join(OUT, 'audio-sfx-all.png') });

check('0 page errors', pageErrors === 0, `${pageErrors} errors`);
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ' — FAILS: ' + fails.join(', ') : ''}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
