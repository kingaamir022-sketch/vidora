import { describe, expect, it } from 'vitest';
import {
  makeUpdateBackup,
  readHealthRecord,
  restoreUpdateBackup,
  runPostUpdateHealthCheck,
  verifyUpdateBackup,
} from '../lib/updateGuard';

function fakeStorage(seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    get length() { return map.size; },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

describe('v1.0.49 update transaction', () => {
  it('backs up app keys only, with version stamp + checksum', () => {
    const s = fakeStorage({
      'vidora.accounts.v1': '[{"email":"a@b.c"}]',
      'vidora.session.v1': '{"email":"a@b.c"}',
      'other.app': 'keep out',
    });
    const backup = makeUpdateBackup('1.0.47', '1.0.49', s, 1000);
    expect(backup?.recordCount).toBe(2);
    expect(backup?.fromVersion).toBe('1.0.47');
    expect(verifyUpdateBackup(backup!).ok).toBe(true);
  });

  it('detects a damaged backup and refuses restore', () => {
    const s = fakeStorage({ 'vidora.accounts.v1': '[]' });
    const backup = makeUpdateBackup('1.0.47', '1.0.49', s)!;
    backup.entries['vidora.accounts.v1'] = 'tampered';
    expect(verifyUpdateBackup(backup).ok).toBe(false);
    s.setItem('vexora.updateBackup.v1', JSON.stringify(backup));
    expect(restoreUpdateBackup(s).ok).toBe(false);
  });

  it('restores records after data loss', () => {
    const s = fakeStorage({ 'vidora.accounts.v1': '[{"email":"a@b.c"}]', 'vidora.draftSaveTo.v1': 'D:/x' });
    makeUpdateBackup('1.0.47', '1.0.49', s);
    s.map.delete('vidora.accounts.v1');
    s.setItem('vidora.draftSaveTo.v1', 'broken');
    const r = restoreUpdateBackup(s);
    expect(r.ok).toBe(true);
    expect(s.getItem('vidora.accounts.v1')).toContain('a@b.c');
    expect(s.getItem('vidora.draftSaveTo.v1')).toBe('D:/x');
  });

  it('health check passes on the new version and records it', () => {
    const s = fakeStorage({ 'vidora.accounts.v1': '[]' });
    makeUpdateBackup('1.0.47', '1.0.49', s);
    expect(runPostUpdateHealthCheck('1.0.47', true, s)).toBeNull(); // not installed yet
    const record = runPostUpdateHealthCheck('1.0.49', true, s);
    expect(record?.ok).toBe(true);
    expect(readHealthRecord(s)?.version).toBe('1.0.49');
    expect(runPostUpdateHealthCheck('1.0.49', true, s)).toBeNull(); // marker cleared
  });

  it('health check fails honestly on corrupt auth store', () => {
    const s = fakeStorage({ 'vidora.accounts.v1': '{not json' });
    makeUpdateBackup('1.0.47', '1.0.49', s);
    const record = runPostUpdateHealthCheck('1.0.49', true, s);
    expect(record?.ok).toBe(false);
    expect(record?.checks.authReadable).toBe(false);
  });
});
