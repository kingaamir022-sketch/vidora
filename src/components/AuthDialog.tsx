import { useEffect, useState } from 'react';
import {
  activateAccessKey,
  currentUser,
  generateAccessKey,
  listGrants,
  login,
  logout,
  registryEntryFor,
  registryUrl,
  setRegistryUrl,
  signup,
  syncPlanFromRegistry,
  type CurrentUser,
  type Plan,
} from '../lib/auth';

/**
 * v1.0.25 — account dialog (login/signup + subscription + owner).
 * Opened from the Dashboard sidebar Sign in / Join Pro slot.
 * Accounts are local to this PC; grants travel by signed key or the
 * owner's Drive registry (Drive in place of a server for now).
 */
export default function AuthDialog({
  initialTab,
  onClose,
  onUserChange,
}: {
  initialTab: 'login' | 'signup' | 'plans';
  onClose: () => void;
  onUserChange: (user: CurrentUser | null) => void;
}) {
  const [user, setUser] = useState<CurrentUser | null>(() => currentUser());
  const [tab, setTab] = useState<'login' | 'signup' | 'plans'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [grantEmail, setGrantEmail] = useState('');
  const [grantPlan, setGrantPlan] = useState<Exclude<Plan, 'free'>>('ultra');
  const [grantDays, setGrantDays] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [registryEntry, setRegistryEntry] = useState('');
  const [urlInput, setUrlInput] = useState(() => registryUrl());
  const [grants, setGrants] = useState(() => listGrants());

  useEffect(() => {
    if (!user) return;
    syncPlanFromRegistry(user.email)
      .then((synced) => {
        if (synced) {
          setUser(synced);
          onUserChange(synced);
        }
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const apply = (next: CurrentUser | null) => {
    setUser(next);
    onUserChange(next);
  };

  const run = async (fn: () => Promise<void>) => {
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    }
  };

  const inputClass =
    'w-full rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] px-3 py-2 text-sm text-[#F2F2F2] outline-none focus:border-[#00D9D9]';
  const primaryClass =
    'w-full rounded-lg bg-[#00D9D9] py-2 text-sm font-semibold text-[#062A2A] hover:brightness-110';
  const ghostClass =
    'rounded-lg border border-[#2E2E2E] px-3 py-2 text-sm text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-label="Vexora account">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#2E2E2E] bg-[#141414] p-5 text-[#F2F2F2]">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold">Vexora account</h2>
            <p className="text-xs text-[#A8A8A8]">
              Accounts stay on this PC for now (Google Drive is used in place of a server). No password is ever sent anywhere.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close account dialog" className={ghostClass}>
            ✕
          </button>
        </div>

        {error && <p className="mb-3 rounded-lg bg-red-950 px-3 py-2 text-sm text-red-200">{error}</p>}
        {notice && <p className="mb-3 rounded-lg bg-emerald-950 px-3 py-2 text-sm text-emerald-200">{notice}</p>}

        {!user && (
          <>
            <div className="mb-4 flex gap-2">
              {(['login', 'signup', 'plans'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`flex-1 rounded-lg py-2 text-sm font-medium ${tab === t ? 'bg-[#00D9D9] text-[#062A2A]' : 'bg-[#1E1E1E] text-[#A8A8A8]'}`}
                >
                  {t === 'login' ? 'Log in' : t === 'signup' ? 'Sign up' : 'Plans'}
                </button>
              ))}
            </div>
            {tab !== 'plans' ? (
              <div className="space-y-3">
                <input aria-label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className={inputClass} />
                <input aria-label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className={inputClass} />
                <button
                  type="button"
                  className={primaryClass}
                  onClick={() => run(async () => apply(tab === 'signup' ? await signup(email, password) : await login(email, password)))}
                >
                  {tab === 'signup' ? 'Create account' : 'Log in'}
                </button>
                <p className="text-xs text-[#6E6E6E]">
                  Forgot password? Without a server it cannot be recovered — keep it safe. A new account on this PC starts Free.
                </p>
              </div>
            ) : (
              <PlanCards current="free" />
            )}
          </>
        )}

        {user && (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#1E1E1E] p-3">
              <p className="text-sm font-medium">{user.email}</p>
              <p className="text-xs text-[#A8A8A8]">
                Plan: <span className="font-semibold text-[#00D9D9]">{user.plan.toUpperCase()}</span>
                {user.isOwner ? ' · Owner · Lifetime' : user.planExpiresAt ? ` · until ${new Date(user.planExpiresAt).toLocaleDateString()}` : user.plan !== 'free' ? ' · Lifetime' : ''}
              </p>
              <button
                type="button"
                className={`${ghostClass} mt-2`}
                onClick={() => {
                  logout();
                  apply(null);
                }}
              >
                Log out
              </button>
            </div>

            <PlanCards current={user.plan} />

            {!user.isOwner && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Have an access key?</h3>
                <input aria-label="Access key" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder="VIDORA-…" className={inputClass} />
                <button
                  type="button"
                  className={primaryClass}
                  onClick={() =>
                    run(async () => {
                      apply(await activateAccessKey(user.email, keyInput));
                      setNotice('Plan activated on this PC.');
                    })
                  }
                >
                  Activate key
                </button>
                <button
                  type="button"
                  className={`${ghostClass} w-full`}
                  onClick={() =>
                    run(async () => {
                      const synced = await syncPlanFromRegistry(user.email);
                      if (synced) apply(synced);
                      setNotice('Checked the Drive grants registry.');
                    })
                  }
                >
                  Check Drive grants registry
                </button>
              </div>
            )}

            {user.isOwner && (
              <div className="space-y-3 rounded-xl border border-[#00D9D9]/40 p-3">
                <h3 className="text-sm font-semibold text-[#00D9D9]">Owner panel</h3>
                <p className="-mt-2 text-xs text-[#A8A8A8]">Owner: Muhammad Aamir</p>
                <input aria-label="Grant email" type="email" value={grantEmail} onChange={(e) => setGrantEmail(e.target.value)} placeholder="Email to grant" className={inputClass} />
                <div className="flex gap-2">
                  <select aria-label="Grant plan" value={grantPlan} onChange={(e) => setGrantPlan(e.target.value as Exclude<Plan, 'free'>)} className={inputClass}>
                    <option value="ultra">Ultra</option>
                    <option value="pro">Pro</option>
                  </select>
                  <input aria-label="Grant days" type="number" min="1" value={grantDays} onChange={(e) => setGrantDays(e.target.value)} placeholder="Days (empty = lifetime)" className={inputClass} />
                </div>
                <button
                  type="button"
                  className={primaryClass}
                  onClick={() =>
                    run(async () => {
                      const days = grantDays.trim() ? Number(grantDays) : null;
                      setGeneratedKey(await generateAccessKey(user.email, grantEmail, grantPlan, days));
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
                <div className="space-y-2">
                  <label className="text-xs text-[#A8A8A8]" htmlFor="registry-url">
                    Drive grants registry URL (anyone-with-link JSON file)
                  </label>
                  <input id="registry-url" aria-label="Drive grants registry URL" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} placeholder="https://drive.google.com/…" className={inputClass} />
                  <button
                    type="button"
                    className={`${ghostClass} w-full`}
                    onClick={() => {
                      setRegistryUrl(urlInput);
                      setNotice('Registry URL saved on this PC.');
                    }}
                  >
                    Save registry URL
                  </button>
                </div>
                {grants.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-[#A8A8A8]">Grants made on this PC</h4>
                    <ul className="mt-1 space-y-1 text-xs text-[#A8A8A8]">
                      {grants.map((g, i) => (
                        <li key={i}>
                          {g.email} · {g.plan.toUpperCase()} · {g.days === null ? 'Lifetime' : `${g.days} days`} · {new Date(g.createdAt).toLocaleDateString()}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1 text-xs text-[#6E6E6E]">A grant cannot be revoked on another PC without a server.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function PlanCards({ current }: { current: Plan }) {
  const plans: { id: Plan; name: string; lines: string[] }[] = [
    { id: 'free', name: 'Free', lines: ['All basic editing', 'Preview Pro content', 'Export without Pro content'] },
    { id: 'pro', name: 'Pro', lines: ['Export with Pro effects, stickers and transitions', 'Pro templates'] },
    { id: 'ultra', name: 'Ultra', lines: ['Everything in Pro', 'Highest plan, lifetime for the owner'] },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {plans.map((plan) => (
        <div key={plan.id} className={`rounded-xl border p-3 ${current === plan.id ? 'border-[#00D9D9]' : 'border-[#2E2E2E]'}`}>
          <p className="text-sm font-bold">{plan.name}</p>
          {plan.lines.map((line) => (
            <p key={line} className="mt-1 text-[11px] leading-snug text-[#A8A8A8]">
              {line}
            </p>
          ))}
          {current === plan.id && <p className="mt-2 text-[11px] font-semibold text-[#00D9D9]">Current plan</p>}
        </div>
      ))}
    </div>
  );
}
