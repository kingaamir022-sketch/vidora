import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  __clearPhoneCodesForTests,
  __resetAuthCacheForTests,
  __setAuthBridgeForTests,
  approvePairing,
  cancelPairingRequest,
  completePairingLogin,
  createPairingRequest,
  currentUser,
  flushAuthStore,
  getPairingRequest,
  hydrateAuthStore,
  linkPhoneToAccount,
  login,
  loginWithPhone,
  logout,
  OWNER_EMAIL,
  PAIRING_TTL_MS,
  PHONE_CODE_TTL_MS,
  requestPhoneCode,
  SESSION_TTL_MS,
  signup,
  verifyPhoneCode,
  type AuthStoreBridge,
} from '../lib/auth';
import pkg from '../../package.json';
import { APP_VERSION } from '../lib/updater';

/**
 * v1.0.32 — owner tools visible + CapCut-style login (user order
 * 2026-12-10: "is mein owner wala tool nhi hy kya ur login sab
 * CapCut mein jasy hy wsy hi karna").
 *
 * Owner: the panel was buried inside the login dialog; now the
 * sidebar has an Owner entry (owner only) with an OWNER badge, and
 * the account area points non-owners at the owner sign-in.
 * Login: a CapCut-style method picker (Google, TikTok, Facebook,
 * Apple, email, phone, QR). Email works as before; phone shows its
 * demo code in-app (no SMS server); QR uses a pairing code approved
 * from a signed-in account on this PC; social buttons are honestly
 * labelled "coming soon" — OAuth needs a server.
 *
 * v1.0.31 session persistence is NOT touched here: SESSION_KEY and
 * the 90-day session are asserted unchanged below.
 */

const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');

function fakeBridge(): AuthStoreBridge & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    async getAll() {
      return { ...data };
    },
    async set(key: string, value: string | null) {
      if (value === null) delete data[key];
      else data[key] = value;
      return true;
    },
  };
}

describe('v1.0.32 phone-code sign-in (local only, demo code)', () => {
  let bridge: ReturnType<typeof fakeBridge>;

  beforeEach(async () => {
    bridge = fakeBridge();
    __setAuthBridgeForTests(bridge);
    __resetAuthCacheForTests();
    __clearPhoneCodesForTests();
    await hydrateAuthStore();
  });

  afterEach(() => {
    __setAuthBridgeForTests(null);
    __resetAuthCacheForTests();
    __clearPhoneCodesForTests();
  });

  it('a linked phone signs in with the demo code', async () => {
    await signup('person@example.com', 'secret-pass', undefined);
    linkPhoneToAccount('person@example.com', '03001234567');
    const record = requestPhoneCode('03001234567');
    expect(record.code).toMatch(/^\d{6}$/);
    expect(record.expiresAt - record.createdAt).toBe(PHONE_CODE_TTL_MS);
    logout();
    expect(currentUser()).toBeNull();
    const user = loginWithPhone('03001234567', record.code);
    expect(user.email).toBe('person@example.com');
    expect(currentUser()?.email).toBe('person@example.com');
  });

  it('wrong code, unknown phone and unlinked phone are all rejected', async () => {
    await signup('person@example.com', 'secret-pass', undefined);
    const record = requestPhoneCode('03001234567');
    expect(verifyPhoneCode('03001234567', '000000')).toBe(false);
    expect(() => loginWithPhone('03001234567', '000000')).toThrow('Wrong or expired code');
    expect(() => loginWithPhone('03009998888', record.code)).toThrow('Wrong or expired code');
    // Right code, but this phone is not linked to any account yet.
    expect(() => loginWithPhone('03001234567', record.code)).toThrow('Sign up with email first');
  });

  it('a code cannot be reused and a phone cannot link to two accounts', async () => {
    await signup('a@example.com', 'secret-pass', undefined);
    linkPhoneToAccount('a@example.com', '03001111111');
    const record = requestPhoneCode('03001111111');
    loginWithPhone('03001111111', record.code);
    expect(verifyPhoneCode('03001111111', record.code)).toBe(false);
    await signup('b@example.com', 'secret-pass', undefined);
    expect(() => linkPhoneToAccount('b@example.com', '03001111111')).toThrow('already linked');
  });

  it('short numbers are rejected', () => {
    expect(() => requestPhoneCode('123')).toThrow('valid phone number');
  });
});

describe('v1.0.32 QR pairing sign-in (same-PC approval)', () => {
  let bridge: ReturnType<typeof fakeBridge>;

  beforeEach(async () => {
    bridge = fakeBridge();
    __setAuthBridgeForTests(bridge);
    __resetAuthCacheForTests();
    await hydrateAuthStore();
  });

  afterEach(() => {
    __setAuthBridgeForTests(null);
    __resetAuthCacheForTests();
  });

  it('create → approve from the signed-in account → QR screen signs in', async () => {
    await signup('person@example.com', 'secret-pass', undefined);
    await flushAuthStore();
    // The QR screen is open while signed out: sign out, then make a code.
    logout();
    const request = createPairingRequest();
    expect(request.code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(request.expiresAt - request.createdAt).toBe(PAIRING_TTL_MS);
    expect(completePairingLogin()).toBeNull();
    // Nobody signed in yet, so approval must fail.
    expect(() => approvePairing(request.code, 'person@example.com')).toThrow('signed in on this PC');
    // Sign in (the approving account) and approve.
    await login('person@example.com', 'secret-pass');
    const approved = approvePairing(request.code, 'person@example.com');
    expect(approved.approvedEmail).toBe('person@example.com');
    // The QR screen polls and completes: sign out first so the
    // completion is visible as a fresh sign-in.
    logout();
    const signedIn = completePairingLogin();
    expect(signedIn?.email).toBe('person@example.com');
    expect(getPairingRequest()).toBeNull();
  });

  it('wrong code and expired request are rejected', async () => {
    await signup('person@example.com', 'secret-pass', undefined);
    createPairingRequest();
    expect(() => approvePairing('XXXX-XXXX', 'person@example.com')).toThrow('No pairing request');
    cancelPairingRequest();
    expect(getPairingRequest()).toBeNull();
    // Expired request reads as gone.
    const request = createPairingRequest();
    bridge.data['vidora.pairing.v1'] = JSON.stringify({ ...request, expiresAt: 1 });
    __resetAuthCacheForTests();
    await hydrateAuthStore();
    expect(getPairingRequest()).toBeNull();
  });
});

describe('v1.0.32 session persistence untouched', () => {
  it('SESSION_KEY and the 90-day session are unchanged from v1.0.31', () => {
    const src = read('src/lib/auth.ts');
    expect(src).toContain("const SESSION_KEY = 'vidora.session.v1'");
    expect(src).toContain('SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000');
    expect(SESSION_TTL_MS).toBe(90 * 24 * 60 * 60 * 1000);
    expect(src).toContain('v1.0.31 — session persistence');
  });
});

describe('v1.0.32 owner tools visible', () => {
  it('OwnerPanel exists with grants, registry URL, grants list and template-upload link', () => {
    const src = read('src/components/OwnerPanel.tsx');
    expect(src).toContain('Owner Panel');
    expect(src).toContain('Owner: Muhammad Aamir');
    expect(src).toContain('generateAccessKey');
    expect(src).toContain('registryEntryFor');
    expect(src).toContain('Drive grants registry URL');
    expect(src).toContain('Grants made on this PC');
    expect(src).toContain('Template upload');
    expect(src).toContain('onOpenTemplates');
  });

  it('Dashboard shows a sidebar Owner entry + OWNER badge for the owner; no extra owner hint line (v1.0.35, B26)', () => {
    const src = read('src/components/Dashboard.tsx');
    expect(src).toContain("data-testid=\"sidebar-owner-entry\"");
    expect(src).toContain("accountUser?.isOwner && (");
    expect(src).not.toContain('Owner? Sign in with the owner account to open Owner tools');
    expect(src).toContain("view === 'owner'");
    expect(src).toContain('<OwnerPanel user={accountUser}');
    // v1.0.36: the non-owner "Sign in as owner" fallback screen was
    // removed (invented admin advertising, INVENTED-UI D3).
    expect(src).not.toContain('Sign in as owner');
    expect(src).toContain('OWNER');
  });

  it('the account dialog still shows the owner panel for the signed-in owner', () => {
    const src = read('src/components/AuthDialog.tsx');
    expect(src).toContain('{user.isOwner && <OwnerPanel user={user} />}');
  });
});

describe('v1.0.36 evidence-only login (supersedes v1.0.32 order)', () => {
  it('method picker follows the official web order: Google, email, TikTok, Facebook, Vexora Mobile', () => {
    const src = read('src/components/AuthDialog.tsx');
    const order = ['Continue with Google', 'Continue with email', 'Continue with TikTok', 'Continue with Facebook', 'Continue with Vexora Mobile'];
    let last = -1;
    for (const label of order) {
      // lastIndexOf: the header comments mention the methods too, so
      // the rendered buttons are the last occurrences.
      const at = src.lastIndexOf(label);
      expect(at, label).toBeGreaterThan(last);
      last = at;
    }
    expect(src).toContain('Coming soon');
    expect(src).toContain('Welcome to Vexora');
    expect(src).toContain('Sign up to unlock all features');
    // Desktop button order is not evidenced anywhere.
    expect(src).toContain('NEEDS USER SCREENSHOT');
  });

  it('social buttons show the honest server note instead of a fake login', () => {
    const src = read('src/components/AuthDialog.tsx');
    expect(src).toContain('sign-in needs a server — coming soon');
    // No OAuth redirect or popup is ever attempted for the social buttons.
    expect(src).not.toContain('accounts.google.com');
    expect(src).not.toContain('facebook.com/dialog/oauth');
  });

  it('Apple and phone sign-in are removed (officially unsupported / invented demo)', () => {
    const src = read('src/components/AuthDialog.tsx');
    expect(src).not.toContain('Continue with Apple');
    expect(src).not.toContain('Continue with phone');
    expect(src).not.toContain('Demo code');
    expect(src).not.toContain('requestPhoneCode');
    expect(src).not.toContain('loginWithPhone');
    expect(src).not.toContain('Link a phone number');
  });

  it('plans show official pricing display with Join Pro / Unlock, no invented price line', () => {
    const src = read('src/components/AuthDialog.tsx');
    expect(src).toContain("price: '$0'");
    expect(src).toContain("price: '$19.99/month'");
    expect(src).toContain("price: '$79/month'");
    expect(src).toContain("price: '$12.49/month per seat'");
    expect(src).toContain("cta: 'Join Pro'");
    expect(src).toContain("cta: 'Unlock'");
    expect(src).not.toContain('Included in this build');
    expect(src).not.toContain('nothing is charged');
    expect(src).not.toContain('Free forever');
  });

  it('QR flow shows a pairing code, polls for approval, and states the cross-device limit', () => {
    const src = read('src/components/AuthDialog.tsx');
    expect(src).toContain('Pairing code — approve it from a signed-in account');
    expect(src).toContain('createPairingRequest');
    expect(src).toContain('completePairingLogin');
    expect(src).toContain('Signing in from a');
    expect(src).toContain('second device needs a server');
    expect(src).toContain('Approve a pairing code');
    expect(src).toContain('approvePairing');
  });

  it('version pins agree on 1.0.43', () => {
    expect(pkg.version).toBe('1.0.43');
    expect(APP_VERSION).toBe('1.0.43');
    expect(read('src/components/HelpCenter.tsx')).toContain('What’s new in v1.0.43');
    expect(read('src/components/HelpCenter.tsx')).not.toContain('Vexora-Setup-');
    expect(read('audit/run-audit-phase9.mjs')).toContain("pkg.version === '1.0.43'");
    expect(read('.github/workflows/build-exe.yml')).toContain('name: Vexora-Setup-1.0.43');
    expect(OWNER_EMAIL).toBe('kingaamir022@gmail.com');
  });
});
