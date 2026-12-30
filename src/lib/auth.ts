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
  /** Optional phone linked from the account area; enables phone-code sign-in. */
  phone?: string;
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
/** Pending QR pairing request (v1.0.32) — same bridge/localStorage store as the rest of auth. */
const PAIRING_KEY = 'vidora.pairing.v1';

// PageCommand-style signing secret. Ships in the app by design under
// the no-server constraint; see the honest-limits note above.
const KEY_SECRET = 'vidora-access-key-v1-owner-signed';

function localGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function localSet(key: string, value: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage unavailable — the in-memory cache still holds the value.
  }
}

/**
 * v1.0.31 — session persistence (BUG: login lost on every restart).
 *
 * Root cause: the desktop app served itself on a RANDOM localhost port
 * (main.cjs listen(0)), so every launch was a new origin and the browser
 * threw away all localStorage — accounts, session, everything. Two fixes:
 * (1) the main process now pins the port (17843–17845), so the origin is
 * stable; (2) auth data ALSO lives in a JSON file under Electron userData
 * via the vidoraDesktop.authStore preload bridge, so the login survives
 * even if the port ever changes. The renderer keeps a hydrated in-memory
 * cache; every write updates the cache and persists to the bridge (when
 * present) and to localStorage (web/dev fallback). Passwords are never
 * stored here — only salted hashes (accounts) and a session record.
 */
export interface AuthStoreBridge {
  getAll(): Promise<Record<string, string>>;
  set(key: string, value: string | null): Promise<unknown>;
}

const AUTH_KEYS = [ACCOUNTS_KEY, SESSION_KEY, GRANTS_KEY, REGISTRY_URL_KEY, PAIRING_KEY];

let authCache: Record<string, string> | null = null;
let hydratePromise: Promise<void> | null = null;
let testBridge: AuthStoreBridge | null = null;

/** Tests only: inject a fake bridge. Production detects the real one. */
export function __setAuthBridgeForTests(bridge: AuthStoreBridge | null): void {
  testBridge = bridge;
}

/** Tests only: drop the hydrated cache so a "restart" can be simulated. */
export function __resetAuthCacheForTests(): void {
  authCache = null;
  hydratePromise = null;
}

function getBridge(): AuthStoreBridge | null {
  if (testBridge) return testBridge;
  try {
    const w = typeof window !== 'undefined' ? (window as unknown as { vidoraDesktop?: { authStore?: AuthStoreBridge } }) : null;
    return w?.vidoraDesktop?.authStore ?? null;
  } catch {
    return null;
  }
}

/** Load auth data once (bridge first, localStorage fallback + migration). */
export function hydrateAuthStore(): Promise<void> {
  if (hydratePromise) return hydratePromise;
  hydratePromise = (async () => {
    const cache: Record<string, string> = {};
    const bridge = getBridge();
    if (bridge) {
      let stored: Record<string, string> = {};
      try {
        stored = (await bridge.getAll()) ?? {};
      } catch {
        stored = {};
      }
      for (const key of AUTH_KEYS) {
        if (typeof stored[key] === 'string') cache[key] = stored[key];
      }
      // First run in the desktop app: migrate anything localStorage has.
      for (const key of AUTH_KEYS) {
        const local = localGet(key);
        if (local !== null && cache[key] === undefined) {
          cache[key] = local;
          try {
            await bridge.set(key, local);
          } catch {
            // Migration is best-effort; the cache still holds the value.
          }
        }
      }
    } else {
      for (const key of AUTH_KEYS) {
        const local = localGet(key);
        if (local !== null) cache[key] = local;
      }
    }
    authCache = cache;
  })();
  return hydratePromise;
}

/** True once hydrateAuthStore() has finished (session restore is safe). */
export function isAuthHydrated(): boolean {
  return authCache !== null;
}

function readKey(key: string): string | null {
  if (authCache && key in authCache) return authCache[key];
  return localGet(key);
}

let persistQueue: Promise<void> = Promise.resolve();

function writeKey(key: string, value: string | null): void {
  if (authCache) {
    if (value === null) delete authCache[key];
    else authCache[key] = value;
  }
  const bridge = getBridge();
  if (bridge) {
    // Chain writes so a later read/flush never overtakes an earlier one
    // (e.g. sign out, then immediately quit — the delete must land).
    persistQueue = persistQueue
      .then(() => bridge.set(key, value))
      .then(() => {})
      .catch(() => {});
  } else {
    localSet(key, value);
  }
}

/** Await all queued bridge writes (tests + quit paths). */
export function flushAuthStore(): Promise<void> {
  return persistQueue;
}

/** A session lasts 90 days; signing out clears it at once. */
export const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;

interface SessionRecord {
  createdAt: number;
  email: string;
  expiresAt: number;
}

function parseSession(raw: string | null): SessionRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SessionRecord;
    if (typeof parsed.email === 'string' && typeof parsed.expiresAt === 'number') return parsed;
    return null;
  } catch {
    // Legacy format (v1.0.25–v1.0.30): the raw email address on its own.
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(raw.trim())) {
      const now = Date.now();
      return { createdAt: now, email: raw.trim().toLowerCase(), expiresAt: now + SESSION_TTL_MS };
    }
    return null;
  }
}

export class LocalAccountsStore implements AccountsStore {
  all(): Account[] {
    try {
      const raw = readKey(ACCOUNTS_KEY);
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
    writeKey(ACCOUNTS_KEY, JSON.stringify([...rest, account]));
  }
  sessionEmail(): string | null {
    const raw = readKey(SESSION_KEY);
    const session = parseSession(raw);
    if (!session) {
      if (raw !== null) writeKey(SESSION_KEY, null);
      return null;
    }
    if (session.expiresAt <= Date.now()) {
      writeKey(SESSION_KEY, null);
      return null;
    }
    // Legacy bare-email session: rewrite it in the new format once.
    if (raw !== JSON.stringify(session)) {
      writeKey(SESSION_KEY, JSON.stringify(session));
    }
    return session.email;
  }
  setSession(email: string | null): void {
    if (!email) {
      writeKey(SESSION_KEY, null);
      return;
    }
    const now = Date.now();
    const session: SessionRecord = { createdAt: now, email: normalizeEmail(email), expiresAt: now + SESSION_TTL_MS };
    writeKey(SESSION_KEY, JSON.stringify(session));
  }
}

export const accountsStore: AccountsStore = new LocalAccountsStore();

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** v1.0.35 (B4): one email rule for signup + owner grants. */
export function isValidEmail(email: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizeEmail(email));
}

function assertValidGrant(email: string, days: number | null): void {
  if (!isValidEmail(email)) throw new Error('Enter a valid email address for the grant.');
  if (days !== null && (!Number.isInteger(days) || days < 1)) {
    throw new Error('Days must be a whole number of 1 or more, or empty for lifetime.');
  }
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
  phone?: string,
): Promise<CurrentUser> {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) throw new Error('Enter a valid email address.');
  if (password.length < 6) throw new Error('Password must be at least 6 characters.');
  if (store.get(normalized)) throw new Error('Account already exists on this PC. Log in instead.');
  const salt = randomHex(16);
  const owner = isOwnerEmail(normalized);
  const account: Account = {
    createdAt: Date.now(),
    email: normalized,
    hash: await passwordHash(salt, password),
    phone: phone ? normalizePhone(phone) : undefined,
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

/** v1.0.48: sign a message with the existing owner HMAC mechanism (SBOM, audit log). */
export async function signWithOwnerKey(message: string): Promise<string> {
  return hmacHex(message);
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
  assertValidGrant(email, days);
  const payload: KeyPayload = { d: days, e: normalizeEmail(email), iat: Date.now(), p: plan };
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = (await hmacHex(body)).slice(0, 32);
  const key = `VIDORA-${body}.${sig}`;
  recordGrant({ createdAt: Date.now(), days, email: payload.e, key, plan });
  return key;
}

export async function parseAccessKey(key: string): Promise<KeyPayload> {
  const trimmed = key.trim();
  if (!trimmed.startsWith('VIDORA-')) throw new Error('This is not a Vexora access key.');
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
    const raw = readKey(GRANTS_KEY);
    return raw ? (JSON.parse(raw) as GrantRecord[]) : [];
  } catch {
    return [];
  }
}

function recordGrant(grant: GrantRecord): void {
  writeKey(GRANTS_KEY, JSON.stringify([...listGrants(), grant]));
}

/* ---------- Drive grants registry (Drive-as-server) ---------- */

export function registryUrl(): string {
  return readKey(REGISTRY_URL_KEY) ?? '';
}

export function setRegistryUrl(url: string): void {
  const trimmed = url.trim();
  if (trimmed) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error('Enter a valid registry URL (starting with https://), or leave it empty to clear it.');
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Registry URL must start with https:// (or http://).');
    }
  }
  writeKey(REGISTRY_URL_KEY, trimmed ? trimmed : null);
}

/** Registry row the owner pastes into the Drive JSON file. */
export async function registryEntryFor(
  email: string,
  plan: Exclude<Plan, 'free'>,
  days: number | null,
): Promise<RegistryEntry> {
  assertValidGrant(email, days);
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

/* ---------- Phone + code sign-in (v1.0.32, local only) ----------
 *
 * There is no SMS server (zero budget), so the 6-digit code is shown
 * inside the app — the dialog labels it a demo code. Codes live only
 * in memory (never persisted): they vanish on restart, expire after
 * 10 minutes, and a code signs in ONLY an account that already linked
 * that phone on this PC. Linking happens from the signed-in account
 * area, so a stranger with a phone number cannot create an account
 * from it. The phone is stored on the local account record only.
 */

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  return phone.trim().startsWith('+') ? `+${digits}` : digits;
}

function validPhone(phone: string): boolean {
  return normalizePhone(phone).replace(/\D/g, '').length >= 7;
}

export interface PhoneCodeRecord {
  code: string;
  createdAt: number;
  expiresAt: number;
  phone: string;
}

export const PHONE_CODE_TTL_MS = 10 * 60 * 1000;

const phoneCodes = new Map<string, PhoneCodeRecord>();

/** Tests only: drop all issued demo codes. */
export function __clearPhoneCodesForTests(): void {
  phoneCodes.clear();
}

/** Issue a demo code for a phone number. The caller shows it in-app. */
export function requestPhoneCode(phone: string): PhoneCodeRecord {
  const normalized = normalizePhone(phone);
  if (!validPhone(normalized)) throw new Error('Enter a valid phone number.');
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const now = Date.now();
  const record: PhoneCodeRecord = { code, createdAt: now, expiresAt: now + PHONE_CODE_TTL_MS, phone: normalized };
  phoneCodes.set(normalized, record);
  return record;
}

export function verifyPhoneCode(phone: string, code: string): boolean {
  const normalized = normalizePhone(phone);
  const record = phoneCodes.get(normalized);
  if (!record) return false;
  if (record.expiresAt <= Date.now()) {
    phoneCodes.delete(normalized);
    return false;
  }
  return record.code === code.trim();
}

/** Sign in with a phone code. Only works for an account that linked this phone. */
export function loginWithPhone(phone: string, code: string, store: AccountsStore = accountsStore): CurrentUser {
  if (!verifyPhoneCode(phone, code)) throw new Error('Wrong or expired code. Ask for a new one.');
  const account = store.all().find((a) => a.phone === normalizePhone(phone));
  if (!account) {
    throw new Error('No account on this PC uses this phone yet. Sign up with email first, then link this phone from your account.');
  }
  phoneCodes.delete(normalizePhone(phone));
  store.setSession(account.email);
  return toCurrentUser(account);
}

/** Link a phone number to the signed-in account (enables phone-code sign-in). */
export function linkPhoneToAccount(email: string, phone: string, store: AccountsStore = accountsStore): CurrentUser {
  const account = store.get(email);
  if (!account) throw new Error('No account with this email on this PC.');
  const normalized = normalizePhone(phone);
  if (!validPhone(normalized)) throw new Error('Enter a valid phone number.');
  const clash = store.all().find((a) => a.phone === normalized && a.email !== account.email);
  if (clash) throw new Error('This phone is already linked to another account on this PC.');
  account.phone = normalized;
  store.save(account);
  return toCurrentUser(account);
}

/* ---------- QR pairing sign-in (v1.0.32, same-PC only) ----------
 *
 * A QR login tab shows a pairing code. A second device could approve
 * it only through a server — there is none, so cross-device pairing
 * does NOT work yet and the dialog says so. What DOES work on this PC:
 * a signed-in account approves the code from its account area, and
 * the QR screen (polling the same local store) then signs in as that
 * account. The request expires after 10 minutes and is cleared once
 * used. Nothing about this flow pretends a scan happened.
 */

export interface PairingRequest {
  approvedEmail: string | null;
  code: string;
  createdAt: number;
  expiresAt: number;
}

export const PAIRING_TTL_MS = 10 * 60 * 1000;

const PAIRING_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function createPairingRequest(): PairingRequest {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const raw = [...bytes].map((b) => PAIRING_ALPHABET[b % PAIRING_ALPHABET.length]).join('');
  const code = `${raw.slice(0, 4)}-${raw.slice(4)}`;
  const now = Date.now();
  const request: PairingRequest = { approvedEmail: null, code, createdAt: now, expiresAt: now + PAIRING_TTL_MS };
  writeKey(PAIRING_KEY, JSON.stringify(request));
  return request;
}

export function getPairingRequest(): PairingRequest | null {
  try {
    const raw = readKey(PAIRING_KEY);
    if (!raw) return null;
    const request = JSON.parse(raw) as PairingRequest;
    if (typeof request.code !== 'string' || typeof request.expiresAt !== 'number') return null;
    if (request.expiresAt <= Date.now()) {
      writeKey(PAIRING_KEY, null);
      return null;
    }
    return request;
  } catch {
    return null;
  }
}

/** Approve a pairing code from the account signed in on this PC. */
export function approvePairing(
  code: string,
  approverEmail: string,
  store: AccountsStore = accountsStore,
): PairingRequest {
  const request = getPairingRequest();
  if (!request || request.code !== code.trim().toUpperCase()) {
    throw new Error('No pairing request with this code on this PC.');
  }
  const sessionEmail = store.sessionEmail();
  if (!sessionEmail || sessionEmail !== normalizeEmail(approverEmail)) {
    throw new Error('Only the account signed in on this PC can approve a pairing code.');
  }
  if (!store.get(approverEmail)) throw new Error('No account with this email on this PC.');
  request.approvedEmail = normalizeEmail(approverEmail);
  writeKey(PAIRING_KEY, JSON.stringify(request));
  return request;
}

/**
 * Called by the QR screen while it polls: once approved, signs in as
 * the approving account and clears the request. Returns null until
 * the code is approved.
 */
export function completePairingLogin(store: AccountsStore = accountsStore): CurrentUser | null {
  const request = getPairingRequest();
  if (!request?.approvedEmail) return null;
  const account = store.get(request.approvedEmail);
  if (!account) return null;
  writeKey(PAIRING_KEY, null);
  store.setSession(account.email);
  return toCurrentUser(account);
}

export function cancelPairingRequest(): void {
  writeKey(PAIRING_KEY, null);
}
