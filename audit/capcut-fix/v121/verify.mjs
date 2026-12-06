#!/usr/bin/env node
/** Vidora v1.0.21 — verify: Phase 6 native FFmpeg export (desktop) +
 * web export unchanged.
 * Covers the Phase 6 spec (audit/capcut-fix/v121/RESEARCH.md):
 *  P6-FORMAT  MP4/MOV/WebM options unchanged; native badge + MP3 option
 *             appear ONLY with the desktop bridge (absent in this web
 *             build — window.vidoraDesktop is undefined here).
 *  P6-RESFPS  Resolutions 360/480/720/1080/1440/2160, fps 24/25/30/50/60.
 *  P6-QUALITY Quality High/Recommended/Fast.
 *  P6-QUEUE   Queue runs in the background; web done jobs offer
 *             "Download again" (never "Show in folder" — that is native
 *             only); a real web MP4 export downloads and probes
 *             H.264 480p 30fps with the right duration. NOTE: this
 *             headless shell has NO AAC encoder (the panel says so),
 *             so MP4 is honestly video-only here — the verify asserts
 *             the job carries the AAC warning, and proves the audio
 *             mix with a WebM/Opus export at 1920 (Opus encodes here).
 *  P6-AUDIO   Audio only (WAV) present; MP3 button absent on web.
 *  P6-SAVE    No Save dialog on web (native only) — export downloads.
 * The TRUE native end-to-end (real MP4 via the bundled ffmpeg binary)
 * is covered by src/test/v121-native-export.test.ts (integration tests
 * spawn the system ffmpeg with the exact built args) — the headless
 * shell has no Electron bridge, so it cannot exercise main.cjs.
 * Run: node audit/capcut-fix/v121/verify.mjs (dev server :5200).
 * Fixtures are regenerated in-script (ffmpeg testsrc2, VP9/WebM). */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v121', 'verify');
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

/* ---- fixtures (regenerated every run; /tmp is wiped on restarts) ---- */
const FIX = { a: '/tmp/v121-a.webm' };
execSync(`ffmpeg -y -v error -f lavfi -i "testsrc2=size=960x540:rate=30:duration=6" -f lavfi -i "sine=frequency=440:duration=6" -c:v libvpx-vp9 -b:v 0 -crf 30 -pix_fmt yuv420p -c:a libopus -b:a 96k -shortest "${FIX.a}"`);
console.log(`fixture ${FIX.a} ${fs.statSync(FIX.a).size} B`);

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
    await tab.first().scrollIntoViewIfNeeded().catch(() => {});
    await tab.first().click();
    await page.waitForTimeout(700);
    return;
  }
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
  await page.waitForTimeout(2500);
  const clip = page.locator(`section[aria-label="Timeline"] [title^="${name}"]`);
  check(`import: ${name} clip on timeline`, (await clip.count()) > 0);
  return (await clip.count()) > 0;
}

async function openExportMenu(page) {
  await page.getByRole('button', { name: 'Export', exact: true }).first().click();
  await page.waitForTimeout(600);
  const menu = page.locator('[role="menu"][aria-label="Export menu"]');
  await menu.first().waitFor({ state: 'visible', timeout: 10000 });
  return menu;
}

async function readSelectOptions(page, labelText) {
  return page.evaluate((labelText) => {
    const labels = [...document.querySelectorAll('label')];
    const l = labels.find((x) => x.textContent.trim().startsWith(labelText));
    const sel = l?.querySelector('select');
    return sel ? [...sel.options].map((o) => o.value) : null;
  }, labelText);
}

async function setSelect(page, labelText, value) {
  const sel = page.locator('label', { hasText: labelText }).locator('select').first();
  await sel.selectOption(value);
  await page.waitForTimeout(200);
}

function probe(file) {
  const out = execSync(`ffprobe -v error -print_format json -show_streams -show_format "${file}"`, { encoding: 'utf8' });
  return JSON.parse(out);
}

async function waitJobDone(page, timeoutMs = 300000) {
  const start = Date.now();
  for (;;) {
    const done = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-job-id]')];
      return rows.some((r) => r.textContent.includes('done'));
    });
    if (done) return true;
    if (Date.now() - start > timeoutMs) return false;
    await page.waitForTimeout(5000);
  }
}

const SIZES_ALL = [
  { name: '1920', w: 1920, h: 1080, dsf: 1 },
  { name: '150pct', w: 1280, h: 720, dsf: 1.5 },
  { name: '1366', w: 1366, h: 768, dsf: 1 },
  { name: '1280', w: 1280, h: 720, dsf: 1 },
  { name: '1024', w: 1024, h: 768, dsf: 1 },
];
const SIZES = process.env.V121_SIZES
  ? SIZES_ALL.filter((s) => process.env.V121_SIZES.split(',').includes(s.name))
  : SIZES_ALL;
const NO_EXPORT = process.env.V121_NO_EXPORT === '1';

const browser = await chromium.launch({ executablePath: EXE });
const pageErrors = [];
const results = {};

for (const s of SIZES) {
  console.log(`\n[phase6] ${s.name} (${s.w}x${s.h}${s.dsf !== 1 ? `, dsf ${s.dsf}` : ''})`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { pageErrors.push(`phase6/${s.name}: ${e}`); console.log(`  !! pageerror ${s.name}: ${e}`); });
  page.on('console', (m) => { if (m.type() === 'error') { pageErrors.push(`phase6/${s.name} console: ${m.text()}`); console.log(`  !! console-error ${s.name}: ${m.text()}`); } });
  page.on('crash', () => { pageErrors.push(`phase6/${s.name}: RENDERER CRASH`); console.log(`  !! RENDERER CRASH ${s.name}`); });
  try {
    await newProject(page);
    const added = await importAndAdd(page, FIX.a, 'v121-a.webm');
    if (!added) throw new Error('fixture clip never landed on the timeline');

    // ---- Export menu (unchanged, CapCut order) ----
    const menu = await openExportMenu(page);
    for (const item of ['Share for review', 'Share as presentation', 'Share on social', 'Download']) {
      check(`menu/${s.name}: "${item}" present`, (await menu.locator('[role="menuitem"]', { hasText: item }).count()) > 0);
    }
    await menu.locator('[role="menuitem"]', { hasText: 'Download' }).first().click();
    await page.waitForTimeout(600);
    const dialog = page.locator('[role="dialog"][aria-label="Export and share"]');
    check(`panel/${s.name}: Download panel opens`, (await dialog.count()) > 0);

    // ---- Option sets (CapCut's list, unchanged by Phase 6) ----
    const res = await readSelectOptions(page, 'Resolution');
    check(`options/${s.name}: resolutions 360/480/720/1080/1440/2160`, JSON.stringify(res) === JSON.stringify(['360', '480', '720', '1080', '1440', '2160']), `got ${JSON.stringify(res)}`);
    const qual = await readSelectOptions(page, 'Quality');
    check(`options/${s.name}: qualities high/recommended/fast`, JSON.stringify(qual) === JSON.stringify(['high', 'recommended', 'fast']), `got ${JSON.stringify(qual)}`);
    const fps = await readSelectOptions(page, 'Frame rate');
    check(`options/${s.name}: fps 24/25/30/50/60`, JSON.stringify(fps) === JSON.stringify(['24', '25', '30', '50', '60']), `got ${JSON.stringify(fps)}`);
    const fmt = await readSelectOptions(page, 'Format');
    check(`options/${s.name}: formats mp4/webm/mov`, JSON.stringify(fmt) === JSON.stringify(['mp4', 'webm', 'mov']), `got ${JSON.stringify(fmt)}`);

    // ---- Native UI degrades honestly on web (no bridge here) ----
    const bridge = await page.evaluate(() => typeof window.vidoraDesktop);
    check(`native/${s.name}: no desktop bridge in the web build`, bridge === 'undefined', `typeof=${bridge}`);
    check(`native/${s.name}: no "Desktop export" badge on web`, (await page.getByText('Desktop export — this file is made with FFmpeg').count()) === 0);
    check(`native/${s.name}: MP3 audio button absent on web`, (await page.getByRole('button', { name: /Audio only \(MP3\)/ }).count()) === 0);
    check(`native/${s.name}: WAV audio button present`, (await page.getByRole('button', { name: /Audio only \(WAV\)/ }).count()) === 1);
    check(`native/${s.name}: "Show in folder" never appears on web`, (await page.getByRole('button', { name: 'Show in folder' }).count()) === 0);

    // ---- Real web export still works (MP4 480p 30fps, 6 s clip) ----
    if (!NO_EXPORT) {
      await setSelect(page, 'Resolution', '480');
      await setSelect(page, 'Frame rate', '30');
      await setSelect(page, 'Quality', 'recommended');
      await setSelect(page, 'Format', 'mp4');
      const outFile = path.join(OUT, `export-${s.name}.mp4`);
      const dlPromise = page.waitForEvent('download', { timeout: 300000 });
      await dialog.getByRole('button', { name: 'Export', exact: true }).click();
      const done = await waitJobDone(page);
      check(`export/${s.name}: queue job reaches done`, done);
      const row = page.locator('[data-job-id]').first();
      check(`export/${s.name}: done job offers "Download again"`, (await row.getByRole('button', { name: 'Download again' }).count()) > 0);
      check(`export/${s.name}: done web job has no "Show in folder"`, (await row.getByRole('button', { name: 'Show in folder' }).count()) === 0);
      let size = 0;
      try {
        const dl = await dlPromise;
        await dl.saveAs(outFile);
        size = fs.existsSync(outFile) ? fs.statSync(outFile).size : 0;
      } catch (e) {
        check(`export/${s.name}: download event fired`, false, String(e.message ?? e));
      }
      check(`export/${s.name}: MP4 downloads (>10 KB)`, size > 10000, `${outFile} ${size} B`);
      if (size > 0) {
        const info = probe(outFile);
        const video = info.streams.find((st) => st.codec_type === 'video');
        const audio = info.streams.find((st) => st.codec_type === 'audio');
        check(`export/${s.name}: video is H.264 480p`, video?.codec_name === 'h264' && video?.height === 480, `${video?.codec_name} ${video?.width}x${video?.height}`);
        check(`export/${s.name}: video is 30 fps`, video?.r_frame_rate === '30/1', `${video?.r_frame_rate}`);
        check(`export/${s.name}: duration ~6 s`, Number(info.format.duration) > 5.5 && Number(info.format.duration) < 6.5, `${info.format.duration}s`);
        // This headless shell has NO AAC encoder (the panel says so) —
        // MP4 is honestly video-only here, exactly as PARITY L-EXPORT
        // documents. The job must carry that warning (not a silent drop).
        const rowText = await row.innerText();
        check(`export/${s.name}: MP4 job warns AAC unavailable (honest video-only fallback)`, rowText.includes('AAC is not available'), rowText.slice(0, 120));
        check(`export/${s.name}: no audio track (AAC unavailable in this shell)`, !audio, audio?.codec_name ?? 'none');
      }

      // 1920 only: the audio mix itself IS provable here — WebM/Opus
      // encodes fine in this shell. A second export (WebM) must carry
      // an Opus audio track, proving the mix flows into the export.
      if (s.name === '1920') {
        await setSelect(page, 'Format', 'webm');
        const rowsBefore = await page.locator('[data-job-id]').count();
        const webmFile = path.join(OUT, 'export-1920.webm');
        const dl2 = page.waitForEvent('download', { timeout: 300000 });
        await dialog.getByRole('button', { name: 'Export', exact: true }).click();
        let webmDone = false;
        const start2 = Date.now();
        for (;;) {
          const n = await page.locator('[data-job-id]').count();
          if (n > rowsBefore) {
            const last = page.locator('[data-job-id]').nth(n - 1);
            if ((await last.innerText()).includes('done')) { webmDone = true; break; }
          }
          if (Date.now() - start2 > 300000) break;
          await page.waitForTimeout(5000);
        }
        check(`export/1920: WebM job reaches done`, webmDone);
        let wsize = 0;
        try {
          const dl = await dl2;
          await dl.saveAs(webmFile);
          wsize = fs.existsSync(webmFile) ? fs.statSync(webmFile).size : 0;
        } catch (e) {
          check(`export/1920: WebM download event fired`, false, String(e.message ?? e));
        }
        check(`export/1920: WebM downloads (>10 KB)`, wsize > 10000, `${webmFile} ${wsize} B`);
        if (wsize > 0) {
          const winfo = probe(webmFile);
          const waudio = winfo.streams.find((st) => st.codec_type === 'audio');
          const wvideo = winfo.streams.find((st) => st.codec_type === 'video');
          check(`export/1920: WebM video is VP9 480p`, wvideo?.codec_name === 'vp9' && wvideo?.height === 480, `${wvideo?.codec_name} ${wvideo?.width}x${wvideo?.height}`);
          check(`export/1920: WebM audio track is Opus (mix flows into export)`, waudio?.codec_name === 'opus', waudio?.codec_name ?? 'none');
        }
      }
    }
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
