import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  backupOwnerState,
  exportOwnerJson,
  importOwnerJson,
  listBackups,
  mutateOwnerState,
  ownerRecordCounts,
  loadOwnerState,
  restoreBackup,
  verifyBackupJson,
} from '../lib/ownerPanel';
import { OWNER_EMAIL, __resetAuthCacheForTests } from '../lib/auth';
import { __resetOwnerPanelForTests } from '../lib/ownerPanel';
import { base64UrlDecode, base64UrlEncode, readPasskey, registerPasskey, unlockWithPasskey } from '../lib/passkey';
import { loadSbom, signedSbom, verifySbomSignature } from '../lib/sbom';
import { aiAllowed, appendAudit, guardAiAction, readAuditLog, verifyAuditChain, writeAiGuard } from '../lib/aiGuard';
import { imageGuardDecision } from '../lib/media';

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string): string | null { return this.data.has(key) ? (this.data.get(key) as string) : null; }
  setItem(key: string, value: string): void { this.data.set(key, String(value)); }
  removeItem(key: string): void { this.data.delete(key); }
  clear(): void { this.data.clear(); }
}

beforeEach(() => {
  (globalThis as { localStorage?: unknown }).localStorage = new MemoryStorage();
  __resetAuthCacheForTests();
  __resetOwnerPanelForTests();
});

afterEach(() => {
  __resetOwnerPanelForTests();
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

describe('v1.0.48 item 4 verified restore drill', () => {
  it('backup records checksum + counts; restore verifies then applies', () => {
    mutateOwnerState(OWNER_EMAIL, 'settings.manage', 'settings.name', (d) => { d.settings.appName = 'Drill'; });
    const meta = backupOwnerState('drill');
    expect(meta.checksum).toBeTruthy();
    expect(meta.counts?.users).toBe(ownerRecordCounts(loadOwnerState()).users);
    mutateOwnerState(OWNER_EMAIL, 'settings.manage', 'settings.name', (d) => { d.settings.appName = 'Changed'; });
    const restored = restoreBackup(OWNER_EMAIL, meta.id);
    expect(restored.settings.appName).toBe('Drill');
  });

  it('tampered export is refused before applying', () => {
    const json = exportOwnerJson();
    const envelope = JSON.parse(json);
    envelope.state.settings.appName = 'Tampered';
    expect(() => importOwnerJson(OWNER_EMAIL, JSON.stringify(envelope))).toThrow(/Checksum|match nahi/);
    expect(loadOwnerState().settings.appName).not.toBe('Tampered');
  });

  it('round-trip export/import with representative records', () => {
    mutateOwnerState(OWNER_EMAIL, 'settings.manage', 'settings.name', (d) => {
      d.settings.appName = 'RoundTrip';
      d.coupons.push({ id: 'c1', code: 'TEST10', percentOff: 10, active: true, uses: 0, maxUses: 5 } as never);
    });
    const json = exportOwnerJson();
    const verified = verifyBackupJson(JSON.stringify(JSON.parse(json).state), {
      id: 'x', at: 0, label: 'x', size: 0,
      checksum: JSON.parse(json).checksum, counts: JSON.parse(json).counts,
    });
    expect(verified.ok).toBe(true);
    mutateOwnerState(OWNER_EMAIL, 'settings.manage', 'settings.name', (d) => { d.settings.appName = 'Other'; d.coupons = []; });
    const imported = importOwnerJson(OWNER_EMAIL, json);
    expect(imported.settings.appName).toBe('RoundTrip');
    expect(imported.coupons).toHaveLength(1);
    expect(listBackups().some((b) => b.label === 'Before import')).toBe(true);
  });

  it('legacy backup without checksum verifies by parse + counts, labelled', () => {
    const state = loadOwnerState();
    const verified = verifyBackupJson(JSON.stringify(state));
    expect(verified.ok).toBe(true);
    expect(verified.legacy).toBe(true);
  });
});

describe('v1.0.48 item 5 passkey device unlock', () => {
  function fakeApi() {
    const rawId = new Uint8Array([1, 2, 3, 4]).buffer;
    return {
      create: async () => ({ rawId }),
      get: async (options: CredentialRequestOptions) => {
        const challenge = new Uint8Array(options.publicKey!.challenge as ArrayBuffer);
        return {
          rawId,
          response: {
            clientDataJSON: new TextEncoder().encode(
              JSON.stringify({ challenge: base64UrlEncode(challenge) }),
            ).buffer,
          },
        };
      },
    };
  }

  it('registers and unlocks with the same credential + fresh challenge', async () => {
    const api = fakeApi();
    const record = await registerPasskey('Owner@Example.com', api as never);
    expect(record.email).toBe('owner@example.com');
    expect(readPasskey()?.credentialId).toBe(record.credentialId);
    await expect(unlockWithPasskey(api as never)).resolves.toBe('owner@example.com');
  });

  it('rejects a replayed challenge', async () => {
    const api = fakeApi();
    await registerPasskey('a@b.c', api as never);
    const replay = {
      create: api.create,
      get: async () => ({
        rawId: new Uint8Array([1, 2, 3, 4]).buffer,
        response: {
          clientDataJSON: new TextEncoder().encode(
            JSON.stringify({ challenge: base64UrlEncode(new Uint8Array([9, 9])) }),
          ).buffer,
        },
      }),
    };
    await expect(unlockWithPasskey(replay as never)).rejects.toThrow(/purana/);
  });

  it('base64url round-trips', () => {
    const bytes = new Uint8Array([0, 250, 251, 252, 253]);
    expect([...base64UrlDecode(base64UrlEncode(bytes))]).toEqual([...bytes]);
  });
});

describe('v1.0.48 item 6 signed SBOM', () => {
  it('lists components with versions and licenses', async () => {
    const SBOM = await loadSbom();
    expect(SBOM.componentCount).toBeGreaterThan(100);
    expect(SBOM.components.some((c) => c.name === 'react' && c.license !== 'Unknown')).toBe(true);
    expect(SBOM.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('signature verifies with the owner HMAC mechanism', async () => {
    const signed = await signedSbom();
    await expect(verifySbomSignature(signed.signature)).resolves.toBe(true);
    await expect(verifySbomSignature('deadbeef')).resolves.toBe(false);
  });
});

describe('v1.0.48 item 7 AI guardrails', () => {
  it('kill switch blocks AI actions and logs the block', () => {
    writeAiGuard({ killSwitch: true, requireApproval: false });
    expect(aiAllowed()).toBe(false);
    expect(guardAiAction('AI image generate')).toBe(false);
    expect(readAuditLog().some((e) => e.action === 'ai.blocked.killswitch')).toBe(true);
    writeAiGuard({ killSwitch: false, requireApproval: false });
    expect(aiAllowed()).toBe(true);
    expect(guardAiAction('AI image generate')).toBe(true);
  });

  it('approval toggle asks the human first', () => {
    writeAiGuard({ killSwitch: false, requireApproval: true });
    expect(guardAiAction('AI music', 'user', () => false)).toBe(false);
    expect(guardAiAction('AI music', 'user', () => true)).toBe(true);
  });

  it('audit chain detects tampering', () => {
    appendAudit('owner', 'ai.killswitch.on', 'x');
    appendAudit('user', 'ai.allowed', 'AI image');
    const log = readAuditLog();
    expect(verifyAuditChain(log).ok).toBe(true);
    log[0].detail = 'tampered';
    expect(verifyAuditChain(log).ok).toBe(false);
  });
});

describe('v1.0.48 item 3 low-memory image guard', () => {
  it('flags huge images, passes normal ones', () => {
    expect(imageGuardDecision(1920, 1080).huge).toBe(false);
    expect(imageGuardDecision(20000, 10000).huge).toBe(true);
    expect(imageGuardDecision(0, 0).ok).toBe(false);
  });
});
