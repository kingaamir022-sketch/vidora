import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import {
  __resetAuthCacheForTests,
  __setAuthBridgeForTests,
  currentUser,
  flushAuthStore,
  hydrateAuthStore,
  login,
  logout,
  OWNER_EMAIL,
  SESSION_TTL_MS,
  signup,
  type AuthStoreBridge,
} from '../lib/auth';
import pkg from '../../package.json';
import { readFileSync } from 'node:fs';

/**
 * v1.0.31 — login must survive an app restart.
 *
 * Root cause: the desktop app served itself on a RANDOM localhost port,
 * so every launch was a new origin and localStorage was empty. The fix
 * persists accounts + session in an Electron userData file (via the
 * preload bridge) and pins the localhost port. These tests simulate a
 * restart by dropping the hydrated in-memory cache and re-hydrating
 * from the bridge's persisted data.
 */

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

describe('v1.0.31 session persistence', () => {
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

  it('a restart restores the signed-in user (owner stays lifetime Ultra)', async () => {
    const user = await signup(OWNER_EMAIL, 'owner-pass-1', undefined);
    expect(user.plan).toBe('ultra');
    await flushAuthStore();
    // Simulate closing the app and opening it again: drop the cache,
    // keep only what the bridge persisted, hydrate again.
    __resetAuthCacheForTests();
    await hydrateAuthStore();
    const restored = currentUser();
    expect(restored?.email).toBe(OWNER_EMAIL);
    expect(restored?.plan).toBe('ultra');
    expect(restored?.isOwner).toBe(true);
  });

  it('a restart restores a plain account and login still works after it', async () => {
    await signup('person@example.com', 'secret-pass', undefined);
    await flushAuthStore();
    __resetAuthCacheForTests();
    await hydrateAuthStore();
    expect(currentUser()?.email).toBe('person@example.com');
    logout();
    await flushAuthStore();
    __resetAuthCacheForTests();
    await hydrateAuthStore();
    expect(currentUser()).toBeNull();
    expect((await login('person@example.com', 'secret-pass')).email).toBe('person@example.com');
  });

  it('an expired session falls back to login, never to a fresh signup', async () => {
    await signup('person@example.com', 'secret-pass', undefined);
    await flushAuthStore();
    const past = JSON.stringify({ createdAt: 0, email: 'person@example.com', expiresAt: 1 });
    bridge.data['vidora.session.v1'] = past;
    __resetAuthCacheForTests();
    await hydrateAuthStore();
    expect(currentUser()).toBeNull();
    // The account itself survives — login (not signup) is the way back.
    expect((await login('person@example.com', 'secret-pass')).email).toBe('person@example.com');
  });

  it('a corrupt session value does not crash and means signed out', async () => {
    await signup('person@example.com', 'secret-pass', undefined);
    await flushAuthStore();
    bridge.data['vidora.session.v1'] = 'not-json{{{';
    __resetAuthCacheForTests();
    await hydrateAuthStore();
    expect(currentUser()).toBeNull();
  });

  it('a legacy bare-email session (v1.0.25–v1.0.30) still restores', async () => {
    await signup('person@example.com', 'secret-pass', undefined);
    await flushAuthStore();
    bridge.data['vidora.session.v1'] = 'person@example.com';
    __resetAuthCacheForTests();
    await hydrateAuthStore();
    expect(currentUser()?.email).toBe('person@example.com');
    await flushAuthStore();
    // ...and it is rewritten in the new expiring format.
    const stored = JSON.parse(bridge.data['vidora.session.v1']) as { email: string; expiresAt: number };
    expect(stored.email).toBe('person@example.com');
    expect(stored.expiresAt).toBeGreaterThan(Date.now());
  });

  it('the session carries a 90-day expiry and no password is persisted', async () => {
    await signup('person@example.com', 'my-secret-pass', undefined);
    await flushAuthStore();
    const session = JSON.parse(bridge.data['vidora.session.v1']) as { expiresAt: number; createdAt: number };
    expect(session.expiresAt - session.createdAt).toBe(SESSION_TTL_MS);
    const blob = JSON.stringify(bridge.data);
    expect(blob).not.toContain('my-secret-pass');
  });

  it('signing out clears the session across a restart', async () => {
    await signup('person@example.com', 'secret-pass', undefined);
    logout();
    await flushAuthStore();
    __resetAuthCacheForTests();
    await hydrateAuthStore();
    expect(currentUser()).toBeNull();
    expect(bridge.data['vidora.session.v1']).toBeUndefined();
  });

  it('version pins agree on 1.0.35', () => {
    expect(pkg.version).toBe('1.0.35');
    const updater = readFileSync(new URL('../lib/updater.ts', import.meta.url), 'utf8');
    expect(updater).toContain("APP_VERSION = '1.0.35'");
    const help = readFileSync(new URL('../components/HelpCenter.tsx', import.meta.url), 'utf8');
    expect(help).toContain('What’s new in v1.0.35');
    expect(help).toContain('Vexora-Setup-1.0.35.exe');
    const audit = readFileSync(new URL('../../audit/run-audit-phase9.mjs', import.meta.url), 'utf8');
    expect(audit).toContain("pkg.version === '1.0.35'");
  });
});
