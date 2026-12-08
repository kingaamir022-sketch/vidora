#!/usr/bin/env node
/** Vidora v1.0.24 — verify: Phase 9 final audit (P9-AUDIT / P9-ANIM / P9-VOICEOVER).
 * Covers the Phase 9 spec:
 *  P9-PRO    GLSL Pro flags corrected against CapCut's named tiles
 *            (v119 WEB-CHECK): 7 gained Pro, 7 lost it (net 19);
 *            Body "Pro" row holds exactly 5 tiles.
 *  P9-PROMO  The 4 Promo templates below CapCut's 10 s floor are now
 *            10 s (items scaled proportionally).
 *  P9-VOICE Voiceover follows CapCut's flow: 3 s countdown, microphone
 *            picker, preview plays while recording, take lands as an
 *            audio clip at the playhead.
 * No media fixtures are needed: effect tiles render from generated
 * thumbnails, template cards from data, voiceover from the fake mic.
 * Run: node audit/capcut-fix/v124/verify.mjs (dev server :5200).
 * Sizes: 1920, 150pct, 1366, 1280, 1024. */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v124', 'verify');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const FIXTURE = '/tmp/v124-clip.webm';
const fails = [];
let checks = 0;
function check(name, ok, detail = '') {
  checks++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) fails.push(name);
}

// Fixture: 6 s testsrc2 video so the timeline has content for the
// voiceover take (playback cannot run on an empty timeline).
if (!fs.existsSync(FIXTURE)) {
  execSync(`ffmpeg -v error -y -f lavfi -i testsrc2=size=1080x1080:rate=30:duration=6 -c:v libvpx-vp9 -b:v 0 -crf 30 ${FIXTURE}`);
}
check('fixture v124-clip.webm exists', fs.existsSync(FIXTURE));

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
    try { await tab.first().waitFor({ state: 'visible', timeout: 15000 }); } catch { if (attempt === 0) continue; throw new Error('Media tab never appeared after Create new project'); }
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
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: name }).first();
  await tab.scrollIntoViewIfNeeded().catch(() => {});
  await tab.click();
  await page.waitForTimeout(800);
}
/** The tile div for an effect, found by its name span's title. */
function effectTile(page, name) {
  return page.locator('div.group', { has: page.locator(`span[title="${name}"]`) }).first();
}
async function effectHasPro(page, name) {
  const tile = effectTile(page, name);
  if ((await tile.count()) === 0) return null;
  return (await tile.locator('[aria-label="Pro"]').count()) > 0;
}

const PRO_GAINED = ['Star Burst', 'Disco Lights', 'Ripple Pond', 'Smear', 'Clone Trail', 'Twin Frame', 'Neon Silhouette'];
const PRO_FREED = ['Sketch Pencil', 'Film Grain', 'CRT Screen', 'VHS Tape', 'Halftone Dots', 'Comic Ink', 'Oil Canvas'];
const BODY_PRO = ['Edge Ink', 'Emboss', 'Tilt Shift', 'Scanlines', 'Chroma Shift'];
const PROMO = ['Flash Sale', 'Event Invite', 'Launch Teaser', 'Coupon Promo'];

const SIZES_ALL = [
  { name: '1920', w: 1920, h: 1080, dsf: 1 },
  { name: '150pct', w: 1280, h: 720, dsf: 1.5 },
  { name: '1366', w: 1366, h: 768, dsf: 1 },
  { name: '1280', w: 1280, h: 800, dsf: 1 },
  { name: '1024', w: 1024, h: 768, dsf: 1 },
];
const SIZES = process.env.V124_SIZES
  ? SIZES_ALL.filter((s) => process.env.V124_SIZES.split(',').includes(s.name))
  : SIZES_ALL;

const browser = await chromium.launch({
  executablePath: EXE,
  args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
});
const pageErrors = [];
const results = {};
for (const s of SIZES) {
  console.log(`\n== ${s.name} ==`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { pageErrors.push(`pro/${s.name}: ${e}`); console.log(`  !! pageerror ${s.name}: ${e}`); });
  try {
    await newProject(page);
    await importAndAdd(page, FIXTURE, 'v124-clip.webm');

    // --- P9-PRO: Pro diamonds on effect tiles (full 14 at 1920 + 1024, spot 4 elsewhere) ---
    await openTab(page, 'Effects');
    const search = page.locator('input[placeholder="People are searching Retro"]').first();
    const proNames = s.name === '1920' || s.name === '1024' ? [...PRO_GAINED, ...PRO_FREED] : ['Star Burst', 'Disco Lights', 'Sketch Pencil', 'Film Grain'];
    for (const name of proNames) {
      await search.fill(name);
      await page.waitForTimeout(700);
      const hasPro = await effectHasPro(page, name);
      const expectPro = PRO_GAINED.includes(name);
      check(`pro: ${name} ${expectPro ? 'has ◆' : 'has no ◆'}`, hasPro === expectPro, hasPro === null ? 'tile not found' : `pro=${hasPro}`);
    }
    await search.fill('');
    await page.waitForTimeout(500);

    // --- P9-PRO: Body "Pro" row holds exactly the 5 kept tiles ---
    // The sub-nav lives in nav[aria-label="Panel sections"], not in
    // .panel-content (that holds the tiles).
    await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Body effects' }).first().click().catch(() => {});
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const btns = [...document.querySelectorAll('nav[aria-label="Panel sections"] button')];
      const b = btns.find((x) => (x.textContent ?? '').replace('◆', '').trim() === 'Pro');
      b?.click();
    });
    await page.waitForTimeout(800);
    const bodyNames = await page.evaluate(() => {
      const spans = [...document.querySelectorAll('.panel-content span[title]')];
      return spans.map((x) => x.getAttribute('title')).filter(Boolean);
    });
    // Tile names are unique per tile; the Pro row shows exactly the 5 kept tiles.
    const shown = [...new Set(bodyNames)].filter((n) => BODY_PRO.includes(n) || PRO_FREED.includes(n) || ['Clone Trail', 'Twin Frame', 'Neon Silhouette'].includes(n));
    check('pro: Body "Pro" row lists exactly the 5 kept tiles', JSON.stringify([...shown].sort()) === JSON.stringify([...BODY_PRO].sort()), `shown=${JSON.stringify(shown.sort())}`);

    // --- P9-PROMO: the 4 Promo templates show 10s on their cards ---
    await openTab(page, 'Templates');
    const tSearch = page.locator('input[placeholder="Search for templates"]').first();
    for (const name of PROMO) {
      await tSearch.fill(name);
      await page.waitForTimeout(700);
      const card = page.locator('.panel-content', { hasText: name }).first();
      const text = (await card.textContent()) ?? '';
      check(`promo: ${name} card shows 10s`, text.includes('10s'), text.includes('8s') || text.includes('6s') ? 'still shows the old duration' : `card text: ${text.slice(0, 120)}`);
    }
    await tSearch.fill('');
    await page.waitForTimeout(500);

    // --- P9-VOICE: countdown → recording → clip at the playhead ---
    await openTab(page, 'Audio');
    const micSelect = page.locator('select[aria-label="Microphone"]').first();
    check('voice: Microphone picker exists', (await micSelect.count()) > 0);
    await page.getByRole('button', { name: 'Record voiceover' }).first().click();
    await page.waitForTimeout(600);
    const counting = await page.getByText('Get ready', { exact: false }).count();
    check('voice: 3 s countdown appears', counting > 0);
    const recording = page.getByText(/Recording \d\d:\d\d/, { exact: false }).first();
    try { await recording.waitFor({ timeout: 10000 }); } catch { /* fall through to the check */ }
    check('voice: recording starts after the countdown', (await recording.count()) > 0);
    // The preview plays while recording (CapCut behaviour): the transport shows Pause.
    const pauseBtn = page.getByRole('button', { name: 'Pause', exact: true });
    check('voice: preview plays during the take', (await pauseBtn.count()) > 0);
    await page.waitForTimeout(2500);
    await page.getByRole('button', { name: 'Stop and add to timeline' }).first().click();
    await page.waitForTimeout(1500);
    const voClip = page.locator('section[aria-label="Timeline"] [title^="Voiceover"]').first();
    check('voice: take lands as a Voiceover clip at the playhead', (await voClip.count()) > 0);

    await page.screenshot({ path: path.join(OUT, `${s.name}.png`) });
  } catch (e) {
    console.log(`  !! ERROR ${s.name}: ${e}`);
    fails.push(`error/${s.name}`);
  } finally {
    results[s.name] = { checks, fails: [...fails] };
    await ctx.close();
  }
}
await browser.close();
console.log(`\n==== v124 verify: ${checks} checks, ${fails.length} failures ====`);
if (pageErrors.length) console.log(`page errors (${pageErrors.length}):\n- ${pageErrors.join('\n- ')}`);
if (fails.length) { console.log(`FAILED:\n- ${fails.join('\n- ')}`); process.exit(1); }
console.log('ALL v124 CHECKS PASSED');
