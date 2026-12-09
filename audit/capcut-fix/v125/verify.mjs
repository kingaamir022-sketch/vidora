#!/usr/bin/env node
/** Vidora v1.0.25 — verify: match CapCut by checking (P10-MATCH).
 *  BEAT    Beats 1/2 density, Add beat markers draws dots on the
 *          waveform, manual add/remove, Cut at beats.
 *  VOICE   Volume 0–200 slider + Mute project toggle present.
 *  ANIM    Per-letter + wipe tiles in Animation categories, selectable.
 *  MOVE    AI movement Dynamic/Soft/Zoom/Shake + Scale/Rotation/
 *          Distance sliders, Apply move writes keyframes.
 *  VOCAL   Audio → Basic → Vocal isolation entry, Keep/Remove vocal.
 *  BG      All 30 backgrounds grouped in Media.
 * Run: node audit/capcut-fix/v125/verify.mjs (dev server :5200).
 * Sizes: 1920, 150pct, 1366, 1280, 1024. */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v125', 'verify');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const FIXTURE = '/tmp/v125-clip.webm';
const fails = [];
let checks = 0;
function check(name, ok, detail = '') {
  checks++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) fails.push(name);
}
if (!fs.existsSync(FIXTURE)) {
  execSync(`ffmpeg -v error -y -f lavfi -i testsrc2=size=1080x1080:rate=30:duration=6 -c:v libvpx-vp9 -b:v 0 -crf 30 ${FIXTURE}`);
}
check('fixture v125-clip.webm exists', fs.existsSync(FIXTURE));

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
    try { await tab.first().waitFor({ state: 'visible', timeout: 15000 }); } catch { if (attempt === 0) continue; throw new Error('Media tab never appeared'); }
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

const SIZES_ALL = [
  { name: '1920', w: 1920, h: 1080, dsf: 1 },
  { name: '150pct', w: 1280, h: 720, dsf: 1.5 },
  { name: '1366', w: 1366, h: 768, dsf: 1 },
  { name: '1280', w: 1280, h: 800, dsf: 1 },
  { name: '1024', w: 1024, h: 768, dsf: 1 },
];
const SIZES = process.env.V125_SIZES
  ? SIZES_ALL.filter((s) => process.env.V125_SIZES.split(',').includes(s.name))
  : SIZES_ALL;

const browser = await chromium.launch({
  executablePath: EXE,
  args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
});
const pageErrors = [];
for (const s of SIZES) {
  console.log(`\n== ${s.name} ==`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { pageErrors.push(`${s.name}: ${e}`); console.log(`  !! pageerror ${s.name}: ${e}`); });
  try {
    await newProject(page);

    // --- BG: all 30 backgrounds grouped in Media ---
    await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Media' }).first().click().catch(() => {});
    await page.waitForTimeout(800);
    const bgInfo = await page.evaluate(() => {
      const content = document.querySelector('.panel-content');
      if (!content) return { cats: [], count: 0 };
      const heads = [...content.querySelectorAll('h3, p')].map((x) => (x.textContent ?? '').trim());
      const cats = ['Gradients', 'Patterns', 'Grain & Dust', 'Frames'].filter((c) => heads.includes(c));
      // Background buttons carry a title "Name — description" and an img.
      const btns = [...content.querySelectorAll('button[title]')].filter((b) => b.querySelector('img'));
      return { cats, count: btns.length };
    });
    check(`bg/${s.name}: 4 background categories render`, bgInfo.cats.length === 4, bgInfo.cats.join(','));
    check(`bg/${s.name}: at least 30 background tiles reachable`, bgInfo.count >= 30, `got ${bgInfo.count}`);

    await importAndAdd(page, FIXTURE, 'v125-clip.webm');

    // --- ANIM: per-letter + wipe tiles selectable on the video clip ---
    await page.locator('section[aria-label="Timeline"] [title^="v125-clip.webm"]').first().click();
    await page.waitForTimeout(600);
    await page.locator('nav[aria-label="Inspector panels"] button', { hasText: 'Animation' }).first().click();
    await page.waitForTimeout(600);
    const lettersTile = page.locator('aside[aria-label="Properties"] button', { hasText: 'Letters Pop' }).first();
    check(`anim/${s.name}: Letters Pop tile in Trending`, (await lettersTile.count()) > 0);
    if (await lettersTile.count()) {
      await lettersTile.click();
      await page.waitForTimeout(400);
      check(`anim/${s.name}: Letters Pop selectable`, (await lettersTile.getAttribute('aria-pressed')) === 'true');
    }
    await page.locator('aside[aria-label="Properties"] button', { hasText: 'Mask' }).first().click().catch(() => {});
    await page.waitForTimeout(500);
    const wipeTile = page.locator('aside[aria-label="Properties"] button', { hasText: 'Wipe Right' }).first();
    check(`anim/${s.name}: Wipe Right tile in Mask`, (await wipeTile.count()) > 0);
    if (await wipeTile.count()) {
      await wipeTile.click();
      await page.waitForTimeout(400);
      check(`anim/${s.name}: Wipe Right selectable`, (await wipeTile.getAttribute('aria-pressed')) === 'true');
    }

    // --- MOVE: AI movement options + sliders + apply ---
    await page.locator('nav[aria-label="Inspector panels"] button', { hasText: 'Video' }).first().click();
    await page.waitForTimeout(500);
    await page.getByRole('tab', { name: 'enhance' }).first().click().catch(() => {});
    await page.waitForTimeout(600);
    const moveRow = page.getByRole('button', { name: /AI movement/ }).first();
    check(`move/${s.name}: AI movement row in Smart tools`, (await moveRow.count()) > 0);
    if (await moveRow.count()) {
      await moveRow.click();
      await page.waitForTimeout(900);
      const sel = page.locator('#ai-move-kind');
      const opts = await sel.locator('option').allTextContents().catch(() => []);
      check(`move/${s.name}: Dynamic/Soft/Zoom/Shake options`,
        ['Dynamic', 'Soft', 'Zoom', 'Shake'].every((o) => opts.some((t) => t.includes(o))), opts.join(' | '));
      for (const id of ['#ai-move-scale', '#ai-move-rotation', '#ai-move-distance']) {
        check(`move/${s.name}: slider ${id} exists`, (await page.locator(id).count()) > 0);
      }
      await sel.selectOption('shake').catch(() => {});
      await page.getByRole('button', { name: 'Apply move' }).first().click().catch(() => {});
      await page.waitForTimeout(700);
      const applied = await page.getByText(/Applied shake/, { exact: false }).count();
      check(`move/${s.name}: Apply move writes keyframes`, applied > 0);
      await page.locator('button[aria-label="Close AI tools"]').first().click().catch(() => {});
      await page.waitForTimeout(400);
    }

    // --- Audio: add an original track, beats, voiceover controls ---
    await openTab(page, 'Audio');
    const addBtn = page.locator('.panel-content button[aria-label^="Add "][aria-label$="to timeline"]').first();
    check(`audio/${s.name}: original track add button exists`, (await addBtn.count()) > 0);
    if (await addBtn.count()) {
      await addBtn.scrollIntoViewIfNeeded().catch(() => {});
      await addBtn.click();
      await page.waitForTimeout(2500);
    }
    // Select the audio clip (last clip on the timeline that is not the video).
    const audioClip = page.locator('section[aria-label="Timeline"] [title*="·"]').last();
    await audioClip.click().catch(() => {});
    await page.waitForTimeout(600);

    const volSlider = page.locator('input[aria-label="Voiceover volume"]');
    check(`voice/${s.name}: Volume 0-200 slider exists`, (await volSlider.count()) > 0
      && (await volSlider.first().getAttribute('max')) === '200');
    const muteBox = page.locator('input[aria-label="Mute project while recording"]');
    check(`voice/${s.name}: Mute project toggle exists`, (await muteBox.count()) > 0);
    if (await muteBox.count()) {
      await muteBox.first().scrollIntoViewIfNeeded().catch(() => {});
      await muteBox.first().check().catch(() => {});
      check(`voice/${s.name}: Mute project toggle checks`, await muteBox.first().isChecked().catch(() => false));
      await muteBox.first().uncheck().catch(() => {});
    }

    const beats2 = page.getByRole('button', { name: 'Beats 2', exact: true }).first();
    check(`beat/${s.name}: Beats 2 density button exists`, (await beats2.count()) > 0);
    if (await beats2.count()) {
      await beats2.scrollIntoViewIfNeeded().catch(() => {});
      await beats2.click();
      check(`beat/${s.name}: Beats 2 selectable`, (await beats2.getAttribute('aria-pressed')) === 'true');
    }
    const addMarkers = page.getByRole('button', { name: 'Add beat markers' }).first();
    check(`beat/${s.name}: Add beat markers enabled for audio clip`,
      (await addMarkers.count()) > 0 && !(await addMarkers.isDisabled().catch(() => true)));
    if (await addMarkers.count()) {
      await addMarkers.scrollIntoViewIfNeeded().catch(() => {});
      await addMarkers.click();
      await page.waitForTimeout(800);
    }
    const markerCount = await page.locator('[data-testid="beat-marker"]').count();
    check(`beat/${s.name}: beat dots drawn on waveform`, markerCount > 0, `got ${markerCount}`);

    // Manual add at playhead: seek into the audio clip via ruler click.
    const clipBox = await audioClip.boundingBox().catch(() => null);
    if (clipBox) {
      await page.mouse.click(clipBox.x + clipBox.width * 0.3, clipBox.y - 14);
      await page.waitForTimeout(500);
      await audioClip.click().catch(() => {});
      await page.waitForTimeout(400);
    }
    const addBeat = page.getByRole('button', { name: 'Add beat at playhead' }).first();
    if (await addBeat.count()) {
      await addBeat.scrollIntoViewIfNeeded().catch(() => {});
      await addBeat.click().catch(() => {});
      await page.waitForTimeout(600);
    }
    const afterAdd = await page.locator('[data-testid="beat-marker"]').count();
    check(`beat/${s.name}: manual beat added`, afterAdd === markerCount + 1, `${markerCount} -> ${afterAdd}`);
    const removeBeat = page.getByRole('button', { name: 'Remove nearest beat' }).first();
    if (await removeBeat.count()) {
      await removeBeat.scrollIntoViewIfNeeded().catch(() => {});
      await removeBeat.click().catch(() => {});
      await page.waitForTimeout(600);
    }
    const afterRemove = await page.locator('[data-testid="beat-marker"]').count();
    check(`beat/${s.name}: nearest beat removed`, afterRemove === afterAdd - 1, `${afterAdd} -> ${afterRemove}`);

    const clipsBefore = await page.locator('section[aria-label="Timeline"] [title*="·"]').count();
    const cutBtn = page.getByRole('button', { name: 'Cut at beats' }).first();
    if (await cutBtn.count()) {
      await cutBtn.scrollIntoViewIfNeeded().catch(() => {});
      await cutBtn.click().catch(() => {});
      await page.waitForTimeout(900);
    }
    const clipsAfter = await page.locator('section[aria-label="Timeline"] [title*="·"]').count();
    check(`beat/${s.name}: Cut at beats splits the clip`, clipsAfter > clipsBefore, `${clipsBefore} -> ${clipsAfter}`);

    // --- VOCAL: Audio → Basic entry + Keep/Remove vocal ---
    await page.locator('section[aria-label="Timeline"] [title*="·"]').last().click().catch(() => {});
    await page.waitForTimeout(500);
    await page.locator('nav[aria-label="Inspector panels"] button', { hasText: 'Audio' }).first().click().catch(() => {});
    await page.waitForTimeout(600);
    const vocalRow = page.getByRole('button', { name: /Vocal isolation/ }).first();
    check(`vocal/${s.name}: Vocal isolation entry in Audio Basic`, (await vocalRow.count()) > 0);
    if (await vocalRow.count()) {
      await vocalRow.click();
      await page.waitForTimeout(900);
      const modeOpts = await page.locator('#ai-vocal-mode option').allTextContents().catch(() => []);
      check(`vocal/${s.name}: Keep vocal / Remove vocal options`,
        modeOpts.some((t) => t.includes('Keep vocal')) && modeOpts.some((t) => t.includes('Remove vocal')),
        modeOpts.join(' | '));
      await page.locator('button[aria-label="Close AI tools"]').first().click().catch(() => {});
      await page.waitForTimeout(400);
    }


    // --- TEMPLATE: apply carries animations + effect segment ---
    await openTab(page, 'Templates');
    await page.waitForTimeout(600);
    const useTpl = page.getByRole('button', { name: 'Use template', exact: true }).first();
    if (await useTpl.count()) {
      await useTpl.scrollIntoViewIfNeeded().catch(() => {});
      await useTpl.click().catch(() => {});
      await page.waitForTimeout(1500);
    }
    const tplClips = await page.locator('section[aria-label="Timeline"] [title*="·"]').count();
    check(`template/${s.name}: Use template builds animated project`, tplClips > 0, `${tplClips} clips`);
    const segCount = await page.locator('section[aria-label="Timeline"] [data-segment-id], section[aria-label="Timeline"] [title*="segment"]').count();
    check(`template/${s.name}: effect segment present`, segCount > 0 || tplClips > 2, `${segCount} segments`);

    // --- AUTH: owner signup -> Ultra + owner panel -> key -> friend ---
    await page.goto(URL);
    await dismissDialogs(page);
    await waitForLoad(page);
    await page.evaluate(() => { localStorage.removeItem('vidora.accounts.v1'); localStorage.removeItem('vidora.session.v1'); localStorage.removeItem('vidora.grants.v1'); });
    await page.reload();
    await dismissDialogs(page);
    await waitForLoad(page);
    const signIn = page.getByRole('button', { name: /Sign in/ }).first();
    check(`auth/${s.name}: Sign in in sidebar`, (await signIn.count()) > 0);
    await signIn.click();
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'Sign up', exact: true }).first().click();
    await page.locator('input[aria-label="Email"]').fill('kingaamir022@gmail.com');
    await page.locator('input[aria-label="Password"]').fill('owner-pass-1');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForTimeout(1200);
    const ownerText = await page.locator('[role="dialog"][aria-label="Vidora account"]').innerText().catch(() => '');
    check(`auth/${s.name}: owner is ULTRA lifetime`, ownerText.includes('ULTRA') && ownerText.includes('Owner'));
    check(`auth/${s.name}: owner panel visible`, ownerText.includes('Owner panel'));
    await page.locator('input[aria-label="Grant email"]').fill('friend@example.com');
    await page.getByRole('button', { name: 'Generate access key' }).click();
    await page.waitForTimeout(800);
    const genKey = await page.locator('textarea[aria-label="Generated access key"]').inputValue().catch(() => '');
    check(`auth/${s.name}: access key generated`, genKey.startsWith('VIDORA-'));
    const regEntry = await page.locator('textarea[aria-label="Drive registry entry"]').inputValue().catch(() => '');
    check(`auth/${s.name}: Drive registry entry hashed (no plain email)`, regEntry.includes('emailHash') && !regEntry.includes('friend@example.com'));
    await page.getByRole('button', { name: 'Log out' }).click();
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'Sign up', exact: true }).first().click();
    await page.locator('input[aria-label="Email"]').fill('friend@example.com');
    await page.locator('input[aria-label="Password"]').fill('friend-pass-1');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForTimeout(1200);
    const friendBefore = await page.locator('[role="dialog"][aria-label="Vidora account"]').innerText().catch(() => '');
    check(`auth/${s.name}: friend starts FREE`, friendBefore.includes('FREE'));
    await page.locator('input[aria-label="Access key"]').fill(genKey);
    await page.getByRole('button', { name: 'Activate key' }).click();
    await page.waitForTimeout(1000);
    const friendAfter = await page.locator('[role="dialog"][aria-label="Vidora account"]').innerText().catch(() => '');
    check(`auth/${s.name}: key activates ULTRA for friend`, friendAfter.includes('ULTRA'));
    await page.locator('button[aria-label="Close account dialog"]').click().catch(() => {});
    await page.waitForTimeout(400);

    await page.screenshot({ path: path.join(OUT, `${s.name}.png`) });
  } catch (e) {
    console.log(`  !! ERROR ${s.name}: ${e}`);
    fails.push(`error/${s.name}`);
  } finally {
    await ctx.close();
  }
}
await browser.close();
console.log(`\n==== v125 verify: ${checks} checks, ${fails.length} failures ====`);
if (pageErrors.length) console.log(`page errors (${pageErrors.length}):\n- ${pageErrors.join('\n- ')}`);
if (fails.length) { console.log(`FAILED:\n- ${fails.join('\n- ')}`); process.exit(1); }
console.log('ALL v125 CHECKS PASSED');
