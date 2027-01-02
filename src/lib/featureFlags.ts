// v1.0.49 — feature flags with gradual rollout + kill switch.
//
// A new feature ships dark, then opens to 1% -> 5% -> 25% -> 100% of
// installs. Each install has a stable random installId; a flag's
// bucket for that install is a deterministic hash in [0,100), so the
// same install always lands in the same bucket for a flag and raising
// the rollout percent only ever adds installs, never removes them.
//
// Remote config without a new version: flags.json in the repo root is
// fetched from raw.githubusercontent.com on launch (and by manual
// refresh in Owner Panel -> System). Honest limit: there is no push
// server, so a remote kill switch takes effect on next launch or
// manual refresh, not instantly on already-running apps. Offline or
// invalid remote data falls back to the last good cached copy, then
// to the bundled defaults below. Local Owner Panel overrides win over
// remote values on this install (for testing), and the panel can
// export an updated flags.json to publish for everyone.

import { useEffect, useState } from 'react';

export type RolloutPercent = 0 | 1 | 5 | 25 | 100;
export const ROLLOUT_STEPS: RolloutPercent[] = [0, 1, 5, 25, 100];

export interface FeatureFlag {
  key: string;
  name: string;
  owner: string;
  /** ISO date (YYYY-MM-DD); after this the flag must be cleaned up. */
  expiry: string;
  rolloutPercent: RolloutPercent;
  killSwitch: boolean;
  /** Value when rollout/kill logic cannot decide (unknown install). */
  defaultEnabled: boolean;
}

export const FLAGS_REMOTE_URL =
  'https://raw.githubusercontent.com/kingaamir022-sketch/vidora/main/flags.json';

export const BUNDLED_FLAGS: FeatureFlag[] = [
  {
    key: 'ai-tools',
    name: 'AI tools (panels + generation)',
    owner: 'Muhammad Aamir',
    expiry: '2027-06-30',
    rolloutPercent: 100,
    killSwitch: false,
    defaultEnabled: true,
  },
  {
    key: 'passkey-unlock',
    name: 'Passkey / device unlock login',
    owner: 'Muhammad Aamir',
    expiry: '2027-06-30',
    rolloutPercent: 100,
    killSwitch: false,
    defaultEnabled: true,
  },
  {
    key: 'sbom-view',
    name: 'Signed SBOM view (Owner Panel)',
    owner: 'Muhammad Aamir',
    expiry: '2027-06-30',
    rolloutPercent: 100,
    killSwitch: false,
    defaultEnabled: true,
  },
];

export const INSTALL_ID_KEY = 'vexora.installId.v1';
export const FLAG_OVERRIDES_KEY = 'vexora.flagOverrides.v1';
export const FLAG_REMOTE_CACHE_KEY = 'vexora.flagRemoteCache.v1';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** Stable per-install id, created once and persisted. */
export function getInstallId(storage: StorageLike | null = defaultStorage()): string {
  if (!storage) return 'no-storage-install';
  let id = storage.getItem(INSTALL_ID_KEY);
  if (!id) {
    const rand = Math.random().toString(36).slice(2, 10);
    id = `inst-${Date.now().toString(36)}-${rand}`;
    try {
      storage.setItem(INSTALL_ID_KEY, id);
    } catch {
      /* private mode: bucket stays stable for this session only */
    }
  }
  return id;
}

/** Deterministic bucket in [0,100) for (flagKey, installId). */
export function flagBucket(flagKey: string, installId: string): number {
  const text = `${flagKey}:${installId}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // Murmur3 fmix finalizer so similar install ids spread uniformly.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) % 100;
}

export function flagEnabledFor(flag: FeatureFlag, installId: string): boolean {
  if (flag.killSwitch) return false;
  if (flag.rolloutPercent >= 100) return true;
  if (flag.rolloutPercent <= 0) return false;
  return flagBucket(flag.key, installId) < flag.rolloutPercent;
}

export function isFlagExpired(flag: FeatureFlag, today = new Date()): boolean {
  const expiry = new Date(`${flag.expiry}T23:59:59`);
  return Number.isFinite(expiry.getTime()) && today.getTime() > expiry.getTime();
}

/* ------------------------------------------------------------------ */
/* Remote config parsing/validation                                    */
/* ------------------------------------------------------------------ */

function isRolloutStep(v: unknown): v is RolloutPercent {
  return v === 0 || v === 1 || v === 5 || v === 25 || v === 100;
}

/** Validate unknown JSON into flags; returns null when invalid. */
export function parseFlagsConfig(data: unknown): FeatureFlag[] | null {
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as { flags?: unknown }).flags)
      ? (data as { flags: unknown[] }).flags
      : null;
  if (!list || list.length === 0) return null;
  const out: FeatureFlag[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') return null;
    const f = raw as Record<string, unknown>;
    if (typeof f.key !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(f.key)) return null;
    if (typeof f.name !== 'string' || !f.name.trim()) return null;
    if (typeof f.owner !== 'string' || !f.owner.trim()) return null;
    if (typeof f.expiry !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(f.expiry)) return null;
    if (!isRolloutStep(f.rolloutPercent)) return null;
    if (typeof f.killSwitch !== 'boolean') return null;
    out.push({
      key: f.key,
      name: f.name,
      owner: f.owner,
      expiry: f.expiry,
      rolloutPercent: f.rolloutPercent,
      killSwitch: f.killSwitch,
      defaultEnabled: typeof f.defaultEnabled === 'boolean' ? f.defaultEnabled : true,
    });
  }
  // Duplicate keys make the config ambiguous — refuse the whole file.
  if (new Set(out.map((f) => f.key)).size !== out.length) return null;
  return out;
}

export function serializeFlagsConfig(flags: FeatureFlag[]): string {
  return JSON.stringify({ version: 1, flags }, null, 2) + '\n';
}

/* ------------------------------------------------------------------ */
/* Effective flags: bundled <- remote cache <- local overrides         */
/* ------------------------------------------------------------------ */

export type FlagOverrides = Record<string, Partial<Pick<FeatureFlag, 'rolloutPercent' | 'killSwitch'>>>;

export function readOverrides(storage: StorageLike | null = defaultStorage()): FlagOverrides {
  if (!storage) return {};
  try {
    const raw = storage.getItem(FLAG_OVERRIDES_KEY);
    const parsed = raw ? (JSON.parse(raw) as FlagOverrides) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function readRemoteCache(storage: StorageLike | null = defaultStorage()): FeatureFlag[] | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(FLAG_REMOTE_CACHE_KEY);
    return raw ? parseFlagsConfig(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function effectiveFlags(storage: StorageLike | null = defaultStorage()): FeatureFlag[] {
  const byKey = new Map<string, FeatureFlag>();
  for (const f of BUNDLED_FLAGS) byKey.set(f.key, { ...f });
  for (const f of readRemoteCache(storage) ?? []) byKey.set(f.key, { ...f });
  const overrides = readOverrides(storage);
  for (const [key, o] of Object.entries(overrides)) {
    const base = byKey.get(key);
    if (!base || !o) continue;
    if (isRolloutStep(o.rolloutPercent)) base.rolloutPercent = o.rolloutPercent;
    if (typeof o.killSwitch === 'boolean') base.killSwitch = o.killSwitch;
  }
  return [...byKey.values()];
}

function notifyFlagsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('vexora:flags'));
  }
}

export function setFlagOverride(
  key: string,
  patch: Partial<Pick<FeatureFlag, 'rolloutPercent' | 'killSwitch'>>,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return;
  const overrides = readOverrides(storage);
  overrides[key] = { ...overrides[key], ...patch };
  storage.setItem(FLAG_OVERRIDES_KEY, JSON.stringify(overrides));
  notifyFlagsChanged();
}

export function clearFlagOverrides(storage: StorageLike | null = defaultStorage()): void {
  storage?.removeItem(FLAG_OVERRIDES_KEY);
  notifyFlagsChanged();
}

export function isEnabled(key: string, storage: StorageLike | null = defaultStorage()): boolean {
  const flag = effectiveFlags(storage).find((f) => f.key === key);
  if (!flag) return false;
  return flagEnabledFor(flag, getInstallId(storage));
}

/**
 * Fetch remote flags.json. On success the validated config becomes
 * the cached copy; on any failure (offline, HTTP error, invalid
 * schema) the last good cache / bundled defaults stay in effect.
 */
export async function refreshRemoteFlags(
  fetchFn: typeof fetch = (...args) => fetch(...args),
  storage: StorageLike | null = defaultStorage(),
): Promise<{ ok: boolean; source: 'remote' | 'cache' | 'bundled'; message: string }> {
  try {
    const res = await fetchFn(FLAGS_REMOTE_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const parsed = parseFlagsConfig(await res.json());
    if (!parsed) throw new Error('invalid flags.json');
    storage?.setItem(FLAG_REMOTE_CACHE_KEY, JSON.stringify({ version: 1, flags: parsed }));
    notifyFlagsChanged();
    return { ok: true, source: 'remote', message: `Remote flags load ho gaye (${parsed.length} flags).` };
  } catch (err) {
    const cached = readRemoteCache(storage);
    return {
      ok: false,
      source: cached ? 'cache' : 'bundled',
      message: cached
        ? 'Remote flags nahi mile — last good cached copy chal rahi hai.'
        : 'Remote flags nahi mile — app ke andar wali default flags chal rahi hain.',
    };
  }
}

/** v1.0.50: flag key -> enabled snapshot for privacy-safe metrics.
 * Keys come from the fixed registry only (bounded cardinality). */
export function flagStateSnapshot(storage: StorageLike | null = defaultStorage()): Record<string, boolean> {
  const installId = getInstallId(storage);
  const out: Record<string, boolean> = {};
  for (const f of effectiveFlags(storage)) out[f.key] = flagEnabledFor(f, installId);
  return out;
}

/** React hook: re-renders when flags change (override/remote refresh). */
export function useFlag(key: string): boolean {
  const [enabled, setEnabled] = useState(() => isEnabled(key));
  useEffect(() => {
    const onChange = () => setEnabled(isEnabled(key));
    window.addEventListener('vexora:flags', onChange);
    onChange();
    return () => window.removeEventListener('vexora:flags', onChange);
  }, [key]);
  return enabled;
}
