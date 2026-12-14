import { useMemo, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { currentUser, logout, type CurrentUser } from '../lib/auth';
import { allTemplates, searchTemplates } from '../lib/templates';
import { loadOwnerState, submitPayment, type PaymentMethod } from '../lib/ownerPanel';
import { MOBILE_AI_TOOLS, MOBILE_TABS, type MobileTab } from '../lib/mobile';
import TemplateThumb from './TemplateThumb';
import AuthDialog from './AuthDialog';
import OwnerPanel from './OwnerPanel';

/**
 * v1.0.43 mobile shell (mobile style, original content):
 * bottom tab bar Home / Templates / Create / Projects / Me, mobile home
 * (New project, AI tools row, projects, templates feed), templates grid,
 * projects list, and Me (same account/login, plans, JazzCash payment,
 * Owner Panel for the owner). Reuses the exact desktop store, auth,
 * templates catalog and owner config — no separate mobile data.
 */
export default function MobileShell() {
  const [tab, setTab] = useState<MobileTab>('Home');
  const [authOpen, setAuthOpen] = useState(false);
  const [user, setUser] = useState<CurrentUser | null>(() => currentUser());
  const [query, setQuery] = useState('');
  const [showOwner, setShowOwner] = useState(false);
  const [payNote, setPayNote] = useState('');
  const projects = useProjectStore((s) => s.projects);
  const createProject = useProjectStore((s) => s.createProject);
  const openProject = useProjectStore((s) => s.openProject);
  const useTemplate = useProjectStore((s) => s.useTemplate);
  const setActiveTab = useProjectStore((s) => s.setActiveTab);

  const ownerState = useMemo(() => loadOwnerState(), [tab, user]);
  const templates = useMemo(
    () => (query.trim() ? searchTemplates(query) : allTemplates()).slice(0, 60),
    [query],
  );
  const featured = useMemo(() => allTemplates().filter((t) => t.featured).slice(0, 12), []);
  const plans = ownerState.plans.filter((p) => p.enabled);
  const accounts = ownerState.paymentAccounts.filter((a) => a.enabled && a.number.trim());

  const newProject = () => createProject('Untitled Project');
  const aiTool = () => {
    createProject('Untitled Project');
    setActiveTab('AI avatar');
  };

  if (showOwner && user?.isOwner) {
    return (
      <div className="flex h-[100dvh] flex-col bg-[#141414] text-[#F2F2F2]">
        <button
          type="button"
          onClick={() => setShowOwner(false)}
          className="m-3 min-h-11 self-start rounded-lg border border-[#3D3D3D] px-4 text-sm"
        >
          ← Back
        </button>
        <div className="min-h-0 flex-1 overflow-auto">
          <OwnerPanel user={user} onOpenTemplates={() => { setShowOwner(false); setTab('Templates'); }} />
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="mobile-shell"
      className="flex h-[100dvh] flex-col bg-[#141414] text-[#F2F2F2]"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <header className="flex items-center justify-between px-4 py-3">
        <span className="text-lg font-bold text-[#00D9D9]">Vexora</span>
        <button
          type="button"
          onClick={() => (user ? setTab('Me') : setAuthOpen(true))}
          className="min-h-11 rounded-full border border-[#3D3D3D] px-4 text-sm"
        >
          {user ? user.email.split('@')[0] : 'Sign in'}
        </button>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {tab === 'Home' && (
          <section aria-label="Mobile home">
            <button
              type="button"
              onClick={newProject}
              className="flex min-h-24 w-full items-center justify-center gap-2 rounded-2xl bg-[#00D9D9] text-xl font-bold text-black"
            >
              ＋ New project
            </button>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="AI tools">
              {MOBILE_AI_TOOLS.map((tool) => (
                <button
                  key={tool}
                  type="button"
                  onClick={aiTool}
                  className="min-h-11 shrink-0 rounded-full border border-[#3D3D3D] px-4 text-sm"
                >
                  ✦ {tool}
                </button>
              ))}
            </div>
            <h2 className="mb-2 mt-5 text-base font-semibold">My projects</h2>
            <div className="grid grid-cols-2 gap-3">
              {projects.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openProject(p)}
                  className="min-h-20 rounded-xl bg-[#1E1E1E] p-3 text-left"
                >
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="text-xs text-[#A8A8A8]">Tap to edit</span>
                </button>
              ))}
            </div>
            <h2 className="mb-2 mt-5 text-base font-semibold">Templates</h2>
            <div className="grid grid-cols-3 gap-2">
              {featured.map((t) => (
                <button key={t.id} type="button" onClick={() => useTemplate(t.id)} className="text-left">
                  <span className="relative block aspect-[9/16] w-full overflow-hidden rounded-lg"><TemplateThumb def={t} className="h-full w-full" /></span>
                  <span className="mt-1 block truncate text-xs">{t.name}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {tab === 'Templates' && (
          <section aria-label="Mobile templates">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for templates"
              aria-label="Search for templates"
              className="min-h-11 w-full rounded-full bg-[#1E1E1E] px-4 text-sm outline-none"
            />
            <div className="mt-3 grid grid-cols-3 gap-2">
              {templates.map((t) => (
                <button key={t.id} type="button" onClick={() => useTemplate(t.id)} className="text-left">
                  <span className="relative block aspect-[9/16] w-full overflow-hidden rounded-lg"><TemplateThumb def={t} className="h-full w-full" /></span>
                  <span className="mt-1 block truncate text-xs">{t.name}</span>
                  <span className="block text-[11px] text-[#00D9D9]">Use template</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {tab === 'Projects' && (
          <section aria-label="Mobile projects">
            <h2 className="mb-3 text-base font-semibold">Projects</h2>
            <div className="flex flex-col gap-2">
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openProject(p)}
                  className="min-h-14 rounded-xl bg-[#1E1E1E] p-3 text-left"
                >
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="text-xs text-[#A8A8A8]">Tap to continue editing</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {tab === 'Me' && (
          <section aria-label="Mobile profile">
            {user ? (
              <>
                <p className="text-base font-semibold">{user.email}</p>
                <p className="mt-1 text-sm text-[#A8A8A8]">
                  Plan: {user.isOwner ? 'ULTRA Lifetime (Owner)' : user.plan}
                </p>
                {user.isOwner && (
                  <button
                    type="button"
                    onClick={() => setShowOwner(true)}
                    className="mt-4 min-h-12 w-full rounded-xl bg-[#00D9D9] font-semibold text-black"
                  >
                    Owner Panel
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { logout(); setUser(null); }}
                  className="mt-3 min-h-12 w-full rounded-xl border border-[#3D3D3D]"
                >
                  Sign out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="min-h-12 w-full rounded-xl bg-[#00D9D9] font-semibold text-black"
              >
                Sign in
              </button>
            )}

            <h2 className="mb-2 mt-6 text-base font-semibold">Plans</h2>
            {plans.map((plan) => (
              <div key={plan.id} className="mb-2 rounded-xl bg-[#1E1E1E] p-3">
                <p className="text-sm font-semibold">
                  {plan.name} — {plan.pricePkr === 0 ? 'Free' : `PKR ${plan.pricePkr}`}
                </p>
                <p className="text-xs text-[#A8A8A8]">{plan.features.join(' · ')}</p>
              </div>
            ))}

            <h2 className="mb-2 mt-6 text-base font-semibold">Pay via Easypaisa/JazzCash/Bank</h2>
            {accounts.map((a) => (
              <p key={a.method} className="mb-1 text-sm">
                {a.method === 'jazzcash' ? 'JazzCash' : a.method === 'easypaisa' ? 'Easypaisa' : 'Bank'}:{' '}
                <strong>{a.number}</strong> ({a.accountName})
              </p>
            ))}
            <MobilePaymentForm
              email={user?.email ?? ''}
              plans={plans.filter((p) => p.pricePkr > 0)}
              methods={accounts.map((a) => a.method)}
              onDone={setPayNote}
            />
            {payNote && <p className="mt-2 text-sm text-[#00D9D9]">{payNote}</p>}
            <p className="mt-6 text-xs text-[#A8A8A8]">
              Native FFmpeg export and offline AI engines are desktop-only; on mobile, export uses the
              built-in web encoder.
            </p>
          </section>
        )}
      </main>

      <nav
        aria-label="Mobile tabs"
        className="flex shrink-0 border-t border-[#2E2E2E] bg-[#101010]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {MOBILE_TABS.map((name) =>
          name === 'Create' ? (
            <button
              key={name}
              type="button"
              aria-label="Create"
              onClick={newProject}
              className="flex min-h-14 flex-1 items-center justify-center"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#00D9D9] text-2xl font-bold text-black">
                ＋
              </span>
            </button>
          ) : (
            <button
              key={name}
              type="button"
              aria-pressed={tab === name}
              onClick={() => setTab(name)}
              className={`min-h-14 flex-1 text-xs ${tab === name ? 'font-bold text-[#00D9D9]' : 'text-[#A8A8A8]'}`}
            >
              {name}
            </button>
          ),
        )}
      </nav>

      {authOpen && (
        <AuthDialog
          initialTab="login"
          onClose={() => setAuthOpen(false)}
          onUserChange={(u) => { setUser(u); setAuthOpen(false); }}
        />
      )}
    </div>
  );
}

function MobilePaymentForm({
  email,
  plans,
  methods,
  onDone,
}: {
  email: string;
  plans: { id: string; name: string; pricePkr: number }[];
  methods: PaymentMethod[];
  onDone: (note: string) => void;
}) {
  const [txnId, setTxnId] = useState('');
  const [planId, setPlanId] = useState(plans[0]?.id ?? '');
  const plan = plans.find((p) => p.id === planId) ?? plans[0];
  if (!plan || methods.length === 0) return null;
  return (
    <form
      className="mt-3 flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!email) { onDone('Pehle sign in karein, phir payment bhejein.'); return; }
        if (!txnId.trim()) { onDone('Transaction ID likhein.'); return; }
        const payment = submitPayment({
          email,
          planId: plan.id,
          amountPkr: plan.pricePkr,
          method: methods[0],
          txnId,
        });
        onDone(`Payment mil gayi (${payment.invoiceNo}). Owner approve karega to plan on ho jayega.`);
        setTxnId('');
      }}
    >
      <select
        aria-label="Plan"
        value={plan.id}
        onChange={(e) => setPlanId(e.target.value)}
        className="min-h-11 rounded-lg bg-[#1E1E1E] px-3 text-sm"
      >
        {plans.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} — PKR {p.pricePkr}
          </option>
        ))}
      </select>
      <input
        value={txnId}
        onChange={(e) => setTxnId(e.target.value)}
        placeholder="Transaction ID"
        aria-label="Transaction ID"
        className="min-h-11 rounded-lg bg-[#1E1E1E] px-3 text-sm outline-none"
      />
      <button type="submit" className="min-h-12 rounded-xl bg-[#00D9D9] font-semibold text-black">
        Submit payment
      </button>
    </form>
  );
}
