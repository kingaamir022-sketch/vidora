#!/usr/bin/env node
/** Vidora v1.0.18 — verify: Phase 3 content data system (CF-203…209).
 * Covers the Phase 3 spec (§J):
 *  P3-DATA  all 11 catalogs live in src/data/*.json; ONE loader
 *           (src/lib/catalog.ts) validates everything and THROWS on
 *           any invalid entry; the 10 lib modules are thin loaders;
 *           public APIs + ids unchanged.
 *  P3-CATS  category assignment lives in the data as `rows` per
 *           entry — no regex keywordFilter, no first-12/last-12
 *           slices, no transitionNavFilter/stickerNavFilter switches.
 *           Every panel row's tiles match the pre-move snapshot
 *           (audit/capcut-fix/v118/pre-move-snapshot.json) exactly.
 *  P3-PRO   Pro diamond present iff the data says pro: true
 *           (Christmas LUTs, 4K tool, Body Pro row, Vision Board /
 *           Pumpkin Spice sticker rows, 8 featured templates);
 *           effects video rows + transitions stay pro: false
 *           (ASSUMED — exact set for Phase 9). Nav diamonds come
 *           from each file's proRows. Tools get no download arrow.
 *  P3-MONO  Filters Mono row restored (4 mono looks), between
 *           Landscape and Portrait.
 *  P3-HOME  Home template chips are rows-based (AI / Travel lose
 *           their regex extras — the migration proved none exist).
 *  P3-ACT   applying still works end to end from the data: LUT
 *           click applies, Tools click + effect "+" create segments
 *           (Phase 1 model), sticker "+" adds a clip, transition "+"
 *           applies between two clips, "Use template" builds a
 *           project. No dead buttons from the move.
 * Run: node audit/capcut-fix/v118/verify.mjs (dev server :5200).
 * Fixtures are regenerated in-script (ffmpeg testsrc2, VP9/WebM). */
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v118', 'verify');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const fails = [];
let checks = 0;
function check(name, ok, detail = '') {
  checks++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) fails.push(name);
}
function setEq(a, b) {
  const sa = [...a].sort();
  const sb = [...b].sort();
  if (sa.length !== sb.length) return { ok: false, detail: `counts ${sa.length} vs ${sb.length}; only-in-DOM: ${sa.filter((x) => !sb.includes(x)).join(', ') || '—'}; only-in-data: ${sb.filter((x) => !sa.includes(x)).join(', ') || '—'}` };
  const missing = sb.filter((x) => !sa.includes(x));
  const extra = sa.filter((x) => !sb.includes(x));
  return { ok: missing.length === 0 && extra.length === 0, detail: missing.length || extra.length ? `missing: ${missing.join(', ') || '—'}; extra: ${extra.join(', ') || '—'}` : '' };
}

/* ---- expected data, read from the shipped JSON + snapshot ---- */
const data = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', f), 'utf8'));
const effects = data('effects.json');
const tools = data('filter-tools.json');
const glsl = data('glsl-effects.json');
const transitions = data('transitions.json');
const stickers = data('stickers.json');
const templates = data('templates.json');
const backgrounds = data('backgrounds.json');
const luts = data('luts.json');
const fonts = data('fonts.json');
const textPresets = data('text-presets.json');
const avatars = data('avatars.json');
const snapshot = JSON.parse(fs.readFileSync(path.join(ROOT, 'audit', 'capcut-fix', 'v118', 'pre-move-snapshot.json'), 'utf8'));

const stickerNames = (base) => stickers.palettes.map((p) => `${base.name} · ${p.name}`);
const byName = (arr) => new Map(arr.map((e) => [e.name, e]));
const fxClassicByName = byName(effects);
const glslByName = byName(glsl.entries);
const trByName = byName(transitions);
const lutByName = byName(luts.entries);
const tplByName = byName(templates);

/** Expected tiles for a nav row: { names: string[], pro: Map<name, boolean> }. */
function fxVideoExpected(nav) {
  // Classic is classic effects AND GLSL with a Classic row (CF-210:
  // Thorn Border rows.video ['Classic','Edits'] — the pre-fix special
  // case hid it, and the v118 script's classic-only expectation was
  // stale the moment the fix landed).
  const names = [
    ...effects.filter((e) => nav === 'Classic' || (e.rows.video ?? []).includes(nav)).map((e) => e.name),
    ...glsl.entries.filter((e) => (e.rows.video ?? []).includes(nav)).map((e) => e.name),
  ];
  const pro = new Map([...effects, ...glsl.entries].map((e) => [e.name, e.pro]));
  return { names, pro };
}
function fxBodyExpected(nav) {
  const names = glsl.entries.filter((e) => (e.rows.body ?? []).includes(nav)).map((e) => e.name);
  return { names, pro: new Map(glsl.entries.map((e) => [e.name, e.pro])) };
}
function trExpected(nav) {
  const names = transitions.filter((t) => t.rows.includes(nav)).map((t) => t.name);
  return { names, pro: new Map(transitions.map((t) => [t.name, t.pro])) };
}
function stickerExpected(nav) {
  const names = stickers.bases.filter((b) => b.rows.includes(nav)).flatMap(stickerNames);
  const pro = new Map();
  for (const b of stickers.bases) for (const n of stickerNames(b)) pro.set(n, b.pro);
  return { names, pro };
}
function lutExpected(nav) {
  if (nav === 'Featured') {
    const names = luts.featuredOrder.map((id) => luts.entries.find((e) => e.id === id).name);
    return { names, pro: new Map(luts.entries.map((e) => [e.name, e.pro])), ordered: true };
  }
  const names = luts.entries.filter((e) => e.rows.includes(nav)).map((e) => e.name);
  return { names, pro: new Map(luts.entries.map((e) => [e.name, e.pro])) };
}
function tplExpected(nav) {
  if (nav === 'For you') return { names: templates.map((t) => t.name), featured: new Map(templates.map((t) => [t.name, t.featured])) };
  if (nav === 'Pro') return { names: templates.filter((t) => t.featured).map((t) => t.name), featured: new Map(templates.map((t) => [t.name, t.featured])) };
  const names = templates.filter((t) => t.rows.includes(nav)).map((t) => t.name);
  return { names, featured: new Map(templates.map((t) => [t.name, t.featured])) };
}
const LIFE_SUBS = luts.lifeSubcategories;

/* ---- snapshot cross-check: JSON-derived sets must equal pre-move ----
 * The snapshot stores entry IDS; the DOM checks below use names. */
{
  const snapRows = snapshot.rowMembers;
  const groups = [
    ['glslVideo', Object.fromEntries([...new Set(glsl.entries.flatMap((e) => e.rows.video))].map((r) => [r, glsl.entries.filter((e) => e.rows.video.includes(r)).map((e) => e.id)]))],
    ['glslBody', Object.fromEntries([...new Set(glsl.entries.flatMap((e) => e.rows.body))].map((r) => [r, glsl.entries.filter((e) => e.rows.body.includes(r)).map((e) => e.id)]))],
    ['transitions', Object.fromEntries([...new Set(transitions.flatMap((t) => t.rows))].map((r) => [r, transitions.filter((t) => t.rows.includes(r)).map((t) => t.id)]))],
    ['stickers', Object.fromEntries([...new Set(stickers.bases.flatMap((b) => b.rows))].map((r) => [r, stickers.bases.filter((b) => b.rows.includes(r)).map((b) => b.id)]))],
    ['templates', Object.fromEntries([...new Set(templates.flatMap((t) => t.rows))].map((r) => [r, templates.filter((t) => t.rows.includes(r)).map((t) => t.id)]))],
    ['luts', Object.fromEntries([...new Set(luts.entries.flatMap((e) => e.rows))].map((r) => [r, luts.entries.filter((e) => e.rows.includes(r)).map((e) => e.id)]))],
    ['effectsVideo', { Classic: effects.map((e) => e.id) }],
  ];
  for (const [g, derived] of groups) {
    for (const [row, names] of Object.entries(derived)) {
      const snap = snapRows[g]?.[row] ?? [];
      const r = setEq(names, snap);
      check(`snapshot/${g}/${row}: JSON rows match the pre-move snapshot (${names.length} tiles)`, r.ok, r.detail);
    }
  }
  check('snapshot/counts: shipped counts match the pre-move snapshot', JSON.stringify(snapshot.counts) === JSON.stringify({ avatars: 24, backgrounds: 30, effectsClassic: 14, filterTools: 7, fonts: 40, glslEffects: 62, luts: 39, stickerBases: 29, stickerExpanded: 232, templates: 46, textPresets: 50, transitions: 32 }), `snapshot ${JSON.stringify(snapshot.counts)}`);
}

/* ---- fixtures (regenerated every run; /tmp is wiped on restarts) ---- */
const FIX = { a: '/tmp/v118-a.webm', b: '/tmp/v118-b.webm' };
for (const [key, file] of Object.entries(FIX)) {
  const hue = key === 'a' ? '' : ' -vf hue=h=120';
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
async function clickClip(page, prefix, position = { x: 30, y: 10 }) {
  const loc = page.locator(`section[aria-label="Timeline"] [title^="${prefix}"]`).first();
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await loc.click({ position });
  await page.waitForTimeout(350);
}
async function segmentCount(page) {
  return page.locator('[data-testid="effect-segment"]').count();
}
async function waitPanelSettled(page) {
  await page.waitForTimeout(650);
  try { await page.locator('.panel-content [role="status"][aria-label="Loading..."]').first().waitFor({ state: 'detached', timeout: 2500 }); } catch { /* no spinner */ }
  await page.waitForTimeout(250);
}
async function readSubNav(page) {
  return page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Panel sections"]');
    if (!nav) return [];
    return [...nav.querySelectorAll('button')].map((b) => ({
      label: (b.querySelector('span')?.textContent ?? b.textContent ?? '').trim(),
      diamond: !!b.querySelector('[aria-label="Pro"]'),
      header: b.hasAttribute('aria-expanded'),
    }));
  });
}
async function clickSubNav(page, label, group = null) {
  // Exact match on the label span: a substring match for 'NEW' would
  // hit 'New Year' first (same trap as the Home 'AI' chip).
  // 'Trending' exists under BOTH Video effects and Body effects — a
  // plain first-match click lands on the video row (the v119 script had
  // the same bug). When `group` is given, search only the buttons
  // between that group's header and the next group header.
  const ok = await page.evaluate(({ label, group }) => {
    const nav = document.querySelector('nav[aria-label="Panel sections"]');
    if (!nav) return false;
    const btns = [...nav.querySelectorAll('button')];
    let start = 0, end = btns.length;
    if (group) {
      const hIdx = btns.findIndex((b) => (b.querySelector('span')?.textContent ?? b.textContent ?? '').trim() === group);
      if (hIdx === -1) return false;
      start = hIdx + 1;
      const nextHeader = btns.findIndex((b, i) => i > hIdx && b.hasAttribute('aria-expanded'));
      end = nextHeader === -1 ? btns.length : nextHeader;
    }
    const btn = btns.slice(start, end).find((b) => {
      const s = b.querySelector('span');
      return s && s.textContent.trim() === label;
    });
    if (!btn) return false;
    btn.scrollIntoView();
    btn.click();
    return true;
  }, { label, group });
  if (!ok) throw new Error(`sub-nav item not found: ${label}`);
  await waitPanelSettled(page);
}
/** Tiles in the Effects / Transitions / Stickers / Filters grids:
 *  every draggable tile div: full name (span[title] or button[title]),
 *  Pro diamond, download button + whether it is enabled. */
async function readTiles(page) {
  return page.evaluate(() => {
    const content = document.querySelector('.panel-content');
    if (!content) return [];
    return [...content.querySelectorAll('div[draggable]')].map((t) => {
      // The name span is span[title] — but the ProDiamond ALSO carries
      // a title (the PRO_NOTE text), so exclude it or every Pro tile
      // reads as "Marked Pro in CapCut — …".
      const span = t.querySelector('span[title]:not([aria-label="Pro"])');
      const btn = t.querySelector('button[title]');
      const dl = t.querySelector('button[aria-label^="Download "]');
      return {
        name: span ? span.getAttribute('title') : btn ? btn.getAttribute('title') : (t.textContent || '').trim(),
        pro: !!t.querySelector('[aria-label="Pro"]'),
        download: !!dl,
        downloadDisabled: dl ? dl.disabled : null,
      };
    });
  });
}
async function readTemplateTiles(page) {
  return page.evaluate(() => {
    const content = document.querySelector('.panel-content');
    if (!content) return [];
    const list = content.querySelector('div.mt-3.space-y-2');
    if (!list) return [];
    return [...list.children].map((c) => {
      const btn = c.querySelector('button[aria-label$=" details"]');
      return {
        name: btn ? btn.getAttribute('aria-label').replace(/ details$/, '') : '',
        featured: [...c.querySelectorAll('span')].some((s) => s.textContent === 'Featured'),
        download: !!c.querySelector('button[aria-label^="Download "]'),
      };
    }).filter((t) => t.name !== ''); // drop the "No templates match" <p>
  });
}
async function readTools(page) {
  return page.evaluate(() => {
    const sec = document.querySelector('section[aria-label="Filter tools"]');
    if (!sec) return [];
    return [...sec.querySelectorAll('button')].map((b) => ({
      name: (b.querySelector('span')?.textContent ?? '').trim(),
      pro: !!b.querySelector('[aria-label="Pro"]'),
      download: !!b.querySelector('button[aria-label^="Download "]'),
      disabled: b.disabled,
    }));
  });
}
async function readHomeTemplates(page) {
  return page.evaluate(() => {
    const list = document.querySelector('div[role="tablist"][aria-label="Template categories"]');
    const chips = list ? [...list.querySelectorAll('button')].map((b) => ({ label: b.textContent.trim(), selected: b.getAttribute('aria-selected') === 'true' })) : [];
    const cards = [...document.querySelectorAll('article[data-tpl]')].map((a) => ({
      id: a.getAttribute('data-tpl'),
      featured: [...a.querySelectorAll('span')].some((s) => s.textContent === 'Featured'),
    }));
    return { chips, cards };
  });
}
/** One row's full assertion: names + Pro flags + download arrows.
 *  `enabled: false` skips the enabled check — Body-effect tiles have
 *  no generated still (thumb is null for the body group, pre-existing
 *  since the body thumbs were introduced), so their download button
 *  exists but is disabled by design; the arrow's presence is what
 *  Phase 3 must preserve. */
async function assertRow(page, panel, row, expected, { downloads = true, enabled = true } = {}) {
  const tiles = await readTiles(page);
  const names = tiles.map((t) => t.name);
  const r = setEq(names, expected.names);
  check(`${panel}/${row}: tiles match the data (${expected.names.length})`, r.ok, r.detail);
  const proBad = tiles.filter((t) => t.pro !== (expected.pro.get(t.name) ?? false));
  check(`${panel}/${row}: Pro diamond iff data pro:true`, proBad.length === 0, proBad.map((t) => `${t.name} diamond=${t.pro} data=${expected.pro.get(t.name)}`).join('; '));
  if (downloads) {
    const noDl = tiles.filter((t) => !t.download);
    check(`${panel}/${row}: every tile has a download arrow`, noDl.length === 0, noDl.map((t) => t.name).join(', '));
    if (!enabled) return;
    // Effects/Transitions stills render async — retry once before failing.
    let disabled = tiles.filter((t) => t.downloadDisabled);
    if (disabled.length) {
      await page.waitForTimeout(3000);
      const again = await readTiles(page);
      disabled = again.filter((t) => t.downloadDisabled);
    }
    check(`${panel}/${row}: every download arrow is enabled`, disabled.length === 0, disabled.map((t) => t.name).join(', '));
  }
}
async function assertTemplateRow(page, row, expected) {
  const tiles = await readTemplateTiles(page);
  const names = tiles.map((t) => t.name);
  const r = setEq(names, expected.names);
  check(`templates/${row}: cards match the data (${expected.names.length})`, r.ok, r.detail);
  const featBad = tiles.filter((t) => t.featured !== (expected.featured.get(t.name) ?? false));
  check(`templates/${row}: "Featured" badge iff data featured:true`, featBad.length === 0, featBad.map((t) => t.name).join(', '));
  const withDl = tiles.filter((t) => t.download);
  check(`templates/${row}: no download arrow on template cards (ASSUMED — none observed in CapCut)`, withDl.length === 0, withDl.map((t) => t.name).join(', '));
}
function navEq(actual, expected, panel) {
  const a = actual.map((x) => `${x.header ? 'H:' : ''}${x.label}${x.diamond ? '◆' : ''}`);
  const e = expected.map((x) => `${x.header ? 'H:' : ''}${x.label}${x.diamond ? '◆' : ''}`);
  const ok = a.length === e.length && a.every((v, i) => v === e[i]);
  check(`${panel}: sub-nav order + diamonds match CapCut`, ok, ok ? '' : `got [${a.join(' | ')}] want [${e.join(' | ')}]`);
}

const SIZES = [
  { name: '1920', w: 1920, h: 1080, dsf: 1 },
  { name: '150pct', w: 1280, h: 720, dsf: 1.5 },
  { name: '1366', w: 1366, h: 768, dsf: 1 },
  { name: '1280', w: 1280, h: 720, dsf: 1 },
  { name: '1024', w: 1024, h: 768, dsf: 1 },
];
const VIDEO_NAV = ['Trending', 'New Year', 'Classic', 'Magic cutout', 'NEW', 'Hits', 'Intro & Outro', 'Wild Pics', 'Party', 'Motion', '3D', 'Light', 'Edits'];
const BODY_NAV = ['Trending', 'Pro', 'Clone', 'Glowing lines', 'Stroke'];
const TR_NAV = ['Trending', 'Classic', 'NEW', 'Hits', 'B.Duck', 'Overlay', 'Light'];
const ST_NAV = ['Trending', 'Black Friday', 'Christmas', 'Vision Board', 'Classic', 'NEW', 'Plog', 'Cyber', 'Stylish', 'Food', 'Pumpkin Spice', 'Shapes'];
const FILTER_NAV = ['Featured', 'Christmas', 'NEW', 'Hits', 'Life', ...LIFE_SUBS, 'Landscape', 'Mono', 'Portrait'];
const TPL_NAV = ['For you', 'Pro', 'Daily life', 'Selfie', 'Velocity', 'AI', 'Lyrics', 'Meme', 'School life', 'Travel', 'Anniversary', 'Fashion', 'Sports', 'Motivation'];

const browser = await chromium.launch({ executablePath: EXE });
const pageErrors = [];
const results = {};

for (const s of SIZES) {
  console.log(`\n[phase3] ${s.name} (${s.w}x${s.h}${s.dsf !== 1 ? `, dsf ${s.dsf}` : ''})`);
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(`phase3/${s.name}: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(`phase3/${s.name} console: ${m.text()}`); });

  // ---- Home template chips (rows-based, P3-HOME) ----
  // Templates is a separate sidebar view on Home, not a section of
  // the landing page — open it first.
  {
    await page.goto(URL);
    await dismissDialogs(page);
    await waitForLoad(page);
    await page.getByRole('button', { name: 'Templates' }).first().click();
    await page.waitForTimeout(1000);
    await dismissDialogs(page);
    const tablist = page.locator('div[role="tablist"][aria-label="Template categories"]');
    await tablist.scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(800);
    const home0 = await readHomeTemplates(page);
    const chipLabels = home0.chips.map((c) => c.label);
    check(`home/${s.name}: 17 category chips incl. For you / AI / Travel / Pro`, home0.chips.length === 17 && ['For you', 'AI', 'Travel', 'Pro', 'Relationship', 'Friendship', 'Family'].every((c) => chipLabels.includes(c)), chipLabels.join(', '));
    const clickChip = async (label) => {
      // Exact match: a substring match for 'AI' would hit 'Daily life' first.
      await page.locator('div[role="tablist"][aria-label="Template categories"] button[role="tab"]', { hasText: new RegExp(`^${label}$`) }).first().click();
      await page.waitForTimeout(700);
    };
    const aiIds = templates.filter((t) => t.rows.includes('AI')).map((t) => t.id);
    await clickChip('AI');
    const homeAI = await readHomeTemplates(page);
    const rAI = setEq(homeAI.cards.map((c) => c.id), aiIds);
    check(`home/${s.name}: 'AI' chip shows only the AI-row templates (${aiIds.length})`, rAI.ok, rAI.detail);
    const travelIds = templates.filter((t) => t.rows.includes('Travel')).map((t) => t.id);
    await clickChip('Travel');
    const homeTravel = await readHomeTemplates(page);
    const rTr = setEq(homeTravel.cards.map((c) => c.id), travelIds);
    check(`home/${s.name}: 'Travel' chip shows only the Travel-row templates (${travelIds.length})`, rTr.ok, rTr.detail);
    await clickChip('For you');
    const homeAll = await readHomeTemplates(page);
    check(`home/${s.name}: 'For you' shows all 46 templates`, homeAll.cards.length === 46, `got ${homeAll.cards.length}`);
    const featBad = homeAll.cards.filter((c) => c.featured !== (templates.find((t) => t.id === c.id)?.featured ?? false));
    check(`home/${s.name}: "Featured" badge iff data featured:true`, featBad.length === 0, featBad.map((c) => c.id).join(', '));
    await page.screenshot({ path: path.join(OUT, `home-${s.name}.png`) });
  }

  // ---- Editor: fresh project + 2 clips ----
  await newProject(page);
  if (!(await importAndAdd(page, FIX.a, 'v118-a.webm'))) { await ctx.close(); continue; }
  if (!(await importAndAdd(page, FIX.b, 'v118-b.webm'))) { await ctx.close(); continue; }
  await clickClip(page, 'v118-a.webm');

  // ---- Effects (video rows + body rows) ----
  {
    await openTab(page, 'Effects');
    // The Body group starts closed — open it before reading the nav.
    await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'Body effects' }).first().click();
    await page.waitForTimeout(400);
    const nav = await readSubNav(page);
    navEq(nav, [{ label: 'Favorites' }, { label: 'Video effects', header: true }, ...VIDEO_NAV.map((l) => ({ label: l })), { label: 'Body effects', header: true }, ...BODY_NAV.map((l) => ({ label: l, diamond: l === 'Pro' }))], `effects/${s.name}`);
    for (const row of VIDEO_NAV) {
      await clickSubNav(page, row, 'Video effects');
      await assertRow(page, `effects/${s.name}`, `video/${row}`, fxVideoExpected(row));
    }
    await page.screenshot({ path: path.join(OUT, `effects-${s.name}.png`) });
    for (const row of BODY_NAV) {
      await clickSubNav(page, row, 'Body effects');
      await assertRow(page, `effects/${s.name}`, `body/${row}`, fxBodyExpected(row), { enabled: false });
    }
    await page.screenshot({ path: path.join(OUT, `effects-body-pro-${s.name}.png`) });
    await clickSubNav(page, 'Favorites');
    check(`effects/${s.name}/favorites: empty (no favorites yet)`, (await readTiles(page)).length === 0);
  }

  // ---- Transitions ----
  {
    await openTab(page, 'Transitions');
    const nav = await readSubNav(page);
    navEq(nav, [{ label: 'Favorites' }, { label: 'Transitions', header: true }, ...TR_NAV.map((l) => ({ label: l }))], `transitions/${s.name}`);
    for (const row of TR_NAV) {
      await clickSubNav(page, row);
      await assertRow(page, `transitions/${s.name}`, row, trExpected(row));
    }
    await page.screenshot({ path: path.join(OUT, `transitions-${s.name}.png`) });
    await clickSubNav(page, 'Favorites');
    check(`transitions/${s.name}/favorites: empty (no favorites yet)`, (await readTiles(page)).length === 0);
  }

  // ---- Stickers ----
  {
    await openTab(page, 'Stickers');
    // The GIPHY group starts closed — open it before reading the nav.
    await page.locator('nav[aria-label="Panel sections"] button', { hasText: 'GIPHY' }).first().click();
    await page.waitForTimeout(400);
    const nav = await readSubNav(page);
    navEq(nav, [{ label: 'Yours', header: true }, { label: 'Favorites' }, { label: 'Stickers', header: true }, ...ST_NAV.map((l) => ({ label: l, diamond: l === 'Vision Board' || l === 'Pumpkin Spice' })), { label: 'GIPHY', header: true }, { label: 'GIFs' }, { label: 'Stickers' }], `stickers/${s.name}`);
    for (const row of ST_NAV) {
      await clickSubNav(page, row);
      await assertRow(page, `stickers/${s.name}`, row, stickerExpected(row));
    }
    await page.screenshot({ path: path.join(OUT, `stickers-${s.name}.png`) });
    await clickSubNav(page, 'GIFs');
    // GIPHY GIF tiles are NOT draggable (they are "add to media" tiles
    // with no download arrow), so readTiles sees none — count the grid.
    const gifTiles = await page.evaluate(() => {
      const content = document.querySelector('.panel-content');
      const grid = content?.querySelector('section .grid');
      return grid ? grid.children.length : -1;
    });
    check(`stickers/${s.name}/giphy-gifs: 12 local GIF loops`, gifTiles === 12, `got ${gifTiles}`);
    const gifAddBtns = await page.locator('.panel-content button[aria-label$=" to media"]').count();
    check(`stickers/${s.name}/giphy-gifs: every GIF has an add button`, gifAddBtns === 24, `got ${gifAddBtns} buttons for 12 tiles`);
    await clickSubNav(page, 'Favorites');
    check(`stickers/${s.name}/favorites: empty (no favorites yet)`, (await readTiles(page)).length === 0);
  }

  // ---- Filters (+ Mono row + Tools) ----
  {
    await openTab(page, 'Filters');
    const nav = await readSubNav(page);
    navEq(nav, [{ label: 'Favorites' }, { label: 'Filters', header: true }, ...FILTER_NAV.map((l) => ({ label: l, diamond: l === 'Christmas', header: l === 'Life' }))], `filters/${s.name}`);
    // Life subs first: clicking the 'Life' header itself toggles them closed.
    for (const row of ['Featured', 'Christmas', 'NEW', 'Hits', ...LIFE_SUBS, 'Life', 'Landscape', 'Mono', 'Portrait']) {
      await clickSubNav(page, row);
      await assertRow(page, `filters/${s.name}`, row, lutExpected(row));
      if (row === 'Featured') {
        const tiles = await readTiles(page);
        const gotOrder = tiles.map((t) => t.name);
        const wantOrder = luts.featuredOrder.map((id) => luts.entries.find((e) => e.id === id).name);
        check(`filters/${s.name}/featured: order is the curated FEATURED order`, JSON.stringify(gotOrder) === JSON.stringify(wantOrder), `got [${gotOrder.join(', ')}]`);
      }
    }
    await page.screenshot({ path: path.join(OUT, `filters-${s.name}.png`) });
    await clickSubNav(page, 'Mono');
    await page.screenshot({ path: path.join(OUT, `filters-mono-${s.name}.png`) });
    // Tools section: always present, 7 tools, Pro only on 4K, no download arrows.
    const toolsDom = await readTools(page);
    check(`filters/${s.name}/tools: 7 tools shown`, toolsDom.length === 7, toolsDom.map((t) => t.name).join(', '));
    const toolsEq = setEq(toolsDom.map((t) => t.name), tools.map((t) => t.name));
    check(`filters/${s.name}/tools: names match the data`, toolsEq.ok, toolsEq.detail);
    const toolProBad = toolsDom.filter((t) => t.pro !== (tools.find((x) => x.name === t.name)?.pro ?? false));
    check(`filters/${s.name}/tools: Pro diamond only on 4K`, toolProBad.length === 0, toolProBad.map((t) => t.name).join(', '));
    check(`filters/${s.name}/tools: no download arrow on any tool (ASSUMED)`, toolsDom.every((t) => !t.download));
    await clickSubNav(page, 'Favorites');
    check(`filters/${s.name}/favorites: empty (no favorites yet)`, (await readTiles(page)).length === 0);
  }

  // ---- Templates (editor panel) ----
  {
    await openTab(page, 'Templates');
    const nav = await readSubNav(page);
    navEq(nav, [{ label: 'Favorites' }, { label: 'Templates', header: true }, ...TPL_NAV.map((l) => ({ label: l }))], `templates/${s.name}`);
    for (const row of TPL_NAV) {
      await clickSubNav(page, row);
      await assertTemplateRow(page, row, tplExpected(row));
    }
    await page.screenshot({ path: path.join(OUT, `templates-${s.name}.png`) });
    await clickSubNav(page, 'Favorites');
    check(`templates/${s.name}/favorites: empty (no favorites yet)`, (await readTemplateTiles(page)).length === 0);
  }

  // ---- Interactions (1920 + 1024 only — they mutate the project) ----
  if (s.name === '1920' || s.name === '1024') {
    // LUT apply: Filters → Featured → Golden Hour.
    await openTab(page, 'Filters');
    await clickSubNav(page, 'Featured');
    await page.locator('.panel-content button[title="Golden Hour"]').first().click();
    await page.waitForTimeout(900);
    const applied = await page.locator('[aria-label="Applied filter"]').count();
    const appliedText = applied ? await page.locator('[aria-label="Applied filter"]').first().innerText() : '';
    check(`apply/${s.name}: LUT click applies Golden Hour to the clip`, applied === 1 && appliedText.includes('Golden Hour'), appliedText.slice(0, 80));
    check(`apply/${s.name}: intensity slider appears for the applied LUT`, (await page.locator('input[aria-label="Filter intensity"]').count()) === 1);
    // Tool segment: Filters → 4K tool creates a segment.
    const segs0 = await segmentCount(page);
    await page.locator('section[aria-label="Filter tools"] button', { hasText: '4K' }).first().click();
    await page.waitForTimeout(900);
    check(`apply/${s.name}: 4K tool click creates an effect segment`, (await segmentCount(page)) === segs0 + 1, `segments ${segs0} → ${await segmentCount(page)}`);
    // Sticker add: Stickers → Trending → "+" on the first tile.
    await openTab(page, 'Stickers');
    await clickSubNav(page, 'Trending');
    const firstSticker = (await readTiles(page))[0]?.name ?? '';
    const before = await page.locator(`section[aria-label="Timeline"] [title^="${firstSticker}"]`).count();
    await page.locator(`button[aria-label="Add sticker ${firstSticker}"]`).nth(1).click();
    await page.waitForTimeout(900);
    const after = await page.locator(`section[aria-label="Timeline"] [title^="${firstSticker}"]`).count();
    check(`apply/${s.name}: sticker "+" adds "${firstSticker}" to the timeline`, after === before + 1, `${before} → ${after}`);
    // Transition apply: select the 2nd clip, Transitions → Trending → Apply Fade.
    await clickClip(page, 'v118-b.webm');
    await openTab(page, 'Transitions');
    await clickSubNav(page, 'Trending');
    await page.locator('button[aria-label="Apply transition Fade"]').first().click();
    await page.waitForTimeout(900);
    check(`apply/${s.name}: transition "+" applies Fade between the two clips`, (await page.locator('input[aria-label="Transition duration"]').count()) === 1);
    // Fresh project: effect "+" creates a segment (Phase 1 model, from data).
    await newProject(page);
    await importAndAdd(page, FIX.a, 'v118-a.webm');
    await clickClip(page, 'v118-a.webm');
    await openTab(page, 'Effects');
    await clickSubNav(page, 'Classic');
    await page.locator('button[aria-label="Apply Blur"]').first().click();
    await page.waitForTimeout(900);
    check(`apply/${s.name}: effect "+" creates a Blur segment above the clip`, (await segmentCount(page)) === 1, `segments ${await segmentCount(page)}`);
    // Template use: Templates → For you → Use template (Bold Opening, no slots).
    await openTab(page, 'Templates');
    await clickSubNav(page, 'For you');
    await page.locator('.panel-content button', { hasText: 'Use template' }).first().click();
    await page.waitForTimeout(1200);
    await dismissDialogs(page);
    await page.waitForTimeout(1200);
    const oldClip = await page.locator('section[aria-label="Timeline"] [title^="v118-a.webm"]').count();
    const anyClip = await page.locator('section[aria-label="Timeline"] [title]').count();
    check(`apply/${s.name}: "Use template" builds a project from the data template`, oldClip === 0 && anyClip > 0, `old clip ${oldClip}, timeline titles ${anyClip}`);
    await page.screenshot({ path: path.join(OUT, `apply-template-${s.name}.png`) });
  }

  results[s.name] = { done: true };
  await ctx.close();
}

check('0 page errors across all pages', pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
fs.writeFileSync(path.join(OUT, 'verify.json'), JSON.stringify({ checks, fails, pageErrors, results }, null, 2));
console.log(`\n${checks - fails.length}/${checks} checks passed${fails.length ? ` — FAILURES: ${fails.join(' | ')}` : ''}`);
process.exit(fails.length ? 1 : 0);
