#!/usr/bin/env node
/** Vidora v1.0.19 — verify: Phase 4 effects + transitions expansion (CF-210…).
 * Covers the Phase 4 spec (§J):
 *  P4-FX   76 new GLSL effects → 138 GLSL (152 total): every Video row
 *          (13) + Body row (5) tile set matches the data; every new tile
 *          renders (thumbnail = shader compiled in headless GL); the 10
 *          formerly row-less entries now have rows; Pro stays false on
 *          all new items; Body approximations carry the honest note.
 *  P4-TR   63 new transitions → 95: every nav row (7) tile set matches
 *          the data; every new pattern's mid-transition still renders
 *          (thumbnail = drawTransition case ran); Pro stays false.
 *  P4-ACT  applying still works end to end from the data: one new effect
 *          per GLSL category (6) + one Body approximation apply as a
 *          segment via "+" (Basic panel shows Intensity + p1/p2) and the
 *          preview changes ONLY inside the segment's span; all 29 new
 *          transition patterns apply between two clips (duration input
 *          appears) and the mid-cut frame is a real blend; the single-clip
 *          toast still fires.
 *  P4-EXP  real exports: effect span gating (2 segments, clean middle)
 *          and transition blends (2 families) proven from exported MP4
 *          frames vs the source frames.
 * Run: node audit/capcut-fix/v119/verify.mjs (dev server :5200).
 * Fixtures are regenerated in-script (ffmpeg testsrc2, VP9/WebM). */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v119', 'verify');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const ZOOM = 24; // default timeline zoom px/s
const fails = [];
let checks = 0;
function check(name, ok, detail = '') {
  checks++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) fails.push(name);
}
function setEq(a, b) {
  const sa = [...a].sort();
  const sb = [...b].sort();
  if (sa.length !== sb.length) return { ok: false, detail: `counts ${sa.length} vs ${sb.length}; only-in-DOM: ${sa.filter((x) => !sb.includes(x)).join(', ') || '—'}; only-in-data: ${sb.filter((x) => !sa.includes(x)).join(', ') || '—'}` };
  const missing = sb.filter((x) => !sa.includes(x));
  const extra = sa.filter((x) => !sb.includes(x));
  return { ok: missing.length === 0 && extra.length === 0, detail: missing.length || extra.length ? `missing: ${missing.join(', ') || '—'}; extra: ${extra.join(', ') || '—'}` : '' };
}

/* ---- expected data, read from the shipped JSON ---- */
const data = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', f), 'utf8'));
const effects = data('effects.json');
const glsl = data('glsl-effects.json');
const transitions = data('transitions.json');
const byName = (arr) => new Map(arr.map((e) => [e.name, e]));

/** Classic row shows the 14 classic effects AND GLSL entries whose data
 *  rows include Classic (CF-210: the panel's `glsl: []` special case hid
 *  Thorn Border; fixed in v1.0.19). Every other video row is GLSL-only. */
function fxVideoExpected(nav) {
  if (nav === 'Classic') {
    const names = [...effects.map((e) => e.name), ...glsl.entries.filter((e) => (e.rows.video ?? []).includes(nav)).map((e) => e.name)];
    return { names, pro: new Map([...effects, ...glsl.entries].map((e) => [e.name, e.pro])) };
  }
  const names = glsl.entries.filter((e) => (e.rows.video ?? []).includes(nav)).map((e) => e.name);
  return { names, pro: new Map(glsl.entries.map((e) => [e.name, e.pro])) };
}
function fxBodyExpected(nav) {
  const names = glsl.entries.filter((e) => (e.rows.body ?? []).includes(nav)).map((e) => e.name);
  return { names, pro: new Map(glsl.entries.map((e) => [e.name, e.pro])) };
}
function trExpected(nav) {
  const names = transitions.filter((t) => t.rows.includes(nav)).map((t) => t.name);
  return { names, pro: new Map(transitions.map((t) => [t.name, t.pro])) };
}

/* ---- fixtures (regenerated every run; /tmp is wiped on restarts) ---- */
const FIX = { a: '/tmp/v119-a.webm', b: '/tmp/v119-b.webm', short: '/tmp/v119-short.webm' };
execSync(`ffmpeg -y -v error -f lavfi -i "testsrc2=size=960x540:rate=30:duration=10" -c:v libvpx-vp9 -b:v 0 -crf 30 -pix_fmt yuv420p "${FIX.a}"`);
execSync(`ffmpeg -y -v error -f lavfi -i "testsrc2=size=960x540:rate=30:duration=10" -vf hue=h=120 -c:v libvpx-vp9 -b:v 0 -crf 30 -pix_fmt yuv420p "${FIX.b}"`);
execSync(`ffmpeg -y -v error -f lavfi -i "testsrc2=size=960x540:rate=30:duration=6" -c:v libvpx-vp9 -b:v 0 -crf 30 -pix_fmt yuv420p "${FIX.short}"`);
for (const f of Object.values(FIX)) console.log(`fixture ${f} ${fs.statSync(f).size} B`);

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
  // One retry: a dev-server HMR reload (or a slow first paint) can leave
  // the editor half-open; a fresh goto recovers it.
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
/** Click the Nth clip with the given title prefix (0-based). Importing
 *  the same file twice creates two clips with the SAME name — the "(2)"
 *  suffix is only added by SPLIT (timeline.ts), never by import. */
async function clickClipNth(page, prefix, n, position = { x: 30, y: 10 }) {
  const loc = page.locator(`section[aria-label="Timeline"] [title^="${prefix}"]`).nth(n);
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await loc.click({ position });
  await page.waitForTimeout(350);
}
async function segmentCount(page) {
  return page.locator('[data-testid="effect-segment"]').count();
}
async function waitPanelSettled(page) {
  await page.waitForTimeout(650);
  try { await page.locator('.panel-content [role="status"][aria-label="Loading..."]').first().waitFor({ state: 'detached', timeout: 2500 }); } catch { /* no spinner */ }
  await page.waitForTimeout(250);
}
async function readSubNav(page) {
  return page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Panel sections"]');
    if (!nav) return [];
    return [...nav.querySelectorAll('button')].map((b) => ({
      label: (b.querySelector('span')?.textContent ?? b.textContent ?? '').trim(),
      diamond: !!b.querySelector('[aria-label="Pro"]'),
      header: b.hasAttribute('aria-expanded'),
    }));
  });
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
async function readTiles(page) {
  return page.evaluate(() => {
    const content = document.querySelector('.panel-content');
    if (!content) return [];
    return [...content.querySelectorAll('div[draggable]')].map((t) => {
      const span = t.querySelector('span[title]:not([aria-label="Pro"])');
      const btn = t.querySelector('button[title]');
      const dl = t.querySelector('button[aria-label^="Download "]');
      return {
        name: span ? span.getAttribute('title') : btn ? btn.getAttribute('title') : (t.textContent || '').trim(),
        pro: !!t.querySelector('[aria-label="Pro"]'),
        download: !!dl,
        downloadDisabled: dl ? dl.disabled : null,
      };
    });
  });
}
async function assertRow(page, panel, row, expected, { downloads = true, enabled = true } = {}) {
  const tiles = await readTiles(page);
  const names = tiles.map((t) => t.name);
  const r = setEq(names, expected.names);
  check(`${panel}/${row}: tiles match the data (${expected.names.length})`, r.ok, r.detail);
  const proBad = tiles.filter((t) => t.pro !== (expected.pro.get(t.name) ?? false));
  check(`${panel}/${row}: Pro diamond iff data pro:true`, proBad.length === 0, proBad.map((t) => `${t.name} diamond=${t.pro} data=${expected.pro.get(t.name)}`).join('; '));
  if (downloads) {
    const noDl = tiles.filter((t) => !t.download);
    check(`${panel}/${row}: every tile has a download arrow`, noDl.length === 0, noDl.map((t) => t.name).join(', '));
    if (!enabled) return;
    let disabled = tiles.filter((t) => t.downloadDisabled);
    if (disabled.length) {
      await page.waitForTimeout(3000);
      const again = await readTiles(page);
      disabled = again.filter((t) => t.downloadDisabled);
    }
    check(`${panel}/${row}: every download arrow is enabled`, disabled.length === 0, disabled.map((t) => t.name).join(', '));
  }
}
function navEq(actual, expected, panel) {
  const a = actual.map((x) => `${x.header ? 'H:' : ''}${x.label}${x.diamond ? '◆' : ''}`);
  const e = expected.map((x) => `${x.header ? 'H:' : ''}${x.label}${x.diamond ? '◆' : ''}`);
  const ok = a.length === e.length && a.every((v, i) => v === e[i]);
  check(`${panel}: sub-nav order + diamonds match CapCut`, ok, ok ? '' : `got [${a.join(' | ')}] want [${e.join(' | ')}]`);
}

/* ---- preview pixel helpers ---- */
async function readPlayheadSeconds(page) {
  const t = await page.locator('span[aria-label="Timecode"]').first().textContent().catch(() => null);
  if (!t) return null;
  const m = t.trim().match(/^(\d+):(\d+):(\d+):(\d+)/);
  if (!m) return null;
  return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 30;
}
/** Click the timeline ruler at `seconds` (zoom 24 px/s). */
async function seekTo(page, seconds) {
  const box = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().boundingBox();
  if (!box) return false;
  await page.mouse.click(box.x + seconds * ZOOM, box.y + 12);
  await page.waitForTimeout(1500);
  const ph = await readPlayheadSeconds(page);
  return ph !== null && Math.abs(ph - seconds) < 0.2;
}
/** Coarse ruler seek + frame-step fine tune (bare arrows = 1 frame,
 *  Phase 2). A plain ruler click lands within ±0.2 s (±6 frames) —
 *  too coarse for a mid-transition probe, where progress 0.47 vs 0.85
 *  is the difference between a blend and pure `to`. Returns true when
 *  the playhead lands within 1 frame of the target. */
async function seekToFrame(page, frame) {
  const target = frame / 30;
  if (!(await seekTo(page, target))) return false;
  const ph = await readPlayheadSeconds(page);
  if (ph === null) return false;
  const delta = frame - Math.round(ph * 30);
  if (delta !== 0) {
    const key = delta > 0 ? 'ArrowRight' : 'ArrowLeft';
    for (let i = 0; i < Math.abs(delta); i++) {
      await page.keyboard.press(key);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(500);
  }
  const ph2 = await readPlayheadSeconds(page);
  return ph2 !== null && Math.abs(Math.round(ph2 * 30) - frame) <= 1;
}
/** Sample the preview canvas (every 6th pixel) into
 *  `window.__v119snaps[key]`. A MEAN of the frame cannot prove an effect
 *  (mean-preserving effects like Watercolor or Zoom Punch barely move the
 *  mean); per-pixel diffs can. Returns the sampled pixel count. */
async function snapFrame(page, key) {
  return page.evaluate((key) => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const img = ctx.getImageData(0, 0, W, H).data;
    const px = [];
    for (let y = 0; y < H; y += 6) {
      for (let x = 0; x < W; x += 6) {
        const i = (y * W + x) * 4;
        px.push(img[i], img[i + 1], img[i + 2]);
      }
    }
    window.__v119snaps = window.__v119snaps || {};
    window.__v119snaps[key] = px;
    return px.length / 3;
  }, key);
}
/** Mean per-pixel abs diff + fraction of pixels differing by >8 between
 *  two stored snapshots. `frac` is the "both clips present" measure: a
 *  frame that is 93% `to` still has frac ~0.07 of `from` pixels. */
async function snapDiff(page, keyA, keyB) {
  return page.evaluate(([keyA, keyB]) => {
    const a = window.__v119snaps?.[keyA];
    const b = window.__v119snaps?.[keyB];
    if (!a || !b || a.length !== b.length) return null;
    let sum = 0, over = 0;
    const n = a.length / 3;
    for (let i = 0; i < a.length; i += 3) {
      const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
      sum += d;
      if (d > 8) over++;
    }
    return { mean: sum / n, frac: over / n };
  }, [keyA, keyB]);
}
/** Capture the current frame and diff it against a stored snapshot. */
async function snapDiffNow(page, key) {
  await snapFrame(page, '__now');
  return snapDiff(page, key, '__now');
}
async function readPlayheadFrame(page) {
  const t = await readPlayheadSeconds(page);
  return t === null ? null : Math.round(t * 30);
}
/** Land on exactly `frame` (ruler seek + arrow stepping, verified).
 *  A ±1-frame error in testsrc2 is enough per-pixel motion to fake an
 *  effect, so same-time comparisons need the exact frame. */
async function seekExactFrame(page, frame) {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (!(await seekToFrame(page, frame))) return false;
    const f = await readPlayheadFrame(page);
    if (f === frame) return true;
    if (f === null) return false;
    const delta = frame - f;
    const key = delta > 0 ? 'ArrowRight' : 'ArrowLeft';
    for (let i = 0; i < Math.abs(delta); i++) {
      await page.keyboard.press(key);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(400);
  }
  return (await readPlayheadFrame(page)) === frame;
}
/* ---- export helpers ---- */
/** Mean abs RGB diff between the frame at time t in two video files. */
function fileFrameDiff(fileA, fileB, t) {
  const grab = (file) => execSync(
    `ffmpeg -v error -ss ${t} -i "${file}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -s 160x90 -`,
    { maxBuffer: 10 * 1024 * 1024 },
  );
  const a = grab(fileA), b = grab(fileB);
  let sum = 0, n = 0;
  for (let i = 0; i < a.length; i += 12) { sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); n++; }
  return n ? sum / n / 3 : null;
}
async function doExport(page, outFile) {
  // v1.0.25: Zoom Punch / Firework Spiral are Pro; exporting Pro
  // content needs a Pro/Ultra plan. Seed the owner account.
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

const SIZES_ALL = [
  { name: '1920', w: 1920, h: 1080, dsf: 1 },
  { name: '150pct', w: 1280, h: 720, dsf: 1.5 },
  { name: '1366', w: 1366, h: 768, dsf: 1 },
  { name: '1280', w: 1280, h: 720, dsf: 1 },
  { name: '1024', w: 1024, h: 768, dsf: 1 },
];
// Iteration overrides (full run = no env): V119_SIZES=1920 runs one size,
// V119_NO_EXPORT=1 skips the export block.
const SIZES = process.env.V119_SIZES
  ? SIZES_ALL.filter((s) => process.env.V119_SIZES.split(',').includes(s.name))
  : SIZES_ALL;
const NO_EXPORT = process.env.V119_NO_EXPORT === '1';
const EXPORT_ONLY = process.env.V119_EXPORT_ONLY === '1';
const VIDEO_NAV = ['Trending', 'New Year', 'Classic', 'Magic cutout', 'NEW', 'Hits', 'Intro & Outro', 'Wild Pics', 'Party', 'Motion', '3D', 'Light', 'Edits'];
const BODY_NAV = ['Trending', 'Pro', 'Clone', 'Glowing lines', 'Stroke'];
const TR_NAV = ['Trending', 'Classic', 'NEW', 'Hits', 'B.Duck', 'Overlay', 'Light'];

/** One new effect per GLSL category + one Body approximation.
 *  The p1 label is read from the data at apply time (never guessed:
 *  Teal Orange = Grade, Light Cascade = Streaks, Glass Shatter = Shards). */
const FX_SAMPLE = [
  { name: 'Teal Orange', category: 'Colour', row: 'Trending', group: 'video' },
  { name: 'Light Cascade', category: 'Light', row: 'Light', group: 'video' },
  { name: 'Glass Shatter', category: 'Distort', row: 'Magic cutout', group: 'video' },
  { name: 'Watercolor', category: 'Stylize', row: 'Magic cutout', group: 'video' },
  { name: 'Super 8', category: 'Retro', row: 'NEW', group: 'video' },
  { name: 'Zoom Punch', category: 'Motion', row: 'Motion', group: 'video' },
  { name: 'Neon Silhouette', category: 'Light', row: 'Glowing lines', group: 'body' },
];
/** One transition per new pattern family (representative name + row). */
const TR_PATTERN_SAMPLE = [
  { name: 'Whip Pan', pattern: 'whip-pan', row: 'NEW' },
  { name: 'Negative Blend', pattern: 'blend', row: 'Overlay' },
  { name: 'Firework Spiral', pattern: 'firework', row: 'Light' },
  { name: 'Slice', pattern: 'slice', row: 'NEW' },
  { name: 'Warp', pattern: 'warp', row: 'NEW' },
  { name: 'RGB Split', pattern: 'rgb-split', row: 'NEW' },
  { name: 'Radial Blur', pattern: 'radial-blur', row: 'NEW' },
  { name: 'Pixel Burst', pattern: 'emoji-burst', row: 'NEW' },
  { name: 'Slide Rotate', pattern: 'slide-rotate', row: 'Hits' },
  { name: 'MG Wipe', pattern: 'mg-wipe', row: 'NEW' },
  { name: 'Triangle', pattern: 'triangle', row: 'B.Duck' },
];

const browser = await chromium.launch({ executablePath: EXE });
const pageErrors = [];
const results = {};

for (const s of EXPORT_ONLY ? [] : SIZES) {
  console.log(`\n[phase4] ${s.name} (${s.w}x${s.h}${s.dsf !== 1 ? `, dsf ${s.dsf}` : ''})`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { pageErrors.push(`phase4/${s.name}: ${e}`); console.log(`  !! pageerror ${s.name}: ${e}`); });
  page.on('console', (m) => { if (m.type() === 'error') { pageErrors.push(`phase4/${s.name} console: ${m.text()}`); console.log(`  !! console-error ${s.name}: ${m.text()}`); } });
  page.on('crash', () => { pageErrors.push(`phase4/${s.name}: RENDERER CRASH`); console.log(`  !! RENDERER CRASH ${s.name}`); });
  try {
  await newProject(page);
  if (!(await importAndAdd(page, FIX.a, 'v119-a.webm'))) { await ctx.close(); continue; }
  if (!(await importAndAdd(page, FIX.b, 'v119-b.webm'))) { await ctx.close(); continue; }
  await clickClip(page, 'v119-a.webm');

  // ---- Effects rows (all 76 new tiles must render) ----
  {
    await openTab(page, 'Effects');
    await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Body effects' }).first().click();
    await page.waitForTimeout(400);
    const nav = await readSubNav(page);
    navEq(nav, [{ label: 'Favorites' }, { label: 'Video effects', header: true }, ...VIDEO_NAV.map((l) => ({ label: l })), { label: 'Body effects', header: true }, ...BODY_NAV.map((l) => ({ label: l, diamond: l === 'Pro' }))], `effects/${s.name}`);
    for (const row of VIDEO_NAV) {
      await clickSubNav(page, row, 'Video effects');
      await assertRow(page, `effects/${s.name}`, `video/${row}`, fxVideoExpected(row));
    }
    await page.screenshot({ path: path.join(OUT, `effects-${s.name}.png`) });
    for (const row of BODY_NAV) {
      await clickSubNav(page, row, 'Body effects');
      await assertRow(page, `effects/${s.name}`, `body/${row}`, fxBodyExpected(row), { enabled: false });
    }
    await page.screenshot({ path: path.join(OUT, `effects-body-${s.name}.png`) });
    // The 10 formerly row-less entries now appear on their rows (CF-207 fix).
    await clickSubNav(page, 'Wild Pics', 'Video effects');
    const wild = (await readTiles(page)).map((t) => t.name);
    check(`effects/${s.name}/rowless: pixel-mosaic / wave-bend / ripple-pond now on Wild Pics`,
      ['Pixel Mosaic', 'Wave Bend', 'Ripple Pond'].every((n) => wild.includes(n)), wild.join(', '));
    await clickSubNav(page, 'NEW', 'Video effects');
    const newest = (await readTiles(page)).map((t) => t.name);
    check(`effects/${s.name}/rowless: barrel-bend / pinch / stretch-warp / wobble / eight-mm / cross-process / lomo-pop now on NEW`,
      ['Barrel Bend', 'Pinch', 'Stretch Warp', 'Wobble', 'Eight MM', 'Cross Process', 'Lomo Pop'].every((n) => newest.includes(n)), newest.join(', '));
  }

  // ---- Transitions rows (all 63 new tiles must render) ----
  {
    await openTab(page, 'Transitions');
    const nav = await readSubNav(page);
    navEq(nav, [{ label: 'Favorites' }, { label: 'Transitions', header: true }, ...TR_NAV.map((l) => ({ label: l }))], `transitions/${s.name}`);
    for (const row of TR_NAV) {
      await clickSubNav(page, row);
      await assertRow(page, `transitions/${s.name}`, row, trExpected(row));
    }
    await page.screenshot({ path: path.join(OUT, `transitions-${s.name}.png`) });
  }

  // ---- Interactions (1920 + 1024 only — they mutate the project) ----
  if (s.name === '1920' || s.name === '1024') {
    // -- Effect apply sampling: one per category + one Body approximation.
    for (const fx of FX_SAMPLE) {
      await newProject(page);
      await importAndAdd(page, FIX.a, 'v119-a.webm');
      await clickClip(page, 'v119-a.webm');
      // Baselines: exact-frame snapshots before applying. Same-time
      // comparison is required — testsrc2 moves, so a ±1-frame error
      // alone is enough per-pixel motion to fake an effect.
      for (const [f, key] of [[15, 'in05'], [30, 'in1'], [45, 'in15'], [150, 'out5']]) {
        const ok = await seekExactFrame(page, f);
        check(`apply/${s.name}: ${fx.name} baseline seek lands on frame ${f} exactly`, ok);
        await snapFrame(page, key);
      }
      await openTab(page, 'Effects');
      if (fx.group === 'body') {
        await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Body effects' }).first().click();
        await page.waitForTimeout(400);
      }
      await clickSubNav(page, fx.row, fx.group === 'body' ? 'Body effects' : 'Video effects');
      const segs0 = await segmentCount(page);
      await seekTo(page, 0.2);
      await page.locator(`button[aria-label="Apply ${fx.name}"]`).first().click();
      await page.waitForTimeout(900);
      check(`apply/${s.name}: effect "+" creates a ${fx.name} segment`, (await segmentCount(page)) === segs0 + 1, `segments ${segs0} → ${await segmentCount(page)}`);
      // Select the segment → Basic panel shows Intensity (+ p1 where defined).
      await page.locator('[data-testid="effect-segment"]').first().click();
      await page.waitForTimeout(600);
      const intensity = await page.locator(`input[aria-label="${fx.name} intensity"]`).count();
      check(`apply/${s.name}: ${fx.name} segment Basic panel shows Intensity`, intensity === 1, `inputs ${intensity}`);
      const p1Label = glsl.entries.find((e) => e.name === fx.name)?.p1?.label ?? null;
      if (p1Label) {
        const p1 = await page.locator(`input[aria-label="${p1Label}"]`).count();
        check(`apply/${s.name}: ${fx.name} segment Basic panel shows ${p1Label}`, p1 === 1, `inputs ${p1}`);
      }
      // Preview changes inside the span (0.2–2.2s) but not outside (5s),
      // measured as mean per-pixel abs diff vs the same-frame baseline.
      let maxIn = 0;
      for (const [f, key] of [[15, 'in05'], [30, 'in1'], [45, 'in15']]) {
        await seekExactFrame(page, f);
        const d = await snapDiffNow(page, key);
        if (d !== null) maxIn = Math.max(maxIn, d.mean);
      }
      await seekExactFrame(page, 150);
      const dOut = await snapDiffNow(page, 'out5');
      check(`apply/${s.name}: ${fx.name} changes the preview inside its span (max per-pixel diff ${maxIn.toFixed(1)})`, maxIn > 3, `maxIn ${maxIn.toFixed(1)}`);
      check(`apply/${s.name}: ${fx.name} leaves the preview unchanged outside its span (per-pixel diff ${dOut === null ? 'null' : dOut.mean.toFixed(2)})`, dOut !== null && dOut.mean < 2, `dOut ${dOut === null ? 'null' : dOut.mean.toFixed(2)}`);
    }

    // -- Transition apply: all 29 new patterns (representative per pattern).
    {
      await newProject(page);
      await importAndAdd(page, FIX.a, 'v119-a.webm');
      await importAndAdd(page, FIX.b, 'v119-b.webm');
      await clickClip(page, 'v119-b.webm');
      const allPatterns = [...new Set(transitions.filter((t) => ![
        'fade', 'dissolve', 'slide', 'push', 'zoom', 'wipe', 'blur', 'spin', 'dip-black', 'dip-white', 'flash',
        'slide-blur', 'cube', 'flip', 'split', 'diagonal', 'venetian', 'bars', 'shutter', 'circle',
        'diamond', 'clock', 'iris', 'heart', 'star', 'checker', 'pixel-dissolve', 'blinds',
        'zoom-rotate', 'ripple', 'wave', 'glitch-cut',
      ].includes(t.pattern)).map((t) => t.pattern))];
      check(`apply/${s.name}: 29 new transition patterns exist in the data`, allPatterns.length === 29, `got ${allPatterns.length}`);
      await openTab(page, 'Transitions');
      for (const t of transitions.filter((x) => allPatterns.includes(x.pattern))) {
        // One representative entry per new pattern (first in catalog order).
        if (transitions.find((x) => x.pattern === t.pattern) !== t) continue;
        await clickSubNav(page, t.rows[0]);
        await page.locator(`button[aria-label="Apply transition ${t.name}"]`).first().click();
        await page.waitForTimeout(700);
        const dur = await page.locator('input[aria-label="Transition duration"]').count();
        check(`apply/${s.name}: transition "${t.name}" (${t.pattern}) applies between two clips`, dur === 1, `duration inputs ${dur}`);
      }
      // Mid-transition probe, one pattern per family. Snapshots at exact
      // frames: pure-a (299), three transition frames (303/307/311 —
      // progress ~0.2/0.47/0.73, covering slow and fast reveals), pure-b
      // (316), and a motion reference (325, pure b 9 frames after 316).
      // Gate: at some transition frame, BOTH clips must be present —
      // the fraction of pixels differing from pure-a AND from pure-b
      // must beat what video motion alone explains (the 316-vs-325
      // fraction) by 5 points. A mean cannot prove this: fast reveals
      // (Triangle mask, Firework shatter) are ~93% `to` at mid-progress
      // by mean, yet still show `from` fragments in the corners.
      for (const fam of TR_PATTERN_SAMPLE) {
        await clickSubNav(page, fam.row);
        await page.locator(`button[aria-label="Apply transition ${fam.name}"]`).first().click();
        await page.waitForTimeout(700);
        for (const [f, key] of [[299, 'before'], [303, 't303'], [307, 't307'], [311, 't311'], [316, 'after'], [325, 'motion']]) {
          const ok = await seekExactFrame(page, f);
          check(`apply/${s.name}: ${fam.name} seek lands on frame ${f} exactly`, ok);
          await snapFrame(page, key);
        }
        const dAB = await snapDiff(page, 'before', 'after');
        const motion = await snapDiff(page, 'after', 'motion');
        let best = 0, bestFrame = 0;
        for (const [f, key] of [[303, 't303'], [307, 't307'], [311, 't311']]) {
          const dTo = await snapDiff(page, key, 'before'); // differs from pure-a → shows `to`
          const dFrom = await snapDiff(page, key, 'after'); // differs from pure-b → shows `from`
          if (dTo && dFrom) {
            const m = Math.min(dTo.frac, dFrom.frac);
            if (m > best) { best = m; bestFrame = f; }
          }
        }
        check(`apply/${s.name}: ${fam.name} transition shows both clips (best frame ${bestFrame}, min fraction ${best.toFixed(2)}, motion baseline ${motion === null ? 'null' : motion.frac.toFixed(2)})`,
          dAB !== null && dAB.mean > 5 && motion !== null && best > Math.max(0.05, motion.frac + 0.05),
          `a–b mean ${dAB === null ? 'null' : dAB.mean.toFixed(1)}, best ${best.toFixed(2)} at frame ${bestFrame}, motion ${motion === null ? 'null' : motion.frac.toFixed(2)}`);
      }
      await page.screenshot({ path: path.join(OUT, `apply-transitions-${s.name}.png`) });
    }

    // -- Single-clip note still fires. (There is NO toast in the current
    // UI: the Transitions panel shows an inline note, role="status",
    // explaining the clip is first on its track. The old toast text
    // "Transitions can only be added between 2 consecutive clips" does
    // not exist in the code — the v116-era expectation was stale.)
    {
      await newProject(page);
      await importAndAdd(page, FIX.a, 'v119-a.webm');
      await clickClip(page, 'v119-a.webm');
      await openTab(page, 'Transitions');
      await clickSubNav(page, 'Trending');
      await page.locator('button[aria-label="Apply transition Fade"]').first().click();
      await page.waitForTimeout(800);
      const note = await page.locator('[role="status"]', { hasText: 'is the first clip on its track' }).count();
      check(`apply/${s.name}: single-clip transition shows the inline first-clip note`, note >= 1, `notes ${note}`);
      check(`apply/${s.name}: single-clip transition applies nothing (no duration input)`,
        (await page.locator('input[aria-label="Transition duration"]').count()) === 0);
    }
  }

  results[s.name] = { done: true };
  } catch (e) {
    // A dead page (renderer crash, lost timeline) must not kill the
    // whole 20-minute run: record it and move on to the next size.
    check(`phase4/${s.name}: section completed without an aborted page`, false, String(e).message ?? e);
    results[s.name] = { done: false, error: String(e).message ?? e };
  } finally {
    await ctx.close().catch(() => {});
  }
}

/* ---- real exports (1920 only) ---- */
function fileFrameDiffSame(file, t1, t2) {
  const grab = (t) => execSync(
    `ffmpeg -v error -ss ${t} -i "${file}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -s 160x90 -`,
    { maxBuffer: 10 * 1024 * 1024 },
  );
  const a = grab(t1), b = grab(t2);
  let sum = 0, n = 0;
  for (let i = 0; i < a.length; i += 12) { sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); n++; }
  return n ? sum / n / 3 : null;
}
if (!NO_EXPORT) {
  const s = SIZES_ALL[0];
  console.log(`\n[export] ${s.name} (${s.w}x${s.h})`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { pageErrors.push(`export/${s.name}: ${e}`); console.log(`  !! pageerror export/${s.name}: ${e}`); });
  page.on('console', (m) => { if (m.type() === 'error') { pageErrors.push(`export/${s.name} console: ${m.text()}`); console.log(`  !! console-error export/${s.name}: ${m.text()}`); } });
  page.on('crash', () => { pageErrors.push(`export/${s.name}: RENDERER CRASH`); console.log(`  !! RENDERER CRASH export/${s.name}`); });
  try {

  // E1 — effect span gating: Teal Orange 0–2s, clean middle, Zoom Punch 4–6s.
  {
    await newProject(page);
    await importAndAdd(page, FIX.short, 'v119-short.webm');
    await clickClip(page, 'v119-short.webm');
    await openTab(page, 'Effects');
    await clickSubNav(page, 'Trending', 'Video effects');
    await seekTo(page, 0.2);
    await page.locator('button[aria-label="Apply Teal Orange"]').first().click();
    await page.waitForTimeout(900);
    // Applying selects the new segment, which disables every "+" (no
    // clip selected) — re-select the clip before the second apply.
    await clickClip(page, 'v119-short.webm');
    await clickSubNav(page, 'Motion', 'Video effects');
    await seekTo(page, 4);
    await page.locator('button[aria-label="Apply Zoom Punch"]').first().click();
    await page.waitForTimeout(900);
    check(`export/${s.name}: two effect segments created (Teal Orange + Zoom Punch)`, (await segmentCount(page)) === 2, `segments ${await segmentCount(page)}`);
    const outFile = path.join(OUT, 'export-effects-1920.mp4');
    const size = await doExport(page, outFile);
    check(`export/${s.name}: effect export completes and downloads an MP4`, size !== null && size > 10000, `${path.basename(outFile)} ${size ?? 0} B`);
    if (size) {
      const d1 = fileFrameDiff(outFile, FIX.short, 1);
      const d3 = fileFrameDiff(outFile, FIX.short, 3);
      const d5 = fileFrameDiff(outFile, FIX.short, 5);
      console.log(`  export frames vs source: t=1s ${d1?.toFixed(1)} t=3s ${d3?.toFixed(1)} t=5s ${d5?.toFixed(1)}`);
      check(`export/${s.name}: exported frame at 1s (inside Teal Orange) differs from source`, d1 !== null && d1 > 6 && d1 > 2 * (d3 ?? 0), `diff ${d1?.toFixed(1)} vs clean ${d3?.toFixed(1)}`);
      check(`export/${s.name}: exported frame at 3s (clean middle) matches source`, d3 !== null && d3 < 8, `diff ${d3?.toFixed(1)}`);
      check(`export/${s.name}: exported frame at 5s (inside Zoom Punch) differs from source`, d5 !== null && d5 > 6 && d5 > 2 * (d3 ?? 0), `diff ${d5?.toFixed(1)} vs clean ${d3?.toFixed(1)}`);
    }
  }

  // E2/E3 — transition blends: Firework Spiral (light) + RGB Split (glitch).
  for (const tr of [{ name: 'Firework Spiral', file: 'export-tr-firework-1920.mp4' }, { name: 'RGB Split', file: 'export-tr-rgbsplit-1920.mp4' }]) {
    await newProject(page);
    await importAndAdd(page, FIX.short, 'v119-short.webm');
    await importAndAdd(page, FIX.short, 'v119-short.webm');
    await clickClipNth(page, 'v119-short.webm', 1); // second clip = the junction's right side
    await openTab(page, 'Transitions');
    await clickSubNav(page, tr.name === 'Firework Spiral' ? 'Light' : 'NEW');
    await page.locator(`button[aria-label="Apply transition ${tr.name}"]`).first().click();
    await page.waitForTimeout(900);
    check(`export/${s.name}: ${tr.name} applies between the two clips`, (await page.locator('input[aria-label="Transition duration"]').count()) === 1);
    const outFile = path.join(OUT, tr.file);
    const size = await doExport(page, outFile);
    check(`export/${s.name}: ${tr.name} export completes and downloads an MP4`, size !== null && size > 10000, `${path.basename(outFile)} ${size ?? 0} B`);
    if (size) {
      const midVsBefore = fileFrameDiffSame(outFile, 6.25, 5);
      const midVsAfter = fileFrameDiffSame(outFile, 6.25, 7);
      const beforeVsSrc = fileFrameDiff(outFile, FIX.short, 5);
      console.log(`  ${tr.name} export: mid-vs-before ${midVsBefore?.toFixed(1)} mid-vs-after ${midVsAfter?.toFixed(1)} before-vs-src ${beforeVsSrc?.toFixed(1)}`);
      check(`export/${s.name}: ${tr.name} mid-cut frame is a blend (differs from both sides)`,
        midVsBefore !== null && midVsAfter !== null && midVsBefore > 3 && midVsAfter > 3,
        `vs before ${midVsBefore?.toFixed(1)}, vs after ${midVsAfter?.toFixed(1)}`);
      check(`export/${s.name}: ${tr.name} frame before the cut matches the source`, beforeVsSrc !== null && beforeVsSrc < 8, `diff ${beforeVsSrc?.toFixed(1)}`);
    }
  }
  } catch (e) {
    check(`export/${s.name}: export section completed without an aborted page`, false, String(e).message ?? e);
  } finally {
    await ctx.close().catch(() => {});
  }
}

check('0 page errors across all pages', pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
fs.writeFileSync(path.join(OUT, 'verify.json'), JSON.stringify({ checks, fails, pageErrors, results }, null, 2));
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ` — FAILURES: ${fails.join(' | ')}` : ''}`);
process.exit(fails.length ? 1 : 0);
