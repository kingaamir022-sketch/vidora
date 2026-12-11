// v1.0.31 verify — session survives a page reload (same origin as the
// dev server; the desktop fix pins the localhost port + userData file).
// Usage: npx vite --port 5200 --host 127.0.0.1 (separate shell), then
// node audit/capcut-fix/v131/verify.mjs
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = new URL('.', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.log('pageerror:', String(e).slice(0, 200)));
await page.goto('http://127.0.0.1:5200/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
// First launch shows the Terms dialog — accept it so it stops covering the UI.
const agree = page.getByRole('button', { name: 'Agree and continue', exact: true });
if (await agree.isVisible().catch(() => false)) {
  await agree.click();
  await page.waitForTimeout(800);
}
// First-run welcome splash — close it too (it can reappear after reload).
const dismissSplash = async () => {
  const splashClose = page.getByRole('dialog', { name: 'Welcome to Vexora' }).getByRole('button', { name: 'Close', exact: true });
  if (await splashClose.isVisible().catch(() => false)) {
    await splashClose.click();
    await page.waitForTimeout(800);
  }
};
await dismissSplash();

// 1. Sign up a fresh account through the real UI.
await page.getByText('Sign in', { exact: true }).first().click();
await page.waitForTimeout(800);
await page.getByRole('button', { name: 'Sign up', exact: true }).first().click();
await page.getByLabel('Email').fill('v131-test@example.com');
await page.getByLabel('Password').fill('test-pass-1');
await page.getByRole('button', { name: 'Create account', exact: true }).click();
await page.waitForTimeout(1500);
const signedIn = await page.getByText('v131-test@example.com').first().isVisible().catch(() => false);
check('sign up signs in', signedIn);
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}signed-in.png` });

// 2. Reload = restart simulation. Still signed in?
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
await dismissSplash();
const stillIn = await page.getByText('v131-test@example.com').first().isVisible().catch(() => false);
check('still signed in after reload', stillIn);
const signOutVisible = await page.getByRole('button', { name: 'Sign out', exact: true }).isVisible().catch(() => false);
check('Sign out button visible on Home', signOutVisible);
await page.screenshot({ path: `${OUT}after-reload.png` });

// 3. Sign out, reload — back to "Sign in", no forced signup.
await page.getByRole('button', { name: 'Sign out', exact: true }).click();
await page.waitForTimeout(800);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
await dismissSplash();
const signedOut = await page.getByText('Sign in', { exact: true }).first().isVisible().catch(() => false);
check('signed out after reload', signedOut);
await page.screenshot({ path: `${OUT}signed-out.png` });

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
await browser.close();
process.exit(failed ? 1 : 0);
