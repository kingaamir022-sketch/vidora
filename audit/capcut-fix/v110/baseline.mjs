#!/usr/bin/env node
/**
 * v1.0.10 baseline: measure exactly how the hover popup covers neighbour titles.
 * CapCut #06 truth: card ~252px, popup ~309px (1.23x), grid gap ~21px,
 * title inset ~5-10px inside the card edge, popup right edge ends ~4px
 * BEFORE the next title's first glyph -> 0px of title covered.
 * Vidora v1.0.9: card 300px, popup 375px (1.25x), gap 16px, title inset 0
 * -> popup intrudes 21.5px into the neighbour card and covers "Su".
 * This probe measures the real numbers at 1920x1080 (and 1280x720 CSS).
 * Run: node audit/capcut-fix/v110/baseline.mjs (dev server :5200)
 */
import { chromium } from 'playwright-core';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v110');
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';

async function dismissDialogs(page) {
  const agree = page.getByRole('button', { name: 'Agree and continue' });
  if (await agree.count()) { await agree.first().click(); await page.waitForTimeout(400); }
  const okBtn = page.getByRole('button', { name: 'OK', exact: true });
  if (await okBtn.count()) { await okBtn.first().click().catch(() => {}); await page.waitForTimeout(400); }
}

async function measure(browser, label, viewport, dsf) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: dsf });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await dismissDialogs(page);
  const tplNav = page.getByRole('button', { name: 'Templates' }).first();
  if (await tplNav.count()) { await tplNav.click(); await page.waitForTimeout(1500); }

  const grid = await page.evaluate(() => {
    const arts = [...document.querySelectorAll('article')];
    const rr = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
    const gridEl = arts[0]?.parentElement;
    const cs = gridEl ? getComputedStyle(gridEl) : null;
    const titles = arts.slice(0, 5).map((a) => {
      const p = a.querySelector(':scope > p');
      const range = document.createRange();
      range.selectNodeContents(p);
      const tr = range.getBoundingClientRect();
      return {
        name: (p.textContent || '').trim(),
        pRect: rr(p),
        textRect: { x: +tr.x.toFixed(1), y: +tr.y.toFixed(1), w: +tr.width.toFixed(1), h: +tr.height.toFixed(1) },
      };
    });
    return {
      gridRect: rr(gridEl),
      gapX: cs ? cs.columnGap : null,
      articles: arts.slice(0, 5).map((a) => ({ id: a.dataset.tpl, rect: rr(a), img: rr(a.querySelector(':scope > div.relative')) })),
      titles,
    };
  });
  console.log(`--- ${label} grid:`, JSON.stringify(grid, null, 1));

  // Hover Retro Intro (index 3) and measure per-character coverage of neighbours.
  const articles = await page.$$('article');
  const retro = articles[3];
  await retro.evaluate((el) => el.scrollIntoView({ block: 'nearest' }));
  await page.waitForTimeout(400);
  const box = await retro.boundingBox();
  await page.mouse.move(20, 20, { steps: 8 });
  await page.waitForTimeout(250);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  await page.waitForTimeout(500);
  const hover = await page.evaluate(() => {
    const rr = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
    const arts = [...document.querySelectorAll('article')];
    const retroEl = arts[3];
    const popup = [...retroEl.querySelectorAll(':scope > div')].find((d) => d.className.includes('z-30') && d.querySelector('button'));
    const pr = popup?.getBoundingClientRect();
    const charCoverage = (a) => {
      if (!a || !pr) return null;
      const p = a.querySelector(':scope > p');
      const text = p.textContent || '';
      const out = [];
      for (let i = 0; i < text.length; i++) {
        const range = document.createRange();
        range.setStart(p.firstChild, i);
        range.setEnd(p.firstChild, i + 1);
        const r = range.getBoundingClientRect();
        const covered = r.width > 0 && Math.max(0, Math.min(r.right, pr.right) - Math.max(r.left, pr.left)) > 0
          && Math.max(0, Math.min(r.bottom, pr.bottom) - Math.max(r.top, pr.top)) > 0;
        out.push({ ch: text[i], x: +r.x.toFixed(1), w: +r.width.toFixed(1), covered });
      }
      return { name: text.trim(), chars: out };
    };
    return {
      popupRect: rr(popup),
      popupImgRect: rr(popup?.querySelector(':scope > div.relative')),
      prevTitle: charCoverage(arts[2]),
      nextTitle: charCoverage(arts[4]),
    };
  });
  console.log(`--- ${label} hover Retro:`, JSON.stringify(hover, null, 1));
  await page.screenshot({ path: path.join(OUT, `baseline-${label}-retro.png`) });
  console.log(`--- ${label}: errors=${errors.length}`, errors.join(' | '));
  await page.close();
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  await measure(browser, '1920', { width: 1920, height: 1080 }, 1);
  await measure(browser, '150pct', { width: 1280, height: 720 }, 1.5);
  await browser.close();
  console.log('done');
}
main().catch((e) => { console.error(e); process.exit(1); });
