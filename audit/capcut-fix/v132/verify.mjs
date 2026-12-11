#!/usr/bin/env node
/** Vexora v1.0.32 verify: visible owner tools + CapCut-style login.
 *  Dev server :5200, 1920x1080. Signed-out: owner sign-in hint, login
 *  method list, phone demo code, QR pairing code. Signed in as owner
 *  (UI signup): sidebar Owner entry + OWNER badge, Owner Panel view,
 *  owner panel inside the account dialog. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = path.join(ROOT, 'audit', 'capcut-fix', 'v132');
fs.mkdirSync(OUT, { recursive: true });
const EXE = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://127.0.0.1:5200/';
const fails = []; let checks = 0;
const check = (n, ok, d='') => { checks++; console.log(`  ${ok?'PASS':'FAIL'} ${n}${d?' — '+d:''}`); if(!ok) fails.push(n); };
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));

// Dismiss first-run dialogs (terms, updates popup, onboarding splash).
await page.goto(URL);
for (let i=0;i<10;i++){
  const agree = page.getByRole('button',{name:'Agree and continue'});
  if (await agree.count()) { await agree.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
  const ok = page.getByRole('button',{name:'OK',exact:true});
  if (await ok.count()) { await ok.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
  const close = page.locator('[aria-label^="Welcome"] button',{hasText:'Close'});
  if (await close.count()) { await close.first().click().catch(()=>{}); await page.waitForTimeout(400); continue; }
  await page.waitForTimeout(300);
}

const dialog = page.getByRole('dialog', { name: 'Vexora account' });

// ---- Signed out: owner sign-in hint in the account area ----
check('owner sign-in hint visible when signed out',
  (await page.getByText('Owner? Sign in with the owner account to open Owner tools').count()) > 0);
check('no sidebar Owner entry when signed out',
  (await page.getByTestId('sidebar-owner-entry').count()) === 0);
await page.screenshot({ path: path.join(OUT, 'home-signed-out.png') });

// ---- Login method list (CapCut-style) ----
await page.getByRole('button', { name: 'Sign in' }).first().click();
await page.waitForTimeout(500);
for (const label of ['Continue with Google', 'Continue with TikTok', 'Continue with Facebook', 'Continue with Apple', 'Continue with email', 'Continue with phone', 'Sign in with QR code']) {
  check(`method listed: ${label}`, (await dialog.getByRole('button', { name: label }).count()) > 0);
}
check('social methods labelled Coming soon', (await dialog.getByText('Coming soon', { exact: true }).count()) === 4);
await page.getByRole('button', { name: 'Continue with Google' }).click();
await page.waitForTimeout(300);
check('social tap shows the honest server note',
  (await dialog.getByText(/Google sign-in needs a server — coming soon/).count()) > 0);
await page.screenshot({ path: path.join(OUT, 'login-methods.png') });

// ---- Phone method: demo code shown in-app ----
await dialog.getByRole('button', { name: 'Continue with phone' }).click();
await page.waitForTimeout(300);
await dialog.getByLabel('Phone number').fill('03001234567');
await dialog.getByRole('button', { name: 'Send code' }).click();
await page.waitForTimeout(500);
check('phone demo code labelled honestly',
  (await dialog.getByText('Demo code — no SMS server yet').count()) > 0);
const demoCode = await dialog.locator('p.tracking-\\[0\\.3em\\]').textContent().catch(() => null);
check('phone demo code is 6 digits', !!demoCode && /^\d{6}$/.test(demoCode.trim()), demoCode ?? 'none');
await page.screenshot({ path: path.join(OUT, 'login-phone.png') });
await dialog.getByRole('button', { name: '← All sign-in methods' }).click();
await page.waitForTimeout(300);

// ---- QR method: pairing code shown ----
await dialog.getByRole('button', { name: 'Sign in with QR code' }).click();
await page.waitForTimeout(800);
const qrText = await dialog.textContent();
const qrMatch = qrText.match(/[A-Z0-9]{4}-[A-Z0-9]{4}/);
check('QR pairing code shown (XXXX-XXXX)', !!qrMatch, qrMatch?.[0] ?? 'none');
check('QR cross-device limit stated',
  (await dialog.getByText(/signing in from a second device needs a server/).count()) > 0);
await page.screenshot({ path: path.join(OUT, 'login-qr.png') });
await dialog.getByRole('button', { name: '← All sign-in methods' }).click();
await page.waitForTimeout(300);

// ---- Sign up as the owner (email tab) ----
await dialog.getByRole('button', { name: 'Sign up', exact: true }).click();
await page.waitForTimeout(300);
await dialog.getByLabel('Email').fill('kingaamir022@gmail.com');
await dialog.getByLabel(/Password/).fill('owner-pass-123');
await dialog.getByRole('button', { name: 'Create account' }).click();
await page.waitForTimeout(800);
check('signed in as owner after signup',
  (await page.getByText('kingaamir022@gmail.com').count()) > 0);
check('no owner hint once signed in as owner',
  (await page.getByText('Owner? Sign in with the owner account to open Owner tools').count()) === 0);

// The dialog stays open after signup: owner panel is inside it.
check('owner panel inside the account dialog',
  (await dialog.getByText('Owner Panel').count()) > 0);
check('owner grant form in the dialog',
  (await dialog.getByLabel('Grant email').count()) > 0);
await dialog.getByRole('button', { name: 'Close account dialog' }).click();
await page.waitForTimeout(500);

// ---- Sidebar Owner entry + OWNER badge, Owner Panel view ----
check('sidebar Owner entry visible for owner',
  (await page.getByTestId('sidebar-owner-entry').count()) > 0);
await page.screenshot({ path: path.join(OUT, 'sidebar-owner-badge.png') });
await page.getByTestId('sidebar-owner-entry').click();
// App-level loading overlay clears in ~4 s; wait for the panel.
await page.waitForFunction(() => document.querySelector('[data-testid="owner-panel"]'), { timeout: 20000 });
await page.waitForTimeout(500);
check('Owner Panel view shows owner info',
  (await page.getByText('Owner: Muhammad Aamir').count()) > 0);
check('Owner Panel grant form present',
  (await page.getByLabel('Grant email').count()) > 0);
check('Owner Panel grants-registry URL present',
  (await page.getByLabel('Drive grants registry URL').count()) > 0);
check('Owner Panel template-upload link present',
  (await page.getByRole('button', { name: 'Open Templates → Owner upload' }).count()) > 0);
await page.screenshot({ path: path.join(OUT, 'owner-panel.png') });

// ---- Owner Panel grant flow works end to end ----
await page.getByLabel('Grant email').fill('friend@example.com');
await page.getByRole('button', { name: 'Generate access key' }).click();
await page.waitForTimeout(800);
const keyText = await page.getByLabel('Generated access key').inputValue().catch(() => '');
check('grant generates a VIDORA- key', keyText.startsWith('VIDORA-'), keyText.slice(0, 20));
const regText = await page.getByLabel('Drive registry entry').inputValue().catch(() => '');
check('grant produces a Drive registry entry', regText.includes('emailHash'));
await page.screenshot({ path: path.join(OUT, 'owner-panel-grant.png') });

await browser.close();
console.log(`v132 verify: ${checks-fails.length}/${checks} passed`);
if (fails.length) process.exit(1);
