/**
 * v1.0.42 — Owner Panel data/logic layer.
 *
 * One versioned store persisted under 'vexora.ownerPanel.v1'
 * (localStorage when present, in-memory fallback otherwise, e.g. tests).
 * The whole state is plain JSON so it can be exported/imported as a file
 * and synced through the owner's Google Drive ("Drive as server", the
 * same zero-budget model as auth.ts) without any shape change.
 *
 * Honest limits, same as the rest of the app: this is local-first data.
 * Users are synced from the local accounts store, payments are manual
 * (Easypaisa / JazzCash / bank transfer verified by the owner), and
 * analytics are computed only from records that actually exist here —
 * nothing is seeded with fake users, payments or events.
 *
 * Template/media catalogs live elsewhere; this layer stores only
 * overrides and owner-uploaded items keyed by id, so importing this
 * module never pulls in the heavy catalogs (no cycles, no perf cost).
 */

import { accountsStore, effectivePlan, normalizeEmail, OWNER_EMAIL, type Plan } from './auth';

export const OWNER_PANEL_KEY = 'vexora.ownerPanel.v1';
const BACKUPS_KEY = 'vexora.ownerPanel.backups.v1';
export const OWNER_PANEL_EVENT = 'vexora:owner-panel';
export const OWNER_STATE_VERSION = 1;

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Role = 'owner' | 'admin' | 'moderator' | 'support';
/** Role of a user record: team roles plus plain registered users. */
export type UserRole = Role | 'user';

export const ALL_PERMISSIONS = [
  'dashboard.view',
  'users.view',
  'users.manage',
  'team.view',
  'team.manage',
  'team.delete',
  'templates.view',
  'templates.manage',
  'media.view',
  'media.manage',
  'home.manage',
  'plans.manage',
  'payments.view',
  'payments.manage',
  'limits.manage',
  'exports.view',
  'exports.manage',
  'ai.view',
  'ai.manage',
  'moderation.view',
  'moderation.manage',
  'notifications.view',
  'notifications.manage',
  'support.view',
  'support.manage',
  'marketing.view',
  'marketing.manage',
  'analytics.view',
  'pages.manage',
  'settings.manage',
  'security.manage',
  'system.manage',
  'reports.view',
  'reports.manage',
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

/**
 * Permission matrix. Owner: everything. Admin: everything except the
 * owner-only security/system areas and deleting team members.
 * Moderator: content + moderation + support. Support: support desk,
 * read-only users, notifications.
 */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: [...ALL_PERMISSIONS],
  admin: ALL_PERMISSIONS.filter(
    (p) => p !== 'security.manage' && p !== 'system.manage' && p !== 'team.delete',
  ),
  moderator: [
    'dashboard.view',
    'users.view',
    'templates.view',
    'templates.manage',
    'media.view',
    'media.manage',
    'moderation.view',
    'moderation.manage',
    'support.view',
    'support.manage',
    'reports.view',
  ],
  support: [
    'dashboard.view',
    'users.view',
    'notifications.view',
    'notifications.manage',
    'support.view',
    'support.manage',
  ],
};

export interface OwnerUserRecord {
  email: string;
  name: string;
  role: UserRole;
  status: 'active' | 'blocked' | 'suspended' | 'deleted';
  verified: boolean;
  credits: number;
  createdAt: number;
  lastActiveAt: number;
  projectsCount: number;
  country: string;
  device: string;
  /** Synced from the local account's effective plan. */
  plan?: Plan;
  deletedAt?: number;
}

export interface TeamMember {
  email: string;
  name: string;
  role: Role;
  addedAt: number;
  addedBy?: string;
}

export interface TemplateOverride {
  id: string;
  title?: string;
  category?: string;
  hidden: boolean;
  featured: boolean;
  trending: boolean;
  premium: boolean;
  scheduledAt?: number | null;
  deleted?: boolean;
}

export interface OwnerTemplate {
  id: string;
  title: string;
  category: string;
  premium: boolean;
  featured: boolean;
  trending: boolean;
  hidden: boolean;
  scheduledAt: number | null;
  createdAt: number;
  dataUrl?: string;
}

export type MediaKind =
  | 'music'
  | 'sfx'
  | 'sticker'
  | 'filter'
  | 'effect'
  | 'transition'
  | 'font'
  | 'stock-video'
  | 'stock-photo';

export interface MediaItem {
  id: string;
  kind: MediaKind;
  title: string;
  hidden: boolean;
  featured: boolean;
  premium: boolean;
  createdAt: number;
  url?: string;
}

export interface HomeConfig {
  banners: { id: string; title: string; subtitle: string; enabled: boolean; order: number }[];
  sections: { id: string; title: string; enabled: boolean; order: number }[];
  featuredTemplateIds: string[];
}

export interface PlanConfig {
  id: string;
  name: string;
  pricePkr: number;
  trialDays: number;
  features: string[];
  enabled: boolean;
}

export interface Coupon {
  code: string;
  discountPct: number;
  expiresAt: number;
  uses: number;
  maxUses: number;
}

/** Promo codes are coupons under the marketing name. */
export type PromoCode = Coupon;

export type PaymentMethod = 'easypaisa' | 'jazzcash' | 'bank';

/** Where users send manual payments; shown in the upgrade flow. */
export interface PaymentAccount {
  method: 'jazzcash' | 'easypaisa' | 'bank';
  number: string;
  accountName: string;
  enabled: boolean;
}

export interface Payment {
  id: string;
  email: string;
  planId: string;
  amountPkr: number;
  method: PaymentMethod;
  txnId: string;
  screenshotName?: string;
  screenshotDataUrl?: string;
  status: 'pending' | 'approved' | 'rejected' | 'refunded';
  createdAt: number;
  reviewedAt?: number;
  invoiceNo: string;
  expiresAt?: number;
}

export interface Limits {
  uploadSizeMb: number;
  videoLengthSec: number;
  exportQuality: string;
  dailyExports: number;
  storageMb: number;
  aiCredits: number;
}

export interface ExportRecord {
  id: string;
  email: string;
  title: string;
  status: 'queued' | 'done' | 'failed';
  createdAt: number;
  sizeMb?: number;
  error?: string;
}

export interface AiToolConfig {
  id: string;
  name: string;
  enabled: boolean;
  usage: number;
  costLimit: number;
  apiKeyMasked?: string;
}

export interface ReportItem {
  id: string;
  reporter: string;
  target: string;
  reason: string;
  status: 'open' | 'actioned' | 'dismissed';
  createdAt: number;
}

export interface Appeal {
  id: string;
  email: string;
  text: string;
  status: 'open' | 'approved' | 'rejected';
  createdAt: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  audience: 'all' | 'selected';
  emails: string[];
  channel: 'in-app' | 'email' | 'push';
  scheduledAt: number;
  sentAt?: number;
  status: 'draft' | 'scheduled' | 'sent' | 'failed';
}

export interface Ticket {
  id: string;
  email: string;
  subject: string;
  body: string;
  status: 'open' | 'replied' | 'closed';
  replies: { from: string; body: string; at: number }[];
  createdAt: number;
}

export interface Faq {
  id: string;
  q: string;
  a: string;
}

export interface Referral {
  code: string;
  email: string;
  uses: number;
  rewardCredits: number;
}

export interface EventLog {
  id: string;
  type: string;
  email?: string;
  detail: string;
  at: number;
  country?: string;
  device?: string;
}

export interface PageContent {
  slug: 'privacy' | 'terms' | 'about' | 'contact';
  title: string;
  body: string;
}

export interface AppSettings {
  appName: string;
  logoText: string;
  primaryColor: string;
  theme: string;
  watermark: boolean;
  languages: string[];
  maintenance: boolean;
  forceUpdateMinVersion: string;
  features: Record<string, boolean>;
  adsEnabled: boolean;
}

export interface SecurityState {
  totpEnabled: boolean;
  totpSecret?: string;
  loginHistory: { email: string; at: number; device: string }[];
  blockedIps: string[];
}

export interface ActivityLog {
  id: string;
  actor: string;
  action: string;
  detail: string;
  at: number;
}

export interface BackupMeta {
  id: string;
  at: number;
  label: string;
  size: number;
  /** v1.0.48 item 4: integrity proof recorded at backup time. */
  checksum?: string;
  counts?: Record<string, number>;
}

export interface OwnerState {
  version: number;
  users: OwnerUserRecord[];
  team: TeamMember[];
  templateOverrides: TemplateOverride[];
  ownerTemplates: OwnerTemplate[];
  media: MediaItem[];
  home: HomeConfig;
  plans: PlanConfig[];
  coupons: Coupon[];
  payments: Payment[];
  paymentAccounts: PaymentAccount[];
  limits: Limits;
  exports: ExportRecord[];
  aiTools: AiToolConfig[];
  reports: ReportItem[];
  appeals: Appeal[];
  notifications: NotificationItem[];
  tickets: Ticket[];
  faqs: Faq[];
  referrals: Referral[];
  events: EventLog[];
  pages: PageContent[];
  settings: AppSettings;
  security: SecurityState;
  activity: ActivityLog[];
  backups: BackupMeta[];
  errors: { id: string; message: string; at: number }[];
  storage: { autoDeleteDays: number };
}

/** The 21 Owner Panel modules, in spec order. */
export const OWNER_MODULES: { id: string; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'users', label: 'Users' },
  { id: 'team', label: 'Team & Roles' },
  { id: 'templates', label: 'Templates' },
  { id: 'media', label: 'Media Library' },
  { id: 'home', label: 'Home Screen' },
  { id: 'plans', label: 'Plans & Pricing' },
  { id: 'payments', label: 'Payments' },
  { id: 'limits', label: 'Limits' },
  { id: 'exports', label: 'Exports' },
  { id: 'ai', label: 'AI Tools' },
  { id: 'moderation', label: 'Moderation' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'support', label: 'Support' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'pages', label: 'Pages' },
  { id: 'settings', label: 'App Settings' },
  { id: 'security', label: 'Security' },
  { id: 'system', label: 'System' },
  { id: 'reports', label: 'Reports' },
];

/* ------------------------------------------------------------------ */
/* Storage plumbing                                                    */
/* ------------------------------------------------------------------ */

let memoryState: string | null = null;
let memoryBackups: string | null = null;
const listeners = new Set<(state: OwnerState) => void>();

function storageGet(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
  } catch {
    /* fall through to memory */
  }
  return key === OWNER_PANEL_KEY ? memoryState : memoryBackups;
}

function storageSet(key: string, value: string | null): void {
  if (key === OWNER_PANEL_KEY) memoryState = value;
  else memoryBackups = value;
  try {
    if (typeof localStorage !== 'undefined') {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  } catch {
    // Quota / unavailable — the in-memory copy still holds the value.
  }
}

function uid(prefix: string): string {
  const c = globalThis.crypto as Crypto | undefined;
  const rand =
    c && typeof c.randomUUID === 'function'
      ? c.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

/* ------------------------------------------------------------------ */
/* Defaults (honest seeds: config only, no fake users/payments)        */
/* ------------------------------------------------------------------ */

export function defaultOwnerState(): OwnerState {
  return {
    version: OWNER_STATE_VERSION,
    users: [],
    team: [],
    templateOverrides: [],
    ownerTemplates: [],
    media: [],
    home: {
      banners: [
        {
          id: 'banner-welcome',
          title: 'Create. Cut. Shine.',
          subtitle: 'Make professional videos with Vexora templates, effects and AI tools.',
          enabled: true,
          order: 1,
        },
      ],
      sections: [
        { id: 'featured-templates', title: 'Featured Templates', enabled: true, order: 1 },
        { id: 'trending-templates', title: 'Trending Templates', enabled: true, order: 2 },
        { id: 'new-media', title: 'New Music & Effects', enabled: true, order: 3 },
      ],
      featuredTemplateIds: [],
    },
    plans: [
      {
        id: 'free',
        name: 'Free',
        pricePkr: 0,
        trialDays: 0,
        features: ['720p exports', 'Basic templates', 'Watermark on exports'],
        enabled: true,
      },
      {
        id: 'pro',
        name: 'Pro',
        pricePkr: 999,
        trialDays: 7,
        features: ['1080p exports', 'All templates', 'No watermark', 'AI captions'],
        enabled: true,
      },
      {
        id: 'ultra',
        name: 'Ultra',
        pricePkr: 2499,
        trialDays: 7,
        features: ['4K exports', 'Everything in Pro', 'AI video & image tools', 'Priority support'],
        enabled: true,
      },
    ],
    coupons: [],
    payments: [],
    paymentAccounts: [
      // Owner's real JazzCash receiving account (user, 2026-12-14).
      // Easypaisa/bank stay empty + disabled until the owner fills them.
      { method: 'jazzcash', number: '03287468640', accountName: 'Muhammad Aamir', enabled: true },
      { method: 'easypaisa', number: '', accountName: '', enabled: false },
      { method: 'bank', number: '', accountName: '', enabled: false },
    ],
    limits: {
      uploadSizeMb: 500,
      videoLengthSec: 3600,
      exportQuality: '1080p',
      dailyExports: 20,
      storageMb: 5120,
      aiCredits: 100,
    },
    exports: [],
    aiTools: [
      { id: 'captions', name: 'AI Captions', enabled: true, usage: 0, costLimit: 1000 },
      { id: 'tts', name: 'Text to Speech', enabled: true, usage: 0, costLimit: 1000 },
      { id: 'stt', name: 'Speech to Text', enabled: true, usage: 0, costLimit: 1000 },
      { id: 'bg-remove', name: 'Background Remove', enabled: true, usage: 0, costLimit: 1000 },
      { id: 'enhance', name: 'Video Enhance', enabled: true, usage: 0, costLimit: 1000 },
      { id: 'ai-video', name: 'AI Video', enabled: true, usage: 0, costLimit: 500 },
      { id: 'ai-image', name: 'AI Image', enabled: true, usage: 0, costLimit: 500 },
      { id: 'script', name: 'AI Script Writer', enabled: true, usage: 0, costLimit: 1000 },
    ],
    reports: [],
    appeals: [],
    notifications: [],
    tickets: [],
    faqs: [
      {
        id: 'faq-upgrade',
        q: 'How do I upgrade to Pro or Ultra?',
        a: 'Pay with Easypaisa, JazzCash or bank transfer, then submit your transaction ID in the app. The owner verifies it and your plan is activated.',
      },
      {
        id: 'faq-activation-time',
        q: 'How long does activation take?',
        a: 'Payments are verified manually, usually within a few hours. Your plan starts from the moment it is approved.',
      },
      {
        id: 'faq-refund',
        q: 'Can I get a refund?',
        a: 'If your payment was approved by mistake or the plan does not work on your device, contact support with your invoice number and we will review it.',
      },
      {
        id: 'faq-devices',
        q: 'Can I use my plan on another PC?',
        a: 'Accounts are stored on your own PC. Use the access key or registry grant from the owner to activate your plan on another PC with the same email.',
      },
    ],
    referrals: [],
    events: [],
    pages: [
      {
        slug: 'privacy',
        title: 'Privacy Policy',
        body: [
          'Vexora is a local-first video editor. Your projects, media and account are stored on your own PC; passwords are kept only as salted hashes, never in plain text.',
          'There is no rented server. Plan grants are shared through a registry file in the owner\'s Google Drive that contains only a hashed email, the plan and its expiry — never passwords or project data.',
          'Payments are made by Easypaisa, JazzCash or bank transfer and verified manually by the owner. The transaction ID and screenshot you submit are used only to verify your payment.',
          `Questions about privacy: ${OWNER_EMAIL}.`,
        ].join('\n\n'),
      },
      {
        slug: 'terms',
        title: 'Terms of Service',
        body: [
          'By using Vexora you agree to use it only for content you have the right to create and share. You are responsible for the videos you export and publish.',
          'Pro and Ultra plans are activated after manual payment verification and run for the period shown at purchase. Misuse, including reselling access or sharing paid accounts, can lead to the account being blocked.',
          'Vexora is provided as-is. Features that need a server (cloud sync, cross-device login, online payments) are not available yet and are labelled as such in the app.',
        ].join('\n\n'),
      },
      {
        slug: 'about',
        title: 'About Vexora',
        body: 'Vexora — Create. Cut. Shine. A professional video editor for Windows with templates, effects, music and AI tools, built by Muhammad Aamir. It works offline-first: your projects stay on your PC, and plans are activated with simple local payments (Easypaisa, JazzCash, bank transfer).',
      },
      {
        slug: 'contact',
        title: 'Contact',
        body: `For support, payment questions or plan activation, email ${OWNER_EMAIL} or open a support ticket inside the app. Please include your account email and, for payments, your invoice number.`,
      },
    ],
    settings: {
      appName: 'Vexora',
      logoText: 'Vexora',
      primaryColor: '#8b5cf6',
      theme: 'dark',
      watermark: true,
      languages: ['en', 'ur'],
      maintenance: false,
      forceUpdateMinVersion: '',
      features: {
        ai: true,
        templates: true,
        media: true,
        notifications: true,
        referrals: true,
        ads: false,
      },
      adsEnabled: false,
    },
    security: { totpEnabled: false, loginHistory: [], blockedIps: [] },
    activity: [],
    backups: [],
    errors: [],
    storage: { autoDeleteDays: 30 },
  };
}

/** Merge a parsed (possibly older/partial) state over the defaults. */
function mergeDefaults(raw: unknown): OwnerState {
  const base = defaultOwnerState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<OwnerState>;
  const arr = <T,>(v: T[] | undefined, fallback: T[]): T[] => (Array.isArray(v) ? v : fallback);
  return {
    ...base,
    ...r,
    version: OWNER_STATE_VERSION,
    users: arr(r.users, base.users),
    team: arr(r.team, base.team),
    templateOverrides: arr(r.templateOverrides, base.templateOverrides),
    ownerTemplates: arr(r.ownerTemplates, base.ownerTemplates),
    media: arr(r.media, base.media),
    home: { ...base.home, ...(r.home ?? {}) },
    plans: arr(r.plans, base.plans),
    coupons: arr(r.coupons, base.coupons),
    payments: arr(r.payments, base.payments),
    paymentAccounts: arr(r.paymentAccounts, base.paymentAccounts),
    limits: { ...base.limits, ...(r.limits ?? {}) },
    exports: arr(r.exports, base.exports),
    aiTools: arr(r.aiTools, base.aiTools),
    reports: arr(r.reports, base.reports),
    appeals: arr(r.appeals, base.appeals),
    notifications: arr(r.notifications, base.notifications),
    tickets: arr(r.tickets, base.tickets),
    faqs: arr(r.faqs, base.faqs),
    referrals: arr(r.referrals, base.referrals),
    events: arr(r.events, base.events),
    pages: arr(r.pages, base.pages),
    settings: {
      ...base.settings,
      ...(r.settings ?? {}),
      features: { ...base.settings.features, ...(r.settings?.features ?? {}) },
    },
    security: { ...base.security, ...(r.security ?? {}) },
    activity: arr(r.activity, base.activity),
    backups: arr(r.backups, base.backups),
    errors: arr(r.errors, base.errors),
    storage: { ...base.storage, ...(r.storage ?? {}) },
  };
}

/**
 * Sync user records from the local accounts store: create a record for
 * every account that has none, refresh plan/last-active, and make sure
 * the owner's own record exists with role 'owner' and verified=true.
 * Returns true when something changed.
 */
function syncUsers(state: OwnerState): boolean {
  let changed = false;
  const now = Date.now();
  const session = accountsStore.sessionEmail();
  const byEmail = new Map(state.users.map((u) => [normalizeEmail(u.email), u]));

  for (const account of accountsStore.all()) {
    const email = normalizeEmail(account.email);
    const existing = byEmail.get(email);
    if (!existing) {
      const record: OwnerUserRecord = {
        email,
        name: email.split('@')[0],
        role: email === OWNER_EMAIL ? 'owner' : 'user',
        status: 'active',
        verified: email === OWNER_EMAIL,
        credits: 0,
        createdAt: account.createdAt,
        lastActiveAt: session === email ? now : account.createdAt,
        projectsCount: 0,
        country: '',
        device: '',
        plan: effectivePlan(account),
      };
      state.users.push(record);
      byEmail.set(email, record);
      changed = true;
    } else {
      const plan = effectivePlan(account);
      if (existing.plan !== plan) {
        existing.plan = plan;
        changed = true;
      }
      if (session === email && now - existing.lastActiveAt > 60_000) {
        existing.lastActiveAt = now;
        changed = true;
      }
    }
  }

  const owner = byEmail.get(OWNER_EMAIL);
  if (!owner) {
    state.users.push({
      email: OWNER_EMAIL,
      name: 'Muhammad Aamir',
      role: 'owner',
      status: 'active',
      verified: true,
      credits: 0,
      createdAt: now,
      lastActiveAt: session === OWNER_EMAIL ? now : now,
      projectsCount: 0,
      country: '',
      device: '',
      plan: 'ultra',
    });
    changed = true;
  } else if (owner.role !== 'owner' || !owner.verified) {
    owner.role = 'owner';
    owner.verified = true;
    changed = true;
  }
  return changed;
}

/* ------------------------------------------------------------------ */
/* Load / save / subscribe                                             */
/* ------------------------------------------------------------------ */

function persist(state: OwnerState): void {
  storageSet(OWNER_PANEL_KEY, JSON.stringify(state));
}

function notify(state: OwnerState): void {
  for (const fn of [...listeners]) {
    try {
      fn(state);
    } catch {
      /* a broken listener must not break saving */
    }
  }
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(OWNER_PANEL_EVENT, { detail: state }));
    }
  } catch {
    /* non-browser environment */
  }
}

export function loadOwnerState(): OwnerState {
  let state: OwnerState;
  const raw = storageGet(OWNER_PANEL_KEY);
  if (raw) {
    try {
      state = mergeDefaults(JSON.parse(raw));
    } catch {
      state = defaultOwnerState();
    }
  } else {
    state = defaultOwnerState();
  }
  // Persist sync changes silently (no notify) so createdAt/lastActive
  // stay stable across loads without risking a notify loop.
  if (syncUsers(state) || !raw) persist(state);
  return state;
}

/**
 * Persist a state. Internal: no permission check (callers that need one
 * go through mutateOwnerState). Appends an activity entry when an
 * action is given, then notifies subscribers so app config (settings,
 * home, limits, feature flags…) applies live.
 */
export function saveOwnerState(
  state: OwnerState,
  actorEmail: string,
  action: string,
  detail?: string,
): void {
  if (action) {
    state.activity = [
      ...state.activity,
      { id: uid('act'), actor: normalizeEmail(actorEmail || ''), action, detail: detail ?? '', at: Date.now() },
    ].slice(-500);
  }
  state.version = OWNER_STATE_VERSION;
  persist(state);
  notify(state);
}

/** Subscribe to owner-state changes; returns an unsubscribe function. */
export function subscribeOwnerState(fn: (state: OwnerState) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/* ------------------------------------------------------------------ */
/* Roles & permissions                                                 */
/* ------------------------------------------------------------------ */

export function roleForEmail(state: OwnerState, email: string): Role | null {
  const normalized = normalizeEmail(email || '');
  if (!normalized) return null;
  if (normalized === OWNER_EMAIL) return 'owner';
  const member = state.team.find((t) => normalizeEmail(t.email) === normalized);
  if (member) return member.role;
  const user = state.users.find((u) => normalizeEmail(u.email) === normalized);
  if (user && user.role !== 'user') return user.role;
  return null;
}

export function can(state: OwnerState, email: string, permission: Permission): boolean {
  const role = roleForEmail(state, email);
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function assertCan(state: OwnerState, email: string, permission: Permission): void {
  if (!can(state, email, permission)) {
    throw new Error(`Permission denied: ${email || '(nobody)'} cannot ${permission}.`);
  }
}

/**
 * The one write path for panel actions: load, check permission,
 * optionally snapshot a backup first, apply the change to a draft,
 * log activity, save (which notifies subscribers), return the state.
 */
export function mutateOwnerState(
  actorEmail: string,
  permission: Permission,
  action: string,
  fn: (draft: OwnerState) => void,
  opts?: { backup?: boolean; detail?: string },
): OwnerState {
  const draft = loadOwnerState();
  assertCan(draft, actorEmail, permission);
  if (opts?.backup) {
    draft.backups = [...draft.backups, makeBackup(draft, `Before ${action}`)];
  }
  fn(draft);
  saveOwnerState(draft, actorEmail, action, opts?.detail);
  return draft;
}

/* ------------------------------------------------------------------ */
/* Backups / export / import (Drive-sync-ready JSON)                   */
/* ------------------------------------------------------------------ */

interface BackupSnapshot {
  meta: BackupMeta;
  json: string;
}

function readSnapshots(): Record<string, BackupSnapshot> {
  const raw = storageGet(BACKUPS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, BackupSnapshot>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/** Record counts per collection — the restore drill compares these. */
export function ownerRecordCounts(state: OwnerState): Record<string, number> {
  return {
    users: state.users.length,
    team: state.team.length,
    templates: state.ownerTemplates.length,
    media: state.media.length,
    plans: state.plans.length,
    coupons: state.coupons.length,
    payments: state.payments.length,
    exports: state.exports.length,
    aiTools: state.aiTools.length,
    reports: state.reports.length,
    tickets: state.tickets.length,
    notifications: state.notifications.length,
    activity: state.activity.length,
  };
}

function backupChecksum(json: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * v1.0.48 item 4 — verified restore: a backup is only applied after it
 * parses, its checksum matches (when recorded), and its record counts
 * match what was recorded at backup time. Legacy snapshots without a
 * checksum are verified by parse + counts and labelled as such.
 */
export function verifyBackupJson(
  json: string,
  meta?: BackupMeta,
): { ok: boolean; detail: string; counts: Record<string, number>; legacy: boolean } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, detail: 'Backup file kharab hai (JSON nahi parha gaya).', counts: {}, legacy: false };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, detail: 'Backup file sahi nahi hai.', counts: {}, legacy: false };
  }
  const state = mergeDefaults(parsed);
  const counts = ownerRecordCounts(state);
  const legacy = !meta?.checksum;
  if (meta?.checksum && backupChecksum(json) !== meta.checksum) {
    return { ok: false, detail: 'Checksum match nahi hua — backup kharab hai, restore roka gaya.', counts, legacy };
  }
  if (meta?.counts) {
    for (const [key, expected] of Object.entries(meta.counts)) {
      if (counts[key] !== expected) {
        return { ok: false, detail: `Records match nahi: ${key} backup mein ${expected}, file mein ${counts[key]}. Restore roka gaya.`, counts, legacy };
      }
    }
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return {
    ok: true,
    detail: legacy
      ? `Purana backup check ho gaya: ${total} records mile (checksum us waqt record nahi hua tha).`
      : `Backup check ho gaya: ${total} records, checksum theek.`,
    counts,
    legacy,
  };
}

function makeBackup(state: OwnerState, label: string): BackupMeta {
  const json = JSON.stringify(state);
  const meta: BackupMeta = {
    id: uid('bak'),
    at: Date.now(),
    label,
    size: json.length,
    checksum: backupChecksum(json),
    counts: ownerRecordCounts(state),
  };
  const snapshots = readSnapshots();
  snapshots[meta.id] = { meta, json };
  // Keep the newest 20 snapshots so storage cannot grow without bound.
  const ids = Object.keys(snapshots).sort((a, b) => snapshots[b].meta.at - snapshots[a].meta.at);
  for (const id of ids.slice(20)) delete snapshots[id];
  storageSet(BACKUPS_KEY, JSON.stringify(snapshots));
  return meta;
}

export function backupOwnerState(label: string): BackupMeta {
  const state = loadOwnerState();
  const meta = makeBackup(state, label);
  state.backups = [...state.backups, meta];
  saveOwnerState(state, accountsStore.sessionEmail() ?? OWNER_EMAIL, 'system.backup', label);
  return meta;
}

export function listBackups(): BackupMeta[] {
  const byId = new Map<string, BackupMeta>();
  for (const meta of loadOwnerState().backups) byId.set(meta.id, meta);
  for (const snap of Object.values(readSnapshots())) byId.set(snap.meta.id, snap.meta);
  return [...byId.values()].sort((a, b) => b.at - a.at);
}

export function restoreBackup(actorEmail: string, id: string): OwnerState {
  const current = loadOwnerState();
  assertCan(current, actorEmail, 'system.manage');
  const snap = readSnapshots()[id];
  if (!snap) throw new Error('Backup not found on this PC.');
  const verified = verifyBackupJson(snap.json, snap.meta);
  if (!verified.ok) throw new Error(verified.detail);
  const preRestore = makeBackup(current, 'Before restore');
  const restored = mergeDefaults(JSON.parse(snap.json));
  const metas = new Map<string, BackupMeta>();
  for (const m of [...current.backups, ...restored.backups, preRestore]) metas.set(m.id, m);
  restored.backups = [...metas.values()].sort((a, b) => a.at - b.at);
  syncUsers(restored);
  saveOwnerState(restored, actorEmail, 'system.restore', snap.meta.label);
  return restored;
}

/** Whole state as JSON with integrity envelope — save to Drive/file. */
export function exportOwnerJson(): string {
  const state = loadOwnerState();
  const json = JSON.stringify(state);
  return JSON.stringify(
    {
      vexoraBackup: 1,
      exportedAt: Date.now(),
      checksum: backupChecksum(json),
      counts: ownerRecordCounts(state),
      state,
    },
    null,
    2,
  );
}

export function importOwnerJson(actorEmail: string, json: string): OwnerState {
  const current = loadOwnerState();
  assertCan(current, actorEmail, 'system.manage');
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('That file is not an owner-panel export.');
  // v1.0.48: envelope exports are verified (checksum + counts) BEFORE
  // anything is applied; legacy raw exports still import after parse.
  const envelope = parsed as { vexoraBackup?: number; checksum?: string; counts?: Record<string, number>; state?: unknown };
  let stateJson = json;
  let meta: BackupMeta | undefined;
  if (envelope.vexoraBackup === 1 && envelope.state) {
    stateJson = JSON.stringify(envelope.state);
    meta = { id: 'import', at: Date.now(), label: 'Import', size: stateJson.length, checksum: envelope.checksum, counts: envelope.counts };
  }
  const verified = verifyBackupJson(stateJson, meta);
  if (!verified.ok) throw new Error(verified.detail);
  const preImport = makeBackup(current, 'Before import');
  const imported = mergeDefaults(JSON.parse(stateJson));
  const metas = new Map<string, BackupMeta>();
  for (const m of [...current.backups, ...imported.backups, preImport]) metas.set(m.id, m);
  imported.backups = [...metas.values()].sort((a, b) => a.at - b.at);
  syncUsers(imported);
  saveOwnerState(imported, actorEmail, 'system.import', 'Imported owner panel JSON');
  return imported;
}

/* ------------------------------------------------------------------ */
/* Dashboard & analytics (computed from real records only)             */
/* ------------------------------------------------------------------ */

const DAY_MS = 24 * 60 * 60 * 1000;

function dayKey(at: number): string {
  return new Date(at).toISOString().slice(0, 10);
}

export interface DashboardStats {
  totalUsers: number;
  newUsers: number;
  activeUsers: number;
  onlineUsers: number;
  projects: number;
  exports: number;
  revenuePkr: number;
  storageMb: number;
  aiUsage: number;
  series: { date: string; users: number; exports: number; revenue: number }[];
}

export function dashboardStats(state: OwnerState, from?: number, to?: number): DashboardStats {
  const now = Date.now();
  const end = to ?? now;
  const start = from ?? end - 13 * DAY_MS;
  const inRange = (at: number) => at >= start && at <= end;
  const liveUsers = state.users.filter((u) => u.status !== 'deleted');
  const approved = state.payments.filter((p) => p.status === 'approved');

  const series: DashboardStats['series'] = [];
  const days = Math.min(366, Math.max(1, Math.floor((end - start) / DAY_MS) + 1));
  for (let i = 0; i < days; i += 1) {
    const dayStart = start + i * DAY_MS;
    const key = dayKey(dayStart);
    series.push({
      date: key,
      users: liveUsers.filter((u) => dayKey(u.createdAt) === key).length,
      exports: state.exports.filter((e) => dayKey(e.createdAt) === key).length,
      revenue: approved
        .filter((p) => dayKey(p.reviewedAt ?? p.createdAt) === key)
        .reduce((sum, p) => sum + p.amountPkr, 0),
    });
  }

  return {
    totalUsers: liveUsers.length,
    newUsers: liveUsers.filter((u) => inRange(u.createdAt)).length,
    activeUsers: liveUsers.filter((u) => now - u.lastActiveAt <= 30 * DAY_MS).length,
    // Local-first app: "online" = active within the last 5 minutes on
    // this PC (the signed-in session refreshes lastActiveAt on load).
    onlineUsers: liveUsers.filter((u) => now - u.lastActiveAt <= 5 * 60_000).length,
    projects: liveUsers.reduce((sum, u) => sum + (u.projectsCount || 0), 0),
    exports: state.exports.filter((e) => inRange(e.createdAt)).length,
    revenuePkr: approved
      .filter((p) => inRange(p.reviewedAt ?? p.createdAt))
      .reduce((sum, p) => sum + p.amountPkr, 0),
    storageMb: state.exports.reduce((sum, e) => sum + (e.sizeMb ?? 0), 0),
    aiUsage: state.aiTools.reduce((sum, t) => sum + (t.usage || 0), 0),
    series,
  };
}

export interface AnalyticsStats {
  popularTemplates: { id: string; count: number }[];
  popularTools: { id: string; count: number }[];
  retentionPct: number;
  conversionPct: number;
  countries: { name: string; count: number }[];
  devices: { name: string; count: number }[];
}

function countBy(values: string[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const v of values) {
    if (!v) continue;
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

export function analyticsStats(state: OwnerState): AnalyticsStats {
  const now = Date.now();
  const liveUsers = state.users.filter((u) => u.status !== 'deleted');

  const templateCounts = new Map<string, number>();
  for (const e of state.events) {
    if (e.type.startsWith('template') && e.detail) {
      templateCounts.set(e.detail, (templateCounts.get(e.detail) ?? 0) + 1);
    }
  }
  // Tool usage counter is the source of truth (ai.use events log the
  // same usage, so counting both would double-count).
  const toolCounts = new Map<string, number>();
  for (const t of state.aiTools) {
    if (t.usage > 0) toolCounts.set(t.id, t.usage);
  }

  const paidEmails = new Set(
    state.payments.filter((p) => p.status === 'approved').map((p) => normalizeEmail(p.email)),
  );
  const retained = liveUsers.filter((u) => now - u.lastActiveAt <= 30 * DAY_MS).length;

  return {
    popularTemplates: [...templateCounts.entries()]
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count),
    popularTools: [...toolCounts.entries()]
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count),
    retentionPct: liveUsers.length ? Math.round((retained / liveUsers.length) * 100) : 0,
    conversionPct: liveUsers.length
      ? Math.round((liveUsers.filter((u) => paidEmails.has(normalizeEmail(u.email))).length / liveUsers.length) * 100)
      : 0,
    countries: countBy(liveUsers.map((u) => u.country)),
    devices: countBy(liveUsers.map((u) => u.device)),
  };
}

/* ------------------------------------------------------------------ */
/* Payments & coupons                                                  */
/* ------------------------------------------------------------------ */

const PLAN_DURATION_DAYS = 30;
const PLAN_CREDITS: Record<string, number> = { pro: 200, ultra: 500 };

function nextInvoiceNo(state: OwnerState): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `VX-${stamp}-${String(state.payments.length + 1).padStart(4, '0')}`;
}

export interface SubmitPaymentInput {
  email: string;
  planId: string;
  amountPkr: number;
  method: PaymentMethod;
  txnId: string;
  screenshotName?: string;
  screenshotDataUrl?: string;
}

/** User-facing: record a manual payment as pending owner verification. */
export function submitPayment(input: SubmitPaymentInput): Payment {
  const state = loadOwnerState();
  const payment: Payment = {
    id: uid('pay'),
    email: normalizeEmail(input.email),
    planId: input.planId,
    amountPkr: input.amountPkr,
    method: input.method,
    txnId: input.txnId.trim(),
    screenshotName: input.screenshotName,
    screenshotDataUrl: input.screenshotDataUrl,
    status: 'pending',
    createdAt: Date.now(),
    invoiceNo: nextInvoiceNo(state),
  };
  state.payments = [...state.payments, payment];
  state.events = [
    ...state.events,
    {
      id: uid('evt'),
      type: 'payment.submit',
      email: payment.email,
      detail: payment.invoiceNo,
      at: payment.createdAt,
    },
  ];
  saveOwnerState(state, payment.email, 'payment.submit', payment.invoiceNo);
  return payment;
}

/**
 * Approve/reject a payment inside a draft state (call via
 * mutateOwnerState). Approval activates the plan on the local account
 * for 30 days, grants AI credits and stamps the invoice/expiry.
 */
export function approvePayment(state: OwnerState, id: string, approve: boolean): Payment {
  const payment = state.payments.find((p) => p.id === id);
  if (!payment) throw new Error('Payment not found.');
  const now = Date.now();
  payment.status = approve ? 'approved' : 'rejected';
  payment.reviewedAt = now;
  if (!payment.invoiceNo) payment.invoiceNo = nextInvoiceNo(state);

  if (approve) {
    payment.expiresAt = now + PLAN_DURATION_DAYS * DAY_MS;
    const plan: Plan = payment.planId === 'ultra' ? 'ultra' : payment.planId === 'pro' ? 'pro' : 'free';
    const account = accountsStore.get(payment.email);
    if (account && plan !== 'free' && normalizeEmail(account.email) !== OWNER_EMAIL) {
      account.plan = plan;
      account.planExpiresAt = payment.expiresAt;
      accountsStore.save(account);
    }
    const user = state.users.find((u) => normalizeEmail(u.email) === normalizeEmail(payment.email));
    if (user) {
      user.plan = plan === 'free' ? user.plan : plan;
      user.credits += PLAN_CREDITS[payment.planId] ?? 0;
      user.verified = true;
    }
  }
  state.events = [
    ...state.events,
    {
      id: uid('evt'),
      type: approve ? 'payment.approved' : 'payment.rejected',
      email: payment.email,
      detail: payment.invoiceNo,
      at: now,
    },
  ];
  return payment;
}

/** Refund an approved payment inside a draft; drops the plan to free. */
export function refundPayment(state: OwnerState, id: string): Payment {
  const payment = state.payments.find((p) => p.id === id);
  if (!payment) throw new Error('Payment not found.');
  payment.status = 'refunded';
  payment.reviewedAt = Date.now();
  const account = accountsStore.get(payment.email);
  if (account && normalizeEmail(account.email) !== OWNER_EMAIL && account.plan === payment.planId) {
    account.plan = 'free';
    account.planExpiresAt = null;
    accountsStore.save(account);
  }
  const user = state.users.find((u) => normalizeEmail(u.email) === normalizeEmail(payment.email));
  if (user && user.plan === payment.planId) user.plan = 'free';
  state.events = [
    ...state.events,
    { id: uid('evt'), type: 'payment.refunded', email: payment.email, detail: payment.invoiceNo, at: payment.reviewedAt },
  ];
  return payment;
}

/** Validate + consume one coupon use inside a draft state. */
export function applyCoupon(state: OwnerState, code: string): { discountPct: number } {
  const coupon = state.coupons.find((c) => c.code.toUpperCase() === code.trim().toUpperCase());
  if (!coupon) throw new Error('This coupon code is not valid.');
  if (coupon.expiresAt <= Date.now()) throw new Error('This coupon has expired.');
  if (coupon.uses >= coupon.maxUses) throw new Error('This coupon has reached its use limit.');
  coupon.uses += 1;
  return { discountPct: coupon.discountPct };
}

/* ------------------------------------------------------------------ */
/* Limits & usage recording                                            */
/* ------------------------------------------------------------------ */

export type LimitKind =
  | 'upload'
  | 'videoLength'
  | 'exportQuality'
  | 'dailyExports'
  | 'storage'
  | 'aiCredits';

const QUALITY_RANK: Record<string, number> = {
  '480p': 1,
  '720p': 2,
  '1080p': 3,
  '2k': 4,
  '1440p': 4,
  '4k': 5,
  '2160p': 5,
};

export function checkLimits(
  state: OwnerState,
  kind: LimitKind,
  value: number | string,
  email?: string,
): { ok: boolean; reason: string } {
  const limits = state.limits;
  const num = typeof value === 'number' ? value : Number(value) || 0;
  switch (kind) {
    case 'upload':
      return num <= limits.uploadSizeMb
        ? { ok: true, reason: '' }
        : { ok: false, reason: `File is larger than the ${limits.uploadSizeMb} MB upload limit.` };
    case 'videoLength':
      return num <= limits.videoLengthSec
        ? { ok: true, reason: '' }
        : { ok: false, reason: `Video is longer than the ${limits.videoLengthSec}s limit.` };
    case 'exportQuality': {
      const want = QUALITY_RANK[String(value).toLowerCase()] ?? 0;
      const allowed = QUALITY_RANK[limits.exportQuality.toLowerCase()] ?? 3;
      return want <= allowed
        ? { ok: true, reason: '' }
        : { ok: false, reason: `Export quality is limited to ${limits.exportQuality}.` };
    }
    case 'dailyExports': {
      const today = dayKey(Date.now());
      const used = email
        ? state.exports.filter(
            (e) => normalizeEmail(e.email) === normalizeEmail(email) && dayKey(e.createdAt) === today,
          ).length
        : 0;
      return used + num <= limits.dailyExports
        ? { ok: true, reason: '' }
        : { ok: false, reason: `Daily export limit of ${limits.dailyExports} reached.` };
    }
    case 'storage': {
      const used = email
        ? state.exports
            .filter((e) => normalizeEmail(e.email) === normalizeEmail(email))
            .reduce((sum, e) => sum + (e.sizeMb ?? 0), 0)
        : 0;
      return used + num <= limits.storageMb
        ? { ok: true, reason: '' }
        : { ok: false, reason: `Storage limit of ${limits.storageMb} MB reached.` };
    }
    case 'aiCredits': {
      if (num > limits.aiCredits) {
        return { ok: false, reason: `AI credit limit of ${limits.aiCredits} exceeded.` };
      }
      if (email) {
        const user = state.users.find((u) => normalizeEmail(u.email) === normalizeEmail(email));
        if (user && user.credits < num) {
          return { ok: false, reason: 'Not enough AI credits on this account.' };
        }
      }
      return { ok: true, reason: '' };
    }
    default:
      return { ok: true, reason: '' };
  }
}

export function recordExport(
  rec: Omit<ExportRecord, 'id' | 'createdAt'> & { id?: string; createdAt?: number },
): ExportRecord {
  const state = loadOwnerState();
  const record: ExportRecord = {
    ...rec,
    email: normalizeEmail(rec.email),
    id: rec.id ?? uid('exp'),
    createdAt: rec.createdAt ?? Date.now(),
  };
  state.exports = [...state.exports, record];
  state.events = [
    ...state.events,
    { id: uid('evt'), type: 'export', email: record.email, detail: record.title, at: record.createdAt },
  ];
  saveOwnerState(state, record.email, 'export.record', record.title);
  return record;
}

export function recordEvent(
  type: string,
  email: string | undefined,
  detail: string,
  extra?: { country?: string; device?: string },
): EventLog {
  const state = loadOwnerState();
  const event: EventLog = {
    id: uid('evt'),
    type,
    email: email ? normalizeEmail(email) : undefined,
    detail,
    at: Date.now(),
    country: extra?.country,
    device: extra?.device,
  };
  state.events = [...state.events, event].slice(-5000);
  saveOwnerState(state, event.email ?? '', '');
  return event;
}

/** Record AI tool usage; throws when the tool is off or over its cap. */
export function recordAiUsage(toolId: string, units: number): AiToolConfig {
  const state = loadOwnerState();
  const tool = state.aiTools.find((t) => t.id === toolId);
  if (!tool) throw new Error(`Unknown AI tool: ${toolId}.`);
  if (!tool.enabled) throw new Error(`${tool.name} is turned off by the owner.`);
  if (tool.usage + units > tool.costLimit) {
    throw new Error(`${tool.name} has reached its usage limit (${tool.costLimit}).`);
  }
  tool.usage += units;
  state.events = [
    ...state.events,
    { id: uid('evt'), type: 'ai.use', detail: toolId, at: Date.now() },
  ];
  saveOwnerState(state, accountsStore.sessionEmail() ?? '', 'ai.use', toolId);
  return tool;
}

/* ------------------------------------------------------------------ */
/* CSV / reports / invoice                                             */
/* ------------------------------------------------------------------ */

function csvCell(value: string | number | boolean): string {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csvRow(cells: (string | number | boolean)[]): string {
  return cells.map(csvCell).join(',');
}

export function usersCsv(state: OwnerState): string {
  const rows = [
    csvRow(['email', 'name', 'role', 'status', 'verified', 'plan', 'credits', 'projects', 'country', 'device', 'created_at', 'last_active_at']),
    ...state.users.map((u) =>
      csvRow([
        u.email,
        u.name,
        u.role,
        u.status,
        u.verified,
        u.plan ?? 'free',
        u.credits,
        u.projectsCount,
        u.country,
        u.device,
        new Date(u.createdAt).toISOString(),
        new Date(u.lastActiveAt).toISOString(),
      ]),
    ),
  ];
  return rows.join('\n');
}

export function reportCsv(
  state: OwnerState,
  kind: 'daily' | 'monthly' | 'custom',
  from?: number,
  to?: number,
): string {
  const now = Date.now();
  const end = to ?? now;
  const start = from ?? end - (kind === 'daily' ? 6 : 29) * DAY_MS;
  const stats = dashboardStats(state, start, end);
  const rows = [
    csvRow(['date', 'new_users', 'exports', 'revenue_pkr']),
    ...stats.series.map((d) => csvRow([d.date, d.users, d.exports, d.revenue])),
    csvRow(['total', stats.newUsers, stats.exports, stats.revenuePkr]),
  ];
  return rows.join('\n');
}

export function invoiceText(payment: Payment): string {
  const lines = [
    'Vexora — Payment Invoice',
    `Invoice No: ${payment.invoiceNo}`,
    `Date: ${new Date(payment.createdAt).toISOString().slice(0, 10)}`,
    `Customer: ${payment.email}`,
    `Plan: ${payment.planId}`,
    `Amount: PKR ${payment.amountPkr.toLocaleString('en-PK')}`,
    `Method: ${payment.method}`,
    `Transaction ID: ${payment.txnId}`,
    `Status: ${payment.status}`,
  ];
  if (payment.expiresAt) {
    lines.push(`Plan valid until: ${new Date(payment.expiresAt).toISOString().slice(0, 10)}`);
  }
  lines.push(`Support: ${OWNER_EMAIL}`);
  return lines.join('\n');
}

/* ------------------------------------------------------------------ */
/* TOTP (RFC 6238, HMAC-SHA1 via WebCrypto)                            */
/* ------------------------------------------------------------------ */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(secret: string): Uint8Array {
  const clean = secret.replace(/[\s=-]/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function generateTotpSecret(): string {
  const bytes = new Uint8Array(20);
  globalThis.crypto.getRandomValues(bytes);
  return base32Encode(bytes);
}

async function totpAt(secret: string, atMs: number): Promise<string> {
  const counter = Math.floor(atMs / 30_000);
  const msg = new Uint8Array(8);
  let rest = counter;
  for (let i = 7; i >= 0; i -= 1) {
    msg[i] = rest & 0xff;
    rest = Math.floor(rest / 256);
  }
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    base32Decode(secret) as BufferSource,
    { hash: 'SHA-1', name: 'HMAC' },
    false,
    ['sign'],
  );
  const sig = new Uint8Array(await globalThis.crypto.subtle.sign('HMAC', key, msg as BufferSource));
  const offset = sig[sig.length - 1] & 0x0f;
  const code =
    ((sig[offset] & 0x7f) << 24) |
    ((sig[offset + 1] & 0xff) << 16) |
    ((sig[offset + 2] & 0xff) << 8) |
    (sig[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

export function currentTotp(secret: string, at?: number): Promise<string> {
  return totpAt(secret, at ?? Date.now());
}

/** Verify a 6-digit code, allowing one 30s step of clock drift. */
export async function verifyTotp(secret: string, code: string, at?: number): Promise<boolean> {
  const now = at ?? Date.now();
  const wanted = code.trim();
  for (const offset of [-30_000, 0, 30_000]) {
    if ((await totpAt(secret, now + offset)) === wanted) return true;
  }
  return false;
}

/** Mask a secret/API key for display: ab••••yz. */
export function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 4) return '••••';
  return `${value.slice(0, 2)}••••${value.slice(-2)}`;
}

/* ------------------------------------------------------------------ */
/* Tests                                                               */
/* ------------------------------------------------------------------ */

export function __resetOwnerPanelForTests(): void {
  memoryState = null;
  memoryBackups = null;
  listeners.clear();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(OWNER_PANEL_KEY);
      localStorage.removeItem(BACKUPS_KEY);
    }
  } catch {
    /* ignore */
  }
}
