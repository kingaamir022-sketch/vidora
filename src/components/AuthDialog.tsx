import { useEffect, useRef, useState } from 'react';
import {
  activateAccessKey,
  approvePairing,
  cancelPairingRequest,
  completePairingLogin,
  createPairingRequest,
  currentUser,
  getPairingRequest,
  login,
  logout,
  signup,
  syncPlanFromRegistry,
  type CurrentUser,
  type Plan,
} from '../lib/auth';
import OwnerPanel from './OwnerPanel';
import { accountsStore } from '../lib/auth';
import { passkeySupported, readPasskey, registerPasskey, unlockWithPasskey } from '../lib/passkey';
import { useFlag } from '../lib/featureFlags';

/**
 * Account dialog (login/signup + plans + owner), opened from the
 * Dashboard sidebar Sign in / Join Pro slot.
 *
 * v1.0.36 — "nothing invented" alignment
 * (audit/capcut-fix/v136/EVIDENCE-WEB.md §2 and §6):
 * - Login methods are only the evidenced ones. Official help lists
 *   desktop methods as QR code, Facebook, Google, TikTok, and the
 *   live CapCut Web sign-in page (observed signed-in 2026-12-13,
 *   docs/reference/capcut/LIVE-CHECK-2026-12-13.md) shows five
 *   outlined pill buttons in order — Continue with Google, Continue
 *   with email, Continue with TikTok, Continue with Facebook,
 *   Continue with CapCut Mobile (QR icon) — under "Welcome to
 *   CapCut" / "Sign up to unlock all features", footer "By clicking
 *   Continue, you accept our Terms of Service and Privacy Policy."
 *   This picker follows that order and wording, with the standing
 *   name-original rule applied: "Welcome to Vexora" and "Continue
 *   with Vexora Mobile" (not CapCut Mobile). Exact desktop button
 *   order/wording is still NEEDS USER SCREENSHOT of the desktop
 *   Sign in screen (v20–v22 never open it).
 * - REMOVED: Apple and phone sign-in. Official help says CapCut PC
 *   does not support phone number login and CapCut Web does not
 *   support Apple ID; the phone demo code was invented.
 * - Email login/signup stays (user-ordered accounts; "Continue with
 *   email" is web-verified). Social buttons stay honest: they need
 *   a server, so they say so instead of pretending to sign in.
 *   QR stays honest same-PC pairing (cross-device needs a server).
 * - Plans show the official pricing display (capcut.com/pricing,
 *   fetched 2026-12-13): Free $0, Pro $19.99/month, Ultra
 *   $79/month, Team $12.49/month per seat, with the official
 *   feature lines. Display only — there is no payment server, so
 *   Join Pro / Unlock say so and point at the access key. The
 *   owner account's lifetime Ultra (explicit user order) is
 *   unchanged in auth.ts and shown only to the signed-in owner.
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
  // Method picker: null = the method list; picking email or QR opens
  // its form. Social buttons never open a form — they show the
  // honest "needs a server" note.
  const [method, setMethod] = useState<'email' | 'qr' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pairingCode, setPairingCode] = useState('');
  const [pairingNote, setPairingNote] = useState('');
  const [approveCode, setApproveCode] = useState('');
  const [passkeyRecord, setPasskeyRecord] = useState(() => readPasskey());
  const passkeyFlagOn = useFlag('passkey-unlock'); // v1.0.49 feature flag
  const [passkeyOk, setPasskeyOk] = useState(false);
  useEffect(() => { void passkeySupported().then(setPasskeyOk); }, []);
  const [redeemEmail, setRedeemEmail] = useState('');
  const clearMessages = () => {
    setError('');
    setNotice('');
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
    setNotice(`${name} sign-in needs a server — coming soon. For now, use email.`);

  const joinNote = (name: string) =>
    setNotice(`${name} needs a payment server — for now, activate an access key below.`);

  const inputClass =
    'w-full rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] px-3 py-2 text-sm text-[#F2F2F2] outline-none focus:border-[#00D9D9]';
  const primaryClass =
    'w-full rounded-lg bg-[#00D9D9] py-2 text-sm font-semibold text-[#062A2A] hover:brightness-110';
  const ghostClass =
    'rounded-lg border border-[#2E2E2E] px-3 py-2 text-sm text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2]';
  // Outlined pill buttons, as on the live sign-in page
  // (LIVE-CHECK-2026-12-13); colours stay the app's dark theme.
  const methodClass =
    'flex w-full items-center gap-3 rounded-full border border-[#2E2E2E] bg-[#1E1E1E] px-4 py-2.5 text-left text-sm font-medium text-[#F2F2F2] hover:border-[#00D9D9]';
  const backClass = 'text-xs text-[#A8A8A8] underline hover:text-[#F2F2F2]';

  // Live web order (LIVE-CHECK-2026-12-13): Google, email, TikTok,
  // Facebook, then Vexora Mobile (QR). Desktop order NEEDS USER
  // SCREENSHOT.
  const socialButton = (icon: string, label: string) => (
    <button key={label} type="button" className={methodClass} onClick={() => socialNote(label.replace('Continue with ', ''))}>
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2E2E2E] text-sm font-bold">{icon}</span>
      {label}
      <span className="ml-auto rounded bg-[#2E2E2E] px-1.5 py-0.5 text-[10px] font-semibold text-[#A8A8A8]">Coming soon</span>
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-label="Vexora account">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#2E2E2E] bg-[#141414] p-5 text-[#F2F2F2]">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold">{user ? 'Vexora account' : 'Welcome to Vexora'}</h2>
            {!user && <p className="text-xs text-[#A8A8A8]">Sign up to unlock all features</p>}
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
                <PlanCards current={null} onJoin={joinNote} />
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
              </div>
            ) : method === null ? (
              <div className="space-y-2">
                {passkeyFlagOn && passkeyRecord && (
                  <>
                    <button
                      type="button"
                      className={methodClass}
                      onClick={() =>
                        run(async () => {
                          const email = await unlockWithPasskey();
                          accountsStore.setSession(email);
                          const restored = currentUser();
                          if (!restored) throw new Error('Account is PC par nahi mila. Email se login karein.');
                          apply(restored);
                        })
                      }
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2E2E2E] text-sm font-bold">⚿</span>
                      Passkey se kholo ({passkeyRecord.email})
                      <span className="ml-auto rounded bg-[#2E2E2E] px-1.5 py-0.5 text-[10px] font-semibold text-[#A8A8A8]">Is device</span>
                    </button>
                    <p className="px-1 text-[11px] text-[#6E6E6E]">
                      Passkey sirf is device par chalta hai (Windows Hello / fingerprint). Doosre device ke liye email aur password hai.
                    </p>
                  </>
                )}
                {socialButton('G', 'Continue with Google')}
                <button type="button" className={methodClass} onClick={() => { clearMessages(); setMethod('email'); }}>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2E2E2E] text-sm font-bold">✉</span>
                  Continue with email
                </button>
                {socialButton('♪', 'Continue with TikTok')}
                {socialButton('f', 'Continue with Facebook')}
                <button type="button" className={methodClass} onClick={() => { clearMessages(); setMethod('qr'); }}>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2E2E2E] text-sm font-bold">▦</span>
                  {/* Live label is "Continue with CapCut Mobile";
                      name/logo stay original, so Vexora Mobile. The
                      flow behind it is honest same-PC pairing. */}
                  Continue with Vexora Mobile
                  <span className="ml-auto rounded bg-[#2E2E2E] px-1.5 py-0.5 text-[10px] font-semibold text-[#A8A8A8]">Same PC</span>
                </button>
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
                  On this PC, approve this code from a signed-in account and this screen signs in. Signing in from a
                  second device needs a server. The code expires after 10 minutes.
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
            {tab !== 'plans' && (
              <p className="mt-4 text-center text-[11px] text-[#6E6E6E]">
                By clicking Continue, you accept our Terms of Service and Privacy Policy.
              </p>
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

            {passkeyFlagOn && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Passkey (is device)</h3>
              <p className="text-xs text-[#A8A8A8]">
                {passkeyRecord
                  ? `Passkey set hai: ${passkeyRecord.email}. Agli dafa password ke baghair Windows Hello / fingerprint se khulega.`
                  : passkeyOk
                    ? 'Is device par passkey set karein — agli dafa password ke baghair khulega. Email aur password hamesha backup rahega.'
                    : 'Is device par passkey (Windows Hello / fingerprint) available nahi hai. Email aur password hi chalega.'}
              </p>
              {passkeyOk && !passkeyRecord && (
                <button
                  type="button"
                  className={`${ghostClass} w-full`}
                  onClick={() =>
                    run(async () => {
                      setPasskeyRecord(await registerPasskey(user.email));
                      setNotice('Passkey set ho gaya is device par.');
                    })
                  }
                >
                  Passkey set karo
                </button>
              )}
            </div>
            )}

            <PlanCards current={user.plan} onJoin={joinNote} />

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

function PlanCards({ current, onJoin }: { current: Plan | null; onJoin: (name: string) => void }) {
  // Official pricing display (capcut.com/pricing, fetched
  // 2026-12-13; EVIDENCE-WEB.md §6) — names, prices and feature
  // lines as published. Display only: Join Pro / Unlock cannot
  // charge without a payment server and say so via onJoin. Team is
  // a display card only; local accounts hold Free/Pro/Ultra.
  const plans: { id: Plan | 'team'; name: string; price: string; lines: string[]; cta?: string }[] = [
    {
      id: 'free',
      name: 'Free',
      price: '$0',
      lines: ['Start for free with the basics you need to create.', 'Free templates to start fast', 'Basic editing tools'],
    },
    {
      id: 'pro',
      name: 'Pro',
      price: '$19.99/month',
      lines: ['1200 monthly AI credits', 'Access to AI features', 'All premium templates', 'All premium Pro features', '1 TB of space storage'],
      cta: 'Join Pro',
    },
    {
      id: 'ultra',
      name: 'Ultra',
      price: '$79/month',
      lines: ['8645 monthly AI credits', 'Access to AI features', 'All premium templates', 'Everything in Pro, plus exclusive AI features', '1 TB of space storage'],
      cta: 'Unlock',
    },
    {
      id: 'team',
      name: 'Team',
      price: '$12.49/month per seat',
      lines: ['1200 monthly AI credits per seat', 'Access to Pro features for all seats', 'Brand kit', '1 TB of space storage'],
      cta: 'Unlock',
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {plans.map((plan) => (
        <div key={plan.id} className={`rounded-xl border p-3 ${current === plan.id ? 'border-[#00D9D9]' : 'border-[#2E2E2E]'}`}>
          <p className="text-sm font-bold">{plan.name}</p>
          <p className="mt-0.5 text-[11px] font-semibold text-[#00D9D9]">{plan.price}</p>
          {plan.lines.map((line) => (
            <p key={line} className="mt-1 text-[11px] leading-snug text-[#A8A8A8]">
              ✓ {line}
            </p>
          ))}
          {current === plan.id ? (
            <p className="mt-2 text-[11px] font-semibold text-[#00D9D9]">Current plan</p>
          ) : plan.cta ? (
            <button
              type="button"
              onClick={() => onJoin(plan.cta === 'Join Pro' ? 'Join Pro' : `${plan.name} Unlock`)}
              className="mt-2 w-full rounded-lg bg-[#7C3AED] py-1.5 text-xs font-semibold text-white hover:brightness-110"
            >
              {plan.cta}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
