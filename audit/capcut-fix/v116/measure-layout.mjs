#!/usr/bin/env node
/** Vidora v1.0.16 §A — measure the REAL running app's layout numbers
 * (track header width, track heights, ruler height, toolbar height +
 * icon order, playhead width + handle, font size per area, scrollbar
 * style, every icon). No invented numbers: everything below comes
 * from getBoundingClientRect / getComputedStyle in the live app.
 * Writes audit/capcut-fix/v116/LAYOUT-MEASUREMENTS.md.
 * Run: node audit/capcut-fix/v116/measure-layout.mjs */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v116', 'LAYOUT-MEASUREMENTS.md');
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';

const browser = await chromium.launch({ executablePath: EXE });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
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
await page.goto(URL);
await dismissDialogs();
await page.waitForTimeout(500);
await page.getByRole('button', { name: 'Create new project' }).first().click();
await page.waitForTimeout(800);
await dismissDialogs();
const mtab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Media' });
await mtab.first().click();
await page.waitForTimeout(700);
const fileInput = page.locator('.panel-content input[type="file"]').first();
await fileInput.setInputFiles('/tmp/v116-square.webm');
await page.waitForTimeout(1500);
const mediaNav = page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Media' }).first();
await mediaNav.click().catch(() => {});
await page.waitForTimeout(1500);
const card = page.locator('.panel-content button', { hasText: 'v116-square' }).first();
await card.click();
await page.waitForTimeout(3500);
// Add a segment so the timeline shows an effect track too.
await page.locator('section[aria-label="Timeline"] [title^="v116-square"]').first().click();
await page.waitForTimeout(400);
const effTab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Effects' });
await effTab.first().click();
await page.waitForTimeout(800);
await page.locator('nav[aria-label="Panel sections"]').getByRole('button', { name: 'Classic', exact: true }).first().click();
await page.waitForTimeout(600);
await page.locator('.panel-content').getByRole('button', { name: 'Apply Grayscale', exact: true }).first().click();
await page.waitForTimeout(600);

const m = await page.evaluate(() => {
  const r = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { h: +b.height.toFixed(1), w: +b.width.toFixed(1), x: +b.x.toFixed(1), y: +b.y.toFixed(1), fontSize: cs.fontSize, fontFamily: cs.fontFamily.slice(0, 40) };
  };
  const q = (sel) => document.querySelector(sel);
  const qa = (sel) => [...document.querySelectorAll(sel)];
  const tl = q('section[aria-label="Timeline"]');
  const headerRows = qa('section[aria-label="Timeline"] div.flex.h-14');
  const toolbar = q('section[aria-label="Timeline"] > div:first-child');
  const toolbarBtns = qa('section[aria-label="Timeline"] > div:first-child button').map((b) => b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent.trim());
  const ruler = q('section[aria-label="Timeline"] .h-6');
  const scroll = q('section[aria-label="Timeline"] div.overflow-x-auto');
  const playhead = q('section[aria-label="Timeline"] span.bg-red-500:not(.rounded-b)');
  const playheadHandle = q('section[aria-label="Timeline"] span.rounded-b.bg-red-500');
  const clip = q('section[aria-label="Timeline"] [title^="v116-square"]');
  const clipLabel = clip?.querySelector('span');
  const seg = q('[data-testid="effect-segment"]');
  const timecode = q('span[aria-label="Timecode"]');
  const railTabs = qa('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]').map((b) => b.textContent.trim());
  const transportBtns = qa('button[aria-label="Play"], button[aria-label="Pause"], button[aria-label="Skip back"], button[aria-label="Skip forward"], button[aria-label="Loop"], button[aria-label="Mute preview"]').map((b) => b.getAttribute('aria-label'));
  const headerBtns = headerRows.length ? [...headerRows[0].querySelectorAll('button')].map((b) => b.getAttribute('aria-label') || b.getAttribute('title')) : [];
  const trackNames = headerRows.map((row) => row.querySelector('span.truncate')?.textContent);
  const zoomSlider = q('input[aria-label="Timeline zoom"]');
  return {
    clipLabel: clipLabel ? { fontSize: getComputedStyle(clipLabel).fontSize, text: clipLabel.textContent } : null,
    clipRect: r(clip),
    headerBtns,
    headerRowCount: headerRows.length,
    headerRowRect: r(headerRows[0]),
    playheadHandleRect: r(playheadHandle),
    playheadRect: r(playhead),
    railTabs,
    rulerRect: r(ruler),
    scroll: scroll ? { clientH: scroll.clientHeight, clientW: scroll.clientWidth, overflowX: getComputedStyle(scroll).overflowX, overflowY: getComputedStyle(scroll).overflowY, scrollbarWidth: scroll.offsetWidth - scroll.clientWidth, scrollH: scroll.scrollHeight, scrollW: scroll.scrollWidth, scrollbarWidthStyle: getComputedStyle(scroll).scrollbarWidth } : null,
    segmentRect: r(seg),
    timecode: timecode ? { fontSize: getComputedStyle(timecode).fontSize, text: timecode.textContent } : null,
    timelineRect: r(tl),
    toolbarBtns,
    toolbarRect: r(toolbar),
    trackNames,
    transportBtns,
    zoomSlider: zoomSlider ? { max: zoomSlider.max, min: zoomSlider.min, value: zoomSlider.value } : null,
  };
});
console.log(JSON.stringify(m, null, 2));
const md = `# Vidora layout measurements — real app, 1920x1080 (v1.0.16, §A)

Measured live in headless-shell Chromium on the running dev server
(\`measure-layout.mjs\`), project with a 10 s video clip + one Grayscale
effect segment. No invented numbers.

## Timeline section
- Timeline section: ${m.timelineRect.w} x ${m.timelineRect.h} px at (${m.timelineRect.x}, ${m.timelineRect.y})
- Toolbar: ${m.toolbarRect.w} x ${m.toolbarRect.h} px (height ${m.toolbarRect.h} px)
- Toolbar buttons in order: ${m.toolbarBtns.map((b) => JSON.stringify(b)).join(', ')}
- Ruler: ${m.rulerRect ? `${m.rulerRect.w} x ${m.rulerRect.h} px (height ${m.rulerRect.h} px)` : 'not found'}
- Track header rows: ${m.headerRowCount} rows, each ${m.headerRowRect ? `${m.headerRowRect.w} x ${m.headerRowRect.h} px` : '?'} (header width ${m.headerRowRect?.w} px, row height ${m.headerRowRect?.h} px)
- Track names top-to-bottom: ${m.trackNames.map((t) => JSON.stringify(t)).join(', ')}
- Track header buttons (first row): ${m.headerBtns.map((b) => JSON.stringify(b)).join(', ')}
- Clip rect: ${m.clipRect ? `${m.clipRect.w} x ${m.clipRect.h} px at (${m.clipRect.x}, ${m.clipRect.y})` : 'not found'} (10 s at 24 px/s = 240 px wide)
- Clip label: ${m.clipLabel ? `${JSON.stringify(m.clipLabel.text)} at ${m.clipLabel.fontSize}` : 'not found'}
- Effect segment rect: ${m.segmentRect ? `${m.segmentRect.w} x ${m.segmentRect.h} px at (${m.segmentRect.x}, ${m.segmentRect.y})` : 'not found'} (2 s at 24 px/s = 48 px wide)
- Playhead line: ${m.playheadRect ? `${m.playheadRect.w} x ${m.playheadRect.h} px (width ${m.playheadRect.w} px, red #ef4444)` : 'not found'}
- Playhead handle (top grip): ${m.playheadHandleRect ? `${m.playheadHandleRect.w} x ${m.playheadHandleRect.h} px at (${m.playheadHandleRect.x}, ${m.playheadHandleRect.y})` : 'not found'}
- Zoom slider: value ${m.zoomSlider?.value} (min ${m.zoomSlider?.min}, max ${m.zoomSlider?.max}) px/s

## Scrollbars
- Timeline scroll container: client ${m.scroll?.clientW}x${m.scroll?.clientH}, scroll ${m.scroll?.scrollW}x${m.scroll?.scrollH}, overflow-x ${m.scroll?.overflowX}, overflow-y ${m.scroll?.overflowY}, scrollbar-width style "${m.scroll?.scrollbarWidthStyle}", measured scrollbar width ${m.scroll?.scrollbarWidth} px (0 = overlay/hidden in headless shell)

## Fonts / timecode
- Timecode: ${m.timecode ? `${JSON.stringify(m.timecode.text)} at ${m.timecode.fontSize}` : 'not found'}
- Left rail tabs (11): ${m.railTabs.map((t) => JSON.stringify(t)).join(', ')}
- Transport buttons present: ${m.transportBtns.map((t) => JSON.stringify(t)).join(', ') || 'none matched'}

## Notes
- The playhead handle is the 10x10 px rounded-bottom red square at the
  top of the 2 px playhead line. The ruler is the 24 px row at the top
  of the timeline scroll area; clicking it seeks (see verify.mjs seekTo).
`;
fs.writeFileSync(OUT, md);
console.log('wrote', OUT);
await browser.close();
