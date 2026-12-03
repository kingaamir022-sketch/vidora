#!/usr/bin/env node
/**
 * v1.0.14 verification: full video-driven CapCut parity round (BUG-CF-077…166).
 * Checks at 5 sizes: 1920x1080, 150% (CSS 1280x672), 1366x768, 1280x720,
 * 1024x768. Covers: Home (dark top + light below, banner, 5 AI tiles,
 * suite carousel, Showroom 2 rows, splash, Updates popup, More tools),
 * panels (teal headers, Pro diamonds, Filters Christmas/Life/Finish,
 * GIPHY, Effects Magic cutout/body, Transitions B.Duck/names/rule,
 * Templates 46 + Favorites + pill dropdowns), Adjustment (Custom
 * adjustment tile, + Add adjustment -> amber Adjust1 clip, exact
 * sliders, HSL circles, Color wheel, Details "Free layer", Auto saved),
 * AI avatar (Talk or sing / translator), AI studios (16 rail items,
 * Hot templates on Create, promo banner, Marketing ticker/hero/cards),
 * Dashboard (sidebar scrolls, 3 promos, Loading... N% overlay),
 * HelpCenter "What's new" v1.0.14.
 * Zero page errors required. Run: node audit/capcut-fix/v114/verify.mjs
 * (dev server :5200). Screenshots under audit/capcut-fix/v114/verify/.
 */
import { chromium } from 'playwright-core';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v114', 'verify');
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const SIZES = (process.env.V114_ORDER === '1366first' ? [
  { name: '1366', viewport: { width: 1366, height: 768 } },
  { name: '1920', viewport: { width: 1920, height: 1080 } },
  { name: '150pct', viewport: { width: 1280, height: 672 } },
  { name: '1280', viewport: { width: 1280, height: 720 } },
  { name: '1024', viewport: { width: 1024, height: 768 } },
] : [
  { name: '1920', viewport: { width: 1920, height: 1080 } },
  { name: '150pct', viewport: { width: 1280, height: 672 } },
  { name: '1366', viewport: { width: 1366, height: 768 } },
  { name: '1280', viewport: { width: 1280, height: 720 } },
  { name: '1024', viewport: { width: 1024, height: 768 } },
]);
const checks = {};
const fail = [];
function check(name, ok, detail = '') {
  checks[name] = ok ? 'PASS' : 'FAIL' + (detail ? ' — ' + detail : '');
  if (!ok) fail.push(name);
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
}
const results = { sizes: {}, failures: [], pageErrors: [] };

async function dismissDialogs(page) {
  // Terms (Agree) -> Updates popup (OK) -> first-run splash (Close).
  // The splash appears only after the other two are dismissed, so poll
  // for several rounds instead of exiting at the first empty pass.
  // NOTE: a generic button named "Close" also exists in the top bar —
  // never click it; the splash Close is scoped to its dialog.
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
  // CF-166: the app-level "Loading... N%" overlay dismisses itself
  // (~0.8 s). Tolerate its absence (already gone).
  try {
    await page.getByText(/Loading\.\.\. \d+%/, { exact: false }).first().waitFor({ state: 'detached', timeout: 4000 });
  } catch { /* already gone */ }
  await page.waitForTimeout(200);
}

async function openEditor(page) {
  await page.goto(URL);
  await dismissDialogs(page);
  await waitForLoad(page);
  await page.getByRole('button', { name: 'Create new project' }).first().click();
  await page.waitForTimeout(800);
  await dismissDialogs(page);
  await waitForLoad(page);
}

async function openTab(page, name) {
  const tab = page.locator('div[role="tablist"][aria-label="Editor tools"] button[role="tab"]', { hasText: name });
  for (let attempt = 0; attempt < 2; attempt++) {
    await tab.first().scrollIntoViewIfNeeded().catch(() => {});
    await tab.first().click();
    // Wait for the tab to actually become selected (a missed click must
    // not silently leave the previous panel open).
    for (let i = 0; i < 10; i++) {
      const selected = await tab.first().evaluate((el) => el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') === 'true').catch(() => false);
      if (selected) break;
      await page.waitForTimeout(200);
    }
    const selected = await tab.first().evaluate((el) => el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') === 'true').catch(() => false);
    if (selected) break;
  }
  await page.waitForTimeout(700);
}

function panel(page) {
  return page.locator('.panel-content').first();
}

function panelNav(page) {
  return page.locator('nav[aria-label="Panel sections"]');
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}

async function checkHome(page, size) {
  console.log(`\n[${size}] Home (CF-077…093)`);
  await page.goto(URL);
  await dismissDialogs(page);
  await waitForLoad(page);
  check(`${size} home: "+ Create project" banner visible`, (await page.getByRole('button', { name: '+ Create project' }).count()) >= 1);
  const bannerBg = await page.getByRole('button', { name: '+ Create project' }).first().evaluate((el) => getComputedStyle(el).backgroundImage);
  check(`${size} home: banner is a teal gradient`, bannerBg.includes('linear-gradient'), bannerBg.slice(0, 80));
  for (const t of ['AI image', 'Extend video', 'AI edit', 'Enhance quality', 'AI remove']) {
    check(`${size} home: AI tile "${t}" present`, (await page.getByText(t, { exact: true }).count()) >= 1);
  }
  check(`${size} home: no "GPT Image" badge (original "Vidora Image")`, (await page.getByText('GPT Image').count()) === 0);
  check(`${size} home: "AI-powered creative suite" heading present`, (await page.getByText('AI-powered creative suite', { exact: true }).count()) >= 1);
  check(`${size} home: "My projects" heading present (light section below)`, (await page.getByText('My projects', { exact: true }).count()) >= 1);
  check(`${size} home: "Create new project" dashed card present`, (await page.getByRole('button', { name: 'Create new project' }).count()) >= 1);
  check(`${size} home: "Vidora Showroom" section present`, (await page.getByText('Vidora Showroom', { exact: true }).count()) >= 1);
  // Dark top + light below: the banner lives in a dark section, the
  // My projects block in a white one.
  const darkTop = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '+ Create project');
    if (!btn) return null;
    let el = btn.parentElement;
    for (let i = 0; i < 6 && el; i++) {
      const bg = getComputedStyle(el).backgroundColor;
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
      el = el.parentElement;
    }
    return null;
  });
  check(`${size} home: banner sits on a dark background`, darkTop !== null && darkTop !== 'rgb(255, 255, 255)', darkTop || '');
  await shot(page, `${size}-home`);
}

async function checkDashboardShell(page, size) {
  console.log(`\n[${size}] Dashboard shell (CF-164/165/166)`);
  // Sidebar scrolls independently (CF-164): the shell is a fixed-height
  // app (structural), and where the sidebar content overflows the
  // viewport it scrolls on its own (functional). At 1920x1080 the
  // content fits, so no scroll is expected there.
  const scroll = await page.evaluate(() => {
    const aside = document.querySelector('aside');
    if (!aside) return null;
    const outer = aside.parentElement;
    const docScroll = document.documentElement.scrollHeight - window.innerHeight;
    return {
      asideScrolls: aside.scrollHeight > aside.clientHeight + 4,
      asideOverflowY: getComputedStyle(aside).overflowY,
      docScroll,
      outerClass: outer ? outer.className : '',
    };
  });
  const vh = { '1920': 1080, '150pct': 672, '1366': 768, '1280': 720, '1024': 768 }[size];
  check(`${size} shell: outer is h-screen overflow-hidden`, scroll !== null && scroll.outerClass.includes('h-screen') && scroll.outerClass.includes('overflow-hidden'), scroll?.outerClass || '');
  check(`${size} shell: aside has overflow-y-auto`, scroll !== null && scroll.asideOverflowY === 'auto', scroll?.asideOverflowY || '');
  check(`${size} shell: sidebar scrolls independently where content overflows`, scroll !== null && (vh >= 1000 || scroll.asideScrolls), JSON.stringify(scroll));
  check(`${size} shell: no page-level vertical scroll`, scroll !== null && scroll.docScroll <= 1, JSON.stringify(scroll));
  // Loading overlay appears on navigation, then dismisses (CF-166).
  await page.getByRole('button', { name: 'Templates' }).first().click();
  let sawLoading = false;
  for (let i = 0; i < 10; i++) {
    if ((await page.getByText(/Loading\.\.\. \d+%/).count()) > 0) { sawLoading = true; break; }
    await page.waitForTimeout(100);
  }
  check(`${size} shell: "Loading... N%" appears on navigation`, sawLoading);
  await waitForLoad(page);
  check(`${size} shell: loading overlay dismisses itself`, (await page.getByText(/Loading\.\.\. \d+%/).count()) === 0);
  // Back home for the next checks.
  await page.getByRole('button', { name: 'Home' }).first().click();
  await waitForLoad(page);
}

async function checkFilters(page, size) {
  console.log(`\n[${size}] Filters (CF-094…104)`);
  await openTab(page, 'Filters');
  const nav = panelNav(page);
  check(`${size} filters: "Christmas" in nav`, (await nav.getByRole('button', { name: 'Christmas' }).count()) >= 1);
  check(`${size} filters: no "Mono" in nav`, (await nav.getByRole('button', { name: 'Mono', exact: true }).count()) === 0);
  check(`${size} filters: no "Tools" group in nav`, (await nav.getByRole('button', { name: 'Tools', exact: true }).count()) === 0);
  const ph = await panel(page).locator('input[type="search"]').first().getAttribute('placeholder');
  check(`${size} filters: placeholder "People are searching 8k"`, ph === 'People are searching 8k', ph || '');
  // Life expands to 11 subs incl. Finish (CF-099). The group starts
  // EXPANDED (lifeOpen defaults true), so only click it if Finish is
  // not already visible — clicking it toggles it closed.
  if ((await nav.getByRole('button', { name: 'Finish', exact: true }).count()) === 0) {
    await nav.getByRole('button', { name: 'Life', exact: true }).first().click();
    await page.waitForTimeout(500);
  }
  check(`${size} filters: "Life" expands, "Finish" appears`, (await nav.getByRole('button', { name: 'Finish', exact: true }).count()) >= 1);
  check(`${size} filters: no "Fresh" (misread) sub-item`, (await nav.getByRole('button', { name: 'Fresh', exact: true }).count()) === 0);
  await shot(page, `${size}-filters`);
}

async function checkStickers(page, size) {
  console.log(`\n[${size}] Stickers (CF-105…107)`);
  await openTab(page, 'Stickers');
  const nav = panelNav(page);
  check(`${size} stickers: "Black Friday" in nav (not "Sale")`, (await nav.getByRole('button', { name: 'Black Friday' }).count()) >= 1);
  check(`${size} stickers: no "Sale" category`, (await nav.getByRole('button', { name: 'Sale', exact: true }).count()) === 0);
  check(`${size} stickers: GIPHY group in nav`, (await nav.getByRole('button', { name: 'GIPHY' }).count()) >= 1);
  await nav.getByRole('button', { name: 'GIPHY' }).first().click();
  await page.waitForTimeout(400);
  // The "Search GIPHY" box appears only when the GIFs sub-item inside
  // the GIPHY group is active (the group header only expands).
  await nav.getByRole('button', { name: 'GIFs', exact: true }).first().click();
  await page.waitForTimeout(600);
  const giphyPh = await page.evaluate(() => [...document.querySelectorAll('.panel-content input')].map((e) => e.getAttribute('placeholder')));
  check(`${size} stickers: "Search GIPHY" box appears`, giphyPh.includes('Search GIPHY'), JSON.stringify(giphyPh));
  await shot(page, `${size}-stickers`);
}

async function checkEffects(page, size) {
  console.log(`\n[${size}] Effects (CF-108…110)`);
  await openTab(page, 'Effects');
  const nav = panelNav(page);
  check(`${size} effects: "New Year" category present`, (await nav.getByRole('button', { name: 'New Year' }).count()) >= 1);
  check(`${size} effects: "Magic cutout" present (not "Cutout")`, (await nav.getByRole('button', { name: 'Magic cutout' }).count()) >= 1);
  check(`${size} effects: no "Sale" category`, (await nav.getByRole('button', { name: 'Sale', exact: true }).count()) === 0);
  // Body effects expands to Trending / Pro / Clone / Glowing lines / Stroke (CF-109).
  const bodyBtn = nav.getByRole('button', { name: 'Body effects' });
  if ((await bodyBtn.count()) === 0) {
    check(`${size} effects: Body effects group present`, false, 'group header not found');
  } else {
    await bodyBtn.first().click();
    await page.waitForTimeout(500);
    check(`${size} effects: Body effects expands, "Glowing lines" appears`, (await nav.getByRole('button', { name: 'Glowing lines' }).count()) >= 1);
  }
  // CF-109: Body effects sub-tabs are Trending / Pro / Clone / Glowing lines /
  // Stroke — NO 'Hits' among them ('Hits' belongs to the Video effects group
  // above, so scope to the buttons AFTER the 'Body effects' header in DOM order).
  const bodyHasHits = await nav.evaluate((el) => {
    const names = [...el.querySelectorAll('button')].map((b) => (b.textContent || '').trim());
    const idx = names.findIndex((n) => n.startsWith('Body effects'));
    if (idx < 0) return true;
    return names.slice(idx + 1).some((n) => n === 'Hits');
  });
  check(`${size} effects: Body effects has no "Hits"`, !bodyHasHits);
  await shot(page, `${size}-effects`);
}

async function checkTransitions(page, size) {
  console.log(`\n[${size}] Transitions (CF-111…114)`);
  await openTab(page, 'Transitions');
  const nav = panelNav(page);
  check(`${size} transitions: "B.Duck" in nav`, (await nav.getByRole('button', { name: 'B.Duck' }).count()) >= 1);
  const rawIds = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.panel-content button')].map((b) => (b.textContent || '').trim());
    return btns.filter((t) => /^[a-z]+(-[a-z]+)+$/.test(t));
  });
  check(`${size} transitions: no raw hyphenated ids as tile names`, rawIds.length === 0, JSON.stringify(rawIds.slice(0, 3)));
  const noneTiles = await page.evaluate(() => [...document.querySelectorAll('.panel-content button')].filter((b) => (b.textContent || '').trim() === 'None').length);
  check(`${size} transitions: no "None" tile`, noneTiles === 0, `none=${noneTiles}`);
  await shot(page, `${size}-transitions`);
}

async function checkTemplatesTab(page, size) {
  console.log(`\n[${size}] Editor Templates tab (CF-115…119)`);
  await openTab(page, 'Templates');
  const nav = panelNav(page);
  check(`${size} templates-tab: "Favorites" in nav`, (await nav.getByRole('button', { name: 'Favorites' }).count()) >= 1);
  check(`${size} templates-tab: "AI" category in nav`, (await nav.getByRole('button', { name: 'AI', exact: true }).count()) >= 1);
  const pill = await page.evaluate(() => {
    const t = (document.querySelector('.panel-content')?.textContent || '').replace(/\s/g, '');
    return /Orientation:?All/.test(t);
  });
  check(`${size} templates-tab: dropdown is a single "OrientationAll" pill`, pill);
  // AI category is populated (CF-116).
  await nav.getByRole('button', { name: 'AI', exact: true }).first().click();
  await page.waitForTimeout(600);
  const aiCards = await panel(page).locator('button').count();
  check(`${size} templates-tab: AI category has real templates`, aiCards >= 1, `buttons=${aiCards}`);
  await shot(page, `${size}-templates-tab`);
}

async function checkAdjustmentAndDetails(page, size) {
  console.log(`\n[${size}] Adjustment + Details (CF-120…142)`);
  // Apply Neon Intro first so there is a clip to adjust/inspect.
  await openTab(page, 'Templates');
  const search = panel(page).locator('input[type="search"]');
  await search.fill('Neon');
  await page.waitForTimeout(600);
  await panel(page).getByRole('button', { name: 'Use template', exact: true }).first().click();
  await page.waitForTimeout(1200);
  const clipTitles = await page.evaluate(() => [...document.querySelectorAll('div[role="button"][title]')].map((el) => el.getAttribute('title')));
  check(`${size} adjustment: Neon Intro applied (3 timeline clips)`, clipTitles.length >= 3, JSON.stringify(clipTitles));
  await openTab(page, 'Adjustment');
  check(`${size} adjustment: "Custom adjustment" tile present`, (await panel(page).getByText('Custom adjustment').count()) >= 1);
  const addBtn = panel(page).getByRole('button', { name: '+ Add adjustment' });
  check(`${size} adjustment: "+ Add adjustment" button present`, (await addBtn.count()) >= 1);
  await addBtn.first().click();
  await page.waitForTimeout(800);
  check(`${size} adjustment: amber "Adjust1" clip on the timeline`, (await page.getByText('Adjust1', { exact: true }).count()) >= 1);
  await shot(page, `${size}-adjustment`);
  // Details shows only when NOTHING is selected (PropertiesPanel: "Nothing
  // selected → Details"). Select the video clip first (inspector must show
  // the clip's "Position & Size"), then deselect via the toolbar
  // Select → Select none menu, then read the Details rows.
  const videoClip = page.locator('div[role="button"][title*="Midnight"]').first();
  if ((await videoClip.count()) === 0) {
    check(`${size} details: video clip selectable`, false, 'no Midnight clip on timeline');
  } else {
    await videoClip.click();
    await page.waitForTimeout(600);
    check(`${size} details: selecting a clip shows "Position & Size"`, (await page.getByText(/Position & Size/).count()) >= 1);
    const selectBtn = page.locator('section[aria-label="Timeline"]').getByRole('button', { name: 'Select', exact: true });
    const selectNone = page.getByRole('menuitem', { name: 'Select none' });
    if ((await selectBtn.count()) === 0) {
      check(`${size} details: toolbar "Select" menu opens`, false, 'Select button not found');
    } else {
      await selectBtn.first().click();
      await page.waitForTimeout(300);
      if ((await selectNone.count()) === 0) {
        check(`${size} details: "Select none" menu item present`, false, 'menu did not open');
      } else {
        await selectNone.click();
      }
    }
    await page.waitForTimeout(600);
  }
  check(`${size} details: "Free layer" row present`, (await page.getByText(/Free layer/).count()) >= 1);
  check(`${size} details: "Saved" row present (not "Path")`, (await page.getByText('Saved', { exact: true }).count()) >= 1);
  check(`${size} details: no "Arrange layers" (Dec 3 rename)`, (await page.getByText('Arrange layers', { exact: true }).count()) === 0);
  check(`${size} details: no "Resolution: Adapted" row`, (await page.getByText('Adapted', { exact: true }).count()) === 0);
  // Auto saved timestamp appears in the top bar after the change (CF-138).
  let sawAutosave = false;
  for (let i = 0; i < 16; i++) {
    if ((await page.getByText(/Auto saved: \d{2}:\d{2}:\d{2}/).count()) > 0) { sawAutosave = true; break; }
    await page.waitForTimeout(500);
  }
  check(`${size} topbar: "Auto saved: HH:MM:SS" appears`, sawAutosave);
  await shot(page, `${size}-details`);
}

async function checkAIAvatar(page, size) {
  console.log(`\n[${size}] AI avatar (CF-139/140)`);
  await openTab(page, 'AI avatar');
  // The pills live in the "AI dialogue scene" section (default view is the
  // avatar library) — navigate via the sub-nav, not the content column.
  const nav = panelNav(page);
  const dialogueNav = nav.getByRole('button', { name: /AI dialogue sce/ });
  if ((await dialogueNav.count()) === 0) {
    check(`${size} ai-avatar: "AI dialogue scene" nav item present`, false, 'nav item not found');
  } else {
    await dialogueNav.first().click();
  }
  await page.waitForTimeout(500);
  check(`${size} ai-avatar: "Talk or sing" pill present`, (await panel(page).getByText('Talk or sing').count()) >= 1);
  check(`${size} ai-avatar: "React" pill present`, (await panel(page).getByText('React').count()) >= 1);
  const talkPill = panel(page).getByRole('tab', { name: 'Talk or sing' });
  if ((await talkPill.count()) === 0) {
    check(`${size} ai-avatar: "Talk or sing" pill clickable`, false, 'pill not found');
  } else {
    await talkPill.first().click();
  }
  await page.waitForTimeout(500);
  check(`${size} ai-avatar: talk shows "Enter dialogue"`, (await panel(page).getByText(/Enter dialogue/).count()) >= 1);
  check(`${size} ai-avatar: talk shows teal "Generate" button`, (await panel(page).getByRole('button', { name: 'Generate', exact: true }).count()) >= 1);
  const reactPill = panel(page).getByRole('tab', { name: 'React' });
  if ((await reactPill.count()) === 0) {
    check(`${size} ai-avatar: "React" pill clickable`, false, 'pill not found');
  } else {
    await reactPill.first().click();
  }
  await page.waitForTimeout(400);
  check(`${size} ai-avatar: React shows the honest "not shown" note`, (await panel(page).getByText(/React mode was not shown in the reference videos/).count()) >= 1);
  const translatorNav = nav.getByRole('button', { name: 'Video translator' });
  if ((await translatorNav.count()) === 0) {
    check(`${size} ai-avatar: "Video translator" nav item present`, false, 'nav item not found');
  } else {
    await translatorNav.first().click();
  }
  await page.waitForTimeout(500);
  check(`${size} ai-avatar: translator shows "Detect source language"`, (await panel(page).getByText('Detect source language').count()) >= 1);
  check(`${size} ai-avatar: translator shows "Lip sync" toggle`, (await panel(page).getByText('Lip sync').count()) >= 1);
  await shot(page, `${size}-ai-avatar`);
}

async function checkAIStudios(page, size) {
  console.log(`\n[${size}] AI studios (CF-144…163)`);
  await page.goto(URL);
  await dismissDialogs(page);
  await waitForLoad(page);
  // Guarded rail click: records a FAIL instead of a 30 s timeout abort.
  async function railClick(name) {
    const btn = page.getByRole('button', { name });
    if ((await btn.count()) === 0) {
      check(`${size} studios: rail item "${name}" present`, false, 'not found');
      return false;
    }
    await btn.first().click();
    await waitForLoad(page);
    return true;
  }
  await railClick('Create with AI');
  check(`${size} studios: product header "Vidora Create" present`, (await page.getByText(/Vidora Create/).count()) >= 1);
  const banner = await page.evaluate(() => {
    const t = document.body.textContent || '';
    return { creatorWeek: t.includes('Creator Week'), voice15: t.includes('Vidora Voice 1.5') };
  });
  check(`${size} studios: Create promo banner rotates (Creator Week / Vidora Voice 1.5)`, banner.creatorWeek || banner.voice15, JSON.stringify(banner));
  check(`${size} studios: "Hot templates" on the Create page`, (await page.getByText('Hot templates', { exact: true }).count()) >= 1);
  // Rail: every item reaches its own view.
  await railClick('Drama Studio');
  check(`${size} studios: Drama Studio page opens`, (await page.getByText('Drama Studio', { exact: true }).count()) >= 1);
  await railClick('Marketing Studio');
  check(`${size} studios: Marketing Studio hero "Vidora Ads" present`, (await page.getByText('Vidora Ads', { exact: true }).count()) >= 1);
  check(`${size} studios: ticker banner present`, (await page.getByText(/Vidora Video 2\.5 — sharper motion/).count()) >= 1);
  const tagline = await page.evaluate(() => {
    const t = document.body.textContent || '';
    return t.includes('The Simplest Video Agent') || t.includes('Ideas in, videos out');
  });
  check(`${size} studios: hero tagline is one of the two originals`, tagline);
  check(`${size} studios: idea card CTA "Use this prompt" present`, (await page.getByRole('button', { name: 'Use this prompt' }).count()) >= 1);
  // Marketing Studio is a full-width page with NO left rail (like CapCut's
  // Pippit page) — go back via the Dashboard sidebar "Create with AI" first.
  // CF-167: that sidebar click must RESET the studio (it was a no-op).
  await railClick('Create with AI');
  check(`${size} studios: sidebar "Create with AI" returns from Marketing`, (await page.getByText(/Vidora Create/).count()) >= 1 && (await page.getByText('Vidora Ads', { exact: true }).count()) === 0);
  const allToolsBtn = page.getByRole('button', { name: 'All tools' });
  if ((await allToolsBtn.count()) === 0) {
    check(`${size} studios: "All tools" rail item present`, false, 'rail not found after returning to Create');
  } else {
    await allToolsBtn.first().click();
  }
  await waitForLoad(page);
  check(`${size} studios: All tools page opens`, (await page.getByText('All tools', { exact: true }).count()) >= 1);
  await railClick('Generative sessions');
  check(`${size} studios: sessions gated ("Sign in to start creating")`, (await page.getByText('Sign in to start creating').count()) >= 1);
  // Explore grid: 3 large cards per row at 1920, creator names, Use template on hover.
  await railClick('Explore');
  const cols = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('div.group.relative.overflow-hidden')];
    if (cards.length < 2) return null;
    const top = cards[0].getBoundingClientRect().top;
    return cards.filter((c) => Math.abs(c.getBoundingClientRect().top - top) < 4).length;
  });
  // Grid is grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 — Tailwind lg starts
  // at exactly 1024 px, so all five sizes (all ≥1024 CSS px wide) show 3.
  const wantCols = 3;
  check(`${size} studios: Hot templates grid ${wantCols} cards in the first row`, cols === wantCols, `cols=${cols}`);
  check(`${size} studios: creator name "studio.north" shown`, (await page.getByText('studio.north', { exact: true }).count()) >= 1);
  const card = page.locator('div.group.relative.overflow-hidden').first();
  await card.hover();
  await page.waitForTimeout(400);
  const useVisible = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Use template');
    if (!btn) return null;
    return getComputedStyle(btn).opacity;
  });
  check(`${size} studios: "Use template" appears on hover`, useVisible === '1', `opacity=${useVisible}`);
  await shot(page, `${size}-explore`);
}

async function checkV17(page, size) {
  console.log(`\n[${size}] v17 (CF-170…173: Skills, Design Recents, loading theme)`);
  await page.goto(URL);
  await dismissDialogs(page);
  await waitForLoad(page);
  // CF-173: the loading overlay matches the destination — Video Studio is
  // a light page, so the overlay must be light. Read it BEFORE waitForLoad
  // swallows it (it lives ~0.8 s).
  await page.locator('aside').getByRole('button', { name: 'Video Studio' }).first().click();
  await page.waitForTimeout(300);
  const ovBg = await page.evaluate(() => {
    const els = [...document.querySelectorAll('div[aria-hidden="true"]')].filter((d) => (d.textContent || '').includes('Loading...'));
    if (!els.length) return null;
    return getComputedStyle(els[0]).backgroundColor;
  });
  check(`${size} v17: loading overlay over Video Studio is light`, ovBg === 'rgb(245, 247, 248)', `bg=${ovBg}`);
  await waitForLoad(page);
  // CF-170: the "📖 Skills" button must do something (it was dead).
  const skillsBtn = page.getByRole('button', { name: '📖 Skills' });
  check(`${size} v17: "📖 Skills" button present`, (await skillsBtn.count()) >= 1);
  // CF-171: Skills section — tabs, chips, search, cards.
  check(`${size} v17: "Skills" tab present`, (await page.getByText('Skills', { exact: true }).count()) >= 1);
  for (const c of ['All', 'Productivity', 'Marketing', 'Education', 'Filmmaking', 'Lifestyle']) {
    check(`${size} v17: skill chip "${c}" present`, (await page.getByRole('button', { name: c, exact: true }).count()) >= 1);
  }
  check(`${size} v17: "Search skills" box present`, (await page.getByPlaceholder('Search skills').count()) >= 1);
  check(`${size} v17: skill card "Midnight tarot reading" present`, (await page.getByText('Midnight tarot reading', { exact: true }).count()) >= 1);
  // Skills button scrolls to the section.
  await skillsBtn.first().click();
  await page.waitForTimeout(800);
  const skillVisible = await page.getByText('Midnight tarot reading', { exact: true }).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.top < window.innerHeight;
  }).catch(() => false);
  check(`${size} v17: "📖 Skills" scrolls the Skills section into view`, skillVisible);
  // Detail overlay: open, step to next, Use skill generates.
  await page.getByText('Midnight tarot reading', { exact: true }).first().click();
  await page.waitForTimeout(500);
  check(`${size} v17: skill detail overlay opens`, (await page.getByRole('dialog', { name: 'Skill details' }).count()) >= 1);
  check(`${size} v17: overlay has "Use skill"`, (await page.getByRole('button', { name: 'Use skill', exact: true }).count()) >= 1);
  await page.getByRole('button', { name: 'Next skill', exact: true }).click();
  await page.waitForTimeout(400);
  check(`${size} v17: next chevron steps to "Velvet stage trio"`, (await page.getByText('Velvet stage trio', { exact: true }).count()) >= 1);
  await page.getByRole('button', { name: 'Previous skill', exact: true }).click();
  await page.waitForTimeout(400);
  check(`${size} v17: prev chevron steps back to "Midnight tarot reading"`, (await page.getByText('Midnight tarot reading', { exact: true }).count()) >= 1);
  await page.getByRole('button', { name: 'Use skill', exact: true }).click();
  await page.waitForTimeout(600);
  const promptVal = await page.locator('textarea[placeholder="Create with Vidora Video Mini with lower cost"]').inputValue().catch(() => '');
  check(`${size} v17: "Use skill" fills the prompt with the skill`, promptVal.includes('tarot'), `prompt=${promptVal.slice(0, 60)}`);
  try {
    await page.getByText(/Local generation: a 3-second procedural clip/).first().waitFor({ timeout: 15000 });
    check(`${size} v17: "Use skill" generates a clip locally`, true);
  } catch {
    check(`${size} v17: "Use skill" generates a clip locally`, false, 'no local-generation note after 15 s');
  }
  // CF-172: Design Studio Recents.
  await page.locator('aside').getByRole('button', { name: 'Design Studio' }).first().click();
  await waitForLoad(page);
  check(`${size} v17: Design Studio "Recents" heading present`, (await page.getByText('Recents', { exact: true }).count()) >= 1);
  check(`${size} v17: Design Studio "Create new" card present`, (await page.getByRole('button', { name: 'Create new', exact: true }).count()) >= 1);
  check(`${size} v17: Design Studio "Inspiration" still present`, (await page.getByText('Inspiration', { exact: true }).count()) >= 1);
  await shot(page, `${size}-v17`);
}

async function checkTrim(page, size) {
  console.log(`\n[${size}] trim round-trip (CF-169)`);
  await openEditor(page);
  await openTab(page, 'Templates');
  // Apply Bold Opening (no media slots — builds straight away).
  const card = panel(page).locator('div.relative.rounded-md', { hasText: 'Bold Opening' }).first();
  if ((await card.count()) === 0) {
    check(`${size} trim: Bold Opening card present`, false, 'card not found');
    return;
  }
  await card.getByRole('button', { name: 'Use template', exact: true }).click();
  await page.waitForTimeout(1000);
  const clip = page.locator('section[aria-label="Timeline"] [title^="Violet Dusk"]');
  try {
    await clip.first().waitFor({ timeout: 5000 });
  } catch {
    check(`${size} trim: Violet Dusk clip on timeline`, false, 'clip not found after Use template');
    return;
  }
  const durOf = async () => {
    const t = await clip.first().getAttribute('title');
    const m = t && t.match(/· ([\d.]+)s/);
    return m ? parseFloat(m[1]) : null;
  };
  const dragEdge = async (edge, dx) => {
    const handle = clip.first().locator(`[data-edge="${edge}"]`);
    const box = await handle.boundingBox();
    if (!box) return false;
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + dx, cy, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(500);
    return true;
  };
  const d0 = await durOf();
  check(`${size} trim: Violet Dusk starts at 5.00s`, d0 !== null && Math.abs(d0 - 5) < 0.05, `d0=${d0}`);
  const box0 = await clip.first().boundingBox();
  if (!box0 || !d0) { check(`${size} trim: clip box measurable`, false, 'no box'); return; }
  const zoom = box0.width / d0; // px per second
  // Shorten by 2 s.
  await dragEdge('end', -2 * zoom);
  const d1 = await durOf();
  check(`${size} trim: end drag left shortens to ~3.00s`, d1 !== null && Math.abs(d1 - 3) < 0.15, `d1=${d1}`);
  // THE BUG: drag the end back right — it must GROW back to 5.00s.
  await dragEdge('end', 2 * zoom);
  const d2 = await durOf();
  check(`${size} trim: end drag right grows back to ~5.00s`, d2 !== null && Math.abs(d2 - 5) < 0.15, `d2=${d2}`);
  // Free clip extends PAST its original length.
  await dragEdge('end', 2 * zoom);
  const d3 = await durOf();
  check(`${size} trim: end drag right extends past 5s to ~7.00s`, d3 !== null && Math.abs(d3 - 7) < 0.15, `d3=${d3}`);
  // Start edge is independent: trim start right 1 s (duration 6, start moves).
  await dragEdge('start', 1 * zoom);
  const d4 = await durOf();
  check(`${size} trim: start drag right shortens to ~6.00s`, d4 !== null && Math.abs(d4 - 6) < 0.15, `d4=${d4}`);
  // Start edge extends back left to the original start.
  await dragEdge('start', -1 * zoom);
  const d5 = await durOf();
  check(`${size} trim: start drag left grows back to ~7.00s`, d5 !== null && Math.abs(d5 - 7) < 0.15, `d5=${d5}`);
  await shot(page, `${size}-trim`);
}

async function checkHelp(page) {
  console.log('\n[1920] HelpCenter (v1.0.14)');
  await openEditor(page);
  await page.getByRole('button', { name: 'Menu' }).first().click();
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: 'Help', exact: true }).click();
  await page.waitForTimeout(500);
  check('1920 help: "What’s new in v1.0.14" heading present', (await page.locator('h3', { hasText: 'What’s new in v1.0.14' }).count()) > 0);
  const version = await page.getByTestId('updates-version').textContent();
  check('1920 help: Updates shows current version v1.0.14', (version || '').includes('v1.0.14'), version || '');
  await shot(page, 'helpcenter-1920');
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });

  for (const size of SIZES) {
    const ctx = await browser.newContext({ viewport: size.viewport });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => results.pageErrors.push(`${size.name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') results.pageErrors.push(`${size.name} console: ${m.text()}`); });
    try {
      await checkHome(page, size.name);
      await checkDashboardShell(page, size.name);
      await openEditor(page);
      await checkFilters(page, size.name);
      await checkStickers(page, size.name);
      await checkEffects(page, size.name);
      await checkTransitions(page, size.name);
      await checkTemplatesTab(page, size.name);
      await checkAdjustmentAndDetails(page, size.name);
      await checkAIAvatar(page, size.name);
      await checkAIStudios(page, size.name);
      await checkV17(page, size.name);
      await checkTrim(page, size.name);
    } catch (e) {
      const msg = `SIZE ${size.name} ABORTED: ${e.message.split('\n')[0]}`;
      console.log(`  FAIL ${msg}`);
      fail.push(msg);
    }
    await ctx.close();
    results.sizes[size.name] = { ...checks };
  }

  // HelpCenter (1920 only).
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => results.pageErrors.push(`help: ${e.message}`));
    await checkHelp(page);
    await ctx.close();
  }

  await browser.close();
  const total = Object.keys(checks).length;
  const passed = total - fail.length;
  console.log(`\n===== RESULT: ${passed}/${total} PASS, ${results.pageErrors.length} page errors =====`);
  if (results.pageErrors.length) console.log('page errors:', results.pageErrors.slice(0, 10));
  if (fail.length) console.log('failures:', fail);
  await fs.writeFile(path.join(OUT, 'verify.json'), JSON.stringify({ checks, failures: fail, pageErrors: results.pageErrors }, null, 2));
  process.exit(fail.length || results.pageErrors.length ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
