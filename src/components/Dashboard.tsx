import { useEffect, useMemo, useRef, useState } from 'react';
import { tileSceneDataUrl } from '../lib/tileScene';
import { useProjectStore } from '../store/projectStore';
import { formatDate } from '../lib/i18n';
import { getAppVersion } from '../lib/updater';
import { AI_CLIPS, withBase } from '../lib/aiLibrary';
import type { VidoraProject } from '../schema/project';
import TemplatesPage from './home/TemplatesPage';
import LibraryPage from './home/LibraryPage';
import SpacesPage from './home/SpacesPage';
import AIStudios, {
  FloatingPromptBar,
  SHOWROOM_DRAMA,
  SHOWROOM_SHORT,
  ShowroomRow,
  type AIStudioView,
} from './home/AIStudios';
import MoreToolsPage, { type MoreToolsTarget } from './home/MoreToolsPage';
import { InviteDialog, NoteDialog, ScriptDialog, TermsDialog, UpdatesDialog } from './home/HomeDialogs';
import AuthDialog from './AuthDialog';
import OwnerPanel from './OwnerPanel';
import { currentUser, hydrateAuthStore, isAuthHydrated, logout, type CurrentUser } from '../lib/auth';

/**
 * Dashboard / home (CapCut v13/v14, Dec 3 2026 — v1.0.14 BUG-CF-077…093).
 * Home is ONE scrollable page (v13 = steady state, #08 = same page
 * scrolled down): a DARK top section first — full-width teal
 * "+ Create project" banner, the 5-tile AI tools row, the
 * "AI-powered creative suite" carousel — then the LIGHT My projects +
 * Vexora Showroom sections below it on scroll. (v1.0.12 rebuilt Home
 * all-light; that was wrong — the dark top is restored here.)
 * Left sidebar stays dark. Templates / Library / Spaces / More tools
 * are sidebar views; the AI studios live under "Create with AI".
 * First run shows the Terms dialog, then the Updates popup (bottom-
 * right, non-modal), then the one-time onboarding splash. No auth, no
 * tour, no theme toggle.
 */

type DashboardView =
  | 'home'
  | 'templates'
  | 'library'
  | 'spaces'
  | 'more-tools'
  | 'video-studio'
  | 'design-studio'
  | 'marketing'
  | 'create-ai'
  | 'owner';

const TEAL = '#00D9D9';

const STUDIO_INITIAL: Record<
  Exclude<DashboardView, 'home' | 'templates' | 'library' | 'spaces' | 'more-tools' | 'owner'>,
  AIStudioView
> = {
  'design-studio': 'design',
  marketing: 'marketing',
  'video-studio': 'video',
  'create-ai': 'create',
};

function projectClips(p: VidoraProject): number {
  return p.tracks.reduce((n, t) => n + t.clips.length, 0);
}
function projectDuration(p: VidoraProject): number {
  return Math.max(0, ...p.tracks.flatMap((t) => t.clips.map((c) => c.start + c.duration)));
}
function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.round(totalSeconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-amber-400 focus-visible:outline-offset-2';

export default function Dashboard({
  updateAvailable,
  onShowUpdates,
}: {
  /** v1.0.13 (BUG-CF-076): version string when the startup check found an update — shows the pill. */
  updateAvailable?: string | null;
  onShowUpdates?: () => void;
}) {
  const [view, setView] = useState<DashboardView>('home');
  const [moreToolsOpen, setMoreToolsOpen] = useState(true);
  const [termsState, setTermsState] = useState<'pending' | 'declined' | 'done'>(() => {
    try {
      return localStorage.getItem('vidora.terms.v1') === '1' ? 'done' : 'pending';
    } catch {
      return 'pending';
    }
  });
  const [showUpdates, setShowUpdates] = useState(false);
  const [note, setNote] = useState<{ body: string; title: string } | null>(null);
  const [authTab, setAuthTab] = useState<'login' | 'signup' | 'plans' | null>(null);
  const [accountUser, setAccountUser] = useState<CurrentUser | null>(() => currentUser());
  // v1.0.31: the saved login is restored before first paint (main.tsx),
  // but if hydration was still running, re-read once it finishes — never
  // show "Sign in" to a user who is actually signed in.
  const [authReady, setAuthReady] = useState(() => isAuthHydrated());
  useEffect(() => {
    if (authReady) return;
    let live = true;
    hydrateAuthStore().then(() => {
      if (!live) return;
      setAccountUser(currentUser());
      setAuthReady(true);
    });
    return () => {
      live = false;
    };
  }, [authReady]);
  const [showInvite, setShowInvite] = useState(false);
  const [showScript, setShowScript] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [pendingDelete, setPendingDelete] = useState<VidoraProject | null>(null);
  // v1.0.14 (BUG-CF-080/082): which Create tab the next AIStudio visit
  // lands on, the prompt the Home prompt bar prefilled, and a nonce so
  // re-entering Create remounts with the new tab/prompt.
  const [aiCreateTab, setAiCreateTab] = useState('agent');
  const [pendingPrompt, setPendingPrompt] = useState('');
  const [aiNavNonce, setAiNavNonce] = useState(0);
  // v1.0.14 (BUG-CF-087): rotating bottom-sidebar promo slot.
  const [promoIndex, setPromoIndex] = useState(0);
  useEffect(() => {
    // v1.0.14 (BUG-CF-165): three cards now rotate (Video Studio /
    // Vexora Voice / Marketing Studio).
    const t = window.setInterval(() => setPromoIndex((i) => (i + 1) % 3), 6000);
    return () => window.clearInterval(t);
  }, []);
  // v1.0.14 (BUG-CF-166): brief app-level loading screen on navigation
  // (CapCut shows "Loading... N%" while a page loads). The percentage
  // climbs in the effect body only — never inside a state updater
  // (StrictMode double-invokes updaters).
  const [loadingPct, setLoadingPct] = useState<number | null>(null);
  const loadingTimer = useRef<number | null>(null);
  useEffect(() => {
    let pct = 0;
    setLoadingPct(0);
    const id = window.setInterval(() => {
      pct += 9;
      if (pct >= 100) {
        window.clearInterval(id);
        setLoadingPct(100);
        if (loadingTimer.current !== null) window.clearTimeout(loadingTimer.current);
        loadingTimer.current = window.setTimeout(() => setLoadingPct(null), 120);
      } else {
        setLoadingPct(pct);
      }
    }, 60);
    return () => {
      window.clearInterval(id);
      if (loadingTimer.current !== null) window.clearTimeout(loadingTimer.current);
    };
  }, [view]);
  // v1.0.14 (BUG-CF-089): Home top-bar version, from the updater bridge
  // (never hardcoded) — the web build falls back to the bundled version.
  const [appVersion, setAppVersion] = useState('');
  useEffect(() => {
    let alive = true;
    getAppVersion().then((v) => {
      if (alive) setAppVersion(v);
    });
    return () => {
      alive = false;
    };
  }, []);
  // v1.0.14 (BUG-CF-091): first-run onboarding splash, shown once.
  const [splashSeen, setSplashSeen] = useState(() => {
    try {
      return localStorage.getItem('vidora.onboarding.v1') === '1';
    } catch {
      return false;
    }
  });
  const suiteRef = useRef<HTMLDivElement>(null);

  const projects = useProjectStore((s) => s.projects);
  const openProject = useProjectStore((s) => s.openProject);
  const createProject = useProjectStore((s) => s.createProject);
  const renameProject = useProjectStore((s) => s.renameProject);
  const duplicateProject = useProjectStore((s) => s.duplicateProject);
  const deleteProject = useProjectStore((s) => s.deleteProject);
  const setSettingsOpen = useProjectStore((s) => s.setSettingsOpen);
  const buildScriptProject = useProjectStore((s) => s.buildScriptProject);
  const recoveredNotice = useProjectStore((s) => s.recoveredNotice);
  const dismissRecovery = useProjectStore((s) => s.dismissRecovery);

  const sorted = useMemo(
    () => [...projects].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [projects],
  );
  const showroomPosters = useMemo(() => AI_CLIPS.slice(0, 12).map((c) => withBase(c.poster)), []);

  const openCreate = (tab: string, prompt?: string) => {
    setAiCreateTab(tab);
    setPendingPrompt(prompt ?? '');
    setAiNavNonce((n) => n + 1);
    setView('create-ai');
  };

  // v1.0.14 (BUG-CF-167): the studio sidebar items must RESET the studio
  // when clicked while already there. AIStudios keeps its own view state,
  // so a plain setView(id) is a no-op and the user stays stuck on a
  // sub-view — Marketing Studio has no left rail, so from there the
  // sidebar "Create with AI" did nothing at all. Bumping aiNavNonce
  // remounts AIStudios at its initial view (the key already includes it).
  const openStudio = (id: DashboardView) => {
    if (id === 'create-ai') { openCreate('agent'); return; }
    setAiNavNonce((n) => n + 1);
    setView(id);
  };

  const openMoreToolsTarget = (target: MoreToolsTarget) => {
    if (target === 'video-studio' || target === 'design-studio' || target === 'marketing') setView(target);
    else if (target === 'create-video') openCreate('video');
    else if (target === 'create-audio') openCreate('audio');
    else openCreate('agent');
  };

  const agreeTerms = () => {
    try {
      localStorage.setItem('vidora.terms.v1', '1');
    } catch {
      /* session-only */
    }
    setTermsState('done');
    try {
      if (localStorage.getItem('vidora.updates.v1') !== '1') setShowUpdates(true);
    } catch {
      setShowUpdates(true);
    }
  };
  const dismissUpdates = () => {
    try {
      localStorage.setItem('vidora.updates.v1', '1');
    } catch {
      /* session-only */
    }
    setShowUpdates(false);
  };
  const dismissSplash = () => {
    try {
      localStorage.setItem('vidora.onboarding.v1', '1');
    } catch {
      /* session-only */
    }
    setSplashSeen(true);
  };
  const showSplash = !splashSeen && termsState === 'done' && !showUpdates;

  const notAvailableNote = (title: string) => ({
    body: `${title} isn’t available in this build yet. Your projects stay on this computer — nothing is uploaded.`,
    title,
  });

  const navItem = (id: DashboardView, label: string, icon: string, onClick?: () => void) => (
    <button
      key={id}
      type="button"
      onClick={() => (onClick ? onClick() : setView(id))}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] ${FOCUS_RING} ${
        view === id ? 'bg-[#242424] font-medium text-[#F2F2F2]' : 'text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2]'
      }`}
    >
      <span className="w-5 text-center text-base">{icon}</span>
      {label}
    </button>
  );

  // v1.0.14 (BUG-CF-079/080): the five v13 AI tiles, in CapCut's order.
  // AI image's orange pill carries an ORIGINAL label ("Vexora Image"),
  // never CapCut's model name. Extend / Enhance / AI remove have no
  // engine in this build, so they open the honest NoteDialog stand-in.
  const aiTiles: { badge?: string; icon: string; onClick: () => void; sub: string; title: string }[] = [
    {
      badge: 'Vexora Image',
      icon: '🖼',
      onClick: () => openCreate('image'),
      sub: 'Turn ideas into imagery',
      title: 'AI image',
    },
    {
      icon: '↔',
      onClick: () => setNote(notAvailableNote('Extend video')),
      sub: 'Seamlessly extend any clip',
      title: 'Extend video',
    },
    {
      icon: '✎',
      onClick: () => setShowScript(true),
      sub: 'Edit clips by describing it',
      title: 'AI edit',
    },
    {
      icon: '✧',
      onClick: () => setNote(notAvailableNote('Enhance quality')),
      sub: 'Get sharper results instantly',
      title: 'Enhance quality',
    },
    {
      icon: '⌫',
      onClick: () => setNote(notAvailableNote('AI remove')),
      sub: 'Remove anything unwanted',
      title: 'AI remove',
    },
  ];

  // v1.0.14 (BUG-CF-081/082): "AI-powered creative suite" carousel.
  // Original art only (gradients + icons); the 4th card is partially
  // cut off at the viewport edge and ">" scrolls the row.
  const suiteCards: { grad: string; icon: string; onClick: () => void; sub: string; title: string }[] = [
    {
      grad: 'linear-gradient(135deg,#0E7490,#164E63)',
      icon: '▶',
      onClick: () => setView('video-studio'),
      sub: 'Create sounds, voiceovers, dubbing, and more',
      title: 'Video Studio',
    },
    {
      grad: 'linear-gradient(135deg,#7C3AED,#312E81)',
      icon: '🖼',
      onClick: () => setView('design-studio'),
      sub: 'Bring your imagination to life in the easiest way',
      title: 'Design Studio',
    },
    {
      grad: 'linear-gradient(135deg,#DB2777,#4C1D95)',
      icon: '📣',
      onClick: () => setView('marketing'),
      sub: 'Create winning ads, scale fast with variants',
      title: 'AI ad maker',
    },
    {
      grad: 'linear-gradient(135deg,#059669,#134E4A)',
      icon: '✂',
      onClick: () => openCreate('video'),
      sub: 'Turn a long video into short clips',
      title: 'Long video to shorts…',
    },
    {
      grad: 'linear-gradient(135deg,#EA580C,#7C2D12)',
      icon: '🔊',
      onClick: () => openCreate('audio'),
      sub: 'Turn text into natural speech',
      title: 'Text to speech',
    },
  ];

  const isStudioView = view === 'video-studio' || view === 'design-studio' || view === 'marketing' || view === 'create-ai';

  if (termsState === 'declined') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0A0A0A] px-6 text-center text-[#F2F2F2]">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Vexora logo" className="h-12 w-12" />
        <h1 className="mt-4 text-2xl font-bold">Vexora is closed</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-[#A8A8A8]">
          You chose not to agree to the Terms of Service and Privacy Policy, so Vexora can&rsquo;t open. Your projects
          stay on this computer — nothing was deleted.
        </p>
        <button
          type="button"
          onClick={() => setTermsState('pending')}
          className="mt-6 rounded-lg px-6 py-2.5 text-sm font-semibold"
          style={{ background: TEAL, color: '#062A2A' }}
        >
          Go back
        </button>
      </div>
    );
  }

  const studio =
    view === 'video-studio' || view === 'design-studio' || view === 'marketing' || view === 'create-ai'
      ? STUDIO_INITIAL[view]
      : null;

  const updateTooltip = updateAvailable
    ? `Update available: v${updateAvailable}\nYour current version: ${appVersion}`
    : `You're up to date\nYour current version: ${appVersion}`;

  return (
    <div className="flex h-screen overflow-hidden bg-[#0A0A0A] text-[#F2F2F2]">
      {/* ---- Left sidebar: v1.0.7 (BUG-CF-042, auto-fit) fluid —
          clamp(232px,22vw,290px): exactly 290px at 1920, 232px at 1024. ---- */}
      <aside className="flex w-[clamp(232px,22vw,290px)] shrink-0 flex-col gap-1 overflow-y-auto border-r border-[#2E2E2E] bg-[#141414] px-3 py-4">
        <div className="mb-2 flex items-center gap-2 px-2">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Vexora logo" className="h-8 w-8" />
          <span className="bg-gradient-to-r from-violet-500 to-cyan-400 bg-clip-text text-xl font-bold text-transparent">
            Vexora
          </span>
        </div>

        <div className="rounded-xl bg-[#1E1E1E] p-3">
          <button
            type="button"
            onClick={() => setAuthTab(accountUser ? 'plans' : 'login')}
            className={`flex w-full items-center gap-3 text-left ${FOCUS_RING} rounded-lg`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2E2E2E] text-lg text-[#A8A8A8]">
              ○
            </span>
            <span className="min-w-0 flex-1 text-[15px]">
              <span className="block truncate">{accountUser ? accountUser.email : authReady ? 'Sign in' : 'Signing you in…'}</span>
              {accountUser?.isOwner && (
                <span className="mt-0.5 inline-block rounded bg-[#00D9D9] px-1.5 py-0.5 text-[10px] font-bold text-[#062A2A]">
                  OWNER
                </span>
              )}
            </span>
          </button>
          {!accountUser?.isOwner && (
            <button
              type="button"
              onClick={() => setAuthTab('login')}
              className={`mt-2 w-full text-left text-xs text-[#A8A8A8] hover:text-[#F2F2F2] ${FOCUS_RING} rounded`}
            >
              Owner? Sign in with the owner account to open Owner tools →
            </button>
          )}
          <button
            type="button"
            onClick={() => setAuthTab('plans')}
            className={`mt-3 w-full rounded-lg py-2 text-sm font-semibold text-[#062A2A] ${FOCUS_RING}`}
            style={{ background: 'linear-gradient(90deg,#F9A8D4 0%,#67E8F9 100%)' }}
          >
            {accountUser ? `${accountUser.plan.toUpperCase()} plan` : 'Join Pro'}
          </button>
          {accountUser && (
            <button
              type="button"
              onClick={() => {
                logout();
                setAccountUser(null);
              }}
              className={`mt-2 w-full rounded-lg border border-[#3D3D3D] py-1.5 text-xs text-[#A8A8A8] hover:text-[#F2F2F2] ${FOCUS_RING}`}
            >
              Sign out
            </button>
          )}
        </div>

        <div className="mt-3">
          {navItem('home', 'Home', '⌂')}
          {navItem('templates', 'Templates', '▦')}
        </div>

        <div className="mx-2 my-3 h-px bg-[#2E2E2E]" />
        <p className="px-3 pb-1 text-xs text-[#6E6E6E]">Create with AI</p>
        {navItem('video-studio', 'Video Studio', '▶', () => openStudio('video-studio'))}
        {navItem('design-studio', 'Design Studio', '✦', () => openStudio('design-studio'))}
        <button
          type="button"
          onClick={() => {
            // v1.0.14 (BUG-CF-092): the header opens the More tools page;
            // the chevron still expands/collapses the children.
            setView('more-tools');
            setMoreToolsOpen((v) => !v);
          }}
          aria-expanded={moreToolsOpen}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2] ${FOCUS_RING} ${
            view === 'more-tools' ? 'bg-[#242424] font-medium text-[#F2F2F2]' : ''
          }`}
        >
          <span className="w-5 text-center text-base">⊞</span>
          More tools
          <span className="ml-auto text-xs">{moreToolsOpen ? '▴' : '▾'}</span>
        </button>
        {moreToolsOpen && (
          <div className="ml-5 border-l border-[#2E2E2E] pl-2">
            {/* v1.0.14 (BUG-CF-083): "Create with AI" had its own view —
                it reused 'video-studio', so both items highlighted and it
                opened Video Studio. It now opens Create ("Create anything
                you imagine"). */}
            {navItem('create-ai', 'Create with AI', '✦', () => openStudio('create-ai'))}
            {navItem('marketing', 'Marketing tools', '◈', () => openStudio('marketing'))}
          </div>
        )}

        <div className="mx-2 my-3 h-px bg-[#2E2E2E]" />
        <p className="px-3 pb-1 text-xs text-[#6E6E6E]">Management</p>
        {/* v1.0.32: Owner tools are visible now — a sidebar "Owner"
            entry (owner only) that opens the Owner Panel. Before this
            the panel lived only inside the login dialog, so the user
            could not find it. */}
        {accountUser?.isOwner && (
          <button
            key="owner"
            type="button"
            onClick={() => setView('owner')}
            data-testid="sidebar-owner-entry"
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] ${FOCUS_RING} ${
              view === 'owner' ? 'bg-[#242424] font-medium text-[#F2F2F2]' : 'text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2]'
            }`}
          >
            <span className="w-5 text-center text-base">★</span>
            Owner
            <span className="ml-auto rounded bg-[#00D9D9] px-1.5 py-0.5 text-[10px] font-bold text-[#062A2A]">OWNER</span>
          </button>
        )}
        {navItem('library', 'Library', '▤')}
        {navItem('spaces', 'Spaces', '☁')}
        {/* v1.0.13 (BUG-CF-076): only when the startup check found an update — click opens Help Center → Updates. */}
        {updateAvailable && onShowUpdates && (
          <button
            type="button"
            onClick={onShowUpdates}
            data-testid="update-available-pill"
            title={`Update v${updateAvailable} is ready — click to install`}
            className={`flex w-full items-center gap-3 rounded-lg bg-[#00D9D9] px-3 py-2.5 text-left text-[15px] font-semibold text-[#062A2A] hover:opacity-90 ${FOCUS_RING}`}
          >
            <span className="w-5 text-center text-base">↓</span>
            Update available
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowInvite(true)}
          className={`mt-3 flex w-full items-center gap-3 rounded-lg border border-[#2E2E2E] px-3 py-2.5 text-left text-[15px] text-[#F2F2F2] hover:bg-[#1E1E1E] ${FOCUS_RING}`}
        >
          <span className="w-5 text-center text-base">➤</span>
          Invite friends
          <span className="ml-auto rounded bg-[#FACC15] px-1.5 py-0.5 text-[10px] font-bold text-[#422006]">New</span>
        </button>

        {/* v1.0.14 (BUG-CF-087): rotating promo slot (thumbnail + text
            card), not a bare button. Card 1 is the #08 "Try Video
            Studio" slot; card 2 is an original "Seed Audio"-equivalent
            ("Vexora Voice"). Rotates every 6 s. */}
        <div className="mt-auto pt-3">
          {promoIndex === 0 ? (
            <button
              type="button"
              onClick={() => setView('video-studio')}
              className={`block w-full rounded-xl p-4 text-left ${FOCUS_RING}`}
              style={{ background: 'linear-gradient(160deg,#0E7490 0%,#083344 100%)' }}
            >
              <span className="mb-2 flex h-16 items-center justify-center rounded-lg bg-black/25 text-3xl">▶</span>
              <span className="block text-base font-bold" style={{ color: '#00D9D9' }}>
                Try Video Studio
              </span>
              <span className="mt-0.5 block text-sm" style={{ color: '#00D9D9' }}>
                Generate 4K videos
              </span>
            </button>
          ) : promoIndex === 1 ? (
            <button
              type="button"
              onClick={() => openCreate('audio')}
              className={`block w-full rounded-xl p-4 text-left ${FOCUS_RING}`}
              style={{ background: 'linear-gradient(160deg,#6D28D9 0%,#2E1065 100%)' }}
            >
              <span className="mb-2 flex h-16 items-center justify-center rounded-lg bg-black/25 text-3xl">♪</span>
              <span className="block text-base font-bold text-violet-200">Try Vexora Voice</span>
              <span className="mt-0.5 block text-sm text-violet-200">New voices. More tones.</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setView('marketing')}
              className={`block w-full rounded-xl p-4 text-left ${FOCUS_RING}`}
              style={{ background: 'linear-gradient(160deg,#B45309 0%,#451A03 100%)' }}
            >
              <span className="mb-2 flex h-16 items-center justify-center rounded-lg bg-black/25 text-3xl">◈</span>
              <span className="block text-base font-bold text-amber-200">Try Marketing Studio</span>
              <span className="mt-0.5 block text-sm text-amber-200">Create ads that sell</span>
            </button>
          )}
        </div>
      </aside>

      {/* ---- Main content: v1.0.7 (BUG-CF-042) padding is px-4 below xl, px-8 at 1280+ (exactly as before at 1920). ---- */}
      <main
        className={
          isStudioView
            ? 'min-w-0 flex-1 overflow-hidden'
            : view === 'home'
              ? 'min-w-0 flex-1 overflow-y-auto bg-[#141414] text-[#F2F2F2]'
              : 'min-w-0 flex-1 overflow-y-auto px-4 py-6 xl:px-8'
        }
      >
        {view !== 'home' && !isStudioView && recoveredNotice && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-[#00D9D9]/50 bg-[#00D9D9]/10 px-4 py-3 text-sm" role="status">
            <span>{recoveredNotice}</span>
            <button type="button" onClick={dismissRecovery} className="rounded-md border border-[#2E2E2E] px-2 py-1 text-xs">
              Dismiss
            </button>
          </div>
        )}
        {view === 'home' && (
          <>
            {/* v1.0.14 (BUG-CF-089): Home top bar — update icon (hover
                tooltip from getAppVersion(), never hardcoded) + window
                controls. Sticky, so it stays put while Home scrolls. */}
            <div className="sticky top-0 z-30 flex h-11 items-center justify-between border-b border-[#2E2E2E] bg-[#141414] px-4 xl:px-8">
              <button
                type="button"
                aria-label="Check for updates"
                title={updateTooltip}
                onClick={() => {
                  if (updateAvailable && onShowUpdates) onShowUpdates();
                  else
                    setNote({
                      body: `You're up to date. Your current version: ${appVersion}.`,
                      title: 'Software updates',
                    });
                }}
                className={`flex h-8 w-8 items-center justify-center rounded-full text-lg text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2] ${FOCUS_RING}`}
              >
                ↻
              </button>
              <div className="flex items-center gap-1 text-lg text-[#A8A8A8]">
                <button type="button" aria-label="Minimise" title="Minimise" className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-[#242424] hover:text-[#F2F2F2]">
                  –
                </button>
                <button type="button" aria-label="Maximise" title="Maximise" className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-[#242424] hover:text-[#F2F2F2]">
                  ▢
                </button>
                <button type="button" aria-label="Close" title="Close" className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-[#242424] hover:text-[#F2F2F2]">
                  ✕
                </button>
              </div>
            </div>

            {/* ---- Dark top: banner + AI tiles + creative suite ---- */}
            <div className="px-4 pt-4 pb-8 xl:px-8">
              {recoveredNotice && (
                <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-[#00D9D9]/50 bg-[#00D9D9]/10 px-4 py-3 text-sm" role="status">
                  <span>{recoveredNotice}</span>
                  <button type="button" onClick={dismissRecovery} className="rounded-md border border-[#2E2E2E] px-2 py-1 text-xs">
                    Dismiss
                  </button>
                </div>
              )}

              {/* v1.0.15 (BUG-CF-174/175/176/177): CapCut Home banner,
                  measured from the v13/v14 videos (72 px of a 336 px
                  frame = 21.4% of the window height) and the full-res
                  v13 crop: one-way light-cyan -> deep-teal gradient,
                  dark-navy badge with a teal "+" (badge 22.8% of the
                  banner height), large bold dark-navy text (cap height
                  ~15% of the banner, gap badge->text ~14%). All sizes
                  scale with the banner height (vh) so the proportion
                  holds at every window size — the old banner was a
                  60 px strip with a plain "+" and 18 px text. */}
              <button
                type="button"
                onClick={() => createProject()}
                className={`flex w-full items-center justify-center rounded-2xl ${FOCUS_RING}`}
                style={{
                  background: 'linear-gradient(90deg,#69E3E2 0%,#39C9CA 100%)',
                  gap: 'calc(21.4vh * 0.144)',
                  height: '21.4vh',
                }}
              >
                <span
                  aria-hidden="true"
                  className="flex items-center justify-center"
                  style={{
                    background: '#0A1C21',
                    borderRadius: 'calc(21.4vh * 0.055)',
                    height: 'calc(21.4vh * 0.228)',
                    width: 'calc(21.4vh * 0.228)',
                  }}
                >
                  <span style={{ color: '#39CBCD', fontSize: 'calc(21.4vh * 0.19)', fontWeight: 700, lineHeight: 1 }}>+</span>
                </span>
                <span style={{ color: '#01626D', fontSize: 'calc(21.4vh * 0.21)', fontWeight: 800, lineHeight: 1.1 }}>Create project</span>
              </button>

              {/* v1.0.14 (BUG-CF-079/080): five AI tiles, v13 order. */}
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {aiTiles.map((t) => (
                  <button
                    key={t.title}
                    type="button"
                    onClick={t.onClick}
                    className={`relative rounded-2xl bg-[#1E1E1E] p-4 text-left ring-1 ring-[#2E2E2E] transition hover:bg-[#242424] hover:ring-[#00D9D9] ${FOCUS_RING}`}
                  >
                    {t.badge && (
                      <span className="absolute top-3 right-3 rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">
                        {t.badge}
                      </span>
                    )}
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2E2E2E] text-xl text-[#F2F2F2]">
                      {t.icon}
                    </span>
                    <span className="mt-3 block text-[15px] font-bold text-white">{t.title}</span>
                    <span className="mt-1 block min-h-10 text-[13px] leading-snug text-[#A8A8A8]">{t.sub}</span>
                  </button>
                ))}
              </div>

              {/* v1.0.14 (BUG-CF-081/082): creative suite carousel. */}
              <h2 className="mt-8 text-xl font-bold">AI-powered creative suite</h2>
              <div className="relative mt-4">
                <div
                  ref={suiteRef}
                  className="flex gap-4 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {suiteCards.map((c) => (
                    <button
                      key={c.title}
                      type="button"
                      onClick={c.onClick}
                      className={`w-64 shrink-0 rounded-2xl p-5 text-left text-white shadow-lg transition hover:brightness-110 sm:w-72 ${FOCUS_RING}`}
                      style={{ background: c.grad }}
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-black/25 text-2xl">{c.icon}</span>
                      <span className="mt-4 block text-lg font-bold">{c.title}</span>
                      <span className="mt-1 block min-h-10 text-sm leading-snug text-white/85">{c.sub}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  aria-label="Scroll creative suite"
                  onClick={() => suiteRef.current?.scrollBy({ behavior: 'smooth', left: 320 })}
                  className="absolute top-1/2 -right-2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-2xl text-gray-700 shadow-lg ring-1 ring-black/5 hover:bg-gray-50"
                >
                  ›
                </button>
              </div>
            </div>

            {/* ---- Light below the fold: My projects + Showroom (#08) ---- */}
            <div className="bg-white px-4 py-6 text-[#111111] xl:px-8">
              <h2 className="text-xl font-bold">My projects</h2>

              {pendingDelete && (
                <div className="mt-4 flex items-center gap-3 rounded-lg border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm" role="alert">
                  <span>
                    Delete &ldquo;{pendingDelete.name}&rdquo;? This can&rsquo;t be undone.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      deleteProject(pendingDelete.id);
                      setPendingDelete(null);
                    }}
                    className="ml-auto rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(null)}
                    className="rounded-lg border border-[#2E2E2E] px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
                <button
                  type="button"
                  onClick={() => createProject()}
                  className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#BDBDBD] text-[#111111] hover:border-[#00D9D9]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-xl text-white">+</span>
                  <span className="text-sm font-medium">Create new project</span>
                </button>
                {sorted.map((p) => (
                  <article key={p.id} className="relative">
                    <button
                      type="button"
                      onClick={() => openProject(p)}
                      aria-label={`Open ${p.name}`}
                      className="relative block aspect-video w-full overflow-hidden rounded-xl text-left"
                    >
                      {/* v1.0.26: scene cover instead of gradient + letter tile. */}
                      <img src={tileSceneDataUrl(p.id, 480, 270)} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
                      <span className="absolute bottom-2 right-2 rounded bg-black/60 px-1.5 py-0.5 text-xs text-white">
                        {formatClock(projectDuration(p))}
                      </span>
                    </button>
                    <div className="mt-2 flex items-start gap-2">
                      <span className="min-w-0 flex-1">
                        {renamingId === p.id ? (
                          <input
                            value={renameValue}
                            autoFocus
                            onChange={(e) => setRenameValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                renameProject(p.id, renameValue);
                                setRenamingId(null);
                              }
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            onBlur={() => {
                              renameProject(p.id, renameValue);
                              setRenamingId(null);
                            }}
                            aria-label="Rename project"
                            className="w-full rounded border border-[#D4D4D4] bg-white px-2 py-1 text-sm text-[#111111]"
                          />
                        ) : (
                          <button type="button" onClick={() => openProject(p)} className="block w-full truncate text-left text-sm font-medium">
                            {p.name}
                          </button>
                        )}
                        <span className="mt-0.5 block text-xs text-[#6E6E6E]">
                          {p.aspectRatio} · {p.fps} fps · {projectClips(p)} clips · updated {formatDate('en', new Date(p.updatedAt))}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(openMenuId === p.id ? null : p.id)}
                        aria-label={`More options for ${p.name}`}
                        aria-haspopup="menu"
                        className="shrink-0 rounded-lg px-2 py-0.5 text-lg leading-none text-[#666666] hover:bg-[#F2F2F2] hover:text-[#111111]"
                      >
                        …
                      </button>
                    </div>
                    {openMenuId === p.id && (
                      <>
                        <button
                          type="button"
                          aria-label="Close menu"
                          className="fixed inset-0 z-10 cursor-default"
                          onClick={() => setOpenMenuId(null)}
                        />
                        <div role="menu" className="absolute right-0 z-20 mt-1 w-40 overflow-hidden rounded-xl border border-[#E5E5E5] bg-white py-1 text-[#111111] shadow-2xl">
                          <button type="button" role="menuitem" onClick={() => { setOpenMenuId(null); openProject(p); }} className="block w-full px-4 py-2 text-left text-sm hover:bg-[#F2F2F2]">
                            Open
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => { setOpenMenuId(null); setRenamingId(p.id); setRenameValue(p.name); }}
                            className="block w-full px-4 py-2 text-left text-sm hover:bg-[#2E2E2E]"
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => { setOpenMenuId(null); duplicateProject(p.id); }}
                            className="block w-full px-4 py-2 text-left text-sm hover:bg-[#2E2E2E]"
                          >
                            Duplicate
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => { setOpenMenuId(null); setPendingDelete(p); }}
                            className="block w-full px-4 py-2 text-left text-sm text-red-400 hover:bg-[#2E2E2E]"
                          >
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </article>
                ))}
              </div>

              {/* v1.0.14 (BUG-CF-086): Showroom as TWO rows (Short films +
                  AI drama), 16:9 cards, creator under title, clip-count
                  badge, ">" chevron — reusing AIStudios' ShowroomRow —
                  plus the floating prompt bar. */}
              <h2 className="mt-10 text-xl font-bold">Vexora Showroom</h2>
              <p className="mt-1 text-sm text-[#6E6E6E]">Original Vexora templates — open one to start editing.</p>
              <ShowroomRow heading="Short films" items={SHOWROOM_SHORT} posters={showroomPosters} />
              <ShowroomRow heading="AI drama" items={SHOWROOM_DRAMA} posters={showroomPosters.slice(4)} />
              <FloatingPromptBar
                placeholder="Describe a video to create…"
                onGenerate={(prompt) => openCreate('video', prompt)}
              />
              {/* v1.0.26: owner credit in the Home footer. */}
              <p className="mt-10 pb-2 text-center text-xs text-[#6E6E6E]">
                Vexora — Create. Cut. Shine. · Owner: Muhammad Aamir
              </p>
            </div>
          </>
        )}

        {view === 'templates' && <TemplatesPage />}
        {view === 'owner' &&
          (accountUser?.isOwner ? (
            <OwnerPanel user={accountUser} onOpenTemplates={() => setView('templates')} />
          ) : (
            <div className="mx-auto max-w-md rounded-xl border border-[#2E2E2E] bg-[#141414] p-6 text-center">
              <h2 className="text-lg font-bold">Owner tools</h2>
              <p className="mt-2 text-sm text-[#A8A8A8]">
                Only the owner account can open this. Sign in with the owner account first.
              </p>
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`mt-4 rounded-lg bg-[#00D9D9] px-5 py-2 text-sm font-semibold text-[#062A2A] ${FOCUS_RING}`}
              >
                Sign in as owner
              </button>
            </div>
          ))}
        {view === 'library' && <LibraryPage onStartCreating={() => setView('video-studio')} />}
        {view === 'spaces' && (
          <SpacesPage
            onProNote={() =>
              setNote({
                body: 'Pro features are included in this build. Nothing is charged.',
                title: 'Vexora Pro',
              })
            }
          />
        )}
        {view === 'more-tools' && (
          <MoreToolsPage onOpen={openMoreToolsTarget} onNote={(title, body) => setNote({ body, title })} />
        )}
        {studio && (
          <div className="h-screen">
            <AIStudios
              key={`${view}:${aiCreateTab}:${aiNavNonce}`}
              initialView={studio}
              initialTab={aiCreateTab}
              initialPrompt={pendingPrompt}
            />
          </div>
        )}
      </main>

      {authTab && (
        <AuthDialog initialTab={authTab} onClose={() => setAuthTab(null)} onUserChange={setAccountUser} />
      )}
      {/* ---- First-run dialogs ---- */}
      {termsState === 'pending' && <TermsDialog onAgree={agreeTerms} onDisagree={() => setTermsState('declined')} />}
      {termsState === 'done' && showUpdates && (
        <UpdatesDialog
          onOk={dismissUpdates}
          onGoToSettings={() => {
            dismissUpdates();
            setSettingsOpen(true);
          }}
        />
      )}
      {/* v1.0.14 (BUG-CF-091): first-run onboarding splash (v14
          frame_001), once only — dimmed Home behind, big teal
          "New project" banner, centred teal text, "Close" pill
          top-left. The Terms dialog stays separate. */}
      {showSplash && (
        <div
          role="dialog"
          aria-label="Welcome to Vexora"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 px-6"
        >
          <button
            type="button"
            onClick={dismissSplash}
            className="absolute top-4 left-4 rounded-full border border-[#3A3A3A] bg-[#242424] px-5 py-2 text-sm font-medium text-[#F2F2F2] hover:bg-[#2E2E2E]"
          >
            Close
          </button>
          <div className="w-full max-w-2xl text-center">
            <p className="text-2xl leading-snug font-semibold" style={{ color: TEAL }}>
              Get started with our professional and AI-powered video editor
            </p>
            <button
              type="button"
              onClick={() => {
                dismissSplash();
                createProject();
              }}
              className="mt-8 w-full rounded-2xl py-5 text-xl font-bold text-[#062A2A]"
              style={{ background: 'linear-gradient(90deg,#00D9D9 0%,#67E8F9 50%,#00D9D9 100%)' }}
            >
              New project
            </button>
          </div>
        </div>
      )}
      {note && <NoteDialog title={note.title} body={note.body} onClose={() => setNote(null)} />}
      {showInvite && <InviteDialog onClose={() => setShowInvite(false)} />}
      {showScript && (
        <ScriptDialog
          onClose={() => setShowScript(false)}
          onCreate={(lines) => {
            setShowScript(false);
            buildScriptProject('Untitled Project', lines.map((line) => ({ duration: 3, imageDataUrl: null, line })), false);
          }}
        />
      )}
      {/* v1.0.14 (BUG-CF-166, CF-173): app-level loading screen on navigation.
          The sidebar stays visible (left offset = sidebar width); the
          overlay sits below the first-run splash (z-40) and modals.
          CF-173 (CapCut v17 f016): the overlay matches the destination —
          CapCut shows a WHITE loading screen for its light pages (Video
          Studio) and dark for its dark AI pages. Vexora's light
          Dashboard views are Video Studio and Design Studio (Inspiration
          is reached inside the studio shell, where the view stays
          video-studio, so it is light too). */}
      {loadingPct !== null && (
        <div
          className={`fixed inset-y-0 right-0 z-30 flex flex-col items-center justify-center gap-4 ${
            view === 'video-studio' || view === 'design-studio' ? 'bg-[#F5F7F8]' : 'bg-[#0A0A0A]'
          }`}
          style={{ left: 'clamp(232px, 22vw, 290px)' }}
          aria-hidden="true"
        >
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" className="h-16 w-16" />
          <span
            className={`text-sm ${
              view === 'video-studio' || view === 'design-studio' ? 'text-[#6E6E6E]' : 'text-[#A8A8A8]'
            }`}
          >
            Loading... {loadingPct}%
          </span>
        </div>
      )}
    </div>
  );
}
