#!/usr/bin/env node
/**
 * v1.0.13 verification: in-app auto-update (BUG-CF-076).
 * Checks at 5 sizes: 1920x1080, 150% (CSS 1280x672), 1366x768, 1280x720,
 * 1024x768. The real updater feed has no newer version yet, so the
 * desktop bridge is MOCKED (page.addInitScript) — the UI is real, the
 * bridge is a stand-in: (A) check reports up-to-date, (B) a newer
 * version flows Update Now -> progress -> Restart to install, (C) no
 * bridge at all (web build) degrades gracefully, (D) the quiet startup
 * check fires an 'available' event and the pill appears.
 * Zero page errors required. Run: node audit/capcut-fix/v113/verify.mjs
 * (dev server :5200). Screenshots under audit/capcut-fix/v113/verify/.
 */
import { chromium } from 'playwright-core';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v113', 'verify');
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

async function openHelpCenter(page) {
  await page.getByRole('button', { name: 'Menu' }).first().click();
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: 'Help', exact: true }).click();
  await page.waitForTimeout(500);
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}

// Mock A: desktop bridge, check reports up-to-date.
const MOCK_UP_TO_DATE = () => {
  window.vidoraDesktop = {
    platform: 'win32',
    isDesktop: true,
    getVersion: async () => '1.0.13',
    updates: {
      check: async () => ({ status: 'up-to-date', version: '1.0.13' }),
      download: async () => {},
      install: async () => { window.__installed = true; },
      onEvent: (cb) => { window.__updaterCb = cb; return () => {}; },
    },
  };
};

// Mock B: a newer version exists; download emits progress then downloaded.
const MOCK_AVAILABLE = () => {
  window.vidoraDesktop = {
    platform: 'win32',
    isDesktop: true,
    getVersion: async () => '1.0.13',
    updates: {
      check: async () => ({ status: 'available', version: '1.0.14' }),
      download: async () => {
        const cb = window.__updaterCb;
        if (cb) {
          cb({ type: 'progress', percent: 42 });
          await new Promise((r) => setTimeout(r, 120));
          cb({ type: 'progress', percent: 88 });
          await new Promise((r) => setTimeout(r, 120));
          cb({ type: 'downloaded', version: '1.0.14' });
        }
      },
      install: async () => { window.__installed = true; },
      onEvent: (cb) => { window.__updaterCb = cb; return () => {}; },
    },
  };
};

// Mock D: quiet startup check finds an update shortly after load.
const MOCK_STARTUP_AVAILABLE = () => {
  window.vidoraDesktop = {
    platform: 'win32',
    isDesktop: true,
    getVersion: async () => '1.0.13',
    updates: {
      check: async () => ({ status: 'available', version: '1.0.14' }),
      download: async () => {},
      install: async () => { window.__installed = true; },
      onEvent: (cb) => {
        setTimeout(() => cb({ type: 'available', version: '1.0.14' }), 500);
        return () => {};
      },
    },
  };
};

async function checkUpdatesSection(page, size) {
  console.log(`\n[${size.name}] Updates section renders (mock A: up-to-date)`);
  const section = page.getByTestId('updates-section');
  check(`${size.name} updates: section visible`, await section.isVisible());
  const version = await page.getByTestId('updates-version').textContent();
  check(`${size.name} updates: shows current version v1.0.13`, (version || '').includes('v1.0.13'), version || '');
  check(`${size.name} updates: Check for updates button visible`, await page.getByTestId('updates-check').isVisible());
  const whatsNew = await page.locator('h3', { hasText: 'What’s new in v1.0.13' }).count();
  check(`${size.name} updates: What's new says v1.0.13`, whatsNew > 0);
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });

  for (const size of SIZES) {
    const ctx = await browser.newContext({ viewport: size.viewport });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => results.pageErrors.push(`${size.name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') results.pageErrors.push(`${size.name} console: ${m.text()}`); });
    await page.addInitScript(MOCK_UP_TO_DATE);
    await openEditor(page);
    await openHelpCenter(page);
    await checkUpdatesSection(page, size);
    if (size.name === '1920') await shot(page, 'helpcenter-updates-1920');
    await ctx.close();
    results.sizes[size.name] = { ...checks };
  }

  // Full flow A (1920): Check for updates reports up-to-date, no crash/hang.
  {
    console.log('\n[1920] Flow A: check reports up-to-date');
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => results.pageErrors.push(`flowA: ${e.message}`));
    await page.addInitScript(MOCK_UP_TO_DATE);
    await openEditor(page);
    // Menu has the Check for updates item.
    await page.getByRole('button', { name: 'Menu' }).first().click();
    await page.waitForTimeout(300);
    check('1920 flowA: Menu has Check for updates', (await page.getByRole('menuitem', { name: 'Check for updates', exact: true }).count()) > 0);
    // The menu item itself opens Help Center (Updates is at the top).
    await page.getByRole('menuitem', { name: 'Check for updates', exact: true }).click();
    await page.waitForTimeout(600);
    check('1920 flowA: Check for updates opens Help Center with Updates', await page.getByTestId('updates-section').isVisible());
    await page.getByTestId('updates-check').click();
    await page.waitForTimeout(800);
    const status = await page.getByTestId('updates-status').textContent();
    check("1920 flowA: click Check reports up-to-date", (status || '').includes("You're up to date (v1.0.13)"), status || '');
    await ctx.close();
  }

  // Full flow B (1920): available -> Update Now -> progress -> Restart to install.
  {
    console.log('\n[1920] Flow B: available -> Update Now -> progress -> Restart');
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => results.pageErrors.push(`flowB: ${e.message}`));
    await page.addInitScript(MOCK_AVAILABLE);
    await openEditor(page);
    await openHelpCenter(page);
    await page.getByTestId('updates-check').click();
    await page.waitForTimeout(800);
    let status = await page.getByTestId('updates-status').textContent();
    check('1920 flowB: check finds v1.0.14', (status || '').includes('Update available: v1.0.14'), status || '');
    check('1920 flowB: Update Now button appears', await page.getByTestId('updates-download').isVisible());
    await page.getByTestId('updates-download').click();
    const bar = page.getByTestId('updates-progress');
    await bar.waitFor({ timeout: 3000 });
    check('1920 flowB: progress bar appears while downloading', await bar.isVisible());
    const pct = await bar.getAttribute('aria-valuenow');
    check('1920 flowB: progress advances (42% or 88%)', pct === '42' || pct === '88', `aria-valuenow=${pct}`);
    await page.getByTestId('updates-install').waitFor({ timeout: 5000 });
    status = await page.getByTestId('updates-status').textContent();
    check('1920 flowB: Restart to install appears when downloaded', (status || '').includes('restart Vidora'), status || '');
    await page.getByTestId('updates-install').click();
    await page.waitForTimeout(400);
    const installed = await page.evaluate(() => window.__installed === true);
    check('1920 flowB: Restart to install calls install', installed);
    await shot(page, 'helpcenter-update-downloaded-1920');
    await ctx.close();
  }

  // Flow C (1920): no bridge (real web build) — graceful, no crash.
  {
    console.log('\n[1920] Flow C: no bridge (web) degrades gracefully');
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => results.pageErrors.push(`flowC: ${e.message}`));
    await openEditor(page);
    await openHelpCenter(page);
    check('1920 flowC: Updates section still renders on the web', await page.getByTestId('updates-section').isVisible());
    await page.getByTestId('updates-check').click();
    await page.waitForTimeout(600);
    const status = await page.getByTestId('updates-status').textContent();
    check('1920 flowC: click Check explains web (no crash)', (status || '').includes('on the web'), status || '');
    await ctx.close();
  }

  // Flow D (1920 + 150%): quiet startup check fires 'available' -> pill appears.
  for (const size of [{ name: '1920', viewport: { width: 1920, height: 1080 } }, { name: '150pct', viewport: { width: 1280, height: 672 } }]) {
    console.log(`\n[${size.name}] Flow D: startup check -> update pill`);
    const ctx = await browser.newContext({ viewport: size.viewport });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => results.pageErrors.push(`flowD-${size.name}: ${e.message}`));
    await page.addInitScript(MOCK_STARTUP_AVAILABLE);
    await page.goto(URL);
    await dismissDialogs(page);
    const pill = page.getByTestId('update-available-pill').first();
    await pill.waitFor({ timeout: 8000 });
    check(`${size.name} flowD: update pill appears on the dashboard`, await pill.isVisible());
    await pill.click();
    await page.waitForTimeout(600);
    check(`${size.name} flowD: pill opens Help Center with Updates`, await page.getByTestId('updates-section').isVisible());
    if (size.name === '1920') await shot(page, 'dashboard-update-pill-1920');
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
