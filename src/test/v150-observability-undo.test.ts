import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  SLOS,
  allSloReports,
  exportMetricsJson,
  readMetrics,
  recordMetric,
  redactText,
  redactValue,
  sloReport,
  worstBudgetState,
  type MetricEvent,
} from '../lib/observability';
import {
  TRASH_RETENTION_DAYS,
  VERSION_CAP,
  listVersions,
  loadTrash,
  moveToTrash,
  permanentlyDeleteFromTrash,
  purgeExpiredTrash,
  restoreFromTrash,
  restoreVersion,
  snapshotProject,
  trashDaysLeft,
  versionDiffSummary,
} from '../lib/projectTrash';
import { SAMPLE_PROJECT, type VidoraProject } from '../schema/project';

function memStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const ev = (patch: Partial<MetricEvent>): MetricEvent => ({
  at: new Date().toISOString(),
  env: 'desktop',
  flags: {},
  kind: 'export',
  outcome: 'success',
  version: '1.0.50',
  ...patch,
});

const project = (patch: Partial<VidoraProject> = {}): VidoraProject => ({
  ...structuredClone(SAMPLE_PROJECT),
  id: 'project-test-1',
  name: 'Test Project',
  ...patch,
});

describe('v1.0.50 item 1 — privacy-safe observability (P32)', () => {
  it('redacts emails, tokens, paths, urls and phone numbers', () => {
    const dirty =
      'user kingaamir022@gmail.com token=abc123secret Bearer xyz987 path C:\\Users\\Aamir\\Videos\\a.mp4 /home/aamir/secret.txt https://example.com/reset?token=zzz phone 0328 7468640';
    const clean = redactText(dirty);
    expect(clean).not.toContain('kingaamir022@gmail.com');
    expect(clean).not.toContain('abc123secret');
    expect(clean).not.toContain('xyz987');
    expect(clean).not.toContain('Aamir\\Videos');
    expect(clean).not.toContain('/home/aamir');
    expect(clean).not.toContain('token=zzz');
    expect(clean).not.toContain('0328');
    expect(clean).toContain('[email]');
    expect(clean).toContain('[path]');
  });

  it('redactValue drops secret-looking keys deeply', () => {
    const out = redactValue({ user: { email: 'a@b.com', name: 'x' }, apiKey: 'zzz', nested: [{ password: 'p', ok: 1 }] }) as Record<string, unknown>;
    expect(JSON.stringify(out)).not.toContain('a@b.com');
    expect(JSON.stringify(out)).not.toContain('zzz');
    expect(JSON.stringify(out)).toContain('"ok":1');
  });

  it('recordMetric forces fixed labels (cardinality guard)', () => {
    const storage = memStorage();
    (globalThis as Record<string, unknown>).localStorage = storage;
    const e = recordMetric({
      // @ts-expect-error deliberate free-form labels must be coerced away
      kind: 'user-kingaamir022@gmail.com',
      outcome: 'success',
      version: 'not-a-version;evil',
      flags: { 'ai-tools': true, 'bad key with spaces': true },
    });
    expect(e.kind).toBe('error');
    expect(e.version).toBe('unknown');
    expect(Object.keys(e.flags)).toEqual(['ai-tools']);
    expect(readMetrics().length).toBeGreaterThan(0);
  });

  it('SLO budget math: ok, warning, exhausted, no-data', () => {
    const def = SLOS.find((s) => s.kind === 'export')!; // 98%
    const ok = sloReport(Array.from({ length: 100 }, () => ev({})), def);
    expect(ok.sli).toBe(1);
    expect(ok.state).toBe('ok');
    expect(ok.budgetRemaining).toBe(2);

    const warn = sloReport(
      [...Array.from({ length: 98 }, () => ev({})), ev({ outcome: 'failure' }), ev({ outcome: 'failure' })],
      def,
    );
    expect(warn.budgetRemaining).toBe(0);
    expect(warn.state).toBe('warning');
    expect(warn.burnRate).toBe(1);

    const bad = sloReport(
      [...Array.from({ length: 90 }, () => ev({})), ...Array.from({ length: 10 }, () => ev({ outcome: 'failure' }))],
      def,
    );
    expect(bad.state).toBe('exhausted');
    expect(bad.budgetRemaining).toBeLessThan(0);
    expect(bad.burnRate).toBeGreaterThan(1);
    expect(bad.budgetAction).toContain('rollout rok');

    expect(sloReport([], def).state).toBe('no-data');
    expect(worstBudgetState(allSloReports([ev({ outcome: 'failure' })]))).toBe('exhausted');
  });

  it('old events fall out of the rolling window', () => {
    const def = SLOS.find((s) => s.kind === 'launch')!;
    const old = ev({ at: new Date(Date.now() - 40 * 24 * 3600 * 1000).toISOString(), kind: 'launch', outcome: 'failure' });
    expect(sloReport([old], def).state).toBe('no-data');
  });

  it('export JSON is redacted and carries reports', () => {
    const json = exportMetricsJson([ev({})]);
    const parsed = JSON.parse(json) as { reports: unknown[]; events: unknown[] };
    expect(parsed.reports).toHaveLength(SLOS.length);
    expect(parsed.events).toHaveLength(1);
    expect(json).not.toMatch(/@gmail|Bearer|C:\\\\/);
  });

  it('wiring: App records launch/update, export queue records export, Owner Panel shows SLO card', () => {
    const app = readFileSync('src/App.tsx', 'utf8');
    expect(app).toContain("kind: 'launch'");
    expect(app).toContain("kind: 'update'");
    expect(app).toContain('installErrorMetrics');
    const queue = readFileSync('src/lib/exportQueue.ts', 'utf8');
    expect(queue).toContain("kind: 'export'");
    const owner = readFileSync('src/components/OwnerPanel.tsx', 'utf8');
    expect(owner).toContain('SloHealthSection');
    expect(owner).toContain('error budget');
  });
});

describe('v1.0.50 item 2 — undo-first trash + version history (P32)', () => {
  it('delete is soft: trash, restore brings the project back intact', () => {
    const storage = memStorage();
    const p = project();
    const entries = moveToTrash(p, new Date('2027-01-02T00:00:00Z'), storage);
    expect(entries).toHaveLength(1);
    expect(entries[0].purgeAt).toBe('2027-02-01T00:00:00.000Z'); // +30 din
    expect(trashDaysLeft(entries[0], new Date('2027-01-02T00:00:00Z'))).toBe(TRASH_RETENTION_DAYS);
    const { entries: after, project: restored } = restoreFromTrash(p.id, storage);
    expect(after).toHaveLength(0);
    expect(restored?.name).toBe('Test Project');
    expect(loadTrash(storage)).toHaveLength(0);
  });

  it('retention purge hard-deletes after 30 days (fake clock) and erases versions', () => {
    const storage = memStorage();
    const p = project();
    snapshotProject(p, new Date('2027-01-01T00:00:00Z'), storage);
    moveToTrash(p, new Date('2027-01-02T00:00:00Z'), storage);
    const early = purgeExpiredTrash(new Date('2027-01-20T00:00:00Z'), storage);
    expect(early.purgedIds).toHaveLength(0);
    expect(early.entries).toHaveLength(1);
    const late = purgeExpiredTrash(new Date('2027-02-02T00:00:00Z'), storage);
    expect(late.purgedIds).toEqual([p.id]);
    expect(late.entries).toHaveLength(0);
    expect(listVersions(p.id, storage)).toHaveLength(0);
  });

  it('permanent delete only from trash and erases versions', () => {
    const storage = memStorage();
    const p = project();
    snapshotProject(p, new Date(), storage);
    moveToTrash(p, new Date(), storage);
    const after = permanentlyDeleteFromTrash(p.id, storage);
    expect(after).toHaveLength(0);
    expect(listVersions(p.id, storage)).toHaveLength(0);
  });

  it('version snapshots dedupe and cap at 20', () => {
    const storage = memStorage();
    const p = project();
    snapshotProject(p, new Date('2027-01-02T00:00:00Z'), storage);
    snapshotProject(p, new Date('2027-01-02T00:01:00Z'), storage); // identical -> dedupe
    expect(listVersions(p.id, storage)).toHaveLength(1);
    for (let i = 0; i < VERSION_CAP + 5; i++) {
      snapshotProject({ ...p, name: `Name ${i}` }, new Date(Date.now() + i * 1000), storage);
    }
    expect(listVersions(p.id, storage)).toHaveLength(VERSION_CAP);
  });

  it('restore creates new current version and keeps pre-restore state in history', () => {
    const storage = memStorage();
    const v1 = project({ name: 'Purana Naam' });
    snapshotProject(v1, new Date('2027-01-02T00:00:00Z'), storage);
    const current = project({ name: 'Naya Naam' });
    const restored = restoreVersion(v1.id, '2027-01-02T00:00:00.000Z', current, new Date('2027-01-03T00:00:00Z'), storage);
    expect(restored?.name).toBe('Purana Naam');
    expect(restored?.id).toBe(v1.id);
    const names = listVersions(v1.id, storage).map((v) => v.project.name);
    expect(names).toContain('Naya Naam'); // restore reversible hai
    expect(names).toContain('Purana Naam');
  });

  it('diff summary is honest counts', () => {
    const storage = memStorage();
    const p = project();
    const [version] = snapshotProject(p, new Date(), storage);
    expect(versionDiffSummary(version, p)).toContain('clips barabar');
  });

  it('wiring: store soft-deletes with undo toast, Dashboard has Trash + history + Undo', () => {
    const store = readFileSync('src/store/projectStore.ts', 'utf8');
    expect(store).toContain('moveToTrash(target)');
    expect(store).toContain('undoToast');
    expect(store).toContain('snapshotProject(full)');
    const dash = readFileSync('src/components/Dashboard.tsx', 'utf8');
    expect(dash).toContain('Trash ({trash.length})');
    expect(dash).toContain('Version history');
    expect(dash).toContain('onClick={undoTrash}');
    expect(dash).not.toContain("This can&rsquo;t be undone");
    expect(dash).toContain('Hamesha ke liye delete');
  });
});
