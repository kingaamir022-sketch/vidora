#!/usr/bin/env node
/** Vidora v1.0.20 — verify: Phase 5 stickers / GIF / text presets / templates.
 * Covers the Phase 5 spec (§J in audit/capcut-fix/v120/RESEARCH.md):
 *  P5-ST  20 new sticker bases (49 bases x 8 palettes = 392 tiles):
 *         every row's tile set matches the data at all 5 sizes; every
 *         tile img loads; new bases are pro:false; Animal Meme row.
 *         Click AND drag apply as a 3 s clip on the Stickers track;
 *         inspector Scale/Position/Rotate apply; drag-to-move in preview.
 *  P5-GIF 24 real local GIFs: GIPHY lists 24; search by name and by tag;
 *         click adds an animated clip; EVERY GIF plays in preview
 *         (frame-exact snapshots at 0.25/0.5/0.75 s — no single pair
 *         proves all 24, since the motions have 0.5 s, 1 s and 2 s
 *         periods; either pair differing proves it plays);
 *         GIF download saves a real .gif;
 *         export MP4 frames prove animation for 2 GIFs (frame-level
 *         export-vs-preview parity, probe method from
 *         audit/capcut-fix/v120/gif-probe-worker-b.mjs).
 *  P5-TX  28 net new text presets (78 total; 30 spec ids — breaking-news
 *         + live-badge already shipped in v1.0.19, upgraded in place):
 *         all 10 categories render; every spec preset applies (new clip
 *         with no selection) and renders its style; applying to a
 *         selected clip keeps its content (localStorage proof).
 *  P5-TP  14 new templates (60 total) + 12 row-less fixed: 22-item nav;
 *         every new row lists its templates; Outro 6 + Promo 7;
 *         every new template builds a valid project via "Use template";
 *         slot fill works (media replaces the placeholder); unfilled
 *         slots become "▶ <label>" placeholders.
 * Run: node audit/capcut-fix/v120/verify.mjs (dev server :5200).
 * Fixtures are regenerated in-script (ffmpeg testsrc2, VP9/WebM). */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v120', 'verify');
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
const stickersJson = data('stickers.json');
const textJson = data('text-presets.json');
const templatesJson = data('templates.json');
const PALETTES = ['Violet', 'Sunset', 'Forest', 'Rose', 'Ocean', 'Gold', 'Mono', 'Candy'];

const NEW_BASE_IDS = [
  'cat', 'dog', 'butterfly', 'bird', 'bee', 'rabbit',
  'subscribe-btn', 'follow-badge', 'like-btn', 'thanks-banner',
  'xmas-tree', 'snowman', 'gift-box', 'candy-cane',
  'pizza', 'coffee', 'burger', 'ice-cream',
  'rainbow', 'mushroom',
];
const NEW_BASES = stickersJson.bases.filter((b) => NEW_BASE_IDS.includes(b.id));
const baseById = new Map(stickersJson.bases.map((b) => [b.id, b]));
/** Row -> base names, from the data (not from the spec doc). */
function stickerRowExpected(row) {
  return stickersJson.bases.filter((b) => (b.rows ?? []).includes(row)).map((b) => b.name);
}
const STICKER_NAV = ['Trending', 'Black Friday', 'Christmas', 'Vision Board', 'Classic', 'NEW', 'Animal Meme', 'Plog', 'Cyber', 'Stylish', 'Food', 'Pumpkin Spice', 'Shapes'];

const SPEC30_PRESETS = [
  'extruded-block', 'chrome-bevel', 'neon-3d', 'pop-shadow-3d', 'layered-depth', 'isometric-title',
  'christmas-lights', 'black-friday-deal', 'halloween-spook', 'new-year-gold', 'valentine-rose', 'summer-splash',
  'metal-plate', 'gold-foil', 'marble-serif', 'wood-type', 'denim-stamp', 'neon-sign',
  'marker-note', 'chalk-board', 'brush-script', 'pencil-sketch',
  'cinematic-wide', 'breaking-news', 'magazine-cover', 'podcast-title',
  'hashtag-pop', 'handle-tag', 'comment-bubble', 'live-badge',
];
const presetById = new Map(textJson.map((p) => [p.id, p]));

const NEW_TEMPLATE_IDS = [
  'logo-reveal-spin', 'logo-reveal-glow', 'gaming-intro', 'victory-screen',
  'workout-countdown', 'fitness-challenge', 'business-pitch', 'team-intro',
  'photo-collage', 'memory-slideshow', 'graduation-day', 'christmas-greeting',
  'birthday-bash', 'friends-forever',
];
const FIXED12_IDS = [
  'thanks-outro', 'subscribe-outro', 'next-video-outro', 'credits-outro', 'wave-outro', 'see-you-outro',
  'flash-sale', 'brand-story', 'event-invite', 'app-promo', 'launch-teaser', 'coupon-promo',
];
const templateById = new Map(templatesJson.map((t) => [t.id, t]));
function templateRowExpected(row) {
  return templatesJson.filter((t) => (t.rows ?? []).includes(row)).map((t) => t.name);
}
const TEMPLATE_NAV = ['For you', 'Pro', 'Daily life', 'Selfie', 'Velocity', 'AI', 'Lyrics', 'Meme', 'School life', 'Travel', 'Anniversary', 'Fashion', 'Sports', 'Motivation', 'Intro', 'Outro', 'Promo', 'Gaming', 'Fitness', 'Business', 'Christmas', 'Celebration'];

/* ---- fixtures (regenerated every run; /tmp is wiped on restarts) ---- */
const FIX = { a: '/tmp/v120-a.webm' };
execSync(`ffmpeg -y -v error -f lavfi -i "testsrc2=size=960x540:rate=30:duration=10" -c:v libvpx-vp9 -b:v 0 -crf 30 -pix_fmt yuv420p "${FIX.a}"`);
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
async function openTab(page, name) {
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: name });
  await tab.first().scrollIntoViewIfNeeded().catch(() => {});
  await tab.first().click();
  await page.waitForTimeout(800);
}
async function waitPanelSettled(page) {
  await page.waitForTimeout(650);
  try { await page.locator('.panel-content [role="status"][aria-label="Loading..."]').first().waitFor({ state: 'detached', timeout: 2500 }); } catch { /* no spinner */ }
  await page.waitForTimeout(250);
}
/** Click a sub-nav item by its exact label; if the item is not in the
 *  DOM, first expand `groupHeader` (collapsed SubNavGroup) and retry. */
async function clickSubNav(page, label, groupHeader = null) {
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
  if (clicked) { await waitPanelSettled(page); return true; }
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
    if (retry) { await waitPanelSettled(page); return true; }
  }
  return false;
}
async function readSubNavLabels(page) {
  return page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Panel sections"]');
    if (!nav) return [];
    return [...nav.querySelectorAll('button')].map((b) => (b.querySelector('span')?.textContent ?? b.textContent ?? '').trim());
  });
}
/** Sticker tiles in the content area: {name (full "Base · Palette"), base, imgLoaded, pro}. */
async function readStickerTiles(page) {
  return page.evaluate(() => {
    const content = document.querySelector('.panel-content');
    if (!content) return [];
    return [...content.querySelectorAll('div[draggable]')].map((t) => {
      const img = t.querySelector('img');
      return {
        name: img ? (img.getAttribute('alt') ?? '') : '',
        imgLoaded: img ? img.complete && img.naturalWidth > 0 : false,
        pro: !!t.querySelector('[aria-label="Pro"]'),
      };
    });
  });
}
/** GIF tiles (deduped by name — each tile has TWO buttons with the same
 *  aria-label: the tile body and the "+" button). */
async function readGifTiles(page) {
  return page.evaluate(() => {
    const content = document.querySelector('.panel-content');
    if (!content) return [];
    const seen = new Set();
    const out = [];
    for (const b of content.querySelectorAll('button[aria-label^="Add animated sticker "]')) {
      const name = (b.getAttribute('aria-label') ?? '').replace('Add animated sticker ', '');
      if (seen.has(name)) continue;
      seen.add(name);
      const tile = b.closest('div[draggable]');
      const img = tile ? tile.querySelector('img') : null;
      out.push({
        name,
        imgLoaded: img ? img.complete && img.naturalWidth > 0 : false,
        src: img ? img.getAttribute('src') : '',
      });
    }
    return out;
  });
}
/** Centre-region diff between two stored snapshots (the sticker/GIF
 *  renders centred, so a whole-frame mean drowns small movers like the
 *  Rolling Ball: whole-frame mean 0.23 vs centre mean several units).
 *  The region is computed as FRACTIONS of the stored snapshot grid —
 *  the canvas backing store is not 960x540 (a hard-coded 160x90 region
 *  sampled black background and read exactly 0.00 for every GIF). */
async function snapDiffCentre(page, keyA, keyB) {
  return page.evaluate(([keyA, keyB]) => {
    const a = window.__v120snaps?.[keyA];
    const b = window.__v120snaps?.[keyB];
    const dims = window.__v120dims?.[keyA];
    if (!a || !b || !dims || a.length !== b.length) return null;
    const cols = dims.cols, rows = dims.rows;
    const x0 = Math.floor(cols * 0.3), x1 = Math.ceil(cols * 0.7);
    const y0 = Math.floor(rows * 0.13), y1 = Math.ceil(rows * 0.87);
    let sum = 0, over = 0, n = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * cols + x) * 3;
        const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
        sum += d;
        if (d > 8) over++;
        n++;
      }
    }
    return n ? { mean: sum / n, frac: over / n } : null;
  }, [keyA, keyB]);
}
function readPlayheadSeconds(page) {
  return page.locator('span[aria-label="Timecode"]').first().textContent().then((t) => {
    if (!t) return null;
    const m = t.trim().match(/^(\d+):(\d+):(\d+):(\d+)/);
    if (!m) return null;
    return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 30;
  }).catch(() => null);
}
async function seekTo(page, seconds) {
  const box = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().boundingBox();
  if (!box) return false;
  await page.mouse.click(box.x + seconds * ZOOM, box.y + 12);
  await page.waitForTimeout(1500);
  const ph = await readPlayheadSeconds(page);
  return ph !== null && Math.abs(ph - seconds) < 0.2;
}
async function readPlayheadFrame(page) {
  const t = await readPlayheadSeconds(page);
  return t === null ? null : Math.round(t * 30);
}
/** Coarse ruler seek + frame-step fine tune (bare arrows = 1 frame,
 *  Phase 2). A plain ruler click lands within ±0.2 s (±6 frames) — too
 *  coarse for the GIF checks, where the 100 ms GIF frames need the
 *  exact clip-local time. Returns true when the playhead lands within
 *  1 frame of the target. (Ported from v119.) */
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
    window.__v120snaps = window.__v120snaps || {};
    window.__v120snaps[key] = px;
    window.__v120dims = window.__v120dims || {};
    window.__v120dims[key] = { cols: Math.ceil(W / 6), rows: Math.ceil(H / 6) };
    return px.length / 3;
  }, key);
}
async function snapDiff(page, keyA, keyB) {
  return page.evaluate(([keyA, keyB]) => {
    const a = window.__v120snaps?.[keyA];
    const b = window.__v120snaps?.[keyB];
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
/** Fraction of preview-canvas pixels that are not pure black. */
async function canvasNonBlack(page) {
  return page.evaluate(() => {
    const cv = document.querySelector('#vidora-export-canvas');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const img = ctx.getImageData(0, 0, cv.width, cv.height).data;
    let lit = 0, n = 0;
    for (let i = 0; i < img.length; i += 24) {
      n++;
      if (img[i] > 8 || img[i + 1] > 8 || img[i + 2] > 8) lit++;
    }
    return n ? lit / n : 0;
  });
}
async function timelineClipTitles(page) {
  return page.evaluate(() => [...document.querySelectorAll('section[aria-label="Timeline"] [title]')].map((el) => el.getAttribute('title') ?? ''));
}
async function clipWidth(page, namePrefix) {
  const loc = page.locator(`section[aria-label="Timeline"] [title^="${namePrefix}"]`).first();
  if ((await loc.count()) === 0) return null;
  const box = await loc.boundingBox();
  return box ? box.width : null;
}
/** Find the persisted project in localStorage and return the first text
 *  clip found ({content, fill, fontFamily} or null). Autosave runs on a
 *  3 s interval, so callers must wait ≥4 s after the edit. */
async function readPersistedTextClip(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('vidora.projects.v1');
    if (!raw) return null;
    let parsed;
    try { parsed = JSON.parse(raw); } catch { return null; }
    const found = [];
    const walk = (v) => {
      if (!v || typeof v !== 'object') return;
      if (Array.isArray(v)) { v.forEach(walk); return; }
      if (v.text && typeof v.text.content === 'string') {
        found.push({ content: v.text.content, fill: v.text.style?.fill ?? null, fontFamily: v.text.style?.fontFamily ?? null, name: v.name ?? null });
      }
      Object.values(v).forEach(walk);
    };
    walk(parsed);
    return found[0] ?? null;
  });
}
const CENTRE = { x0: 48, x1: 112, y0: 12, y1: 78 };
function regionMeanDiff(a, b, bpp) {
  let sum = 0, n = 0, over = 0;
  for (let y = CENTRE.y0; y < CENTRE.y1; y++) {
    for (let x = CENTRE.x0; x < CENTRE.x1; x++) {
      const o = (y * 160 + x) * bpp;
      const d = (Math.abs(a[o] - b[o]) + Math.abs(a[o + 1] - b[o + 1]) + Math.abs(a[o + 2] - b[o + 2])) / 3;
      sum += d;
      if (d > 8) over++;
      n++;
    }
  }
  return { mean: sum / n, frac: over / n };
}
function fileFrameDiff(file, tA, tB) {
  const grab = (t) => execSync(
    `ffmpeg -v error -ss ${t} -i "${file}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -s 160x90 -`,
    { maxBuffer: 10 * 1024 * 1024 },
  );
  return regionMeanDiff(grab(tA), grab(tB), 3);
}
async function exportVsPreview(page, file, t, key) {
  const exported = execSync(
    `ffmpeg -v error -ss ${t} -i "${file}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -s 160x90 -`,
    { maxBuffer: 10 * 1024 * 1024 },
  );
  const preview = await page.evaluate((key) => {
    const a = window.__v120snaps?.[key];
    const dims = window.__v120dims?.[key];
    if (!a || !dims) return null;
    const out = new Array(160 * 90 * 3);
    for (let y = 0; y < 90; y++) {
      for (let x = 0; x < 160; x++) {
        const sx = Math.min(dims.cols - 1, Math.floor((x / 160) * dims.cols));
        const sy = Math.min(dims.rows - 1, Math.floor((y / 90) * dims.rows));
        const si = (sy * dims.cols + sx) * 3;
        const oi = (y * 160 + x) * 3;
        out[oi] = a[si]; out[oi + 1] = a[si + 1]; out[oi + 2] = a[si + 2];
      }
    }
    return out;
  }, key);
  if (!preview) return null;
  return regionMeanDiff(exported, Buffer.from(preview), 3);
}
async function doExport(page, outFile) {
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
/** Click every category "View all" button until none remain. (A for-loop
 *  over a pre-resolved list is WRONG here: expanding one category shifts
 *  the remaining buttons' indices, so every other category would be
 *  skipped. And the FIRST "View all" in the panel is the Favorites
 *  header action — it never changes text, so a naive .first() loop
 *  clicks it 15 times and expands nothing. Category buttons are the
 *  ones whose flex row holds a <p> category label; the Favorites
 *  heading uses an <h3>.) */
async function expandAllPresetRows(page) {
  for (let i = 0; i < 15; i++) {
    const clicked = await page.evaluate(() => {
      const content = document.querySelector('.panel-content');
      if (!content) return false;
      const btn = [...content.querySelectorAll('button')].find((b) => {
        if (b.textContent.trim() !== 'View all') return false;
        const row = b.closest('div.flex.items-center.justify-between');
        return !!(row && row.querySelector('p'));
      });
      if (!btn) return false;
      btn.click();
      return true;
    });
    if (!clicked) return;
    await page.waitForTimeout(200);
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

const SIZES_ALL = [
  { name: '1920', w: 1920, h: 1080, dsf: 1 },
  { name: '150pct', w: 1280, h: 720, dsf: 1.5 },
  { name: '1366', w: 1366, h: 768, dsf: 1 },
  { name: '1280', w: 1280, h: 720, dsf: 1 },
  { name: '1024', w: 1024, h: 768, dsf: 1 },
];
const SIZES = process.env.V120_SIZES
  ? SIZES_ALL.filter((s) => process.env.V120_SIZES.split(',').includes(s.name))
  : SIZES_ALL;
const NO_EXPORT = process.env.V120_NO_EXPORT === '1';

const browser = await chromium.launch({ executablePath: EXE });
const pageErrors = [];
const results = {};

for (const s of SIZES) {
  console.log(`\n[phase5] ${s.name} (${s.w}x${s.h}${s.dsf !== 1 ? `, dsf ${s.dsf}` : ''})`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { pageErrors.push(`phase5/${s.name}: ${e}`); console.log(`  !! pageerror ${s.name}: ${e}`); });
  page.on('console', (m) => { if (m.type() === 'error') { pageErrors.push(`phase5/${s.name} console: ${m.text()}`); console.log(`  !! console-error ${s.name}: ${m.text()}`); } });
  page.on('crash', () => { pageErrors.push(`phase5/${s.name}: RENDERER CRASH`); console.log(`  !! RENDERER CRASH ${s.name}`); });
  try {
    await newProject(page);

    // ---- Stickers: nav + every row's tile set vs the data ----
    {
      await openTab(page, 'Stickers');
      const labels = await readSubNavLabels(page);
      for (const row of STICKER_NAV) {
        check(`stickers/${s.name}: nav contains row "${row}"`, labels.includes(row), labels.join(' | '));
      }
      for (const row of STICKER_NAV) {
        const ok = await clickSubNav(page, row, 'Stickers');
        check(`stickers/${s.name}: row "${row}" clickable`, ok);
        if (!ok) continue;
        const tiles = await readStickerTiles(page);
        const bases = [...new Set(tiles.map((t) => t.name.split(' · ')[0]))];
        const r = setEq(bases, stickerRowExpected(row));
        check(`stickers/${s.name}/${row}: tile bases match the data (${stickerRowExpected(row).length} bases)`, r.ok, r.detail);
        const expectedTiles = stickerRowExpected(row).length * 8;
        check(`stickers/${s.name}/${row}: ${expectedTiles} tiles (bases x 8 palettes)`, tiles.length === expectedTiles, `got ${tiles.length}`);
        const unloaded = tiles.filter((t) => !t.imgLoaded);
        check(`stickers/${s.name}/${row}: every tile image loads`, unloaded.length === 0, unloaded.map((t) => t.name).join(', '));
        const proBad = tiles.filter((t) => {
          const base = stickersJson.bases.find((b) => b.name === t.name.split(' · ')[0]);
          return base ? t.pro !== base.pro : true;
        });
        check(`stickers/${s.name}/${row}: Pro diamond iff data pro:true`, proBad.length === 0, proBad.map((t) => t.name).join(', '));
        // New bases in this row are all pro:false.
        const newPro = tiles.filter((t) => NEW_BASES.some((b) => b.name === t.name.split(' · ')[0]) && t.pro);
        check(`stickers/${s.name}/${row}: new bases carry no Pro diamond`, newPro.length === 0, newPro.map((t) => t.name).join(', '));
      }
      // Animal Meme row contents, explicitly.
      await clickSubNav(page, 'Animal Meme', 'Stickers');
      const memeBases = [...new Set((await readStickerTiles(page)).map((t) => t.name.split(' · ')[0]))];
      const memeR = setEq(memeBases, ['Cat', 'Dog', 'Butterfly', 'Bird', 'Bee', 'Rabbit']);
      check(`stickers/${s.name}/Animal Meme: exactly the 6 animal bases`, memeR.ok, memeR.detail);
      await page.screenshot({ path: path.join(OUT, `stickers-${s.name}.png`) });
    }

    // ---- GIPHY: 24 real GIFs + search by name and by tag ----
    {
      await openTab(page, 'Stickers');
      await clickSubNav(page, 'GIFs', 'GIPHY');
      const gifs = await readGifTiles(page);
      check(`giphy/${s.name}: 24 GIF tiles listed`, gifs.length === 24, `got ${gifs.length}`);
      const gifNames = gifs.map((g) => g.name);
      const gifR = setEq(gifNames, stickersJson.gifs.map((g) => g.name));
      check(`giphy/${s.name}: tile names match the data`, gifR.ok, gifR.detail);
      const unloaded = gifs.filter((g) => !g.imgLoaded);
      check(`giphy/${s.name}: every GIF tile image loads`, unloaded.length === 0, unloaded.map((g) => g.name).join(', '));
      const nonGif = gifs.filter((g) => !g.src.endsWith('.gif'));
      check(`giphy/${s.name}: every GIF tile src is a real .gif`, nonGif.length === 0, nonGif.map((g) => `${g.name} -> ${g.src}`).join(', '));
      const searchBox = page.getByPlaceholder('Search GIPHY');
      await searchBox.fill('confetti');
      await page.waitForTimeout(500);
      check(`giphy/${s.name}: search "confetti" (name) finds Confetti Rain only`, (await readGifTiles(page)).length === 1, `got ${(await readGifTiles(page)).length}`);
      await searchBox.fill('love');
      await page.waitForTimeout(500);
      check(`giphy/${s.name}: search "love" (tag) finds 4 heart GIFs`, (await readGifTiles(page)).length === 4, `got ${(await readGifTiles(page)).length}`);
      await searchBox.fill('weather');
      await page.waitForTimeout(500);
      check(`giphy/${s.name}: search "weather" (tag) finds 2 GIFs`, (await readGifTiles(page)).length === 2, `got ${(await readGifTiles(page)).length}`);
      await searchBox.fill('');
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `giphy-${s.name}.png`) });
    }

    // ---- Text presets: categories + all 78 tiles present ----
    {
      await openTab(page, 'Text');
      // Reveal every category's full list first.
      await expandAllPresetRows(page);
      const panelText = (await page.locator('.panel-content').first().textContent()) ?? '';
      for (const cat of ['Titles', 'Subtitles', 'Effects', 'Social', 'Retro', 'Minimal', '3D', 'Seasonal', 'Textures', 'Handwritten']) {
        check(`text/${s.name}: category "${cat}" renders`, panelText.includes(cat));
      }
      const presetNames = await page.evaluate(() => {
        const content = document.querySelector('.panel-content');
        if (!content) return [];
        return [...content.querySelectorAll('button[title]')].map((b) => b.querySelector('span')?.textContent?.trim() ?? '').filter(Boolean);
      });
      const unique = [...new Set(presetNames)];
      check(`text/${s.name}: 78 preset tiles present`, unique.length === 78, `got ${unique.length}`);
      for (const id of SPEC30_PRESETS) {
        const p = presetById.get(id);
        check(`text/${s.name}: spec preset "${p.name}" (${id}) present`, unique.includes(p.name), unique.length ? '' : 'no presets found');
      }
      await page.screenshot({ path: path.join(OUT, `text-${s.name}.png`) });
    }

    // ---- Templates: 22-item nav + every new row's template set ----
    {
      await openTab(page, 'Templates');
      const labels = await readSubNavLabels(page);
      // The nav also carries group headers; check the 22 items are all present in order instead.
      let idx = -1;
      let ordered = true;
      for (const item of TEMPLATE_NAV) {
        const next = labels.indexOf(item, idx + 1);
        if (next === -1) { ordered = false; break; }
        idx = next;
      }
      check(`templates/${s.name}: nav contains all 22 items in order (For you + 21 rows)`, ordered, `nav=[${labels.join(' | ')}]`);
      for (const row of ['Intro', 'Outro', 'Promo', 'Gaming', 'Fitness', 'Business', 'Christmas', 'Celebration']) {
        const ok = await clickSubNav(page, row, 'Templates');
        check(`templates/${s.name}: row "${row}" clickable`, ok);
        if (!ok) continue;
        const names = await page.evaluate(() => {
          const content = document.querySelector('.panel-content');
          if (!content) return [];
          return [...content.querySelectorAll('p.text-xs.font-semibold')].map((p) => (p.textContent ?? '').trim());
        });
        const rr = setEq(names, templateRowExpected(row));
        check(`templates/${s.name}/${row}: templates match the data (${templateRowExpected(row).length})`, rr.ok, rr.detail);
      }
      // The 12 fixed templates appear under their rows (not only via search).
      await clickSubNav(page, 'Outro', 'Templates');
      const outroNames = await page.evaluate(() => [...document.querySelectorAll('.panel-content p.text-xs.font-semibold')].map((p) => (p.textContent ?? '').trim()));
      for (const id of FIXED12_IDS.slice(0, 6)) {
        check(`templates/${s.name}/Outro: fixed template "${templateById.get(id).name}" listed`, outroNames.includes(templateById.get(id).name));
      }
      await clickSubNav(page, 'Promo', 'Templates');
      const promoNames = await page.evaluate(() => [...document.querySelectorAll('.panel-content p.text-xs.font-semibold')].map((p) => (p.textContent ?? '').trim()));
      for (const id of [...FIXED12_IDS.slice(6), 'product-launch']) {
        check(`templates/${s.name}/Promo: template "${templateById.get(id).name}" listed`, promoNames.includes(templateById.get(id).name));
      }
      await page.screenshot({ path: path.join(OUT, `templates-${s.name}.png`) });
    }

    // ---- Interactions (1920 + 1024 only — they mutate the project) ----
    if (s.name === '1920' || s.name === '1024') {
      // -- Sticker drag-apply (2 bases) then click-apply (other 18).
      {
        await newProject(page);
        await openTab(page, 'Stickers');
        for (const baseId of ['cat', 'pizza']) {
          const base = baseById.get(baseId);
          const row = base.rows[0];
          await clickSubNav(page, row, 'Stickers');
          const tile = page.locator('.panel-content div[draggable]', { has: page.locator(`img[alt^="${base.name} · "]`) }).first();
          const preview = page.locator('section[aria-label="Preview"]');
          await tile.dragTo(preview);
          await page.waitForTimeout(1200);
          const clip = page.locator(`section[aria-label="Timeline"] [title^="${base.name}"]`);
          check(`apply/${s.name}: drag "${base.name}" onto the preview adds a clip`, (await clip.count()) > 0);
          const w = await clipWidth(page, base.name);
          check(`apply/${s.name}: dragged "${base.name}" clip is 3 s wide (${w}px at 24 px/s)`, w !== null && w >= 60 && w <= 90, `width ${w}`);
        }
        for (const base of NEW_BASES.filter((b) => !['cat', 'pizza'].includes(b.id))) {
          await clickSubNav(page, base.rows[0], 'Stickers');
          const tileName = `${base.name} · ${PALETTES[0]}`;
          await page.locator(`button[aria-label="Add sticker ${tileName}"]`).first().click();
          await page.waitForTimeout(700);
          const clip = page.locator(`section[aria-label="Timeline"] [title^="${base.name}"]`);
          check(`apply/${s.name}: click "${base.name}" adds a clip`, (await clip.count()) > 0);
          const w = await clipWidth(page, base.name);
          check(`apply/${s.name}: clicked "${base.name}" clip is 3 s wide (${w}px at 24 px/s)`, w !== null && w >= 60 && w <= 90, `width ${w}`);
        }
        await page.screenshot({ path: path.join(OUT, `stickers-applied-${s.name}.png`) });
      }

      // -- Inspector: Scale / Position / Rotate apply + preview drag-to-move.
      {
        await newProject(page);
        await openTab(page, 'Stickers');
        await clickSubNav(page, 'Animal Meme', 'Stickers');
        await page.locator('button[aria-label="Add sticker Cat · Violet"]').first().click();
        await page.waitForTimeout(1000);
        await seekTo(page, 1);
        await snapFrame(page, 'sticker-before');
        const scaleInput = page.locator('input[aria-label="Scale percent"]');
        check(`apply/${s.name}: inspector shows Scale for the sticker clip`, (await scaleInput.count()) === 1);
        await scaleInput.fill('150');
        await page.waitForTimeout(600);
        check(`apply/${s.name}: Scale applies (reads back 150%)`, (await scaleInput.inputValue()) === '150', `reads ${await scaleInput.inputValue()}`);
        const posX = page.locator('input[aria-label="Position X"]');
        await posX.fill('20');
        await page.waitForTimeout(600);
        check(`apply/${s.name}: Position X applies (reads back 20)`, (await posX.inputValue()) === '20', `reads ${await posX.inputValue()}`);
        const rot = page.locator('input[aria-label="Rotate degrees"]');
        await rot.fill('45');
        await page.waitForTimeout(600);
        check(`apply/${s.name}: Rotate applies (reads back 45)`, Number(await rot.inputValue()) === 45, `reads ${await rot.inputValue()}`);
        await snapFrame(page, 'sticker-after-edits');
        const dEdits = await snapDiff(page, 'sticker-before', 'sticker-after-edits');
        check(`apply/${s.name}: Scale/Position/Rotate change the preview`, !!dEdits && dEdits.mean > 0.5, dEdits ? `mean=${dEdits.mean.toFixed(2)}` : 'no snapshot');
        // Drag-to-move in the preview: drag the sticker +40 px right.
        const canvas = page.locator('#vidora-export-canvas');
        const box = await canvas.boundingBox();
        const beforeX = await posX.inputValue();
        if (box) {
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          await page.mouse.down();
          await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 12 });
          await page.mouse.up();
          await page.waitForTimeout(800);
        }
        const afterX = await posX.inputValue();
        check(`apply/${s.name}: drag-to-move in the preview changes Position X (${beforeX} -> ${afterX})`, afterX !== beforeX, `before ${beforeX}, after ${afterX}`);
        await page.screenshot({ path: path.join(OUT, `sticker-inspector-${s.name}.png`) });
      }

      // -- GIFs: every GIF plays in preview (1920) / spot-check (1024).
      {
        await newProject(page);
        await openTab(page, 'Stickers');
        await clickSubNav(page, 'GIFs', 'GIPHY');
        const gifList = s.name === '1920' ? stickersJson.gifs : stickersJson.gifs.slice(0, 2);
        for (const gif of gifList) {
          // GIF clips are added AT the playhead: reset it to frame 0 first,
          // or the clip starts mid-timeline and the probe times are outside it.
          check(`gif-play/${s.name}: playhead reset to frame 0 before adding "${gif.name}"`, await seekExactFrame(page, 0));
          await page.locator(`button[aria-label="Add animated sticker ${gif.name}"]`).first().click();
          await page.waitForTimeout(1000);
          const clip = page.locator(`section[aria-label="Timeline"] [title^="${gif.name}"]`);
          check(`gif-play/${s.name}: click adds "${gif.name}" clip`, (await clip.count()) > 0);
          const w = await clipWidth(page, gif.name);
          check(`gif-play/${s.name}: "${gif.name}" clip is 3 s wide (${w}px)`, w !== null && w >= 60 && w <= 90, `width ${w}`);
          // Three frame-exact snapshots: no single pair proves animation
          // for all 24 GIFs — the motions have 0.5 s, 1 s and 2 s periods
          // (Beating Heart is identical at 0.5 vs 0.75 s; Blinking SALE
          // is identical at 0.25 vs 0.5 s — proven by decoding the files
          // in audit/capcut-fix/v120/gif-period-check2.mjs). Either pair
          // differing proves the GIF plays.
          let landed = true;
          for (const [f, key] of [[7, 'gif-025'], [15, 'gif-05'], [22, 'gif-075']]) {
            if (!(await seekExactFrame(page, f))) landed = false;
            await snapFrame(page, key);
          }
          check(`gif-play/${s.name}: frame-exact seeks land for "${gif.name}" (frames 7/15/22)`, landed);
          const d1 = await snapDiffCentre(page, 'gif-025', 'gif-05');
          const d2 = await snapDiffCentre(page, 'gif-05', 'gif-075');
          const best = [d1, d2].filter(Boolean).reduce((m, d) => Math.max(m, d.mean), 0);
          const bestFrac = [d1, d2].filter(Boolean).reduce((m, d) => Math.max(m, d.frac), 0);
          // Threshold 0.2, not 0.5: the render is deterministic (identical
          // static frames read exactly 0.00 — proven by the 1 s-period
          // GIFs), so 0.2 is real motion. Sparkle Heart's twinkles are
          // sub-pixel-scale in the centre region (0.35–0.38) yet its
          // decoded frames differ by 1.16 whole-frame.
          check(`gif-play/${s.name}: "${gif.name}" frames change across 0.25/0.5/0.75 s (centre region)`, best > 0.2 || bestFrac > 0.002, `best centre mean=${best.toFixed(2)} frac=${bestFrac.toFixed(3)} (d1=${d1 ? d1.mean.toFixed(2) : 'null'}, d2=${d2 ? d2.mean.toFixed(2) : 'null'})`);
          await page.keyboard.press('Backspace');
          await page.waitForTimeout(500);
          check(`gif-play/${s.name}: Backspace deletes the "${gif.name}" clip`, (await page.locator(`section[aria-label="Timeline"] [title^="${gif.name}"]`).count()) === 0);
        }
        // GIF tile download saves a real .gif.
        {
          const dlPromise = page.waitForEvent('download', { timeout: 15000 });
          await page.locator('button[aria-label="Download Rolling Ball as GIF"]').first().click();
          const dl = await dlPromise;
          const dlPath = path.join(OUT, 'rolling-ball-download.gif');
          await dl.saveAs(dlPath);
          const head = fs.readFileSync(dlPath).subarray(0, 6).toString('ascii');
          check(`gif-play/${s.name}: GIF download saves a real .gif (GIF89a magic)`, head === 'GIF89a', `magic=${head}`);
        }
        await page.screenshot({ path: path.join(OUT, `giphy-applied-${s.name}.png`) });
      }

      // -- Text presets: every spec preset applies + renders its style.
      {
        await newProject(page);
        await openTab(page, 'Text');
        await expandAllPresetRows(page);
        const clickPreset = async (name) => page.evaluate((name) => {
          const content = document.querySelector('.panel-content');
          if (!content) return false;
          const btn = [...content.querySelectorAll('button[title]')].find((b) => b.querySelector('span')?.textContent?.trim() === name);
          if (!btn) return false;
          btn.click();
          return true;
        }, name);
        for (const id of SPEC30_PRESETS) {
          const p = presetById.get(id);
          const ok = await clickPreset(p.name);
          check(`text-apply/${s.name}: preset "${p.name}" clickable`, ok);
          if (!ok) continue;
          await page.waitForTimeout(700);
          // Clip titles carry "Name · 3.00s · 1×" — prefix-match, not exact.
          const clip = page.locator(`section[aria-label="Timeline"] [title^="${p.name}"]`);
          check(`text-apply/${s.name}: "${p.name}" creates a text clip`, (await clip.count()) > 0);
          const w = await clipWidth(page, p.name);
          check(`text-apply/${s.name}: "${p.name}" clip is 3 s wide (${w}px)`, w !== null && w >= 60 && w <= 90, `width ${w}`);
          await seekTo(page, 1);
          const lit = await canvasNonBlack(page);
          // Thin handwritten faces (Marker Note, Brush Script) light only
          // ~0.1–0.2% of sampled pixels — the threshold must sit below
          // that; an empty canvas lights 0.00%.
          check(`text-apply/${s.name}: "${p.name}" renders in the preview (non-black ${(lit === null ? '?' : (lit * 100).toFixed(1))}%)`, lit !== null && lit > 0.0005, lit === null ? 'no canvas' : `lit=${(lit * 100).toFixed(2)}%`);
          await page.keyboard.press('Backspace');
          await page.waitForTimeout(400);
        }
        // Content-keeping: create from Extruded Block, apply Chrome Bevel
        // to the selected clip — content must stay "EXTRUDED".
        {
          await clickPreset('Extruded Block');
          await page.waitForTimeout(800);
          const okB = await clickPreset('Chrome Bevel');
          check(`text-apply/${s.name}: Chrome Bevel applies to the selected clip`, okB);
          await page.waitForTimeout(4500); // autosave interval is 3 s
          const saved = await readPersistedTextClip(page);
          check(`text-apply/${s.name}: applying a preset keeps the clip content ("EXTRUDED")`, !!saved && saved.content === 'EXTRUDED', saved ? `content=${JSON.stringify(saved.content)} fill=${saved.fill}` : 'no text clip in localStorage');
          const bevel = presetById.get('chrome-bevel');
          check(`text-apply/${s.name}: the kept clip now carries Chrome Bevel's style`, !!saved && saved.fill === bevel.style.fill, saved ? `fill=${saved.fill} want=${bevel.style.fill}` : 'no text clip in localStorage');
        }
        await page.screenshot({ path: path.join(OUT, `text-applied-${s.name}.png`) });
      }

      // -- Templates: every new template builds a valid project.
      // Slot fill FIRST: Use template builds a NEW project, and the new
      // project does not carry the old project's media — so the imported
      // fixture must be in the project BEFORE the slot-fill use, i.e.
      // before any other Use template in this block.
      {
        await newProject(page);
        await openTab(page, 'Media');
        await importAndAdd(page, FIX.a, 'v120-a.webm');
        {
          const def = templateById.get('fitness-challenge');
          await openTab(page, 'Templates');
          await page.getByPlaceholder('Search for templates').fill(def.name);
          await page.waitForTimeout(600);
          await page.getByRole('button', { name: 'Choose media', exact: true }).first().click();
          await page.waitForTimeout(600);
          const picker = page.locator('select[aria-label="Media for Workout clip"]');
          check(`tpl-apply/${s.name}: Fitness Challenge shows its slot picker`, (await picker.count()) === 1);
          await picker.selectOption({ label: 'v120-a.webm' });
          await page.waitForTimeout(400);
          check(`tpl-apply/${s.name}: slot filled with the imported clip`, (await picker.inputValue()) !== '', `value=${await picker.inputValue()}`);
          await page.getByRole('button', { name: 'Use template', exact: true }).first().click();
          await page.waitForTimeout(1500);
          const titles = await timelineClipTitles(page);
          check(`tpl-apply/${s.name}: "Use template" builds "${def.name}" (${titles.length} clips)`, titles.length > 0, titles.slice(0, 4).join(', '));
          check(`tpl-apply/${s.name}: slot-filled template puts the media on the timeline`, titles.some((t) => t.includes('v120-a.webm')), titles.join(', '));
          await seekTo(page, 1);
          const lit = await canvasNonBlack(page);
          check(`tpl-apply/${s.name}: "${def.name}" renders in the preview (non-black ${(lit === null ? '?' : (lit * 100).toFixed(1))}%)`, lit !== null && lit > 0.0005, lit === null ? 'no canvas' : `lit=${(lit * 100).toFixed(2)}%`);
        }
        for (const id of NEW_TEMPLATE_IDS.filter((x) => x !== 'fitness-challenge')) {
          const def = templateById.get(id);
          await openTab(page, 'Templates');
          const search = page.getByPlaceholder('Search for templates');
          await search.fill(def.name);
          await page.waitForTimeout(600);
          const chooseBtn = page.getByRole('button', { name: 'Choose media', exact: true }).first();
          let builtByEmptySlots = false;
          if ((await chooseBtn.count()) > 0) {
            await chooseBtn.click();
            await page.waitForTimeout(600);
            // "Use empty slots" BUILDS the project itself (onUse) — the
            // card then reads "Used ✓", so there is no 'Use template'
            // button left to click afterwards.
            await page.getByRole('button', { name: 'Use empty slots', exact: true }).first().click();
            builtByEmptySlots = true;
            await page.waitForTimeout(1500);
          }
          if (!builtByEmptySlots) {
            await page.getByRole('button', { name: 'Use template', exact: true }).first().click();
            await page.waitForTimeout(1500);
          }
          const titles = await timelineClipTitles(page);
          check(`tpl-apply/${s.name}: "Use template" builds "${def.name}" (${titles.length} clips)`, titles.length > 0, titles.slice(0, 4).join(', '));
          if (id === 'business-pitch') {
            check(`tpl-apply/${s.name}: unfilled slot becomes a "▶ Pitch clip" placeholder`, titles.some((t) => t.startsWith('▶ Pitch clip')), titles.join(', '));
          }
          // Seek past the text pop-in (animationIn starts ~invisible at t=0).
          await seekTo(page, 1);
          const lit = await canvasNonBlack(page);
          check(`tpl-apply/${s.name}: "${def.name}" renders in the preview (non-black ${(lit === null ? '?' : (lit * 100).toFixed(1))}%)`, lit !== null && lit > 0.0005, lit === null ? 'no canvas' : `lit=${(lit * 100).toFixed(2)}%`);
        }
        await page.screenshot({ path: path.join(OUT, `templates-applied-${s.name}.png`) });
      }
    }

    results[s.name] = { done: true };
  } catch (e) {
    check(`phase5/${s.name}: section completed without an aborted page`, false, String(e.message ?? e));
    results[s.name] = { done: false, error: String(e.message ?? e) };
  } finally {
    await ctx.close().catch(() => {});
  }
}

/* ---- real exports (1920 only): 2 GIFs animate in the MP4 ---- */
if (!NO_EXPORT) {
  const s = SIZES_ALL[0];
  console.log(`\n[export] ${s.name} (${s.w}x${s.h})`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { pageErrors.push(`export/${s.name}: ${e}`); console.log(`  !! pageerror export/${s.name}: ${e}`); });
  page.on('console', (m) => { if (m.type() === 'error') { pageErrors.push(`export/${s.name} console: ${m.text()}`); console.log(`  !! console-error export/${s.name}: ${m.text()}`); } });
  page.on('crash', () => { pageErrors.push(`export/${s.name}: RENDERER CRASH`); console.log(`  !! RENDERER CRASH export/${s.name}`); });
  try {
    for (const gif of [{ name: 'Rolling Ball', file: 'export-gif-rolling-ball.mp4' }, { name: 'Falling Snow', file: 'export-gif-falling-snow.mp4' }]) {
      await newProject(page);
      await openTab(page, 'Stickers');
      await clickSubNav(page, 'GIFs', 'GIPHY');
      await page.locator(`button[aria-label="Add animated sticker ${gif.name}"]`).first().click();
      await page.waitForTimeout(1200);
      check(`export/${s.name}: "${gif.name}" clip on the timeline`, (await page.locator(`section[aria-label="Timeline"] [title^="${gif.name}"]`).count()) > 0);
      // Same 3-snapshot method as the play loop (see the period note
      // there): either pair differing proves the GIF plays.
      let landed = true;
      for (const [f, key] of [[7, 'exp-025'], [15, 'exp-05'], [22, 'exp-075']]) {
        if (!(await seekExactFrame(page, f))) landed = false;
        await snapFrame(page, key);
      }
      check(`export/${s.name}: frame-exact seeks land for "${gif.name}" (frames 7/15/22)`, landed);
      const d1p = await snapDiffCentre(page, 'exp-025', 'exp-05');
      const d2p = await snapDiffCentre(page, 'exp-05', 'exp-075');
      const bestP = [d1p, d2p].filter(Boolean).reduce((m, d) => Math.max(m, d.mean), 0);
      check(`export/${s.name}: "${gif.name}" preview frames differ across 0.25/0.5/0.75 s (centre region)`, bestP > 0.5, `best centre mean=${bestP.toFixed(2)}`);
      const outFile = path.join(OUT, gif.file);
      const size = await doExport(page, outFile);
      check(`export/${s.name}: "${gif.name}" export completes and downloads an MP4`, size !== null && size > 10000, `${gif.file} ${size ?? 0} B`);
      if (size) {
        const dA = fileFrameDiff(outFile, 0.25, 0.5);
        const dB = fileFrameDiff(outFile, 0.5, 0.75);
        const dC = fileFrameDiff(outFile, 0.25, 0.75);
        const bestE = Math.max(dA?.mean ?? 0, dB?.mean ?? 0, dC?.mean ?? 0);
        check(`export/${s.name}: exported MP4 frames differ across 0.25/0.5/0.75 s ("${gif.name}" animates in export)`, bestE > 2, `best centre mean=${bestE.toFixed(2)} (0.25-0.5: ${dA?.mean.toFixed(2)}, 0.5-0.75: ${dB?.mean.toFixed(2)}, 0.25-0.75: ${dC?.mean.toFixed(2)})`);
        const match = await exportVsPreview(page, outFile, 0.5, 'exp-05');
        check(`export/${s.name}: exported frame at 0.5s matches the preview frame at 0.5s ("${gif.name}")`, !!match && match.mean < 12, match ? `centre mean=${match.mean.toFixed(2)} frac=${match.frac.toFixed(3)}` : 'no match data');
      }
    }
  } catch (e) {
    check(`export/${s.name}: export section completed without an aborted page`, false, String(e.message ?? e));
  } finally {
    await ctx.close().catch(() => {});
  }
}

check('0 page errors across all pages', pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
fs.writeFileSync(path.join(OUT, 'verify.json'), JSON.stringify({ checks, fails, pageErrors, results }, null, 2));
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ` — FAILURES: ${fails.join(' | ')}` : ''}`);
process.exit(fails.length ? 1 : 0);
