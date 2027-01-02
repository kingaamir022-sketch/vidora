import { useMemo, useState, type ReactNode } from 'react';
import {
  accountsStore,
  effectivePlan,
  generateAccessKey,
  listGrants,
  logout,
  registryEntryFor,
  registryUrl,
  setRegistryUrl,
  type CurrentUser,
  type Plan,
} from '../lib/auth';
import {
  ALL_PERMISSIONS,
  OWNER_MODULES,
  ROLE_PERMISSIONS,
  analyticsStats,
  approvePayment,
  backupOwnerState,
  can,
  dashboardStats,
  exportOwnerJson,
  generateTotpSecret,
  importOwnerJson,
  invoiceText,
  listBackups,
  loadOwnerState,
  maskSecret,
  mutateOwnerState,
  refundPayment,
  reportCsv,
  restoreBackup,
  roleForEmail,
  usersCsv,
  verifyTotp,
  type Coupon,
  type MediaKind,
  type OwnerState,
  type Payment,
  type PaymentMethod,
  type Permission,
  type Role,
} from '../lib/ownerPanel';
import { appendAudit, readAiGuard, readAuditLog, verifyAuditChain, writeAiGuard } from '../lib/aiGuard';
import { loadSbom, signedSbom, type Sbom } from '../lib/sbom';
import {
  ROLLOUT_STEPS,
  clearFlagOverrides,
  effectiveFlags,
  flagBucket,
  flagEnabledFor,
  getInstallId,
  isFlagExpired,
  readOverrides,
  refreshRemoteFlags,
  serializeFlagsConfig,
  setFlagOverride,
  useFlag,
  type RolloutPercent,
} from '../lib/featureFlags';
import { useEffect } from 'react';
import { allSloReports, clearMetrics, exportMetricsJson, readMetrics, SLO_WINDOW_DAYS } from '../lib/observability';

/**
 * v1.0.42 — Complete Owner Panel: 21 modules, every button real.
 *
 * Owner: Muhammad Aamir (kingaamir022@gmail.com), lifetime Ultra.
 * All data lives in the local owner state (src/lib/ownerPanel.ts,
 * Drive-sync-ready JSON); every mutation goes through
 * mutateOwnerState (permission check + activity log + optional
 * backup). Items that truly need a rented server are labelled
 * "Needs paid service" instead of pretending to work.
 *
 * Rendered in the Dashboard main area (sidebar "Owner") and inside
 * the account dialog for the signed-in owner.
 */

/* ------------------------------------------------------------------ */
/* Small shared helpers                                                */
/* ------------------------------------------------------------------ */

const inputClass =
  'w-full rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] px-3 py-2 text-sm text-[#F2F2F2] outline-none focus:border-[#00D9D9]';
const btnPrimary =
  'rounded-lg bg-[#00D9D9] px-3 py-2 text-sm font-semibold text-[#062A2A] hover:brightness-110 disabled:opacity-50';
const btnGhost =
  'rounded-lg border border-[#2E2E2E] px-3 py-2 text-sm text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2] disabled:opacity-50';
const btnDanger =
  'rounded-lg border border-red-900 px-3 py-2 text-sm text-red-300 hover:bg-red-950 disabled:opacity-50';
const btnSmall =
  'rounded-md border border-[#2E2E2E] px-2 py-1 text-xs text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2] disabled:opacity-50';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function fmtDate(at?: number | null): string {
  if (!at) return '—';
  return new Date(at).toLocaleString();
}

function fmtDay(at?: number | null): string {
  if (!at) return '—';
  return new Date(at).toLocaleDateString();
}

/** timestamp -> value for <input type="datetime-local"> */
function toLocalInput(at?: number | null): string {
  if (!at) return '';
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(value: string): number | null {
  if (!value) return null;
  const at = new Date(value).getTime();
  return Number.isNaN(at) ? null : at;
}

function downloadFile(name: string, content: string, type = 'text/plain'): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function printText(title: string, text: string): void {
  const win = window.open('', '_blank');
  if (!win) {
    window.print();
    return;
  }
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  win.document.write(
    `<html><head><title>${title}</title></head><body style="font-family:monospace;white-space:pre-wrap;padding:24px">${esc}</body></html>`,
  );
  win.document.close();
  win.focus();
  win.print();
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsText(file);
  });
}

function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="space-y-3 rounded-xl border border-[#2E2E2E] bg-[#141414] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#F2F2F2]">{title}</h3>
        {right}
      </div>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-[#A8A8A8]">{label}</span>
      {children}
    </label>
  );
}

function TextInput(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <Field label={props.label}>
      <input
        aria-label={props.label}
        type={props.type ?? 'text'}
        value={props.value}
        placeholder={props.placeholder}
        onChange={(e) => props.onChange(e.target.value)}
        className={inputClass}
      />
    </Field>
  );
}

function NumInput(props: { label: string; value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <Field label={props.label}>
      <input
        aria-label={props.label}
        type="number"
        min={props.min ?? 0}
        value={Number.isFinite(props.value) ? props.value : 0}
        onChange={(e) => props.onChange(Number(e.target.value) || 0)}
        className={inputClass}
      />
    </Field>
  );
}

function Select<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <Field label={props.label}>
      <select
        aria-label={props.label}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as T)}
        className={inputClass}
      >
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function Toggle(props: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-[#F2F2F2]">
      <input
        aria-label={props.label}
        type="checkbox"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
        className="h-4 w-4 accent-[#00D9D9]"
      />
      {props.label}
    </label>
  );
}

function Btn(props: {
  children: ReactNode;
  onClick: () => void;
  kind?: 'primary' | 'ghost' | 'danger' | 'small';
  disabled?: boolean;
}) {
  const cls =
    props.kind === 'primary'
      ? btnPrimary
      : props.kind === 'danger'
        ? btnDanger
        : props.kind === 'small'
          ? btnSmall
          : btnGhost;
  return (
    <button type="button" className={cls} disabled={props.disabled} onClick={props.onClick}>
      {props.children}
    </button>
  );
}

function PaidNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-amber-900 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
      Needs paid service: {children}
    </p>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-[#6E6E6E]">{children}</p>;
}

function Badge({ children, tone }: { children: ReactNode; tone?: 'teal' | 'red' | 'amber' | 'grey' }) {
  const cls =
    tone === 'teal'
      ? 'bg-[#00D9D9]/15 text-[#00D9D9]'
      : tone === 'red'
        ? 'bg-red-950 text-red-300'
        : tone === 'amber'
          ? 'bg-amber-950 text-amber-200'
          : 'bg-[#2E2E2E] text-[#A8A8A8]';
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{children}</span>;
}

/** Context handed to every module screen. */
interface Ctx {
  state: OwnerState;
  actor: string;
  mutate: (
    permission: Permission,
    action: string,
    fn: (draft: OwnerState) => void,
    opts?: { backup?: boolean; detail?: string; notice?: string },
  ) => boolean;
  setState: (s: OwnerState) => void;
  refresh: () => void;
  notice: (msg: string) => void;
  fail: (msg: string) => void;
  onOpenTemplates?: () => void;
}

/** Permission needed to open each module (locked note when missing). */
const MODULE_PERMISSION: Record<string, Permission> = {
  dashboard: 'dashboard.view',
  users: 'users.view',
  team: 'team.view',
  templates: 'templates.view',
  media: 'media.view',
  home: 'home.manage',
  plans: 'plans.manage',
  payments: 'payments.view',
  limits: 'limits.manage',
  exports: 'exports.view',
  ai: 'ai.view',
  moderation: 'moderation.view',
  notifications: 'notifications.view',
  support: 'support.view',
  marketing: 'marketing.view',
  analytics: 'analytics.view',
  pages: 'pages.manage',
  settings: 'settings.manage',
  security: 'security.manage',
  system: 'system.manage',
  reports: 'reports.view',
};

/* ------------------------------------------------------------------ */
/* 1. Dashboard                                                        */
/* ------------------------------------------------------------------ */

function DashboardModule({ ctx }: { ctx: Ctx }) {
  const [from, setFrom] = useState(() => toLocalInput(Date.now() - 13 * 86400000).slice(0, 10));
  const [to, setTo] = useState(() => toLocalInput(Date.now()).slice(0, 10));
  const stats = useMemo(
    () =>
      dashboardStats(
        ctx.state,
        from ? new Date(`${from}T00:00:00`).getTime() : undefined,
        to ? new Date(`${to}T23:59:59`).getTime() : undefined,
      ),
    [ctx.state, from, to],
  );
  const cards: { label: string; value: string; hint?: string }[] = [
    { label: 'Total users', value: String(stats.totalUsers) },
    { label: 'New users (range)', value: String(stats.newUsers) },
    { label: 'Active users (30 days)', value: String(stats.activeUsers) },
    {
      label: 'Online now',
      value: String(stats.onlineUsers),
      hint: 'Local session based (active on this PC in last 5 min). True presence needs a paid server.',
    },
    { label: 'Projects', value: String(stats.projects) },
    { label: 'Exports (range)', value: String(stats.exports) },
    { label: 'Revenue (range)', value: `PKR ${stats.revenuePkr.toLocaleString('en-PK')}` },
    { label: 'Storage used', value: `${stats.storageMb.toFixed(1)} MB` },
    { label: 'AI usage (units)', value: String(stats.aiUsage) },
  ];
  const maxUsers = Math.max(1, ...stats.series.map((d) => d.users));
  const maxRevenue = Math.max(1, ...stats.series.map((d) => d.revenue));
  const W = 640;
  const H = 160;
  const barW = stats.series.length ? W / stats.series.length : W;
  const line = stats.series
    .map((d, i) => `${(i + 0.5) * barW},${H - 8 - (d.revenue / maxRevenue) * (H - 24)}`)
    .join(' ');
  return (
    <div className="space-y-4">
      <Section title="Date range">
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="From" type="date" value={from} onChange={setFrom} />
          <TextInput label="To" type="date" value={to} onChange={setTo} />
        </div>
      </Section>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-[#2E2E2E] bg-[#141414] p-4">
            <p className="text-xs text-[#A8A8A8]">{c.label}</p>
            <p className="mt-1 text-2xl font-bold text-[#F2F2F2]">{c.value}</p>
            {c.hint && <p className="mt-1 text-[11px] text-[#6E6E6E]">{c.hint}</p>}
          </div>
        ))}
      </div>
      <Section title="New users (bars) & revenue PKR (line) per day">
        {stats.series.length === 0 ? (
          <Empty>No data in this range yet.</Empty>
        ) : (
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Users and revenue chart">
            {stats.series.map((d, i) => {
              const h = (d.users / maxUsers) * (H - 24);
              return (
                <rect
                  key={d.date}
                  x={i * barW + 2}
                  y={H - 8 - h}
                  width={Math.max(2, barW - 4)}
                  height={h}
                  fill="#00D9D9"
                  opacity={0.75}
                >
                  <title>{`${d.date}: ${d.users} users, ${d.exports} exports, PKR ${d.revenue}`}</title>
                </rect>
              );
            })}
            <polyline points={line} fill="none" stroke="#F5C542" strokeWidth={2} />
          </svg>
        )}
        <div className="flex flex-wrap gap-2 text-[11px] text-[#6E6E6E]">
          {stats.series.map((d) => (
            <span key={d.date}>
              {d.date.slice(5)}: {d.users}u · {d.exports}e · ₨{d.revenue}
            </span>
          ))}
        </div>
      </Section>
      <Section title="Recent activity">
        {ctx.state.activity.length === 0 ? (
          <Empty>No owner activity yet. Actions you take in this panel are logged here.</Empty>
        ) : (
          <ul className="space-y-1 text-sm text-[#A8A8A8]">
            {[...ctx.state.activity].slice(-15).reverse().map((a) => (
              <li key={a.id}>
                <span className="text-[#F2F2F2]">{a.action}</span>
                {a.detail ? ` — ${a.detail}` : ''} · {a.actor} · {fmtDate(a.at)}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Grant access key + Drive registry (kept from the original panel)    */
/* ------------------------------------------------------------------ */

function GrantSection({ ctx }: { ctx: Ctx }) {
  const [grantEmail, setGrantEmail] = useState('');
  const [grantPlan, setGrantPlan] = useState<Exclude<Plan, 'free'>>('ultra');
  const [grantDays, setGrantDays] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [registryEntry, setRegistryEntry] = useState('');
  const [urlInput, setUrlInput] = useState(() => registryUrl());
  const [grants, setGrants] = useState(() => listGrants());

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (err) {
      setGeneratedKey('');
      setRegistryEntry('');
      ctx.fail(err instanceof Error ? err.message : 'Something went wrong.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-[#00D9D9]/40 p-4">
        <h3 className="text-sm font-semibold text-[#00D9D9]">Grant a plan to an email</h3>
        <p className="-mt-2 text-xs text-[#A8A8A8]">
          The key only works for that email address. Lifetime when the days field is empty.
        </p>
        <input aria-label="Grant email" type="email" required value={grantEmail} onChange={(e) => setGrantEmail(e.target.value)} placeholder="Email to grant" className={inputClass} />
        <div className="flex gap-2">
          <select aria-label="Grant plan" value={grantPlan} onChange={(e) => setGrantPlan(e.target.value as Exclude<Plan, 'free'>)} className={inputClass}>
            <option value="ultra">Ultra</option>
            <option value="pro">Pro</option>
          </select>
          <input aria-label="Grant days" type="number" min="1" value={grantDays} onChange={(e) => setGrantDays(e.target.value)} placeholder="Days (empty = lifetime)" className={inputClass} />
        </div>
        <button
          type="button"
          className={`${btnPrimary} w-full`}
          onClick={() =>
            run(async () => {
              const days = grantDays.trim() ? Number(grantDays) : null;
              setGeneratedKey(await generateAccessKey(ctx.actor, grantEmail, grantPlan, days));
              setRegistryEntry(JSON.stringify(await registryEntryFor(grantEmail, grantPlan, days)));
              setGrants(listGrants());
            })
          }
        >
          Generate access key
        </button>
        {generatedKey && (
          <div className="space-y-2">
            <p className="text-xs text-[#A8A8A8]">Send this key to that person. It only works for their email.</p>
            <textarea aria-label="Generated access key" readOnly value={generatedKey} rows={3} className={inputClass} />
            <p className="text-xs text-[#A8A8A8]">
              Drive registry entry (hashed email only — paste into the grants JSON file in your Drive):
            </p>
            <textarea aria-label="Drive registry entry" readOnly value={registryEntry} rows={3} className={inputClass} />
          </div>
        )}
      </div>

      <Section title="Drive grants registry URL">
        <p className="text-xs text-[#A8A8A8]">Anyone-with-link JSON file holding the hashed-email grants.</p>
        <input aria-label="Drive grants registry URL" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} placeholder="https://drive.google.com/…" className={inputClass} />
        <Btn
          onClick={() =>
            run(async () => {
              setRegistryUrl(urlInput);
              ctx.notice(urlInput.trim() ? 'Registry URL saved on this PC.' : 'Registry URL cleared.');
            })
          }
        >
          Save registry URL
        </Btn>
      </Section>

      {grants.length > 0 && (
        <Section title="Grants made on this PC">
          <ul className="space-y-1 text-sm text-[#A8A8A8]">
            {grants.map((g, i) => (
              <li key={i}>
                {g.email} · {g.plan.toUpperCase()} · {g.days === null ? 'Lifetime' : `${g.days} days`} ·{' '}
                {new Date(g.createdAt).toLocaleDateString()}
              </li>
            ))}
          </ul>
          <p className="text-xs text-[#6E6E6E]">A grant cannot be revoked on another PC without a server.</p>
        </Section>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Users                                                            */
/* ------------------------------------------------------------------ */

function UserProfile({ ctx, email }: { ctx: Ctx; email: string }) {
  const record = ctx.state.users.find((u) => u.email === email);
  const account = accountsStore.get(email);
  const [name, setName] = useState(record?.name ?? '');
  const [credits, setCredits] = useState(record?.credits ?? 0);
  const [country, setCountry] = useState(record?.country ?? '');
  const [device, setDevice] = useState(record?.device ?? '');
  const [premiumPlan, setPremiumPlan] = useState<Exclude<Plan, 'free'>>('pro');
  const [premiumDays, setPremiumDays] = useState(30);
  const [creditDelta, setCreditDelta] = useState(50);
  const [resetKey, setResetKey] = useState('');
  if (!record) return <Empty>User record not found.</Empty>;

  const patch = (action: string, fn: (u: OwnerState['users'][number]) => void, notice?: string) =>
    ctx.mutate(
      'users.manage',
      action,
      (draft) => {
        const u = draft.users.find((x) => x.email === email);
        if (u) fn(u);
      },
      { detail: email, notice },
    );

  const setStatus = (status: typeof record.status) => {
    if (status === 'blocked' && !window.confirm(`Block ${email}? They will be marked blocked in the app.`)) return;
    if (status === 'deleted' && !window.confirm(`Delete ${email}? This is a soft delete — you can restore it.`)) return;
    patch(`users.${status}`, (u) => {
      u.status = status;
      u.deletedAt = status === 'deleted' ? Date.now() : undefined;
    }, `${email} is now ${status}.`);
  };

  const givePremium = () => {
    if (!account) {
      ctx.fail('No local account for this email on this PC — use a grant access key instead.');
      return;
    }
    account.plan = premiumPlan;
    account.planExpiresAt = premiumDays > 0 ? Date.now() + premiumDays * 86400000 : null;
    accountsStore.save(account);
    patch('users.givePremium', (u) => {
      u.plan = premiumPlan;
    }, `${premiumPlan.toUpperCase()} given to ${email}${premiumDays > 0 ? ` for ${premiumDays} days` : ' (lifetime)'}.`);
  };

  const removePremium = () => {
    if (account) {
      account.plan = 'free';
      account.planExpiresAt = null;
      accountsStore.save(account);
    }
    patch('users.removePremium', (u) => {
      u.plan = 'free';
    }, `Premium removed from ${email}.`);
  };

  const forceLogout = () => {
    if (accountsStore.sessionEmail() === email) {
      logout();
      ctx.notice(`${email} was signed in on this PC and has been signed out.`);
    } else {
      ctx.notice(`${email} is not signed in on this PC. Signing out other PCs needs a paid server.`);
    }
    patch('users.forceLogout', (u) => {
      u.lastActiveAt = u.lastActiveAt;
    });
  };

  const makeResetKey = async () => {
    try {
      const plan = account ? effectivePlan(account) : 'free';
      const key = await generateAccessKey(
        ctx.actor,
        email,
        plan === 'free' ? 'pro' : plan,
        30,
      );
      if (accountsStore.sessionEmail() === email) logout();
      setResetKey(key);
      ctx.notice('Reset key generated and local session cleared. Send the key to the user.');
    } catch (err) {
      ctx.fail(err instanceof Error ? err.message : 'Could not generate a reset key.');
    }
  };

  return (
    <Section title={`Profile — ${email}`}>
      <div className="flex flex-wrap gap-2 text-xs text-[#A8A8A8]">
        <Badge tone="teal">{(account ? effectivePlan(account) : record.plan ?? 'free').toUpperCase()}</Badge>
        <Badge>{record.role}</Badge>
        <Badge tone={record.status === 'active' ? 'teal' : 'red'}>{record.status}</Badge>
        <Badge>{record.verified ? 'verified' : 'not verified'}</Badge>
        <span>Joined {fmtDay(record.createdAt)} · Last active {fmtDate(record.lastActiveAt)} · Projects {record.projectsCount}</span>
        {account?.planExpiresAt && <span>Plan expires {fmtDay(account.planExpiresAt)}</span>}
        {!account && <span>No local account on this PC (record only).</span>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextInput label="Name" value={name} onChange={setName} />
        <NumInput label="Credits" value={credits} onChange={setCredits} />
        <TextInput label="Country" value={country} onChange={setCountry} />
        <TextInput label="Device" value={device} onChange={setDevice} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Btn
          kind="primary"
          onClick={() =>
            patch('users.edit', (u) => {
              u.name = name;
              u.credits = Math.max(0, credits);
              u.country = country;
              u.device = device;
            }, 'User profile saved.')
          }
        >
          Save profile
        </Btn>
        <Btn onClick={() => patch('users.verify', (u) => { u.verified = !u.verified; }, record.verified ? 'Verification removed.' : 'User verified.')}>
          {record.verified ? 'Remove verification' : 'Verify user'}
        </Btn>
        {record.status !== 'active' && <Btn onClick={() => setStatus('active')}>Activate / Restore</Btn>}
        {record.status === 'active' && <Btn onClick={() => setStatus('suspended')}>Suspend</Btn>}
        {record.status !== 'blocked' && record.status !== 'deleted' && (
          <Btn kind="danger" onClick={() => setStatus('blocked')}>Block</Btn>
        )}
        {record.status !== 'deleted' && (
          <Btn kind="danger" onClick={() => setStatus('deleted')}>Delete user</Btn>
        )}
        <Btn onClick={forceLogout}>Force logout</Btn>
      </div>
      <div className="grid grid-cols-3 items-end gap-3">
        <Select
          label="Premium plan"
          value={premiumPlan}
          options={[
            { value: 'pro', label: 'Pro' },
            { value: 'ultra', label: 'Ultra' },
          ]}
          onChange={setPremiumPlan}
        />
        <NumInput label="Days (0 = lifetime)" value={premiumDays} onChange={setPremiumDays} />
        <div className="flex gap-2">
          <Btn kind="primary" onClick={givePremium}>Give premium</Btn>
          <Btn onClick={removePremium}>Remove premium</Btn>
        </div>
      </div>
      <div className="grid grid-cols-3 items-end gap-3">
        <NumInput label="Credits amount" value={creditDelta} onChange={setCreditDelta} />
        <Btn
          onClick={() =>
            patch('users.credits.add', (u) => { u.credits += Math.abs(creditDelta); }, `Added ${Math.abs(creditDelta)} credits.`)
          }
        >
          Add credits
        </Btn>
        <Btn
          onClick={() =>
            patch('users.credits.remove', (u) => { u.credits = Math.max(0, u.credits - Math.abs(creditDelta)); }, `Removed ${Math.abs(creditDelta)} credits.`)
          }
        >
          Remove credits
        </Btn>
      </div>
      <div className="space-y-2">
        <Btn onClick={() => void makeResetKey()}>Reset password (generate reset key)</Btn>
        <p className="text-xs text-[#6E6E6E]">
          Passwords are hashed on the user's PC and cannot be reset from here without a server, so this
          generates a signed reset key (email-bound access key) and clears the local session. Label: reset key.
        </p>
        {resetKey && <textarea aria-label="Reset key" readOnly value={resetKey} rows={3} className={inputClass} />}
      </div>
    </Section>
  );
}

function UsersModule({ ctx }: { ctx: Ctx }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'blocked' | 'suspended' | 'deleted'>('all');
  const [selected, setSelected] = useState('');
  const accounts = useMemo(() => new Map(accountsStore.all().map((a) => [a.email, a])), [ctx.state]);
  const rows = ctx.state.users.filter(
    (u) =>
      (status === 'all' || u.status === status) &&
      (u.email.includes(search.toLowerCase()) || u.name.toLowerCase().includes(search.toLowerCase())),
  );
  return (
    <div className="space-y-4">
      <Section
        title={`Users (${rows.length})`}
        right={
          <Btn kind="small" onClick={() => downloadFile('vexora-users.csv', usersCsv(ctx.state), 'text/csv')}>
            Export CSV
          </Btn>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="Search email or name" value={search} onChange={setSearch} />
          <Select
            label="Status filter"
            value={status}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'blocked', label: 'Blocked' },
              { value: 'suspended', label: 'Suspended' },
              { value: 'deleted', label: 'Deleted' },
            ]}
            onChange={setStatus}
          />
        </div>
        {rows.length === 0 ? (
          <Empty>No users match. Accounts created on this PC appear here automatically.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[#A8A8A8]">
              <thead>
                <tr className="text-xs text-[#6E6E6E]">
                  <th className="py-1 pr-2">Email</th>
                  <th className="py-1 pr-2">Name</th>
                  <th className="py-1 pr-2">Role</th>
                  <th className="py-1 pr-2">Status</th>
                  <th className="py-1 pr-2">Plan</th>
                  <th className="py-1 pr-2">Verified</th>
                  <th className="py-1 pr-2">Credits</th>
                  <th className="py-1 pr-2">Projects</th>
                  <th className="py-1 pr-2">Last active</th>
                  <th className="py-1" />
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => {
                  const acc = accounts.get(u.email);
                  return (
                    <tr key={u.email} className="border-t border-[#2E2E2E]">
                      <td className="py-1 pr-2 text-[#F2F2F2]">{u.email}</td>
                      <td className="py-1 pr-2">{u.name}</td>
                      <td className="py-1 pr-2">{u.role}</td>
                      <td className="py-1 pr-2">{u.status}</td>
                      <td className="py-1 pr-2">{(acc ? effectivePlan(acc) : u.plan ?? 'free').toUpperCase()}</td>
                      <td className="py-1 pr-2">{u.verified ? 'Yes' : 'No'}</td>
                      <td className="py-1 pr-2">{u.credits}</td>
                      <td className="py-1 pr-2">{u.projectsCount}</td>
                      <td className="py-1 pr-2">{fmtDay(u.lastActiveAt)}</td>
                      <td className="py-1">
                        <Btn kind="small" onClick={() => setSelected(u.email)}>Open</Btn>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <PaidNote>seeing users from other PCs in real time, and blocking them on their own PC, needs a server. Records here are this PC + imported data.</PaidNote>
      </Section>
      {selected && <UserProfile key={selected} ctx={ctx} email={selected} />}
      <GrantSection ctx={ctx} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Team & Roles                                                     */
/* ------------------------------------------------------------------ */

function TeamModule({ ctx }: { ctx: Ctx }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('support');
  const roles: Role[] = ['owner', 'admin', 'moderator', 'support'];
  return (
    <div className="space-y-4">
      <Section title={`Team members (${ctx.state.team.length})`}>
        {ctx.state.team.length === 0 ? (
          <Empty>No team members yet. The owner (Muhammad Aamir) always has every permission.</Empty>
        ) : (
          <ul className="space-y-2">
            {ctx.state.team.map((m) => (
              <li key={m.email} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#2E2E2E] p-3 text-sm">
                <span className="text-[#F2F2F2]">{m.name || m.email}</span>
                <span className="text-[#A8A8A8]">{m.email}</span>
                <Badge tone="teal">{m.role}</Badge>
                <span className="text-xs text-[#6E6E6E]">added {fmtDay(m.addedAt)}{m.addedBy ? ` by ${m.addedBy}` : ''}</span>
                <select
                  aria-label={`Role for ${m.email}`}
                  value={m.role}
                  onChange={(e) =>
                    ctx.mutate('team.manage', 'team.role', (draft) => {
                      const t = draft.team.find((x) => x.email === m.email);
                      if (t) t.role = e.target.value as Role;
                      const u = draft.users.find((x) => x.email === m.email);
                      if (u) u.role = e.target.value as Role;
                    }, { detail: `${m.email} -> ${e.target.value}`, notice: 'Role updated.' })
                  }
                  className="rounded-md border border-[#2E2E2E] bg-[#1E1E1E] px-2 py-1 text-xs text-[#F2F2F2]"
                >
                  {roles.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <Btn
                  kind="small"
                  onClick={() => {
                    if (!window.confirm(`Remove ${m.email} from the team?`)) return;
                    ctx.mutate('team.delete', 'team.remove', (draft) => {
                      draft.team = draft.team.filter((x) => x.email !== m.email);
                      const u = draft.users.find((x) => x.email === m.email);
                      if (u && u.role !== 'owner') u.role = 'user';
                    }, { detail: m.email, notice: 'Team member removed.' });
                  }}
                >
                  Remove
                </Btn>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-3 items-end gap-3">
          <TextInput label="Member email" type="email" value={email} onChange={setEmail} />
          <TextInput label="Member name" value={name} onChange={setName} />
          <Select label="Role" value={role} options={roles.map((r) => ({ value: r, label: r }))} onChange={setRole} />
        </div>
        <Btn
          kind="primary"
          onClick={() => {
            const clean = email.trim().toLowerCase();
            if (!clean.includes('@')) return ctx.fail('Enter a valid member email.');
            if (ctx.state.team.some((t) => t.email === clean)) return ctx.fail('That email is already on the team.');
            ctx.mutate('team.manage', 'team.add', (draft) => {
              draft.team = [...draft.team, { email: clean, name: name.trim(), role, addedAt: Date.now(), addedBy: ctx.actor }];
              const u = draft.users.find((x) => x.email === clean);
              if (u) u.role = role;
            }, { detail: `${clean} as ${role}`, notice: 'Team member added.' });
            setEmail('');
            setName('');
          }}
        >
          Add team member
        </Btn>
      </Section>
      <Section title="Permissions matrix (role × permission)">
        <p className="text-xs text-[#A8A8A8]">
          Permissions come from the member's role. Change a member's role above to change what they can do;
          the matrix itself is fixed in code so nobody can grant themselves more.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#A8A8A8]">
            <thead>
              <tr>
                <th className="py-1 pr-2">Permission</th>
                {roles.map((r) => (
                  <th key={r} className="py-1 pr-2 capitalize">{r}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ALL_PERMISSIONS.map((p) => (
                <tr key={p} className="border-t border-[#2E2E2E]">
                  <td className="py-1 pr-2 text-[#F2F2F2]">{p}</td>
                  {roles.map((r) => (
                    <td key={r} className="py-1 pr-2">
                      <input
                        aria-label={`${r} ${p}`}
                        type="checkbox"
                        checked={ROLE_PERMISSIONS[r].includes(p)}
                        disabled
                        className="h-4 w-4 accent-[#00D9D9]"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Templates                                                        */
/* ------------------------------------------------------------------ */

function TemplatesModule({ ctx }: { ctx: Ctx }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [premium, setPremium] = useState(false);
  const [fileName, setFileName] = useState('');
  const [dataUrl, setDataUrl] = useState('');
  const [ovId, setOvId] = useState('');
  const [ovCategory, setOvCategory] = useState('');
  const [ovHidden, setOvHidden] = useState(false);
  const [ovFeatured, setOvFeatured] = useState(false);
  const [ovTrending, setOvTrending] = useState(false);
  const [ovPremium, setOvPremium] = useState(false);
  const [ovSchedule, setOvSchedule] = useState('');

  const patchTemplate = (id: string, action: string, fn: (t: OwnerState['ownerTemplates'][number]) => void) =>
    ctx.mutate('templates.manage', action, (draft) => {
      const t = draft.ownerTemplates.find((x) => x.id === id);
      if (t) fn(t);
    }, { detail: id, notice: 'Template updated. The gallery reads this config live.' });

  return (
    <div className="space-y-4">
      <Section title="Template upload">
        <p className="text-xs text-[#A8A8A8]">
          Publish the current project as a template on your owner account (@Muhammad Aamir).
        </p>
        {ctx.onOpenTemplates ? (
          <Btn onClick={ctx.onOpenTemplates}>Open Templates → Owner upload</Btn>
        ) : (
          <p className="text-xs text-[#A8A8A8]">Open Templates from the sidebar — the owner upload box is at the top.</p>
        )}
      </Section>

      <Section title="Upload owner template (file)">
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="Title" value={title} onChange={setTitle} />
          <TextInput label="Category" value={category} onChange={setCategory} />
        </div>
        <Field label="Template file / cover (small files are stored inline)">
          <input
            aria-label="Template file"
            type="file"
            className={inputClass}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setFileName(file.name);
              if (file.size <= 1500000) {
                readFileAsDataUrl(file).then(setDataUrl).catch((err: Error) => ctx.fail(err.message));
              } else {
                setDataUrl('');
                ctx.notice('File is large — only its name will be stored. Publish big templates via Templates → Owner upload (Drive).');
              }
            }}
          />
        </Field>
        <Toggle label="Premium template" checked={premium} onChange={setPremium} />
        <Btn
          kind="primary"
          onClick={() => {
            if (!title.trim()) return ctx.fail('Give the template a title.');
            ctx.mutate('templates.manage', 'templates.upload', (draft) => {
              draft.ownerTemplates = [
                ...draft.ownerTemplates,
                {
                  id: uid('tpl'),
                  title: title.trim(),
                  category: category.trim() || 'General',
                  premium,
                  featured: false,
                  trending: false,
                  hidden: false,
                  scheduledAt: null,
                  createdAt: Date.now(),
                  dataUrl: dataUrl || undefined,
                },
              ];
            }, { detail: title.trim(), notice: `Template "${title.trim()}" added${fileName ? ` (${fileName})` : ''}.` });
            setTitle('');
            setFileName('');
            setDataUrl('');
          }}
        >
          Add template
        </Btn>
      </Section>

      <Section title={`Owner templates (${ctx.state.ownerTemplates.length})`}>
        {ctx.state.ownerTemplates.length === 0 ? (
          <Empty>No owner templates yet.</Empty>
        ) : (
          <ul className="space-y-2">
            {ctx.state.ownerTemplates.map((t) => (
              <li key={t.id} className="space-y-2 rounded-lg border border-[#2E2E2E] p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#F2F2F2]">{t.title}</span>
                  <Badge>{t.category}</Badge>
                  {t.premium && <Badge tone="amber">premium</Badge>}
                  {t.featured && <Badge tone="teal">featured</Badge>}
                  {t.trending && <Badge tone="teal">trending</Badge>}
                  {t.hidden && <Badge tone="red">hidden</Badge>}
                  {t.scheduledAt && <span className="text-xs text-[#A8A8A8]">from {fmtDate(t.scheduledAt)}</span>}
                  <span className="text-xs text-[#6E6E6E]">{t.id}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <TextInput
                    label="Edit title"
                    value={t.title}
                    onChange={(v) => patchTemplate(t.id, 'templates.edit', (x) => { x.title = v; })}
                  />
                  <TextInput
                    label="Edit category"
                    value={t.category}
                    onChange={(v) => patchTemplate(t.id, 'templates.edit', (x) => { x.category = v; })}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Btn kind="small" onClick={() => patchTemplate(t.id, 'templates.hide', (x) => { x.hidden = !x.hidden; })}>
                    {t.hidden ? 'Show' : 'Hide'}
                  </Btn>
                  <Btn kind="small" onClick={() => patchTemplate(t.id, 'templates.feature', (x) => { x.featured = !x.featured; })}>
                    {t.featured ? 'Unfeature' : 'Feature'}
                  </Btn>
                  <Btn kind="small" onClick={() => patchTemplate(t.id, 'templates.trending', (x) => { x.trending = !x.trending; })}>
                    {t.trending ? 'Untrending' : 'Trending'}
                  </Btn>
                  <Btn kind="small" onClick={() => patchTemplate(t.id, 'templates.premium', (x) => { x.premium = !x.premium; })}>
                    {t.premium ? 'Make free' : 'Make premium'}
                  </Btn>
                  <input
                    aria-label={`Schedule ${t.title}`}
                    type="datetime-local"
                    value={toLocalInput(t.scheduledAt)}
                    onChange={(e) => patchTemplate(t.id, 'templates.schedule', (x) => { x.scheduledAt = fromLocalInput(e.target.value); })}
                    className="rounded-md border border-[#2E2E2E] bg-[#1E1E1E] px-2 py-1 text-xs text-[#F2F2F2]"
                  />
                  <Btn
                    kind="small"
                    onClick={() => {
                      if (!window.confirm(`Delete template "${t.title}"?`)) return;
                      ctx.mutate('templates.manage', 'templates.delete', (draft) => {
                        draft.ownerTemplates = draft.ownerTemplates.filter((x) => x.id !== t.id);
                      }, { detail: t.id, backup: true, notice: 'Template deleted (backup saved first).' });
                    }}
                  >
                    Delete
                  </Btn>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Gallery template overrides">
        <p className="text-xs text-[#A8A8A8]">
          Override any built-in/gallery template by its id. The gallery reads this config live, so
          hide/feature/trending/premium/schedule apply without an app update.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="Template id" value={ovId} onChange={setOvId} placeholder="e.g. tpl-…" />
          <TextInput label="Category (optional)" value={ovCategory} onChange={setOvCategory} />
          <Field label="Schedule from (optional)">
            <input aria-label="Override schedule" type="datetime-local" value={ovSchedule} onChange={(e) => setOvSchedule(e.target.value)} className={inputClass} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-4">
          <Toggle label="Hidden" checked={ovHidden} onChange={setOvHidden} />
          <Toggle label="Featured" checked={ovFeatured} onChange={setOvFeatured} />
          <Toggle label="Trending" checked={ovTrending} onChange={setOvTrending} />
          <Toggle label="Premium" checked={ovPremium} onChange={setOvPremium} />
        </div>
        <Btn
          kind="primary"
          onClick={() => {
            const id = ovId.trim();
            if (!id) return ctx.fail('Enter the template id to override.');
            ctx.mutate('templates.manage', 'templates.override', (draft) => {
              const next = {
                id,
                category: ovCategory.trim() || undefined,
                hidden: ovHidden,
                featured: ovFeatured,
                trending: ovTrending,
                premium: ovPremium,
                scheduledAt: fromLocalInput(ovSchedule),
              };
              const i = draft.templateOverrides.findIndex((x) => x.id === id);
              if (i >= 0) draft.templateOverrides[i] = { ...draft.templateOverrides[i], ...next };
              else draft.templateOverrides = [...draft.templateOverrides, next];
            }, { detail: id, notice: `Override saved for ${id}.` });
          }}
        >
          Save override
        </Btn>
        {ctx.state.templateOverrides.length > 0 && (
          <ul className="space-y-1 text-sm text-[#A8A8A8]">
            {ctx.state.templateOverrides.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-2">
                <span className="text-[#F2F2F2]">{o.id}</span>
                {o.category && <Badge>{o.category}</Badge>}
                {o.hidden && <Badge tone="red">hidden</Badge>}
                {o.featured && <Badge tone="teal">featured</Badge>}
                {o.trending && <Badge tone="teal">trending</Badge>}
                {o.premium && <Badge tone="amber">premium</Badge>}
                {o.scheduledAt ? <span className="text-xs">from {fmtDate(o.scheduledAt)}</span> : null}
                <Btn
                  kind="small"
                  onClick={() =>
                    ctx.mutate('templates.manage', 'templates.override.remove', (draft) => {
                      draft.templateOverrides = draft.templateOverrides.filter((x) => x.id !== o.id);
                    }, { detail: o.id, notice: 'Override removed.' })
                  }
                >
                  Remove
                </Btn>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Media Library                                                    */
/* ------------------------------------------------------------------ */

const MEDIA_KINDS: MediaKind[] = [
  'music', 'sfx', 'sticker', 'filter', 'effect', 'transition', 'font', 'stock-video', 'stock-photo',
];

function MediaModule({ ctx }: { ctx: Ctx }) {
  const [kind, setKind] = useState<MediaKind>('music');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [premium, setPremium] = useState(false);
  const items = ctx.state.media.filter((m) => m.kind === kind);
  const patch = (id: string, action: string, fn: (m: OwnerState['media'][number]) => void) =>
    ctx.mutate('media.manage', action, (draft) => {
      const m = draft.media.find((x) => x.id === id);
      if (m) fn(m);
    }, { detail: id, notice: 'Media updated.' });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {MEDIA_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              kind === k ? 'bg-[#00D9D9] text-[#062A2A]' : 'border border-[#2E2E2E] text-[#A8A8A8] hover:text-[#F2F2F2]'
            }`}
          >
            {k} ({ctx.state.media.filter((m) => m.kind === k).length})
          </button>
        ))}
      </div>
      <Section title={`Add ${kind}`}>
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="Title" value={title} onChange={setTitle} />
          <TextInput label="URL / file link" value={url} onChange={setUrl} placeholder="https://…" />
        </div>
        <Toggle label="Premium item" checked={premium} onChange={setPremium} />
        <Btn
          kind="primary"
          onClick={() => {
            if (!title.trim()) return ctx.fail('Give the item a title.');
            ctx.mutate('media.manage', 'media.add', (draft) => {
              draft.media = [
                ...draft.media,
                { id: uid('med'), kind, title: title.trim(), hidden: false, featured: false, premium, createdAt: Date.now(), url: url.trim() || undefined },
              ];
            }, { detail: `${kind}: ${title.trim()}`, notice: 'Media item added.' });
            setTitle('');
            setUrl('');
          }}
        >
          Add item
        </Btn>
      </Section>
      <Section title={`${kind} items (${items.length})`}>
        {items.length === 0 ? (
          <Empty>No {kind} items added by the owner yet. Built-in library items still show in the app.</Empty>
        ) : (
          <ul className="space-y-2">
            {items.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#2E2E2E] p-3 text-sm">
                <span className="text-[#F2F2F2]">{m.title}</span>
                {m.premium && <Badge tone="amber">premium</Badge>}
                {m.featured && <Badge tone="teal">featured</Badge>}
                {m.hidden && <Badge tone="red">hidden</Badge>}
                {m.url && <span className="max-w-[220px] truncate text-xs text-[#6E6E6E]">{m.url}</span>}
                <Btn kind="small" onClick={() => patch(m.id, 'media.hide', (x) => { x.hidden = !x.hidden; })}>
                  {m.hidden ? 'Show' : 'Hide'}
                </Btn>
                <Btn kind="small" onClick={() => patch(m.id, 'media.feature', (x) => { x.featured = !x.featured; })}>
                  {m.featured ? 'Unfeature' : 'Feature'}
                </Btn>
                <Btn kind="small" onClick={() => patch(m.id, 'media.premium', (x) => { x.premium = !x.premium; })}>
                  {m.premium ? 'Make free' : 'Make premium'}
                </Btn>
                <Btn
                  kind="small"
                  onClick={() => {
                    if (!window.confirm(`Delete "${m.title}"?`)) return;
                    ctx.mutate('media.manage', 'media.delete', (draft) => {
                      draft.media = draft.media.filter((x) => x.id !== m.id);
                    }, { detail: m.id, backup: true, notice: 'Media item deleted (backup saved first).' });
                  }}
                >
                  Delete
                </Btn>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Home Screen                                                      */
/* ------------------------------------------------------------------ */

function HomeModule({ ctx }: { ctx: Ctx }) {
  const [bTitle, setBTitle] = useState('');
  const [bSubtitle, setBSubtitle] = useState('');
  const [featured, setFeatured] = useState(() => ctx.state.home.featuredTemplateIds.join('\n'));
  const banners = [...ctx.state.home.banners].sort((a, b) => a.order - b.order);
  const sections = [...ctx.state.home.sections].sort((a, b) => a.order - b.order);

  const moveSection = (id: string, dir: -1 | 1) =>
    ctx.mutate('home.manage', 'home.section.move', (draft) => {
      const sorted = [...draft.home.sections].sort((a, b) => a.order - b.order);
      const i = sorted.findIndex((s) => s.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= sorted.length) return;
      [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
      sorted.forEach((s, idx) => { s.order = idx + 1; });
      draft.home.sections = sorted;
    }, { detail: id, notice: 'Section order saved.' });

  return (
    <div className="space-y-4">
      <Section title={`Banners (${banners.length})`}>
        {banners.length === 0 ? (
          <Empty>No banners.</Empty>
        ) : (
          <ul className="space-y-2">
            {banners.map((b) => (
              <li key={b.id} className="space-y-2 rounded-lg border border-[#2E2E2E] p-3">
                <div className="grid grid-cols-2 gap-3">
                  <TextInput
                    label="Banner title"
                    value={b.title}
                    onChange={(v) => ctx.mutate('home.manage', 'home.banner.edit', (d) => {
                      const x = d.home.banners.find((y) => y.id === b.id);
                      if (x) x.title = v;
                    })}
                  />
                  <TextInput
                    label="Banner subtitle"
                    value={b.subtitle}
                    onChange={(v) => ctx.mutate('home.manage', 'home.banner.edit', (d) => {
                      const x = d.home.banners.find((y) => y.id === b.id);
                      if (x) x.subtitle = v;
                    })}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Toggle
                    label="Enabled"
                    checked={b.enabled}
                    onChange={(v) => ctx.mutate('home.manage', 'home.banner.toggle', (d) => {
                      const x = d.home.banners.find((y) => y.id === b.id);
                      if (x) x.enabled = v;
                    }, { notice: v ? 'Banner enabled.' : 'Banner disabled.' })}
                  />
                  <span className="text-xs text-[#A8A8A8]">Order {b.order}</span>
                  <Btn
                    kind="small"
                    onClick={() => {
                      if (!window.confirm(`Delete banner "${b.title}"?`)) return;
                      ctx.mutate('home.manage', 'home.banner.delete', (d) => {
                        d.home.banners = d.home.banners.filter((y) => y.id !== b.id);
                      }, { detail: b.id, backup: true, notice: 'Banner deleted (backup saved first).' });
                    }}
                  >
                    Delete
                  </Btn>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="New banner title" value={bTitle} onChange={setBTitle} />
          <TextInput label="New banner subtitle" value={bSubtitle} onChange={setBSubtitle} />
        </div>
        <Btn
          kind="primary"
          onClick={() => {
            if (!bTitle.trim()) return ctx.fail('Give the banner a title.');
            ctx.mutate('home.manage', 'home.banner.add', (d) => {
              d.home.banners = [
                ...d.home.banners,
                { id: uid('banner'), title: bTitle.trim(), subtitle: bSubtitle.trim(), enabled: true, order: d.home.banners.length + 1 },
              ];
            }, { detail: bTitle.trim(), notice: 'Banner added to the home screen.' });
            setBTitle('');
            setBSubtitle('');
          }}
        >
          Add banner
        </Btn>
      </Section>

      <Section title="Home sections (order & visibility)">
        <ul className="space-y-2">
          {sections.map((s, i) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-[#2E2E2E] p-3 text-sm">
              <span className="text-[#F2F2F2]">{s.title}</span>
              <span className="text-xs text-[#6E6E6E]">{s.id} · order {s.order}</span>
              <Toggle
                label="Enabled"
                checked={s.enabled}
                onChange={(v) => ctx.mutate('home.manage', 'home.section.toggle', (d) => {
                  const x = d.home.sections.find((y) => y.id === s.id);
                  if (x) x.enabled = v;
                }, { notice: 'Section visibility saved.' })}
              />
              <Btn kind="small" disabled={i === 0} onClick={() => moveSection(s.id, -1)}>↑ Up</Btn>
              <Btn kind="small" disabled={i === sections.length - 1} onClick={() => moveSection(s.id, 1)}>↓ Down</Btn>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Featured template ids">
        <Field label="One template id per line">
          <textarea aria-label="Featured template ids" value={featured} onChange={(e) => setFeatured(e.target.value)} rows={4} className={inputClass} />
        </Field>
        <Btn
          kind="primary"
          onClick={() =>
            ctx.mutate('home.manage', 'home.featured', (d) => {
              d.home.featuredTemplateIds = featured.split('\n').map((x) => x.trim()).filter(Boolean);
            }, { notice: 'Featured templates saved.' })
          }
        >
          Save featured templates
        </Btn>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. Plans & Pricing (+ coupons, reused by Marketing)                 */
/* ------------------------------------------------------------------ */

function CouponCrud({ ctx, permission }: { ctx: Ctx; permission: Permission }) {
  const [code, setCode] = useState('');
  const [discount, setDiscount] = useState(10);
  const [expiry, setExpiry] = useState('');
  const [maxUses, setMaxUses] = useState(100);
  const save = (next: Coupon[], action: string, notice: string) =>
    ctx.mutate(permission, action, (d) => { d.coupons = next; }, { notice });
  return (
    <Section title={`Coupons / promo codes (${ctx.state.coupons.length})`}>
      {ctx.state.coupons.length === 0 ? (
        <Empty>No coupons yet. Users enter the code in the upgrade flow and the discount applies to the price.</Empty>
      ) : (
        <ul className="space-y-2">
          {ctx.state.coupons.map((c) => (
            <li key={c.code} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#2E2E2E] p-3 text-sm">
              <span className="font-semibold text-[#F2F2F2]">{c.code}</span>
              <Badge tone="teal">{c.discountPct}% off</Badge>
              <span className="text-[#A8A8A8]">used {c.uses}/{c.maxUses} · expires {fmtDay(c.expiresAt)}</span>
              {c.expiresAt <= Date.now() && <Badge tone="red">expired</Badge>}
              <Btn
                kind="small"
                onClick={() => {
                  if (!window.confirm(`Delete coupon ${c.code}?`)) return;
                  save(ctx.state.coupons.filter((x) => x.code !== c.code), 'coupons.delete', 'Coupon deleted.');
                }}
              >
                Delete
              </Btn>
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <TextInput label="Code" value={code} onChange={setCode} placeholder="EID50" />
        <NumInput label="Discount %" value={discount} onChange={setDiscount} />
        <TextInput label="Expiry date" type="date" value={expiry} onChange={setExpiry} />
        <NumInput label="Max uses" value={maxUses} onChange={setMaxUses} />
      </div>
      <Btn
        kind="primary"
        onClick={() => {
          const clean = code.trim().toUpperCase();
          if (!clean) return ctx.fail('Enter a coupon code.');
          if (discount < 1 || discount > 100) return ctx.fail('Discount must be 1–100%.');
          if (ctx.state.coupons.some((c) => c.code === clean)) return ctx.fail('That code already exists.');
          save(
            [...ctx.state.coupons, {
              code: clean,
              discountPct: discount,
              expiresAt: expiry ? new Date(`${expiry}T23:59:59`).getTime() : Date.now() + 30 * 86400000,
              uses: 0,
              maxUses: Math.max(1, maxUses),
            }],
            'coupons.add',
            `Coupon ${clean} created.`,
          );
          setCode('');
        }}
      >
        Create coupon
      </Btn>
      <p className="text-xs text-[#6E6E6E]">
        Discounts: a coupon reduces the plan price shown in the upgrade flow; the user pays the reduced
        amount by Easypaisa/JazzCash/bank and you verify it in Payments.
      </p>
    </Section>
  );
}

function PlansModule({ ctx }: { ctx: Ctx }) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState(499);
  const [trial, setTrial] = useState(0);
  const [features, setFeatures] = useState('');
  const patch = (id: string, fn: (p: OwnerState['plans'][number]) => void, notice?: string) =>
    ctx.mutate('plans.manage', 'plans.edit', (d) => {
      const p = d.plans.find((x) => x.id === id);
      if (p) fn(p);
    }, { detail: id, notice });
  return (
    <div className="space-y-4">
      <Section title={`Plans (${ctx.state.plans.length})`}>
        <ul className="space-y-3">
          {ctx.state.plans.map((p) => (
            <li key={p.id} className="space-y-2 rounded-lg border border-[#2E2E2E] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[#F2F2F2]">{p.name}</span>
                <Badge>PKR {p.pricePkr.toLocaleString('en-PK')}</Badge>
                {p.trialDays > 0 && <Badge tone="teal">{p.trialDays}-day trial</Badge>}
                {!p.enabled && <Badge tone="red">disabled</Badge>}
                <span className="text-xs text-[#6E6E6E]">{p.id}</span>
              </div>
              <PlanEditor key={`${p.id}-${p.pricePkr}-${p.trialDays}`} ctx={ctx} planId={p.id} />
              <div className="flex flex-wrap gap-2">
                <Btn kind="small" onClick={() => patch(p.id, (x) => { x.enabled = !x.enabled; }, p.enabled ? 'Plan disabled.' : 'Plan enabled.')}>
                  {p.enabled ? 'Disable plan' : 'Enable plan'}
                </Btn>
                <Btn
                  kind="small"
                  onClick={() => {
                    if (!window.confirm(`Delete plan "${p.name}"?`)) return;
                    ctx.mutate('plans.manage', 'plans.delete', (d) => {
                      d.plans = d.plans.filter((x) => x.id !== p.id);
                    }, { detail: p.id, backup: true, notice: 'Plan deleted (backup saved first).' });
                  }}
                >
                  Delete plan
                </Btn>
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Add plan">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <TextInput label="Plan name" value={name} onChange={setName} />
          <NumInput label="Price PKR" value={price} onChange={setPrice} />
          <NumInput label="Trial days" value={trial} onChange={setTrial} />
        </div>
        <TextInput label="Features (comma separated)" value={features} onChange={setFeatures} placeholder="1080p exports, No watermark" />
        <Btn
          kind="primary"
          onClick={() => {
            if (!name.trim()) return ctx.fail('Give the plan a name.');
            ctx.mutate('plans.manage', 'plans.add', (d) => {
              d.plans = [...d.plans, {
                id: uid('plan'),
                name: name.trim(),
                pricePkr: Math.max(0, price),
                trialDays: Math.max(0, trial),
                features: features.split(',').map((f) => f.trim()).filter(Boolean),
                enabled: true,
              }];
            }, { detail: name.trim(), notice: 'Plan added.' });
            setName('');
            setFeatures('');
          }}
        >
          Add plan
        </Btn>
      </Section>
      <CouponCrud ctx={ctx} permission="plans.manage" />
    </div>
  );
}

function PlanEditor({ ctx, planId }: { ctx: Ctx; planId: string }) {
  const plan = ctx.state.plans.find((p) => p.id === planId);
  const [name, setName] = useState(plan?.name ?? '');
  const [price, setPrice] = useState(plan?.pricePkr ?? 0);
  const [trial, setTrial] = useState(plan?.trialDays ?? 0);
  const [features, setFeatures] = useState((plan?.features ?? []).join(', '));
  if (!plan) return null;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <TextInput label="Name" value={name} onChange={setName} />
        <NumInput label="Price PKR" value={price} onChange={setPrice} />
        <NumInput label="Trial days" value={trial} onChange={setTrial} />
      </div>
      <TextInput label="Features (comma separated)" value={features} onChange={setFeatures} />
      <Btn
        kind="small"
        onClick={() =>
          ctx.mutate('plans.manage', 'plans.edit', (d) => {
            const p = d.plans.find((x) => x.id === planId);
            if (!p) return;
            p.name = name.trim() || p.name;
            p.pricePkr = Math.max(0, price);
            p.trialDays = Math.max(0, trial);
            p.features = features.split(',').map((f) => f.trim()).filter(Boolean);
          }, { detail: planId, notice: 'Plan saved. Prices apply in the upgrade flow.' })
        }
      >
        Save plan
      </Btn>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. Payments                                                         */
/* ------------------------------------------------------------------ */

function PaymentAccountsEditor({ ctx }: { ctx: Ctx }) {
  const methods: { method: PaymentMethod; label: string }[] = [
    { method: 'jazzcash', label: 'JazzCash' },
    { method: 'easypaisa', label: 'Easypaisa' },
    { method: 'bank', label: 'Bank transfer' },
  ];
  return (
    <Section title="Receiving accounts (shown to users in the upgrade flow)">
      <div className="space-y-3">
        {methods.map(({ method, label }) => {
          const acc = ctx.state.paymentAccounts.find((a) => a.method === method) ?? {
            method, number: '', accountName: '', enabled: false,
          };
          return (
            <PaymentAccountRow key={`${method}-${acc.number}-${acc.enabled}`} ctx={ctx} method={method} label={label} />
          );
        })}
      </div>
      <p className="text-xs text-[#6E6E6E]">
        JazzCash is set to your number. Fill Easypaisa / bank when ready and switch them on — users only
        see enabled accounts with a number.
      </p>
    </Section>
  );
}

function PaymentAccountRow({ ctx, method, label }: { ctx: Ctx; method: PaymentMethod; label: string }) {
  const acc = ctx.state.paymentAccounts.find((a) => a.method === method);
  const [number, setNumber] = useState(acc?.number ?? '');
  const [accountName, setAccountName] = useState(acc?.accountName ?? '');
  const [enabled, setEnabled] = useState(acc?.enabled ?? false);
  return (
    <div className="space-y-2 rounded-lg border border-[#2E2E2E] p-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-[#F2F2F2]">{label}</span>
        {enabled && number ? <Badge tone="teal">visible to users</Badge> : <Badge>hidden</Badge>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextInput label={`${label} number`} value={number} onChange={setNumber} placeholder="03xx xxxxxxx" />
        <TextInput label="Account name" value={accountName} onChange={setAccountName} placeholder="Muhammad Aamir" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Toggle label="Enabled" checked={enabled} onChange={setEnabled} />
        <Btn
          kind="small"
          onClick={() =>
            ctx.mutate('payments.manage', 'payments.account.edit', (d) => {
              const existing = d.paymentAccounts.find((a) => a.method === method);
              if (existing) {
                existing.number = number.trim();
                existing.accountName = accountName.trim();
                existing.enabled = enabled;
              } else {
                d.paymentAccounts = [...d.paymentAccounts, { method, number: number.trim(), accountName: accountName.trim(), enabled }];
              }
            }, { detail: method, notice: `${label} receiving account saved.` })
          }
        >
          Save {label}
        </Btn>
      </div>
    </div>
  );
}

function PaymentsModule({ ctx }: { ctx: Ctx }) {
  const [email, setEmail] = useState('');
  const [planId, setPlanId] = useState('pro');
  const [amount, setAmount] = useState(999);
  const [method, setMethod] = useState<PaymentMethod>('jazzcash');
  const [txnId, setTxnId] = useState('');
  const [invoice, setInvoice] = useState<Payment | null>(null);
  const pending = ctx.state.payments.filter((p) => p.status === 'pending');
  const renewals = accountsStore.all().filter((a) => a.plan !== 'free' && a.planExpiresAt);

  const review = (p: Payment, approve: boolean) =>
    ctx.mutate('payments.manage', approve ? 'payments.approve' : 'payments.reject', (d) => {
      approvePayment(d, p.id, approve);
    }, { detail: p.invoiceNo, notice: approve ? `Approved — ${p.planId} activated for ${p.email}.` : 'Payment rejected.' });

  return (
    <div className="space-y-4">
      <PaymentAccountsEditor ctx={ctx} />

      <Section title={`Approval queue (${pending.length} pending)`}>
        {pending.length === 0 ? (
          <Empty>No pending payments. When a user pays and submits a transaction ID + screenshot, it appears here.</Empty>
        ) : (
          <ul className="space-y-3">
            {pending.map((p) => (
              <li key={p.id} className="space-y-2 rounded-lg border border-amber-900/60 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#F2F2F2]">{p.email}</span>
                  <Badge tone="amber">pending</Badge>
                  <span className="text-[#A8A8A8]">
                    {p.planId} · PKR {p.amountPkr.toLocaleString('en-PK')} · {p.method} · Txn {p.txnId} · {p.invoiceNo} · {fmtDate(p.createdAt)}
                  </span>
                </div>
                {p.screenshotDataUrl ? (
                  <img src={p.screenshotDataUrl} alt={`Payment screenshot ${p.invoiceNo}`} className="max-h-64 rounded-lg border border-[#2E2E2E]" />
                ) : (
                  <p className="text-xs text-[#6E6E6E]">No screenshot attached{p.screenshotName ? ` (file: ${p.screenshotName})` : ''}.</p>
                )}
                <div className="flex gap-2">
                  <Btn kind="primary" onClick={() => review(p, true)}>Approve & activate</Btn>
                  <Btn kind="danger" onClick={() => review(p, false)}>Reject</Btn>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Add payment record manually">
        <p className="text-xs text-[#A8A8A8]">For a payment you received outside the app flow. It enters the approval queue as pending.</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <TextInput label="User email" type="email" value={email} onChange={setEmail} />
          <Select
            label="Plan"
            value={planId}
            options={ctx.state.plans.filter((p) => p.id !== 'free').map((p) => ({ value: p.id, label: `${p.name} — PKR ${p.pricePkr}` }))}
            onChange={(v) => {
              setPlanId(v);
              const plan = ctx.state.plans.find((p) => p.id === v);
              if (plan) setAmount(plan.pricePkr);
            }}
          />
          <NumInput label="Amount PKR" value={amount} onChange={setAmount} />
          <Select
            label="Method"
            value={method}
            options={[
              { value: 'jazzcash', label: 'JazzCash' },
              { value: 'easypaisa', label: 'Easypaisa' },
              { value: 'bank', label: 'Bank transfer' },
            ]}
            onChange={setMethod}
          />
          <TextInput label="Transaction ID" value={txnId} onChange={setTxnId} />
        </div>
        <Btn
          kind="primary"
          onClick={() => {
            const clean = email.trim().toLowerCase();
            if (!clean.includes('@')) return ctx.fail('Enter the user email.');
            if (!txnId.trim()) return ctx.fail('Enter the transaction ID.');
            ctx.mutate('payments.manage', 'payments.add', (d) => {
              d.payments = [...d.payments, {
                id: uid('pay'),
                email: clean,
                planId,
                amountPkr: Math.max(0, amount),
                method,
                txnId: txnId.trim(),
                status: 'pending',
                createdAt: Date.now(),
                invoiceNo: `VX-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(d.payments.length + 1).padStart(4, '0')}`,
              }];
            }, { detail: clean, notice: 'Payment record added to the approval queue.' });
            setTxnId('');
          }}
        >
          Add pending payment
        </Btn>
      </Section>

      <Section title={`All transactions (${ctx.state.payments.length})`}>
        {ctx.state.payments.length === 0 ? (
          <Empty>No transactions yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[#A8A8A8]">
              <thead>
                <tr className="text-xs text-[#6E6E6E]">
                  <th className="py-1 pr-2">Invoice</th>
                  <th className="py-1 pr-2">Email</th>
                  <th className="py-1 pr-2">Plan</th>
                  <th className="py-1 pr-2">Amount</th>
                  <th className="py-1 pr-2">Method</th>
                  <th className="py-1 pr-2">Status</th>
                  <th className="py-1 pr-2">Date</th>
                  <th className="py-1">Actions</th>
                </tr>
              </thead>
              <tbody>
                {[...ctx.state.payments].reverse().map((p) => (
                  <tr key={p.id} className="border-t border-[#2E2E2E]">
                    <td className="py-1 pr-2 text-[#F2F2F2]">{p.invoiceNo}</td>
                    <td className="py-1 pr-2">{p.email}</td>
                    <td className="py-1 pr-2">{p.planId}</td>
                    <td className="py-1 pr-2">PKR {p.amountPkr.toLocaleString('en-PK')}</td>
                    <td className="py-1 pr-2">{p.method}</td>
                    <td className="py-1 pr-2">{p.status}</td>
                    <td className="py-1 pr-2">{fmtDay(p.createdAt)}</td>
                    <td className="py-1">
                      <div className="flex gap-1">
                        <Btn kind="small" onClick={() => setInvoice(p)}>Invoice</Btn>
                        {p.status === 'approved' && (
                          <Btn
                            kind="small"
                            onClick={() => {
                              if (!window.confirm(`Refund ${p.invoiceNo} (PKR ${p.amountPkr})? The plan drops to free. Send the money back yourself via ${p.method}.`)) return;
                              ctx.mutate('payments.manage', 'payments.refund', (d) => {
                                refundPayment(d, p.id);
                              }, { detail: p.invoiceNo, backup: true, notice: 'Payment marked refunded and plan removed.' });
                            }}
                          >
                            Refund
                          </Btn>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {invoice && (
          <div className="space-y-2 rounded-lg border border-[#2E2E2E] p-3">
            <pre className="whitespace-pre-wrap text-sm text-[#F2F2F2]">{invoiceText(invoice)}</pre>
            <div className="flex gap-2">
              <Btn kind="small" onClick={() => downloadFile(`${invoice.invoiceNo}.txt`, invoiceText(invoice))}>Download invoice</Btn>
              <Btn kind="small" onClick={() => printText(`Invoice ${invoice.invoiceNo}`, invoiceText(invoice))}>Print / PDF</Btn>
              <Btn kind="small" onClick={() => setInvoice(null)}>Close</Btn>
            </div>
          </div>
        )}
      </Section>

      <Section title="Renewals & expiry (local accounts)">
        {renewals.length === 0 ? (
          <Empty>No paid local accounts with an expiry date.</Empty>
        ) : (
          <ul className="space-y-1 text-sm text-[#A8A8A8]">
            {renewals.map((a) => (
              <li key={a.email}>
                {a.email} · {a.plan.toUpperCase()} · expires {fmtDay(a.planExpiresAt)}
                {a.planExpiresAt && a.planExpiresAt < Date.now() ? ' (expired)' : ''}
              </li>
            ))}
          </ul>
        )}
        <PaidNote>automatic renewal reminders / auto-charge need a payment gateway + server. Manual JazzCash/Easypaisa renewal works today via the approval queue.</PaidNote>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 9. Limits                                                           */
/* ------------------------------------------------------------------ */

function LimitsModule({ ctx }: { ctx: Ctx }) {
  const l = ctx.state.limits;
  const [uploadSizeMb, setUploadSizeMb] = useState(l.uploadSizeMb);
  const [videoLengthSec, setVideoLengthSec] = useState(l.videoLengthSec);
  const [exportQuality, setExportQuality] = useState(l.exportQuality);
  const [dailyExports, setDailyExports] = useState(l.dailyExports);
  const [storageMb, setStorageMb] = useState(l.storageMb);
  const [aiCredits, setAiCredits] = useState(l.aiCredits);
  return (
    <Section title="App limits">
      <p className="text-xs text-[#A8A8A8]">
        These limits are enforced in the app (upload size, video length, export quality, daily exports,
        storage and AI credits are checked before the action runs).
      </p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <NumInput label="Upload size limit (MB)" value={uploadSizeMb} onChange={setUploadSizeMb} />
        <NumInput label="Video length limit (seconds)" value={videoLengthSec} onChange={setVideoLengthSec} />
        <Select
          label="Max export quality"
          value={exportQuality}
          options={['480p', '720p', '1080p', '2k', '4k'].map((q) => ({ value: q, label: q }))}
          onChange={setExportQuality}
        />
        <NumInput label="Daily exports per user" value={dailyExports} onChange={setDailyExports} />
        <NumInput label="Storage per user (MB)" value={storageMb} onChange={setStorageMb} />
        <NumInput label="AI credits cap" value={aiCredits} onChange={setAiCredits} />
      </div>
      <Btn
        kind="primary"
        onClick={() =>
          ctx.mutate('limits.manage', 'limits.save', (d) => {
            d.limits = { uploadSizeMb, videoLengthSec, exportQuality, dailyExports, storageMb, aiCredits };
          }, { notice: 'Limits saved and enforced in the app.' })
        }
      >
        Save limits
      </Btn>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* 10. Exports & storage                                               */
/* ------------------------------------------------------------------ */

function ExportsModule({ ctx }: { ctx: Ctx }) {
  const [status, setStatus] = useState<'all' | 'queued' | 'done' | 'failed'>('all');
  const [autoDeleteDays, setAutoDeleteDays] = useState(ctx.state.storage.autoDeleteDays);
  const rows = ctx.state.exports.filter((e) => status === 'all' || e.status === status);
  const usedMb = ctx.state.exports.reduce((sum, e) => sum + (e.sizeMb ?? 0), 0);
  return (
    <div className="space-y-4">
      <Section title={`Exports (${rows.length}) · storage used ${usedMb.toFixed(1)} MB`}>
        <Select
          label="Status filter"
          value={status}
          options={[
            { value: 'all', label: 'All' },
            { value: 'queued', label: 'Queued' },
            { value: 'done', label: 'Done' },
            { value: 'failed', label: 'Failed' },
          ]}
          onChange={setStatus}
        />
        {rows.length === 0 ? (
          <Empty>No export records{status !== 'all' ? ` with status ${status}` : ''} yet. Exports made in the app are recorded here.</Empty>
        ) : (
          <ul className="space-y-2">
            {[...rows].reverse().map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#2E2E2E] p-3 text-sm">
                <span className="text-[#F2F2F2]">{e.title}</span>
                <Badge tone={e.status === 'done' ? 'teal' : e.status === 'failed' ? 'red' : 'amber'}>{e.status}</Badge>
                <span className="text-[#A8A8A8]">{e.email} · {fmtDate(e.createdAt)}{e.sizeMb ? ` · ${e.sizeMb.toFixed(1)} MB` : ''}</span>
                {e.error && <span className="text-xs text-red-300">{e.error}</span>}
                {e.status === 'failed' && (
                  <Btn
                    kind="small"
                    onClick={() =>
                      ctx.mutate('exports.manage', 'exports.retry', (d) => {
                        const x = d.exports.find((y) => y.id === e.id);
                        if (x) {
                          x.status = 'queued';
                          x.error = undefined;
                        }
                        d.events = [...d.events, { id: uid('evt'), type: 'export.retry', email: e.email, detail: e.title, at: Date.now() }];
                      }, { detail: e.id, notice: 'Export queued again — it runs next time the project is opened/exported.' })
                    }
                  >
                    Retry
                  </Btn>
                )}
                <Btn
                  kind="small"
                  onClick={() => {
                    if (!window.confirm(`Delete export record "${e.title}"?`)) return;
                    ctx.mutate('exports.manage', 'exports.delete', (d) => {
                      d.exports = d.exports.filter((y) => y.id !== e.id);
                    }, { detail: e.id, backup: true, notice: 'Export record deleted (backup saved first).' });
                  }}
                >
                  Delete record
                </Btn>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Storage cleanup">
        <div className="grid grid-cols-2 items-end gap-3">
          <NumInput label="Auto-delete done exports older than (days)" value={autoDeleteDays} onChange={setAutoDeleteDays} />
          <Btn
            onClick={() =>
              ctx.mutate('exports.manage', 'exports.autoDelete', (d) => {
                d.storage.autoDeleteDays = Math.max(1, autoDeleteDays);
              }, { notice: 'Auto-delete setting saved.' })
            }
          >
            Save auto-delete days
          </Btn>
        </div>
        <Btn
          kind="danger"
          onClick={() => {
            const cutoff = Date.now() - ctx.state.storage.autoDeleteDays * 86400000;
            const old = ctx.state.exports.filter((e) => e.status === 'done' && e.createdAt < cutoff);
            if (old.length === 0) return ctx.notice('Nothing to clean — no done exports older than the limit.');
            if (!window.confirm(`Remove ${old.length} done export records older than ${ctx.state.storage.autoDeleteDays} days? A backup is saved first.`)) return;
            ctx.mutate('exports.manage', 'exports.cleanup', (d) => {
              d.exports = d.exports.filter((e) => !(e.status === 'done' && e.createdAt < cutoff));
            }, { backup: true, notice: `Cleaned ${old.length} old export records (backup saved first).` });
          }}
        >
          Cleanup old done exports
        </Btn>
        <p className="text-xs text-[#6E6E6E]">Cleanup removes records; video files on the user's PC stay untouched.</p>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 11. AI Tools                                                        */
/* ------------------------------------------------------------------ */

function AiModule({ ctx }: { ctx: Ctx }) {
  const [keys, setKeys] = useState<Record<string, string>>({});
  return (
    <div className="space-y-4">
      <Section title={`AI tools (${ctx.state.aiTools.length})`}>
        <ul className="space-y-3">
          {ctx.state.aiTools.map((t) => (
            <li key={t.id} className="space-y-2 rounded-lg border border-[#2E2E2E] p-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-[#F2F2F2]">{t.name}</span>
                <Badge tone={t.enabled ? 'teal' : 'red'}>{t.enabled ? 'on' : 'off'}</Badge>
                <span className="text-sm text-[#A8A8A8]">usage {t.usage} / limit {t.costLimit}</span>
                <Toggle
                  label="Enabled"
                  checked={t.enabled}
                  onChange={(v) =>
                    ctx.mutate('ai.manage', 'ai.toggle', (d) => {
                      const x = d.aiTools.find((y) => y.id === t.id);
                      if (x) x.enabled = v;
                    }, { detail: t.id, notice: `${t.name} ${v ? 'enabled' : 'disabled'} in the app.` })
                  }
                />
              </div>
              <div className="grid grid-cols-2 items-end gap-3">
                <NumInput
                  label="Cost / usage limit"
                  value={t.costLimit}
                  onChange={(v) =>
                    ctx.mutate('ai.manage', 'ai.costLimit', (d) => {
                      const x = d.aiTools.find((y) => y.id === t.id);
                      if (x) x.costLimit = Math.max(0, v);
                    }, { detail: t.id })
                  }
                />
                <div className="space-y-1">
                  <TextInput
                    label={`API key for ${t.name} (stored masked only)`}
                    type="password"
                    value={keys[t.id] ?? ''}
                    onChange={(v) => setKeys({ ...keys, [t.id]: v })}
                    placeholder={t.apiKeyMasked ? `saved: ${t.apiKeyMasked}` : 'paste key'}
                  />
                  <Btn
                    kind="small"
                    onClick={() => {
                      const raw = (keys[t.id] ?? '').trim();
                      if (!raw) return ctx.fail('Paste an API key first.');
                      ctx.mutate('ai.manage', 'ai.apiKey', (d) => {
                        const x = d.aiTools.find((y) => y.id === t.id);
                        if (x) x.apiKeyMasked = maskSecret(raw);
                      }, { detail: t.id, notice: `Key saved masked (${maskSecret(raw)}). Full key is never shown again.` });
                      setKeys({ ...keys, [t.id]: '' });
                    }}
                  >
                    Save masked key
                  </Btn>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="text-xs text-[#6E6E6E]">
          API keys are kept local on this PC and only the masked form is stored in owner state — the full
          key is never displayed. Cloud AI itself runs on the provider you pay for.
        </p>
        <PaidNote>hosted AI models (video/image generation) need a paid AI provider account; the toggles, usage counting and limits here work locally today.</PaidNote>
      </Section>
      <AiGuardSection actor={ctx.actor} />
    </div>
  );
}

function AiGuardSection({ actor }: { actor: string }) {
  const [guard, setGuard] = useState(() => readAiGuard());
  const [log, setLog] = useState(() => readAuditLog());
  const chain = verifyAuditChain(log);
  const apply = (next: typeof guard, action: string) => {
    writeAiGuard(next);
    appendAudit(actor, action, `killSwitch=${next.killSwitch} requireApproval=${next.requireApproval}`);
    setGuard(next);
    setLog(readAuditLog());
  };
  return (
    <Section title="AI guardrails (kill switch + approval + audit)">
      <div className="space-y-3">
        <Toggle
          label="AI kill switch — ON karne se saari AI features app bhar mein band"
          checked={guard.killSwitch}
          onChange={(v) => apply({ ...guard, killSwitch: v }, v ? 'ai.killswitch.on' : 'ai.killswitch.off')}
        />
        <Toggle
          label="Har AI action se pehle insaan ki ijazat mango"
          checked={guard.requireApproval}
          onChange={(v) => apply({ ...guard, requireApproval: v }, v ? 'ai.approval.on' : 'ai.approval.off')}
        />
        <p className="text-xs text-[#6E6E6E]">
          AI tools ko account ka password ya credential kabhi nahi milta; API keys sirf masked rehti hain.
          Har AI action neeche wale signed audit log mein likha jata hai — purani entry badli jaye to chain toot jati hai.
        </p>
        <p className="text-sm text-[#A8A8A8]">
          Audit log: {log.length} entries · chain {chain.ok ? <span className="text-[#00D9D9]">theek hai</span> : <span className="text-red-300">tooti hui hai (entry {chain.brokenAt + 1})</span>}
        </p>
        <ul className="max-h-40 space-y-1 overflow-y-auto text-xs text-[#A8A8A8]">
          {[...log].reverse().slice(0, 30).map((e) => (
            <li key={e.hash}>{fmtDate(e.at)} · {e.actor} · {e.action} · {e.detail}</li>
          ))}
        </ul>
        <Btn kind="small" onClick={() => downloadFile('vexora-ai-audit-log.json', JSON.stringify(log, null, 2), 'application/json')}>
          Audit log download karo
        </Btn>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* 12. Moderation                                                      */
/* ------------------------------------------------------------------ */

function ModerationModule({ ctx }: { ctx: Ctx }) {
  const [reporter, setReporter] = useState('');
  const [target, setTarget] = useState('');
  const [reason, setReason] = useState('');
  const banned = ctx.state.users.filter((u) => u.status === 'blocked');
  const act = (id: string, status: 'actioned' | 'dismissed') =>
    ctx.mutate('moderation.manage', `moderation.${status}`, (d) => {
      const r = d.reports.find((x) => x.id === id);
      if (r) r.status = status;
    }, { detail: id, notice: status === 'actioned' ? 'Report actioned.' : 'Report dismissed.' });
  return (
    <div className="space-y-4">
      <Section title={`Reports (${ctx.state.reports.filter((r) => r.status === 'open').length} open)`}>
        {ctx.state.reports.length === 0 ? (
          <Empty>No reports. Add one below or wait for user reports.</Empty>
        ) : (
          <ul className="space-y-2">
            {[...ctx.state.reports].reverse().map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#2E2E2E] p-3 text-sm">
                <span className="text-[#F2F2F2]">{r.target}</span>
                <Badge tone={r.status === 'open' ? 'amber' : r.status === 'actioned' ? 'teal' : 'grey'}>{r.status}</Badge>
                <span className="text-[#A8A8A8]">by {r.reporter} · {r.reason} · {fmtDay(r.createdAt)}</span>
                {r.status === 'open' && (
                  <>
                    <Btn kind="small" onClick={() => act(r.id, 'actioned')}>Take action</Btn>
                    <Btn kind="small" onClick={() => act(r.id, 'dismissed')}>Dismiss</Btn>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-3 gap-3">
          <TextInput label="Reporter email" value={reporter} onChange={setReporter} />
          <TextInput label="Target (email / template / link)" value={target} onChange={setTarget} />
          <TextInput label="Reason" value={reason} onChange={setReason} />
        </div>
        <Btn
          kind="primary"
          onClick={() => {
            if (!target.trim() || !reason.trim()) return ctx.fail('Target and reason are required.');
            ctx.mutate('moderation.manage', 'moderation.report.add', (d) => {
              d.reports = [...d.reports, {
                id: uid('rep'),
                reporter: reporter.trim().toLowerCase() || ctx.actor,
                target: target.trim(),
                reason: reason.trim(),
                status: 'open',
                createdAt: Date.now(),
              }];
            }, { detail: target.trim(), notice: 'Report added.' });
            setTarget('');
            setReason('');
          }}
        >
          Add report
        </Btn>
      </Section>

      <Section title={`Banned / blocked users (${banned.length})`}>
        {banned.length === 0 ? (
          <Empty>Nobody is blocked. Block a user from the Users module.</Empty>
        ) : (
          <ul className="space-y-2">
            {banned.map((u) => (
              <li key={u.email} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-[#F2F2F2]">{u.email}</span>
                <Badge tone="red">blocked</Badge>
                <Btn
                  kind="small"
                  onClick={() =>
                    ctx.mutate('moderation.manage', 'moderation.unban', (d) => {
                      const x = d.users.find((y) => y.email === u.email);
                      if (x) x.status = 'active';
                    }, { detail: u.email, notice: `${u.email} unbanned.` })
                  }
                >
                  Unban
                </Btn>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={`Appeals (${ctx.state.appeals.filter((a) => a.status === 'open').length} open)`}>
        {ctx.state.appeals.length === 0 ? (
          <Empty>No appeals.</Empty>
        ) : (
          <ul className="space-y-2">
            {[...ctx.state.appeals].reverse().map((a) => (
              <li key={a.id} className="space-y-1 rounded-lg border border-[#2E2E2E] p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[#F2F2F2]">{a.email}</span>
                  <Badge tone={a.status === 'open' ? 'amber' : a.status === 'approved' ? 'teal' : 'red'}>{a.status}</Badge>
                  <span className="text-xs text-[#6E6E6E]">{fmtDay(a.createdAt)}</span>
                </div>
                <p className="text-[#A8A8A8]">{a.text}</p>
                {a.status === 'open' && (
                  <div className="flex gap-2">
                    <Btn
                      kind="small"
                      onClick={() =>
                        ctx.mutate('moderation.manage', 'moderation.appeal.approve', (d) => {
                          const x = d.appeals.find((y) => y.id === a.id);
                          if (x) x.status = 'approved';
                          const u = d.users.find((y) => y.email === a.email);
                          if (u && u.status === 'blocked') u.status = 'active';
                        }, { detail: a.email, notice: 'Appeal approved — user unblocked.' })
                      }
                    >
                      Approve (unblock)
                    </Btn>
                    <Btn
                      kind="small"
                      onClick={() =>
                        ctx.mutate('moderation.manage', 'moderation.appeal.reject', (d) => {
                          const x = d.appeals.find((y) => y.id === a.id);
                          if (x) x.status = 'rejected';
                        }, { detail: a.email, notice: 'Appeal rejected.' })
                      }
                    >
                      Reject
                    </Btn>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 13. Notifications                                                   */
/* ------------------------------------------------------------------ */

function NotificationsModule({ ctx }: { ctx: Ctx }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<'all' | 'selected'>('all');
  const [emails, setEmails] = useState('');
  const [channel, setChannel] = useState<'in-app' | 'email' | 'push'>('in-app');
  const [schedule, setSchedule] = useState('');

  const create = (sendNow: boolean) => {
    if (!title.trim() || !body.trim()) return ctx.fail('Title and message are required.');
    const selected = emails.split(/[\s,]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
    if (audience === 'selected' && selected.length === 0) return ctx.fail('Enter at least one email, or choose "All users".');
    const scheduledAt = fromLocalInput(schedule) ?? Date.now();
    const status = channel === 'push' ? 'scheduled' : sendNow ? 'sent' : 'scheduled';
    ctx.mutate('notifications.manage', sendNow ? 'notifications.send' : 'notifications.schedule', (d) => {
      d.notifications = [...d.notifications, {
        id: uid('notif'),
        title: title.trim(),
        body: body.trim(),
        audience,
        emails: audience === 'selected' ? selected : [],
        channel,
        scheduledAt,
        sentAt: status === 'sent' ? Date.now() : undefined,
        status,
      }];
    }, {
      detail: title.trim(),
      notice:
        channel === 'push'
          ? 'Push is queued only — real push delivery needs a paid service (see note).'
          : sendNow
            ? channel === 'email'
              ? 'Saved as sent. Use the mailto queue below to actually email each user from your mailbox.'
              : 'Notification sent in-app — users see it in the app.'
            : `Scheduled for ${fmtDate(scheduledAt)}.`,
    });
    setTitle('');
    setBody('');
  };

  const emailQueue = ctx.state.notifications.filter((n) => n.channel === 'email' && n.status === 'sent');
  return (
    <div className="space-y-4">
      <Section title="Compose notification">
        <TextInput label="Title" value={title} onChange={setTitle} />
        <Field label="Message">
          <textarea aria-label="Notification message" value={body} onChange={(e) => setBody(e.target.value)} rows={3} className={inputClass} />
        </Field>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Select
            label="Audience"
            value={audience}
            options={[
              { value: 'all', label: 'All users' },
              { value: 'selected', label: 'Selected emails' },
            ]}
            onChange={setAudience}
          />
          <Select
            label="Channel"
            value={channel}
            options={[
              { value: 'in-app', label: 'In-app' },
              { value: 'email', label: 'Email (mailto queue)' },
              { value: 'push', label: 'Push (needs paid service)' },
            ]}
            onChange={setChannel}
          />
          <Field label="Schedule (optional)">
            <input aria-label="Notification schedule" type="datetime-local" value={schedule} onChange={(e) => setSchedule(e.target.value)} className={inputClass} />
          </Field>
        </div>
        {audience === 'selected' && (
          <TextInput label="Emails (comma separated)" value={emails} onChange={setEmails} placeholder="a@x.com, b@y.com" />
        )}
        {channel === 'push' && <PaidNote>push notifications need a paid push service + server. Push items are stored as queued only, never marked sent.</PaidNote>}
        <div className="flex gap-2">
          <Btn kind="primary" onClick={() => create(true)}>Send now</Btn>
          <Btn onClick={() => create(false)}>Schedule</Btn>
        </div>
      </Section>

      {emailQueue.length > 0 && (
        <Section title="Email queue (open your mailbox per user)">
          <ul className="space-y-2 text-sm">
            {emailQueue.map((n) => {
              const targets = n.audience === 'all' ? ctx.state.users.filter((u) => u.status === 'active').map((u) => u.email) : n.emails;
              return (
                <li key={n.id} className="space-y-1">
                  <span className="text-[#F2F2F2]">{n.title}</span>
                  <span className="text-[#A8A8A8]"> → {targets.length} user(s)</span>
                  <div className="flex flex-wrap gap-1">
                    {targets.map((e) => (
                      <a
                        key={e}
                        className={btnSmall}
                        href={`mailto:${e}?subject=${encodeURIComponent(n.title)}&body=${encodeURIComponent(n.body)}`}
                      >
                        Email {e}
                      </a>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
          <PaidNote>bulk email sending needs a paid email service; the mailto queue above works free from your own mailbox.</PaidNote>
        </Section>
      )}

      <Section title={`Notifications (${ctx.state.notifications.length})`}>
        {ctx.state.notifications.length === 0 ? (
          <Empty>No notifications yet.</Empty>
        ) : (
          <ul className="space-y-2">
            {[...ctx.state.notifications].reverse().map((n) => (
              <li key={n.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#2E2E2E] p-3 text-sm">
                <span className="font-semibold text-[#F2F2F2]">{n.title}</span>
                <Badge tone={n.status === 'sent' ? 'teal' : 'amber'}>{n.status}</Badge>
                <span className="text-[#A8A8A8]">
                  {n.channel} · {n.audience === 'all' ? 'all users' : n.emails.join(', ')} ·{' '}
                  {n.sentAt ? `sent ${fmtDate(n.sentAt)}` : `scheduled ${fmtDate(n.scheduledAt)}`}
                </span>
                <span className="w-full text-[#A8A8A8]">{n.body}</span>
                <Btn
                  kind="small"
                  onClick={() => {
                    if (!window.confirm(`Delete notification "${n.title}"?`)) return;
                    ctx.mutate('notifications.manage', 'notifications.delete', (d) => {
                      d.notifications = d.notifications.filter((x) => x.id !== n.id);
                    }, { detail: n.id, notice: 'Notification deleted.' });
                  }}
                >
                  Delete
                </Btn>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 14. Support                                                         */
/* ------------------------------------------------------------------ */

function SupportModule({ ctx }: { ctx: Ctx }) {
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [fbEmail, setFbEmail] = useState('');
  const [fbText, setFbText] = useState('');
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const tickets = ctx.state.tickets.filter((t) => !t.subject.startsWith('[Feedback]'));
  const feedback = ctx.state.tickets.filter((t) => t.subject.startsWith('[Feedback]'));
  return (
    <div className="space-y-4">
      <Section title={`Support tickets (${tickets.filter((t) => t.status !== 'closed').length} open)`}>
        {tickets.length === 0 ? (
          <Empty>No tickets. Tickets users open in the app appear here.</Empty>
        ) : (
          <ul className="space-y-3">
            {[...tickets].reverse().map((t) => (
              <li key={t.id} className="space-y-2 rounded-lg border border-[#2E2E2E] p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#F2F2F2]">{t.subject}</span>
                  <Badge tone={t.status === 'closed' ? 'grey' : t.status === 'replied' ? 'teal' : 'amber'}>{t.status}</Badge>
                  <span className="text-[#A8A8A8]">{t.email} · {fmtDate(t.createdAt)}</span>
                </div>
                <p className="text-[#A8A8A8]">{t.body}</p>
                {t.replies.map((r, i) => (
                  <p key={i} className="rounded-lg bg-[#1E1E1E] px-3 py-2 text-[#F2F2F2]">
                    {r.from}: {r.body} <span className="text-xs text-[#6E6E6E]">· {fmtDate(r.at)}</span>
                  </p>
                ))}
                <div className="flex flex-wrap gap-2">
                  <input
                    aria-label={`Reply to ${t.subject}`}
                    value={replyText[t.id] ?? ''}
                    onChange={(e) => setReplyText({ ...replyText, [t.id]: e.target.value })}
                    placeholder="Write a reply…"
                    className={`${inputClass} max-w-md`}
                  />
                  <Btn
                    kind="small"
                    onClick={() => {
                      const text = (replyText[t.id] ?? '').trim();
                      if (!text) return ctx.fail('Write a reply first.');
                      ctx.mutate('support.manage', 'support.reply', (d) => {
                        const x = d.tickets.find((y) => y.id === t.id);
                        if (x) {
                          x.replies = [...x.replies, { from: ctx.actor, body: text, at: Date.now() }];
                          x.status = 'replied';
                        }
                      }, { detail: t.id, notice: 'Reply saved on the ticket.' });
                      setReplyText({ ...replyText, [t.id]: '' });
                    }}
                  >
                    Reply
                  </Btn>
                  <Btn
                    kind="small"
                    onClick={() =>
                      ctx.mutate('support.manage', t.status === 'closed' ? 'support.reopen' : 'support.close', (d) => {
                        const x = d.tickets.find((y) => y.id === t.id);
                        if (x) x.status = t.status === 'closed' ? 'open' : 'closed';
                      }, { detail: t.id, notice: t.status === 'closed' ? 'Ticket reopened.' : 'Ticket closed.' })
                    }
                  >
                    {t.status === 'closed' ? 'Reopen' : 'Close'}
                  </Btn>
                  <a className={btnSmall} href={`mailto:${t.email}?subject=${encodeURIComponent(`Re: ${t.subject}`)}`}>
                    Email user
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={`Feedback (${feedback.length})`}>
        {feedback.length === 0 ? (
          <Empty>No feedback yet.</Empty>
        ) : (
          <ul className="space-y-1 text-sm text-[#A8A8A8]">
            {[...feedback].reverse().map((t) => (
              <li key={t.id}>
                <span className="text-[#F2F2F2]">{t.email}</span> · {t.body} · {fmtDay(t.createdAt)}
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="Feedback from email" value={fbEmail} onChange={setFbEmail} />
          <TextInput label="Feedback text" value={fbText} onChange={setFbText} />
        </div>
        <Btn
          onClick={() => {
            if (!fbText.trim()) return ctx.fail('Write the feedback first.');
            ctx.mutate('support.manage', 'support.feedback.add', (d) => {
              d.tickets = [...d.tickets, {
                id: uid('fb'),
                email: fbEmail.trim().toLowerCase() || ctx.actor,
                subject: '[Feedback]',
                body: fbText.trim(),
                status: 'open',
                replies: [],
                createdAt: Date.now(),
              }];
            }, { notice: 'Feedback recorded.' });
            setFbText('');
          }}
        >
          Record feedback
        </Btn>
      </Section>

      <Section title={`FAQs (${ctx.state.faqs.length})`}>
        <ul className="space-y-2">
          {ctx.state.faqs.map((f) => (
            <li key={f.id} className="space-y-1 rounded-lg border border-[#2E2E2E] p-3 text-sm">
              <p className="font-semibold text-[#F2F2F2]">{f.q}</p>
              <p className="text-[#A8A8A8]">{f.a}</p>
              <Btn
                kind="small"
                onClick={() => {
                  if (!window.confirm('Delete this FAQ?')) return;
                  ctx.mutate('support.manage', 'support.faq.delete', (d) => {
                    d.faqs = d.faqs.filter((x) => x.id !== f.id);
                  }, { detail: f.id, notice: 'FAQ deleted.' });
                }}
              >
                Delete FAQ
              </Btn>
            </li>
          ))}
        </ul>
        <TextInput label="New FAQ question" value={faqQ} onChange={setFaqQ} />
        <Field label="New FAQ answer">
          <textarea aria-label="New FAQ answer" value={faqA} onChange={(e) => setFaqA(e.target.value)} rows={2} className={inputClass} />
        </Field>
        <Btn
          kind="primary"
          onClick={() => {
            if (!faqQ.trim() || !faqA.trim()) return ctx.fail('Question and answer are both required.');
            ctx.mutate('support.manage', 'support.faq.add', (d) => {
              d.faqs = [...d.faqs, { id: uid('faq'), q: faqQ.trim(), a: faqA.trim() }];
            }, { notice: 'FAQ added — it shows in the app help.' });
            setFaqQ('');
            setFaqA('');
          }}
        >
          Add FAQ
        </Btn>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 15. Marketing                                                       */
/* ------------------------------------------------------------------ */

function MarketingModule({ ctx }: { ctx: Ctx }) {
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [reward, setReward] = useState(50);
  return (
    <div className="space-y-4">
      <Section title={`Referral codes (${ctx.state.referrals.length})`}>
        {ctx.state.referrals.length === 0 ? (
          <Empty>No referral codes yet.</Empty>
        ) : (
          <ul className="space-y-2">
            {ctx.state.referrals.map((r) => (
              <li key={r.code} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#2E2E2E] p-3 text-sm">
                <span className="font-semibold text-[#F2F2F2]">{r.code}</span>
                <span className="text-[#A8A8A8]">{r.email} · used {r.uses}× · reward {r.rewardCredits} credits</span>
                <Btn
                  kind="small"
                  onClick={() => {
                    if (!window.confirm(`Delete referral code ${r.code}?`)) return;
                    ctx.mutate('marketing.manage', 'marketing.referral.delete', (d) => {
                      d.referrals = d.referrals.filter((x) => x.code !== r.code);
                    }, { detail: r.code, notice: 'Referral code deleted.' });
                  }}
                >
                  Delete
                </Btn>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-3 gap-3">
          <TextInput label="Referral code" value={code} onChange={setCode} placeholder="AAMIR50" />
          <TextInput label="Owner email" type="email" value={email} onChange={setEmail} />
          <NumInput label="Reward credits" value={reward} onChange={setReward} />
        </div>
        <Btn
          kind="primary"
          onClick={() => {
            const clean = code.trim().toUpperCase();
            if (!clean || !email.trim().includes('@')) return ctx.fail('Code and a valid email are required.');
            if (ctx.state.referrals.some((r) => r.code === clean)) return ctx.fail('That code already exists.');
            ctx.mutate('marketing.manage', 'marketing.referral.add', (d) => {
              d.referrals = [...d.referrals, { code: clean, email: email.trim().toLowerCase(), uses: 0, rewardCredits: Math.max(0, reward) }];
            }, { detail: clean, notice: 'Referral code created.' });
            setCode('');
          }}
        >
          Create referral code
        </Btn>
      </Section>

      <CouponCrud ctx={ctx} permission="marketing.manage" />

      <Section title="Ads">
        <Toggle
          label="Ads enabled in app"
          checked={ctx.state.settings.adsEnabled}
          onChange={(v) =>
            ctx.mutate('marketing.manage', 'marketing.ads', (d) => {
              d.settings.adsEnabled = v;
              d.settings.features = { ...d.settings.features, ads: v };
            }, { notice: v ? 'Ads switched on.' : 'Ads switched off.' })
          }
        />
        <PaidNote>earning from ads needs an ad network account (e.g. AdMob) + server-side verification. The on/off switch here controls the app today.</PaidNote>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 16. Analytics                                                       */
/* ------------------------------------------------------------------ */

function AnalyticsModule({ ctx }: { ctx: Ctx }) {
  const stats = useMemo(() => analyticsStats(ctx.state), [ctx.state]);
  const list = (title: string, rows: { name: string; count: number }[]) => (
    <Section title={title}>
      {rows.length === 0 ? (
        <Empty>No data yet.</Empty>
      ) : (
        <ul className="space-y-1 text-sm text-[#A8A8A8]">
          {rows.map((r) => (
            <li key={r.name} className="flex justify-between">
              <span className="text-[#F2F2F2]">{r.name}</span>
              <span>{r.count}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-[#2E2E2E] bg-[#141414] p-4">
          <p className="text-xs text-[#A8A8A8]">Retention (active in last 30 days)</p>
          <p className="mt-1 text-2xl font-bold text-[#F2F2F2]">{stats.retentionPct}%</p>
        </div>
        <div className="rounded-xl border border-[#2E2E2E] bg-[#141414] p-4">
          <p className="text-xs text-[#A8A8A8]">Conversion (users with an approved payment)</p>
          <p className="mt-1 text-2xl font-bold text-[#F2F2F2]">{stats.conversionPct}%</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {list('Popular templates', stats.popularTemplates.map((t) => ({ name: t.id, count: t.count })))}
        {list('Popular AI tools', stats.popularTools.map((t) => ({ name: t.id, count: t.count })))}
        {list('Countries', stats.countries)}
        {list('Devices', stats.devices)}
      </div>
      <p className="text-xs text-[#6E6E6E]">
        Scope: analytics come from the local event log on this PC (exports, AI usage, payments, template
        events) plus user records. They are real counts, not estimates.
      </p>
      <PaidNote>analytics across all users' PCs in real time needs a paid analytics/server service.</PaidNote>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 17. Pages                                                           */
/* ------------------------------------------------------------------ */

function PagesModule({ ctx }: { ctx: Ctx }) {
  const slugs = ['privacy', 'terms', 'about', 'contact'] as const;
  const [slug, setSlug] = useState<(typeof slugs)[number]>('privacy');
  const page = ctx.state.pages.find((p) => p.slug === slug);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {slugs.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSlug(s)}
            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
              slug === s ? 'bg-[#00D9D9] text-[#062A2A]' : 'border border-[#2E2E2E] text-[#A8A8A8] hover:text-[#F2F2F2]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>
      {page ? (
        <PageEditor key={slug} ctx={ctx} slug={slug} />
      ) : (
        <Empty>This page has no content yet.</Empty>
      )}
    </div>
  );
}

function PageEditor({ ctx, slug }: { ctx: Ctx; slug: string }) {
  const page = ctx.state.pages.find((p) => p.slug === slug);
  const [title, setTitle] = useState(page?.title ?? '');
  const [body, setBody] = useState(page?.body ?? '');
  if (!page) return null;
  return (
    <Section title={`Edit page — ${slug}`}>
      <TextInput label="Page title" value={title} onChange={setTitle} />
      <Field label="Page body">
        <textarea aria-label="Page body" value={body} onChange={(e) => setBody(e.target.value)} rows={12} className={inputClass} />
      </Field>
      <Btn
        kind="primary"
        onClick={() =>
          ctx.mutate('pages.manage', 'pages.save', (d) => {
            const p = d.pages.find((x) => x.slug === slug);
            if (p) {
              p.title = title.trim() || p.title;
              p.body = body;
            }
          }, { detail: slug, backup: true, notice: `${slug} page saved (backup saved first). It shows in the app immediately.` })
        }
      >
        Save page
      </Btn>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* 18. App Settings                                                    */
/* ------------------------------------------------------------------ */

function SettingsModule({ ctx }: { ctx: Ctx }) {
  const s = ctx.state.settings;
  const [appName, setAppName] = useState(s.appName);
  const [logoText, setLogoText] = useState(s.logoText);
  const [primaryColor, setPrimaryColor] = useState(s.primaryColor);
  const [theme, setTheme] = useState(s.theme);
  const [watermark, setWatermark] = useState(s.watermark);
  const [languages, setLanguages] = useState(s.languages.join(', '));
  const [maintenance, setMaintenance] = useState(s.maintenance);
  const [forceUpdateMinVersion, setForceUpdateMinVersion] = useState(s.forceUpdateMinVersion);
  const [features, setFeatures] = useState<Record<string, boolean>>({ ...s.features });
  const featureKeys = Array.from(new Set(['templates', 'ai', 'exports', 'marketing', 'ads', 'media', 'notifications', 'referrals', ...Object.keys(s.features)]));
  return (
    <Section title="App settings (apply live)">
      <div className="grid grid-cols-2 gap-3">
        <TextInput label="App name" value={appName} onChange={setAppName} />
        <TextInput label="Logo text" value={logoText} onChange={setLogoText} />
        <Field label="Primary color">
          <div className="flex items-center gap-2">
            <input aria-label="Primary color" type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="h-9 w-14 rounded border border-[#2E2E2E] bg-[#1E1E1E]" />
            <span className="text-sm text-[#A8A8A8]">{primaryColor}</span>
          </div>
        </Field>
        <Select
          label="Theme"
          value={theme}
          options={[
            { value: 'dark', label: 'Dark' },
            { value: 'light', label: 'Light' },
            { value: 'system', label: 'System' },
          ]}
          onChange={setTheme}
        />
        <TextInput label="Languages (comma separated)" value={languages} onChange={setLanguages} placeholder="en, ur" />
        <TextInput label="Force update below version" value={forceUpdateMinVersion} onChange={setForceUpdateMinVersion} placeholder="e.g. 1.0.42" />
      </div>
      <div className="flex flex-wrap gap-4">
        <Toggle label="Watermark on free exports" checked={watermark} onChange={setWatermark} />
        <Toggle label="Maintenance mode" checked={maintenance} onChange={setMaintenance} />
      </div>
      {maintenance && (
        <p className="rounded-lg border border-amber-900 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
          Maintenance mode is ON in this draft — saving shows a maintenance notice in the app.
        </p>
      )}
      <div>
        <p className="mb-2 text-xs text-[#A8A8A8]">Feature switches</p>
        <div className="flex flex-wrap gap-4">
          {featureKeys.map((k) => (
            <Toggle
              key={k}
              label={k}
              checked={features[k] ?? true}
              onChange={(v) => setFeatures({ ...features, [k]: v })}
            />
          ))}
        </div>
      </div>
      <Btn
        kind="primary"
        onClick={() =>
          ctx.mutate('settings.manage', 'settings.save', (d) => {
            d.settings = {
              ...d.settings,
              appName: appName.trim() || d.settings.appName,
              logoText: logoText.trim() || d.settings.logoText,
              primaryColor,
              theme,
              watermark,
              languages: languages.split(',').map((x) => x.trim()).filter(Boolean),
              maintenance,
              forceUpdateMinVersion: forceUpdateMinVersion.trim(),
              features,
              adsEnabled: features.ads ?? d.settings.adsEnabled,
            };
          }, { notice: 'Settings saved — the app picks them up live.' })
        }
      >
        Save settings
      </Btn>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* 19. Security                                                        */
/* ------------------------------------------------------------------ */

function SecurityModule({ ctx }: { ctx: Ctx }) {
  const sec = ctx.state.security;
  const [pendingSecret, setPendingSecret] = useState('');
  const [code, setCode] = useState('');
  const [newIp, setNewIp] = useState('');
  return (
    <div className="space-y-4">
      <Section title="Two-factor authentication (TOTP)">
        {sec.totpEnabled ? (
          <div className="space-y-2">
            <p className="text-sm text-[#A8A8A8]">
              TOTP is <span className="font-semibold text-[#00D9D9]">enabled</span> for the owner account
              {sec.totpSecret ? ` (secret ${maskSecret(sec.totpSecret)})` : ''}.
            </p>
            <Btn
              kind="danger"
              onClick={() => {
                if (!window.confirm('Disable TOTP two-factor authentication?')) return;
                ctx.mutate('security.manage', 'security.totp.disable', (d) => {
                  d.security.totpEnabled = false;
                  d.security.totpSecret = undefined;
                }, { backup: true, notice: 'TOTP disabled (backup saved first).' });
              }}
            >
              Disable TOTP
            </Btn>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-[#A8A8A8]">
              Add this secret to an authenticator app (Google Authenticator etc.), then enter the 6-digit
              code to confirm.
            </p>
            {!pendingSecret ? (
              <Btn kind="primary" onClick={() => setPendingSecret(generateTotpSecret())}>Generate TOTP secret</Btn>
            ) : (
              <>
                <textarea aria-label="TOTP secret" readOnly value={pendingSecret} rows={2} className={inputClass} />
                <div className="flex flex-wrap items-end gap-2">
                  <TextInput label="6-digit code from authenticator" value={code} onChange={setCode} placeholder="123456" />
                  <Btn
                    kind="primary"
                    onClick={async () => {
                      const ok = await verifyTotp(pendingSecret, code);
                      if (!ok) return ctx.fail('That code does not match. Check the authenticator and try again.');
                      ctx.mutate('security.manage', 'security.totp.enable', (d) => {
                        d.security.totpEnabled = true;
                        d.security.totpSecret = pendingSecret;
                      }, { notice: 'TOTP enabled for the owner account.' });
                      setPendingSecret('');
                      setCode('');
                    }}
                  >
                    Verify & enable
                  </Btn>
                </div>
              </>
            )}
          </div>
        )}
      </Section>

      <Section title={`Login history (${sec.loginHistory.length})`}>
        {sec.loginHistory.length === 0 ? (
          <Empty>No logins recorded yet.</Empty>
        ) : (
          <ul className="space-y-1 text-sm text-[#A8A8A8]">
            {[...sec.loginHistory].reverse().slice(0, 30).map((h, i) => (
              <li key={i}>{h.email} · {h.device || 'this PC'} · {fmtDate(h.at)}</li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Activity log">
        {ctx.state.activity.length === 0 ? (
          <Empty>No activity yet.</Empty>
        ) : (
          <ul className="space-y-1 text-sm text-[#A8A8A8]">
            {[...ctx.state.activity].reverse().slice(0, 50).map((a) => (
              <li key={a.id}>
                <span className="text-[#F2F2F2]">{a.action}</span>
                {a.detail ? ` — ${a.detail}` : ''} · {a.actor} · {fmtDate(a.at)}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={`Blocked IPs (${sec.blockedIps.length})`}>
        {sec.blockedIps.length === 0 ? (
          <Empty>No blocked IPs.</Empty>
        ) : (
          <ul className="space-y-1 text-sm">
            {sec.blockedIps.map((ip) => (
              <li key={ip} className="flex items-center gap-2">
                <span className="text-[#F2F2F2]">{ip}</span>
                <Btn
                  kind="small"
                  onClick={() =>
                    ctx.mutate('security.manage', 'security.ip.unblock', (d) => {
                      d.security.blockedIps = d.security.blockedIps.filter((x) => x !== ip);
                    }, { detail: ip, notice: `${ip} removed from the blocked list.` })
                  }
                >
                  Unblock
                </Btn>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-2">
          <TextInput label="IP address to block" value={newIp} onChange={setNewIp} placeholder="203.0.113.7" />
          <Btn
            onClick={() => {
              const ip = newIp.trim();
              if (!ip) return ctx.fail('Enter an IP address.');
              if (sec.blockedIps.includes(ip)) return ctx.fail('That IP is already blocked.');
              ctx.mutate('security.manage', 'security.ip.block', (d) => {
                d.security.blockedIps = [...d.security.blockedIps, ip];
              }, { detail: ip, notice: `${ip} added to the local blocked list.` });
              setNewIp('');
            }}
          >
            Block IP
          </Btn>
        </div>
        <PaidNote>this is a local list. Enforcing IP blocks on other PCs needs a paid server in front of the app.</PaidNote>
      </Section>

      <Section title="API keys (masked)">
        {ctx.state.aiTools.every((t) => !t.apiKeyMasked) ? (
          <Empty>No API keys saved. Add them in the AI Tools module — only the masked form is stored.</Empty>
        ) : (
          <ul className="space-y-1 text-sm text-[#A8A8A8]">
            {ctx.state.aiTools.filter((t) => t.apiKeyMasked).map((t) => (
              <li key={t.id}>{t.name}: <span className="text-[#F2F2F2]">{t.apiKeyMasked}</span></li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 20. System                                                          */
/* ------------------------------------------------------------------ */

/* v1.0.49 — Feature flags: gradual rollout 1/5/25/100% + kill switch.
   Local overrides test on this install; export flags.json to publish
   for everyone (remote kill switch applies on next launch/refresh —
   no push server, stated in UI). */
function FeatureFlagsSection({ ctx }: { ctx: Ctx }) {
  const [tick, setTick] = useState(0);
  const [msg, setMsg] = useState('');
  const flags = effectiveFlags();
  const overrides = readOverrides();
  const installId = getInstallId();
  const expired = flags.filter((f) => isFlagExpired(f));
  void tick;
  const bump = () => setTick((t) => t + 1);
  return (
    <Section title="Feature flags (gradual rollout + kill switch)">
      <p className="text-sm text-[#A8A8A8]">
        Naya feature pehle band, phir 1% → 5% → 25% → 100% users ko. Masla aaye to kill switch se band.
        Yahan ki tabdeeli pehle is PC par test hoti hai; sab ke liye <span className="text-[#F2F2F2]">flags.json export</span> karke
        repo mein publish karein — doosre users par agli launch/refresh par lagegi (push server nahi hai, foran nahi).
      </p>
      <p className="mt-1 text-xs text-[#6E6E6E]">Is install ki ID: {installId}</p>
      {expired.length > 0 && (
        <p role="alert" className="mt-2 rounded-lg border border-[#5A4A1F] bg-[#2A2414] p-2 text-sm text-[#FFE8B4]">
          Khatam ho chuke flags saaf karein: {expired.map((f) => `${f.key} (expiry ${f.expiry}, owner ${f.owner})`).join(', ')}
        </p>
      )}
      <ul className="mt-3 space-y-3">
        {flags.map((f) => {
          const bucket = flagBucket(f.key, installId);
          const on = flagEnabledFor(f, installId);
          const overridden = Boolean(overrides[f.key]);
          return (
            <li key={f.key} className="rounded-lg border border-[#2E2E2E] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[#F2F2F2]">{f.name}</span>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${on ? 'bg-[#123B2A] text-[#7BE8B4]' : 'bg-[#3B1212] text-[#FFB4B4]'}`}>
                  {f.killSwitch ? 'KILL SWITCH ON — band' : on ? 'Is PC par ON' : 'Is PC par OFF'}
                </span>
                {overridden && <span className="rounded bg-[#2E2E2E] px-1.5 py-0.5 text-[10px] text-[#A8A8A8]">local test tabdeeli</span>}
                {isFlagExpired(f) && <span className="rounded bg-[#3B2E12] px-1.5 py-0.5 text-[10px] text-[#FFE8B4]">expiry guzar gayi</span>}
              </div>
              <p className="mt-1 text-xs text-[#A8A8A8]">
                key: {f.key} · owner: {f.owner} · expiry: {f.expiry} · is PC ka bucket: {bucket} (rollout {f.rolloutPercent}% se {bucket < f.rolloutPercent ? 'andar' : 'bahar'})
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm text-[#A8A8A8]">
                  Rollout
                  <select
                    aria-label={`Rollout ${f.key}`}
                    className="rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] px-2 py-1 text-[#F2F2F2]"
                    value={f.rolloutPercent}
                    onChange={(e) => {
                      setFlagOverride(f.key, { rolloutPercent: Number(e.target.value) as RolloutPercent });
                      appendAudit(ctx.actor, 'flags.rollout', `${f.key}=${e.target.value}%`);
                      bump();
                    }}
                  >
                    {ROLLOUT_STEPS.map((step) => (
                      <option key={step} value={step}>{step}%</option>
                    ))}
                  </select>
                </label>
                <Toggle
                  label="Kill switch (foran band)"
                  checked={f.killSwitch}
                  onChange={(v) => {
                    setFlagOverride(f.key, { killSwitch: v });
                    appendAudit(ctx.actor, v ? 'flags.kill.on' : 'flags.kill.off', f.key);
                    bump();
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn
          kind="small"
          onClick={async () => {
            const r = await refreshRemoteFlags();
            setMsg(r.message);
            bump();
          }}
        >
          Remote flags refresh karo
        </Btn>
        <Btn kind="small" onClick={() => downloadFile('flags.json', serializeFlagsConfig(effectiveFlags()), 'application/json')}>
          flags.json export karo (sab ke liye publish)
        </Btn>
        <Btn
          kind="small"
          onClick={() => {
            clearFlagOverrides();
            setMsg('Local test tabdeeliyan saaf ho gayin — ab remote/default flags chal rahi hain.');
            bump();
          }}
        >
          Local tabdeeliyan saaf karo
        </Btn>
      </div>
      {msg && <p className="mt-2 text-sm text-[#A8A8A8]">{msg}</p>}
    </Section>
  );
}

/* v1.0.50 item 1 — privacy-safe observability: local SLI vs SLO,
   error budget + burn rate. Fixed labels only; no email/name/path/
   secret kabhi record nahi hota, aur data is device se bahar nahi
   jata jab tak owner khud redacted JSON export na kare. */
function SloHealthSection() {
  const [tick, setTick] = useState(0);
  void tick;
  const events = readMetrics();
  const reports = allSloReports(events);
  const errors = events.filter((e) => e.kind === 'error').length;
  const stateLabel: Record<string, string> = {
    exhausted: 'BUDGET KHATAM',
    'no-data': 'abhi data nahi',
    ok: 'theek hai',
    warning: 'budget kam reh gaya',
  };
  return (
    <Section title={`App health (SLO / error budget, pichle ${SLO_WINDOW_DAYS} din, sirf is device par)`}>
      <p className="text-sm text-[#A8A8A8]">
        Launch, export aur update ki kamyabi yahan naapi jati hai. Koi email, naam, file path ya secret
        record nahi hota — sirf fixed labels (version, desktop/mobile, flag on/off). Server nahi hai,
        is liye yeh sirf is device ka data hai.
      </p>
      <ul className="mt-3 space-y-3">
        {reports.map((r) => (
          <li key={r.kind} className="rounded-lg border border-[#2E2E2E] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#F2F2F2]">{r.label}</span>
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${r.state === 'exhausted' ? 'bg-[#3B1212] text-[#FFB4B4]' : r.state === 'warning' ? 'bg-[#3B2E12] text-[#FFE8B4]' : 'bg-[#123B2A] text-[#7BE8B4]'}`}>
                {stateLabel[r.state]}
              </span>
            </div>
            <p className="mt-1 text-sm text-[#A8A8A8]">
              {r.sli === null
                ? `Abhi koi record nahi. Target (SLO): ${(r.target * 100).toFixed(0)}% kamyabi.`
                : `Kamyabi (SLI): ${(r.sli * 100).toFixed(1)}% · Target (SLO): ${(r.target * 100).toFixed(0)}% · Kul: ${r.total} · Fail: ${r.failures} · Budget baqi: ${r.budgetRemaining} fail · Burn rate: ${r.burnRate}×${r.avgDurationMs !== null ? ` · Aam waqt: ${(r.avgDurationMs / 1000).toFixed(1)}s` : ''}`}
            </p>
            {r.state === 'exhausted' && <p role="alert" className="mt-1 text-sm text-[#FFB4B4]">{r.budgetAction}</p>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-[#6E6E6E]">Record shuda errors (sirf class, message nahi): {errors} · Kul records: {events.length}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn kind="small" onClick={() => downloadFile('vexora-metrics-redacted.json', exportMetricsJson(), 'application/json')}>
          Metrics JSON export karo (redacted)
        </Btn>
        <Btn
          kind="small"
          onClick={() => {
            if (!window.confirm('Is device ke saare health records saaf kar dein? Yeh wapas nahi aayenge.')) return;
            clearMetrics();
            setTick((t) => t + 1);
          }}
        >
          Health records saaf karo
        </Btn>
      </div>
    </Section>
  );
}

function SystemModule({ ctx }: { ctx: Ctx }) {
  const sbomFlagOn = useFlag('sbom-view'); // v1.0.49 feature flag
  const [backups, setBackups] = useState(() => listBackups());
  const [sbom, setSbom] = useState<Sbom | null>(null);
  useEffect(() => { void loadSbom().then(setSbom); }, []);
  const stateJson = useMemo(() => JSON.stringify(ctx.state), [ctx.state]);
  const registry = registryUrl();
  const refreshBackups = () => setBackups(listBackups());
  return (
    <div className="space-y-4">
      <Section title="Health">
        <ul className="space-y-1 text-sm text-[#A8A8A8]">
          <li>Local owner store size: <span className="text-[#F2F2F2]">{(stateJson.length / 1024).toFixed(1)} KB</span></li>
          <li>Users: {ctx.state.users.length} · Payments: {ctx.state.payments.length} · Exports: {ctx.state.exports.length} · Events: {ctx.state.events.length}</li>
          <li>
            Drive grants registry URL: {registry ? <span className="text-[#00D9D9]">set</span> : <span className="text-amber-200">not set (Users module → Drive grants registry URL)</span>}
          </li>
          <li>Online status: local session based — this PC only. <span className="text-[#6E6E6E]">True presence needs a paid server.</span></li>
          <li>Maintenance mode: {ctx.state.settings.maintenance ? 'ON' : 'off'} · Force update below: {ctx.state.settings.forceUpdateMinVersion || '—'}</li>
        </ul>
      </Section>

      <Section title="Backups">
        <div className="flex flex-wrap gap-2">
          <Btn
            kind="primary"
            onClick={() => {
              try {
                const meta = backupOwnerState(`Manual backup ${new Date().toLocaleString()}`);
                ctx.refresh();
                refreshBackups();
                ctx.notice(`Backup saved (${(meta.size / 1024).toFixed(1)} KB).`);
              } catch (err) {
                ctx.fail(err instanceof Error ? err.message : 'Backup failed.');
              }
            }}
          >
            Backup now
          </Btn>
          <Btn onClick={() => downloadFile('vexora-owner-state.json', exportOwnerJson(), 'application/json')}>
            Export JSON (Drive sync file)
          </Btn>
          <Field label="Import JSON">
            <input
              aria-label="Import owner JSON"
              type="file"
              accept="application/json,.json"
              className={inputClass}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (!window.confirm('Import this owner state? Current state is backed up first, then replaced.')) return;
                try {
                  const text = await readFileAsText(file);
                  ctx.setState(importOwnerJson(ctx.actor, text));
                  refreshBackups();
                  ctx.notice('Owner state imported (previous state backed up first).');
                } catch (err) {
                  ctx.fail(err instanceof Error ? err.message : 'Import failed.');
                }
              }}
            />
          </Field>
        </div>
        {backups.length === 0 ? (
          <Empty>No backups yet. A backup is also saved automatically before deletes, restores and cleanup.</Empty>
        ) : (
          <ul className="space-y-2">
            {backups.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#2E2E2E] p-3 text-sm">
                <span className="text-[#F2F2F2]">{b.label}</span>
                <span className="text-[#A8A8A8]">{fmtDate(b.at)} · {(b.size / 1024).toFixed(1)} KB{b.checksum ? ` · checksum ${b.checksum}` : ' · purana backup (checksum nahi)'}</span>
                <Btn
                  kind="small"
                  onClick={() => {
                    if (!window.confirm(`Restore backup "${b.label}"? Current state is backed up first.`)) return;
                    try {
                      ctx.setState(restoreBackup(ctx.actor, b.id));
                      refreshBackups();
                      ctx.notice('Backup restored (previous state backed up first).');
                    } catch (err) {
                      ctx.fail(err instanceof Error ? err.message : 'Restore failed.');
                    }
                  }}
                >
                  Restore
                </Btn>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-[#6E6E6E]">
          Drive-as-server: export the JSON, keep it in your Google Drive, and import it on another PC to
          sync owner data until a real server is affordable.
        </p>
      </Section>

      <SloHealthSection />

      <FeatureFlagsSection ctx={ctx} />

      <Section title="Signed SBOM (components list)">
        {!sbomFlagOn ? (
          <Empty>SBOM view feature flag (sbom-view) se band hai. Upar Feature flags mein rollout/kill switch check karein.</Empty>
        ) : (
        <>
        <p className="text-sm text-[#A8A8A8]">
          {sbom ? `Vexora v${sbom.version} mein ${sbom.componentCount} components hain.` : 'Components list load ho rahi hai…'} Har component ka naam, version,
          licence aur hash is list mein hai; list owner key se signed hai.
        </p>
        <p className="mt-1 break-all text-xs text-[#6E6E6E]">SHA-256: {sbom?.sha256 ?? '…'}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn
            kind="small"
            onClick={async () => {
              const signed = await signedSbom();
              downloadFile(`vexora-sbom-v${signed.version}.json`, JSON.stringify(signed, null, 2), 'application/json');
            }}
          >
            Signed SBOM download karo
          </Btn>
        </div>
        <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs text-[#A8A8A8]">
          {(sbom?.components ?? []).filter((c) => !c.dev).slice(0, 60).map((c) => (
            <li key={`${c.name}@${c.version}`}>{c.name} {c.version} · {c.license}</li>
          ))}
        </ul>
        </>
        )}
      </Section>

      <Section title={`Error logs (${ctx.state.errors.length})`}>
        {ctx.state.errors.length === 0 ? (
          <Empty>No errors logged.</Empty>
        ) : (
          <>
            <ul className="space-y-1 text-sm text-red-300">
              {[...ctx.state.errors].reverse().slice(0, 50).map((e) => (
                <li key={e.id}>{e.message} · {fmtDate(e.at)}</li>
              ))}
            </ul>
            <Btn
              kind="danger"
              onClick={() => {
                if (!window.confirm('Clear all error logs?')) return;
                ctx.mutate('system.manage', 'system.errors.clear', (d) => { d.errors = []; }, { notice: 'Error logs cleared.' });
              }}
            >
              Clear error logs
            </Btn>
          </>
        )}
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 21. Reports                                                         */
/* ------------------------------------------------------------------ */

function ReportsModule({ ctx }: { ctx: Ctx }) {
  const [kind, setKind] = useState<'daily' | 'monthly' | 'custom'>('daily');
  const [from, setFrom] = useState(() => toLocalInput(Date.now() - 29 * 86400000).slice(0, 10));
  const [to, setTo] = useState(() => toLocalInput(Date.now()).slice(0, 10));
  const csv = useMemo(
    () =>
      reportCsv(
        ctx.state,
        kind,
        kind === 'custom' && from ? new Date(`${from}T00:00:00`).getTime() : undefined,
        kind === 'custom' && to ? new Date(`${to}T23:59:59`).getTime() : undefined,
      ),
    [ctx.state, kind, from, to],
  );
  const rows = csv.split('\n').map((line) => line.split(','));
  return (
    <Section title="Reports">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Select
          label="Report kind"
          value={kind}
          options={[
            { value: 'daily', label: 'Daily (last 7 days)' },
            { value: 'monthly', label: 'Monthly (last 30 days)' },
            { value: 'custom', label: 'Custom range' },
          ]}
          onChange={setKind}
        />
        {kind === 'custom' && (
          <>
            <TextInput label="From" type="date" value={from} onChange={setFrom} />
            <TextInput label="To" type="date" value={to} onChange={setTo} />
          </>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-[#A8A8A8]">
          <tbody>
            {rows.map((cells, i) => (
              <tr key={i} className={i === 0 || i === rows.length - 1 ? 'font-semibold text-[#F2F2F2]' : 'border-t border-[#2E2E2E]'}>
                {cells.map((c, j) => (
                  <td key={j} className="py-1 pr-3">{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <Btn kind="primary" onClick={() => downloadFile(`vexora-report-${kind}.csv`, csv, 'text/csv')}>
          Download Excel (CSV)
        </Btn>
        <Btn onClick={() => printText(`Vexora ${kind} report`, csv.replace(/,/g, '\t'))}>Print / PDF</Btn>
        <Btn onClick={() => downloadFile('vexora-users.csv', usersCsv(ctx.state), 'text/csv')}>Download users CSV</Btn>
      </div>
      <p className="text-xs text-[#6E6E6E]">CSV opens directly in Excel. Print / PDF uses your printer dialog (choose “Save as PDF”).</p>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Panel shell: header + 21-module nav + content                       */
/* ------------------------------------------------------------------ */

export default function OwnerPanel({
  user,
  onOpenTemplates,
}: {
  user: CurrentUser;
  onOpenTemplates?: () => void;
}) {
  const [state, setState] = useState<OwnerState>(() => loadOwnerState());
  const [moduleId, setModuleId] = useState('dashboard');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const role = roleForEmail(state, user.email);

  const ctx: Ctx = {
    state,
    actor: user.email,
    setState,
    refresh: () => setState(loadOwnerState()),
    notice: (msg) => {
      setError('');
      setNotice(msg);
    },
    fail: (msg) => {
      setNotice('');
      setError(msg);
    },
    onOpenTemplates,
    mutate: (permission, action, fn, opts) => {
      try {
        const next = mutateOwnerState(user.email, permission, action, fn, {
          backup: opts?.backup,
          detail: opts?.detail,
        });
        setState(next);
        setError('');
        if (opts?.notice) setNotice(opts.notice);
        return true;
      } catch (err) {
        setNotice('');
        setError(err instanceof Error ? err.message : 'Something went wrong.');
        return false;
      }
    },
  };

  const renderModule = () => {
    const permission = MODULE_PERMISSION[moduleId] ?? 'dashboard.view';
    if (!can(state, user.email, permission)) {
      const label = OWNER_MODULES.find((m) => m.id === moduleId)?.label ?? moduleId;
      return (
        <Section title={`${label} — locked`}>
          <p className="text-sm text-[#A8A8A8]">
            🔒 Your role{role ? ` (${role})` : ''} does not include the <code>{permission}</code>{' '}
            permission, so this module is locked. Ask the owner (Muhammad Aamir) to change your role in
            Team &amp; Roles.
          </p>
        </Section>
      );
    }
    switch (moduleId) {
      case 'dashboard': return <DashboardModule ctx={ctx} />;
      case 'users': return <UsersModule ctx={ctx} />;
      case 'team': return <TeamModule ctx={ctx} />;
      case 'templates': return <TemplatesModule ctx={ctx} />;
      case 'media': return <MediaModule ctx={ctx} />;
      case 'home': return <HomeModule ctx={ctx} />;
      case 'plans': return <PlansModule ctx={ctx} />;
      case 'payments': return <PaymentsModule ctx={ctx} />;
      case 'limits': return <LimitsModule ctx={ctx} />;
      case 'exports': return <ExportsModule ctx={ctx} />;
      case 'ai': return <AiModule ctx={ctx} />;
      case 'moderation': return <ModerationModule ctx={ctx} />;
      case 'notifications': return <NotificationsModule ctx={ctx} />;
      case 'support': return <SupportModule ctx={ctx} />;
      case 'marketing': return <MarketingModule ctx={ctx} />;
      case 'analytics': return <AnalyticsModule ctx={ctx} />;
      case 'pages': return <PagesModule ctx={ctx} />;
      case 'settings': return <SettingsModule ctx={ctx} />;
      case 'security': return <SecurityModule ctx={ctx} />;
      case 'system': return <SystemModule ctx={ctx} />;
      case 'reports': return <ReportsModule ctx={ctx} />;
      default: return <DashboardModule ctx={ctx} />;
    }
  };

  return (
    <div className="w-full text-[#F2F2F2]" data-testid="owner-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">Owner Panel</h2>
          <p className="mt-1 text-sm text-[#A8A8A8]">
            Owner: Muhammad Aamir · {user.email} ·{' '}
            <span className="font-semibold text-[#00D9D9]">ULTRA Lifetime</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="teal">{role ?? 'no role'}</Badge>
          <Btn kind="small" onClick={() => { ctx.refresh(); setNotice('Owner data refreshed.'); }}>
            Refresh
          </Btn>
        </div>
      </div>

      {error && <p className="mt-3 rounded-lg bg-red-950 px-3 py-2 text-sm text-red-200">{error}</p>}
      {notice && <p className="mt-3 rounded-lg bg-emerald-950 px-3 py-2 text-sm text-emerald-200">{notice}</p>}

      <div className="mt-4 flex max-h-[calc(100vh-220px)] gap-4 overflow-hidden">
        <nav aria-label="Owner modules" className="w-44 shrink-0 space-y-1 overflow-y-auto pr-1">
          {OWNER_MODULES.map((m) => {
            const locked = !can(state, user.email, MODULE_PERMISSION[m.id] ?? 'dashboard.view');
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setModuleId(m.id);
                  setError('');
                  setNotice('');
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${
                  moduleId === m.id
                    ? 'bg-[#00D9D9] font-semibold text-[#062A2A]'
                    : 'text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2]'
                }`}
              >
                {m.label}
                {locked && <span aria-label="locked">🔒</span>}
              </button>
            );
          })}
        </nav>
        <div className="min-w-0 flex-1 overflow-y-auto pr-1">{renderModule()}</div>
      </div>
    </div>
  );
}
