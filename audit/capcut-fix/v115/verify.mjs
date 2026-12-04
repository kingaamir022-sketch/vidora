#!/usr/bin/env node
/** Vidora v1.0.15 — verify: Home banner (CapCut-sized, BUG-CF-174..177)
 * + dragged video shows FULL in the preview (BUG-CF-178/179).
 * Banner: height 21.4% of the viewport (was 60px at 1080), dark badge
 * + teal "+" (22.8% of banner height), big bold dark-navy text, one-way
 * gradient #69E3E2 -> #39C9CA (measured from the full-res v13 crop).
 * Preview: a black-opening video auto-seeks to its first content frame
 * and the side bars are filled with blurred video (not pure black).
 * Run: node audit/capcut-fix/v115/verify.mjs (dev server :5200). */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v115', 'verify');
fs.mkdirSync(OUT, { recursive: true });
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
    await page.waitForTimeout(400);
  }
}
async function waitForLoad(page) {
  try { await page.getByText(/Loading\.\.\. \d+%/, { exact: false }).first().waitFor({ state: 'detached', timeout: 4000 }); } catch { /* gone */ }
  await page.waitForTimeout(200);
}
async function newProject(page) {
  await page.goto(URL);
  await dismissDialogs(page);
  await waitForLoad(page);
  await page.getByRole('button', { name: 'Create new project' }).first().click();
  await page.waitForTimeout(800);
  await dismissDialogs(page);
  await waitForLoad(page);
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Media' });
  await tab.first().scrollIntoViewIfNeeded().catch(() => {});
  await tab.first().click();
  await page.waitForTimeout(700);
}
async function importAndAdd(page, file, name) {
  const fileInput = page.locator('.panel-content input[type="file"]').first();
  await fileInput.setInputFiles(file);
  await page.waitForTimeout(1500);
  const mediaNav = page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Media' }).first();
  await mediaNav.click().catch(() => {});
  await page.waitForTimeout(1500);
  const card = page.locator('.panel-content button', { hasText: name }).first();
  try { await card.waitFor({ timeout: 15000 }); } catch { /* fall through */ }
  check(`import: ${name} card appears`, (await card.count()) > 0);
  if ((await card.count()) === 0) return false;
  await card.click();
  await page.waitForTimeout(3500);
  const clip = page.locator(`section[aria-label="Timeline"] [title^="${name}"]`);
  check(`import: ${name} clip on timeline`, (await clip.count()) > 0);
  return (await clip.count()) > 0;
}
async function measureCanvas(page) {
  return page.evaluate(() => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const img = ctx.getImageData(0, 0, W, H).data;
    let minX = W, maxX = -1, minY = H, maxY = -1;
    for (let y = 0; y < H; y += 4) {
      for (let x = 0; x < W; x += 4) {
        const i = (y * W + x) * 4;
        if (img[i] + img[i + 1] + img[i + 2] > 30) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const grid = [];
    for (let gy = 0; gy < 7; gy++) {
      let row = '';
      for (let gx = 0; gx < 12; gx++) {
        const x0 = Math.floor((gx / 12) * W), x1 = Math.floor(((gx + 1) / 12) * W);
        const y0 = Math.floor((gy / 7) * H), y1 = Math.floor(((gy + 1) / 7) * H);
        let sum = 0, n = 0;
        for (let y = y0; y < y1; y += 8) for (let x = x0; x < x1; x += 8) { const i = (y * W + x) * 4; sum += img[i] + img[i + 1] + img[i + 2]; n++; }
        const avg = n ? sum / n : 0;
        row += avg > 200 ? '#' : avg > 90 ? '+' : avg > 30 ? '.' : ' ';
      }
      grid.push(row);
    }
    const px = (x, y) => { const i = (y * W + x) * 4; return [img[i], img[i + 1], img[i + 2]]; };
    return {
      W, H, bbox: { minX, maxX, minY, maxY }, grid,
      midLeft: px(Math.floor(W * 0.375), Math.floor(H * 0.5)),
      midRight: px(Math.floor(W * 0.625), Math.floor(H * 0.5)),
      centre: px(Math.floor(W * 0.5), Math.floor(H * 0.5)),
      leftBar: px(Math.floor(W * 0.08), Math.floor(H * 0.5)),
      rightBar: px(Math.floor(W * 0.92), Math.floor(H * 0.5)),
    };
  });
}
async function brightBbox(page) {
  // Bbox of BRIGHT pixels (any channel > 200). The sharp content is full
  // brightness; the blurred background is darkened to 0.6, so its brightest
  // pixels stay below ~170 — this isolates the sharp content rect from the
  // blur fill (the plain non-black bbox is the whole canvas now, by design).
  return page.evaluate(() => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const img = ctx.getImageData(0, 0, W, H).data;
    let minX = W, maxX = -1, minY = H, maxY = -1;
    for (let y = 0; y < H; y += 4) {
      for (let x = 0; x < W; x += 4) {
        const i = (y * W + x) * 4;
        if (img[i] > 200 || img[i + 1] > 200 || img[i + 2] > 200) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    return { minX, maxX, minY, maxY, width: maxX - minX };
  });
}
async function readPlayheadSeconds(page) {
  const t = await page.locator('span[aria-label="Timecode"]').first().textContent().catch(() => null);
  if (!t) return null;
  const m = t.trim().match(/^(\d+):(\d+):(\d+):(\d+)/);
  if (!m) return null;
  return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 30;
}
async function measureBanner(page) {
  return page.evaluate(() => {
    // textContent concatenates the badge "+" and the label with no space.
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '+Create project');
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    const cs = getComputedStyle(btn);
    const badge = btn.children[0];
    const text = btn.children[1];
    const bcs = badge ? getComputedStyle(badge) : null;
    const br = badge ? badge.getBoundingClientRect() : null;
    const plus = badge ? badge.querySelector('span') : null;
    const pcs = plus ? getComputedStyle(plus) : null;
    const tcs = text ? getComputedStyle(text) : null;
    const tr = text ? text.getBoundingClientRect() : null;
    return {
      height: r.height, width: r.width,
      bgImage: cs.backgroundImage,
      badge: badge ? { w: br.width, h: br.height, bg: bcs.backgroundColor, radius: bcs.borderRadius } : null,
      plus: plus ? { color: pcs.color, fontSize: parseFloat(pcs.fontSize) } : null,
      text: text ? { fontSize: parseFloat(tcs.fontSize), fontWeight: tcs.fontWeight, color: tcs.color, left: tr.left } : null,
      badgeRight: br ? br.right : null,
    };
  });
}

const SIZES = [
  { name: '1920', w: 1920, h: 1080, dsf: 1 },
  { name: '150pct', w: 1280, h: 720, dsf: 1.5 },
  { name: '1366', w: 1366, h: 768, dsf: 1 },
  { name: '1280', w: 1280, h: 720, dsf: 1 },
  { name: '1024', w: 1024, h: 768, dsf: 1 },
];
const browser = await chromium.launch({ executablePath: EXE });
const pageErrors = [];
const results = { banner: {}, preview: {} };

// ---- Section A: Home banner at all 5 sizes ----
for (const s of SIZES) {
  console.log(`\n[banner] ${s.name} (${s.w}x${s.h}${s.dsf !== 1 ? `, dsf ${s.dsf}` : ''})`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(`banner/${s.name}: ${e}`));
  await page.goto(URL);
  await dismissDialogs(page);
  await waitForLoad(page);
  const m = await measureBanner(page);
  if (!m) {
    check(`banner/${s.name}: banner button found`, false);
    await ctx.close();
    continue;
  }
  const pct = m.height / s.h;
  results.banner[s.name] = { heightPx: m.height, pct: +(pct * 100).toFixed(1), badge: m.badge, plus: m.plus, text: m.text };
  check(`banner/${s.name}: banner exists`, true, `height ${m.height.toFixed(0)}px = ${(pct * 100).toFixed(1)}% of viewport`);
  check(`banner/${s.name}: height ~21.4% of viewport (was 5.6%)`, pct > 0.202 && pct < 0.226, `${(pct * 100).toFixed(1)}%`);
  check(`banner/${s.name}: badge is dark navy #0A1C21`, m.badge && m.badge.bg === 'rgb(10, 28, 33)', m.badge ? m.badge.bg : 'no badge');
  check(`banner/${s.name}: badge ~22.8% of banner height, square`, !!m.badge && Math.abs(m.badge.h / m.height - 0.228) < 0.05 && Math.abs(m.badge.w - m.badge.h) < 2, m.badge ? `${m.badge.w.toFixed(0)}x${m.badge.h.toFixed(0)}` : 'no badge');
  check(`banner/${s.name}: badge has rounded corners`, !!m.badge && parseFloat(m.badge.radius) > 0, m.badge ? m.badge.radius : 'no badge');
  check(`banner/${s.name}: "+" inside badge is teal #39CBCD`, m.plus && m.plus.color === 'rgb(57, 203, 205)', m.plus ? m.plus.color : 'no plus');
  check(`banner/${s.name}: text ~21% of banner height`, !!m.text && Math.abs(m.text.fontSize / m.height - 0.21) < 0.04, m.text ? `${m.text.fontSize.toFixed(0)}px` : 'no text');
  check(`banner/${s.name}: text is extra-bold (800)`, !!m.text && m.text.fontWeight === '800', m.text ? m.text.fontWeight : 'no text');
  check(`banner/${s.name}: text is dark navy #01626D`, !!m.text && m.text.color === 'rgb(1, 98, 109)', m.text ? m.text.color : 'no text');
  if (s.name === '1920') {
    check('banner/1920: gradient is one-way, light left #69E3E2', m.bgImage.includes('rgb(105, 227, 226)'), m.bgImage);
    check('banner/1920: gradient ends deep teal #39C9CA', m.bgImage.includes('rgb(57, 201, 202)'), m.bgImage);
    check('banner/1920: gradient is NOT the old symmetric teal-cyan-teal', !m.bgImage.includes('rgb(0, 217, 217)'), m.bgImage);
  }
  if (s.name === '1920' || s.name === '150pct') await page.screenshot({ path: path.join(OUT, `home-${s.name}.png`) });
  await ctx.close();
}

// ---- Section B: preview — black-opening video at 1920 + 150% ----
for (const s of [SIZES[0], SIZES[1]]) {
  console.log(`\n[preview] black-opening video at ${s.name}`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(`preview/${s.name}: ${e}`));
  await newProject(page);
  if (await importAndAdd(page, '/tmp/test-blackopen.webm', 'test-blackopen')) {
    // The auto-seek (CF-178) jumps the playhead to the first content frame (~2s).
    let ph = await readPlayheadSeconds(page);
    for (let i = 0; i < 18 && (ph === null || ph < 1.5); i++) { await page.waitForTimeout(500); ph = await readPlayheadSeconds(page); }
    results.preview[`blackopen-${s.name}`] = { playheadSeconds: ph };
    check(`preview/${s.name}: playhead auto-seeked to first content frame (~2s, was 0)`, ph !== null && ph >= 1.5 && ph <= 3, `playhead ${ph}s`);
    const m = await measureCanvas(page);
    if (m) {
      const bb = await brightBbox(page);
      const full = bb && bb.minX > 340 && bb.minX < 480 && bb.maxX > 1440 && bb.maxX < 1600 && bb.width > 900;
      check(`preview/${s.name}: video shows FULL centred square (not a strip)`, full, JSON.stringify(bb));
      const barsFilled = m.grid.filter((r) => r[0] !== ' ' || r[11] !== ' ').length >= 4;
      check(`preview/${s.name}: side bars are FILLED with blurred video (not pure black)`, barsFilled, m.grid.map((r) => `|${r}|`).join(' '));
      const centreBright = m.centre[0] + m.centre[1] + m.centre[2] > 90;
      check(`preview/${s.name}: video content itself is visible in the middle`, centreBright, JSON.stringify(m.centre));
      results.preview[`blackopen-${s.name}`].bbox = bb;
      results.preview[`blackopen-${s.name}`].grid = m.grid;
    } else {
      check(`preview/${s.name}: canvas found`, false);
    }
    await page.screenshot({ path: path.join(OUT, `preview-blackopen-${s.name}.png`) });
  }
  await ctx.close();
}

// ---- Section C: halves video — no crop, playhead stays at 0 ----
console.log('\n[preview] halves video at 1920 (no crop, playhead stays ~0)');
{
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(`preview/halves: ${e}`));
  await newProject(page);
  if (await importAndAdd(page, '/tmp/test-halves.webm', 'test-halves')) {
    let ph = await readPlayheadSeconds(page);
    for (let i = 0; i < 10 && ph === null; i++) { await page.waitForTimeout(500); ph = await readPlayheadSeconds(page); }
    check('preview/halves: playhead stays ~0 (content from the first frame, no seek)', ph !== null && ph < 0.5, `playhead ${ph}s`);
    const m = await measureCanvas(page);
    if (m) {
      const [lr, lg, lb] = m.midLeft;
      const [rr, rg, rb] = m.midRight;
      check('preview/halves: left half is RED', lr > 150 && lg < 80 && lb < 80, JSON.stringify(m.midLeft));
      check('preview/halves: right half is BLUE', rb > 150 && rr < 80 && rg < 80, JSON.stringify(m.midRight));
      const bb = await brightBbox(page);
      check('preview/halves: full square bbox (bright content spans 400-1528)', bb && bb.minX > 340 && bb.minX < 480 && bb.maxX > 1440 && bb.maxX < 1600 && bb.width > 900, JSON.stringify(bb));
    } else {
      check('preview/halves: canvas found', false);
    }
    await page.screenshot({ path: path.join(OUT, 'preview-halves-1920.png') });
  }
  await ctx.close();
}

check('0 page errors across all pages', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(OUT, 'verify.json'), JSON.stringify({ checks, fails, pageErrors, results }, null, 2));
console.log(`\n===== RESULT: ${checks - fails.length}/${checks} PASS — page errors: ${pageErrors.length} =====`);
await browser.close();
process.exit(fails.length ? 1 : 0);
