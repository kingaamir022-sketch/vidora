import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  BUNDLED_FLAGS,
  effectiveFlags,
  flagBucket,
  flagEnabledFor,
  getInstallId,
  isEnabled,
  isFlagExpired,
  parseFlagsConfig,
  refreshRemoteFlags,
  serializeFlagsConfig,
  setFlagOverride,
  type FeatureFlag,
} from '../lib/featureFlags';
import { aiAllowed } from '../lib/aiGuard';

function memStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const flag = (patch: Partial<FeatureFlag>): FeatureFlag => ({
  key: 'test-flag',
  name: 'Test',
  owner: 'Muhammad Aamir',
  expiry: '2027-06-30',
  rolloutPercent: 100,
  killSwitch: false,
  defaultEnabled: true,
  ...patch,
});

describe('v1.0.49 feature flags (P31)', () => {
  it('bucket is deterministic and in [0,100)', () => {
    for (let i = 0; i < 200; i++) {
      const b = flagBucket('ai-tools', `inst-${i}`);
      expect(b).toBe(flagBucket('ai-tools', `inst-${i}`));
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThan(100);
    }
  });

  it('bucket distribution is roughly uniform at 25% rollout', () => {
    let inside = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) if (flagBucket('ai-tools', `install-${i}-xyz`) < 25) inside++;
    expect(inside / n).toBeGreaterThan(0.19);
    expect(inside / n).toBeLessThan(0.31);
  });

  it('rollout boundaries: 0% nobody, 100% everybody, raising only adds', () => {
    for (let i = 0; i < 100; i++) {
      const id = `inst-${i}`;
      expect(flagEnabledFor(flag({ rolloutPercent: 0 }), id)).toBe(false);
      expect(flagEnabledFor(flag({ rolloutPercent: 100 }), id)).toBe(true);
      const at5 = flagEnabledFor(flag({ rolloutPercent: 5 }), id);
      const at25 = flagEnabledFor(flag({ rolloutPercent: 25 }), id);
      if (at5) expect(at25).toBe(true);
    }
  });

  it('kill switch beats 100% rollout', () => {
    expect(flagEnabledFor(flag({ rolloutPercent: 100, killSwitch: true }), 'inst-1')).toBe(false);
  });

  it('installId persists', () => {
    const s = memStorage();
    const id = getInstallId(s);
    expect(getInstallId(s)).toBe(id);
  });

  it('bundled flags all default 100% so nothing changes today', () => {
    const s = memStorage();
    for (const f of BUNDLED_FLAGS) {
      expect(f.rolloutPercent).toBe(100);
      expect(f.killSwitch).toBe(false);
      expect(isEnabled(f.key, s)).toBe(true);
    }
    expect(BUNDLED_FLAGS.map((f) => f.key)).toEqual(['ai-tools', 'passkey-unlock', 'sbom-view']);
  });

  it('repo flags.json parses and matches bundled keys', () => {
    const parsed = parseFlagsConfig(JSON.parse(readFileSync('flags.json', 'utf8')));
    expect(parsed?.map((f) => f.key)).toEqual(['ai-tools', 'passkey-unlock', 'sbom-view']);
    expect(parseFlagsConfig(JSON.parse(serializeFlagsConfig(BUNDLED_FLAGS)))).toHaveLength(3);
  });

  it('invalid remote config is refused whole', () => {
    expect(parseFlagsConfig(null)).toBeNull();
    expect(parseFlagsConfig({ flags: [] })).toBeNull();
    expect(parseFlagsConfig({ flags: [{ key: 'x' }] })).toBeNull();
    expect(parseFlagsConfig({ flags: [flag({ rolloutPercent: 7 as never })] })).toBeNull();
    expect(parseFlagsConfig({ flags: [flag({}), flag({})] })).toBeNull(); // duplicate keys
    expect(parseFlagsConfig({ flags: [flag({ expiry: 'soon' })] })).toBeNull();
  });

  it('remote refresh: success caches, failure falls back to cache/bundled', async () => {
    const s = memStorage();
    const killed = { version: 1, flags: BUNDLED_FLAGS.map((f) => (f.key === 'ai-tools' ? { ...f, killSwitch: true } : f)) };
    const okFetch = async () => ({ ok: true, json: async () => killed }) as Response;
    const r1 = await refreshRemoteFlags(okFetch as typeof fetch, s);
    expect(r1).toMatchObject({ ok: true, source: 'remote' });
    expect(isEnabled('ai-tools', s)).toBe(false); // remote kill switch applied

    const badFetch = async () => { throw new Error('offline'); };
    const r2 = await refreshRemoteFlags(badFetch as typeof fetch, s);
    expect(r2).toMatchObject({ ok: false, source: 'cache' });
    expect(isEnabled('ai-tools', s)).toBe(false); // last good cache kept

    const fresh = memStorage();
    const r3 = await refreshRemoteFlags(badFetch as typeof fetch, fresh);
    expect(r3).toMatchObject({ ok: false, source: 'bundled' });
    expect(isEnabled('ai-tools', fresh)).toBe(true);

    const invalidFetch = async () => ({ ok: true, json: async () => ({ flags: 'nope' }) }) as Response;
    const r4 = await refreshRemoteFlags(invalidFetch as typeof fetch, fresh);
    expect(r4.ok).toBe(false);
    expect(isEnabled('ai-tools', fresh)).toBe(true);
  });

  it('local override wins over remote; 0% and kill hide instantly', () => {
    const s = memStorage();
    setFlagOverride('passkey-unlock', { rolloutPercent: 0 }, s);
    expect(isEnabled('passkey-unlock', s)).toBe(false);
    setFlagOverride('passkey-unlock', { rolloutPercent: 100, killSwitch: true }, s);
    expect(isEnabled('passkey-unlock', s)).toBe(false);
    setFlagOverride('passkey-unlock', { killSwitch: false }, s);
    expect(isEnabled('passkey-unlock', s)).toBe(true);
    expect(effectiveFlags(s).find((f) => f.key === 'passkey-unlock')?.rolloutPercent).toBe(100);
  });

  it('ai-tools flag gates aiAllowed together with owner kill switch', () => {
    const s = memStorage();
    expect(aiAllowed(s)).toBe(true);
    setFlagOverride('ai-tools', { killSwitch: true }, s);
    expect(aiAllowed(s)).toBe(false);
  });

  it('expiry warning logic', () => {
    expect(isFlagExpired(flag({ expiry: '2020-01-01' }), new Date('2026-12-31'))).toBe(true);
    expect(isFlagExpired(flag({ expiry: '2027-06-30' }), new Date('2026-12-31'))).toBe(false);
  });

  it('wiring: App refreshes on launch, AuthDialog + SBOM gated, Owner Panel module present', () => {
    const app = readFileSync('src/App.tsx', 'utf8');
    expect(app).toContain('refreshRemoteFlags');
    const auth = readFileSync('src/components/AuthDialog.tsx', 'utf8');
    expect(auth).toContain("useFlag('passkey-unlock')");
    const owner = readFileSync('src/components/OwnerPanel.tsx', 'utf8');
    expect(owner).toContain('Feature flags (gradual rollout + kill switch)');
    expect(owner).toContain("useFlag('sbom-view')");
    expect(owner).toContain('flags.json export karo');
  });
});
