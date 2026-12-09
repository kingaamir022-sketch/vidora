/**
 * v1.0.25 — accounts / subscription / owner (P10 additions).
 *
 * Budget is zero and there is no rented server, so:
 * - Accounts are LOCAL to this PC/browser. Passwords are stored
 *   salted + SHA-256 hashed, never plain. Session persists locally.
 * - The owner's Google Drive is the shared store "in place of a
 *   server" (user order 2026-12-08): a grants registry JSON file in
 *   Drive, readable by anyone with the link, holds ONLY hashed
 *   emails + plan + expiry (no passwords, ever). The app reads it to
 *   resolve plans. Writing it needs the owner's Google sign-in, so
 *   the owner panel produces the registry entry to paste into that
 *   Drive file, and also generates an HMAC-signed email-bound access
 *   key as the fallback for PCs that cannot reach Drive.
 * - The data layer sits behind the AccountsStore / GrantsRegistry
 *   interfaces below so a real server can replace them later without
 *   changing UI or flows (user plan: shift when budget allows).
 *
 * Honest limits: accounts do not sync across devices; a grant cannot
 * be revoked cross-PC; the HMAC secret ships in the app
 * (PageCommand-style), so keys resist casual editing and wrong-email
 * use, not someone reading the app code; no password recovery
 * without a server.
 */

export type Plan = 'free' | 'pro' | 'ultra';

export const OWNER_EMAIL = 'kingaamir022@gmail.com';

export interface Account {
  createdAt: number;
  email: string;
  hash: string;
  plan: Plan;
  planExpiresAt: number | null;
  salt: string;
}

export interface CurrentUser {
  email: string;
  isOwner: boolean;
  plan: Plan;
  planExpiresAt: number | null;
}

export interface GrantRecord {
  createdAt: number;
  days: number | null;
  email: string;
  key: string;
  plan: Exclude<Plan, 'free'>;
}

/** One row of the Drive grants registry — hashed email only. */
export interface RegistryEntry {
  emailHash: string;
  expiresAt: number | null;
  plan: Exclude<Plan, 'free'>;
}

export interface AccountsStore {
  all(): Account[];
  get(email: string): Account | undefined;
  save(account: Account): void;
  sessionEmail(): string | null;
  setSession(email: string | null): void;
}

export interface GrantsRegistry {
  /** Resolve a plan from the shared registry; null = no grant. */
  resolve(email: string): Promise<{ expiresAt: number | null; plan: Exclude<Plan, 'free'> } | null>;
}

const ACCOUNTS_KEY = 'vidora.accounts.v1';
const SESSION_KEY = 'vidora.session.v1';
const GRANTS_KEY = 'vidora.grants.v1';
export const REGISTRY_URL_KEY = 'vidora.grants.registryUrl.v1';

// PageCommand-style signing secret. Ships in the app by design under
// the no-server constraint; see the honest-limits note above.
const KEY_SECRET = 'vidora-access-key-v1-owner-signed';

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export class LocalAccountsStore implements AccountsStore {
  all(): Account[] {
    try {
      const raw = storage()?.getItem(ACCOUNTS_KEY);
      return raw ? (JSON.parse(raw) as Account[]) : [];
    } catch {
      return [];
    }
  }
  get(email: string): Account | undefined {
    return this.all().find((a) => a.email === normalizeEmail(email));
  }
  save(account: Account): void {
    const rest = this.all().filter((a) => a.email !== account.email);
    storage()?.setItem(ACCOUNTS_KEY, JSON.stringify([...rest, account]));
  }
  sessionEmail(): string | null {
    return storage()?.getItem(SESSION_KEY) ?? null;
  }
  setSession(email: string | null): void {
    if (email) storage()?.setItem(SESSION_KEY, email);
    else storage()?.removeItem(SESSION_KEY);
  }
}

export const accountsStore: AccountsStore = new LocalAccountsStore();

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isOwnerEmail(email: string): boolean {
  return normalizeEmail(email) === OWNER_EMAIL;
}

export function planRank(plan: Plan): number {
  return plan === 'ultra' ? 2 : plan === 'pro' ? 1 : 0;
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function passwordHash(salt: string, password: string): Promise<string> {
  // Iterated SHA-256 (local-only store; no server to rate-limit).
  let value = `${salt}:${password}`;
  for (let i = 0; i < 1000; i += 1) value = await sha256Hex(value);
  return value;
}

export async function emailHash(email: string): Promise<string> {
  return sha256Hex(`vidora-grant:${normalizeEmail(email)}`);
}

export async function signup(
  email: string,
  password: string,
  store: AccountsStore = accountsStore,
): Promise<CurrentUser> {
  const normalized = normalizeEmail(email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) throw new Error('Enter a valid email address.');
  if (password.length < 6) throw new Error('Password must be at least 6 characters.');
  if (store.get(normalized)) throw new Error('Account already exists on this PC. Log in instead.');
  const salt = randomHex(16);
  const owner = isOwnerEmail(normalized);
  const account: Account = {
    createdAt: Date.now(),
    email: normalized,
    hash: await passwordHash(salt, password),
    plan: owner ? 'ultra' : 'free',
    planExpiresAt: null,
    salt,
  };
  store.save(account);
  store.setSession(normalized);
  return toCurrentUser(account);
}

export async function login(
  email: string,
  password: string,
  store: AccountsStore = accountsStore,
): Promise<CurrentUser> {
  const account = store.get(email);
  if (!account) throw new Error('No account with this email on this PC. Sign up first.');
  const hash = await passwordHash(account.salt, password);
  if (hash !== account.hash) throw new Error('Wrong password.');
  store.setSession(account.email);
  return toCurrentUser(account);
}

export function logout(store: AccountsStore = accountsStore): void {
  store.setSession(null);
}

export function effectivePlan(account: Account, now = Date.now()): Plan {
  if (isOwnerEmail(account.email)) return 'ultra';
  if (account.planExpiresAt !== null && account.planExpiresAt <= now) return 'free';
  return account.plan;
}

export function toCurrentUser(account: Account): CurrentUser {
  const owner = isOwnerEmail(account.email);
  return {
    email: account.email,
    isOwner: owner,
    plan: effectivePlan(account),
    planExpiresAt: owner ? null : account.planExpiresAt,
  };
}

export function currentUser(store: AccountsStore = accountsStore): CurrentUser | null {
  const email = store.sessionEmail();
  if (!email) return null;
  const account = store.get(email);
  return account ? toCurrentUser(account) : null;
}

export function canUsePro(user: CurrentUser | null): boolean {
  return user !== null && planRank(user.plan) >= 1;
}

/* ---------- Signed access keys (fallback path) ---------- */

function base64UrlEncode(text: string): string {
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(text: string): string {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/');
  return atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
}

async function hmacHex(message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(KEY_SECRET),
    { hash: 'SHA-256', name: 'HMAC' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface KeyPayload {
  d: number | null;
  e: string;
  iat: number;
  p: Exclude<Plan, 'free'>;
}

/** Owner-only: generate a signed, email-bound access key. */
export async function generateAccessKey(
  actorEmail: string,
  email: string,
  plan: Exclude<Plan, 'free'>,
  days: number | null,
): Promise<string> {
  if (!isOwnerEmail(actorEmail)) throw new Error('Only the owner can generate access keys.');
  const payload: KeyPayload = { d: days, e: normalizeEmail(email), iat: Date.now(), p: plan };
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = (await hmacHex(body)).slice(0, 32);
  const key = `VIDORA-${body}.${sig}`;
  recordGrant({ createdAt: Date.now(), days, email: payload.e, key, plan });
  return key;
}

export async function parseAccessKey(key: string): Promise<KeyPayload> {
  const trimmed = key.trim();
  if (!trimmed.startsWith('VIDORA-')) throw new Error('This is not a Vidora access key.');
  const rest = trimmed.slice('VIDORA-'.length);
  const dot = rest.lastIndexOf('.');
  if (dot < 0) throw new Error('This access key is damaged.');
  const body = rest.slice(0, dot);
  const sig = rest.slice(dot + 1);
  const expected = (await hmacHex(body)).slice(0, 32);
  if (sig !== expected) throw new Error('This access key is not valid (signature mismatch).');
  try {
    return JSON.parse(base64UrlDecode(body)) as KeyPayload;
  } catch {
    throw new Error('This access key is damaged.');
  }
}

/** Activate a key on the signed-in account. Email must match. */
export async function activateAccessKey(
  email: string,
  key: string,
  store: AccountsStore = accountsStore,
): Promise<CurrentUser> {
  const payload = await parseAccessKey(key);
  if (payload.e !== normalizeEmail(email)) {
    throw new Error('This key was made for a different email address.');
  }
  const account = store.get(email);
  if (!account) throw new Error('Sign up with this email first, then enter the key.');
  if (isOwnerEmail(account.email)) return toCurrentUser(account);
  account.plan = payload.p;
  account.planExpiresAt = payload.d === null ? null : Date.now() + payload.d * 24 * 60 * 60 * 1000;
  store.save(account);
  return toCurrentUser(account);
}

/* ---------- Grants made on this PC (owner panel list) ---------- */

export function listGrants(): GrantRecord[] {
  try {
    const raw = storage()?.getItem(GRANTS_KEY);
    return raw ? (JSON.parse(raw) as GrantRecord[]) : [];
  } catch {
    return [];
  }
}

function recordGrant(grant: GrantRecord): void {
  storage()?.setItem(GRANTS_KEY, JSON.stringify([...listGrants(), grant]));
}

/* ---------- Drive grants registry (Drive-as-server) ---------- */

export function registryUrl(): string {
  return storage()?.getItem(REGISTRY_URL_KEY) ?? '';
}

export function setRegistryUrl(url: string): void {
  if (url.trim()) storage()?.setItem(REGISTRY_URL_KEY, url.trim());
  else storage()?.removeItem(REGISTRY_URL_KEY);
}

/** Registry row the owner pastes into the Drive JSON file. */
export async function registryEntryFor(
  email: string,
  plan: Exclude<Plan, 'free'>,
  days: number | null,
): Promise<RegistryEntry> {
  return {
    emailHash: await emailHash(email),
    expiresAt: days === null ? null : Date.now() + days * 24 * 60 * 60 * 1000,
    plan,
  };
}

export class DriveGrantsRegistry implements GrantsRegistry {
  constructor(private url: string) {}
  async resolve(email: string): Promise<{ expiresAt: number | null; plan: Exclude<Plan, 'free'> } | null> {
    if (!this.url) return null;
    const response = await fetch(this.url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Grants registry could not be read (${response.status}).`);
    const data = (await response.json()) as { grants?: RegistryEntry[] };
    const hash = await emailHash(email);
    const entry = (data.grants ?? []).find((g) => g.emailHash === hash);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) return null;
    return { expiresAt: entry.expiresAt, plan: entry.plan };
  }
}

/**
 * Check the Drive registry for the signed-in account and apply any
 * grant found (upgrade only — never downgrades a local plan).
 */
export async function syncPlanFromRegistry(
  email: string,
  store: AccountsStore = accountsStore,
  registry: GrantsRegistry = new DriveGrantsRegistry(registryUrl()),
): Promise<CurrentUser | null> {
  const account = store.get(email);
  if (!account) return null;
  if (isOwnerEmail(account.email)) return toCurrentUser(account);
  const grant = await registry.resolve(email);
  if (grant && planRank(grant.plan) >= planRank(effectivePlan(account))) {
    account.plan = grant.plan;
    account.planExpiresAt = grant.expiresAt;
    store.save(account);
  }
  return toCurrentUser(account);
}
