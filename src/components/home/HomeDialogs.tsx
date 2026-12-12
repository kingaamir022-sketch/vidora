import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * Home dialogs (CapCut desktop shots 02/03) — Terms of Service, Manage
 * software updates, plus the honest stand-ins for the slots Vexora has no
 * cloud backend for (sign-in, Pro, video extension). No CapCut branding.
 */

const TEAL = '#00D9D9';
const DARK_TEXT = '#062A2A';

export function HomeModal({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  // v1.0.35 (B13): Esc closes every dismissible home dialog the same
  // way (Note / Invite / Script). The Terms dialog passes no onClose,
  // so Esc cannot skip it.
  useEffect(() => {
    if (!onClose) return undefined;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#2E2E2E] bg-[#242424] p-6 text-[#F2F2F2] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function TealButton({
  children,
  onClick,
  className = '',
  style,
  disabled,
}: {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  onClick: () => void;
  /** v1.0.9: lets one call site shrink the button (narrow template popup). */
  style?: CSSProperties;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg px-5 py-2 text-sm font-semibold ${disabled ? 'cursor-not-allowed opacity-40' : ''} ${className}`}
      style={{ background: TEAL, color: DARK_TEXT, ...style }}
    >
      {children}
    </button>
  );
}

export function GrayButton({
  children,
  onClick,
  className = '',
  style,
}: {
  children: ReactNode;
  className?: string;
  onClick: () => void;
  /** v1.0.9: lets one call site shrink the button (narrow template popup). */
  style?: CSSProperties;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg bg-[#3A3A3A] px-5 py-2 text-sm font-medium text-[#F2F2F2] hover:bg-[#454545] ${className}`}
      style={style}
    >
      {children}
    </button>
  );
}

/** First-run Terms of Service dialog (shot 02). Blocks the home screen until agreed. */
export function TermsDialog({
  onAgree,
  onDisagree,
}: {
  onAgree: () => void;
  onDisagree: () => void;
}) {
  const [openDoc, setOpenDoc] = useState<'terms' | 'privacy' | null>(null);
  return (
    <HomeModal>
      <h2 className="text-lg font-semibold">Terms of Service and Privacy Policy</h2>
      <p className="mt-3 text-sm leading-relaxed text-[#A8A8A8]">
        By clicking &ldquo;Agree and continue,&rdquo; you agree to our{' '}
        <button type="button" onClick={() => setOpenDoc(openDoc === 'terms' ? null : 'terms')} className="text-[#00D9D9] underline">
          Terms of Service
        </button>{' '}
        and acknowledge that you have read our{' '}
        <button type="button" onClick={() => setOpenDoc(openDoc === 'privacy' ? null : 'privacy')} className="text-[#00D9D9] underline">
          Privacy Policy
        </button>{' '}
        to learn how we collect, use, and share your data.
      </p>
      {openDoc === 'terms' && (
        <p className="mt-3 max-h-40 overflow-y-auto rounded-lg bg-[#1E1E1E] p-3 text-xs leading-relaxed text-[#A8A8A8]">
          Terms of Service (summary): Vexora is a video editor that runs on your computer. You own the videos you
          make with it. Pro and Ultra plans unlock Pro content; access keys are bound to the email they were made
          for. Do not use Vexora to break the law or infringe other people&rsquo;s rights. The app is provided as-is;
          keep your own backups of important projects (Spaces → Backup).
        </p>
      )}
      {openDoc === 'privacy' && (
        <p className="mt-3 max-h-40 overflow-y-auto rounded-lg bg-[#1E1E1E] p-3 text-xs leading-relaxed text-[#A8A8A8]">
          Privacy Policy (summary): your projects, media and account stay on this computer. Nothing is uploaded to a
          Vexora server — there is none. If the owner uses a Google Drive grants registry, it holds only a hashed
          email, plan and expiry, never passwords or media.
        </p>
      )}
      <p className="mt-3 text-xs leading-relaxed text-[#6E6E6E]">
        Vexora runs entirely on this computer. Your projects and media are stored locally in this browser and are never
        uploaded anywhere.
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <GrayButton onClick={onDisagree}>Disagree and close</GrayButton>
        <TealButton onClick={onAgree}>Agree and continue</TealButton>
      </div>
    </HomeModal>
  );
}

/**
 * First-run updates notice (CapCut v14, first-run variant) — a NON-MODAL
 * popup pinned to the bottom-right of the screen, shown once right after
 * agreeing to the terms. OK (teal) sits LEFT, Go to Settings (grey)
 * RIGHT, with a × close at the top-right. v1.0.14 (BUG-CF-088): was a
 * centred modal with the buttons reversed and no ×. Updater behaviour
 * is untouched — this only changes where the notice appears.
 */
export function UpdatesDialog({ onOk, onGoToSettings }: { onGoToSettings: () => void; onOk: () => void }) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOk();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onOk]);
  return (
    <div
      role="dialog"
      aria-label="Manage software updates"
      className="fixed right-4 bottom-4 z-50 w-full max-w-md rounded-xl border border-[#2E2E2E] bg-[#242424] p-6 text-[#F2F2F2] shadow-2xl"
    >
      <button
        type="button"
        onClick={onOk}
        aria-label="Close updates notice"
        className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full text-lg text-[#A8A8A8] hover:bg-[#3A3A3A] hover:text-[#F2F2F2]"
      >
        ×
      </button>
      <h2 className="pr-8 text-lg font-semibold">Manage software updates</h2>
      <p className="mt-3 text-sm leading-relaxed text-[#A8A8A8]">
        Automatic updates are on, giving you early access to the latest features. You can change this anytime in
        Settings.
      </p>
      <div className="mt-6 flex items-center justify-between gap-2">
        <TealButton onClick={onOk}>OK</TealButton>
        <GrayButton onClick={onGoToSettings}>Go to Settings</GrayButton>
      </div>
    </div>
  );
}

/** Generic honest note dialog — used for Sign in, Pro, Extend video, AI remove. */
export function NoteDialog({ body, onClose, title }: { body: string; onClose: () => void; title: string }) {
  return (
    <HomeModal onClose={onClose}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-3 text-sm leading-relaxed text-[#A8A8A8]">{body}</p>
      <div className="mt-6 flex justify-end">
        <TealButton onClick={onClose}>OK</TealButton>
      </div>
    </HomeModal>
  );
}

/** Invite friends — copies the live-site link (shot 03 sidebar entry). */
export function InviteDialog({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = 'https://kingaamir022-sketch.github.io/vidora/';
  return (
    <HomeModal onClose={onClose}>
      <h2 className="text-lg font-semibold">Invite friends</h2>
      <p className="mt-3 text-sm leading-relaxed text-[#A8A8A8]">
        Share Vexora with a friend — they can open it in their browser, no install needed.
      </p>
      <div className="mt-4 flex items-center gap-2">
        <input
          readOnly
          value={link}
          aria-label="Vexora link"
          className="min-w-0 flex-1 rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] px-3 py-2 text-sm text-[#F2F2F2]"
          onClick={(e) => e.currentTarget.select()}
        />
        <TealButton
          onClick={() => {
            const done = () => setCopied(true);
            if (navigator.clipboard?.writeText) {
              navigator.clipboard.writeText(link).then(done, done);
            } else {
              done();
            }
          }}
        >
          {copied ? 'Copied' : 'Copy link'}
        </TealButton>
      </div>
      {copied && <p className="mt-2 text-xs text-[#00D9D9]">Link copied — paste it anywhere to share Vexora.</p>}
      <div className="mt-6 flex justify-end">
        <GrayButton onClick={onClose}>Close</GrayButton>
      </div>
    </HomeModal>
  );
}

/** AI edit → script-to-video. One line per scene; creates a real project. */
export function ScriptDialog({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (lines: string[]) => void;
}) {
  const [script, setScript] = useState('');
  const lines = script
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  return (
    <HomeModal onClose={onClose}>
      <h2 className="text-lg font-semibold">AI edit — script to video</h2>
      <p className="mt-3 text-sm leading-relaxed text-[#A8A8A8]">
        Write your script, one scene per line. Vexora builds a project with a captioned text clip for every scene —
        then add your own footage to the slots in the editor.
      </p>
      <textarea
        value={script}
        onChange={(e) => setScript(e.target.value)}
        rows={6}
        placeholder={'A sunny morning on the coast\nThe waves roll in\nTime to shine'}
        aria-label="Video script, one scene per line"
        className="mt-4 w-full resize-none rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] px-3 py-2 text-sm text-[#F2F2F2] placeholder:text-[#6E6E6E] focus:border-[#00D9D9] focus:outline-none"
      />
      <p className="mt-2 text-xs text-[#6E6E6E]">
        {lines.length === 0 ? 'No scenes yet.' : `${lines.length} scene${lines.length === 1 ? '' : 's'} · 3 seconds each`}
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <GrayButton onClick={onClose}>Cancel</GrayButton>
        <TealButton
          disabled={lines.length === 0}
          onClick={() => {
            if (lines.length > 0) onCreate(lines);
          }}
        >
          Create video
        </TealButton>
      </div>
    </HomeModal>
  );
}

/**
 * v1.0.35 (G18): first-run environment check — DESKTOP ONLY (the
 * Dashboard only shows it when the Electron bridge is present).
 * Every row is a real check run in this renderer; nothing is faked.
 */
export function EnvCheckDialog({ onDone }: { onDone: () => void }) {
  const [rows, setRows] = useState<{ label: string; ok: boolean; value: string }[]>([]);
  useEffect(() => {
    const bridge = (window as unknown as { vidoraDesktop?: { platform?: string; getVersion?: () => Promise<string> } }).vidoraDesktop;
    const webgl = (() => {
      try {
        return Boolean(document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl'));
      } catch {
        return false;
      }
    })();
    const base = [
      { label: 'Desktop app', ok: Boolean(bridge?.platform), value: bridge?.platform ? `Detected (${bridge.platform})` : 'Not detected' },
      { label: 'Graphics (WebGL effects)', ok: webgl, value: webgl ? 'Available' : 'Unavailable — 2D effects still work' },
      { label: 'Local storage', ok: typeof localStorage !== 'undefined', value: 'Projects save on this computer' },
    ];
    setRows(base);
    bridge?.getVersion?.()
      .then((v) => setRows((r) => [{ label: 'Vexora version', ok: true, value: v }, ...r]))
      .catch(() => undefined);
    navigator.storage?.estimate?.()
      .then((est) => {
        const quota = est.quota;
        if (quota) {
          setRows((r) => [...r, { label: 'Storage space', ok: true, value: `${Math.round(quota / (1024 * 1024 * 1024))} GB available to the app` }]);
        }
      })
      .catch(() => undefined);
  }, []);
  return (
    <HomeModal onClose={onDone}>
      <h2 className="text-lg font-semibold">Checking your computer</h2>
      <p className="mt-2 text-sm text-[#A8A8A8]">A quick first-run check so editing and export work well here.</p>
      <ul className="mt-4 space-y-2">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-3 rounded-lg bg-[#1E1E1E] px-3 py-2 text-sm">
            <span aria-hidden="true" className={r.ok ? 'text-[#00D9D9]' : 'text-amber-400'}>{r.ok ? '✓' : '!'}</span>
            <span className="flex-1">{r.label}</span>
            <span className="text-xs text-[#A8A8A8]">{r.value}</span>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex justify-end">
        <TealButton onClick={onDone}>Continue</TealButton>
      </div>
    </HomeModal>
  );
}
