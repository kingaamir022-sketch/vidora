import { useEffect, useMemo, useRef, useState } from 'react';
import DeferredSceneImg from './DeferredSceneImg';
import { useProjectStore } from '../store/projectStore';
import { formatDate, t } from '../lib/i18n';
import { APP_VERSION, getAppVersion } from '../lib/updater';
import {
  applyCoupon,
  loadOwnerState,
  saveOwnerState,
  submitPayment,
  subscribeOwnerState,
  type OwnerState,
  type PaymentMethod,
} from '../lib/ownerPanel';
import { templateDef } from '../lib/templates';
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
import MarketingToolsPage from './home/MarketingToolsPage';
import { EnvCheckDialog, InviteDialog, NoteDialog, ScriptDialog, TermsDialog, UpdatesDialog } from './home/HomeDialogs';
import HelpCenter from './HelpCenter';
import AuthDialog from './AuthDialog';
import OwnerPanel from './OwnerPanel';
import { currentUser, hydrateAuthStore, isAuthHydrated, logout, type CurrentUser } from '../lib/auth';
import { listVersions, trashDaysLeft, versionDiffSummary, TRASH_RETENTION_DAYS } from '../lib/projectTrash';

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
  Exclude<DashboardView, 'home' | 'templates' | 'library' | 'spaces' | 'more-tools' | 'marketing' | 'owner'>,
  AIStudioView
> = {
  'design-studio': 'design',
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

/* ---- v1.0.42 Owner Panel live config wiring ---- */
/** True when dotted version `a` is older than `b` (force-update gate). */
function versionOlder(a: string, b: string): boolean {
  const pa = a.replace(/^v/i, '').split('.').map((n) => Number(n) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) < (pb[i] ?? 0);
  }
  return false;
}
/** Owner home-section lookup with the alias ids the panel may use. */
function ownerSection(state: OwnerState, aliases: string[]) {
  return state.home.sections.find((s) => aliases.includes(s.id.toLowerCase()));
}
function sectionHidden(state: OwnerState, aliases: string[]): boolean {
  const section = ownerSection(state, aliases);
  return Boolean(section && !section.enabled);
}
function sectionOrder(state: OwnerState, aliases: string[], fallback: number): number {
  const section = ownerSection(state, aliases);
  return section ? section.order : fallback;
}
const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  bank: 'Bank transfer',
  easypaisa: 'Easypaisa',
  jazzcash: 'JazzCash',
};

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
  const [spacesOpen, setSpacesOpen] = useState(false);
  // v1.0.39 (P21): bottom rail promo rotates between two original
  // cards (evidenced rotating slot; copy/art are Vexora's own).
  const [promoIdx, setPromoIdx] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setPromoIdx((i) => (i + 1) % 2), 6000);
    return () => window.clearInterval(id);
  }, []);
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
  // v1.0.42: live Owner Panel config (home banners/sections, settings,
  // notifications, plans, payment accounts) — subscribes so owner
  // changes apply without restarting the app.
  const [ownerState, setOwnerState] = useState<OwnerState>(() => loadOwnerState());
  useEffect(() => subscribeOwnerState(setOwnerState), []);
  const [showPay, setShowPay] = useState(false);
  const [dismissedNotifs, setDismissedNotifs] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vexora.dismissedNotifications.v1') ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const dismissNotif = (id: string) => {
    setDismissedNotifs((prev) => {
      const next = [...prev, id];
      try {
        localStorage.setItem('vexora.dismissedNotifications.v1', JSON.stringify(next));
      } catch { /* session-only */ }
      return next;
    });
  };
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
  const [showTrash, setShowTrash] = useState(false);
  const [historyFor, setHistoryFor] = useState<VidoraProject | null>(null);
  const [pendingPermanent, setPendingPermanent] = useState<string | null>(null);
  // v1.0.14 (BUG-CF-080/082): which Create tab the next AIStudio visit
  // lands on, the prompt the Home prompt bar prefilled, and a nonce so
  // re-entering Create remounts with the new tab/prompt.
  const [aiCreateTab, setAiCreateTab] = useState('agent');
  const [pendingPrompt, setPendingPrompt] = useState('');
  const [aiNavNonce, setAiNavNonce] = useState(0);
  // v1.0.35 (B8): no fake loading overlay — navigation is instant.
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
  const uploadRef = useRef<HTMLInputElement>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [projectQuery, setProjectQuery] = useState('');
  // v1.0.35 (G18/B18): desktop-only environment check runs first,
  // once, before Terms — dialogs are strictly sequential.
  const [envChecked, setEnvChecked] = useState(() => {
    try {
      if (localStorage.getItem('vidora.envcheck.v1') === '1') return true;
    } catch { /* fall through */ }
    return !(window as unknown as { vidoraDesktop?: unknown }).vidoraDesktop;
  });

  const projects = useProjectStore((s) => s.projects);
  const openProject = useProjectStore((s) => s.openProject);
  const createProject = useProjectStore((s) => s.createProject);
  const renameProject = useProjectStore((s) => s.renameProject);
  const duplicateProject = useProjectStore((s) => s.duplicateProject);
  const deleteProject = useProjectStore((s) => s.deleteProject);
  const archiveProject = useProjectStore((s) => s.archiveProject);
  const trash = useProjectStore((s) => s.trash);
  const undoToast = useProjectStore((s) => s.undoToast);
  const undoTrash = useProjectStore((s) => s.undoTrash);
  const dismissUndoToast = useProjectStore((s) => s.dismissUndoToast);
  const restoreProject = useProjectStore((s) => s.restoreProject);
  const permanentlyDeleteProject = useProjectStore((s) => s.permanentlyDeleteProject);
  const restoreProjectVersion = useProjectStore((s) => s.restoreProjectVersion);
  useEffect(() => {
    if (!undoToast) return undefined;
    const t = setTimeout(dismissUndoToast, 10000);
    return () => clearTimeout(t);
  }, [undoToast, dismissUndoToast]);
  const setSettingsOpen = useProjectStore((s) => s.setSettingsOpen);
  const buildScriptProject = useProjectStore((s) => s.buildScriptProject);
  const setAiToolsOverlay = useProjectStore((s) => s.setAiToolsOverlay);
  const setActiveTab = useProjectStore((s) => s.setActiveTab);
  const addMediaFiles = useProjectStore((s) => s.addMediaFiles);
  const settingsOpen = useProjectStore((s) => s.settingsOpen);
  const locale = useProjectStore((s) => s.locale);
  const recoveredNotice = useProjectStore((s) => s.recoveredNotice);
  const dismissRecovery = useProjectStore((s) => s.dismissRecovery);

  const sorted = useMemo(() => {
    const all = [...projects].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    const q = projectQuery.trim().toLowerCase();
    return q ? all.filter((pr) => pr.name.toLowerCase().includes(q)) : all;
  }, [projects, projectQuery]);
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

  // v1.0.35 (B11/G2/G9): Home AI tiles + More-tools translator/
  // dialogue route to the REAL editor tools. A project is opened
  // (the most recent, or a new one) and the matching AI-tools
  // section / AI avatar section is opened on top of it.
  const openInEditor = () => {
    const recent = [...projects].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
    if (recent) openProject(recent);
    else createProject('Untitled Project');
  };
  const openEditorAiTool = (section: string) => {
    openInEditor();
    setAiToolsOverlay(section);
  };
  const openEditorAvatarSection = (label: string) => {
    openInEditor();
    setActiveTab('AI avatar');
    // The avatar panel keeps its section in local state; click its
    // sub-nav entry once it mounts so the user lands on the tool.
    window.setTimeout(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(label));
      btn?.click();
    }, 350);
  };

  const openMoreToolsTarget = (target: MoreToolsTarget) => {
    if (target === 'video-studio' || target === 'design-studio' || target === 'marketing') setView(target);
    else if (target === 'create-video') openCreate('video');
    else if (target === 'create-audio') openCreate('audio');
    else if (target === 'editor-translator') openEditorAvatarSection('Video translator');
    else if (target === 'editor-dialogue') openEditorAvatarSection('AI dialogue');
    else if (target === 'editor-fashion') openEditorAvatarSection('Fashion model');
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
  const modalOpen = Boolean(note) || showInvite || showScript || authTab !== null || showFeedback;
  const showSplash = !splashSeen && termsState === 'done' && !showUpdates && !settingsOpen && !modalOpen;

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

  // v1.0.37 (v21/v22 Home, VIDEOS-2026-12-13.md): SIX AI tiles in
  // CapCut's order — AI video first ("Set ideas into motion"), then
  // AI image / Extend video / AI edit / Enhance quality / AI remove
  // with CapCut's subtitles. The orange pill sits on AI video in
  // CapCut ("HappyWan", their model name); Vexora's pill carries an
  // ORIGINAL label ("Vexora Video") in the same slot, and AI image
  // has no pill. Extend / Enhance / AI remove route to the closest
  // real editor tools (no generative engine in this build).
  const aiTiles: { badge?: string; highlight?: boolean; icon: string; onClick: () => void; sub: string; title: string }[] = [
    {
      badge: 'Vexora Video',
      icon: '▶',
      onClick: () => openCreate('video'),
      sub: 'Set ideas into motion',
      title: 'AI video',
    },
    {
      icon: '🖼',
      onClick: () => openCreate('image'),
      sub: 'Turn ideas into imagery',
      title: 'AI image',
    },
    {
      icon: '↔',
      // Closest real flow: optical-flow slow motion extends a clip's
      // duration in the editor AI tools (no generative extend engine).
      onClick: () => openEditorAiTool('optical-flow'),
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
      highlight: true,
      icon: '✧',
      onClick: () => openEditorAiTool('enhance'),
      sub: 'Get sharper results instantly',
      title: 'Enhance quality',
    },
    {
      icon: '✦',
      onClick: () => openEditorAiTool('background-removal'),
      sub: 'Remove anything unwanted',
      title: 'AI remove',
    },
  ];

  // v1.0.14 (BUG-CF-081/082): "AI-powered creative suite" carousel.
  // Original art only (gradients + icons); the 4th card is partially
  // cut off at the viewport edge and ">" scrolls the row.
  // v1.0.37 (v21/v22): suite order is Video generation / Video
  // Studio / Design Studio / AI ad maker, with CapCut's subtitles
  // (Video generation's names CapCut models — original wording in
  // the same slot; AI ad maker's subtitle is cut off in the frames,
  // so the existing line stays, marked unconfirmed in P19).
  const suiteCards: { grad: string; icon: string; onClick: () => void; seed: string; sub: string; title: string }[] = [
    {
      grad: 'linear-gradient(135deg,#14532D,#052E16)',
      icon: '✦',
      onClick: () => openCreate('video'),
      seed: 'suite-video-generation',
      sub: 'Vexora video models available',
      title: 'Video generation',
    },
    {
      grad: 'linear-gradient(135deg,#0E7490,#164E63)',
      icon: '▶',
      onClick: () => setView('video-studio'),
      seed: 'suite-video-studio',
      sub: 'Create sounds, voiceovers, dubbing, and more.',
      title: 'Video Studio',
    },
    {
      grad: 'linear-gradient(135deg,#7C3AED,#312E81)',
      icon: '🖼',
      onClick: () => setView('design-studio'),
      sub: 'Bring your imagination to life in the easiest way.',
      seed: 'suite-design',
      title: 'Design Studio',
    },
    {
      grad: 'linear-gradient(135deg,#DB2777,#4C1D95)',
      icon: '📣',
      onClick: () => setView('marketing'),
      sub: 'Create winning ads, scale fast with variants',
      seed: 'suite-ads',
      title: 'AI ad maker',
    },
    {
      grad: 'linear-gradient(135deg,#059669,#134E4A)',
      icon: '✂',
      onClick: () => openCreate('video'),
      sub: 'Turn a long video into short clips',
      seed: 'suite-shorts',
      title: 'Long video to shorts',
    },
    {
      grad: 'linear-gradient(135deg,#EA580C,#7C2D12)',
      icon: '🔊',
      onClick: () => openCreate('audio'),
      sub: 'Turn text into natural speech',
      seed: 'suite-tts',
      title: 'Text to speech',
    },
  ];

  const isStudioView = view === 'video-studio' || view === 'design-studio' || view === 'create-ai';

  /* v1.0.42 owner config, derived once per render. */
  const ownerSettings = ownerState.settings;
  const appDisplayName =
    ownerSettings.logoText && ownerSettings.logoText !== 'Vexora'
      ? ownerSettings.logoText
      : ownerSettings.appName && ownerSettings.appName !== 'Vexora'
        ? ownerSettings.appName
        : 'Vexora';
  const homeBanners = ownerState.home.banners
    .filter((b) => b.enabled && b.title.trim())
    .sort((a, b) => a.order - b.order);
  const featuredTemplates = sectionHidden(ownerState, ['featured-templates', 'featured'])
    ? []
    : ownerState.home.featuredTemplateIds.flatMap((id) => {
        const def = templateDef(id);
        if (def) return [{ category: def.category as string, duration: def.duration, id: def.id, name: def.name }];
        const own = ownerState.ownerTemplates.find((t) => t.id === id && !t.hidden);
        return own ? [{ category: own.category, duration: 5, id: own.id, name: own.title }] : [];
      });
  const ownerMedia = sectionHidden(ownerState, ['new-media', 'media', 'owner-media'])
    ? []
    : ownerState.media.filter((m) => !m.hidden);
  const inAppNotifications = ownerState.notifications
    .filter(
      (n) =>
        n.channel === 'in-app' &&
        n.status === 'sent' &&
        (n.sentAt ?? n.scheduledAt) <= Date.now() &&
        (n.audience === 'all' ||
          (accountUser !== null &&
            n.emails.some((e) => e.toLowerCase() === accountUser.email.toLowerCase()))) &&
        !dismissedNotifs.includes(n.id),
    )
    .sort((a, b) => (b.sentAt ?? b.scheduledAt) - (a.sentAt ?? a.scheduledAt))
    .slice(0, 3);
  const hideAiTiles = sectionHidden(ownerState, ['ai-tools', 'ai-tiles', 'tools']);
  const hideSuite = sectionHidden(ownerState, ['suite', 'ai-suite', 'creative-suite']);
  const hideProjects = sectionHidden(ownerState, ['projects', 'my-projects', 'recent-projects']);
  const hideShowroom = sectionHidden(ownerState, ['showroom', 'trending-templates', 'trending']);
  const isOwnerUser = Boolean(accountUser?.isOwner);

  // Maintenance / force-update gates (owner always gets in, and the
  // owner can still sign in from these screens).
  if (!isOwnerUser && (ownerSettings.maintenance || (ownerSettings.forceUpdateMinVersion && versionOlder(APP_VERSION, ownerSettings.forceUpdateMinVersion)))) {
    const maintenance = ownerSettings.maintenance;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0A0A0A] px-6 text-center text-[#F2F2F2]">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Vexora logo" className="h-12 w-12" />
        <h1 className="mt-4 text-2xl font-bold">{maintenance ? `${appDisplayName} is under maintenance` : 'Update required'}</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-[#A8A8A8]">
          {maintenance
            ? 'The owner has turned on maintenance mode. Please try again later — your projects stay on this computer.'
            : `This version (v${APP_VERSION}) is too old. Please update to v${ownerSettings.forceUpdateMinVersion} or newer to keep using ${appDisplayName}.`}
        </p>
        <button
          type="button"
          onClick={() => setAuthTab('login')}
          className="mt-6 rounded-lg px-6 py-2.5 text-sm font-semibold"
          style={{ background: TEAL, color: '#062A2A' }}
        >
          Owner sign in
        </button>
        {authTab && (
          <AuthDialog initialTab={authTab} onClose={() => setAuthTab(null)} onUserChange={setAccountUser} />
        )}
      </div>
    );
  }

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
    view === 'video-studio' || view === 'design-studio' || view === 'create-ai'
      ? STUDIO_INITIAL[view]
      : null;

  const updateTooltip = updateAvailable
    ? `Update available: v${updateAvailable}\nYour current version: ${appVersion}`
    : `You're up to date\nYour current version: ${appVersion}`;

  return (
    <div className="vex-home flex h-screen overflow-hidden bg-[#0A0A0A] text-[#F2F2F2]">
      {/* ---- Left sidebar: v1.0.7 (BUG-CF-042, auto-fit) fluid —
          clamp(232px,22vw,290px): exactly 290px at 1920, 232px at 1024. ---- */}
      <aside className="flex w-[clamp(232px,22vw,290px)] shrink-0 flex-col gap-1 overflow-y-auto border-r border-[#2E2E2E] bg-[#141414] px-3 py-4">
        <div className="mb-2 flex items-center gap-2 px-2">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Vexora logo" className="h-8 w-8" />
          <span
            className="bg-gradient-to-r from-violet-500 to-cyan-400 bg-clip-text text-xl font-bold text-transparent"
            style={
              ownerSettings.primaryColor && ownerSettings.primaryColor !== '#8b5cf6'
                ? { backgroundImage: 'none', color: ownerSettings.primaryColor }
                : undefined
            }
          >
            {appDisplayName}
          </span>
        </div>

        <div className="rounded-xl bg-[#1E1E1E] p-3">
          <button
            type="button"
            onClick={() => setAuthTab(accountUser ? 'plans' : 'login')}
            className={`flex w-full items-center gap-3 text-left ${FOCUS_RING} rounded-lg`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-cyan-400 text-white" aria-hidden="true">
              {accountUser ? (
                <span className="text-sm font-bold">{accountUser.email.charAt(0).toUpperCase()}</span>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
                </svg>
              )}
            </span>
            <span className="min-w-0 flex-1 text-[15px]">
              <span className="block truncate">{accountUser ? accountUser.email : authReady ? t(locale, 'auth.signIn') : 'Signing you in…'}</span>
              {accountUser && (
                <span className="block truncate text-xs text-[#6E6E6E]">
                  ID {[...accountUser.email].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString().padStart(10, '0').slice(0, 10)}
                </span>
              )}
              {accountUser?.isOwner && (
                <span className="mt-0.5 inline-block rounded bg-[#00D9D9] px-1.5 py-0.5 text-[10px] font-bold text-[#062A2A]">
                  OWNER
                </span>
              )}
            </span>
          </button>
          {accountUser && (
            <button
              type="button"
              aria-label="Switch account"
              title="Switch account"
              onClick={() => setAuthTab('login')}
              className={`mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-[#3D3D3D] py-1.5 text-xs text-[#A8A8A8] hover:text-[#F2F2F2] ${FOCUS_RING}`}
            >
              ⇅ Switch account
            </button>
          )}
          <button
            type="button"
            onClick={() => setAuthTab('plans')}
            className={`mt-3 w-full rounded-lg py-2 text-sm font-semibold text-[#062A2A] ${FOCUS_RING}`}
            style={{ background: 'linear-gradient(90deg,#F9A8D4 0%,#67E8F9 100%)' }}
          >
            {accountUser ? `${accountUser.plan.toUpperCase()} plan` : t(locale, 'nav.joinPro')}
          </button>
          {/* v1.0.42: manual PKR payment (Easypaisa/JazzCash/Bank) —
              shows the owner's enabled receiving accounts. */}
          <button
            type="button"
            onClick={() => setShowPay(true)}
            className={`mt-2 w-full rounded-lg border border-[#00D9D9]/50 py-2 text-sm font-semibold text-[#00D9D9] hover:bg-[#00D9D9]/10 ${FOCUS_RING}`}
          >
            Pay via Easypaisa/JazzCash/Bank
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
              {t(locale, 'auth.signOut')}
            </button>
          )}
        </div>

        <div className="mt-3">
          {navItem('home', t(locale, 'nav.home'), '⌂')}
          {navItem('templates', t(locale, 'nav.templates'), '▦')}
        </div>

        <div className="mx-2 my-3 h-px bg-[#2E2E2E]" />
        <p className="px-3 pb-1 text-xs text-[#6E6E6E]">{t(locale, 'nav.createAI')}</p>
        {navItem('video-studio', t(locale, 'nav.videoStudio'), '▶', () => openStudio('video-studio'))}
        {navItem('design-studio', t(locale, 'nav.designStudio'), '✦', () => openStudio('design-studio'))}
        {/* v1.0.35 (B12): header click navigates only; the chevron is
            its own toggle for the children. */}
        <div
          className={`flex w-full items-center rounded-lg text-[15px] text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2] ${
            view === 'more-tools' ? 'bg-[#242424] font-medium text-[#F2F2F2]' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => setView('more-tools')}
            className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2.5 text-left ${FOCUS_RING}`}
          >
            <span className="w-5 text-center text-base">⊞</span>
            {t(locale, 'nav.moreTools')}
          </button>
          <button
            type="button"
            onClick={() => setMoreToolsOpen((v) => !v)}
            aria-expanded={moreToolsOpen}
            aria-label={moreToolsOpen ? 'Collapse More tools' : 'Expand More tools'}
            className={`mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs hover:bg-[#242424] ${FOCUS_RING}`}
          >
            {moreToolsOpen ? '▴' : '▾'}
          </button>
        </div>
        {moreToolsOpen && (
          <div className="ml-5 border-l border-[#2E2E2E] pl-2">
            {/* v1.0.14 (BUG-CF-083): "Create with AI" had its own view —
                it reused 'video-studio', so both items highlighted and it
                opened Video Studio. It now opens Create ("Create anything
                you imagine"). */}
            {navItem('create-ai', t(locale, 'nav.createAI'), '✦', () => openStudio('create-ai'))}
            {navItem('marketing', t(locale, 'nav.marketing'), '◈', () => openStudio('marketing'))}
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
            {t(locale, 'nav.owner')}
            <span className="ml-auto rounded bg-[#00D9D9] px-1.5 py-0.5 text-[10px] font-bold text-[#062A2A]">OWNER</span>
          </button>
        )}
        {navItem('library', t(locale, 'nav.library'), '▤')}
        {/* v1.0.39 (P21): Spaces expands to the user's space, Invite
            member and Create or join (evidenced rail shape). */}
        <div
          className={`flex w-full items-center rounded-lg text-[15px] text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2] ${
            view === 'spaces' ? 'bg-[#242424] font-medium text-[#F2F2F2]' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => setView('spaces')}
            className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2.5 text-left ${FOCUS_RING}`}
          >
            <span className="w-5 text-center text-base">☁</span>
            {t(locale, 'nav.spaces')}
          </button>
          <button
            type="button"
            onClick={() => setSpacesOpen((v) => !v)}
            aria-expanded={spacesOpen}
            aria-label={spacesOpen ? 'Collapse Spaces' : 'Expand Spaces'}
            className={`mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs hover:bg-[#242424] ${FOCUS_RING}`}
          >
            {spacesOpen ? '▴' : '▾'}
          </button>
        </div>
        {spacesOpen && (
          <div className="ml-5 border-l border-[#2E2E2E] pl-2">
            <button type="button" onClick={() => setView('spaces')} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2] ${FOCUS_RING}`}>
              <span className="w-5 text-center">◉</span>
              {accountUser ? `${accountUser.email.split('@')[0]}'s space` : 'My space'}
            </button>
            <button type="button" onClick={() => setShowInvite(true)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2] ${FOCUS_RING}`}>
              <span className="w-5 text-center">➕</span>
              Invite member
            </button>
            <button
              type="button"
              onClick={() =>
                setNote({
                  body: 'Spaces live on this computer in this build. Creating or joining a shared space needs a server — coming soon. Your local space, folders and media work now.',
                  title: 'Create or join',
                })
              }
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2] ${FOCUS_RING}`}
            >
              <span className="w-5 text-center">⊞</span>
              Create or join
            </button>
          </div>
        )}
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
          {t(locale, 'nav.invite')}
        </button>

        <div className="mt-auto pt-3">
          {[
            {
              grad: 'linear-gradient(160deg,#7C3AED 0%,#312E81 100%)',
              icon: '♪',
              onClick: () => openCreate('audio'),
              sub: 'New models. More voices',
              title: 'Vexora Audio',
            },
            {
              grad: 'linear-gradient(160deg,#0E7490 0%,#083344 100%)',
              icon: '✦',
              onClick: () => setView('video-studio'),
              sub: 'For your browser',
              title: 'Vexora plugin',
            },
          ].map((promo, i) =>
            i === promoIdx ? (
              <button
                key={promo.title}
                type="button"
                onClick={promo.onClick}
                aria-label={`${promo.title} — ${promo.sub}`}
                className={`block w-full rounded-xl p-4 text-left ${FOCUS_RING}`}
                style={{ background: promo.grad }}
              >
                <span className="mb-2 flex h-16 items-center justify-center rounded-lg bg-black/25 text-3xl">{promo.icon}</span>
                <span className="block text-base font-bold text-white">{promo.title}</span>
                <span className="mt-0.5 block text-sm text-white/85">{promo.sub}</span>
              </button>
            ) : null,
          )}
          <div className="mt-2 flex justify-center gap-1.5">
            {[0, 1].map((i) => (
              <button
                key={i}
                type="button"
                aria-label={`Promo ${i + 1}`}
                onClick={() => setPromoIdx(i)}
                className={`h-1.5 rounded-full transition-all ${promoIdx === i ? 'w-5 bg-[#00D9D9]' : 'w-1.5 bg-[#3A3A3A]'}`}
              />
            ))}
          </div>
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
              {/* v1.0.35 (B22/B9): upload / feedback / settings-gear
                  top-right like the reference; window Min/Max/Close
                  only when the desktop bridge exposes them (preload
                  `window` bridge, v1.0.35 — no dead buttons on web). */}
              <div className="flex items-center gap-1 text-lg text-[#A8A8A8]">
                <button
                  type="button"
                  aria-label="Help"
                  title="Help"
                  onClick={() => setShowHelp(true)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#242424] hover:text-[#F2F2F2] ${FOCUS_RING}`}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 115 .2c-.7.8-2 1.1-2 2.3" /><circle cx="12" cy="17.5" r="0.5" fill="currentColor" /></svg>
                </button>
                <input
                  ref={uploadRef}
                  type="file"
                  multiple
                  accept="video/*,image/*,audio/*"
                  className="hidden"
                  aria-label="Choose media files to upload"
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      createProject('Untitled Project');
                      void addMediaFiles(files);
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  aria-label="Send feedback"
                  title="Send feedback"
                  onClick={() => setShowFeedback(true)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#242424] hover:text-[#F2F2F2] ${FOCUS_RING}`}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 01-8 8H4l2-3a8 8 0 1115-5z" /></svg>
                </button>
                <button
                  type="button"
                  aria-label="Settings"
                  title="Settings"
                  onClick={() => setSettingsOpen(true)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#242424] hover:text-[#F2F2F2] ${FOCUS_RING}`}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.07-.4.1-.8.1-1.2z" /></svg>
                </button>
                {(() => {
                  const win = (window as unknown as { vidoraDesktop?: { window?: { minimise?: () => void; maximise?: () => void; close?: () => void } } }).vidoraDesktop?.window;
                  if (!win) return null;
                  return (
                    <>
                      <button type="button" aria-label="Minimise" title="Minimise" onClick={() => win.minimise?.()} className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-[#242424] hover:text-[#F2F2F2]">–</button>
                      <button type="button" aria-label="Maximise" title="Maximise" onClick={() => win.maximise?.()} className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-[#242424] hover:text-[#F2F2F2]">▢</button>
                      <button type="button" aria-label="Close" title="Close" onClick={() => win.close?.()} className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-[#242424] hover:text-[#F2F2F2]">✕</button>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* ---- Dark top: banner + AI tiles + creative suite ---- */}
            <div className="flex flex-col px-4 pt-4 pb-8 xl:px-8">
              {recoveredNotice && (
                <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-[#00D9D9]/50 bg-[#00D9D9]/10 px-4 py-3 text-sm" role="status">
                  <span>{recoveredNotice}</span>
                  <button type="button" onClick={dismissRecovery} className="rounded-md border border-[#2E2E2E] px-2 py-1 text-xs">
                    Dismiss
                  </button>
                </div>
              )}

              {/* v1.0.42: owner in-app notifications + home banners. */}
              {inAppNotifications.map((n) => (
                <div key={n.id} className="mb-3 flex items-start justify-between gap-3 rounded-xl border border-[#00D9D9]/50 bg-[#00D9D9]/10 px-4 py-3" role="status" style={{ order: -3 }}>
                  <span className="text-sm">
                    <span className="block font-semibold">{n.title}</span>
                    {n.body && <span className="mt-0.5 block text-[#A8A8A8]">{n.body}</span>}
                  </span>
                  <button type="button" onClick={() => dismissNotif(n.id)} aria-label={`Dismiss notification ${n.title}`} className="shrink-0 rounded-md border border-[#2E2E2E] px-2 py-1 text-xs">
                    Dismiss
                  </button>
                </div>
              ))}
              {homeBanners.map((b) => (
                <div key={b.id} className="mb-3 rounded-xl bg-gradient-to-r from-violet-600/40 to-cyan-500/30 px-5 py-4" style={{ order: -2 }}>
                  <p className="text-lg font-bold">{b.title}</p>
                  {b.subtitle && <p className="mt-0.5 text-sm text-[#D8D8D8]">{b.subtitle}</p>}
                </div>
              ))}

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
                  order: sectionOrder(ownerState, ['create', 'create-project'], 0),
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
                <span style={{ color: '#01626D', fontSize: 'calc(21.4vh * 0.21)', fontWeight: 800, lineHeight: 1.1 }}>{t(locale, 'home.createProject')}</span>
              </button>

              {/* v1.0.37: six AI tiles, v21/v22 order. */}
              {!hideAiTiles && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" style={{ order: sectionOrder(ownerState, ['ai-tools', 'ai-tiles', 'tools'], 1) }}>
                {aiTiles.map((t) => (
                  <button
                    key={t.title}
                    type="button"
                    onClick={t.onClick}
                    className={`relative rounded-2xl p-4 text-left ring-1 transition hover:ring-[#00D9D9] ${FOCUS_RING} ${
                      t.highlight ? 'bg-[#00D9D9]/10 ring-[#00D9D9]' : 'bg-[#1E1E1E] ring-[#2E2E2E] hover:bg-[#242424]'
                    }`}
                  >
                    {t.badge && (
                      <span className="absolute top-3 right-3 rounded-full border border-orange-400 px-2 py-0.5 text-[10px] font-bold text-orange-400">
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
              )}

              {/* v1.0.14 (BUG-CF-081/082): creative suite carousel. */}
              {!hideSuite && (
              <div style={{ order: sectionOrder(ownerState, ['suite', 'ai-suite', 'creative-suite'], 2) }}>
              <h2 className="mt-8 text-xl font-bold">{t(locale, 'home.suite')}</h2>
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
                      className={`w-64 shrink-0 overflow-hidden rounded-2xl bg-[#1E1E1E] text-left shadow-lg ring-1 ring-[#2E2E2E] transition hover:ring-[#00D9D9] sm:w-72 ${FOCUS_RING}`}
                    >
                      {/* v1.0.35 (B23): photo-style scene thumb, title
                          and subtitle below the image. */}
                      <span className="relative block aspect-[16/10] w-full overflow-hidden" style={{ background: c.grad }}>
                        <DeferredSceneImg seed={c.seed} width={576} height={360} className="absolute inset-0 h-full w-full object-cover" />
                        <span className="absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-xl bg-black/45 text-xl text-white">{c.icon}</span>
                      </span>
                      <span className="block p-4">
                        <span className="block text-lg font-bold text-[#F2F2F2]">{c.title}</span>
                        <span className="mt-1 block min-h-10 text-sm leading-snug text-[#A8A8A8]">{c.sub}</span>
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  aria-label="Scroll creative suite back"
                  onClick={() => suiteRef.current?.scrollBy({ behavior: 'smooth', left: -320 })}
                  className="absolute top-1/2 -left-2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-2xl text-gray-700 shadow-lg ring-1 ring-black/5 hover:bg-gray-50"
                >
                  ‹
                </button>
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
              )}

              {/* v1.0.42: owner Featured templates row. */}
              {featuredTemplates.length > 0 && (
                <div style={{ order: sectionOrder(ownerState, ['featured-templates', 'featured'], 3) }}>
                  <h2 className="mt-8 text-xl font-bold">Featured</h2>
                  <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                    {featuredTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setView('templates')}
                        className={`w-44 shrink-0 rounded-2xl bg-[#1E1E1E] p-4 text-left ring-1 ring-[#2E2E2E] transition hover:ring-[#00D9D9] ${FOCUS_RING}`}
                      >
                        <span className="block truncate text-[15px] font-bold text-white">{tpl.name}</span>
                        <span className="mt-1 block text-[13px] text-[#A8A8A8]">{tpl.category} · {tpl.duration}s</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {/* v1.0.42: owner-added media row. */}
              {ownerMedia.length > 0 && (
                <div style={{ order: sectionOrder(ownerState, ['new-media', 'media', 'owner-media'], 4) }}>
                  <h2 className="mt-8 text-xl font-bold">{ownerSection(ownerState, ['new-media', 'media', 'owner-media'])?.title ?? 'New Music & Effects'}</h2>
                  <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                    {ownerMedia.map((m) => (
                      <div key={m.id} className="w-44 shrink-0 rounded-2xl bg-[#1E1E1E] p-4 ring-1 ring-[#2E2E2E]">
                        <p className="truncate text-[15px] font-bold text-white">{m.title}</p>
                        <p className="mt-1 text-[13px] capitalize text-[#A8A8A8]">{m.kind.replace('-', ' ')}{m.premium ? ' · Premium' : ''}{m.featured ? ' · Featured' : ''}</p>
                        {m.url && (
                          <a href={m.url} target="_blank" rel="noreferrer" className="mt-2 block text-[13px] font-semibold text-[#00D9D9]">
                            Open
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ---- Light below the fold: My projects + Showroom (#08) ---- */}
            <div className="flex flex-col bg-white px-4 py-6 text-[#111111] pb-28 xl:px-8">
              {!hideProjects && (
              <div style={{ order: sectionOrder(ownerState, ['projects', 'my-projects', 'recent-projects'], 0) }}>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-bold">{t(locale, 'home.myProjects')}</h2>
                <button
                  type="button"
                  onClick={() => setShowTrash((v) => !v)}
                  aria-expanded={showTrash}
                  className="rounded-full border border-[#E5E5E5] bg-[#F5F6F7] px-3 py-1.5 text-sm font-medium text-[#111111] hover:border-[#00D9D9]"
                >
                  Trash ({trash.length})
                </button>
                <span className="relative ml-auto w-full max-w-xs">
                  <input
                    value={projectQuery}
                    onChange={(e) => setProjectQuery(e.target.value)}
                    placeholder={t(locale, 'home.searchProjects')}
                    aria-label={t(locale, 'home.searchProjects')}
                    className="w-full rounded-full border border-[#E5E5E5] bg-[#F5F6F7] py-2 pr-4 pl-10 text-sm text-[#111111] outline-none placeholder:text-[#6E6E6E] focus:border-[#00D9D9]"
                  />
                  <svg className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#6E6E6E]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
                </span>
              </div>
              {showTrash && (
                <section aria-label="Trash" className="mt-4 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4">
                  <h3 className="text-base font-bold">Trash — delete kiye hue projects</h3>
                  <p className="mt-1 text-sm text-[#6E6E6E]">
                    Delete kiya project yahan {TRASH_RETENTION_DAYS} din rehta hai, Restore se wapas aa jata hai.
                    {TRASH_RETENTION_DAYS} din ke baad khud hamesha ke liye delete ho jata hai. Hamesha ke liye
                    delete sirf yahin se hota hai aur wapas nahi aata.
                  </p>
                  {trash.length === 0 ? (
                    <p className="mt-3 text-sm text-[#6E6E6E]">Trash khaali hai.</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {trash.map((entry) => (
                        <li key={entry.project.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{entry.project.name}</span>
                            <span className="text-xs text-[#6E6E6E]">
                              Delete: {formatDate('en', new Date(entry.deletedAt))} · {trashDaysLeft(entry)} din baqi
                            </span>
                          </span>
                          <button type="button" onClick={() => restoreProject(entry.project.id)} className="rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-semibold text-white">
                            Restore
                          </button>
                          {pendingPermanent === entry.project.id ? (
                            <>
                              <span className="text-xs font-semibold text-red-600">Pakka? Yeh wapas nahi ayega.</span>
                              <button
                                type="button"
                                onClick={() => { permanentlyDeleteProject(entry.project.id); setPendingPermanent(null); }}
                                className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Hamesha ke liye delete
                              </button>
                              <button type="button" onClick={() => setPendingPermanent(null)} className="rounded-lg border border-[#E5E5E5] px-3 py-1.5 text-xs">
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button type="button" onClick={() => setPendingPermanent(entry.project.id)} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-600">
                              Hamesha ke liye delete
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
              {projectQuery.trim() && sorted.length === 0 && (
                <p className="mt-4 text-sm text-[#6E6E6E]">No projects match “{projectQuery.trim()}”.</p>
              )}

              <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
                <button
                  type="button"
                  onClick={() => createProject()}
                  className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#BDBDBD] text-[#111111] hover:border-[#00D9D9]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-xl text-white">+</span>
                  <span className="text-sm font-medium">{t(locale, 'home.createNew')}</span>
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
                      <DeferredSceneImg seed={p.id} width={480} height={270} className="absolute inset-0 h-full w-full object-cover" />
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
                        <div role="menu" className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-xl border border-[#E5E5E5] bg-white py-1 text-[#111111] shadow-2xl">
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
                            onClick={() => { setOpenMenuId(null); setHistoryFor(p); }}
                            className="block w-full px-4 py-2 text-left text-sm hover:bg-[#F2F2F2]"
                          >
                            Version history
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => { setOpenMenuId(null); archiveProject(p.id); }}
                            className="block w-full px-4 py-2 text-left text-sm hover:bg-[#F2F2F2]"
                          >
                            Archive
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => { setOpenMenuId(null); deleteProject(p.id); }}
                            className="block w-full px-4 py-2 text-left text-sm text-red-400 hover:bg-[#2E2E2E]"
                          >
                            Delete (Trash mein jayega)
                          </button>
                        </div>
                      </>
                    )}
                  </article>
                ))}
              </div>
              </div>
              )}

              {/* v1.0.14 (BUG-CF-086): Showroom as TWO rows (Short films +
                  AI drama), 16:9 cards, creator under title, clip-count
                  badge, ">" chevron — reusing AIStudios' ShowroomRow —
                  plus the floating prompt bar. */}
              {!hideShowroom && (
              <div style={{ order: sectionOrder(ownerState, ['showroom', 'trending-templates', 'trending'], 1) }}>
              <h2 className="mt-10 text-xl font-bold">{t(locale, 'home.showroom')}</h2>
              <p className="mt-1 text-sm text-[#6E6E6E]">Original Vexora templates — open one to start editing.</p>
              <ShowroomRow heading="Short films" items={SHOWROOM_SHORT} posters={showroomPosters} />
              <ShowroomRow heading="AI drama" items={SHOWROOM_DRAMA} posters={showroomPosters.slice(4)} />
              <FloatingPromptBar
                sticky={false}
                placeholder="Describe a video to create…"
                onGenerate={(prompt) => openCreate('video', prompt)}
              />
              </div>
              )}
              {/* v1.0.26: owner credit in the Home footer. */}
              <p className="mt-10 pb-2 text-center text-xs text-[#6E6E6E]" style={{ order: 99 }}>
                Vexora — Create. Cut. Shine.{accountUser?.isOwner ? ' · Owner: Muhammad Aamir' : ''}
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
              <h2 className="text-lg font-bold">Sign in</h2>
              <p className="mt-2 text-sm text-[#A8A8A8]">Sign in to continue.</p>
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`mt-4 rounded-lg bg-[#00D9D9] px-5 py-2 text-sm font-semibold text-[#062A2A] ${FOCUS_RING}`}
              >
                Sign in
              </button>
            </div>
          ))}
        {view === 'library' && (
          <LibraryPage
            user={accountUser}
            onSignIn={() => setAuthTab('login')}
            onStartCreating={() => setView('video-studio')}
          />
        )}
        {view === 'spaces' && (
          <SpacesPage
            userName={accountUser ? accountUser.email.split('@')[0] : null}
            onProNote={() =>
              setNote({
                body: 'Join Pro to export projects that use Pro features.',
                title: 'Join Pro',
              })
            }
          />
        )}
        {view === 'more-tools' && (
          <MoreToolsPage onOpen={openMoreToolsTarget} />
        )}
        {view === 'marketing' && (
          <div className="-mx-4 -my-6 xl:-mx-8">
            <MarketingToolsPage
              onOpenTemplates={() => setView('templates')}
              onPricing={() => setAuthTab('plans')}
            />
          </div>
        )}
        {studio && (
          <div className="h-screen">
            <AIStudios
              key={`${view}:${aiCreateTab}:${aiNavNonce}`}
              onBack={() => setView('home')}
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
      {showPay && (
        <PaymentDialog
          ownerState={ownerState}
          userEmail={accountUser?.email ?? ''}
          onClose={() => setShowPay(false)}
        />
      )}
      {/* ---- First-run dialogs: strictly sequential (B18) —
          environment check (desktop) → Terms → updates → splash.
          The updates popup waits while any modal is open so its OK
          is never trapped behind one. ---- */}
      {!envChecked && (
        <EnvCheckDialog
          onDone={() => {
            try {
              localStorage.setItem('vidora.envcheck.v1', '1');
            } catch { /* session-only */ }
            setEnvChecked(true);
          }}
        />
      )}
      {envChecked && termsState === 'pending' && <TermsDialog onAgree={agreeTerms} onDisagree={() => setTermsState('declined')} />}
      {termsState === 'done' && showUpdates && !modalOpen && !settingsOpen && (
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
      {showFeedback && <HelpCenter feedback onClose={() => setShowFeedback(false)} />}
      {showHelp && <HelpCenter onClose={() => setShowHelp(false)} />}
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
      {undoToast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-[95] flex max-w-[92vw] -translate-x-1/2 flex-wrap items-center justify-center gap-3 rounded-xl bg-[#111111] px-4 py-3 text-sm text-white shadow-2xl">
          <span>{undoToast.label}</span>
          <button type="button" onClick={undoTrash} className="rounded-lg bg-[#00D9D9] px-3 py-1.5 text-xs font-bold text-[#111111]">
            Undo
          </button>
          <button type="button" onClick={dismissUndoToast} aria-label="Band karo" className="rounded-lg border border-white/40 px-2 py-1.5 text-xs">
            ✕
          </button>
        </div>
      )}
      {historyFor && (
        <div className="fixed inset-0 z-[96] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Version history">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 text-[#111111]">
            <div className="flex items-center gap-3">
              <h3 className="min-w-0 flex-1 truncate text-lg font-bold">Version history — {historyFor.name}</h3>
              <button type="button" onClick={() => setHistoryFor(null)} aria-label="Band karo" className="rounded-lg border border-[#E5E5E5] px-2 py-1 text-sm">✕</button>
            </div>
            <p className="mt-1 text-sm text-[#6E6E6E]">
              Save par snapshot banta hai (aakhri 20). Purani version Restore karne se woh nayi current
              version ban jati hai — ab wali halat history mein mehfooz rehti hai, kuch mit-ta nahi.
            </p>
            {listVersions(historyFor.id).length === 0 ? (
              <p className="mt-4 text-sm text-[#6E6E6E]">Abhi koi version save nahi hui. Project khol kar edit/save karein, phir yahan nazar ayegi.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {listVersions(historyFor.id).map((v) => (
                  <li key={v.at} className="flex flex-wrap items-center gap-3 rounded-lg border border-[#E5E5E5] px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{new Date(v.at).toLocaleString()}</span>
                      <span className="text-xs text-[#6E6E6E]">{v.clips} clips · {v.tracks} tracks · ab se farq: {versionDiffSummary(v, historyFor)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => { restoreProjectVersion(historyFor.id, v.at); setHistoryFor(null); }}
                      className="rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Restore
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * v1.0.42 manual PKR payment form: pay the owner's enabled receiving
 * account (Easypaisa / JazzCash / Bank transfer), then submit the
 * transaction ID + screenshot for owner approval. Plans, prices,
 * coupons and receiving accounts all come from Owner Panel state.
 */
function PaymentDialog({
  ownerState,
  userEmail,
  onClose,
}: {
  ownerState: OwnerState;
  userEmail: string;
  onClose: () => void;
}) {
  const accounts = ownerState.paymentAccounts.filter((a) => a.enabled && a.number.trim());
  const plans = ownerState.plans.filter((p) => p.enabled && p.pricePkr > 0);
  const [email, setEmail] = useState(userEmail);
  const [planId, setPlanId] = useState(plans[0]?.id ?? '');
  const [method, setMethod] = useState<PaymentMethod>(accounts[0]?.method ?? 'jazzcash');
  const [txnId, setTxnId] = useState('');
  const [screenshot, setScreenshot] = useState<{ dataUrl?: string; name: string } | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [discountPct, setDiscountPct] = useState(0);
  const [couponNote, setCouponNote] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const plan = plans.find((p) => p.id === planId) ?? plans[0];
  const amountPkr = plan ? Math.round(plan.pricePkr * (1 - discountPct / 100)) : 0;
  const inputClass =
    'w-full rounded-lg border border-[#2E2E2E] bg-[#1E1E1E] px-3 py-2 text-sm text-[#F2F2F2] outline-none focus:border-[#00D9D9]';

  const onScreenshot = (file: File | undefined) => {
    if (!file) {
      setScreenshot(null);
      return;
    }
    // Store the image itself only when small (<2MB); bigger files keep
    // just the name so local storage never blows up.
    if (file.size >= 2 * 1024 * 1024) {
      setScreenshot({ name: file.name });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setScreenshot({ dataUrl: String(reader.result), name: file.name });
    reader.onerror = () => setScreenshot({ name: file.name });
    reader.readAsDataURL(file);
  };

  const applyCouponCode = () => {
    setCouponNote('');
    try {
      // Preview on a fresh copy: applyCoupon consumes a use in the
      // draft it is given, and this copy is not saved — the use is
      // only consumed when the payment is actually submitted.
      const { discountPct: pct } = applyCoupon(loadOwnerState(), couponCode);
      setDiscountPct(pct);
      setCouponNote(`Coupon applied: ${pct}% off.`);
    } catch (err) {
      setDiscountPct(0);
      setCouponNote(err instanceof Error ? err.message : 'This coupon code is not valid.');
    }
  };

  const submit = () => {
    setError('');
    if (!email.trim() || !email.includes('@')) return setError('Enter your account email.');
    if (!plan) return setError('No paid plan is available right now.');
    if (accounts.length === 0) return setError('No payment account is enabled right now. Please contact the owner.');
    if (!txnId.trim()) return setError('Enter the transaction ID from your payment receipt.');
    try {
      // Re-validate the coupon at submit time before recording.
      if (discountPct > 0 && couponCode.trim()) applyCoupon(loadOwnerState(), couponCode);
      const payment = submitPayment({
        amountPkr,
        email: email.trim(),
        method,
        planId: plan.id,
        screenshotDataUrl: screenshot?.dataUrl,
        screenshotName: screenshot?.name,
        txnId: txnId.trim(),
      });
      if (discountPct > 0 && couponCode.trim()) {
        // Consume one coupon use now that the payment is recorded.
        const fresh = loadOwnerState();
        try {
          applyCoupon(fresh, couponCode);
          saveOwnerState(fresh, email.trim(), 'coupon.apply', couponCode.trim().toUpperCase());
        } catch { /* payment already recorded; coupon note is best-effort */ }
      }
      setDone(
        `Payment submitted — pending approval. Invoice ${payment.invoiceNo}. The owner will verify your transaction ID${screenshot ? ' and screenshot' : ''} and activate your ${plan.name} plan.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment could not be submitted.');
    }
    return undefined;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-label="Pay via Easypaisa/JazzCash/Bank">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#2E2E2E] bg-[#141414] p-5 text-[#F2F2F2]">
        <div className="mb-3 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold">Pay via Easypaisa/JazzCash/Bank</h2>
            <p className="text-xs text-[#A8A8A8]">Send the plan amount, then submit your transaction ID and screenshot for approval.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close payment form" className="rounded-lg border border-[#2E2E2E] px-3 py-2 text-sm text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2]">
            ✕
          </button>
        </div>

        {done ? (
          <>
            <p className="rounded-lg bg-emerald-950 px-3 py-2 text-sm text-emerald-200" role="status">{done}</p>
            <button type="button" onClick={onClose} className="mt-4 w-full rounded-lg bg-[#00D9D9] py-2 text-sm font-semibold text-[#062A2A]">
              Done
            </button>
          </>
        ) : (
          <div className="space-y-3">
            {error && <p className="rounded-lg bg-red-950 px-3 py-2 text-sm text-red-200">{error}</p>}
            <div className="rounded-xl bg-[#1E1E1E] p-3">
              <p className="text-sm font-semibold">Send payment to</p>
              {accounts.length === 0 ? (
                <p className="mt-1 text-xs text-[#A8A8A8]">No receiving account is enabled yet. Please contact the owner.</p>
              ) : (
                accounts.map((a) => (
                  <p key={a.method} className="mt-1 text-sm text-[#D8D8D8]">
                    {PAYMENT_METHOD_LABEL[a.method]}: <span className="font-bold text-[#00D9D9]">{a.number}</span>
                    {a.accountName ? ` — ${a.accountName}` : ''}
                  </p>
                ))
              )}
            </div>
            <label className="block text-xs text-[#A8A8A8]">
              Plan
              <select aria-label="Plan" value={plan?.id ?? ''} onChange={(e) => setPlanId(e.target.value)} className={`${inputClass} mt-1`}>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — PKR {p.pricePkr.toLocaleString()}
                  </option>
                ))}
              </select>
            </label>
            {plan && plan.features.length > 0 && (
              <p className="text-[11px] leading-snug text-[#A8A8A8]">{plan.features.join(' · ')}</p>
            )}
            <label className="block text-xs text-[#A8A8A8]">
              Payment method
              <select aria-label="Payment method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={`${inputClass} mt-1`}>
                {accounts.map((a) => (
                  <option key={a.method} value={a.method}>
                    {PAYMENT_METHOD_LABEL[a.method]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-[#A8A8A8]">
              Your account email
              <input aria-label="Your account email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className={`${inputClass} mt-1`} />
            </label>
            <label className="block text-xs text-[#A8A8A8]">
              Transaction ID
              <input aria-label="Transaction ID" value={txnId} onChange={(e) => setTxnId(e.target.value)} placeholder="e.g. 12345678901" className={`${inputClass} mt-1`} />
            </label>
            <label className="block text-xs text-[#A8A8A8]">
              Payment screenshot
              <input
                aria-label="Payment screenshot"
                type="file"
                accept="image/*"
                onChange={(e) => onScreenshot(e.target.files?.[0])}
                className={`${inputClass} mt-1`}
              />
            </label>
            {screenshot && (
              <p className="text-[11px] text-[#A8A8A8]">
                {screenshot.name}
                {screenshot.dataUrl ? '' : ' (over 2MB — only the file name is saved; keep the screenshot ready)'}
              </p>
            )}
            <div className="flex gap-2">
              <input aria-label="Coupon code" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="Coupon code" className={inputClass} />
              <button type="button" onClick={applyCouponCode} className="shrink-0 rounded-lg border border-[#2E2E2E] px-3 py-2 text-sm text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2]">
                Apply coupon
              </button>
            </div>
            {couponNote && <p className="text-xs text-[#A8A8A8]">{couponNote}</p>}
            <p className="text-sm">
              Amount to pay: <span className="font-bold text-[#00D9D9]">PKR {amountPkr.toLocaleString()}</span>
              {discountPct > 0 && plan ? ` (${discountPct}% off PKR ${plan.pricePkr.toLocaleString()})` : ''}
            </p>
            <button type="button" onClick={submit} className="w-full rounded-lg bg-[#00D9D9] py-2 text-sm font-semibold text-[#062A2A] hover:brightness-110">
              Submit payment for approval
            </button>
          </div>
        )}
      </div>

    </div>
  );
}
