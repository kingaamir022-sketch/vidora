import { useState } from 'react';
import {
  generateAccessKey,
  listGrants,
  registryEntryFor,
  registryUrl,
  setRegistryUrl,
  type CurrentUser,
  type Plan,
} from '../lib/auth';

/**
 * v1.0.32 — Owner Panel as a proper view, not a buried dialog section.
 *
 * Until v1.0.31 the owner tools lived only inside the login dialog,
 * visible solely when signed in as owner — the user could not find
 * them ("is mein owner wala tool nhi hy kya"). Now the sidebar has
 * an "Owner" entry (owner only) that opens this panel in the main
 * area, and the same panel still renders inside the account dialog
 * for the signed-in owner, so the old path keeps working.
 *
 * Everything here reuses the auth.ts grant functions — no crypto is
 * re-implemented. Owner: Muhammad Aamir (kingaamir022@gmail.com),
 * lifetime Ultra.
 */
export default function OwnerPanel({
  user,
  onOpenTemplates,
}: {
  user: CurrentUser;
  onOpenTemplates?: () => void;
}) {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [grantEmail, setGrantEmail] = useState('');
  const [grantPlan, setGrantPlan] = useState<Exclude<Plan, 'free'>>('ultra');
  const [grantDays, setGrantDays] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [registryEntry, setRegistryEntry] = useState('');
  const [urlInput, setUrlInput] = useState(() => registryUrl());
  const [grants, setGrants] = useState(() => listGrants());

  const run = async (fn: () => Promise<void>) => {
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (err) {
      // v1.0.35 (B4): a rejected grant/URL never leaves a stale key
      // or a false "saved" note on screen.
      setGeneratedKey('');
      setRegistryEntry('');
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
    <div className="mx-auto w-full max-w-2xl space-y-4 text-[#F2F2F2]" data-testid="owner-panel">
      <div>
        <h2 className="text-xl font-bold">Owner Panel</h2>
        <p className="mt-1 text-sm text-[#A8A8A8]">
          Owner: Muhammad Aamir · {user.email} · Plan: <span className="font-semibold text-[#00D9D9]">ULTRA</span> · Lifetime
        </p>
      </div>

      {error && <p className="rounded-lg bg-red-950 px-3 py-2 text-sm text-red-200">{error}</p>}
      {notice && <p className="rounded-lg bg-emerald-950 px-3 py-2 text-sm text-emerald-200">{notice}</p>}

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
      </div>

      <div className="space-y-2 rounded-xl border border-[#2E2E2E] p-4">
        <label className="text-sm font-semibold" htmlFor="registry-url">
          Drive grants registry URL
        </label>
        <p className="text-xs text-[#A8A8A8]">Anyone-with-link JSON file holding the hashed-email grants.</p>
        <input id="registry-url" aria-label="Drive grants registry URL" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} placeholder="https://drive.google.com/…" className={inputClass} />
        <button
          type="button"
          className={`${ghostClass} w-full`}
          onClick={() =>
            run(async () => {
              setRegistryUrl(urlInput);
              setNotice(urlInput.trim() ? 'Registry URL saved on this PC.' : 'Registry URL cleared.');
            })
          }
        >
          Save registry URL
        </button>
      </div>

      {grants.length > 0 && (
        <div className="rounded-xl border border-[#2E2E2E] p-4">
          <h3 className="text-sm font-semibold">Grants made on this PC</h3>
          <ul className="mt-2 space-y-1 text-sm text-[#A8A8A8]">
            {grants.map((g, i) => (
              <li key={i}>
                {g.email} · {g.plan.toUpperCase()} · {g.days === null ? 'Lifetime' : `${g.days} days`} ·{' '}
                {new Date(g.createdAt).toLocaleDateString()}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-[#6E6E6E]">A grant cannot be revoked on another PC without a server.</p>
        </div>
      )}

      <div className="rounded-xl border border-[#2E2E2E] p-4">
        <h3 className="text-sm font-semibold">Template upload</h3>
        <p className="mt-1 text-xs text-[#A8A8A8]">
          Publish the current project as a template on your owner account (@Muhammad Aamir).
        </p>
        {onOpenTemplates ? (
          <button type="button" className={`${ghostClass} mt-2`} onClick={onOpenTemplates}>
            Open Templates → Owner upload
          </button>
        ) : (
          <p className="mt-2 text-xs text-[#A8A8A8]">Open Templates from the sidebar — the owner upload box is at the top.</p>
        )}
      </div>
    </div>
  );
}
