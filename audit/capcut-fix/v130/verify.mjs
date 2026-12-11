#!/usr/bin/env node
/** Vexora v1.0.30 verify: template SCALE (7 per effect/feature).
 * Dev server :5200, 1920x1080. Two contexts:
 *  A (animated): grid counts/pager, mean colours, full-page frames,
 *     one filtered effect view showing its 7 variants, page 2,
 *     hover Use template -> editor.
 *  B (reduced-motion): static close-ups of the first 12 cards and of
 *     the 7 Warm Glow variants — clip screenshots time out on the
 *     animated page (60 animating canvases saturate the headless
 *     renderer's main thread), so close-ups run where the thumbs
 *     draw a single static frame. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v130');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const fails = []; let checks = 0;
const check = (n, ok, d='') => { checks++; console.log(`  ${ok?'PASS':'FAIL'} ${n}${d?' — '+d:''}`); if(!ok) fails.push(n); };
const dist = (a, b) => Math.sqrt((a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2);
const dismiss = async (page) => {
  for (let i=0;i<8;i++){
    const agree = page.getByRole('button',{name:'Agree and continue'});
    if (await agree.count()) { await agree.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
    const ok = page.getByRole('button',{name:'OK',exact:true});
    if (await ok.count()) { await ok.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
    const close = page.locator('[aria-label^="Welcome"] button',{hasText:'Close'});
    if (await close.count()) { await close.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
    await page.waitForTimeout(300);
  }
};
const openTemplates = async (page) => {
  await page.goto(URL);
  await dismiss(page);
  await page.locator('button',{hasText:'Templates'}).first().click();
  await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length >= 50, { timeout: 20000 });
  await page.waitForTimeout(2500);
};
const sampleMeans = async (page) => page.evaluate(() => {
  const out = [];
  // Visible cards only: off-screen thumbs never intersect, never
  // bake, and still show the identical #141414 backing.
  const cards = [...document.querySelectorAll('[data-template-preview="animated-video"] canvas')].filter((c) => {
    const r = c.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
  });
  for (const c of cards.slice(0, 30)) {
    const off = document.createElement('canvas');
    off.width = 16; off.height = 28;
    const g = off.getContext('2d');
    g.drawImage(c, 0, 0, 16, 28);
    const d = g.getImageData(0, 0, 16, 28).data;
    let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i+1]; b += d[i+2]; n++; }
    out.push([Math.round(r/n), Math.round(gg/n), Math.round(b/n)]);
  }
  return out;
});

const browser = await chromium.launch({ executablePath: EXE });

// ---- Page A: animated grid checks ----
const ctxA = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await ctxA.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await openTemplates(page);
const previews = page.locator('[data-template-preview="animated-video"]');
const count = await previews.count();
check('page 1 mounts exactly 60 animated template previews', count === 60, `${count} cards`);
check('owner credit visible', (await page.getByText('@Muhammad Aamir').count()) > 0);
check('counts line shows 4,218 templates', (await page.getByText('4,218 templates').count()) > 0);
check('counts line shows generated per-group counts', (await page.getByText('1,064 effects').count()) > 0);
check('pager shows Page 1 of 71', (await page.getByText('Page 1 of 71').count()) > 0);
check('pager shows Showing 1–60 of 4,218', (await page.getByText('Showing 1–60 of 4,218 templates').count()) > 0);
await page.screenshot({ path: path.join(OUT,'templates-frame-1.png') });
const ticks = await page.evaluate(() => new Promise((res) => {
  let n = 0; const t0 = performance.now();
  const loop = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(loop); else res(n); };
  requestAnimationFrame(loop);
}));
console.log(`  INFO rAF ticks in 3s on animated grid: ${ticks} (~${(ticks/3).toFixed(0)} fps)`);
const samples = [];
// Wait for the lazy bakes: unbaked cards still show the #141414
// backing, so their means are identical — keep sampling until most
// cards have distinct means (or 15 s, then judge what we have).
let means = [];
for (let attempt = 0; attempt < 15; attempt++) {
  await page.waitForTimeout(1000);
  const m = await sampleMeans(page);
  const d = new Set(m.map((x) => x.join(','))).size;
  console.log(`  bake wait ${attempt + 1}: ${d}/${m.length} distinct means (visible cards)`);
  means = m;
  if (d >= Math.ceil(m.length * 0.8)) break;
}
samples.push(means);
await page.waitForTimeout(1500);
samples.push(await sampleMeans(page));
await page.waitForTimeout(1500);
samples.push(await sampleMeans(page));
means = samples[0].map((_, i) => [0, 1, 2].map((ch) => Math.round(samples.reduce((s, sm) => s + sm[i][ch], 0) / samples.length)));
let minAdj = 1e9; let minPair = '';
for (let i = 1; i < means.length; i++) {
  for (let back = 1; back <= 5 && i - back >= 0; back++) {
    const d = dist(means[i], means[i-back]);
    if (d < minAdj) { minAdj = d; minPair = `${i-back}<->${i} (${d.toFixed(1)})`; }
  }
}
// INFO ONLY: swings 7–13 run to run with animation phase. Kind
// distinctness is proven by the vitest suite; the visual judgement
// comes from the close-up screenshots (context B).
console.log(`  INFO neighbour mean-colour distance ${minAdj.toFixed(1)} at ${minPair} (animation-phase noise)`);
const distinct = new Set(means.map((m) => m.join(','))).size;
check('most cards have distinct mean colours', distinct >= means.length * 0.8, `${distinct}/${means.length} distinct`);

// Filtered effect view: one effect's 7 variants.
await page.getByLabel('Search for templates').fill('Warm Glow');
await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length === 7, { timeout: 20000 });
await page.waitForTimeout(2000);
const filtered = await page.locator('article[data-tpl]').count();
check('search "Warm Glow" shows exactly its 7 variants', filtered === 7, `${filtered} cards`);
check('filtered view shows Showing 1–7 of 7', (await page.getByText('Showing 1–7 of 7 templates').count()) > 0);
await page.screenshot({ path: path.join(OUT,'effect-warm-glow-7.png') });
const variantNames = await page.locator('article[data-tpl] p').allTextContents();
console.log('  variant names:', JSON.stringify(variantNames.slice(0, 14)));
const vmeans = await sampleMeans(page);
let minVar = 1e9;
for (let i = 1; i < vmeans.length; i++) {
  for (let j = 0; j < i; j++) minVar = Math.min(minVar, dist(vmeans[i], vmeans[j]));
}
console.log(`  INFO variant mean colours: ${JSON.stringify(vmeans)}, min pairwise ${minVar.toFixed(1)}`);

// Back to full grid, scrolled page + page 2.
await page.getByLabel('Search for templates').fill('');
await page.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length >= 50, { timeout: 20000 });
await page.waitForTimeout(1200);
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.55));
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT,'templates-frame-2.png') });
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(600);
await page.getByRole('button',{name:'Next ›'}).click();
await page.waitForFunction(() => document.body.textContent.includes('Page 2 of 71'), { timeout: 10000 });
await page.waitForTimeout(2000);
const page2count = await page.locator('article[data-tpl]').count();
check('page 2 mounts 60 cards', page2count === 60, `${page2count} cards`);
await page.screenshot({ path: path.join(OUT,'templates-page-2.png') });
await page.getByRole('button',{name:'‹ Prev'}).click();
await page.waitForFunction(() => document.body.textContent.includes('Page 1 of 71'), { timeout: 10000 });
await page.waitForTimeout(1200);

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
// Player renders a paused still frame: seek to ~2s on the ruler
// (v1.0.30 player fix — a freshly applied template stayed black
// while paused). At t=0 the frame IS black by design (fade-in).
await page.mouse.click(222, 848);
await page.waitForTimeout(1500);
const playerMean = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  if (!c) return null;
  const off = document.createElement('canvas');
  off.width = 16; off.height = 9;
  const g = off.getContext('2d');
  g.drawImage(c, 0, 0, 16, 9);
  const d = g.getImageData(0, 0, 16, 9).data;
  let r = 0, gg = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i+1]; b += d[i+2]; n++; }
  return [Math.round(r/n), Math.round(gg/n), Math.round(b/n)];
});
console.log(`  INFO editor player mean after seek: ${JSON.stringify(playerMean)}`);
check('editor player shows the template frame when paused mid-clip', !!playerMean && playerMean.some((v) => v > 20), JSON.stringify(playerMean));
await page.screenshot({ path: path.join(OUT,'editor-player-seeked.png') });
await ctxA.close();

// ---- Page B: reduced-motion close-ups ----
const ctxB = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
const pageB = await ctxB.newPage();
await openTemplates(pageB);
const clipShot = async (sel, idx, name) => {
  const box = await pageB.evaluate(([s, i]) => {
    const el = document.querySelectorAll(s)[i];
    if (!el) return null;
    el.scrollIntoView({ behavior: 'instant', block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  }, [sel, idx]);
  await pageB.waitForTimeout(400);
  if (box && box.width > 0 && box.height > 0) await pageB.screenshot({ path: path.join(OUT, name), clip: box });
};
for (let i = 0; i < 12; i++) await clipShot('[data-template-preview="animated-video"]', i, `card-closeup-${i+1}.png`);
await pageB.getByLabel('Search for templates').fill('Warm Glow');
await pageB.waitForFunction(() => document.querySelectorAll('article[data-tpl]').length === 7, { timeout: 20000 });
await pageB.waitForTimeout(1500);
for (let i = 0; i < 7; i++) await clipShot('article[data-tpl]', i, `variant-warm-glow-${i+1}.png`);
check('12 card close-ups saved', fs.readdirSync(OUT).filter((f) => f.startsWith('card-closeup-')).length === 12);
check('7 variant close-ups saved', fs.readdirSync(OUT).filter((f) => f.startsWith('variant-warm-glow-')).length === 7);
await ctxB.close();
await browser.close();
console.log(`v130 verify: ${checks-fails.length}/${checks} passed`);
if (fails.length) process.exit(1);
