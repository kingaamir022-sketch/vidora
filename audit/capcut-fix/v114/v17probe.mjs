#!/usr/bin/env node
/**
 * v17 probe (BUG-CF-17x): compare Vidora against CapCut v17 frames.
 * Dashboard Templates page, Video Studio page, Design Studio page.
 * Run: node audit/capcut-fix/v114/v17probe.mjs (dev server :5200).
 * Screenshots under audit/capcut-fix/v114/v17probe/.
 */
import { chromium } from 'playwright-core';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v114', 'v17probe');
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';

await fs.mkdir(OUT, { recursive: true });
const notes = [];
function note(s) { notes.push(s); console.log(s); }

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
  try {
    await page.getByText(/Loading\.\.\. \d+%/, { exact: false }).first().waitFor({ state: 'detached', timeout: 4000 });
  } catch { /* already gone */ }
  await page.waitForTimeout(300);
}

async function sidebar(page, name) {
  // Sidebar buttons carry an icon glyph in the accessible name
  // ("▦ Templates"), so match non-exactly like verify.mjs does.
  await page.locator('aside').getByRole('button', { name }).first().click();
  await page.waitForTimeout(900);
  await waitForLoad(page);
}

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1792, height: 1008 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(URL);
await dismissDialogs(page);
await waitForLoad(page);

// ---------- Templates page ----------
await sidebar(page, 'Templates');
await page.waitForTimeout(800);
note('\n== TEMPLATES PAGE ==');
const searchPh = await page.locator('input[placeholder*="Search for templates"]').count();
note(`search input present: ${searchPh}`);
const selects = await page.locator('select').allTextContents().catch(() => []);
note(`selects: ${JSON.stringify(selects)}`);
const chipLabels = await page.evaluate(() => {
  const btns = [...document.querySelectorAll('button')].filter((b) => b.closest('main') || b.closest('[class*="templates"]'));
  return [...new Set(btns.map((b) => b.textContent.trim()))].filter((t) => t.length > 0 && t.length < 30).slice(0, 40);
});
note(`buttons on page: ${JSON.stringify(chipLabels)}`);
const cardTexts = await page.evaluate(() => {
  const main = document.querySelector('main') || document.body;
  return main.innerText.slice(0, 1200);
});
note(`--- main text (first 1200 chars) ---\n${cardTexts}`);
await page.screenshot({ path: path.join(OUT, 'templates.png') });
// Hover first template card
const firstCard = page.locator('[data-testid="template-card"], .tpl-card, [class*="template-card"]').first();
if (await firstCard.count()) {
  await firstCard.hover().catch(() => {});
  await page.waitForTimeout(600);
  const useBtn = await page.getByRole('button', { name: 'Use template', exact: true }).count();
  const editBtn = await page.getByRole('button', { name: 'Edit more', exact: true }).count();
  note(`hover popup: Use template=${useBtn} Edit more=${editBtn}`);
  await page.screenshot({ path: path.join(OUT, 'templates-hover.png') });
} else {
  note('hover probe: no template card locator found');
}
// Pro chip
const proChip = page.getByRole('button', { name: 'Pro', exact: true }).first();
if (await proChip.count()) {
  await proChip.click().catch(() => {});
  await page.waitForTimeout(1200);
  const loading = await page.getByText(/Loading/, { exact: false }).count();
  const afterText = await page.evaluate(() => (document.querySelector('main') || document.body).innerText.slice(0, 600));
  note(`after Pro click: loading indicators=${loading}`);
  note(`--- main text after Pro (first 600) ---\n${afterText}`);
  await page.screenshot({ path: path.join(OUT, 'templates-pro.png') });
} else {
  note('Pro chip not found');
}

// ---------- Video Studio ----------
await sidebar(page, 'Video Studio');
await page.waitForTimeout(900);
note('\n== VIDEO STUDIO ==');
const vsText = await page.evaluate(() => (document.querySelector('main') || document.body).innerText.slice(0, 1500));
note(`--- main text (first 1500) ---\n${vsText}`);
note(`Agent mode tooltip present: ${await page.getByText('Agent mode').count()}`);
note(`"Skills" present: ${await page.getByText('Skills', { exact: false }).count()}`);
note(`"Search skills" present: ${await page.getByText('Search skills').count()}`);
note(`"Use skill" present: ${await page.getByRole('button', { name: 'Use skill' }).count()}`);
await page.screenshot({ path: path.join(OUT, 'video-studio.png') });
// Scroll down to Skills section if present
await page.evaluate(() => window.scrollTo(0, 1200)).catch(() => {});
await page.mouse.wheel(0, 1200);
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(OUT, 'video-studio-scrolled.png') });

// ---------- Design Studio ----------
await sidebar(page, 'Design Studio');
await page.waitForTimeout(900);
note('\n== DESIGN STUDIO ==');
const dsText = await page.evaluate(() => (document.querySelector('main') || document.body).innerText.slice(0, 1200));
note(`--- main text (first 1200) ---\n${dsText}`);
note(`"Recents" present: ${await page.getByText('Recents', { exact: true }).count()}`);
note(`"Create new" present: ${await page.getByText('Create new', { exact: false }).count()}`);
note(`"Inspiration" present: ${await page.getByText('Inspiration', { exact: true }).count()}`);
await page.screenshot({ path: path.join(OUT, 'design-studio.png') });

note(`\npage errors: ${errors.length} ${errors.slice(0, 3).join(' | ')}`);
await fs.writeFile(path.join(OUT, 'probe.json'), JSON.stringify({ notes, errors }, null, 2));
await browser.close();
console.log('PROBE DONE');
