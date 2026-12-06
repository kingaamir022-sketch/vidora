#!/usr/bin/env node
/** v1.0.20 extra export probe: the v120 verify proves GIF animation in
 *  preview AND export, but sticker / text-preset / template content was
 *  proven in preview only. The GAP-04/12/13 verdicts need the export
 *  half too, so this probe exports (a) a Cat sticker clip + an
 *  Extruded Block text clip and (b) a Logo Reveal Spin template build,
 *  and checks each exported MP4 frame is non-black AND matches the
 *  preview snapshot at the same time (frame-level export parity).
 * Run: node audit/capcut-fix/v120/export-extra.mjs (dev server :5200). */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v120', 'verify');
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const fails = [];
let checks = 0;
function check(name, ok, detail = '') {
  checks++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) fails.push(name);
}

async function dismissDialogs(page) {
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
async function waitForLoad(page) {
  try { await page.getByText(/Loading\.\.\. \d+%/, { exact: false }).first().waitFor({ state: 'detached', timeout: 4000 }); } catch { /* gone */ }
  await page.waitForTimeout(200);
}
async function newProject(page) {
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.goto(URL);
    await dismissDialogs(page);
    await waitForLoad(page);
    await page.getByRole('button', { name: 'Create new project' }).first().click();
    await page.waitForTimeout(800);
    await dismissDialogs(page);
    await waitForLoad(page);
    const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Media' });
    try { await tab.first().waitFor({ state: 'visible', timeout: 15000 }); } catch { if (attempt === 0) continue; throw new Error('Media tab never appeared'); }
    await tab.first().scrollIntoViewIfNeeded().catch(() => {});
    await tab.first().click();
    await page.waitForTimeout(700);
    return;
  }
}
async function openTab(page, name) {
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: name });
  await tab.first().scrollIntoViewIfNeeded().catch(() => {});
  await tab.first().click();
  await page.waitForTimeout(800);
}
function readPlayheadSeconds(page) {
  return page.locator('span[aria-label="Timecode"]').first().textContent().then((t) => {
    if (!t) return null;
    const m = t.trim().match(/^(\d+):(\d+):(\d+):(\d+)/);
    return m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 30 : null;
  }).catch(() => null);
}
async function seekTo(page, seconds) {
  const box = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().boundingBox();
  if (!box) return false;
  await page.mouse.click(box.x + seconds * 24, box.y + 12);
  await page.waitForTimeout(1500);
  const ph = await readPlayheadSeconds(page);
  return ph !== null && Math.abs(ph - seconds) < 0.2;
}
async function snapFrame(page, key) {
  return page.evaluate((key) => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const img = ctx.getImageData(0, 0, cv.width, cv.height).data;
    const px = [];
    for (let y = 0; y < cv.height; y += 6) {
      for (let x = 0; x < cv.width; x += 6) {
        const i = (y * cv.width + x) * 4;
        px.push(img[i], img[i + 1], img[i + 2]);
      }
    }
    window.__xsnaps = window.__xsnaps || {};
    window.__xsnaps[key] = px;
    window.__xdims = window.__xdims || {};
    window.__xdims[key] = { cols: Math.ceil(cv.width / 6), rows: Math.ceil(cv.height / 6) };
    return px.length / 3;
  }, key);
}
async function canvasNonBlack(page) {
  return page.evaluate(() => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const img = ctx.getImageData(0, 0, cv.width, cv.height).data;
    let lit = 0, n = 0;
    for (let i = 0; i < img.length; i += 24) { n++; if (img[i] > 8 || img[i + 1] > 8 || img[i + 2] > 8) lit++; }
    return n ? lit / n : 0;
  });
}
function grabFrame(file, t) {
  return execSync(
    `ffmpeg -v error -ss ${t} -i "${file}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -s 160x90 -`,
    { maxBuffer: 10 * 1024 * 1024 },
  );
}
function frameNonBlack(file, t) {
  const g = grabFrame(file, t);
  let lit = 0, n = 0;
  for (let i = 0; i < g.length; i += 3) { n++; if (g[i] > 8 || g[i + 1] > 8 || g[i + 2] > 8) lit++; }
  return n ? lit / n : 0;
}
async function exportVsPreview(page, file, t, key) {
  const exported = grabFrame(file, t);
  const preview = await page.evaluate((key) => {
    const a = window.__xsnaps?.[key];
    const dims = window.__xdims?.[key];
    if (!a || !dims) return null;
    const out = new Array(160 * 90 * 3);
    for (let y = 0; y < 90; y++) for (let x = 0; x < 160; x++) {
      const sx = Math.min(dims.cols - 1, Math.floor((x / 160) * dims.cols));
      const sy = Math.min(dims.rows - 1, Math.floor((y / 90) * dims.rows));
      const si = (sy * dims.cols + sx) * 3;
      const oi = (y * 160 + x) * 3;
      out[oi] = a[si]; out[oi + 1] = a[si + 1]; out[oi + 2] = a[si + 2];
    }
    return out;
  }, key);
  if (!preview) return null;
  let sum = 0, n = 0;
  for (let i = 0; i < exported.length; i += 3) {
    sum += Math.abs(exported[i] - preview[i]) + Math.abs(exported[i + 1] - preview[i + 1]) + Math.abs(exported[i + 2] - preview[i + 2]);
    n++;
  }
  return n ? sum / n / 3 : null;
}
async function doExport(page, outFile) {
  const dlPromise = page.waitForEvent('download', { timeout: 300000 });
  await page.getByRole('button', { name: 'Export', exact: true }).first().click();
  await page.waitForTimeout(600);
  await page.locator('[role="menu"][aria-label="Export menu"] [role="menuitem"]', { hasText: 'Download' }).first().click();
  await page.waitForTimeout(600);
  const dialog = page.locator('[role="dialog"][aria-label="Export and share"]');
  if ((await dialog.count()) === 0) return null;
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();
  try {
    const dl = await dlPromise;
    await dl.saveAs(outFile);
    return fs.existsSync(outFile) ? fs.statSync(outFile).size : 0;
  } catch { return null; }
}

const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const pageErrors = [];
page.on('pageerror', (e) => { pageErrors.push(String(e)); console.log(`  !! pageerror: ${e}`); });
page.on('console', (m) => { if (m.type() === 'error') { pageErrors.push(m.text()); console.log(`  !! console-error: ${m.text()}`); } });

// A: Cat sticker + Extruded Block text clip.
await newProject(page);
await openTab(page, 'Stickers');
await page.evaluate(() => {
  const nav = document.querySelector('nav[aria-label="Panel sections"]');
  const btn = [...nav.querySelectorAll('button')].find((b) => (b.querySelector('span')?.textContent ?? '').trim() === 'Animal Meme');
  if (btn) btn.click();
});
await page.waitForTimeout(900);
await page.locator('button[aria-label="Add sticker Cat · Violet"]').first().click();
await page.waitForTimeout(1000);
check('export-extra: Cat sticker clip on the timeline', (await page.locator('section[aria-label="Timeline"] [title^="Cat"]').count()) > 0);
await openTab(page, 'Text');
await page.evaluate(() => {
  const content = document.querySelector('.panel-content');
  const btn = [...content.querySelectorAll('button[title]')].find((b) => b.querySelector('span')?.textContent?.trim() === 'Extruded Block');
  if (btn) btn.click();
});
await page.waitForTimeout(1000);
check('export-extra: Extruded Block text clip on the timeline', (await page.locator('section[aria-label="Timeline"] [title^="Extruded Block"]').count()) > 0);
await seekTo(page, 1);
await snapFrame(page, 'a-1');
const litA = await canvasNonBlack(page);
check('export-extra: sticker + text preview is non-black at 1s', litA !== null && litA > 0.01, `lit=${litA === null ? '?' : (litA * 100).toFixed(1)}%`);
const outA = path.join(OUT, 'export-sticker-text-1920.mp4');
const sizeA = await doExport(page, outA);
check('export-extra: sticker + text export completes', sizeA !== null && sizeA > 10000, `${sizeA ?? 0} B`);
if (sizeA) {
  const nb = frameNonBlack(outA, 1);
  check('export-extra: exported MP4 frame at 1s is non-black (sticker + text render in export)', nb > 0.01, `lit=${(nb * 100).toFixed(1)}%`);
  const m = await exportVsPreview(page, outA, 1, 'a-1');
  check('export-extra: exported frame at 1s matches the preview frame at 1s', m !== null && m < 12, m === null ? 'no match data' : `mean diff=${m.toFixed(2)}`);
}

// B: Logo Reveal Spin template build.
await newProject(page);
await openTab(page, 'Templates');
await page.getByPlaceholder('Search for templates').fill('Logo Reveal Spin');
await page.waitForTimeout(700);
await page.getByRole('button', { name: 'Use template', exact: true }).first().click();
await page.waitForTimeout(1500);
const titles = await page.evaluate(() => [...document.querySelectorAll('section[aria-label="Timeline"] [title]')].map((el) => el.getAttribute('title') ?? ''));
check('export-extra: Logo Reveal Spin builds a project', titles.length > 0, `${titles.length} clips`);
await seekTo(page, 1);
await snapFrame(page, 'b-1');
const litB = await canvasNonBlack(page);
check('export-extra: template preview is non-black at 1s', litB !== null && litB > 0.01, `lit=${litB === null ? '?' : (litB * 100).toFixed(1)}%`);
const outB = path.join(OUT, 'export-template-1920.mp4');
const sizeB = await doExport(page, outB);
check('export-extra: template export completes', sizeB !== null && sizeB > 10000, `${sizeB ?? 0} B`);
if (sizeB) {
  const nb = frameNonBlack(outB, 1);
  check('export-extra: exported MP4 frame at 1s is non-black (template renders in export)', nb > 0.01, `lit=${(nb * 100).toFixed(1)}%`);
  const m = await exportVsPreview(page, outB, 1, 'b-1');
  check('export-extra: exported frame at 1s matches the preview frame at 1s', m !== null && m < 12, m === null ? 'no match data' : `mean diff=${m.toFixed(2)}`);
}

check('export-extra: 0 page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ` — FAILURES: ${fails.join(' | ')}` : ''}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
