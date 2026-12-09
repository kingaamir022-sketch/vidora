#!/usr/bin/env node
/** Vidora v1.0.22 — verify: Phase 7 offline AI models (desktop) + web honesty.
 * Covers the Phase 7 spec (audit/capcut-fix/v122/RESEARCH.md):
 *  P7-STT   Captions tab: Vosk "Generate from selected clip audio"
 *           button present; DISABLED on this web build (no desktop
 *           bridge) with a note that says it needs the desktop app.
 *           The paste-transcript flow still works (cues appear).
 *  P7-TTS   AI Tools → Narration: "Render narration (Piper, offline)"
 *           button present; DISABLED on web; note names Piper missing.
 *  P7-SEG   Body effects are MASK-GATED, not whole-frame: on the
 *           person fixture, Figure Sketch changes the person region
 *           but leaves a background corner (near-)unchanged — in
 *           preview AND in a real exported MP4 (1920 only). A missing
 *           mask would change the corner too, so the corner check is
 *           the proof the segmentation actually ran.
 *  P7-BG    Background Removal has a Cutout method selector
 *           (Edge / Person (ML)); picking ML on web does not crash.
 *  P7-TRACK Camera Tracking has a "Seed from person (ML)" button.
 * The TRUE desktop end-to-end (real Vosk words, real Piper WAV) is
 * covered by src/test/v122-ai.test.ts (Piper → Vosk loop in the venv)
 * — the headless shell has no Electron bridge, so it cannot exercise
 * main.cjs. The MediaPipe mask runs IN THIS BROWSER (vendored files
 * in public/mediapipe/), so the mask-gating proof is real here.
 * Run: node audit/capcut-fix/v122/verify.mjs (dev server :5200).
 * Fixture: audit/capcut-fix/v122/fixtures/person.jpg (generated
 * person, 1120x2240, plain grey background — binary, local only). */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v122', 'verify');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const PERSON_JPG = path.join(ROOT, 'audit', 'capcut-fix', 'v122', 'fixtures', 'person.jpg');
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
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.goto(URL);
    await dismissDialogs(page);
    await waitForLoad(page);
    await page.getByRole('button', { name: 'Create new project' }).first().click();
    await page.waitForTimeout(800);
    await dismissDialogs(page);
    await waitForLoad(page);
    const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Media' });
    try {
      await tab.first().waitFor({ state: 'visible', timeout: 15000 });
    } catch {
      if (attempt === 0) continue;
      throw new Error('Media tab never appeared after Create new project');
    }
    return;
  }
}
async function openTab(page, name) {
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: name });
  await tab.first().scrollIntoViewIfNeeded().catch(() => {});
  await tab.first().click();
  await page.waitForTimeout(800);
}
async function clickClip(page, prefix, position = { x: 30, y: 10 }) {
  const loc = page.locator(`section[aria-label="Timeline"] [title^="${prefix}"]`).first();
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await loc.click({ position });
  await page.waitForTimeout(350);
}
async function waitPanelSettled(page) {
  await page.waitForTimeout(650);
  try { await page.locator('.panel-content [role="status"][aria-label="Loading..."]').first().waitFor({ state: 'detached', timeout: 2500 }); } catch { /* no spinner */ }
  await page.waitForTimeout(250);
}
async function clickSubNav(page, label, group = null) {
  // 'Trending' exists under BOTH Video effects and Body effects — a
  // plain first-match click lands on the video row. When `group` is
  // given ('Video effects' / 'Body effects'), search only the buttons
  // between that group's header and the next group header.
  const ok = await page.evaluate(({ label, group }) => {
    const nav = document.querySelector('nav[aria-label="Panel sections"]');
    if (!nav) return false;
    const btns = [...nav.querySelectorAll('button')];
    let start = 0, end = btns.length;
    if (group) {
      const hIdx = btns.findIndex((b) => (b.querySelector('span')?.textContent ?? b.textContent ?? '').trim() === group);
      if (hIdx === -1) return false;
      start = hIdx + 1;
      const nextHeader = btns.findIndex((b, i) => i > hIdx && b.hasAttribute('aria-expanded'));
      end = nextHeader === -1 ? btns.length : nextHeader;
    }
    const btn = btns.slice(start, end).find((b) => {
      const s = b.querySelector('span');
      return s && s.textContent.trim() === label;
    });
    if (!btn) return false;
    btn.scrollIntoView();
    btn.click();
    return true;
  }, { label, group });
  if (!ok) throw new Error(`sub-nav item not found: ${label}${group ? ` in ${group}` : ''}`);
  await waitPanelSettled(page);
}
async function importAndAdd(page, file, name) {
  const fileInput = page.locator('.panel-content input[type="file"]').first();
  await fileInput.setInputFiles(file);
  await page.waitForTimeout(1500);
  // Media cards live under the 'Media' sub-section, not 'Import' —
  // switch there before looking for the card.
  const mediaNav = page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Media' }).first();
  await mediaNav.click().catch(() => {});
  await page.waitForTimeout(1500);
  const card = page.locator('.panel-content button', { hasText: name }).first();
  try { await card.waitFor({ timeout: 15000 }); } catch { /* fall through */ }
  check(`import: ${name} card appears`, (await card.count()) > 0);
  if ((await card.count()) === 0) return false;
  await card.click();
  await page.waitForTimeout(2500);
  const clip = page.locator(`section[aria-label="Timeline"] [title^="${name}"]`);
  check(`import: ${name} clip on timeline`, (await clip.count()) > 0);
  return (await clip.count()) > 0;
}
/** Sample the preview canvas into window.__v122snaps[key] (every 4th px). */
async function snapFrame(page, key) {
  return page.evaluate((key) => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const W = cv.width;
    const H = cv.height;
    const img = ctx.getImageData(0, 0, W, H).data;
    const px = [];
    for (let y = 0; y < H; y += 4) {
      for (let x = 0; x < W; x += 4) {
        const i = (y * W + x) * 4;
        px.push(img[i], img[i + 1], img[i + 2]);
      }
    }
    window.__v122snaps = window.__v122snaps || {};
    window.__v122snaps[key] = { data: px, H: Math.ceil(H / 4), W: Math.ceil(W / 4) };
    return px.length / 3;
  }, key);
}
/** Mean abs diff between two snapshots inside a region (fractions of W/H). */
async function snapRegionDiff(page, keyA, keyB, region) {
  return page.evaluate(([keyA, keyB, region]) => {
    const a = window.__v122snaps?.[keyA];
    const b = window.__v122snaps?.[keyB];
    if (!a || !b || a.data.length !== b.data.length) return null;
    const { x0, y0, x1, y1 } = region;
    const W = a.W;
    const H = a.H;
    let sum = 0;
    let n = 0;
    for (let y = Math.floor(y0 * H); y < Math.ceil(y1 * H); y++) {
      for (let x = Math.floor(x0 * W); x < Math.ceil(x1 * W); x++) {
        const i = (y * W + x) * 3;
        sum += (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2])) / 3;
        n++;
      }
    }
    return n ? sum / n : null;
  }, [keyA, keyB, region]);
}
/** Mean abs RGB diff between the frame at time t in two video/image files (160x90). */
function fileFrameDiff(fileA, fileB, t) {
  const grab = (file) => execSync(
    `ffmpeg -v error -ss ${t} -i "${file}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -s 160x90 -`,
    { maxBuffer: 10 * 1024 * 1024 },
  );
  const a = grab(fileA);
  const b = grab(fileB);
  let sum = 0;
  let n = 0;
  for (let i = 0; i < a.length; i += 12) { sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); n++; }
  return n ? sum / n / 3 : null;
}
/** Mean abs RGB diff inside a region of one raw 160x90 frame vs another.
 * `seekB` is the ffmpeg seek clause for fileB — a still image needs NO
 * -ss at all (seeking past its single frame yields zero bytes). */
function fileRegionDiff(fileA, fileB, t, region, seekB = `-ss ${t}`) {
  const grab = (file, seek) => execSync(
    `ffmpeg -v error ${seek} -i "${file}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -s 160x90 -`,
    { maxBuffer: 10 * 1024 * 1024 },
  );
  const a = grab(fileA, `-ss ${t}`);
  const b = grab(fileB, seekB);
  const W = 160;
  const H = 90;
  let sum = 0;
  let n = 0;
  for (let y = Math.floor(region.y0 * H); y < Math.ceil(region.y1 * H); y++) {
    for (let x = Math.floor(region.x0 * W); x < Math.ceil(region.x1 * W); x++) {
      const i = (y * W + x) * 3;
      sum += (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
      n++;
    }
  }
  return n ? sum / n : null;
}
async function doExport(page, outFile) {
  // v1.0.25: Figure Sketch is Pro; exporting Pro content needs a
  // Pro/Ultra plan. Seed the owner account (lifetime Ultra).
  await page.evaluate(() => {
    localStorage.setItem('vidora.accounts.v1', JSON.stringify([{ createdAt: 0, email: 'kingaamir022@gmail.com', hash: 'seed', plan: 'ultra', planExpiresAt: null, salt: 'seed' }]));
    localStorage.setItem('vidora.session.v1', 'kingaamir022@gmail.com');
  });
  const dlPromise = page.waitForEvent('download', { timeout: 300000 });
  await page.getByRole('button', { name: 'Export', exact: true }).first().click();
  await page.waitForTimeout(600);
  const menuItem = page.locator('[role="menu"][aria-label="Export menu"] [role="menuitem"]', { hasText: 'Download' });
  await menuItem.first().click();
  await page.waitForTimeout(600);
  const dialog = page.locator('[role="dialog"][aria-label="Export and share"]');
  if ((await dialog.count()) === 0) return null;
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();
  try {
    const dl = await dlPromise;
    await dl.saveAs(outFile);
    return fs.existsSync(outFile) ? fs.statSync(outFile).size : 0;
  } catch {
    return null;
  }
}

const CORNER = { x0: 0.02, x1: 0.12, y0: 0.02, y1: 0.12 };
const PERSON_REGION = { x0: 0.42, x1: 0.58, y0: 0.35, y1: 0.65 };

const SIZES_ALL = [
  { name: '1920', w: 1920, h: 1080, dsf: 1 },
  { name: '150pct', w: 1280, h: 720, dsf: 1.5 },
  { name: '1366', w: 1366, h: 768, dsf: 1 },
  { name: '1280', w: 1280, h: 720, dsf: 1 },
  { name: '1024', w: 1024, h: 768, dsf: 1 },
];
const SIZES = process.env.V122_SIZES
  ? SIZES_ALL.filter((s) => process.env.V122_SIZES.split(',').includes(s.name))
  : SIZES_ALL;

const browser = await chromium.launch({ executablePath: EXE });
const pageErrors = [];
const results = {};

for (const s of SIZES) {
  console.log(`\n[phase7] ${s.name} (${s.w}x${s.h}${s.dsf !== 1 ? `, dsf ${s.dsf}` : ''})`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { pageErrors.push(`phase7/${s.name}: ${e}`); console.log(`  !! pageerror ${s.name}: ${e}`); });
  page.on('console', (m) => { if (m.type() === 'error') { pageErrors.push(`phase7/${s.name} console: ${m.text()}`); console.log(`  !! console-error ${s.name}: ${m.text()}`); } });
  try {
    await newProject(page);
    const okImport = await importAndAdd(page, PERSON_JPG, 'person.jpg');
    if (!okImport) throw new Error('person.jpg import failed');

    // ---- P7-STT: Captions tab — Vosk button disabled on web, honest note ----
    await openTab(page, 'Captions');
    await page.getByRole('button', { name: 'Auto captions' }).first().click().catch(() => {});
    await page.waitForTimeout(600);
    const voskBtn = page.getByRole('button', { name: 'Generate from selected clip audio' });
    check(`stt/${s.name}: Vosk button present`, (await voskBtn.count()) > 0);
    check(`stt/${s.name}: Vosk button disabled on web (no desktop bridge)`, (await voskBtn.count()) > 0 && (await voskBtn.first().isDisabled()));
    const sttText = await page.locator('.panel-content').first().innerText().catch(() => '');
    check(`stt/${s.name}: note says desktop app needed`, /desktop app/i.test(sttText));

    // Paste-transcript flow still works (1920 only — store flow, size-independent).
    if (s.name === '1920') {
      await clickClip(page, 'person.jpg');
      await page.locator('textarea[aria-label="Transcript for auto captions"]').first().fill('Hello world this is a caption test');
      await page.getByRole('button', { name: 'Generate captions', exact: true }).first().click();
      await page.waitForTimeout(800);
      // Cue text lives in an <input value>, not in innerText.
      const cueInput = page.locator('.panel-content input[value*="Hello world"]');
      check('stt/1920: paste-transcript flow creates cues', (await cueInput.count()) > 0);
    }

    // ---- P7-SEG: mask gating — baseline, apply Figure Sketch, compare regions ----
    await openTab(page, 'Effects');
    await page.waitForTimeout(800);
    // Baseline snapshot at playhead 0.5s (image clip is static, any time works).
    await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().click({ position: { x: 12, y: 12 } }).catch(() => {});
    await page.waitForTimeout(1200);
    await snapFrame(page, 'base');
    // Body effects group → Trending row → Figure Sketch tile → "+" (Apply).
    // The Body group is collapsed by default — expand it first.
    await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Body effects' }).first().click();
    await page.waitForTimeout(600);
    await clickSubNav(page, 'Trending', 'Body effects');
    const tile = page.locator('.panel-content div[draggable]', { hasText: 'Figure Sketch' });
    check(`seg/${s.name}: Figure Sketch tile present in Body/Trending`, (await tile.count()) > 0);
    const segs0 = await page.locator('[data-testid="effect-segment"]').count();
    await page.locator('button[aria-label="Apply Figure Sketch"]').first().click();
    await page.waitForTimeout(800);
    const segs1 = await page.locator('[data-testid="effect-segment"]').count();
    check(`seg/${s.name}: "+" creates a Figure Sketch segment`, segs1 === segs0 + 1, `segments ${segs0} → ${segs1}`);
    // The mask loads async (MediaPipe, first run ~seconds) — poll for the
    // person region to change; the corner must NOT change with it.
    let personDiff = null;
    let cornerDiff = null;
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(2000);
      await snapFrame(page, 'now');
      personDiff = await snapRegionDiff(page, 'base', 'now', PERSON_REGION);
      cornerDiff = await snapRegionDiff(page, 'base', 'now', CORNER);
      if (personDiff !== null && personDiff > 8) break;
    }
    check(`seg/${s.name}: person region changes (mask live, effect applied)`, personDiff !== null && personDiff > 8, `mean diff ${personDiff?.toFixed(1)}`);
    check(`seg/${s.name}: background corner stays unchanged (mask-gated, not whole-frame)`, cornerDiff !== null && cornerDiff < 3, `mean diff ${cornerDiff?.toFixed(2)}`);

    // ---- P7-BG / P7-TRACK: AI Tools overlay ----
    // Smart tools live under the inspector's Video → Enhance sub-section.
    await clickClip(page, 'person.jpg');
    // Sub-nav labels are lowercase in the DOM (CSS capitalizes them)
    // and the controls carry role="tab", not role="button".
    await page.getByRole('tab', { name: 'enhance' }).first().click().catch(() => {});
    await page.waitForTimeout(600);
    const smartRow = page.getByRole('button', { name: /Remove background/ }).first();
    if ((await smartRow.count()) > 0) {
      await smartRow.click();
      await page.waitForTimeout(900);
      const overlay = page.locator('[aria-label="AI Tools"]');
      check(`aitools/${s.name}: overlay opens from Remove background`, (await overlay.count()) > 0);
      if ((await overlay.count()) > 0) {
        // Narration: Piper button disabled on web.
        const narrBtn = page.getByRole('button', { name: 'Render narration (Piper, offline)' });
        check(`tts/${s.name}: Piper render button present`, (await narrBtn.count()) > 0);
        check(`tts/${s.name}: Piper render button disabled on web`, (await narrBtn.count()) > 0 && (await narrBtn.first().isDisabled()));
        // Background Removal: Cutout method selector with both options.
        const modeSel = page.locator('#ai-bg-mode');
        check(`bg/${s.name}: Cutout method selector present`, (await modeSel.count()) > 0);
        const modeOpts = await modeSel.locator('option').allTextContents().catch(() => []);
        check(`bg/${s.name}: Cutout method offers Edge + Person (ML)`, modeOpts.some((t) => /Edge/.test(t)) && modeOpts.some((t) => /Person \(ML\)/.test(t)), modeOpts.join(' | '));
        // Pick ML — must not crash the preview.
        await modeSel.selectOption('ml').catch(() => {});
        await page.waitForTimeout(1500);
        const stillThere = await page.locator('#vidora-export-canvas').count();
        check(`bg/${s.name}: picking Person (ML) on web does not crash the preview`, stillThere > 0);
        // Camera Tracking: Seed from person (ML) button present.
        const seedBtn = page.getByRole('button', { name: 'Seed from person (ML)' });
        check(`track/${s.name}: Seed from person (ML) button present`, (await seedBtn.count()) > 0);
        await page.locator('button[aria-label="Close AI tools"]').first().click().catch(() => {});
        await page.waitForTimeout(400);
      }
    } else {
      check(`aitools/${s.name}: overlay opens from Remove background`, false, 'no Remove background row in inspector');
    }

    // ---- P7-EXP: real export with the body effect (1920 only) ----
    if (s.name === '1920') {
      const outFile = path.join(OUT, 'export-1920.mp4');
      const size = await doExport(page, outFile);
      check('export/1920: MP4 downloads (>10 KB)', typeof size === 'number' && size > 10000, `${outFile} ${size} B`);
      if (typeof size === 'number' && size > 10000) {
        // Compare two times INSIDE the same export: t=1.0 is inside the
        // 2 s Figure Sketch segment, t=4.0 is past it. The frame is the
        // same static image in both, so any region diff is the effect
        // alone (comparing against the raw JPEG would also catch the
        // blurred fit bars, which are not the effect).
        const pDiff = fileRegionDiff(outFile, outFile, 1.0, PERSON_REGION, '-ss 4.0');
        const cDiff = fileRegionDiff(outFile, outFile, 1.0, CORNER, '-ss 4.0');
        check('export/1920: exported person region differs from source (effect in export)', pDiff !== null && pDiff > 25, `mean diff ${pDiff?.toFixed(1)}`);
        check('export/1920: exported corner matches source (mask-gated in export)', cDiff !== null && cDiff < 12, `mean diff ${cDiff?.toFixed(1)}`);
      }
    }

    await page.screenshot({ path: path.join(OUT, `shot-${s.name}.png`) }).catch(() => {});
    results[s.name] = { done: true };
  } catch (e) {
    check(`panel/${s.name}: section completed without an aborted page`, false, String(e.message ?? e));
    results[s.name] = { done: false, error: String(e.message ?? e) };
  } finally {
    await ctx.close().catch(() => {});
  }
}

check('0 page errors across all pages', pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
fs.writeFileSync(path.join(OUT, 'verify.json'), JSON.stringify({ checks, fails, pageErrors, results }, null, 2));
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ` — FAILURES: ${fails.join(' | ')}` : ''}`);
process.exit(fails.length ? 1 : 0);
