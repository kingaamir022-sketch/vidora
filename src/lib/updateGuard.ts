// v1.0.48 item 1 — one-tap update transaction guard.
// Before an update installs, every app key in localStorage (accounts,
// session, settings, projects index, favourites — all vidora.*/vexora.*)
// is snapshotted with a version stamp + checksum. On the first launch
// after the update a health check runs (version matches, auth store
// readable, storage writable); the result is recorded. If it fails the
// UI shows a plain Roman Urdu recovery notice with a one-click restore
// of the snapshot. The Electron main process separately copies
// userData/auth-store.json into userData/backups/ before quitAndInstall.
//
// Honest limit: the installer is unsigned (no code-signing
// certificate), so Windows SmartScreen may warn. electron-updater
// still verifies the downloaded file's sha512 against the release
// manifest (latest.yml) before install — that hash check is real,
// the publisher signature is not there yet.

export const UPDATE_BACKUP_KEY = 'vexora.updateBackup.v1';
export const PENDING_UPDATE_KEY = 'vexora.pendingUpdate.v1';
export const HEALTH_KEY = 'vexora.health.v1';

export interface UpdateBackup {
  fromVersion: string;
  toVersion: string;
  at: number;
  entries: Record<string, string>;
  recordCount: number;
  checksum: string;
}

export interface PendingUpdate {
  fromVersion: string;
  toVersion: string;
  at: number;
}

export interface HealthRecord {
  at: number;
  version: string;
  fromVersion: string | null;
  ok: boolean;
  checks: { versionMatch: boolean; authReadable: boolean; storageWritable: boolean; rendered: boolean };
  detail: string;
}

/** Small deterministic checksum (FNV-1a 32-bit, hex) — integrity, not security. */
export function checksumOf(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function entriesChecksum(entries: Record<string, string>): string {
  const keys = Object.keys(entries).sort();
  return checksumOf(keys.map((k) => `${k}=${entries[k]}`).join('\n'));
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** Snapshot every app key. Never snapshots the backup/pending keys themselves. */
export function collectAppEntries(storage: StorageLike): Record<string, string> {
  const entries: Record<string, string> = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key) continue;
    if (key === UPDATE_BACKUP_KEY || key === PENDING_UPDATE_KEY || key === HEALTH_KEY) continue;
    if (!key.startsWith('vidora.') && !key.startsWith('vexora.')) continue;
    const value = storage.getItem(key);
    if (value !== null) entries[key] = value;
  }
  return entries;
}

export function makeUpdateBackup(
  fromVersion: string,
  toVersion: string,
  storage: StorageLike | null = defaultStorage(),
  now = Date.now(),
): UpdateBackup | null {
  if (!storage) return null;
  const entries = collectAppEntries(storage);
  const backup: UpdateBackup = {
    fromVersion,
    toVersion,
    at: now,
    entries,
    recordCount: Object.keys(entries).length,
    checksum: entriesChecksum(entries),
  };
  try {
    storage.setItem(UPDATE_BACKUP_KEY, JSON.stringify(backup));
    const pending: PendingUpdate = { fromVersion, toVersion, at: now };
    storage.setItem(PENDING_UPDATE_KEY, JSON.stringify(pending));
  } catch {
    return null; // quota — install still proceeds, main-process copy remains
  }
  return backup;
}

export function readUpdateBackup(storage: StorageLike | null = defaultStorage()): UpdateBackup | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(UPDATE_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UpdateBackup;
    if (!parsed || typeof parsed !== 'object' || !parsed.entries) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Verify a backup before trusting it: counts + checksum must match. */
export function verifyUpdateBackup(backup: UpdateBackup): { ok: boolean; detail: string } {
  const count = Object.keys(backup.entries).length;
  if (count !== backup.recordCount) {
    return { ok: false, detail: `Record count mismatch: backup says ${backup.recordCount}, file has ${count}.` };
  }
  const sum = entriesChecksum(backup.entries);
  if (sum !== backup.checksum) {
    return { ok: false, detail: 'Checksum mismatch — backup file is damaged.' };
  }
  return { ok: true, detail: `${count} records, checksum OK.` };
}

export function restoreUpdateBackup(storage: StorageLike | null = defaultStorage()): { ok: boolean; detail: string; restored: number } {
  if (!storage) return { ok: false, detail: 'Storage unavailable.', restored: 0 };
  const backup = readUpdateBackup(storage);
  if (!backup) return { ok: false, detail: 'Koi backup nahi mila.', restored: 0 };
  const verified = verifyUpdateBackup(backup);
  if (!verified.ok) return { ok: false, detail: verified.detail, restored: 0 };
  let restored = 0;
  for (const [key, value] of Object.entries(backup.entries)) {
    try {
      storage.setItem(key, value);
      restored++;
    } catch {
      return { ok: false, detail: `Restore ruk gaya: ${key}`, restored };
    }
  }
  return { ok: true, detail: `${restored} records wapas aa gaye (v${backup.fromVersion} backup).`, restored };
}

export function readPendingUpdate(storage: StorageLike | null = defaultStorage()): PendingUpdate | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(PENDING_UPDATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingUpdate;
    return parsed && typeof parsed.toVersion === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * First-launch health check after an update. Pure given storage +
 * version + rendered flag, so tests cover every branch. Records the
 * result and clears the pending marker only when the version moved.
 */
export function runPostUpdateHealthCheck(
  currentVersion: string,
  rendered: boolean,
  storage: StorageLike | null = defaultStorage(),
  now = Date.now(),
): HealthRecord | null {
  if (!storage) return null;
  const pending = readPendingUpdate(storage);
  if (!pending) return null;
  if (pending.toVersion === pending.fromVersion) return null;
  // Still on the old version (install not done yet) — wait.
  if (currentVersion === pending.fromVersion) return null;

  const versionMatch = currentVersion === pending.toVersion;
  let authReadable = true;
  const accountsRaw = storage.getItem('vidora.accounts.v1');
  if (accountsRaw !== null) {
    try {
      const parsed = JSON.parse(accountsRaw);
      authReadable = Array.isArray(parsed);
    } catch {
      authReadable = false;
    }
  }
  let storageWritable = true;
  try {
    storage.setItem('vexora.health.probe', String(now));
    storage.removeItem('vexora.health.probe');
  } catch {
    storageWritable = false;
  }
  const checks = { versionMatch, authReadable, storageWritable, rendered };
  const ok = versionMatch && authReadable && storageWritable && rendered;
  const record: HealthRecord = {
    at: now,
    version: currentVersion,
    fromVersion: pending.fromVersion,
    ok,
    checks,
    detail: ok
      ? `Update v${pending.fromVersion} → v${currentVersion} theek ho gaya.`
      : `Update ke baad masla: ${Object.entries(checks).filter(([, v]) => !v).map(([k]) => k).join(', ')}`,
  };
  try {
    storage.setItem(HEALTH_KEY, JSON.stringify(record));
    storage.removeItem(PENDING_UPDATE_KEY);
  } catch {
    // Recording is best-effort; the record is still returned to the UI.
  }
  return record;
}

export function readHealthRecord(storage: StorageLike | null = defaultStorage()): HealthRecord | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(HEALTH_KEY);
    return raw ? (JSON.parse(raw) as HealthRecord) : null;
  } catch {
    return null;
  }
}
