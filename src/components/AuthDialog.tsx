import { useEffect, useRef, useState } from 'react';
import {
  activateAccessKey,
  approvePairing,
  cancelPairingRequest,
  completePairingLogin,
  createPairingRequest,
  currentUser,
  getPairingRequest,
  linkPhoneToAccount,
  login,
  loginWithPhone,
  logout,
  requestPhoneCode,
  signup,
  syncPlanFromRegistry,
  type CurrentUser,
  type Plan,
} from '../lib/auth';
import OwnerPanel from './OwnerPanel';

/**
 * v1.0.25 — account dialog (login/signup + subscription + owner).
 * Opened from the Dashboard sidebar Sign in / Join Pro slot.
 * Accounts are local to this PC; grants travel by signed key or the
 * owner's Drive registry (Drive in place of a server for now).
 *
 * v1.0.32 — CapCut-style login (user order 2026-12-10: "login sab
 * CapCut mein jasy hy wsy hi karna"). The sign-in screen is now a
 * method picker first, like CapCut's login card: social methods in
 * CapCut's order (Google, TikTok, Facebook, Apple), then email,
 * phone, QR code. What works and what honestly does not is labelled
 * in the UI itself — see docs/behavior/P13-CAPCUT-LOGIN-OWNER.md.
 *
 * CapCut evidence note: there is NO dedicated CapCut Desktop login
 * screenshot in docs/reference/capcut (checked 02-home-terms-dialog,
 * 05-templates-grid and the WEB-CHECK files). The only recorded
 * evidence is WEB-CHECK-2026-11-23: a secure login card with
 * "Continue with email". The method order below follows CapCut Web's
 * sign-in order with QR as the desktop tab; that order is ASSUMED,
 * not screenshot-verified (PARITY.md, M-AUTH).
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
  // CapCut-style method picker: null = the method list; picking a
  // method opens its form (email / phone / QR). Social buttons never
  // open a form — they show the honest "coming with server" note.
  const [method, setMethod] = useState<'email' | 'phone' | 'qr' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneCode, setPhoneCode] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [pairingCode, setPairingCode] = useState('');
  const [pairingNote, setPairingNote] = useState('');
  const [approveCode, setApproveCode] = useState('');
  const [linkPhone, setLinkPhone] = useState('');
  const [redeemEmail, setRedeemEmail] = useState('');
  // v1.0.35 (B13/B14): Esc closes; switching tab/method clears any
  // stale error or note from the previous screen.
  const clearMessages = () => {
    setError('');
    setNotice('');
    setDemoCode('');
    setPairingNote('');
  };
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);
  const pairingPoll = useRef<number | null>(null);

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

  // QR screen: make a pairing code when the QR method opens, poll
  // the local store for approval, sign in when it is approved.
  useEffect(() => {
    if (method !== 'qr' || user) return;
    const request = createPairingRequest();
    setPairingCode(request.code);
    setPairingNote('');
    pairingPoll.current = window.setInterval(() => {
      const done = completePairingLogin();
      if (done) {
        if (pairingPoll.current !== null) window.clearInterval(pairingPoll.current);
        apply(done);
        setNotice('Signed in with the pairing code.');
      } else if (!getPairingRequest()) {
        // Expired or cancelled while the screen was open.
        if (pairingPoll.current !== null) window.clearInterval(pairingPoll.current);
        setPairingNote('This pairing code expired. Make a new one.');
        setPairingCode('');
      }
    }, 2000);
    return () => {
      if (pairingPoll.current !== null) window.clearInterval(pairingPoll.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method]);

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

  const socialNote = (name: string) =>
    setNotice(`${name} sign-in needs a server — coming soon. For now, use email or phone.`);

  const inputClass =
    'w-full rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] px-3 py-2 text-sm text-[#F2F2F2] outline-none focus:border-[#00D9D9]';
  const primaryClass =
    'w-full rounded-lg bg-[#00D9D9] py-2 text-sm font-semibold text-[#062A2A] hover:brightness-110';
  const ghostClass =
    'rounded-lg border border-[#2E2E2E] px-3 py-2 text-sm text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2]';
  const methodClass =
    'flex w-full items-center gap-3 rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] px-3 py-2.5 text-left text-sm font-medium text-[#F2F2F2] hover:border-[#00D9D9]';
  const backClass = 'text-xs text-[#A8A8A8] underline hover:text-[#F2F2F2]';

  // CapCut's order: Google, TikTok, Facebook, Apple, then email,
  // phone, QR. (Order ASSUMED — no desktop login screenshot exists;
  // see the header note.)
  const socialMethods: { icon: string; id: string; label: string }[] = [
    { icon: 'G', id: 'google', label: 'Continue with Google' },
    { icon: '♪', id: 'tiktok', label: 'Continue with TikTok' },
    { icon: 'f', id: 'facebook', label: 'Continue with Facebook' },
    { icon: '', id: 'apple', label: 'Continue with Apple' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-label="Vexora account">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#2E2E2E] bg-[#141414] p-5 text-[#F2F2F2]">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold">{user ? 'Vexora account' : 'Log in to Vexora'}</h2>
            <p className="text-xs text-[#A8A8A8]">
              {user
                ? 'Accounts stay on this PC for now (Google Drive is used in place of a server). No password is ever sent anywhere.'
                : 'Pick how to sign in. Your account stays on this PC.'}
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
                  onClick={() => {
                    clearMessages();
                    setTab(t);
                    setMethod(null);
                  }}
                  className={`flex-1 rounded-lg py-2 text-sm font-medium ${tab === t ? 'bg-[#00D9D9] text-[#062A2A]' : 'bg-[#1E1E1E] text-[#A8A8A8]'}`}
                >
                  {t === 'login' ? 'Log in' : t === 'signup' ? 'Sign up' : 'Plans'}
                </button>
              ))}
            </div>
            {tab === 'plans' ? (
              <div className="space-y-4">
                <PlanCards current={null} />
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Have an access key?</h3>
                  <p className="text-xs text-[#A8A8A8]">
                    Enter the email the key was made for. If that account is on this PC, the plan activates now —
                    then log in. No account yet? Sign up first with the same email.
                  </p>
                  <input aria-label="Redeem email" type="email" value={redeemEmail} onChange={(e) => setRedeemEmail(e.target.value)} placeholder="Email" className={inputClass} />
                  <input aria-label="Access key" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder="VIDORA-…" className={inputClass} />
                  <button
                    type="button"
                    className={primaryClass}
                    onClick={() =>
                      run(async () => {
                        await activateAccessKey(redeemEmail, keyInput);
                        setNotice('Plan activated for that email on this PC. Log in to use it.');
                        setTab('login');
                        setMethod('email');
                        setEmail(redeemEmail);
                      })
                    }
                  >
                    Activate key
                  </button>
                  <button
                    type="button"
                    className={`${ghostClass} w-full`}
                    onClick={() => {
                      clearMessages();
                      setTab('signup');
                    }}
                  >
                    Sign up free
                  </button>
                </div>
              </div>
            ) : tab === 'signup' ? (
              <div className="space-y-3">
                <input aria-label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className={inputClass} />
                <input aria-label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (at least 6 characters)" className={inputClass} />
                <button
                  type="button"
                  className={primaryClass}
                  onClick={() => run(async () => apply(await signup(email, password)))}
                >
                  Create account
                </button>
                <p className="text-xs text-[#6E6E6E]">
                  A new account on this PC starts Free. The owner account (kingaamir022@gmail.com) is Ultra for life. After signing up you can link a phone number from your account, and use QR sign-in too.
                </p>
              </div>
            ) : method === null ? (
              <div className="space-y-2">
                {socialMethods.map((m) => (
                  <button key={m.id} type="button" className={methodClass} onClick={() => socialNote(m.label.replace('Continue with ', ''))}>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2E2E2E] text-sm font-bold">{m.icon || '🍎'}</span>
                    {m.label}
                    <span className="ml-auto rounded bg-[#2E2E2E] px-1.5 py-0.5 text-[10px] font-semibold text-[#A8A8A8]">Coming soon</span>
                  </button>
                ))}
                <button type="button" className={methodClass} onClick={() => { clearMessages(); setMethod('email'); }}>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2E2E2E] text-sm font-bold">✉</span>
                  Continue with email
                </button>
                <button type="button" className={methodClass} onClick={() => { clearMessages(); setMethod('phone'); }}>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2E2E2E] text-sm font-bold">☎</span>
                  Continue with phone
                </button>
                <button type="button" className={methodClass} onClick={() => { clearMessages(); setMethod('qr'); }}>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2E2E2E] text-sm font-bold">▦</span>
                  Sign in with QR code
                </button>
                <p className="pt-1 text-xs text-[#6E6E6E]">
                  Google, TikTok, Facebook and Apple sign-in need a server and are coming soon — the buttons say so instead of pretending to work. Email and phone work on this PC now.
                </p>
              </div>
            ) : method === 'email' ? (
              <div className="space-y-3">
                <button type="button" className={backClass} onClick={() => { clearMessages(); setMethod(null); }}>
                  ← All sign-in methods
                </button>
                <input aria-label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className={inputClass} />
                <input aria-label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className={inputClass} />
                <button
                  type="button"
                  className={primaryClass}
                  onClick={() => run(async () => apply(await login(email, password)))}
                >
                  Log in
                </button>
                <p className="text-xs text-[#6E6E6E]">
                  Forgot password? Without a server it cannot be recovered — keep it safe. No account yet? Use the Sign up tab.
                </p>
              </div>
            ) : method === 'phone' ? (
              <div className="space-y-3">
                <button type="button" className={backClass} onClick={() => { clearMessages(); setMethod(null); }}>
                  ← All sign-in methods
                </button>
                <input aria-label="Phone number" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number" className={inputClass} />
                <button
                  type="button"
                  className={primaryClass}
                  onClick={() =>
                    run(async () => {
                      const record = requestPhoneCode(phone);
                      setDemoCode(record.code);
                      setNotice('Demo code shown below — there is no SMS server yet, so the code appears in the app instead of a text message.');
                    })
                  }
                >
                  Send code
                </button>
                {demoCode && (
                  <div className="rounded-lg border border-[#00D9D9]/40 bg-[#1E1E1E] p-3 text-center">
                    <p className="text-xs text-[#A8A8A8]">Demo code — no SMS server yet</p>
                    <p className="mt-1 text-2xl font-bold tracking-[0.3em] text-[#00D9D9]">{demoCode}</p>
                    <p className="mt-1 text-xs text-[#6E6E6E]">Valid for 10 minutes. Enter it below.</p>
                  </div>
                )}
                <input aria-label="Phone code" type="text" inputMode="numeric" value={phoneCode} onChange={(e) => setPhoneCode(e.target.value)} placeholder="6-digit code" className={inputClass} />
                <button
                  type="button"
                  className={primaryClass}
                  onClick={() => run(async () => apply(loginWithPhone(phone, phoneCode)))}
                >
                  Verify &amp; log in
                </button>
                <p className="text-xs text-[#6E6E6E]">
                  Phone sign-in works only for an account that already linked this phone on this PC. New here? Sign up with email first, then link your phone from your account.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  className={backClass}
                  onClick={() => {
                    cancelPairingRequest();
                    setPairingCode('');
                    setMethod(null);
                  }}
                >
                  ← All sign-in methods
                </button>
                {pairingCode ? (
                  <div className="rounded-lg border border-[#00D9D9]/40 bg-[#1E1E1E] p-4 text-center">
                    <p className="text-xs text-[#A8A8A8]">Pairing code — approve it from a signed-in account</p>
                    <p className="mt-2 text-3xl font-bold tracking-[0.2em] text-[#00D9D9]">{pairingCode}</p>
                    <p className="mt-2 text-xs text-[#A8A8A8]">Waiting for approval… this screen signs in by itself once approved.</p>
                    {pairingNote && <p className="mt-2 text-xs text-[#A8A8A8]">{pairingNote}</p>}
                  </div>
                ) : (
                  <p className="text-sm text-[#A8A8A8]">{pairingNote || 'Making a pairing code…'}</p>
                )}
                <p className="text-xs text-[#6E6E6E]">
                  Honest limit: signing in from a second device needs a server, so QR sign-in across devices is coming soon. On this PC, open your account (signed in) and approve this code there — this screen then signs in. The code expires after 10 minutes.
                </p>
                <button
                  type="button"
                  className={`${ghostClass} w-full`}
                  onClick={() => {
                    cancelPairingRequest();
                    const request = createPairingRequest();
                    setPairingCode(request.code);
                    setPairingNote('');
                  }}
                >
                  Make a new code
                </button>
              </div>
            )}
          </>
        )}

        {user && (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#1E1E1E] p-3">
              <p className="text-sm font-medium">
                {user.email}{' '}
                {user.isOwner && (
                  <span className="ml-1 rounded bg-[#00D9D9] px-1.5 py-0.5 text-[10px] font-bold text-[#062A2A]">OWNER</span>
                )}
              </p>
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

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Link a phone number</h3>
              <p className="text-xs text-[#A8A8A8]">Linking a phone lets you sign in with a phone code on this PC.</p>
              <input aria-label="Link phone number" type="tel" value={linkPhone} onChange={(e) => setLinkPhone(e.target.value)} placeholder="Phone number" className={inputClass} />
              <button
                type="button"
                className={`${ghostClass} w-full`}
                onClick={() =>
                  run(async () => {
                    apply(linkPhoneToAccount(user.email, linkPhone));
                    setNotice('Phone linked. You can now sign in with a phone code.');
                  })
                }
              >
                Link phone
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Approve a pairing code</h3>
              <p className="text-xs text-[#A8A8A8]">A QR sign-in screen on this PC shows a code — approve it here and that screen signs in as you.</p>
              <input aria-label="Pairing code to approve" value={approveCode} onChange={(e) => setApproveCode(e.target.value)} placeholder="XXXX-XXXX" className={inputClass} />
              <button
                type="button"
                className={`${ghostClass} w-full`}
                onClick={() =>
                  run(async () => {
                    approvePairing(approveCode, user.email);
                    setNotice('Pairing code approved — the QR screen will sign in.');
                  })
                }
              >
                Approve code
              </button>
            </div>

            {user.isOwner && <OwnerPanel user={user} />}
          </div>
        )}
      </div>
    </div>
  );
}

function PlanCards({ current }: { current: Plan | null }) {
  // v1.0.35 (B15): feature lists + honest price line. There is no
  // payment server in this build, so Pro/Ultra say so instead of
  // inventing a price; they unlock with an access key.
  const plans: { id: Plan; name: string; price: string; lines: string[] }[] = [
    {
      id: 'free',
      name: 'Free',
      price: 'Free forever',
      lines: ['All basic editing tools', 'Templates, effects and captions', 'Preview Pro content', 'Export without Pro content'],
    },
    {
      id: 'pro',
      name: 'Pro',
      price: 'Included in this build · access key',
      lines: ['Everything in Free', 'Export with Pro effects, stickers and transitions', 'Pro templates without limits'],
    },
    {
      id: 'ultra',
      name: 'Ultra',
      price: 'Included in this build · access key',
      lines: ['Everything in Pro', 'Highest plan on this PC', 'Lifetime for the owner account'],
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {plans.map((plan) => (
        <div key={plan.id} className={`rounded-xl border p-3 ${current === plan.id ? 'border-[#00D9D9]' : 'border-[#2E2E2E]'}`}>
          <p className="text-sm font-bold">{plan.name}</p>
          <p className="mt-0.5 text-[11px] font-semibold text-[#00D9D9]">{plan.price}</p>
          {plan.lines.map((line) => (
            <p key={line} className="mt-1 text-[11px] leading-snug text-[#A8A8A8]">
              ✓ {line}
            </p>
          ))}
          {current === plan.id && <p className="mt-2 text-[11px] font-semibold text-[#00D9D9]">Current plan</p>}
        </div>
      ))}
    </div>
  );
}
