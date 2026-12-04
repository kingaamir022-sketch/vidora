#!/usr/bin/env node
/** Vidora v1.0.17 — verify: Phase 2 timeline editing behaviour (CF-185…197).
 * Covers the Phase 2 spec (§J):
 *  B-SNAP    snap line overlay (1 px teal) while a drag snaps.
 *  B-MAGNET  main-track magnet (default ON) + P toggle; gap-close on
 *            delete/trim/move on the FIRST video track only.
 *  B-RIPPLE  ripple UI: toolbar toggle + button, Shift+Delete, clip-menu
 *            Ripple delete, Close Gap via gap select + lane menu.
 *  B-SELECT  Shift range-select, box marquee, gap select, Escape, Alt-click.
 *  B-LINK    linked move/trim/delete/select (detached audio + text overlay),
 *            ~ toggle, Arrange ▸ Link to clip below / Unlink.
 *  B-SEGLINK segment follows its clip (move/trim/split/delete) while linked.
 *  B-SHORTCUTS restored M / Shift+Delete / Ctrl+D; new Q/W, P, ~, Escape,
 *            ↑/↓, Home/End, Shift+M, Ctrl+Shift+B, Ctrl+G, Ctrl+T, Ctrl+L,
 *            Ctrl+Y redo; Shift+Z zoom-to-fit; bare ←/→ frame step.
 *  B-TRIM    trim readout during a trim drag; grow-back + source cap.
 *  B-TRACKS  solo button, volume (≥72 px height), inline rename, height
 *            drag, track right-click menu, Add track via lane menu.
 *  B-GROUP   Ctrl+G / Arrange menu Group + Ungroup (stored groupId).
 *  B-MARKER  M adds a marker, Shift+M nav, ruler click jumps, menu delete.
 *  X-UNDO    Ctrl+Y redo; one drag = one undo step.
 * Run: node audit/capcut-fix/v117/verify.mjs (dev server :5200).
 * Fixtures are regenerated in-script (ffmpeg testsrc2, VP9/WebM). */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v117', 'verify');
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

/* ---- fixtures (regenerated every run; /tmp is wiped on restarts) ---- */
const FIX = {
  a: '/tmp/v117-a.webm',
  b: '/tmp/v117-b.webm',
  c: '/tmp/v117-c.webm',
};
for (const [key, file] of Object.entries(FIX)) {
  const hue = key === 'a' ? '' : key === 'b' ? ' -vf hue=h=120' : ' -vf hue=h=240';
  execSync(`ffmpeg -y -v error -f lavfi -i "testsrc2=size=960x540:rate=30:duration=10"${hue} -c:v libvpx-vp9 -b:v 0 -crf 30 -pix_fmt yuv420p "${file}"`);
  console.log(`fixture ${file} ${fs.statSync(file).size} B`);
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

/* ---- timeline geometry (scroll-aware) ---- */
async function lanesGeom(page) {
  const box = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().boundingBox();
  const scrollLeft = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().evaluate((el) => el.scrollLeft);
  return { box, scrollLeft };
}
async function setScroll(page, v) {
  await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().evaluate((el, val) => { el.scrollLeft = val; }, v);
  await page.waitForTimeout(200);
}
/** All clips whose title starts with `prefix`, sorted by start time. */
async function clipsInfo(page, prefix) {
  const { box, scrollLeft } = await lanesGeom(page);
  if (!box) return [];
  const loc = page.locator(`section[aria-label="Timeline"] [title^="${prefix}"]`);
  const n = await loc.count();
  const out = [];
  for (let i = 0; i < n; i++) {
    const el = loc.nth(i);
    const b = await el.boundingBox().catch(() => null);
    const title = await el.getAttribute('title');
    const m = title ? title.match(/· ([\d.]+)s ·/) : null;
    if (!b) continue;
    out.push({ box: b, duration: m ? +m[1] : null, start: +(((b.x - box.x + scrollLeft) / ZOOM).toFixed(2)), title });
  }
  out.sort((x, y) => x.start - y.start);
  return out;
}
async function clipInfo(page, prefix) {
  const all = await clipsInfo(page, prefix);
  return all[0] ?? null;
}
async function clipCount(page, prefix) {
  return page.locator(`section[aria-label="Timeline"] [title^="${prefix}"]`).count();
}
async function clickClip(page, prefix, position = { x: 30, y: 10 }) {
  const loc = page.locator(`section[aria-label="Timeline"] [title^="${prefix}"]`).first();
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await loc.click({ position });
  await page.waitForTimeout(350);
}
async function selectedClipCount(page) {
  return page.evaluate(() => {
    const els = document.querySelectorAll('section[aria-label="Timeline"] div[role="button"]');
    let n = 0;
    els.forEach((el) => { if (el.className.includes('ring-white')) n++; });
    return n;
  });
}
async function readPlayheadSeconds(page) {
  const t = await page.locator('span[aria-label="Timecode"]').first().textContent().catch(() => null);
  if (!t) return null;
  const m = t.trim().match(/^(\d+):(\d+):(\d+):(\d+)/);
  if (!m) return null;
  return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 30;
}
/** Click the timeline ruler at `seconds` (auto-scrolls the lanes if needed). */
async function seekTo(page, seconds) {
  const { box, scrollLeft } = await lanesGeom(page);
  if (!box) return false;
  const width = box.width;
  let sl = scrollLeft;
  if (seconds * ZOOM - sl > width - 40) {
    sl = Math.max(0, seconds * ZOOM - 100);
    await setScroll(page, sl);
  }
  const g = await lanesGeom(page);
  await page.mouse.click(g.box.x + seconds * ZOOM - g.scrollLeft, g.box.y + 12);
  await page.waitForTimeout(1200);
  const ph = await readPlayheadSeconds(page);
  return ph !== null && Math.abs(ph - seconds) < 0.2;
}
async function dragBy(page, x, y, dx, dy = 0) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 12 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await page.waitForTimeout(400);
}
/** Drag a clip so its start lands on `targetStart` (grab 1 s into the clip).
 * `beforeUp` runs while the pointer is held at the target (for snap-line /
 * trim-readout checks). */
async function dragClipTo(page, prefix, targetStart, beforeUp = null) {
  const info = await clipInfo(page, prefix);
  if (!info) return false;
  const { box, scrollLeft } = await lanesGeom(page);
  const grabOffset = 1; // seconds into the clip
  const gx = box.x + (info.start + grabOffset) * ZOOM - scrollLeft;
  const gy = info.box.y + info.box.height / 2;
  const tx = box.x + (targetStart + grabOffset) * ZOOM - scrollLeft;
  await page.mouse.move(gx, gy);
  await page.mouse.down();
  await page.mouse.move(tx, gy, { steps: 12 });
  await page.waitForTimeout(350);
  if (beforeUp) await beforeUp();
  await page.mouse.up();
  await page.waitForTimeout(450);
  return true;
}
async function trimClipEdge(page, prefix, edge, deltaSeconds, beforeUp = null) {
  const loc = page.locator(`section[aria-label="Timeline"] [title^="${prefix}"]`).first();
  const handle = loc.locator(`[data-edge="${edge}"]`).first();
  const hb = await handle.boundingBox();
  if (!hb) return false;
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(hb.x + hb.width / 2 + deltaSeconds * ZOOM, hb.y + hb.height / 2, { steps: 12 });
  await page.waitForTimeout(350);
  if (beforeUp) await beforeUp();
  await page.mouse.up();
  await page.waitForTimeout(450);
  return true;
}
/** The floating trim readout text (e.g. "-2.00s · 8.00s"), or null. */
async function trimReadoutText(page) {
  return page.evaluate(() => {
    const divs = document.querySelectorAll('div.fixed.z-50');
    for (const d of divs) {
      const t = (d.textContent ?? '').trim();
      if (/^[+-]?\d+\.\d+s · \d+\.\d+s$/.test(t)) return t;
    }
    return null;
  });
}
async function snapLineInfo(page) {
  const loc = page.locator('[data-testid="snap-line"]').first();
  if ((await loc.count()) === 0) return null;
  const box = await loc.boundingBox();
  const { box: lanes, scrollLeft } = await lanesGeom(page);
  return { box, time: lanes ? +(((box.x - lanes.x + scrollLeft) / ZOOM).toFixed(2)) : null };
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
async function markerCount(page) {
  return page.locator('[aria-label^="Marker "]').count();
}
/** Click a track-header button (Hide/Lock/Solo/...) for the named track. */
async function trackHeaderButton(page, trackName, label) {
  return page.evaluate(({ trackName, label }) => {
    const section = document.querySelector('section[aria-label="Timeline"]');
    if (!section) return false;
    // Track header rows are `div.relative.flex.flex-col` (the height
    // is an inline style since the B-TRACKS height drag — not h-14).
    const rows = section.querySelectorAll('div.relative.flex.flex-col');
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
        if ((p.tracks ?? []).some((t) => (t.clips ?? []).some((c) => c.name.startsWith('v117-')))) return p;
      }
      return null;
    } catch { return null; }
  });
}
function clipsOf(stored, namePrefix) {
  if (!stored) return [];
  return (stored.tracks ?? []).flatMap((t) => (t.clips ?? []).filter((c) => c.name.startsWith(namePrefix)));
}
async function press(page, key) {
  await page.keyboard.press(key);
  await page.waitForTimeout(450);
}
/** Close any open context menu by clicking its full-screen overlay
 * (Escape does NOT close TimelineShell menus — it clears the selection). */
async function closeAnyMenu(page) {
  if ((await page.locator('[role="menu"]').count()) === 0) return;
  await page.mouse.click(10, 10);
  await page.waitForTimeout(350);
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
const results = {};

for (const s of SIZES) {
  console.log(`\n[phase2] ${s.name} (${s.w}x${s.h}${s.dsf !== 1 ? `, dsf ${s.dsf}` : ''})`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(`phase2/${s.name}: ${e}`));
  await newProject(page);
  if (!(await importAndAdd(page, FIX.a, 'v117-a.webm'))) { await ctx.close(); continue; }
  if (!(await importAndAdd(page, FIX.b, 'v117-b.webm'))) { await ctx.close(); continue; }
  if (!(await importAndAdd(page, FIX.c, 'v117-c.webm'))) { await ctx.close(); continue; }
  await setScroll(page, 0);
  {
    const all = await clipsInfo(page, 'v117-');
    check(`setup/${s.name}: 3 clips packed at 0 / 10 / 20 s`, all.length === 3 && all[0].start === 0 && all[1].start === 10 && all[2].start === 20 && all.every((c) => c.duration === 10), JSON.stringify(all.map((c) => `${c.start}/${c.duration}`)));
  }
  const magnetPressed = async () => page.locator('section[aria-label="Timeline"] button[aria-label="Main track magnet"]').first().getAttribute('aria-pressed');
  const linkagePressed = async () => page.locator('section[aria-label="Timeline"] button[aria-label="Linkage"]').first().getAttribute('aria-pressed');
  check(`magnet/${s.name}: magnet ON by default`, (await magnetPressed()) === 'true');
  check(`link/${s.name}: linkage ON by default`, (await linkagePressed()) === 'true');

  // ---- B-MAGNET: delete packs; P off leaves the gap; P on packs ----
  {
    await clickClip(page, 'v117-b.webm ·');
    await press(page, 'Backspace');
    let all = await clipsInfo(page, 'v117-');
    check(`magnet/${s.name}: Delete (magnet ON) packs the track — c moves 20 → 10`, all.length === 2 && all[1].start === 10, JSON.stringify(all.map((c) => c.start)));
    await press(page, 'Control+z');
    all = await clipsInfo(page, 'v117-');
    check(`magnet/${s.name}: Ctrl+Z restores 3 clips at 0 / 10 / 20`, all.length === 3 && all[2].start === 20, JSON.stringify(all.map((c) => c.start)));
    await press(page, 'p');
    check(`magnet/${s.name}: P turns the magnet OFF (aria-pressed false)`, (await magnetPressed()) === 'false');
    await clickClip(page, 'v117-b.webm ·');
    await press(page, 'Backspace');
    all = await clipsInfo(page, 'v117-');
    check(`magnet/${s.name}: Delete (magnet OFF) leaves the gap — c stays at 20`, all.length === 2 && all[1].start === 20, JSON.stringify(all.map((c) => c.start)));
    await press(page, 'p');
    check(`magnet/${s.name}: P turns the magnet back ON`, (await magnetPressed()) === 'true');
    all = await clipsInfo(page, 'v117-');
    check(`magnet/${s.name}: turning the magnet ON packs immediately — c 20 → 10`, all.length === 2 && all[1].start === 10, JSON.stringify(all.map((c) => c.start)));
    // Undo the magnet-OFF delete (NOT a re-add — re-adding would make a
    // second clip c and lose clip b). The magnet-ON toggle pushed its
    // own undo entry for the pack, so two undos: pack, then delete.
    await press(page, 'Control+z');
    all = await clipsInfo(page, 'v117-');
    check(`magnet/${s.name}: Ctrl+Z undoes the pack (c back to 20)`, all.length === 2 && all[1].start === 20, JSON.stringify(all.map((c) => c.start)));
    await press(page, 'Control+z');
    all = await clipsInfo(page, 'v117-');
    const names = all.map((c) => (c.title ?? '').split(' · ')[0]);
    check(`magnet/${s.name}: Ctrl+Z undoes the delete — baseline a/b/c at 0 / 10 / 20`, all.length === 3 && names[0] === 'v117-a.webm' && names[1] === 'v117-b.webm' && names[2] === 'v117-c.webm' && all[0].start === 0 && all[1].start === 10 && all[2].start === 20, JSON.stringify(all.map((c) => `${c.start}:${c.title}`)));
  }

  // ---- B-SNAP: the snap line appears mid-drag; the clip snaps to 10 ----
  {
    await press(page, 'p'); // magnet OFF so the pack does not undo the snap landing
    let snapSeen = null;
    await dragClipTo(page, 'v117-c.webm ·', 10.2, async () => {
      snapSeen = await snapLineInfo(page);
      await page.screenshot({ path: path.join(OUT, `snap-line-${s.name}.png`) });
    });
    check(`snap/${s.name}: the 1 px teal snap line is visible mid-drag`, snapSeen !== null && snapSeen.time !== null, snapSeen ? `at ${snapSeen.time}s` : 'no line');
    if (snapSeen) check(`snap/${s.name}: snap line sits at the 10 s edge`, Math.abs(snapSeen.time - 10) < 0.01, `line at ${snapSeen.time}s`);
    let all = await clipsInfo(page, 'v117-');
    check(`snap/${s.name}: dragging c to ~10.2 s snaps it to 10.00 s`, all.length === 3 && all[2].start === 10, JSON.stringify(all.map((c) => c.start)));
    await press(page, 'Control+z');
    all = await clipsInfo(page, 'v117-');
    check(`snap/${s.name}: Ctrl+Z puts c back at 20`, all.length === 3 && all[2].start === 20, JSON.stringify(all.map((c) => c.start)));
    await press(page, 'p'); // magnet back ON
    check(`snap/${s.name}: magnet back ON`, (await magnetPressed()) === 'true');
  }

  // ---- B-TRIM: readout mid-drag, trim, grow-back, source cap ----
  {
    let readout = null;
    await trimClipEdge(page, 'v117-a.webm ·', 'end', -2, async () => {
      readout = await trimReadoutText(page);
      await page.screenshot({ path: path.join(OUT, `trim-readout-${s.name}.png`) });
    });
    check(`trim/${s.name}: trim readout appears mid-drag`, readout !== null, readout ?? 'none');
    if (readout) check(`trim/${s.name}: readout reads "-2.00s · 8.00s"`, readout === '-2.00s · 8.00s', readout);
    let info = await clipInfo(page, 'v117-a.webm ·');
    check(`trim/${s.name}: end-edge drag trims clip a to 8.00 s`, info !== null && info.duration === 8, info ? info.title : 'none');
    await trimClipEdge(page, 'v117-a.webm ·', 'end', 2);
    info = await clipInfo(page, 'v117-a.webm ·');
    check(`trim/${s.name}: end-edge drag grows it BACK to 10.00 s`, info !== null && info.duration === 10, info ? info.title : 'none');
    await trimClipEdge(page, 'v117-a.webm ·', 'end', 1);
    info = await clipInfo(page, 'v117-a.webm ·');
    check(`trim/${s.name}: dragging past the source end caps at 10.00 s`, info !== null && info.duration === 10, info ? info.title : 'none');
    // Trimming a does NOT move b/c (no magnet ripple on trim).
    const all = await clipsInfo(page, 'v117-');
    check(`trim/${s.name}: b/c stay at 10 / 20 after the trim round`, all.length === 3 && all[1].start === 10 && all[2].start === 20, JSON.stringify(all.map((c) => c.start)));
  }

  // ---- B-RIPPLE: Shift+Delete, Ripple toggle + plain Delete, toolbar button ----
  {
    await clickClip(page, 'v117-b.webm ·');
    await press(page, 'Shift+Delete');
    let all = await clipsInfo(page, 'v117-');
    check(`ripple/${s.name}: Shift+Delete ripples — c pulls 20 → 10`, all.length === 2 && all[1].start === 10, JSON.stringify(all.map((c) => c.start)));
    await press(page, 'Control+z');
    const rippleBtn = page.locator('section[aria-label="Timeline"] button[aria-label="Ripple"]').first();
    await rippleBtn.click();
    await page.waitForTimeout(300);
    check(`ripple/${s.name}: Ripple toggle turns ON`, (await rippleBtn.getAttribute('aria-pressed')) === 'true');
    await clickClip(page, 'v117-b.webm ·');
    await press(page, 'Backspace');
    all = await clipsInfo(page, 'v117-');
    check(`ripple/${s.name}: plain Delete ripples while the toggle is ON`, all.length === 2 && all[1].start === 10, JSON.stringify(all.map((c) => c.start)));
    await rippleBtn.click();
    await page.waitForTimeout(300);
    check(`ripple/${s.name}: Ripple toggle turns back OFF`, (await rippleBtn.getAttribute('aria-pressed')) === 'false');
    await press(page, 'Control+z');
    await clickClip(page, 'v117-b.webm ·');
    await page.locator('section[aria-label="Timeline"] button[aria-label="Ripple delete"]').first().click();
    await page.waitForTimeout(500);
    all = await clipsInfo(page, 'v117-');
    check(`ripple/${s.name}: toolbar Ripple delete button ripples`, all.length === 2 && all[1].start === 10, JSON.stringify(all.map((c) => c.start)));
    await press(page, 'Control+z');
    all = await clipsInfo(page, 'v117-');
    check(`ripple/${s.name}: Ctrl+Z restores 3 clips`, all.length === 3 && all[2].start === 20, JSON.stringify(all.map((c) => c.start)));
  }

  // ---- B-RIPPLE / CF-194: gap select + Close Gap via the lane menu ----
  {
    await press(page, 'p'); // magnet OFF so the gap survives the drag
    await dragClipTo(page, 'v117-c.webm ·', 25);
    let all = await clipsInfo(page, 'v117-');
    check(`gap/${s.name}: c dragged to 25 (gap 20–25)`, all.length === 3 && all[2].start === 25, JSON.stringify(all.map((c) => c.start)));
    await setScroll(page, 200);
    const g = await lanesGeom(page);
    // Click the empty lane at 22 s on the video row (ruler 24 + row 56).
    await page.mouse.click(g.box.x + 22 * ZOOM - g.scrollLeft, g.box.y + 24 + 28);
    await page.waitForTimeout(400);
    check(`gap/${s.name}: clicking the gap selects it (selected-gap highlight)`, (await page.locator('[data-testid="selected-gap"]').count()) === 1);
    await page.screenshot({ path: path.join(OUT, `gap-selected-${s.name}.png`) });
    // Right-click the same gap → lane menu → Close gap.
    await page.mouse.click(g.box.x + 22 * ZOOM - g.scrollLeft, g.box.y + 24 + 28, { button: 'right' });
    await page.waitForTimeout(500);
    const laneMenu = page.locator('[role="menu"][aria-label="Lane options"]');
    check(`gap/${s.name}: lane menu opens on right-click`, (await laneMenu.count()) > 0);
    const closeGap = laneMenu.getByRole('menuitem', { name: 'Close gap' });
    check(`gap/${s.name}: "Close gap" is enabled in the lane menu`, (await closeGap.count()) > 0 && (await closeGap.isEnabled()));
    await closeGap.click();
    await page.waitForTimeout(500);
    all = await clipsInfo(page, 'v117-');
    check(`gap/${s.name}: Close Gap pulls c back 25 → 20`, all.length === 3 && all[2].start === 20, JSON.stringify(all.map((c) => c.start)));
    await setScroll(page, 0);
    await press(page, 'p'); // magnet back ON
  }

  // ---- B-SPLIT / CF-193: Q/W ripple-trim ----
  {
    await seekTo(page, 5);
    await clickClip(page, 'v117-a.webm ·');
    await press(page, 'q');
    let all = await clipsInfo(page, 'v117-');
    check(`qw/${s.name}: Q trims a to 5 s and ripples b/c left (5 / 15)`, all.length === 3 && all[0].duration === 5 && all[1].start === 5 && all[2].start === 15, JSON.stringify(all.map((c) => `${c.start}/${c.duration}`)));
    await press(page, 'Control+z');
    await seekTo(page, 25);
    await clickClip(page, 'v117-c.webm ·');
    await press(page, 'w');
    all = await clipsInfo(page, 'v117-');
    check(`qw/${s.name}: W trims c to 5 s (20–25)`, all.length === 3 && all[2].duration === 5 && all[2].start === 20, JSON.stringify(all.map((c) => `${c.start}/${c.duration}`)));
    await press(page, 'Control+z');
    all = await clipsInfo(page, 'v117-');
    check(`qw/${s.name}: Ctrl+Z restores 3 clips at 10 s each`, all.length === 3 && all.every((c) => c.duration === 10), JSON.stringify(all.map((c) => `${c.start}/${c.duration}`)));
  }

  // ---- B-SPLIT: Ctrl+Shift+B split-all at the playhead ----
  {
    await seekTo(page, 5);
    await press(page, 'Control+Shift+b');
    let n = await clipCount(page, 'v117-a.webm');
    check(`splitall/${s.name}: Ctrl+Shift+B splits clip a into 2 (a + a (2))`, n === 2, `count ${n}`);
    const halves = await clipsInfo(page, 'v117-a.webm');
    check(`splitall/${s.name}: halves are 0–5 s and 5–10 s`, halves.length === 2 && halves[0].duration === 5 && halves[1].start === 5 && halves[1].duration === 5, JSON.stringify(halves.map((c) => `${c.start}/${c.duration}`)));
    await press(page, 'Control+z');
    n = await clipCount(page, 'v117-a.webm');
    check(`splitall/${s.name}: Ctrl+Z joins the halves back`, n === 1, `count ${n}`);
  }

  // ---- B-SELECT: Shift range, Escape, Ctrl+click, marquee, Alt-click ----
  {
    await clickClip(page, 'v117-a.webm ·');
    const cLoc = page.locator('section[aria-label="Timeline"] [title^="v117-c.webm ·"]').first();
    await cLoc.scrollIntoViewIfNeeded().catch(() => {});
    await cLoc.click({ position: { x: 30, y: 10 }, modifiers: ['Shift'] });
    await page.waitForTimeout(350);
    check(`select/${s.name}: Shift+click range-selects all 3 clips`, (await selectedClipCount(page)) === 3, `selected ${await selectedClipCount(page)}`);
    await page.screenshot({ path: path.join(OUT, `range-select-${s.name}.png`) });
    await press(page, 'Escape');
    check(`select/${s.name}: Escape clears the selection`, (await selectedClipCount(page)) === 0);
    await clickClip(page, 'v117-a.webm ·');
    const bLoc = page.locator('section[aria-label="Timeline"] [title^="v117-b.webm ·"]').first();
    await bLoc.click({ position: { x: 30, y: 10 }, modifiers: ['Control'] });
    await page.waitForTimeout(350);
    check(`select/${s.name}: Ctrl+click adds the second clip (2 selected)`, (await selectedClipCount(page)) === 2);
    await press(page, 'Escape');
    // Marquee: drag from the empty audio row (2 s) up into the video row (12 s).
    await setScroll(page, 0);
    const g = await lanesGeom(page);
    const yAudio = g.box.y + 24 + 56 + 28;
    const yVideo = g.box.y + 24 + 28;
    await page.mouse.move(g.box.x + 2 * ZOOM, yAudio);
    await page.mouse.down();
    await page.mouse.move(g.box.x + 12 * ZOOM, yVideo, { steps: 12 });
    await page.waitForTimeout(350);
    check(`select/${s.name}: marquee box appears while dragging`, (await page.locator('[data-testid="marquee"]').count()) === 1);
    await page.screenshot({ path: path.join(OUT, `marquee-${s.name}.png`) });
    await page.mouse.up();
    await page.waitForTimeout(400);
    check(`select/${s.name}: marquee selects the 2 clips it touches (a + b)`, (await selectedClipCount(page)) === 2, `selected ${await selectedClipCount(page)}`);
    // Alt-click picks one clip alone out of the multi-selection.
    await cLoc.scrollIntoViewIfNeeded().catch(() => {});
    await cLoc.click({ position: { x: 30, y: 10 }, modifiers: ['Alt'] });
    await page.waitForTimeout(350);
    check(`select/${s.name}: Alt+click picks clip c alone`, (await selectedClipCount(page)) === 1);
    await press(page, 'Escape');
    check(`select/${s.name}: Escape clears again`, (await selectedClipCount(page)) === 0);
  }

  // ---- B-SHORTCUTS / X-UNDO: frame step, ↑/↓, Home/End, Ctrl+Y, P, ~ ----
  {
    await seekTo(page, 10);
    await press(page, 'ArrowRight');
    let ph = await readPlayheadSeconds(page);
    check(`keys/${s.name}: bare → steps one frame (10:00 → 10:01)`, ph !== null && Math.abs(ph - 10 - 1 / 30) < 0.02, `playhead ${ph}`);
    await press(page, 'ArrowLeft');
    ph = await readPlayheadSeconds(page);
    check(`keys/${s.name}: bare ← steps back one frame`, ph !== null && Math.abs(ph - 10) < 0.02, `playhead ${ph}`);
    await seekTo(page, 7);
    await press(page, 'ArrowUp');
    ph = await readPlayheadSeconds(page);
    check(`keys/${s.name}: ↑ jumps to the previous edit point (7 → 0)`, ph !== null && Math.abs(ph - 0) < 0.05, `playhead ${ph}`);
    await press(page, 'ArrowDown');
    ph = await readPlayheadSeconds(page);
    check(`keys/${s.name}: ↓ jumps to the next edit point (0 → 10)`, ph !== null && Math.abs(ph - 10) < 0.05, `playhead ${ph}`);
    await press(page, 'End');
    ph = await readPlayheadSeconds(page);
    check(`keys/${s.name}: End goes to the timeline end (30 s)`, ph !== null && Math.abs(ph - 30) < 0.05, `playhead ${ph}`);
    await press(page, 'Home');
    ph = await readPlayheadSeconds(page);
    check(`keys/${s.name}: Home goes to the start (0 s)`, ph !== null && Math.abs(ph - 0) < 0.05, `playhead ${ph}`);
    // Ctrl+Y redo: delete, undo, redo.
    await clickClip(page, 'v117-b.webm ·');
    await press(page, 'Backspace');
    check(`undo/${s.name}: Delete leaves 2 clips`, (await clipCount(page, 'v117-')) === 2);
    await press(page, 'Control+z');
    check(`undo/${s.name}: Ctrl+Z restores 3 clips`, (await clipCount(page, 'v117-')) === 3);
    await press(page, 'Control+y');
    check(`undo/${s.name}: Ctrl+Y redoes the delete (2 clips)`, (await clipCount(page, 'v117-')) === 2);
    await press(page, 'Control+z');
    check(`undo/${s.name}: Ctrl+Z restores 3 clips again`, (await clipCount(page, 'v117-')) === 3);
    // One drag = one undo step: drag c +2 s, one Ctrl+Z restores it.
    await press(page, 'p'); // magnet OFF so the drag landing survives
    await dragClipTo(page, 'v117-c.webm ·', 22);
    let all = await clipsInfo(page, 'v117-');
    check(`undo/${s.name}: drag moves c 20 → 22`, all.length === 3 && all[2].start === 22, JSON.stringify(all.map((c) => c.start)));
    await press(page, 'Control+z');
    all = await clipsInfo(page, 'v117-');
    check(`undo/${s.name}: ONE Ctrl+Z undoes the whole drag (c back to 20)`, all.length === 3 && all[2].start === 20, JSON.stringify(all.map((c) => c.start)));
    await press(page, 'p'); // magnet back ON
    // P and ~ toggles.
    await press(page, 'p');
    check(`keys/${s.name}: P toggles the magnet off`, (await magnetPressed()) === 'false');
    await press(page, 'p');
    check(`keys/${s.name}: P toggles the magnet back on`, (await magnetPressed()) === 'true');
    await press(page, 'Shift+Backquote');
    check(`keys/${s.name}: ~ toggles linkage off`, (await linkagePressed()) === 'false');
    await press(page, 'Shift+Backquote');
    check(`keys/${s.name}: ~ toggles linkage back on`, (await linkagePressed()) === 'true');
  }

  // ---- B-MARKER: M, Shift+M nav, ruler click, toolbar button, menu delete ----
  {
    await seekTo(page, 4);
    await press(page, 'm');
    check(`marker/${s.name}: M adds a marker at the playhead`, (await markerCount(page)) === 1);
    const marker = page.locator('[aria-label^="Marker "]').first();
    const mLabel = await marker.getAttribute('aria-label');
    check(`marker/${s.name}: marker sits at 4.00 s`, mLabel !== null && mLabel.includes('4.00 seconds'), mLabel ?? 'none');
    await seekTo(page, 0);
    await press(page, 'Shift+m');
    let ph = await readPlayheadSeconds(page);
    check(`marker/${s.name}: Shift+M jumps to the next marker (0 → 4)`, ph !== null && Math.abs(ph - 4) < 0.05, `playhead ${ph}`);
    await seekTo(page, 0);
    await marker.click();
    await page.waitForTimeout(500);
    ph = await readPlayheadSeconds(page);
    check(`marker/${s.name}: clicking the marker on the ruler jumps to it`, ph !== null && Math.abs(ph - 4) < 0.05, `playhead ${ph}`);
    // Toolbar "Add marker" button toggles the marker at the playhead OFF, M back ON.
    await page.locator('section[aria-label="Timeline"] button[aria-label="Add marker"]').first().click();
    await page.waitForTimeout(400);
    check(`marker/${s.name}: toolbar Add marker toggles the marker off`, (await markerCount(page)) === 0);
    await press(page, 'm');
    check(`marker/${s.name}: M adds it back`, (await markerCount(page)) === 1);
    // Right-click the marker → Delete marker.
    const marker2 = page.locator('[aria-label^="Marker "]').first();
    await marker2.click({ button: 'right' });
    await page.waitForTimeout(500);
    const markerMenu = page.locator('[role="menu"][aria-label="Marker options"]');
    check(`marker/${s.name}: marker right-click menu opens`, (await markerMenu.count()) > 0);
    await markerMenu.getByRole('menuitem', { name: 'Delete marker' }).click();
    await page.waitForTimeout(400);
    check(`marker/${s.name}: Delete marker removes it`, (await markerCount(page)) === 0);
  }

  // ---- B-SHORTCUTS: Ctrl+D duplicate, Ctrl+T text, Arrange ▸ Group/Ungroup, menu Ripple delete ----
  {
    await clickClip(page, 'v117-a.webm ·');
    await press(page, 'Control+d');
    let n = await clipCount(page, 'v117-');
    check(`keys/${s.name}: Ctrl+D duplicates the clip (3 → 4 clips)`, n === 4, `count ${n}`);
    await page.screenshot({ path: path.join(OUT, `duplicate-${s.name}.png`) });
    await press(page, 'Control+z');
    n = await clipCount(page, 'v117-');
    check(`keys/${s.name}: Ctrl+Z removes the duplicate`, n === 3, `count ${n}`);
    // Ctrl+T inserts a text clip at the playhead (used by the B-LINK test below).
    await seekTo(page, 4);
    await press(page, 'Control+t');
    let text = await clipInfo(page, 'Text ·');
    check(`keys/${s.name}: Ctrl+T inserts a text clip at the playhead`, text !== null && Math.abs(text.start - 4) < 0.05 && text.duration === 3, text ? `${text.start}/${text.duration}` : 'none');
    // Group via the Arrange submenu, then Ungroup via the same menu.
    await clickClip(page, 'v117-a.webm ·');
    const bLoc = page.locator('section[aria-label="Timeline"] [title^="v117-b.webm ·"]').first();
    await bLoc.click({ position: { x: 30, y: 10 }, modifiers: ['Control'] });
    await page.waitForTimeout(350);
    const aLoc = page.locator('section[aria-label="Timeline"] [title^="v117-a.webm ·"]').first();
    await aLoc.click({ button: 'right', position: { x: 30, y: 10 } });
    await page.waitForTimeout(500);
    check(`menu/${s.name}: right-click keeps the 2-clip selection (CF-199)`, (await selectedClipCount(page)) === 2, `selected ${await selectedClipCount(page)}`);
    const clipMenu = page.locator('[role="menu"][aria-label="Clip context menu"]');
    check(`menu/${s.name}: clip right-click menu opens`, (await clipMenu.count()) > 0);
    await clipMenu.getByRole('menuitem', { name: 'Arrange' }).hover();
    await page.waitForTimeout(400);
    {
      const gb = await page.getByRole('menuitem', { name: 'Group (Ctrl+G)' }).boundingBox();
      check(`menu/${s.name}: Arrange submenu sits inside the viewport (CF-201)`, gb !== null && gb.y >= 0 && gb.y + gb.height <= s.h, gb ? `y ${Math.round(gb.y)}–${Math.round(gb.y + gb.height)} of ${s.h}` : 'no box');
    }
    await page.getByRole('menuitem', { name: 'Group (Ctrl+G)' }).click();
    await page.waitForTimeout(400);
    let stored = await storedProject(page);
    let ga = clipsOf(stored, 'v117-a.webm');
    let gb = clipsOf(stored, 'v117-b.webm');
    check(`group/${s.name}: Group (Ctrl+G) gives a + b the same groupId`, ga.length === 1 && gb.length === 1 && !!ga[0].groupId && ga[0].groupId === gb[0].groupId, JSON.stringify([ga[0]?.groupId, gb[0]?.groupId]));
    await aLoc.click({ button: 'right', position: { x: 30, y: 10 } });
    await page.waitForTimeout(500);
    await page.locator('[role="menu"][aria-label="Clip context menu"]').getByRole('menuitem', { name: 'Arrange' }).hover();
    await page.waitForTimeout(400);
    await page.getByRole('menuitem', { name: 'Ungroup (Ctrl+Shift+G)' }).click();
    await page.waitForTimeout(400);
    stored = await storedProject(page);
    ga = clipsOf(stored, 'v117-a.webm');
    check(`group/${s.name}: Ungroup clears the groupId`, ga.length === 1 && !ga[0].groupId, JSON.stringify(ga[0]?.groupId));
    // Same round-trip via the keyboard: Ctrl+G groups, Ctrl+Shift+G ungroups.
    await clickClip(page, 'v117-a.webm ·');
    await bLoc.click({ position: { x: 30, y: 10 }, modifiers: ['Control'] });
    await page.waitForTimeout(350);
    await press(page, 'Control+g');
    stored = await storedProject(page);
    ga = clipsOf(stored, 'v117-a.webm');
    gb = clipsOf(stored, 'v117-b.webm');
    check(`group/${s.name}: Ctrl+G groups a + b`, ga.length === 1 && gb.length === 1 && !!ga[0].groupId && ga[0].groupId === gb[0].groupId, JSON.stringify([ga[0]?.groupId, gb[0]?.groupId]));
    await press(page, 'Control+Shift+g');
    stored = await storedProject(page);
    ga = clipsOf(stored, 'v117-a.webm');
    check(`group/${s.name}: Ctrl+Shift+G ungroups them`, ga.length === 1 && !ga[0].groupId, JSON.stringify(ga[0]?.groupId));
    // Ripple delete via the clip context menu (select b alone first —
    // the menu acts on the selection, and a right-click keeps a
    // multi-selection, so a stale a+b selection would delete both).
    await clickClip(page, 'v117-b.webm ·');
    await bLoc.click({ button: 'right', position: { x: 30, y: 10 } });
    await page.waitForTimeout(500);
    await page.locator('[role="menu"][aria-label="Clip context menu"]').getByRole('menuitem', { name: 'Ripple delete (Shift+Delete)' }).click();
    await page.waitForTimeout(500);
    let all = await clipsInfo(page, 'v117-');
    check(`menu/${s.name}: menu Ripple delete ripples — c pulls 20 → 10`, all.length === 2 && all[1].start === 10, JSON.stringify(all.map((c) => c.start)));
    await press(page, 'Control+z');
    all = await clipsInfo(page, 'v117-');
    check(`menu/${s.name}: Ctrl+Z restores 3 clips`, all.length === 3 && all[2].start === 20, JSON.stringify(all.map((c) => c.start)));
  }

  // ---- B-LINK: text overlay — Link to clip below, follow on move, Unlink ----
  {
    // The text clip [4,7) sits over clip a [0,10). Link it via Arrange.
    const textLoc = page.locator('section[aria-label="Timeline"] [title^="Text ·"]').first();
    await textLoc.click({ button: 'right', position: { x: 20, y: 8 } });
    await page.waitForTimeout(500);
    await page.locator('[role="menu"][aria-label="Clip context menu"]').getByRole('menuitem', { name: 'Arrange' }).hover();
    await page.waitForTimeout(400);
    const linkItem = page.getByRole('menuitem', { name: 'Link to clip below' });
    check(`link/${s.name}: Arrange offers "Link to clip below" for the text clip`, (await linkItem.count()) > 0 && (await linkItem.isEnabled()));
    await linkItem.click();
    await page.waitForTimeout(400);
    // Re-open the menu: it must now offer Unlink instead.
    await textLoc.click({ button: 'right', position: { x: 20, y: 8 } });
    await page.waitForTimeout(500);
    await page.locator('[role="menu"][aria-label="Clip context menu"]').getByRole('menuitem', { name: 'Arrange' }).hover();
    await page.waitForTimeout(400);
    check(`link/${s.name}: after linking, Arrange offers "Unlink"`, (await page.getByRole('menuitem', { name: 'Unlink' }).count()) > 0);
    await closeAnyMenu(page);
    check(`link/${s.name}: the menu closes on an outside click`, (await page.locator('[role="menu"]').count()) === 0);
    // Move clip a +2 s (magnet OFF): the linked text follows.
    await press(page, 'p');
    await dragClipTo(page, 'v117-a.webm ·', 2);
    let text = await clipInfo(page, 'Text ·');
    check(`link/${s.name}: moving clip a +2 s moves the linked text 4 → 6`, text !== null && Math.abs(text.start - 6) < 0.05, text ? `text at ${text.start}` : 'none');
    await press(page, 'p'); // magnet ON packs: a → 0, text → 4
    text = await clipInfo(page, 'Text ·');
    check(`link/${s.name}: magnet pack moves the text back with clip a (6 → 4)`, text !== null && Math.abs(text.start - 4) < 0.05, text ? `text at ${text.start}` : 'none');
    // Unlink, then move clip a alone.
    await textLoc.click({ button: 'right', position: { x: 20, y: 8 } });
    await page.waitForTimeout(500);
    await page.locator('[role="menu"][aria-label="Clip context menu"]').getByRole('menuitem', { name: 'Arrange' }).hover();
    await page.waitForTimeout(400);
    await page.getByRole('menuitem', { name: 'Unlink' }).click();
    await page.waitForTimeout(400);
    await press(page, 'p'); // magnet OFF
    await dragClipTo(page, 'v117-a.webm ·', 2);
    text = await clipInfo(page, 'Text ·');
    check(`link/${s.name}: after Unlink, moving clip a leaves the text at 4`, text !== null && Math.abs(text.start - 4) < 0.05, text ? `text at ${text.start}` : 'none');
    // Clean up: delete the text clip, pack clip a back to 0.
    await textLoc.click({ position: { x: 20, y: 8 } });
    await page.waitForTimeout(300);
    await press(page, 'Backspace');
    check(`link/${s.name}: text clip deleted`, (await clipCount(page, 'Text ·')) === 0);
    await press(page, 'p'); // magnet ON packs clip a back to 0
    const aInfo = await clipInfo(page, 'v117-a.webm ·');
    check(`link/${s.name}: magnet pack puts clip a back at 0`, aInfo !== null && aInfo.start === 0, aInfo ? `a at ${aInfo.start}` : 'none');
  }

  // ---- B-LINK: detached audio — separate, follow on move/trim, delete with video ----
  {
    await clickClip(page, 'v117-a.webm ·');
    await press(page, 'Control+Shift+s');
    let audio = await clipInfo(page, 'v117-a.webm (audio)');
    check(`link/${s.name}: Ctrl+Shift+S separates the audio (linked clip on Audio 1)`, audio !== null && audio.start === 0 && audio.duration === 10, audio ? `${audio.start}/${audio.duration}` : 'none');
    await press(page, 'p'); // magnet OFF
    await dragClipTo(page, 'v117-a.webm ·', 2);
    audio = await clipInfo(page, 'v117-a.webm (audio)');
    check(`link/${s.name}: moving clip a +2 s moves the detached audio 0 → 2`, audio !== null && Math.abs(audio.start - 2) < 0.05, audio ? `audio at ${audio.start}` : 'none');
    // a [2,12) now overlaps b [10,20) on the same row, and b renders
    // on top — a's end handle is unreachable until b moves clear.
    // (dragClipTo takes an ABSOLUTE target start: b 10 → 12.)
    await dragClipTo(page, 'v117-b.webm ·', 12);
    // Trim clip a's end -2 s: the audio clamps to the new end.
    await trimClipEdge(page, 'v117-a.webm ·', 'end', -2);
    audio = await clipInfo(page, 'v117-a.webm (audio)');
    check(`link/${s.name}: trimming clip a's end clamps the audio (2–10, 8 s)`, audio !== null && Math.abs(audio.start - 2) < 0.05 && audio.duration === 8, audio ? `${audio.start}/${audio.duration}` : 'none');
    await press(page, 'Control+z'); // undo the trim (one drag = one undo step)
    audio = await clipInfo(page, 'v117-a.webm (audio)');
    check(`link/${s.name}: Ctrl+Z restores the trim (audio back to 10 s)`, audio !== null && audio.duration === 10, audio ? `${audio.start}/${audio.duration}` : 'none');
    await press(page, 'p'); // magnet ON packs: a → 0, audio → 0
    audio = await clipInfo(page, 'v117-a.webm (audio)');
    check(`link/${s.name}: magnet pack moves the audio back with clip a (2 → 0)`, audio !== null && audio.start === 0, audio ? `audio at ${audio.start}` : 'none');
    // Delete clip a: the linked audio goes with it.
    await clickClip(page, 'v117-a.webm ·');
    await press(page, 'Backspace');
    check(`link/${s.name}: deleting clip a deletes its linked audio too`, (await clipCount(page, 'v117-a.webm (audio)')) === 0 && (await clipCount(page, 'v117-a.webm ·')) === 0);
    await press(page, 'Control+z');
    audio = await clipInfo(page, 'v117-a.webm (audio)');
    check(`link/${s.name}: Ctrl+Z brings clip a + its audio back`, audio !== null && (await clipCount(page, 'v117-a.webm ·')) === 1);
    // Deleting the audio alone leaves the video (link points follower →
    // leader). A plain click selects the whole linked set (B-LINK), so
    // Alt+click selects ONLY the audio first.
    await page.locator('section[aria-label="Timeline"] [title^="v117-a.webm (audio)"]').first().click({ position: { x: 20, y: 8 }, modifiers: ['Alt'] });
    await page.waitForTimeout(350);
    await press(page, 'Backspace');
    check(`link/${s.name}: deleting the audio alone leaves clip a`, (await clipCount(page, 'v117-a.webm (audio)')) === 0 && (await clipCount(page, 'v117-a.webm ·')) === 1);
    const all = await clipsInfo(page, 'v117-');
    check(`link/${s.name}: baseline restored — 3 video clips at 0 / 10 / 20`, all.length === 3 && all[0].start === 0 && all[1].start === 10 && all[2].start === 20, JSON.stringify(all.map((c) => c.start)));
  }

  // ---- B-SEGLINK: segment follows its clip (move / split / delete) while linked ----
  {
    await seekTo(page, 0);
    await clickClip(page, 'v117-a.webm ·');
    await openTab(page, 'Effects');
    await page.locator('nav[aria-label="Panel sections"]').getByRole('button', { name: 'Classic', exact: true }).first().click();
    await page.waitForTimeout(600);
    await page.locator('.panel-content').getByRole('button', { name: 'Apply Grayscale', exact: true }).first().click();
    await page.waitForTimeout(600);
    let info = await segmentInfo(page);
    check(`seglink/${s.name}: "+" creates a segment 0.00–2.00 s on clip a`, info !== null && info.start === 0 && info.end === 2, info ? info.title : 'none');
    await press(page, 'p'); // magnet OFF
    await dragClipTo(page, 'v117-a.webm ·', 2);
    info = await segmentInfo(page);
    check(`seglink/${s.name}: moving clip a +2 s moves the segment 0–2 → 2–4`, info !== null && info.start === 2 && info.end === 4, info ? info.title : 'none');
    await page.screenshot({ path: path.join(OUT, `seg-follows-${s.name}.png`) });
    // Split clip a at 3 s: the crossing segment splits in two.
    await seekTo(page, 3);
    await clickClip(page, 'v117-a.webm ·');
    await press(page, 'Control+b');
    check(`seglink/${s.name}: splitting at 3 s splits the crossing segment (now 2)`, (await segmentCount(page)) === 2, `count ${await segmentCount(page)}`);
    const seg0 = await segmentInfo(page, 0);
    const seg1 = await segmentInfo(page, 1);
    check(`seglink/${s.name}: halves are 2–3 s and 3–4 s`, seg0 !== null && seg1 !== null && seg0.start === 2 && seg0.end === 3 && seg1.start === 3 && seg1.end === 4, `${seg0?.start}–${seg0?.end}, ${seg1?.start}–${seg1?.end}`);
    await press(page, 'Control+z');
    check(`seglink/${s.name}: Ctrl+Z joins the segment back (1 segment)`, (await segmentCount(page)) === 1);
    await press(page, 'p'); // magnet ON packs clip a + segment back to 0–2
    info = await segmentInfo(page);
    check(`seglink/${s.name}: magnet pack moves the segment back to 0–2`, info !== null && info.start === 0 && info.end === 2, info ? info.title : 'none');
    // Delete clip a: its segment goes with it.
    await clickClip(page, 'v117-a.webm ·');
    await press(page, 'Backspace');
    check(`seglink/${s.name}: deleting clip a deletes its segment`, (await segmentCount(page)) === 0);
    await press(page, 'Control+z');
    check(`seglink/${s.name}: Ctrl+Z brings clip a + its segment back`, (await segmentCount(page)) === 1 && (await clipCount(page, 'v117-a.webm ·')) === 1);
    // Clean up: Backspace on the segment deletes only the segment.
    await page.locator('[data-testid="effect-segment"]').first().click();
    await page.waitForTimeout(300);
    await press(page, 'Backspace');
    check(`seglink/${s.name}: Backspace deletes the segment, clip a survives`, (await segmentCount(page)) === 0 && (await clipCount(page, 'v117-a.webm ·')) === 1);
  }

  // ---- B-TRACKS: solo, volume via height drag, inline rename, track menu, Add track ----
  {
    check(`track/${s.name}: Solo button found for Video 1`, await trackHeaderButton(page, 'Video 1', 'Solo track'));
    await page.waitForTimeout(300);
    check(`track/${s.name}: solo is now on (Unsolo track shown)`, await trackHeaderButton(page, 'Video 1', 'Unsolo track'));
    await page.waitForTimeout(300);
    check(`track/${s.name}: solo is off again (Solo track shown)`, await trackHeaderButton(page, 'Video 1', 'Solo track'));
    // Height drag: the volume slider appears at ≥72 px.
    const resize = page.locator('section[aria-label="Timeline"] [aria-label="Resize Video 1 track height"]').first();
    const rb = await resize.boundingBox();
    if (rb) {
      await dragBy(page, rb.x + rb.width / 2, rb.y + rb.height / 2, 0, 24);
      const vol = page.locator('section[aria-label="Timeline"] input[aria-label="Volume for Video 1"]');
      check(`track/${s.name}: height drag to ≥72 px reveals the volume slider`, (await vol.count()) === 1);
      if ((await vol.count()) === 1) {
        await vol.evaluate((el) => {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(el, '0.5');
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        });
        await page.waitForTimeout(400);
        check(`track/${s.name}: volume slider sets to 0.5`, Number(await vol.inputValue()) === 0.5, `value ${await vol.inputValue()}`);
      }
      const rb2 = await resize.boundingBox();
      if (rb2) await dragBy(page, rb2.x + rb2.width / 2, rb2.y + rb2.height / 2, 0, -24);
      await page.waitForTimeout(300);
      check(`track/${s.name}: height drag back hides the volume slider`, (await page.locator('section[aria-label="Timeline"] input[aria-label="Volume for Video 1"]').count()) === 0);
    } else check(`track/${s.name}: track-height resize handle found`, false);
    // Inline rename: double-click the track name.
    const nameEl = page.locator('section[aria-label="Timeline"] [title="Video 1 — double-click to rename"]').first();
    await nameEl.dblclick();
    await page.waitForTimeout(400);
    const renameInput = page.locator('section[aria-label="Timeline"] input[aria-label="Rename Video 1"]');
    check(`track/${s.name}: double-click opens the rename input`, (await renameInput.count()) === 1);
    if ((await renameInput.count()) === 1) {
      await renameInput.fill('Main');
      await renameInput.press('Enter');
      await page.waitForTimeout(400);
      check(`track/${s.name}: rename to "Main" sticks`, (await page.locator('section[aria-label="Timeline"] [title="Main — double-click to rename"]').count()) === 1);
      const nameEl2 = page.locator('section[aria-label="Timeline"] [title="Main — double-click to rename"]').first();
      await nameEl2.dblclick();
      await page.waitForTimeout(400);
      const renameBack = page.locator('section[aria-label="Timeline"] input[aria-label="Rename Main"]');
      if ((await renameBack.count()) === 1) {
        await renameBack.fill('Video 1');
        await renameBack.press('Enter');
        await page.waitForTimeout(400);
      }
      check(`track/${s.name}: rename back to "Video 1"`, (await page.locator('section[aria-label="Timeline"] [title="Video 1 — double-click to rename"]').count()) === 1);
    }
    // Track right-click menu.
    await page.locator('section[aria-label="Timeline"] button[aria-label="Track options for Video 1"]').first().click();
    await page.waitForTimeout(500);
    const trackMenu = page.locator('[role="menu"][aria-label="Track options"]');
    check(`track/${s.name}: track menu opens`, (await trackMenu.count()) > 0);
    const menuText = (await trackMenu.textContent()) ?? '';
    for (const item of ['Hide track', 'Lock track', 'Audio', 'Order', 'Add track', 'Volume']) {
      check(`track/${s.name}: track menu has "${item}"`, menuText.includes(item), menuText.slice(0, 160));
    }
    // The solo item's label toggles with state ("Solo track" when off,
    // "Unsolo track" when on) — the solo test above leaves it ON.
    check(`track/${s.name}: track menu has a solo toggle`, menuText.includes('Solo track') || menuText.includes('Unsolo track'), menuText.slice(0, 160));
    await page.screenshot({ path: path.join(OUT, `track-menu-${s.name}.png`) });
    await closeAnyMenu(page);
    check(`track/${s.name}: the track menu closes on an outside click`, (await page.locator('[role="menu"]').count()) === 0);
    // Add track via the lane menu (last — it changes the row layout).
    // Right-click an EMPTY part of the Video 1 row: clip a gives the
    // row's y, and x = 35 s is past all clips (they end at 30 s). The
    // header column scrolls independently of the lanes, so a header
    // row's y does NOT give the lane row's y.
    const g = await lanesGeom(page);
    const aBox = await clipInfo(page, 'v117-a.webm ·');
    const laneY = aBox ? aBox.box.y + aBox.box.height / 2 : g.box.y + 24 + 28;
    await page.mouse.click(g.box.x + 35 * ZOOM - g.scrollLeft, laneY, { button: 'right' });
    await page.waitForTimeout(500);
    const laneMenu2 = page.locator('[role="menu"][aria-label="Lane options"]');
    const laneOpened = (await laneMenu2.count()) > 0;
    check(`track/${s.name}: lane menu opens on empty Video 1 lane`, laneOpened);
    if (laneOpened) {
      await laneMenu2.getByRole('menuitem', { name: 'Add track' }).hover();
      await page.waitForTimeout(400);
      await page.getByRole('menuitem', { name: 'Video track below' }).click();
      await page.waitForTimeout(500);
      // The track IS added, but empty tracks are not rendered
      // (`visibleTracks` filters to tracks with clips/segments), so
      // verify in the stored project, not the DOM.
      const storedAfter = await storedProject(page);
      const names = (storedAfter?.tracks ?? []).map((t) => t.name);
      check(`track/${s.name}: "Video track below" adds a Video 2 track`, names.includes('Video 2'), JSON.stringify(names));
    }
  }

  // ---- B-SHORTCUTS / CF-197: Shift+Z zoom-to-fit (last — it changes px/s) ----
  {
    const zoomSlider = page.locator('input[aria-label="Timeline zoom"]');
    const z0 = Number(await zoomSlider.inputValue());
    await press(page, 'Shift+z');
    const z1 = Number(await zoomSlider.inputValue());
    check(`zoom/${s.name}: Shift+Z zoom-to-fit changes the zoom (${z0} → ${z1})`, z1 !== z0, `${z0} → ${z1}`);
    await zoomSlider.evaluate((el) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, '24');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForTimeout(400);
    check(`zoom/${s.name}: zoom restored to 24`, Number(await zoomSlider.inputValue()) === 24, `value ${await zoomSlider.inputValue()}`);
  }
  await page.screenshot({ path: path.join(OUT, `final-${s.name}.png`) });
  results[s.name] = { clipsFinal: await clipCount(page, 'v117-') };
  await ctx.close();
}

check('0 page errors across all pages', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(OUT, 'verify.json'), JSON.stringify({ checks, fails, pageErrors, results }, null, 2));
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ` — FAILURES: ${fails.join(' | ')}` : ''}`);
process.exit(fails.length ? 1 : 0);
