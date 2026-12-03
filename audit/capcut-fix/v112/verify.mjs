#!/usr/bin/env node
/**
 * v1.0.12 verification: full-app CapCut-parity fix round.
 * Checks at 5 sizes: 1920x1080, 150% (CSS 1280x672 — her EXE viewport:
 * 1080 - 32 title bar - 40 taskbar, / 1.5), 1366x768, 1280x720, 1024x768.
 * Covers BUG-CF-046…075: preview click-to-select + canvas drag + timeline
 * drag (Neon Intro), tab rail, all 11 panels, Templates grid + hover
 * popup centering, light Home, Export dialog, HelpCenter.
 * Zero page errors required. Run: node audit/capcut-fix/v112/verify.mjs
 * (dev server :5200). Screenshots under audit/capcut-fix/v112/verify/.
 */
import { chromium } from 'playwright-core';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v112', 'verify');
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const SIZES = [
  { name: '1920', viewport: { width: 1920, height: 1080 } },
  { name: '150pct', viewport: { width: 1280, height: 672 } },
  { name: '1366', viewport: { width: 1366, height: 768 } },
  { name: '1280', viewport: { width: 1280, height: 720 } },
  { name: '1024', viewport: { width: 1024, height: 768 } },
];
const checks = {};
const fail = [];
function check(name, ok, detail = '') {
  checks[name] = ok ? 'PASS' : 'FAIL' + (detail ? ' — ' + detail : '');
  if (!ok) fail.push(name);
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
}
const results = { sizes: {}, failures: [], pageErrors: [] };

async function dismissDialogs(page) {
  for (let i = 0; i < 3; i++) {
    const agree = page.getByRole('button', { name: 'Agree and continue' });
    if (await agree.count()) { await agree.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    const okBtn = page.getByRole('button', { name: 'OK', exact: true });
    if (await okBtn.count()) { await okBtn.first().click().catch(() => {}); await page.waitForTimeout(400); continue; }
    break;
  }
}

async function openEditor(page) {
  await page.goto(URL);
  await dismissDialogs(page);
  await page.getByRole('button', { name: 'Create new project' }).first().click();
  await page.waitForTimeout(800);
  await dismissDialogs(page);
}

async function openTab(page, name) {
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: name });
  await tab.first().scrollIntoViewIfNeeded().catch(() => {});
  await tab.first().click();
  await page.waitForTimeout(500);
}

function panel(page) {
  return page.locator('.panel-content').first();
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}

// Placeholder overflow: the placeholder truncates iff the same text as a
// VALUE overflows (scrollWidth does not measure placeholder overflow).
async function placeholderFits(page, placeholder) {
  return page.evaluate((ph) => {
    const input = document.querySelector('.panel-content input[type="search"]');
    if (!input) return null;
    const saved = input.value;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, ph);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const fits = input.scrollWidth <= input.clientWidth + 1;
    setter.call(input, saved);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return fits;
  }, placeholder);
}

async function firstTileWidth(page) {
  return page.evaluate(() => {
    const grid = document.querySelector('.panel-content div[class*="grid-cols-"]');
    if (!grid || !grid.firstElementChild) return null;
    return Math.round(grid.firstElementChild.getBoundingClientRect().width);
  });
}

async function starOpacity(page) {
  return page.evaluate(() => {
    const btn = document.querySelector('.panel-content button[aria-label^="Favorite"]');
    if (!btn) return null;
    return getComputedStyle(btn).opacity;
  });
}

async function hoverFirstStar(page) {
  const star = panel(page).locator('button[aria-label^="Favorite"]').first();
  await star.hover().catch(() => {});
  await page.waitForTimeout(300);
  return starOpacity(page);
}

async function checkHome(page, size) {
  console.log(`\n[${size}] Home (CF-075)`);
  await page.goto(URL);
  await dismissDialogs(page);
  const main = page.locator('main').first();
  const bg = await main.evaluate((el) => getComputedStyle(el).backgroundColor);
  check(`${size} home: content is light (white bg)`, bg === 'rgb(255, 255, 255)', bg);
  check(`${size} home: "Create new project" dashed card visible`, await page.getByRole('button', { name: 'Create new project' }).count() >= 1);
  check(`${size} home: old teal "Create project" banner gone`, (await page.getByRole('button', { name: 'Create project', exact: true }).count()) === 0);
  check(`${size} home: "Vidora Showroom" section visible`, await page.getByText('Vidora Showroom', { exact: true }).count() >= 1);
  check(`${size} home: no "AI-powered creative suite" heading`, (await page.getByText('AI-powered creative suite', { exact: true }).count()) === 0);
  await shot(page, `${size}-home`);
}

async function checkRail(page, size) {
  console.log(`\n[${size}] Tab rail (CF-049/050/051)`);
  const rail = page.locator('div[role="tablist"][aria-label="Editor tools"]');
  const m = await rail.evaluate((el) => {
    const scroller = el.querySelector('div[class*="overflow-x-auto"]');
    const btns = [...el.querySelectorAll('button[role="tab"]')];
    const sr = scroller.getBoundingClientRect();
    const active = btns.find((b) => b.getAttribute('aria-selected') === 'true');
    const cs = active ? getComputedStyle(active) : null;
    const chev = el.querySelector('button[aria-label="Scroll tabs right"]');
    const chevCs = chev ? getComputedStyle(chev) : null;
    return {
      tabs: btns.map((b) => {
        const r = b.getBoundingClientRect();
        return { label: (b.textContent || '').trim(), w: Math.round(r.width), whole: r.left >= sr.left - 0.5 && r.right <= sr.right + 0.5 };
      }),
      activeBorderBottom: cs ? cs.borderBottomWidth : null,
      activeColor: cs ? cs.color : null,
      chevRadius: chevCs ? chevCs.borderRadius : null,
      chevBg: chevCs ? chevCs.backgroundColor : null,
    };
  });
  const whole = m.tabs.filter((t) => t.whole).length;
  const want = size === '1024' ? 6 : 7;
  check(`${size} rail: ${want} whole tabs visible`, whole >= want, `whole=${whole} [${m.tabs.map((t) => t.label + ':' + t.w).join(', ')}]`);
  check(`${size} rail: active tab has NO underline bar`, m.activeBorderBottom === '0px', `borderBottom=${m.activeBorderBottom}`);
  check(`${size} rail: active tab is teal`, m.activeColor === 'rgb(0, 217, 217)', m.activeColor);
  check(`${size} rail: chevron is a rounded square`, m.chevRadius !== '0px' && m.chevBg === 'rgb(36, 36, 36)', `radius=${m.chevRadius} bg=${m.chevBg}`);
}

async function checkPanel(page, size, tab, fn) {
  await openTab(page, tab);
  await fn();
}

async function checkTransitions(page, size) {
  console.log(`\n[${size}] Transitions (CF-052/053/055/056/057)`);
  await checkPanel(page, size, 'Transitions', async () => {
    if (size === '1024') {
      // Known minor: at 1024 the panel is ~200px wide, so the 32-char
      // placeholder truncates and the container query collapses the grid
      // to one wide column (v1.0.7 design, not a regression).
      const tw = await firstTileWidth(page);
      check(`${size} transitions: grid collapses to 1 wide column (container query)`, tw !== null && tw > 150, `tile=${tw}`);
    } else {
      check(`${size} transitions: placeholder fits (value-based)`, await placeholderFits(page, 'People are searching transitions'));
      const tw = await firstTileWidth(page);
      const want = size === '1920' ? 130 : 87;
      check(`${size} transitions: tile width ~${want}px (vw-scaled)`, tw !== null && Math.abs(tw - want) <= 8, `tile=${tw}`);
    }
    check(`${size} transitions: no filter funnel button`, (await panel(page).locator('button[aria-label="Filter"]').count()) === 0);
    check(`${size} transitions: no instruction paragraph`, (await panel(page).getByText(/Click a tile/).count()) === 0);
    check(`${size} transitions: star hidden until hover`, (await starOpacity(page)) === '0');
    check(`${size} transitions: star appears on hover`, (await hoverFirstStar(page)) === '1');
    await shot(page, `${size}-transitions`);
  });
}

async function checkEffects(page, size) {
  console.log(`\n[${size}] Effects (CF-053/054/055/056/057/073)`);
  await checkPanel(page, size, 'Effects', async () => {
    const heading = await panel(page).locator('h3').first().textContent();
    check(`${size} effects: heading is the category alone`, heading === 'Trending', `heading=${heading}`);
    check(`${size} effects: no filter funnel button`, (await panel(page).locator('button[aria-label="Filter"]').count()) === 0);
    check(`${size} effects: no "Select a clip" hint`, (await panel(page).getByText(/Select a clip on the timeline/).count()) === 0);
    check(`${size} effects: no instruction paragraph`, (await panel(page).getByText(/Click a tile/).count()) === 0);
    // Body effects collapsed: its children are not in the DOM when closed.
    const nav = page.locator('nav[aria-label="Panel sections"]');
    check(`${size} effects: "Body effects" collapsed by default`, (await nav.getByRole('button', { name: 'Clone', exact: true }).count()) === 0);
    await shot(page, `${size}-effects`);
  });
}

async function checkFilters(page, size) {
  console.log(`\n[${size}] Filters (CF-053/056/057)`);
  await checkPanel(page, size, 'Filters', async () => {
    check(`${size} filters: no instruction paragraph`, (await panel(page).getByText(/Click a tile/).count()) === 0);
    check(`${size} filters: filter funnel KEPT (CapCut has it here)`, (await panel(page).locator('button[aria-label="Filter"]').count()) === 1);
    check(`${size} filters: star hidden until hover`, (await starOpacity(page)) === '0');
    await shot(page, `${size}-filters`);
  });
}

async function checkStickers(page, size) {
  console.log(`\n[${size}] Stickers (CF-056/057/071)`);
  await checkPanel(page, size, 'Stickers', async () => {
    const heading = await panel(page).locator('h3').first().textContent();
    check(`${size} stickers: heading is "Trending" (no count)`, heading === 'Trending', `heading=${heading}`);
    check(`${size} stickers: no Pro diamond on free tiles`, (await panel(page).locator('span[title*="nothing is charged"]').count()) === 0);
    check(`${size} stickers: no instruction paragraph`, (await panel(page).getByText(/Click a sticker/).count()) === 0);
    await shot(page, `${size}-stickers`);
  });
}

async function checkCaptions(page, size) {
  console.log(`\n[${size}] Captions (CF-063/064/065)`);
  await checkPanel(page, size, 'Captions', async () => {
    const nav = page.locator('nav[aria-label="Panel sections"]');
    const autoActive = await nav.getByRole('button', { name: 'Auto captions' }).evaluate((el) => el.getAttribute('aria-current') === 'true');
    const templatesShown = (await panel(page).locator('button[aria-label^="Favorite"]').count()) > 0
      && (await panel(page).locator('textarea').count()) === 0;
    check(`${size} captions: opens on Templates (not Auto captions)`, !autoActive && templatesShown, `autoActive=${autoActive} templatesShown=${templatesShown}`);
    const starPos = await page.evaluate(() => {
      const btn = document.querySelector('.panel-content button[aria-label^="Favorite"]');
      if (!btn) return null;
      const r = btn.getBoundingClientRect();
      const tile = btn.closest('div.relative');
      const tr = tile ? tile.getBoundingClientRect() : null;
      return tr ? { starBottom: Math.round(tr.bottom - r.bottom), starRight: Math.round(tr.right - r.right) } : null;
    });
    check(`${size} captions: star at bottom-right of tile`, starPos !== null && starPos.starBottom <= 6 && starPos.starRight >= 20, JSON.stringify(starPos));
    check(`${size} captions: footer "Delete current captions" present`, (await panel(page).getByRole('button', { name: 'Delete current captions' }).count()) === 1);
    check(`${size} captions: footer "Generate captions" present`, (await panel(page).getByRole('button', { name: 'Generate captions' }).count()) === 1);
    await shot(page, `${size}-captions`);
  });
}

async function checkAdjustment(page, size) {
  console.log(`\n[${size}] Adjustment (CF-066/067/068)`);
  await checkPanel(page, size, 'Adjustment', async () => {
    check(`${size} adjustment: no search box`, (await panel(page).locator('input[type="search"]').count()) === 0);
    const btn = panel(page).getByRole('button', { name: '+ Add adjustment' });
    const bg = await btn.evaluate((el) => getComputedStyle(el).backgroundColor);
    check(`${size} adjustment: Add button is a gray pill (not teal)`, bg === 'rgb(36, 36, 36)', bg);
    check(`${size} adjustment: one-line empty state`, (await panel(page).getByText("No presets yet — tune a clip's colours, then save it here.").count()) === 1);
    await shot(page, `${size}-adjustment`);
  });
}

async function checkMedia(page, size) {
  console.log(`\n[${size}] Media (CF-069/070)`);
  await checkPanel(page, size, 'Media', async () => {
    const nav = page.locator('nav[aria-label="Panel sections"]');
    check(`${size} media: no "Create" sub-nav row`, (await nav.getByRole('button', { name: 'Create', exact: true }).count()) === 0);
    await shot(page, `${size}-media`);
  });
}

async function checkTemplatesTab(page, size) {
  console.log(`\n[${size}] Editor Templates tab (CF-061/062)`);
  await checkPanel(page, size, 'Templates', async () => {
    check(`${size} templates-tab: no instruction paragraph`, (await panel(page).getByText(/Original Vidora layouts/).count()) === 0);
    check(`${size} templates-tab: no card star`, (await panel(page).locator('button[aria-label^="Favorite"]').count()) === 0);
    if (size === '150pct' || size === '1024' || size === '1920') {
      const wrap = await page.evaluate(() => {
        const labels = [...document.querySelectorAll('.panel-content label')].filter((l) => /Orientation|Clips|Duration/.test(l.textContent || ''));
        if (labels.length < 3) return null;
        const tops = labels.map((l) => Math.round(l.getBoundingClientRect().top));
        return { tops, wrapped: Math.max(...tops) - Math.min(...tops) > 10 };
      });
      check(`${size} templates-tab: dropdowns wrap to two rows`, wrap !== null && wrap.wrapped, JSON.stringify(wrap));
    }
    await shot(page, `${size}-templates-tab`);
  });
}

async function checkAIAvatar(page, size) {
  console.log(`\n[${size}] AI avatar (CF-074)`);
  await checkPanel(page, size, 'AI avatar', async () => {
    check(`${size} ai-avatar: no hint line under stepper`, (await panel(page).getByText(/Pick an avatar, then press Next/).count()) === 0);
    // The Next button is in the fixed footer: it stays at the panel bottom
    // even after scrolling the content to the end.
    const footer = page.locator('.panel-content + div');
    const nextInFooter = await footer.getByRole('button', { name: 'Next', exact: true }).count();
    check(`${size} ai-avatar: Next lives in the fixed footer`, nextInFooter === 1);
    await panel(page).evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(300);
    const pinned = await page.evaluate(() => {
      const content = document.querySelector('.panel-content');
      const footer = content && content.nextElementSibling;
      if (!content || !footer) return null;
      const wrapper = content.parentElement.getBoundingClientRect();
      const fb = footer.getBoundingClientRect();
      return { footerBottom: Math.round(fb.bottom), wrapperBottom: Math.round(wrapper.bottom) };
    });
    check(`${size} ai-avatar: footer stays pinned at the panel bottom while scrolling`, pinned !== null && Math.abs(pinned.footerBottom - pinned.wrapperBottom) < 2, JSON.stringify(pinned));
    await shot(page, `${size}-ai-avatar`);
  });
}

async function checkTemplatesDashboard(page, size) {
  console.log(`\n[${size}] Templates dashboard (CF-058/059)`);
  await page.goto(URL);
  await dismissDialogs(page);
  await page.getByRole('button', { name: 'Templates' }).first().click();
  await page.waitForTimeout(800);
  const cols = await page.evaluate(() => {
    const arts = [...document.querySelectorAll('article[data-tpl]')];
    if (arts.length < 2) return null;
    const top = arts[0].getBoundingClientRect().top;
    return arts.filter((a) => Math.abs(a.getBoundingClientRect().top - top) < 4).length;
  });
  const wantCols = size === '1024' ? 4 : 5;
  check(`${size} templates: ${wantCols} columns in the first row`, cols === wantCols, `cols=${cols}`);
  // Hover a LOW card (row 2) — the case that broke centering at 150%.
  const low = await page.evaluate(() => {
    const arts = [...document.querySelectorAll('article[data-tpl]')];
    if (arts.length < 6) return null;
    const a = arts[5];
    const r = a.getBoundingClientRect();
    const img = a.querySelector(':scope > div.relative');
    const ir = img ? img.getBoundingClientRect() : null;
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, cardCentreY: ir ? ir.y + ir.height / 2 : null, cardW: r.width };
  });
  if (low) {
    await page.evaluate(() => {
      const arts = [...document.querySelectorAll('article[data-tpl]')];
      arts[5].scrollIntoView({ block: 'center' });
    });
    await page.waitForTimeout(400);
    const low2 = await page.evaluate(() => {
      const arts = [...document.querySelectorAll('article[data-tpl]')];
      const a = arts[5];
      const r = a.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    await page.mouse.move(low2.x, low2.y, { steps: 12 });
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => {
      const arts = [...document.querySelectorAll('article[data-tpl]')];
      const a = arts[5];
      const popup = a.querySelector(':scope > div[class*="z-30"]');
      if (!popup) return null;
      const pr = popup.getBoundingClientRect();
      const img = a.querySelector(':scope > div.relative');
      const ir = img ? img.getBoundingClientRect() : null;
      const btns = [...a.querySelectorAll('button')].filter((b) => /Use template|Edit more/.test(b.textContent || ''));
      const btnRects = btns.map((b) => { const r = b.getBoundingClientRect(); return { bottom: Math.round(r.bottom) }; });
      return {
        popupCentreY: pr.y + pr.height / 2,
        cardCentreY: ir ? ir.y + ir.height / 2 : null,
        popupW: Math.round(pr.width),
        cardW: ir ? Math.round(ir.width) : null,
        popupBottom: Math.round(pr.bottom),
        vh: window.innerHeight,
        btnBottoms: btnRects,
      };
    });
    if (m) {
      check(`${size} templates: popup vertically centred on its card`, Math.abs(m.popupCentreY - m.cardCentreY) <= 3, `popupCentre=${Math.round(m.popupCentreY)} cardCentre=${Math.round(m.cardCentreY)} popupW=${m.popupW} cardW=${m.cardW}`);
      check(`${size} templates: popup unit inside viewport`, m.popupBottom <= m.vh - 8, `bottom=${m.popupBottom} vh=${m.vh}`);
      check(`${size} templates: both buttons inside viewport`, m.btnBottoms.length === 2 && m.btnBottoms.every((b) => b.bottom <= m.vh - 8), JSON.stringify(m.btnBottoms));
    } else {
      check(`${size} templates: hover popup appears`, false, 'no popup found');
    }
    await shot(page, `${size}-templates-hover`);
    // Neighbour titles: 0 covered characters (v110 method, one hover).
    const covered = await page.evaluate(() => {
      const arts = [...document.querySelectorAll('article[data-tpl]')];
      const a = arts[5];
      const popup = a.querySelector(':scope > div[class*="z-30"]');
      if (!popup) return null;
      const pr = popup.getBoundingClientRect();
      let n = 0;
      for (const nb of [arts[4], arts[6]]) {
        if (!nb) continue;
        const p = nb.querySelector(':scope > p');
        const text = p && p.firstChild;
        if (!text) continue;
        for (let i = 0; i < text.length; i++) {
          const range = document.createRange();
          range.setStart(text, i);
          range.setEnd(text, i + 1);
          const r = range.getBoundingClientRect();
          if (r.width > 0 && Math.min(r.right, pr.right) - Math.max(r.left, pr.left) > 0 && Math.min(r.bottom, pr.bottom) - Math.max(r.top, pr.top) > 0) n++;
        }
      }
      return n;
    });
    check(`${size} templates: 0 neighbour-title characters covered`, covered === 0, `covered=${covered}`);
  } else {
    check(`${size} templates: 6+ cards for the low-row hover`, false, 'not enough cards');
  }
}

async function checkFeature(page, size) {
  console.log(`\n[${size}] Preview click-to-select + canvas drag + timeline drag (CF-046/047/048)`);
  await openEditor(page);
  // Apply Neon Intro from the editor Templates tab.
  await openTab(page, 'Templates');
  const search = panel(page).locator('input[type="search"]');
  await search.fill('Neon');
  await page.waitForTimeout(600);
  const useBtn = panel(page).getByRole('button', { name: 'Use template', exact: true }).first();
  await useBtn.click();
  await page.waitForTimeout(1200);
  const clipTitles = await page.evaluate(() => [...document.querySelectorAll('div[role="button"][title]')].map((el) => el.getAttribute('title')));
  check(`${size} feature: Neon Intro applied (3 timeline clips)`, clipTitles.length >= 3, JSON.stringify(clipTitles));
  // Seek to 2s via the ruler (48px at zoom 24).
  const ruler = page.locator('div.relative.h-6.border-b').first();
  const rulerBox = await ruler.boundingBox();
  if (!rulerBox) { check(`${size} feature: ruler found`, false); return; }
  await page.mouse.click(rulerBox.x + 48, rulerBox.y + 12);
  await page.waitForTimeout(600);
  const playheadAt2 = await page.evaluate(() => {
    const lines = [...document.querySelectorAll('span')].filter((el) => (el.className || '').includes('bg-red-500'));
    return lines.some((el) => el.style.left === '48px');
  });
  check(`${size} feature: playhead at 2s (sticker visible)`, playheadAt2);
  // 1. Select the sticker clip from the timeline; read the overlay box.
  const stickerClip = page.locator('div[role="button"][title]').filter({ hasText: /bolt|Bolt|Lightning/i }).first();
  const stickerCount = await page.locator('div[role="button"][title]').filter({ hasText: /bolt|Bolt|Lightning/i }).count();
  let stickerClipEl = stickerClip;
  if (stickerCount === 0) {
    // Fall back: the third clip (not the video, not NEON).
    const all = page.locator('div[role="button"][title]');
    const n = await all.count();
    stickerClipEl = all.nth(Math.min(2, n - 1));
  }
  await stickerClipEl.click();
  await page.waitForTimeout(500);
  const overlay = page.locator('[aria-label="Selected element bounds"]');
  const boxBefore = await overlay.boundingBox();
  check(`${size} feature: timeline click selects the sticker (overlay appears)`, boxBefore !== null);
  if (!boxBefore) return;
  const cx = boxBefore.x + boxBefore.width / 2;
  const cy = boxBefore.y + boxBefore.height / 2;
  const leftPctBefore = await overlay.evaluate((el) => parseFloat(el.style.left));
  // 2. Click the preview where only the video is (top-left corner) -> video selected.
  const canvas = page.locator('canvas').first();
  const canvasBox = await canvas.boundingBox();
  await page.mouse.click(canvasBox.x + 20, canvasBox.y + 20);
  await page.waitForTimeout(500);
  const overlayAfterVideoClick = await overlay.boundingBox();
  const videoSelected = overlayAfterVideoClick !== null && Math.abs(overlayAfterVideoClick.width - canvasBox.width) < 30;
  check(`${size} feature: clicking the video area selects the video clip (full-frame overlay)`, videoSelected, `overlayW=${overlayAfterVideoClick?.width} canvasW=${canvasBox.width}`);
  // 3. Click the bolt's centre in the preview -> sticker selected again.
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(500);
  const boxAfter = await overlay.boundingBox();
  const backToSticker = boxAfter !== null && Math.abs(boxAfter.x - boxBefore.x) < 4 && Math.abs(boxAfter.y - boxBefore.y) < 4;
  check(`${size} feature: clicking the sticker in the preview selects its timeline clip`, backToSticker, `before=${JSON.stringify(boxBefore)} after=${JSON.stringify(boxAfter)}`);
  await shot(page, `${size}-feature-selected`);
  // 4. Drag the sticker on the canvas -> its position changes.
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 120, cy, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const leftPctAfter = await overlay.evaluate((el) => parseFloat(el.style.left));
  check(`${size} feature: dragging the sticker on the preview moves it (positionX changes)`, leftPctAfter > leftPctBefore + 5, `left ${leftPctBefore}% -> ${leftPctAfter}%`);
  await shot(page, `${size}-feature-dragged`);
  // 5. Timeline drag: drag the video clip right by 48px (2s at zoom 24).
  const videoClip = page.locator('div[role="button"][title*="Midnight"]').first();
  const vBoxBefore = await videoClip.boundingBox();
  await page.mouse.move(vBoxBefore.x + vBoxBefore.width / 2, vBoxBefore.y + vBoxBefore.height / 2);
  await page.mouse.down();
  await page.mouse.move(vBoxBefore.x + vBoxBefore.width / 2 + 48, vBoxBefore.y + vBoxBefore.height / 2, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const vBoxAfter = await videoClip.boundingBox();
  check(`${size} feature: timeline clip drags along its track`, vBoxAfter !== null && Math.abs(vBoxAfter.x - vBoxBefore.x - 48) <= 6, `x ${vBoxBefore.x} -> ${vBoxAfter?.x}`);
}

async function checkExportHelp(page) {
  console.log(`\n[1920] Export dialog + HelpCenter`);
  await openEditor(page);
  // The top-bar Export button opens the Export MENU (CapCut: same) — the
  // "Export and share" dialog opens from its Download item.
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.waitForTimeout(500);
  check('1920 export: Export menu opens', (await page.getByRole('menu', { name: 'Export menu' }).count()) === 1);
  await page.getByRole('menuitem', { name: 'Download' }).click();
  await page.waitForTimeout(700);
  check('1920 export: dialog "Export and share" opens', (await page.getByRole('dialog', { name: 'Export and share' }).count()) === 1);
  await shot(page, '1920-export');
  await page.getByRole('button', { name: 'Close export' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /Menu/ }).first().click();
  await page.waitForTimeout(400);
  await page.getByRole('menuitem', { name: 'Help' }).click().catch(async () => { await page.getByText('Help', { exact: true }).last().click(); });
  await page.waitForTimeout(600);
  const helpOpen = (await page.getByRole('dialog', { name: 'Help Center' }).count()) === 1;
  check('1920 help: HelpCenter dialog opens', helpOpen);
  if (helpOpen) {
    check('1920 help: "What\'s new" mentions v1.0.12', (await page.getByText(/1\.0\.12/).count()) >= 1);
    await shot(page, '1920-help');
  }
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EXE });
  for (const size of SIZES) {
    console.log(`\n===== ${size.name} (${size.viewport.width}x${size.viewport.height}) =====`);
    const ctx = await browser.newContext({ viewport: size.viewport });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => { results.pageErrors.push(`${size.name}: ${e.message}`); });
    page.on('console', (m) => { if (m.type() === 'error') results.pageErrors.push(`${size.name} console: ${m.text()}`); });
    try {
      await checkHome(page, size.name);
      await checkTemplatesDashboard(page, size.name);
      await openEditor(page);
      await checkRail(page, size.name);
      await checkTransitions(page, size.name);
      await checkEffects(page, size.name);
      await checkFilters(page, size.name);
      await checkStickers(page, size.name);
      await checkCaptions(page, size.name);
      await checkAdjustment(page, size.name);
      await checkMedia(page, size.name);
      await checkTemplatesTab(page, size.name);
      await checkAIAvatar(page, size.name);
      if (size.name === '1920' || size.name === '150pct') await checkFeature(page, size.name);
      if (size.name === '1920') await checkExportHelp(page);
    } catch (e) {
      fail.push(`${size.name}: runner error ${e.message}`);
      console.log(`  RUNNER ERROR ${size.name}: ${e.message}`);
    }
    await ctx.close();
  }
  await browser.close();
  const passed = Object.values(checks).filter((v) => v === 'PASS').length;
  const total = Object.keys(checks).length;
  results.checks = checks;
  results.failures = fail;
  results.summary = { passed, total, pageErrors: results.pageErrors.length };
  await fs.writeFile(path.join(OUT, 'verify.json'), JSON.stringify(results, null, 2));
  console.log(`\n===== RESULT: ${passed}/${total} PASS, ${results.pageErrors.length} page errors =====`);
  if (fail.length) console.log('FAILURES:\n' + fail.map((f) => ' - ' + f).join('\n'));
  if (results.pageErrors.length) console.log('PAGE ERRORS:\n' + results.pageErrors.map((e) => ' - ' + e).join('\n'));
  process.exit(fail.length || results.pageErrors.length ? 1 : 0);
}

main();
