#!/usr/bin/env node
/**
 * v1.0.12 full-app capture: screenshot every screen at 1920x1080 and
 * 1280x720 (150% zoom = CSS 1280x720) for the side-by-side audit vs the
 * 30 CapCut desktop screenshots. Also records rail/panel measurements.
 * Run: node audit/capcut-fix/v112/capture.mjs (dev server :5200)
 */
import { chromium } from 'playwright-core';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v112', 'captures');
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const SIZES = [
  { name: '1920', viewport: { width: 1920, height: 1080 }, dsf: 1 },
  { name: '150pct', viewport: { width: 1280, height: 720 }, dsf: 1 },
];

async function dismissDialogs(page) {
  for (let i = 0; i < 3; i++) {
    const agree = page.getByRole('button', { name: 'Agree and continue' });
    if (await agree.count()) { await agree.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    const okBtn = page.getByRole('button', { name: 'OK', exact: true });
    if (await okBtn.count()) { await okBtn.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    break;
  }
}

async function shot(page, name, size) {
  await page.screenshot({ path: path.join(OUT, `${size}-${name}.png`) });
  console.log(`  shot ${size}-${name}`);
}

async function measureRail(page) {
  return page.evaluate(() => {
    const rail = document.querySelector('div[role="tablist"][aria-label="Editor tools"]');
    if (!rail) return null;
    const scroller = rail.querySelector('div[class*="overflow-x-auto"]');
    const btns = [...rail.querySelectorAll('button[role="tab"]')];
    const rr = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    const sr = scroller.getBoundingClientRect();
    const active = btns.find((b) => b.getAttribute('aria-selected') === 'true');
    const cs = active ? getComputedStyle(active) : null;
    return {
      railW: Math.round(rail.getBoundingClientRect().width),
      scrollLeft: Math.round(scroller.scrollLeft),
      viewW: Math.round(sr.width),
      tabs: btns.map((b) => {
        const r = b.getBoundingClientRect();
        const span = b.querySelector('span');
        const sr2 = span ? span.getBoundingClientRect() : null;
        return {
          label: (b.textContent || '').trim(),
          x: Math.round(r.x), w: Math.round(r.width),
          fullyVisible: r.left >= sr.left - 0.5 && r.right <= sr.right + 0.5,
          labelVisibleW: sr2 ? Math.round(Math.min(sr2.right, sr.right) - Math.max(sr2.left, sr.left)) : 0,
          labelW: sr2 ? Math.round(sr2.width) : 0,
        };
      }),
      activeBorderBottomWidth: cs ? cs.borderBottomWidth : null,
      activeBorderBottomColor: cs ? cs.borderBottomColor : null,
    };
  });
}

async function runSize(browser, size) {
  const tag = `[${size.name}]`;
  const ctx = await browser.newContext({ viewport: size.viewport, deviceScaleFactor: size.dsf });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  const measurements = {};
  try {
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    await dismissDialogs(page);
    // --- Dashboard home ---
    await shot(page, 'dashboard-home', size.name);
    // --- Templates page ---
    const tplNav = page.getByRole('button', { name: 'Templates' }).first();
    if (await tplNav.count()) { await tplNav.click(); await page.waitForTimeout(1500); }
    await dismissDialogs(page);
    await shot(page, 'templates', size.name);
    // --- Templates hover on Bold Opening ---
    const hover = await page.evaluate(() => {
      const arts = [...document.querySelectorAll('article')];
      const el = arts.find((a) => (a.textContent || '').includes('Bold Opening'));
      if (!el) return null;
      const card = el.getBoundingClientRect();
      const grid = el.parentElement.getBoundingClientRect();
      return { card: { x: Math.round(card.x), y: Math.round(card.y), w: Math.round(card.width), h: Math.round(card.height) }, gridW: Math.round(grid.width) };
    });
    if (hover) {
      await page.mouse.move(hover.card.x + hover.card.w / 2, hover.card.y + hover.card.h / 2, { steps: 12 });
      await page.waitForTimeout(600);
      measurements.templatesHover = await page.evaluate(() => {
        const arts = [...document.querySelectorAll('article')];
        const el = arts.find((a) => (a.textContent || '').includes('Bold Opening'));
        if (!el) return null;
        const rr = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
        const popup = [...el.querySelectorAll(':scope > div')].find((d) => d.className.includes('z-30') && d.querySelector('button'));
        const popupImg = popup?.querySelector(':scope > div.relative');
        const useBtn = [...el.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'Use template');
        const editBtn = [...el.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'Edit more');
        return {
          card: rr(el), popup: rr(popup), popupImg: rr(popupImg),
          useBtn: rr(useBtn), editBtn: rr(editBtn),
          vh: window.innerHeight, vw: window.innerWidth,
          cardCenterY: el ? Math.round(el.getBoundingClientRect().y + el.getBoundingClientRect().height / 2) : null,
          popupUnitCenterY: popup ? Math.round(popup.getBoundingClientRect().y + popup.getBoundingClientRect().height / 2) : null,
        };
      });
      await shot(page, 'templates-hover-bold', size.name);
      await page.mouse.move(20, 20, { steps: 8 });
      await page.waitForTimeout(300);
    }
    // --- Dashboard home (sidebar Home nav), then create project -> editor ---
    // The Templates view has no "Back to dashboard" button, so the old path
    // stayed on Templates and no editor tab was ever found.
    const homeBtn = page.getByRole('button', { name: 'Home' }).first();
    if (await homeBtn.count()) { await homeBtn.click(); await page.waitForTimeout(800); }
    await dismissDialogs(page);
    const create = page.getByRole('button', { name: 'Create new project' });
    if (await create.count()) { await create.first().click(); await page.waitForTimeout(1500); }
    console.log('  editor tablist count:', await page.locator('div[role="tablist"][aria-label="Editor tools"]').count());
    await dismissDialogs(page);
    measurements.railInitial = await measureRail(page);
    await shot(page, 'editor-media', size.name);
    // --- Each editor tab ---
    const tabs = ['Audio', 'Text', 'Stickers', 'Effects', 'Transitions', 'Captions', 'Filters', 'Adjustment', 'Templates', 'AI avatar'];
    for (const t of tabs) {
      const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: t }).first();
      if (await tab.count()) {
        await tab.click();
        await page.waitForTimeout(1200);
        await dismissDialogs(page);
        if (t === 'Transitions') {
          measurements.transitions = await page.evaluate(() => {
            const input = document.querySelector('input[placeholder*="searching" i], input[placeholder*="People are" i]');
            const panel = document.querySelector('div[role="tablist"][aria-label="Editor tools"]')?.parentElement;
            const tiles = [...document.querySelectorAll('button')].filter((b) => (b.textContent || '').match(/^(Slide|Push)/));
            return {
              searchPlaceholder: input?.getAttribute('placeholder') || null,
              searchScrollW: input?.scrollWidth ?? null, searchClientW: input?.clientWidth ?? null,
              searchTruncated: input ? input.scrollWidth > input.clientWidth + 1 : null,
              instructionText: (panel?.textContent || '').includes('Click a tile') ? 'present' : 'absent',
              tileCount: tiles.length,
            };
          });
        }
        if (t === 'Filters') {
          measurements.filters = await page.evaluate(() => {
            const tiles = [...document.querySelectorAll('[class*="grid"] button, [class*="grid"] [role="button"]')];
            return { tileSample: tiles.slice(0, 2).map((el) => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; }) };
          });
        }
        await shot(page, `editor-${t.toLowerCase().replace(/ /g, '-')}`, size.name);
      } else {
        console.log(`  ${tag} tab NOT FOUND: ${t}`);
      }
    }
    // --- Rail scrolled right (one ">" click) ---
    const rightBtn = page.getByRole('button', { name: 'Scroll tabs right' });
    if (await rightBtn.count()) {
      await rightBtn.first().click();
      await page.waitForTimeout(1100);
      measurements.railScrolled = await measureRail(page);
      await shot(page, 'editor-rail-scrolled', size.name);
      const leftBtn = page.getByRole('button', { name: 'Scroll tabs left' });
      if (await leftBtn.count()) { await leftBtn.first().click(); await page.waitForTimeout(900); }
    }
    // --- HelpCenter ---
    const mediaTab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: 'Media' }).first();
    if (await mediaTab.count()) { await mediaTab.click(); await page.waitForTimeout(900); }
    const helpBtn = page.getByRole('button', { name: /help center|Help/i }).first();
    if (await helpBtn.count()) { await helpBtn.click().catch(() => {}); await page.waitForTimeout(900); }
    await shot(page, 'editor-helpcenter', size.name);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    // --- Export menu ---
    const exportBtn = page.getByRole('button', { name: 'Export' }).first();
    if (await exportBtn.count()) { await exportBtn.click().catch(() => {}); await page.waitForTimeout(900); }
    await shot(page, 'editor-export', size.name);
  } catch (e) {
    console.log(`  ${tag} ERROR: ${String(e).slice(0, 300)}`);
    measurements.error = String(e).slice(0, 300);
  }
  measurements.pageErrors = errors;
  await fs.writeFile(path.join(OUT, `measure-${size.name}.json`), JSON.stringify(measurements, null, 1));
  console.log(`${tag} done, pageErrors=${errors.length}`);
  await ctx.close();
  return errors;
}

await fs.mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: EXE });
let allErrors = [];
for (const size of SIZES) {
  const errs = await runSize(browser, size);
  allErrors = allErrors.concat(errs.map((e) => `${size.name}: ${e}`));
}
await browser.close();
console.log('PAGE_ERRORS:', JSON.stringify(allErrors));
console.log('CAPTURE DONE');
