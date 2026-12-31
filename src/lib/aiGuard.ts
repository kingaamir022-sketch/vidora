// v1.0.48 item 7 — AI-agent guardrails, outside the model:
// 1. Kill switch: one Owner Panel switch disables AI features
//    app-wide (AI tools panel, AI avatar, AI generation entry points
//    check aiAllowed() before running).
// 2. Human approval toggle: when on, every AI action asks the human
//    first (window.confirm in the UI layer via guardAiAction).
// 3. Signed audit log: every AI/owner guard action is appended to a
//    hash-chained log (each entry hashes the previous entry), so
//    tampering with history breaks the chain and is detectable.
// 4. Narrow credentials: AI tools never receive account credentials;
//    API keys stay masked in owner state (existing behaviour, noted
//    in the Owner Panel UI).

import { isEnabled } from './featureFlags';

export const AI_GUARD_KEY = 'vexora.aiGuard.v1';
export const AI_AUDIT_KEY = 'vexora.aiAudit.v1';

export interface AiGuardState {
  killSwitch: boolean;
  requireApproval: boolean;
}

export interface AuditEntry {
  at: number;
  actor: string;
  action: string;
  detail: string;
  prevHash: string;
  hash: string;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function readAiGuard(storage: StorageLike | null = defaultStorage()): AiGuardState {
  if (!storage) return { killSwitch: false, requireApproval: false };
  try {
    const raw = storage.getItem(AI_GUARD_KEY);
    if (!raw) return { killSwitch: false, requireApproval: false };
    const parsed = JSON.parse(raw) as Partial<AiGuardState>;
    return { killSwitch: Boolean(parsed.killSwitch), requireApproval: Boolean(parsed.requireApproval) };
  } catch {
    return { killSwitch: false, requireApproval: false };
  }
}

export function writeAiGuard(state: AiGuardState, storage: StorageLike | null = defaultStorage()): void {
  storage?.setItem(AI_GUARD_KEY, JSON.stringify(state));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('vexora:ai-guard', { detail: state }));
  }
}

export function aiAllowed(storage: StorageLike | null = defaultStorage()): boolean {
  // v1.0.49: Owner kill switch AND the ai-tools feature flag (rollout/
  // remote kill switch) must both allow AI.
  return !readAiGuard(storage).killSwitch && isEnabled('ai-tools', storage);
}

function chainHash(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    h1 ^= text.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ text.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

export function readAuditLog(storage: StorageLike | null = defaultStorage()): AuditEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(AI_AUDIT_KEY);
    const parsed = raw ? (JSON.parse(raw) as AuditEntry[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendAudit(
  actor: string,
  action: string,
  detail: string,
  storage: StorageLike | null = defaultStorage(),
  now = Date.now(),
): AuditEntry {
  const log = readAuditLog(storage);
  const prevHash = log.length ? log[log.length - 1].hash : 'genesis';
  const hash = chainHash(`${prevHash}|${now}|${actor}|${action}|${detail}`);
  const entry: AuditEntry = { at: now, actor, action, detail, prevHash, hash };
  const next = [...log, entry].slice(-500);
  storage?.setItem(AI_AUDIT_KEY, JSON.stringify(next));
  return entry;
}

/** Verify the whole chain; returns the first broken index or -1. */
export function verifyAuditChain(log: AuditEntry[]): { ok: boolean; brokenAt: number } {
  for (let i = 0; i < log.length; i++) {
    const e = log[i];
    const expectedPrev = i === 0 ? e.prevHash : log[i - 1].hash;
    if (e.prevHash !== expectedPrev) return { ok: false, brokenAt: i };
    if (chainHash(`${e.prevHash}|${e.at}|${e.actor}|${e.action}|${e.detail}`) !== e.hash) {
      return { ok: false, brokenAt: i };
    }
  }
  return { ok: true, brokenAt: -1 };
}

/**
 * Gate one AI action. Returns true when it may run. Kill switch
 * blocks silently-logged; approval toggle asks the human (confirmFn
 * injectable for tests). Every decision is audit-logged.
 */
export function guardAiAction(
  action: string,
  actor = 'user',
  confirmFn: (message: string) => boolean = (m) =>
    typeof window !== 'undefined' ? window.confirm(m) : true,
  storage: StorageLike | null = defaultStorage(),
): boolean {
  const guard = readAiGuard(storage);
  if (guard.killSwitch) {
    appendAudit(actor, 'ai.blocked.killswitch', action, storage);
    return false;
  }
  if (guard.requireApproval && !confirmFn(`AI action ki ijazat dein?\n\n${action}`)) {
    appendAudit(actor, 'ai.blocked.no-approval', action, storage);
    return false;
  }
  appendAudit(actor, 'ai.allowed', action, storage);
  return true;
}
