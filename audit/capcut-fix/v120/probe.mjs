#!/usr/bin/env node
/** Focused probe for v120 verify failures: slot picker options, template
 *  search, GIF frame diffs (Firework Pop / Rolling Ball), Rotate readback. */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.log('  !! pageerror:', String(e)));
page.on('console', (m) => { if (m.type() === 'error') console.log('  !! console-error:', m.text()); });

async function dismissDialogs() {
  for (let i = 0; i < 8; i++) {
    const agree = page.getByRole('button', { name: 'Agree and continue' });
    if (await agree.count()) { await agree.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    const okBtn = page.getByRole('button', { name: 'OK', exact: true });
    if (await okBtn.count()) { await okBtn.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    const splashClose = page.locator('[aria-label="Welcome to Vidora"] button', { hasText: 'Close' });
    if (await splashClose.count()) { await splashClose.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    await page.waitForTimeout(300);
  }
}
async function newProject() {
  await page.goto(URL);
  await dismissDialogs();
  await page.getByRole('button', { name: 'Create new project' }).first().click();
  await page.waitForTimeout(900);
  await dismissDialogs();
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Media' });
  await tab.first().waitFor({ state: 'visible', timeout: 15000 });
  await tab.first().click();
  await page.waitForTimeout(700);
}
async function openTab(name) {
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: name });
  await tab.first().scrollIntoViewIfNeeded().catch(() => {});
  await tab.first().click();
  await page.waitForTimeout(800);
}
function readPlayheadSeconds() {
  return page.locator('span[aria-label="Timecode"]').first().textContent().then((t) => {
    if (!t) return null;
    const m = t.trim().match(/^(\d+):(\d+):(\d+):(\d+)/);
    return m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 30 : null;
  }).catch(() => null);
}
async function seekTo(seconds) {
  const box = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().boundingBox();
  if (!box) return false;
  await page.mouse.click(box.x + seconds * 24, box.y + 12);
  await page.waitForTimeout(1500);
  const ph = await readPlayheadSeconds();
  return ph !== null && Math.abs(ph - seconds) < 0.2;
}
async function snapFrame(key) {
  return page.evaluate((key) => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const img = ctx.getImageData(0, 0, cv.width, cv.height).data;
    const px = [];
    for (let y = 0; y < cv.height; y += 6) for (let x = 0; x < cv.width; x += 6) {
      const i = (y * cv.width + x) * 4;
      px.push(img[i], img[i + 1], img[i + 2]);
    }
    window.__snaps = window.__snaps || {};
    window.__snaps[key] = px;
    return px.length / 3;
  }, key);
}
async function snapDiff(keyA, keyB) {
  return page.evaluate(([a, b]) => {
    const A = window.__snaps?.[a], B = window.__snaps?.[b];
    if (!A || !B) return null;
    let sum = 0, over = 0;
    const n = A.length / 3;
    for (let i = 0; i < A.length; i += 3) {
      const d = (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3;
      sum += d; if (d > 8) over++;
    }
    return { mean: sum / n, frac: over / n };
  }, [keyA, keyB]);
}

await newProject();

// --- 1. import fixture, check media name as the store sees it ---
await openTab('Media');
const fileInput = page.locator('.panel-content input[type="file"]').first();
await fileInput.setInputFiles('/tmp/v120-a.webm');
await page.waitForTimeout(2000);
console.log('media card count for v120-a:', await page.locator('.panel-content button', { hasText: 'v120-a.webm' }).count());

// --- 2. template search "Business Pitch" + slot picker options ---
await openTab('Templates');
await page.getByPlaceholder('Search for templates').fill('Business Pitch');
await page.waitForTimeout(700);
console.log('search "Business Pitch" cards:', await page.locator('.panel-content p.text-xs.font-semibold').allTextContents());
await page.getByRole('button', { name: 'Choose media', exact: true }).first().click();
await page.waitForTimeout(600);
const opts = await page.evaluate(() => {
  const sel = document.querySelector('select[aria-label^="Media for"]');
  if (!sel) return null;
  return { label: sel.getAttribute('aria-label'), options: [...sel.options].map((o) => ({ value: o.value, text: o.textContent })) };
});
console.log('slot picker:', JSON.stringify(opts));
await page.screenshot({ path: '/tmp/v120-probe-business-pitch.png' });

async function clickSubNav(label, groupHeader = null) {
  const clicked = await page.evaluate((label) => {
    const nav = document.querySelector('nav[aria-label="Panel sections"]');
    if (!nav) return false;
    const btn = [...nav.querySelectorAll('button')].find((b) => {
      const s = b.querySelector('span');
      return s && s.textContent.trim() === label;
    });
    if (!btn) return false;
    btn.scrollIntoView();
    btn.click();
    return true;
  }, label);
  if (clicked) { await page.waitForTimeout(900); return true; }
  if (groupHeader) {
    await page.evaluate((groupHeader) => {
      const nav = document.querySelector('nav[aria-label="Panel sections"]');
      if (!nav) return;
      const btn = [...nav.querySelectorAll('button')].find((b) => (b.querySelector('span')?.textContent ?? b.textContent ?? '').trim() === groupHeader);
      if (btn) btn.click();
    }, groupHeader);
    await page.waitForTimeout(500);
    const retry = await page.evaluate((label) => {
      const nav = document.querySelector('nav[aria-label="Panel sections"]');
      if (!nav) return false;
      const btn = [...nav.querySelectorAll('button')].find((b) => {
        const s = b.querySelector('span');
        return s && s.textContent.trim() === label;
      });
      if (!btn) return false;
      btn.scrollIntoView();
      btn.click();
      return true;
    }, label);
    if (retry) { await page.waitForTimeout(900); return true; }
  }
  return false;
}

// --- 3. GIF frame diffs for Firework Pop + Rolling Ball ---
await newProject();
await openTab('Stickers');
console.log('click GIFs:', await clickSubNav('GIFs', 'GIPHY'));
for (const name of ['Firework Pop', 'Rolling Ball', 'Confetti Rain']) {
  await page.locator(`button[aria-label="Add animated sticker ${name}"]`).first().click();
  await page.waitForTimeout(1000);
  console.log(name, 'clip count:', await page.locator(`section[aria-label="Timeline"] [title^="${name}"]`).count());
  console.log('  seek 0.5:', await seekTo(0.5), 'playhead:', await readPlayheadSeconds());
  await snapFrame('a');
  console.log('  seek 1.5:', await seekTo(1.5), 'playhead:', await readPlayheadSeconds());
  await snapFrame('b');
  console.log('  diff 0.5 vs 1.5:', JSON.stringify(await snapDiff('a', 'b')));
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(500);
  console.log('  after Backspace, clip count:', await page.locator(`section[aria-label="Timeline"] [title^="${name}"]`).count());
}

// --- 4. Rotate readback ---
await newProject();
await openTab('Stickers');
console.log('click Animal Meme:', await clickSubNav('Animal Meme', 'Stickers'));
await page.locator('button[aria-label="Add sticker Cat · Violet"]').first().click();
await page.waitForTimeout(1000);
const rot = page.locator('input[aria-label="Rotate degrees"]');
await rot.fill('45');
await page.waitForTimeout(600);
console.log('Rotate inputValue after fill 45:', JSON.stringify(await rot.inputValue()));
const scale = page.locator('input[aria-label="Scale percent"]');
console.log('Scale inputValue (untouched):', JSON.stringify(await scale.inputValue()));

await browser.close();
console.log('probe done');
