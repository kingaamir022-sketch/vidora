#!/usr/bin/env node
/** Vidora v1.0.16 — verify: timeline SEGMENT model for effects + filter tools (GAP-02/03/06).
 * Covers the Phase 1 spec §C/§B/§I:
 *  §C.1 "+" / drag create a segment on the track above the clip at the playhead (2 s default).
 *  §C.2 plain tile-body click does NOT apply (only selects/highlights the tile).
 *  §C.3 segment selectable (teal outline), movable, resizable from both edges, Backspace deletes, clip untouched.
 *  §C.4 segment Basic panel: effect params, or Intensity only for filter tools.
 *  §C.5 effect applies ONLY inside the span — preview AND real export (MP4 frames probed).
 *  §C.6 moving / trimming / splitting the clip underneath: segment stays put (absolute span);
 *      split keeps the segment on the left half (original clip id).
 *  §I.3 trim grow-back to the true source length (and cap at source length).
 *  §I.5 preview click selects the clip; canvas drag moves it as ONE undo step.
 *  §B regressions: split at playhead, magnet snap + gap close, multi-select + empty deselect,
 *      hidden/locked tracks, zoom controls, timecode HH:MM:SS:FF.
 * Run: node audit/capcut-fix/v116/verify.mjs (dev server :5200). */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v116', 'verify');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const VIDEO = '/tmp/v116-square.webm'; // 10 s, 1080x1080 testsrc2, VP9
const SHORT = '/tmp/v116-short.webm'; // 6 s, 1080x1080 testsrc2, VP9 (export test)
const ZOOM = 24; // default timeline zoom px/s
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
async function readPlayheadSeconds(page) {
  const t = await page.locator('span[aria-label="Timecode"]').first().textContent().catch(() => null);
  if (!t) return null;
  const m = t.trim().match(/^(\d+):(\d+):(\d+):(\d+)/);
  if (!m) return null;
  return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 30;
}
/** Click the timeline ruler at `seconds` (zoom 24 px/s, no scroll at 10 s). */
async function seekTo(page, seconds) {
  const box = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().boundingBox();
  if (!box) return false;
  await page.mouse.click(box.x + seconds * ZOOM, box.y + 12);
  await page.waitForTimeout(1500);
  const ph = await readPlayheadSeconds(page);
  return ph !== null && Math.abs(ph - seconds) < 0.2;
}
/** Mean channel spread over the preview centre: ~0 when greyscale, large when colour. */
async function colorSpread(page) {
  return page.evaluate(() => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const img = ctx.getImageData(0, 0, W, H).data;
    let sum = 0, n = 0;
    for (let y = Math.floor(H * 0.35); y < Math.floor(H * 0.65); y += 6) {
      for (let x = Math.floor(W * 0.4); x < Math.floor(W * 0.6); x += 6) {
        const i = (y * W + x) * 4;
        sum += Math.abs(img[i] - img[i + 1]) + Math.abs(img[i + 1] - img[i + 2]);
        n++;
      }
    }
    return n ? sum / n / 2 : null;
  });
}
/** Mean brightness (0-255) over the preview centre — ~0 when the video track is hidden. */
async function canvasMean(page) {
  return page.evaluate(() => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const img = ctx.getImageData(0, 0, W, H).data;
    let sum = 0, n = 0;
    for (let y = Math.floor(H * 0.35); y < Math.floor(H * 0.65); y += 6) {
      for (let x = Math.floor(W * 0.4); x < Math.floor(W * 0.6); x += 6) {
        const i = (y * W + x) * 4;
        sum += (img[i] + img[i + 1] + img[i + 2]) / 3;
        n++;
      }
    }
    return n ? sum / n : null;
  });
}
async function probe(page, seconds, wantGray, label) {
  await seekTo(page, seconds);
  let spread = null;
  for (let i = 0; i < 3; i++) {
    spread = await colorSpread(page);
    if (spread === null) break;
    if (wantGray ? spread < 12 : spread > 20) break;
    await page.waitForTimeout(1200);
  }
  check(`${label}: t=${seconds}s is ${wantGray ? 'GREY (effect on)' : 'COLOUR (effect off)'}`, spread !== null && (wantGray ? spread < 12 : spread > 20), `spread ${spread === null ? 'null' : spread.toFixed(1)}`);
}
async function segmentInfo(page, index = 0) {
  const loc = page.locator('[data-testid="effect-segment"]').nth(index);
  if ((await loc.count()) === 0) return null;
  const title = await loc.getAttribute('title');
  const box = await loc.boundingBox();
  const m = title ? title.match(/([\d.]+)s–([\d.]+)s/) : null;
  return { box, count: await page.locator('[data-testid="effect-segment"]').count(), end: m ? +m[2] : null, start: m ? +m[1] : null, title };
}
async function segmentCount(page) {
  return page.locator('[data-testid="effect-segment"]').count();
}
/** Clip geometry from the DOM: start from its x position, duration from its title. */
async function clipInfo(page, namePrefix) {
  const loc = page.locator(`section[aria-label="Timeline"] [title^="${namePrefix}"]`).first();
  if ((await loc.count()) === 0) return null;
  const container = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().boundingBox();
  const box = await loc.boundingBox();
  const title = await loc.getAttribute('title');
  const m = title ? title.match(/· ([\d.]+)s ·/) : null;
  return { box, count: await page.locator(`section[aria-label="Timeline"] [title^="${namePrefix}"]`).count(), duration: m ? +m[1] : null, start: container && box ? +(((box.x - container.x) / ZOOM).toFixed(2)) : null, title };
}
async function clipCount(page, namePrefix) {
  return page.locator(`section[aria-label="Timeline"] [title^="${namePrefix}"]`).count();
}
/** Number of timeline clips with the white selection ring. */
async function selectedClipCount(page) {
  return page.evaluate(() => {
    const els = document.querySelectorAll('section[aria-label="Timeline"] div[role="button"]');
    let n = 0;
    els.forEach((el) => { if (el.className.includes('ring-white')) n++; });
    return n;
  });
}
async function openTab(page, name) {
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: name });
  await tab.first().scrollIntoViewIfNeeded().catch(() => {});
  await tab.first().click();
  await page.waitForTimeout(800);
}
async function dragBy(page, x, y, dx) {
  // v114 pattern: ONE move call with steps. A loop of separate move
  // calls loses exactly one step at the start (the first pointermove
  // after pointerdown + setPointerCapture is dropped) — the drag then
  // lands one step short (proven: +72px landed at 2.77s with the loop,
  // exactly 3.00s with this pattern).
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 12 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await page.waitForTimeout(400);
}
/** Click a track-header button (Hide/Lock/...) for the named track. */
async function trackHeaderButton(page, trackName, label) {
  return page.evaluate(({ trackName, label }) => {
    const section = document.querySelector('section[aria-label="Timeline"]');
    if (!section) return false;
    const rows = section.querySelectorAll('div.flex.h-14');
    for (const row of rows) {
      if (row.textContent.includes(trackName)) {
        const btn = row.querySelector(`button[aria-label="${label}"]`);
        if (btn) { btn.click(); return true; }
      }
    }
    return false;
  }, { trackName, label });
}
/** Read the stored project from localStorage (after autosave flush). */
async function storedProject(page) {
  await page.waitForTimeout(4000);
  return page.evaluate(() => {
    try {
      const all = JSON.parse(localStorage.getItem('vidora.projects.v1') ?? '[]');
      for (const p of all) {
        const segs = (p.tracks ?? []).flatMap((t) => t.segments ?? []);
        if (segs.length > 0 || (p.tracks ?? []).some((t) => (t.clips ?? []).some((c) => c.name.startsWith('v116-')))) return p;
      }
      return null;
    } catch { return null; }
  });
}
/** Channel spread of one frame of a video file at time t (node-side ffmpeg probe). */
function fileFrameSpread(file, t) {
  const buf = execSync(`ffmpeg -v error -ss ${t} -i "${file}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -s 160x90 -`, { maxBuffer: 10 * 1024 * 1024 });
  const W = 160, H = 90;
  let sum = 0, n = 0;
  for (let y = Math.floor(H * 0.35); y < Math.floor(H * 0.65); y += 2) {
    for (let x = Math.floor(W * 0.4); x < Math.floor(W * 0.6); x += 2) {
      const i = (y * W + x) * 3;
      sum += Math.abs(buf[i] - buf[i + 1]) + Math.abs(buf[i + 1] - buf[i + 2]);
      n++;
    }
  }
  return n ? sum / n / 2 : null;
}

const SIZES = [
  { name: '1920', w: 1920, h: 1080, dsf: 1 },
  { name: '150pct', w: 1280, h: 720, dsf: 1.5 },
  { name: '1366', w: 1366, h: 768, dsf: 1 },
  { name: '1280', w: 1280, h: 720, dsf: 1 },
  { name: '1024', w: 1024, h: 768, dsf: 1 },
];
const EXPORT_SIZES = ['1920', '150pct', '1366', '1024'];
const browser = await chromium.launch({ executablePath: EXE });
const pageErrors = [];
const results = {};

for (const s of SIZES) {
  console.log(`\n[segments] ${s.name} (${s.w}x${s.h}${s.dsf !== 1 ? `, dsf ${s.dsf}` : ''})`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(`segments/${s.name}: ${e}`));
  await newProject(page);
  if (!(await importAndAdd(page, VIDEO, 'v116-square'))) { await ctx.close(); continue; }
  const clip = page.locator('section[aria-label="Timeline"] [title^="v116-square"]').first();
  await clip.click();
  await page.waitForTimeout(400);

  // ---- §I.3 trim grow-back: end edge -2s, back +2s, then +1s past the source end ----
  {
    const info0 = await clipInfo(page, 'v116-square');
    check(`trim/${s.name}: clip starts at 10.00s duration`, info0 !== null && info0.duration === 10, info0 ? info0.title : 'none');
    const endHandle = clip.locator('[data-edge="end"]').first();
    const hb = await endHandle.boundingBox();
    if (hb) {
      await dragBy(page, hb.x + hb.width / 2, hb.y + hb.height / 2, -2 * ZOOM);
      let info = await clipInfo(page, 'v116-square');
      check(`trim/${s.name}: end-edge drag trims the clip to 8.00s`, info !== null && info.duration === 8, info ? info.title : 'none');
      const hb2 = await clip.locator('[data-edge="end"]').first().boundingBox();
      await dragBy(page, hb2.x + hb2.width / 2, hb2.y + hb2.height / 2, 2 * ZOOM);
      info = await clipInfo(page, 'v116-square');
      check(`trim/${s.name}: end-edge drag grows it BACK to 10.00s (true source length)`, info !== null && info.duration === 10, info ? info.title : 'none');
      const hb3 = await clip.locator('[data-edge="end"]').first().boundingBox();
      await dragBy(page, hb3.x + hb3.width / 2, hb3.y + hb3.height / 2, 1 * ZOOM);
      info = await clipInfo(page, 'v116-square');
      check(`trim/${s.name}: dragging past the source end caps at 10.00s`, info !== null && info.duration === 10, info ? info.title : 'none');
    } else check(`trim/${s.name}: clip end handle found`, false);
  }

  // ---- §C.2 tile-body click does NOT apply; "+" creates a segment at the playhead ----
  await openTab(page, 'Effects');
  await page.locator('nav[aria-label="Panel sections"]').getByRole('button', { name: 'Classic', exact: true }).first().click();
  await page.waitForTimeout(600);
  const tileBody = page.locator('.panel-content div[draggable="true"]', { hasText: 'Grayscale' }).first().locator('button').first();
  await tileBody.click();
  await page.waitForTimeout(500);
  check(`seg/${s.name}: plain tile-body click creates NO segment (§C.2)`, (await segmentCount(page)) === 0);
  check(`seg/${s.name}: tile-body click highlights the tile (aria-pressed)`, (await tileBody.getAttribute('aria-pressed')) === 'true');
  await page.locator('.panel-content').getByRole('button', { name: 'Apply Grayscale', exact: true }).first().click();
  await page.waitForTimeout(600);
  let info = await segmentInfo(page);
  check(`seg/${s.name}: "+" creates a segment`, info !== null && info.count === 1, info ? info.title : 'none');
  if (info) {
    check(`seg/${s.name}: segment span is 0.00s–2.00s (2 s default at playhead 0)`, info.start === 0 && info.end === 2, info.title);
    const clipBox = await clip.boundingBox();
    check(`seg/${s.name}: segment sits on the track ABOVE the clip`, !!clipBox && !!info.box && info.box.y < clipBox.y - 20, `seg y ${info.box.y.toFixed(0)} vs clip y ${clipBox.y.toFixed(0)}`);
  }
  const basic = page.locator('aside[aria-label="Basic"]');
  check(`seg/${s.name}: selecting the segment opens the right-rail Basic panel`, (await basic.count()) > 0);
  if ((await basic.count()) > 0) {
    check(`seg/${s.name}: Basic panel has the Grayscale Intensity slider`, (await basic.getByRole('slider', { name: 'Grayscale intensity' }).count()) > 0);
  }
  await page.screenshot({ path: path.join(OUT, `seg-created-${s.name}.png`) });

  // ---- Pixel probe: effect only within the span ----
  await probe(page, 5, false, `seg/${s.name}: outside span`);
  await probe(page, 1, true, `seg/${s.name}: inside span`);

  // ---- Move: drag the segment body +3 s ----
  info = await segmentInfo(page);
  if (info?.box) {
    const cx = info.box.x + info.box.width / 2, cy = info.box.y + info.box.height / 2;
    await dragBy(page, cx, cy, 3 * ZOOM);
    info = await segmentInfo(page);
    check(`seg/${s.name}: drag moves the segment to 3.00s–5.00s`, info !== null && info.start === 3 && info.end === 5, info ? info.title : 'none');
    await probe(page, 1, false, `seg/${s.name}: after move, t=1s`);
    await probe(page, 4, true, `seg/${s.name}: after move, t=4s`);
    await page.screenshot({ path: path.join(OUT, `seg-moved-${s.name}.png`) });
  } else {
    check(`seg/${s.name}: segment found for move drag`, false);
  }

  // ---- Resize start edge (-1 s) then end edge (+1 s) ----
  info = await segmentInfo(page);
  if (info?.box) {
    const startHandle = page.locator('[data-testid="effect-segment"] span[data-edge="start"]').first();
    const hb = await startHandle.boundingBox();
    if (hb) {
      await dragBy(page, hb.x + hb.width / 2, hb.y + hb.height / 2, -1 * ZOOM);
      info = await segmentInfo(page);
      check(`seg/${s.name}: start-edge drag grows it to 2.00s–5.00s (end stays)`, info !== null && info.start === 2 && info.end === 5, info ? info.title : 'none');
    } else check(`seg/${s.name}: start edge handle found`, false);
    const endHandle = page.locator('[data-testid="effect-segment"] span[data-edge="end"]').first();
    const eb = await endHandle.boundingBox();
    if (eb) {
      await dragBy(page, eb.x + eb.width / 2, eb.y + eb.height / 2, 1 * ZOOM);
      info = await segmentInfo(page);
      check(`seg/${s.name}: end-edge drag grows it to 2.00s–6.00s (start stays)`, info !== null && info.start === 2 && info.end === 6, info ? info.title : 'none');
    } else check(`seg/${s.name}: end edge handle found`, false);
    await page.screenshot({ path: path.join(OUT, `seg-resized-${s.name}.png`) });
  }

  // ---- §C.6 moving the clip underneath: the segment stays put (absolute span) ----
  {
    await clip.click();
    await page.waitForTimeout(300);
    const cb = await clip.boundingBox();
    await dragBy(page, cb.x + cb.width / 2, cb.y + cb.height / 2, 2 * ZOOM);
    let ci = await clipInfo(page, 'v116-square');
    check(`c6/${s.name}: clip drag moves the clip to start 2.00s`, ci !== null && ci.start === 2, ci ? `start ${ci.start}` : 'none');
    info = await segmentInfo(page);
    check(`c6/${s.name}: segment does NOT follow the clip move (stays 2.00s–6.00s)`, info !== null && info.start === 2 && info.end === 6, info ? info.title : 'none');
    const cb2 = await clip.boundingBox();
    await dragBy(page, cb2.x + cb2.width / 2, cb2.y + cb2.height / 2, -2 * ZOOM);
    ci = await clipInfo(page, 'v116-square');
    check(`c6/${s.name}: clip drag back to start 0.00s`, ci !== null && ci.start === 0, ci ? `start ${ci.start}` : 'none');
    info = await segmentInfo(page);
    check(`c6/${s.name}: segment still 2.00s–6.00s after the clip returns`, info !== null && info.start === 2 && info.end === 6, info ? info.title : 'none');
  }

  // ---- §C.6 trimming the clip underneath: the segment stays put ----
  {
    const eh = await clip.locator('[data-edge="end"]').first().boundingBox();
    await dragBy(page, eh.x + eh.width / 2, eh.y + eh.height / 2, -2 * ZOOM);
    let ci = await clipInfo(page, 'v116-square');
    check(`c6/${s.name}: clip trimmed to 8.00s`, ci !== null && ci.duration === 8, ci ? ci.title : 'none');
    info = await segmentInfo(page);
    check(`c6/${s.name}: segment stays 2.00s–6.00s while the clip is trimmed`, info !== null && info.start === 2 && info.end === 6, info ? info.title : 'none');
    const eh2 = await clip.locator('[data-edge="end"]').first().boundingBox();
    await dragBy(page, eh2.x + eh2.width / 2, eh2.y + eh2.height / 2, 2 * ZOOM);
    ci = await clipInfo(page, 'v116-square');
    check(`c6/${s.name}: clip grows back to 10.00s`, ci !== null && ci.duration === 10, ci ? ci.title : 'none');
  }

  // ---- §C.6 + §B split at the playhead: segment stays on the left half ----
  {
    await seekTo(page, 5);
    await clip.click();
    await page.waitForTimeout(300);
    await page.locator('section[aria-label="Timeline"] button[aria-label="Split at playhead"]').first().click();
    await page.waitForTimeout(600);
    const n = await clipCount(page, 'v116-square');
    check(`split/${s.name}: split at 5s makes 2 clips`, n === 2, `count ${n}`);
    const left = await clipInfo(page, 'v116-square');
    const right = await clipInfo(page, 'v116-square.webm (2)');
    check(`split/${s.name}: left clip is 0–5s, right clip is 5–10s`, left !== null && left.duration === 5 && left.start === 0 && right !== null && right.duration === 5 && right.start === 5, `left ${left?.start}/${left?.duration} right ${right?.start}/${right?.duration}`);
    info = await segmentInfo(page);
    check(`split/${s.name}: segment stays 2.00s–6.00s on the left half (original clip id)`, info !== null && info.start === 2 && info.end === 6, info ? info.title : 'none');
    await page.screenshot({ path: path.join(OUT, `seg-split-${s.name}.png`) });
  }

  // ---- Backspace deletes the segment, never the clip ----
  await page.locator('[data-testid="effect-segment"]').first().click();
  await page.waitForTimeout(300);
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(500);
  check(`seg/${s.name}: Backspace deletes the segment`, (await segmentCount(page)) === 0);
  check(`seg/${s.name}: BOTH clips survive Backspace`, (await clipCount(page, 'v116-square')) === 2);
  check(`seg/${s.name}: Basic panel closes after delete (Details returns)`, (await page.locator('aside[aria-label="Basic"]').count()) === 0);

  // ---- Tools click creates a tool segment (Intensity only) on the right clip ----
  const rightClip = page.locator('section[aria-label="Timeline"] [title^="v116-square.webm (2)"]').first();
  await rightClip.click();
  await page.waitForTimeout(400);
  await openTab(page, 'Filters');
  const tools = page.locator('section[aria-label="Filter tools"]');
  await tools.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(400);
  await tools.getByRole('button', { name: 'Enhance', exact: false }).first().click();
  await page.waitForTimeout(600);
  info = await segmentInfo(page);
  check(`seg/${s.name}: Tools click creates a segment`, info !== null && info.count === 1, info ? info.title : 'none');
  if (info) {
    check(`seg/${s.name}: tool segment is labelled (tool) and sits at the playhead 5.00s–7.00s`, info.title.includes('(tool)') && info.start === 5 && info.end === 7, info.title);
  }
  await page.locator('[data-testid="effect-segment"]').first().click();
  await page.waitForTimeout(400);
  const toolBasic = page.locator('aside[aria-label="Basic"]');
  check(`seg/${s.name}: tool segment opens Basic with ONLY an Intensity slider`, (await toolBasic.count()) > 0 && (await toolBasic.getByText('Intensity only').count()) > 0);
  await page.screenshot({ path: path.join(OUT, `seg-tool-${s.name}.png`) });

  // ---- Drag-and-drop from the Effects panel creates a segment ----
  await openTab(page, 'Effects');
  await page.locator('nav[aria-label="Panel sections"]').getByRole('button', { name: 'Classic', exact: true }).first().click();
  await page.waitForTimeout(600);
  const tile = page.locator('.panel-content div[draggable="true"]', { hasText: 'Grayscale' }).first();
  try {
    await tile.dragTo(rightClip, { timeout: 8000 });
    await page.waitForTimeout(600);
  } catch (e) {
    check(`seg/${s.name}: drag-and-drop tile onto clip`, false, String(e).slice(0, 120));
  }
  check(`seg/${s.name}: drag creates a second segment (now 2)`, (await segmentCount(page)) === 2, `count ${await segmentCount(page)}`);

  // ---- Persistence: segments stored, whole-clip effects untouched ----
  const stored = await storedProject(page);
  const storedSegs = stored ? (stored.tracks ?? []).flatMap((t) => t.segments ?? []) : [];
  const storedClip = stored ? (stored.tracks ?? []).flatMap((t) => t.clips ?? []).find((c) => c.name === 'v116-square.webm') : null;
  check(`seg/${s.name}: segments persist in localStorage`, storedSegs.length === 2, JSON.stringify(storedSegs.map((g) => g.effect.name)));
  check(`seg/${s.name}: clip.effects stays empty (no whole-clip write)`, storedClip !== null && Array.isArray(storedClip.effects) && storedClip.effects.length === 0, JSON.stringify(storedClip?.effects));

  // ---- Undo / redo of the drag-created segment ----
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(500);
  check(`seg/${s.name}: Ctrl+Z undoes the drag-created segment (2 → 1)`, (await segmentCount(page)) === 1, `count ${await segmentCount(page)}`);
  await page.keyboard.press('Control+Shift+z');
  await page.waitForTimeout(500);
  check(`seg/${s.name}: Ctrl+Shift+Z redoes it (1 → 2)`, (await segmentCount(page)) === 2, `count ${await segmentCount(page)}`);

  // ---- §B magnet gap-close: move the right clip away, drag it back to ~5.2s — it snaps to 5.0 ----
  {
    await rightClip.click();
    await page.waitForTimeout(300);
    let rb = await rightClip.boundingBox();
    await dragBy(page, rb.x + rb.width / 2, rb.y + rb.height / 2, 2 * ZOOM);
    let ri = await clipInfo(page, 'v116-square.webm (2)');
    check(`magnet/${s.name}: right clip moved to start 7.00s (gap 5–7s)`, ri !== null && ri.start === 7, ri ? `start ${ri.start}` : 'none');
    rb = await rightClip.boundingBox();
    await dragBy(page, rb.x + rb.width / 2, rb.y + rb.height / 2, -43);
    ri = await clipInfo(page, 'v116-square.webm (2)');
    check(`magnet/${s.name}: dragging to ~5.2s snaps the gap closed to 5.00s`, ri !== null && ri.start === 5, ri ? `start ${ri.start}` : 'none');
  }

  // ---- §B selection: click, Ctrl+click multi-select, empty preview deselects ----
  {
    await clip.click();
    await page.waitForTimeout(300);
    check(`sel/${s.name}: click selects 1 clip`, (await selectedClipCount(page)) === 1);
    await page.keyboard.down('Control');
    await rightClip.click();
    await page.keyboard.up('Control');
    await page.waitForTimeout(300);
    check(`sel/${s.name}: Ctrl+click adds the second clip (2 selected)`, (await selectedClipCount(page)) === 2);
    const cv = await page.locator('#vidora-export-canvas').boundingBox();
    await page.mouse.click(cv.x + cv.width * 0.05, cv.y + cv.height / 2);
    await page.waitForTimeout(400);
    check(`sel/${s.name}: clicking empty preview space deselects all`, (await selectedClipCount(page)) === 0);
  }

  // ---- §B hidden / locked track ----
  {
    check(`track/${s.name}: Hide track button found for Video 1`, await trackHeaderButton(page, 'Video 1', 'Hide track'));
    await page.waitForTimeout(800);
    const meanHidden = await canvasMean(page);
    check(`track/${s.name}: hiding Video 1 makes the preview black`, meanHidden !== null && meanHidden < 5, `mean ${meanHidden === null ? 'null' : meanHidden.toFixed(1)}`);
    check(`track/${s.name}: Show track button found for Video 1`, await trackHeaderButton(page, 'Video 1', 'Show track'));
    await page.waitForTimeout(800);
    const meanShown = await canvasMean(page);
    check(`track/${s.name}: showing Video 1 brings the video back`, meanShown !== null && meanShown > 50, `mean ${meanShown === null ? 'null' : meanShown.toFixed(1)}`);
    check(`track/${s.name}: Lock track button found for Video 1`, await trackHeaderButton(page, 'Video 1', 'Lock track'));
    await page.waitForTimeout(300);
    await clip.click();
    await page.waitForTimeout(300);
    const lb = await clip.boundingBox();
    await dragBy(page, lb.x + lb.width / 2, lb.y + lb.height / 2, 2 * ZOOM);
    const li = await clipInfo(page, 'v116-square');
    check(`track/${s.name}: a locked track refuses the clip drag (start stays 0.00s)`, li !== null && li.start === 0, li ? `start ${li.start}` : 'none');
    await trackHeaderButton(page, 'Video 1', 'Unlock track');
    await page.waitForTimeout(300);
  }

  // ---- §I.5 preview click selects the clip; canvas drag moves it as ONE undo step ----
  {
    const cv = await page.locator('#vidora-export-canvas').boundingBox();
    await page.mouse.click(cv.x + cv.width / 2, cv.y + cv.height / 2);
    await page.waitForTimeout(500);
    check(`preview/${s.name}: clicking the video in the preview selects a clip`, (await selectedClipCount(page)) === 1, `selected ${await selectedClipCount(page)}`);
    await page.mouse.move(cv.x + cv.width / 2, cv.y + cv.height / 2);
    await page.mouse.down();
    await page.mouse.move(cv.x + cv.width / 2 + 100, cv.y + cv.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    let stored2 = await storedProject(page);
    let moved = stored2 ? (stored2.tracks ?? []).flatMap((t) => t.clips ?? []).filter((c) => c.name.startsWith('v116-square') && c.positionX) : [];
    check(`preview/${s.name}: canvas drag moves the clip (positionX set)`, moved.length === 1, JSON.stringify(moved.map((c) => c.positionX)));
    await page.keyboard.press('Control+z');
    stored2 = await storedProject(page);
    moved = stored2 ? (stored2.tracks ?? []).flatMap((t) => t.clips ?? []).filter((c) => c.name.startsWith('v116-square') && c.positionX) : [];
    check(`preview/${s.name}: ONE Ctrl+Z undoes the whole canvas drag (positionX back to 0)`, moved.length === 0, JSON.stringify(moved.map((c) => c.positionX)));
  }

  // ---- §B timecode format + zoom controls (last: zoom changes the px/s math) ----
  {
    await seekTo(page, 6);
    const tc = await page.locator('span[aria-label="Timecode"]').first().textContent();
    // The element shows "current  total" (two timecodes) — the first is the playhead.
    const tcFirst = (tc ?? '').trim().split(/\s+/)[0];
    check(`timecode/${s.name}: timecode reads HH:MM:SS:FF`, /^\d{2}:\d{2}:\d{2}:\d{2}$/.test(tcFirst), tc);
    const zoomSlider = page.locator('input[aria-label="Timeline zoom"]');
    const z0 = Number(await zoomSlider.inputValue());
    await page.locator('button[aria-label="Zoom in"]').first().click();
    await page.waitForTimeout(300);
    const z1 = Number(await zoomSlider.inputValue());
    check(`zoom/${s.name}: Zoom in button raises the zoom (${z0} → ${z1})`, z1 > z0, `${z0} → ${z1}`);
    await page.keyboard.press('Control+=');
    await page.waitForTimeout(300);
    const z2 = Number(await zoomSlider.inputValue());
    check(`zoom/${s.name}: Ctrl+= raises the zoom further (${z1} → ${z2})`, z2 > z1, `${z1} → ${z2}`);
    await page.keyboard.press('Control+-');
    await page.waitForTimeout(300);
    const z3 = Number(await zoomSlider.inputValue());
    check(`zoom/${s.name}: Ctrl+- lowers the zoom (${z2} → ${z3})`, z3 < z2, `${z2} → ${z3}`);
  }
  await page.screenshot({ path: path.join(OUT, `seg-final-${s.name}.png`) });
  results[s.name] = { segmentsFinal: await segmentCount(page) };
  await ctx.close();
}

// ---- §I.1 real export: segment resized to half the clip, export a short video, probe its frames ----
for (const name of EXPORT_SIZES) {
  const s = SIZES.find((x) => x.name === name);
  console.log(`\n[export] ${s.name} (${s.w}x${s.h}${s.dsf !== 1 ? `, dsf ${s.dsf}` : ''})`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(`export/${s.name}: ${e}`));
  await newProject(page);
  if (!(await importAndAdd(page, SHORT, 'v116-short'))) { await ctx.close(); continue; }
  const clip = page.locator('section[aria-label="Timeline"] [title^="v116-short"]').first();
  await clip.click();
  await page.waitForTimeout(400);
  await openTab(page, 'Effects');
  await page.locator('nav[aria-label="Panel sections"]').getByRole('button', { name: 'Classic', exact: true }).first().click();
  await page.waitForTimeout(600);
  await page.locator('.panel-content').getByRole('button', { name: 'Apply Grayscale', exact: true }).first().click();
  await page.waitForTimeout(600);
  // Resize the segment's end edge to 3.00s — exactly half the 6 s clip.
  let info = await segmentInfo(page);
  check(`export/${s.name}: segment created 0.00s–2.00s on the 6 s clip`, info !== null && info.start === 0 && info.end === 2, info ? info.title : 'none');
  const endHandle = page.locator('[data-testid="effect-segment"] span[data-edge="end"]').first();
  const eb = await endHandle.boundingBox();
  if (eb) {
    await dragBy(page, eb.x + eb.width / 2, eb.y + eb.height / 2, 1 * ZOOM);
    info = await segmentInfo(page);
    check(`export/${s.name}: end-edge drag resizes the segment to 0.00s–3.00s (half the clip)`, info !== null && info.start === 0 && info.end === 3, info ? info.title : 'none');
  } else check(`export/${s.name}: segment end handle found`, false);
  await probe(page, 1.5, true, `export/${s.name}: preview inside half`);
  await probe(page, 4.5, false, `export/${s.name}: preview outside half`);
  // Real export: Export menu → Download → dialog → Export → browser download.
  const outFile = path.join(OUT, `export-${s.name}.mp4`);
  const dlPromise = page.waitForEvent('download', { timeout: 300000 });
  await page.getByRole('button', { name: 'Export', exact: true }).first().click();
  await page.waitForTimeout(600);
  const menuItem = page.locator('[role="menu"][aria-label="Export menu"] [role="menuitem"]', { hasText: 'Download' });
  await menuItem.click();
  await page.waitForTimeout(800);
  const dialog = page.locator('[role="dialog"][aria-label="Export and share"]');
  check(`export/${s.name}: Export dialog opens`, (await dialog.count()) > 0);
  const qualitySel = dialog.locator('label', { hasText: 'Quality' }).locator('select');
  await qualitySel.selectOption('fast').catch(() => {});
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();
  let exported = null;
  try {
    const dl = await dlPromise;
    await dl.saveAs(outFile);
    exported = outFile;
    check(`export/${s.name}: export completes and downloads an MP4`, fs.existsSync(outFile) && fs.statSync(outFile).size > 10000, `${path.basename(outFile)} ${fs.existsSync(outFile) ? fs.statSync(outFile).size : 0} B`);
  } catch (e) {
    check(`export/${s.name}: export completes and downloads an MP4`, false, `no download within 300 s: ${String(e).slice(0, 100)}`);
  }
  if (exported) {
    const inSpread = fileFrameSpread(exported, 1.5);
    check(`export/${s.name}: exported frame at 1.5s (inside half) is GREY`, inSpread !== null && inSpread < 12, `spread ${inSpread === null ? 'null' : inSpread.toFixed(1)}`);
    const outSpread = fileFrameSpread(exported, 4.5);
    check(`export/${s.name}: exported frame at 4.5s (outside half) is COLOUR`, outSpread !== null && outSpread > 20, `spread ${outSpread === null ? 'null' : outSpread.toFixed(1)}`);
  }
  await page.screenshot({ path: path.join(OUT, `export-done-${s.name}.png`) });
  results[`export-${s.name}`] = { file: exported };
  await ctx.close();
}

check('0 page errors across all pages', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(OUT, 'verify.json'), JSON.stringify({ checks, fails, pageErrors, results }, null, 2));
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ` — FAILURES: ${fails.join(' | ')}` : ''}`);
process.exit(fails.length ? 1 : 0);
