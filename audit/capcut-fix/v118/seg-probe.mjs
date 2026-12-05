#!/usr/bin/env node
/** v118 probe: replay the v116 segment flow (§C.2 → split → Backspace →
 * Tools click → drag → Ctrl+Z) and dump the store's segment list after
 * each step, to decide whether the v116 re-run failures are stale
 * expectations (Phase 2 magnet + B-SEGLINK split) or a real regression.
 * Run: node audit/capcut-fix/v118/seg-probe.mjs (dev server :5200). */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const ZOOM = 24;
const VIDEO = '/tmp/v116-square.webm';

const browser = await chromium.launch({ executablePath: EXE });
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 200)));

async function dismissDialogs() {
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
async function waitForLoad() {
  try { await page.getByText(/Loading\.\.\. \d+%/, { exact: false }).first().waitFor({ state: 'detached', timeout: 4000 }); } catch { /* gone */ }
  await page.waitForTimeout(200);
}
async function dragBy(x, y, dx, dy = 0) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(500);
}
async function lanesGeom() {
  const box = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().boundingBox();
  const scrollLeft = await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().evaluate((el) => el.scrollLeft);
  return { box, scrollLeft };
}
async function seekTo(seconds) {
  const { box, scrollLeft } = await lanesGeom();
  if (!box) return false;
  let sl = scrollLeft;
  if (seconds * ZOOM - sl > box.width - 40) {
    sl = Math.max(0, seconds * ZOOM - 100);
    await page.locator('section[aria-label="Timeline"] div.overflow-x-auto').first().evaluate((el, val) => { el.scrollLeft = val; }, sl);
    await page.waitForTimeout(200);
  }
  const g = await lanesGeom();
  await page.mouse.click(g.box.x + seconds * ZOOM - g.scrollLeft, g.box.y + 12);
  await page.waitForTimeout(1200);
  const t = await page.locator('span[aria-label="Timecode"]').first().textContent().catch(() => null);
  console.log(`[seek] playhead timecode after seeking to ${seconds}s: ${t}`);
  return true;
}
async function segs() {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.includes('vidora')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k));
        const p = v?.project ?? v;
        if (p?.tracks) {
          return (p.tracks ?? []).flatMap((t) => (t.segments ?? []).map((s) => `${s.effect.name} ${s.start.toFixed(2)}–${(s.start + s.duration).toFixed(2)} on ${t.name} (clip ${s.targetClipId.slice(0, 8)})`));
        }
      } catch { /* not json */ }
    }
    return ['<no stored project found>'];
  });
}
async function segCount() { return page.locator('[data-testid="effect-segment"]').count(); }
function log(step) { return segs().then((s) => console.log(`[${step}] dom=${0} stored:`, JSON.stringify(s))); }
async function dump(step) {
  const s = await segs();
  const n = await segCount();
  console.log(`[${step}] DOM segments=${n} stored=${JSON.stringify(s)}`);
}

await page.goto(URL);
await dismissDialogs();
await waitForLoad();
await page.getByRole('button', { name: 'Create new project' }).first().click();
await page.waitForTimeout(800);
await dismissDialogs();
await waitForLoad();
// import + add the clip (v117 importAndAdd verbatim)
{
  const fileInput = page.locator('.panel-content input[type="file"]').first();
  await fileInput.setInputFiles(VIDEO);
  await page.waitForTimeout(1500);
  const mediaNav = page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Media' }).first();
  await mediaNav.click().catch(() => {});
  await page.waitForTimeout(1500);
  const card = page.locator('.panel-content button', { hasText: 'v116-square' }).first();
  await card.waitFor({ timeout: 15000 });
  await card.click();
  await page.waitForTimeout(2500);
  console.log('[import] clip on timeline:', await page.locator('section[aria-label="Timeline"] [title^="v116-square"]').count());
}
const clip = page.locator('section[aria-label="Timeline"] [title^="v116-square"]').first();
await clip.click();
await page.waitForTimeout(300);
// Effects → Classic → "+" on Grayscale (segment 0–2s at playhead 0)
await page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Effects' }).first().click();
await page.waitForTimeout(800);
await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Classic' }).first().click();
await page.waitForTimeout(600);
await page.locator('button[aria-label="Apply Grayscale"]').first().click();
await page.waitForTimeout(600);
await dump('after + (expect 0-2s)');
// drag the segment +3s → 3–5s
{
  const seg = page.locator('[data-testid="effect-segment"]').first();
  const b = await seg.boundingBox();
  await dragBy(b.x + b.width / 2, b.y + b.height / 2, 3 * ZOOM);
}
await dump('after drag +3s (expect 3-5s)');
// resize start edge to 2s, end edge to 6s
{
  const seg = page.locator('[data-testid="effect-segment"]').first();
  const sb = await seg.boundingBox();
  await dragBy(sb.x + 2, sb.y + sb.height / 2, -1 * ZOOM);
  await dump('after start-edge resize (expect 2-5s)');
  const seg2 = page.locator('[data-testid="effect-segment"]').first();
  const sb2 = await seg2.boundingBox();
  await dragBy(sb2.x + sb2.width - 2, sb2.y + sb2.height / 2, 1 * ZOOM);
  await dump('after end-edge resize (expect 2-6s)');
}
// c6: drag the CLIP +2s — Phase 2 magnet should pack it back to 0
{
  const cb = await clip.boundingBox();
  await dragBy(cb.x + cb.width / 2, cb.y + cb.height / 2, 2 * ZOOM);
  const ci = await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.includes('vidora')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k));
        const p = v?.project ?? v;
        if (p?.tracks) {
          const c = (p.tracks ?? []).flatMap((t) => t.clips ?? []).find((c) => c.name.startsWith('v116-square'));
          return c ? `${c.start}/${c.duration}` : 'no clip';
        }
      } catch { /* ignore */ }
    }
    return '?';
  });
  console.log(`[c6] clip after +2s drag (magnet ON, expect 0/10): ${ci}`);
  await dump('c6 segments (expect still 2-6s)');
}
// split at 5s
await seekTo(5);
await clip.click();
await page.waitForTimeout(300);
await page.locator('section[aria-label="Timeline"] button[aria-label="Split at playhead"]').first().click();
await page.waitForTimeout(600);
await dump('after split at 5s (B-SEGLINK: expect 2-5s + 5-6s)');
// Backspace on the FIRST segment
await page.locator('[data-testid="effect-segment"]').first().click();
await page.waitForTimeout(300);
await page.keyboard.press('Backspace');
await page.waitForTimeout(500);
await dump('after Backspace (expect 1 left: 5-6s)');
// Tools click: select right clip, Filters → Enhance
{
  const rightClip = page.locator('section[aria-label="Timeline"] [title^="v116-square.webm (2)"]').first();
  await rightClip.click();
  await page.waitForTimeout(400);
  await page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Filters' }).first().click();
  await page.waitForTimeout(800);
  await page.locator('section[aria-label="Filter tools"]').scrollIntoViewIfNeeded().catch(() => {});
  await page.locator('section[aria-label="Filter tools"]').getByRole('button', { name: 'Enhance', exact: false }).first().click();
  await page.waitForTimeout(600);
}
await dump('after Enhance tool click (expect 5-6s grayscale + 5-7s tool-enhance)');
// Drag Grayscale tile onto the right clip
{
  await page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Effects' }).first().click();
  await page.waitForTimeout(800);
  await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Classic' }).first().click();
  await page.waitForTimeout(600);
  const tile = page.locator('.panel-content div[draggable="true"]', { hasText: 'Grayscale' }).first();
  const rightClip = page.locator('section[aria-label="Timeline"] [title^="v116-square.webm (2)"]').first();
  try {
    await tile.dragTo(rightClip, { timeout: 8000 });
    await page.waitForTimeout(600);
  } catch (e) { console.log('[drag] dragTo threw:', String(e).slice(0, 150)); }
}
await dump('after tile drag onto right clip');
// Ctrl+Z (x3) then Ctrl+Shift+Z: does the refused drag push a no-op undo entry?
await page.keyboard.press('Control+z');
await page.waitForTimeout(500);
await dump('after Ctrl+Z #1');
await page.keyboard.press('Control+z');
await page.waitForTimeout(500);
await dump('after Ctrl+Z #2');
await page.keyboard.press('Control+z');
await page.waitForTimeout(500);
await dump('after Ctrl+Z #3');
await page.keyboard.press('Control+Shift+z');
await page.waitForTimeout(500);
await dump('after Ctrl+Shift+Z');
// Magnet OFF (P) → drag the right clip +2s, expect 7.00s
await page.keyboard.press('p');
await page.waitForTimeout(400);
{
  const rightClip = page.locator('section[aria-label="Timeline"] [title^="v116-square.webm (2)"]').first();
  const rb = await rightClip.boundingBox();
  await dragBy(rb.x + rb.width / 2, rb.y + rb.height / 2, 2 * ZOOM);
  const ci = await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.includes('vidora')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k));
        const p = v?.project ?? v;
        if (p?.tracks) {
          const c = (p.tracks ?? []).flatMap((t) => t.clips ?? []).find((c) => c.name === 'v116-square.webm (2)');
          return c ? `${c.start}/${c.duration}` : 'no clip';
        }
      } catch { /* ignore */ }
    }
    return '?';
  });
  console.log(`[magnet OFF] right clip after +2s drag (expect 7/5): ${ci}`);
}
await browser.close();
console.log('PROBE DONE');
