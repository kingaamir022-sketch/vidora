import { describe, expect, it } from 'vitest';
import {
  activateAccessKey,
  canUsePro,
  currentUser,
  DriveGrantsRegistry,
  emailHash,
  generateAccessKey,
  login,
  logout,
  OWNER_EMAIL,
  parseAccessKey,
  registryEntryFor,
  signup,
  syncPlanFromRegistry,
  type Account,
  type AccountsStore,
} from '../lib/auth';
import { applyTemplate, TEMPLATE_CATALOG } from '../lib/templates';
import { proContentUsed } from '../lib/proContent';
import { SAMPLE_PROJECT } from '../schema/project';

class MemoryStore implements AccountsStore {
  accounts: Account[] = [];
  session: string | null = null;
  all() {
    return this.accounts;
  }
  get(email: string) {
    return this.accounts.find((a) => a.email === email.trim().toLowerCase());
  }
  save(account: Account) {
    this.accounts = [...this.accounts.filter((a) => a.email !== account.email), account];
  }
  sessionEmail() {
    return this.session;
  }
  setSession(email: string | null) {
    this.session = email;
  }
}

describe('v1.0.25 accounts', () => {
  it('signup hashes password, session persists, login/logout work', async () => {
    const store = new MemoryStore();
    const user = await signup('Person@Example.com', 'secret1', store);
    expect(user.email).toBe('person@example.com');
    expect(user.plan).toBe('free');
    expect(store.accounts[0].hash).not.toContain('secret1');
    expect(currentUser(store)?.email).toBe('person@example.com');
    logout(store);
    expect(currentUser(store)).toBeNull();
    await expect(login('person@example.com', 'wrong-pass', store)).rejects.toThrow('Wrong password');
    expect((await login('person@example.com', 'secret1', store)).plan).toBe('free');
    await expect(signup('person@example.com', 'secret1', store)).rejects.toThrow('already exists');
  });

  it('owner email is lifetime Ultra + owner, cannot be downgraded by key', async () => {
    const store = new MemoryStore();
    const owner = await signup(OWNER_EMAIL, 'owner-pass', store);
    expect(owner.isOwner).toBe(true);
    expect(owner.plan).toBe('ultra');
    expect(owner.planExpiresAt).toBeNull();
    const key = await generateAccessKey(OWNER_EMAIL, OWNER_EMAIL, 'pro', 7);
    const after = await activateAccessKey(OWNER_EMAIL, key, store);
    expect(after.plan).toBe('ultra');
    expect(after.planExpiresAt).toBeNull();
  });

  it('owner key activates lifetime Ultra for the bound email only', async () => {
    const store = new MemoryStore();
    await signup('friend@example.com', 'friend-pass', store);
    await signup('other@example.com', 'other-pass', store);
    const key = await generateAccessKey(OWNER_EMAIL, 'friend@example.com', 'ultra', null);
    expect((await parseAccessKey(key)).p).toBe('ultra');
    await expect(activateAccessKey('other@example.com', key, store)).rejects.toThrow('different email');
    const activated = await activateAccessKey('friend@example.com', key, store);
    expect(activated.plan).toBe('ultra');
    expect(activated.planExpiresAt).toBeNull();
    expect(canUsePro(activated)).toBe(true);
  });

  it('tampered key and non-owner key generation are rejected', async () => {
    const key = await generateAccessKey(OWNER_EMAIL, 'a@example.com', 'pro', 30);
    const tampered = key.slice(0, -1) + (key.endsWith('0') ? '1' : '0');
    await expect(parseAccessKey(tampered)).rejects.toThrow('not valid');
    await expect(generateAccessKey('a@example.com', 'b@example.com', 'pro', null)).rejects.toThrow('Only the owner');
  });

  it('timed key sets expiry; expired plan falls back to Free', async () => {
    const store = new MemoryStore();
    await signup('timed@example.com', 'timed-pass', store);
    const key = await generateAccessKey(OWNER_EMAIL, 'timed@example.com', 'pro', 30);
    const user = await activateAccessKey('timed@example.com', key, store);
    expect(user.plan).toBe('pro');
    expect(user.planExpiresAt).toBeGreaterThan(Date.now());
    store.accounts[0].planExpiresAt = Date.now() - 1000;
    expect(currentUser(store)?.plan).toBe('free');
  });

  it('Drive registry resolves hashed-email grants and syncs plan', async () => {
    const entry = await registryEntryFor('drive@example.com', 'ultra', null);
    expect(entry.emailHash).toBe(await emailHash('drive@example.com'));
    expect(JSON.stringify(entry)).not.toContain('drive@example.com');
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ grants: [entry] }), { status: 200 })) as typeof fetch;
    try {
      const registry = new DriveGrantsRegistry('https://example.invalid/grants.json');
      expect(await registry.resolve('drive@example.com')).toEqual({ expiresAt: null, plan: 'ultra' });
      expect(await registry.resolve('nobody@example.com')).toBeNull();
      const store = new MemoryStore();
      await signup('drive@example.com', 'drive-pass', store);
      const synced = await syncPlanFromRegistry('drive@example.com', store, registry);
      expect(synced?.plan).toBe('ultra');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('v1.0.25 template animations', () => {
  it('every template applies with In/Out animations and an effect segment', () => {
    const base = structuredClone(SAMPLE_PROJECT);
    for (const def of TEMPLATE_CATALOG) {
      const project = applyTemplate(base, def.id);
      expect(project, def.id).not.toBeNull();
      const clips = project!.tracks.flatMap((t) => t.clips);
      const textClips = clips.filter((c) => c.type === 'text');
      for (const clip of textClips) {
        expect(clip.animationIn.kind, `${def.id} text In`).not.toBe('none');
        expect(clip.animationOut.kind, `${def.id} text Out`).not.toBe('none');
      }
      const segments = project!.tracks.flatMap((t) => t.segments ?? []);
      expect(segments.length, `${def.id} effect segment`).toBeGreaterThan(0);
      const slots = clips.filter((c) => c.type === 'video');
      for (const slot of slots) {
        expect(slot.transitionIn, `${def.id} slot transition`).toBeDefined();
        expect(slot.animationIn.kind, `${def.id} slot In`).not.toBe('none');
      }
    }
  });

  it('template animation variety is wide across the catalog', () => {
    const base = structuredClone(SAMPLE_PROJECT);
    const inKinds = new Set<string>();
    const transitions = new Set<string>();
    const effects = new Set<string>();
    for (const def of TEMPLATE_CATALOG) {
      const project = applyTemplate(base, def.id)!;
      for (const clip of project.tracks.flatMap((t) => t.clips)) inKinds.add(clip.animationIn.kind);
      for (const clip of project.tracks.flatMap((t) => t.clips)) {
        if (clip.transitionIn) transitions.add(clip.transitionIn.type);
      }
      for (const seg of project.tracks.flatMap((t) => t.segments ?? [])) effects.add(seg.effect.name);
    }
    expect(inKinds.size).toBeGreaterThanOrEqual(10);
    expect(transitions.size).toBeGreaterThanOrEqual(5);
    expect(effects.size).toBeGreaterThanOrEqual(4);
  });

  it('proContentUsed detects Pro effects and ignores free ones', () => {
    const base = structuredClone(SAMPLE_PROJECT);
    expect(proContentUsed(base)).toEqual([]);
    const project = applyTemplate(base, TEMPLATE_CATALOG[0].id)!;
    // Template effect segment may or may not be Pro; force a known Pro
    // effect name from the catalog if present.
    const seg = project.tracks.flatMap((t) => t.segments ?? [])[0];
    seg.effect.name = 'edge-ink';
    expect(proContentUsed(project).length).toBeGreaterThan(0);
  });
});
