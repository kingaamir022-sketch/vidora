import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { accountsStore, __resetAuthCacheForTests, OWNER_EMAIL, type Account } from '../lib/auth';
import {
  __resetOwnerPanelForTests,
  ALL_PERMISSIONS,
  analyticsStats,
  applyCoupon,
  approvePayment,
  backupOwnerState,
  can,
  checkLimits,
  currentTotp,
  dashboardStats,
  defaultOwnerState,
  exportOwnerJson,
  generateTotpSecret,
  importOwnerJson,
  invoiceText,
  listBackups,
  loadOwnerState,
  maskSecret,
  mutateOwnerState,
  OWNER_MODULES,
  recordAiUsage,
  recordEvent,
  recordExport,
  refundPayment,
  reportCsv,
  restoreBackup,
  roleForEmail,
  submitPayment,
  subscribeOwnerState,
  usersCsv,
  verifyTotp,
} from '../lib/ownerPanel';

/**
 * v1.0.42 — Owner Panel data/logic layer.
 * Vitest runs in node (no localStorage), so install a tiny shim; both
 * auth.ts and ownerPanel.ts then use it exactly like the browser.
 */

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  clear(): void {
    this.data.clear();
  }
}

function makeAccount(email: string, createdAt = Date.now()): Account {
  return { createdAt, email, hash: 'h', plan: 'free', planExpiresAt: null, salt: 's' };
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

describe('v1.0.42 owner panel defaults', () => {
  it('has all 21 modules in spec order', () => {
    expect(OWNER_MODULES.map((m) => m.id)).toEqual([
      'dashboard', 'users', 'team', 'templates', 'media', 'home', 'plans',
      'payments', 'limits', 'exports', 'ai', 'moderation', 'notifications',
      'support', 'marketing', 'analytics', 'pages', 'settings', 'security',
      'system', 'reports',
    ]);
  });

  it('seeds honest config only — no fake users/payments/events', () => {
    const state = defaultOwnerState();
    expect(state.users).toEqual([]);
    expect(state.payments).toEqual([]);
    expect(state.events).toEqual([]);
    expect(state.plans.map((p) => p.id)).toEqual(['free', 'pro', 'ultra']);
    expect(state.plans[0].pricePkr).toBe(0);
    expect(state.aiTools.map((t) => t.id)).toEqual([
      'captions', 'tts', 'stt', 'bg-remove', 'enhance', 'ai-video', 'ai-image', 'script',
    ]);
    expect(state.pages.map((p) => p.slug)).toEqual(['privacy', 'terms', 'about', 'contact']);
    expect(state.pages[0].body).toContain('Vexora');
    expect(state.faqs.length).toBeGreaterThan(0);
    expect(state.home.banners.length).toBeGreaterThan(0);
    expect(state.settings.appName).toBe('Vexora');
  });

  it('seeds the owner JazzCash account; Easypaisa/bank empty and disabled', () => {
    const state = loadOwnerState();
    const jazzcash = state.paymentAccounts.find((a) => a.method === 'jazzcash');
    expect(jazzcash).toEqual({
      method: 'jazzcash',
      number: '03287468640',
      accountName: 'Muhammad Aamir',
      enabled: true,
    });
    for (const method of ['easypaisa', 'bank'] as const) {
      const account = state.paymentAccounts.find((a) => a.method === method);
      expect(account?.number).toBe('');
      expect(account?.enabled).toBe(false);
    }
  });

  it('syncs users from accountsStore; owner record is owner + verified', () => {
    accountsStore.save(makeAccount(OWNER_EMAIL));
    accountsStore.save(makeAccount('user1@example.com'));
    const state = loadOwnerState();
    const owner = state.users.find((u) => u.email === OWNER_EMAIL);
    expect(owner?.role).toBe('owner');
    expect(owner?.verified).toBe(true);
    const user = state.users.find((u) => u.email === 'user1@example.com');
    expect(user?.role).toBe('user');
    expect(user?.plan).toBe('free');
    // Reloading does not duplicate records.
    expect(loadOwnerState().users).toHaveLength(2);
  });
});

describe('v1.0.42 permissions', () => {
  function seedTeam() {
    mutateOwnerState(OWNER_EMAIL, 'team.manage', 'team.seed', (draft) => {
      draft.team.push(
        { email: 'admin@example.com', name: 'Admin', role: 'admin', addedAt: Date.now() },
        { email: 'mod@example.com', name: 'Mod', role: 'moderator', addedAt: Date.now() },
        { email: 'help@example.com', name: 'Help', role: 'support', addedAt: Date.now() },
      );
    });
    return loadOwnerState();
  }

  it('owner can do everything; non-team can do nothing', () => {
    const state = seedTeam();
    for (const permission of ALL_PERMISSIONS) {
      expect(can(state, OWNER_EMAIL, permission)).toBe(true);
      expect(can(state, 'stranger@example.com', permission)).toBe(false);
    }
    expect(roleForEmail(state, OWNER_EMAIL)).toBe('owner');
    expect(roleForEmail(state, 'stranger@example.com')).toBeNull();
  });

  it('support cannot touch payments; admin cannot touch security/system/team-delete', () => {
    const state = seedTeam();
    expect(can(state, 'help@example.com', 'payments.view')).toBe(false);
    expect(can(state, 'help@example.com', 'payments.manage')).toBe(false);
    expect(can(state, 'help@example.com', 'support.manage')).toBe(true);
    expect(can(state, 'help@example.com', 'users.view')).toBe(true);
    expect(can(state, 'help@example.com', 'users.manage')).toBe(false);

    expect(can(state, 'admin@example.com', 'payments.manage')).toBe(true);
    expect(can(state, 'admin@example.com', 'security.manage')).toBe(false);
    expect(can(state, 'admin@example.com', 'system.manage')).toBe(false);
    expect(can(state, 'admin@example.com', 'team.delete')).toBe(false);

    expect(can(state, 'mod@example.com', 'moderation.manage')).toBe(true);
    expect(can(state, 'mod@example.com', 'templates.manage')).toBe(true);
    expect(can(state, 'mod@example.com', 'plans.manage')).toBe(false);
  });

  it('mutateOwnerState enforces permission and logs activity', () => {
    seedTeam();
    expect(() =>
      mutateOwnerState('help@example.com', 'payments.manage', 'payments.hack', () => {}),
    ).toThrow(/Permission denied/);

    const before = loadOwnerState().activity.length;
    const next = mutateOwnerState(OWNER_EMAIL, 'settings.manage', 'settings.update', (draft) => {
      draft.settings.maintenance = true;
    });
    expect(next.settings.maintenance).toBe(true);
    expect(loadOwnerState().settings.maintenance).toBe(true);
    expect(next.activity.length).toBe(before + 1);
    expect(next.activity[next.activity.length - 1]).toMatchObject({
      actor: OWNER_EMAIL,
      action: 'settings.update',
    });
  });

  it('mutate with backup snapshots before the change', () => {
    mutateOwnerState(OWNER_EMAIL, 'plans.manage', 'plans.price', (draft) => {
      draft.plans[1].pricePkr = 1299;
    }, { backup: true });
    const backups = listBackups();
    expect(backups.length).toBeGreaterThan(0);
    expect(backups[0].label).toContain('plans.price');
  });
});

describe('v1.0.42 payments & coupons', () => {
  it('approval activates premium in accountsStore with expiry + credits', () => {
    accountsStore.save(makeAccount('buyer@example.com'));
    loadOwnerState(); // sync user record
    const payment = submitPayment({
      email: 'buyer@example.com',
      planId: 'pro',
      amountPkr: 999,
      method: 'jazzcash',
      txnId: 'TXN-123',
      screenshotName: 'shot.png',
    });
    expect(payment.status).toBe('pending');
    expect(payment.invoiceNo).toMatch(/^VX-\d{8}-\d{4}$/);

    mutateOwnerState(OWNER_EMAIL, 'payments.manage', 'payments.approve', (draft) => {
      approvePayment(draft, payment.id, true);
    });

    const account = accountsStore.get('buyer@example.com');
    expect(account?.plan).toBe('pro');
    expect(account?.planExpiresAt).toBeGreaterThan(Date.now());
    const state = loadOwnerState();
    const stored = state.payments.find((p) => p.id === payment.id);
    expect(stored?.status).toBe('approved');
    expect(stored?.expiresAt).toBe(account?.planExpiresAt);
    expect(state.users.find((u) => u.email === 'buyer@example.com')?.credits).toBe(200);
    expect(invoiceText(stored!)).toContain(payment.invoiceNo);
    expect(invoiceText(stored!)).toContain('PKR 999');

    // Refund drops the plan back to free.
    mutateOwnerState(OWNER_EMAIL, 'payments.manage', 'payments.refund', (draft) => {
      refundPayment(draft, payment.id);
    });
    expect(accountsStore.get('buyer@example.com')?.plan).toBe('free');
    expect(loadOwnerState().payments[0].status).toBe('refunded');
  });

  it('rejection does not change the plan', () => {
    accountsStore.save(makeAccount('buyer2@example.com'));
    const payment = submitPayment({
      email: 'buyer2@example.com', planId: 'ultra', amountPkr: 2499,
      method: 'easypaisa', txnId: 'TXN-9',
    });
    mutateOwnerState(OWNER_EMAIL, 'payments.manage', 'payments.reject', (draft) => {
      approvePayment(draft, payment.id, false);
    });
    expect(accountsStore.get('buyer2@example.com')?.plan).toBe('free');
    expect(loadOwnerState().payments[0].status).toBe('rejected');
  });

  it('coupon validates expiry/uses and increments', () => {
    mutateOwnerState(OWNER_EMAIL, 'marketing.manage', 'coupons.add', (draft) => {
      draft.coupons.push(
        { code: 'SAVE20', discountPct: 20, expiresAt: Date.now() + 86_400_000, uses: 0, maxUses: 2 },
        { code: 'OLD', discountPct: 50, expiresAt: Date.now() - 1000, uses: 0, maxUses: 5 },
      );
    });
    const state = loadOwnerState();
    expect(applyCoupon(state, 'save20')).toEqual({ discountPct: 20 });
    expect(state.coupons[0].uses).toBe(1);
    expect(() => applyCoupon(state, 'OLD')).toThrow(/expired/);
    expect(() => applyCoupon(state, 'NOPE')).toThrow(/not valid/);
    applyCoupon(state, 'SAVE20');
    expect(() => applyCoupon(state, 'SAVE20')).toThrow(/limit/);
  });
});

describe('v1.0.42 limits, exports, AI usage', () => {
  it('checkLimits enforces every kind', () => {
    const state = loadOwnerState();
    expect(checkLimits(state, 'upload', 100).ok).toBe(true);
    expect(checkLimits(state, 'upload', 9999).ok).toBe(false);
    expect(checkLimits(state, 'videoLength', 60).ok).toBe(true);
    expect(checkLimits(state, 'videoLength', 99999).ok).toBe(false);
    expect(checkLimits(state, 'exportQuality', '1080p').ok).toBe(true);
    expect(checkLimits(state, 'exportQuality', '4k').ok).toBe(false);
    expect(checkLimits(state, 'dailyExports', 1).ok).toBe(true);
    expect(checkLimits(state, 'dailyExports', 999).ok).toBe(false);
    expect(checkLimits(state, 'storage', 99999).ok).toBe(false);
    expect(checkLimits(state, 'aiCredits', 99999).ok).toBe(false);
  });

  it('recordExport feeds daily-export and storage limits', () => {
    accountsStore.save(makeAccount('maker@example.com'));
    mutateOwnerState(OWNER_EMAIL, 'limits.manage', 'limits.tighten', (draft) => {
      draft.limits.dailyExports = 1;
      draft.limits.storageMb = 10;
    });
    recordExport({ email: 'maker@example.com', title: 'First', status: 'done', sizeMb: 8 });
    const state = loadOwnerState();
    expect(checkLimits(state, 'dailyExports', 1, 'maker@example.com').ok).toBe(false);
    expect(checkLimits(state, 'storage', 5, 'maker@example.com').ok).toBe(false);
    expect(checkLimits(state, 'storage', 1, 'maker@example.com').ok).toBe(true);
  });

  it('recordAiUsage respects enabled flag and cost limit', () => {
    const tool = recordAiUsage('captions', 5);
    expect(tool.usage).toBe(5);
    expect(() => recordAiUsage('captions', 99999)).toThrow(/limit/);
    mutateOwnerState(OWNER_EMAIL, 'ai.manage', 'ai.disable', (draft) => {
      draft.aiTools.find((t) => t.id === 'tts')!.enabled = false;
    });
    expect(() => recordAiUsage('tts', 1)).toThrow(/turned off/);
    expect(() => recordAiUsage('nope', 1)).toThrow(/Unknown/);
  });
});

describe('v1.0.42 backup / restore / export / import', () => {
  it('backup then restore brings back the old value (with pre-restore backup)', () => {
    mutateOwnerState(OWNER_EMAIL, 'settings.manage', 'settings.name', (draft) => {
      draft.settings.appName = 'Before';
    });
    const meta = backupOwnerState('manual');
    expect(meta.size).toBeGreaterThan(0);
    mutateOwnerState(OWNER_EMAIL, 'settings.manage', 'settings.name', (draft) => {
      draft.settings.appName = 'After';
    });
    expect(loadOwnerState().settings.appName).toBe('After');

    const restored = restoreBackup(OWNER_EMAIL, meta.id);
    expect(restored.settings.appName).toBe('Before');
    expect(listBackups().some((b) => b.label === 'Before restore')).toBe(true);
    expect(() => restoreBackup('stranger@example.com', meta.id)).toThrow(/Permission denied/);
  });

  it('export/import round-trips and import backs up first', () => {
    mutateOwnerState(OWNER_EMAIL, 'settings.manage', 'settings.color', (draft) => {
      draft.settings.primaryColor = '#123456';
    });
    const json = exportOwnerJson();
    expect(JSON.parse(json).state.settings.primaryColor).toBe('#123456'); // v1.0.50 envelope
    mutateOwnerState(OWNER_EMAIL, 'settings.manage', 'settings.color', (draft) => {
      draft.settings.primaryColor = '#abcdef';
    });
    const imported = importOwnerJson(OWNER_EMAIL, json);
    expect(imported.settings.primaryColor).toBe('#123456');
    expect(listBackups().some((b) => b.label === 'Before import')).toBe(true);
    expect(() => importOwnerJson(OWNER_EMAIL, 'not json')).toThrow(/not valid JSON/);
  });
});

describe('v1.0.42 dashboard & analytics from real records', () => {
  it('computes stats from seeded accounts, exports and payments', () => {
    const now = Date.now();
    accountsStore.save(makeAccount(OWNER_EMAIL, now - 2 * 86_400_000));
    accountsStore.save(makeAccount('a@example.com', now - 86_400_000));
    accountsStore.save(makeAccount('b@example.com', now));
    accountsStore.setSession('b@example.com');
    loadOwnerState();

    recordExport({ email: 'a@example.com', title: 'V1', status: 'done', sizeMb: 12 });
    recordExport({ email: 'b@example.com', title: 'V2', status: 'done', sizeMb: 8 });
    const payment = submitPayment({
      email: 'a@example.com', planId: 'pro', amountPkr: 999, method: 'jazzcash', txnId: 'T1',
    });
    mutateOwnerState(OWNER_EMAIL, 'payments.manage', 'payments.approve', (draft) => {
      approvePayment(draft, payment.id, true);
    });
    recordAiUsage('captions', 3);
    recordEvent('template.use', 'a@example.com', 'tpl-1');
    recordEvent('template.use', 'b@example.com', 'tpl-1');

    const state = loadOwnerState();
    const stats = dashboardStats(state, now - 7 * 86_400_000, now + 1000);
    expect(stats.totalUsers).toBe(3);
    expect(stats.newUsers).toBe(3);
    expect(stats.onlineUsers).toBeGreaterThanOrEqual(1); // b is the live session
    expect(stats.exports).toBe(2);
    expect(stats.revenuePkr).toBe(999);
    expect(stats.storageMb).toBe(20);
    expect(stats.aiUsage).toBe(3);
    expect(stats.series.length).toBeGreaterThan(0);
    expect(stats.series.reduce((s, d) => s + d.revenue, 0)).toBe(999);

    const analytics = analyticsStats(state);
    expect(analytics.popularTemplates).toEqual([{ id: 'tpl-1', count: 2 }]);
    expect(analytics.popularTools[0]).toEqual({ id: 'captions', count: 3 });
    expect(analytics.conversionPct).toBe(33); // 1 of 3 users paid
    expect(analytics.retentionPct).toBe(100);
  });

  it('analytics are honest zeroes with no data beyond the owner record', () => {
    const analytics = analyticsStats(loadOwnerState());
    expect(analytics.popularTemplates).toEqual([]);
    expect(analytics.conversionPct).toBe(0);
    expect(analytics.countries).toEqual([]);
  });
});

describe('v1.0.42 subscribe, CSV, TOTP, masking', () => {
  it('subscribers are notified on save (live config apply)', () => {
    const seen: string[] = [];
    const unsubscribe = subscribeOwnerState((state) => seen.push(state.settings.appName));
    mutateOwnerState(OWNER_EMAIL, 'settings.manage', 'settings.rename', (draft) => {
      draft.settings.appName = 'Vexora Pro';
    });
    expect(seen).toEqual(['Vexora Pro']);
    unsubscribe();
    mutateOwnerState(OWNER_EMAIL, 'settings.manage', 'settings.rename', (draft) => {
      draft.settings.appName = 'Vexora';
    });
    expect(seen).toEqual(['Vexora Pro']);
  });

  it('usersCsv and reportCsv produce headers + rows', () => {
    accountsStore.save(makeAccount('csv@example.com'));
    recordExport({ email: 'csv@example.com', title: 'Clip', status: 'done', sizeMb: 5 });
    const state = loadOwnerState();
    const users = usersCsv(state);
    expect(users.split('\n')[0]).toContain('email,name,role');
    expect(users).toContain('csv@example.com');

    const now = Date.now();
    const report = reportCsv(state, 'custom', now - 86_400_000, now + 1000);
    expect(report.split('\n')[0]).toBe('date,new_users,exports,revenue_pkr');
    expect(report).toContain('total');
    expect(reportCsv(state, 'daily')).toContain('date,new_users');
    expect(reportCsv(state, 'monthly')).toContain('date,new_users');
  });

  it('TOTP: current code verifies, wrong code fails', async () => {
    const secret = generateTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]+$/);
    const code = await currentTotp(secret);
    expect(code).toMatch(/^\d{6}$/);
    expect(await verifyTotp(secret, code)).toBe(true);
    const wrong = code === '000000' ? '111111' : '000000';
    expect(await verifyTotp(secret, wrong)).toBe(false);
  });

  it('maskSecret hides the middle', () => {
    expect(maskSecret('')).toBe('');
    expect(maskSecret('abc')).toBe('••••');
    expect(maskSecret('sk-1234567890')).toBe('sk••••90');
  });
});
