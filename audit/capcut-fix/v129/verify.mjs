#!/usr/bin/env node
/** Vexora v1.0.29 verify: template video DIVERSITY. Dev server :5200, 1920x1080.
 *  Templates page full grid + scrolled second page, per-card mean-colour
 *  diversity check between neighbours, hover Use template -> editor. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v129');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const fails = []; let checks = 0;
const check = (n, ok, d='') => { checks++; console.log(`  ${ok?'PASS':'FAIL'} ${n}${d?' — '+d:''}`); if(!ok) fails.push(n); };
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(URL);
for (let i=0;i<8;i++){
  const agree = page.getByRole('button',{name:'Agree and continue'});
  if (await agree.count()) { await agree.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
  const ok = page.getByRole('button',{name:'OK',exact:true});
  if (await ok.count()) { await ok.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
  const close = page.locator('[aria-label^="Welcome"] button',{hasText:'Close'});
  if (await close.count()) { await close.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
  await page.waitForTimeout(300);
}
await page.locator('button',{hasText:'Templates'}).first().click();
// App-level "Loading... N%" overlay runs on navigation and clears in
// ~4 s (debug: 54%→100% over ~3.5 s), but the 60 animating canvases
// saturate this VM's main thread so waitForFunction polling is
// unreliable here — a fixed wait is the robust sequencing (as in
// v128), then wait for the grid itself.
await page.waitForTimeout(9000);
await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length >= 50, { polling: 500, timeout: 60000 });
await page.waitForTimeout(2500);
const previews = page.locator('[data-template-preview="animated-video"]');
const count = await previews.count();
check('animated template previews present', count >= 50, `${count} cards`);
check('owner credit visible', (await page.getByText('@Muhammad Aamir').count()) > 0);
await page.screenshot({ path: path.join(OUT,'templates-frame-1.png') });

// Mean colour of each visible card's canvas (diversity signal: neighbours
// must not be the same scene — same kind would give near-identical means).
// Cards animate on a 4–8 s loop, so one sample is phase-dependent: sample
// 3 times ~1.5 s apart and average, which smooths the loop phase out.
const sampleMeans = async () => page.evaluate(() => {
  const out = [];
  const cards = [...document.querySelectorAll('[data-template-preview="animated-video"] canvas')];
  for (const c of cards.slice(0, 30)) {
    const off = document.createElement('canvas');
    off.width = 16; off.height = 28;
    const g = off.getContext('2d');
    g.drawImage(c, 0, 0, 16, 28);
    const d = g.getImageData(0, 0, 16, 28).data;
    let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i+1]; b += d[i+2]; n++; }
    out.push([r/n, gg/n, b/n]);
  }
  return out;
});
const samples = [await sampleMeans()];
await page.waitForTimeout(1500);
samples.push(await sampleMeans());
await page.waitForTimeout(1500);
samples.push(await sampleMeans());
const means = samples[0].map((_, i) => {
  const avg = [0, 1, 2].map((ch) => Math.round(samples.reduce((s, sm) => s + sm[i][ch], 0) / samples.length));
  return avg;
});
const dist = (a, b) => Math.sqrt((a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2);
let minAdj = 1e9; let minPair = '';
for (let i = 1; i < means.length; i++) {
  for (let back = 1; back <= 5 && i - back >= 0; back++) {
    const d = dist(means[i], means[i-back]);
    if (d < minAdj) { minAdj = d; minPair = `${i-back}<->${i} (${d.toFixed(1)})`; }
  }
}
console.log(`  mean colours (${means.length} cards), min neighbour distance: ${minAdj.toFixed(1)} at ${minPair}`);
check('neighbouring cards are visually distinct (mean-colour distance)', minAdj > 12, `min ${minAdj.toFixed(1)} at ${minPair}`);
const distinct = new Set(means.map((m) => m.join(','))).size;
check('most cards have distinct mean colours', distinct >= means.length * 0.8, `${distinct}/${means.length} distinct`);

// Close-up crops of the first 12 cards for visual judging
const cardCount = Math.min(12, count);
for (let i=0;i<cardCount;i++){
  const buf = await previews.nth(i).screenshot();
  fs.writeFileSync(path.join(OUT,`card-closeup-${i+1}.png`), buf);
}
// Scrolled second page of the grid
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.55));
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT,'templates-frame-2.png') });
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(600);
// Hover popup + Use template opens editor
const card = page.locator('article[data-tpl]').first();
await card.hover();
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(OUT,'templates-hover.png') });
check('hover Use template visible', (await page.getByRole('button',{name:'Use template'}).count()) > 0);
await page.getByRole('button',{name:'Use template'}).first().click();
await page.waitForTimeout(1800);
const mediaTab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]',{hasText:'Media'});
check('Use template opens editor', (await mediaTab.count()) > 0);
await page.screenshot({ path: path.join(OUT,'editor-after-use-template.png') });
await browser.close();
console.log(`v129 verify: ${checks-fails.length}/${checks} passed`);
if (fails.length) process.exit(1);
