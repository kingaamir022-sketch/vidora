import { useMemo, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { formatDate } from '../lib/i18n';
import type { VidoraProject } from '../schema/project';
import TemplatesPage from './home/TemplatesPage';
import TemplateThumb from './TemplateThumb';
import { searchTemplates } from '../lib/templates';
import LibraryPage from './home/LibraryPage';
import SpacesPage from './home/SpacesPage';
import AIStudios, { type AIStudioView } from './home/AIStudios';
import { InviteDialog, NoteDialog, ScriptDialog, TermsDialog, UpdatesDialog } from './home/HomeDialogs';

/**
 * Dashboard / home (CapCut desktop shot 08, v1.0.12 BUG-CF-075).
 * Left sidebar stays dark; the home content is LIGHT (white bg, black
 * text) like CapCut #08: "My projects" with a "Create new project"
 * dashed card first, then a "Vidora Showroom" carousel of our own
 * templates (title + author, click to open in the editor). The dark
 * marketing page (teal "Create project" banner, 6 AI tool cards,
 * "AI-powered creative suite" gradient cards) is gone — the AI tools
 * stay reachable from the sidebar ("Create with AI"). Templates /
 * Library / Spaces are sidebar views. First run shows the Terms dialog,
 * then the Updates notice. No auth, no tour, no theme toggle (removed —
 * see diff Y).
 */

type DashboardView =
  | 'home'
  | 'templates'
  | 'library'
  | 'spaces'
  | 'video-studio'
  | 'design-studio'
  | 'marketing';

type ProjectFilter = 'All' | 'Video' | 'Image' | 'Effects';

const TEAL = '#00D9D9';

const STUDIO_INITIAL: Record<Exclude<DashboardView, 'home' | 'templates' | 'library' | 'spaces'>, AIStudioView> = {
  'design-studio': 'design',
  marketing: 'marketing',
  'video-studio': 'video',
};

const CARD_GRADIENTS = [
  'linear-gradient(135deg,#7C3AED,#312E81)',
  'linear-gradient(135deg,#0E7490,#164E63)',
  'linear-gradient(135deg,#DB2777,#4C1D95)',
  'linear-gradient(135deg,#059669,#134E4A)',
  'linear-gradient(135deg,#EA580C,#7C2D12)',
  'linear-gradient(135deg,#2563EB,#1E3A8A)',
];

function gradientFor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CARD_GRADIENTS[h % CARD_GRADIENTS.length];
}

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
  const [showInvite, setShowInvite] = useState(false);
  const [showScript, setShowScript] = useState(false);
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>('All');
  const [gridView, setGridView] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [pendingDelete, setPendingDelete] = useState<VidoraProject | null>(null);

  const projects = useProjectStore((s) => s.projects);
  const openProject = useProjectStore((s) => s.openProject);
  const createProject = useProjectStore((s) => s.createProject);
  const useTemplate = useProjectStore((s) => s.useTemplate);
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
  const showroomTemplates = useMemo(() => searchTemplates('').slice(0, 8), []);
  const shownProjects = useMemo(() => {
    if (projectFilter === 'All') return sorted;
    if (projectFilter === 'Video') return sorted.filter((p) => p.tracks.some((t) => t.clips.some((c) => c.type === 'video')));
    if (projectFilter === 'Image') return sorted.filter((p) => p.tracks.some((t) => t.clips.some((c) => c.type === 'image')));
    return sorted.filter((p) => p.tracks.some((t) => t.clips.some((c) => c.effects.length > 0)));
  }, [sorted, projectFilter]);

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

  const navItem = (id: DashboardView, label: string, icon: string) => (
    <button
      key={id}
      type="button"
      onClick={() => setView(id)}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] ${
        view === id ? 'bg-[#242424] font-medium text-[#F2F2F2]' : 'text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2]'
      }`}
    >
      <span className="w-5 text-center text-base">{icon}</span>
      {label}
    </button>
  );

  const isStudioView = view === 'video-studio' || view === 'design-studio' || view === 'marketing';

  if (termsState === 'declined') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0A0A0A] px-6 text-center text-[#F2F2F2]">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Vidora logo" className="h-12 w-12" />
        <h1 className="mt-4 text-2xl font-bold">Vidora is closed</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-[#A8A8A8]">
          You chose not to agree to the Terms of Service and Privacy Policy, so Vidora can&rsquo;t open. Your projects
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
    view === 'video-studio' || view === 'design-studio' || view === 'marketing' ? STUDIO_INITIAL[view] : null;

  return (
    <div className="flex min-h-screen bg-[#0A0A0A] text-[#F2F2F2]">
      {/* ---- Left sidebar: v1.0.7 (BUG-CF-042, auto-fit) fluid —
          clamp(232px,22vw,290px): exactly 290px at 1920, 232px at 1024. ---- */}
      <aside className="flex w-[clamp(232px,22vw,290px)] shrink-0 flex-col gap-1 overflow-y-auto border-r border-[#2E2E2E] bg-[#141414] px-3 py-4">
        <div className="mb-2 flex items-center gap-2 px-2">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Vidora logo" className="h-8 w-8" />
          <span className="bg-gradient-to-r from-violet-500 to-cyan-400 bg-clip-text text-xl font-bold text-transparent">
            Vidora
          </span>
        </div>

        <div className="rounded-xl bg-[#1E1E1E] p-3">
          <button
            type="button"
            onClick={() =>
              setNote({
                body: 'Sign-in isn’t available in this build. Your projects stay on this computer.',
                title: 'Sign in',
              })
            }
            className="flex w-full items-center gap-3 text-left"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2E2E2E] text-lg text-[#A8A8A8]">
              ○
            </span>
            <span className="text-[15px]">Sign in</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setNote({
                body: 'Pro features are included in this build. Nothing is charged.',
                title: 'Vidora Pro',
              })
            }
            className="mt-3 w-full rounded-lg py-2 text-sm font-semibold text-[#062A2A]"
            style={{ background: 'linear-gradient(90deg,#F9A8D4 0%,#67E8F9 100%)' }}
          >
            Join Pro
          </button>
        </div>

        <div className="mt-3">
          {navItem('home', 'Home', '⌂')}
          {navItem('templates', 'Templates', '▦')}
        </div>

        <div className="mx-2 my-3 h-px bg-[#2E2E2E]" />
        <p className="px-3 pb-1 text-xs text-[#6E6E6E]">Create with AI</p>
        {navItem('video-studio', 'Video Studio', '▶')}
        {navItem('design-studio', 'Design Studio', '✦')}
        <button
          type="button"
          onClick={() => setMoreToolsOpen((v) => !v)}
          aria-expanded={moreToolsOpen}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] text-[#A8A8A8] hover:bg-[#1E1E1E] hover:text-[#F2F2F2]"
        >
          <span className="w-5 text-center text-base">⊞</span>
          More tools
          <span className="ml-auto text-xs">{moreToolsOpen ? '▴' : '▾'}</span>
        </button>
        {moreToolsOpen && (
          <div className="ml-5 border-l border-[#2E2E2E] pl-2">
            {navItem('video-studio', 'Create with AI', '✦')}
            {navItem('marketing', 'Marketing tools', '◈')}
          </div>
        )}

        <div className="mx-2 my-3 h-px bg-[#2E2E2E]" />
        <p className="px-3 pb-1 text-xs text-[#6E6E6E]">Management</p>
        {navItem('library', 'Library', '▤')}
        {navItem('spaces', 'Spaces', '☁')}
        {/* v1.0.13 (BUG-CF-076): only when the startup check found an update — click opens Help Center → Updates. */}
        {updateAvailable && onShowUpdates && (
          <button
            type="button"
            onClick={onShowUpdates}
            data-testid="update-available-pill"
            title={`Update v${updateAvailable} is ready — click to install`}
            className="flex w-full items-center gap-3 rounded-lg bg-[#00D9D9] px-3 py-2.5 text-left text-[15px] font-semibold text-[#062A2A] hover:opacity-90"
          >
            <span className="w-5 text-center text-base">↓</span>
            Update available
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowInvite(true)}
          className="mt-3 flex w-full items-center gap-3 rounded-lg border border-[#2E2E2E] px-3 py-2.5 text-left text-[15px] text-[#F2F2F2] hover:bg-[#1E1E1E]"
        >
          <span className="w-5 text-center text-base">➤</span>
          Invite friends
          <span className="ml-auto rounded bg-[#FACC15] px-1.5 py-0.5 text-[10px] font-bold text-[#422006]">New</span>
        </button>

        <button
          type="button"
          onClick={() => setView('video-studio')}
          className="mt-auto block rounded-xl p-4 text-left"
          style={{ background: 'linear-gradient(160deg,#0E7490 0%,#083344 100%)' }}
        >
          <span className="block text-base font-bold" style={{ color: '#00D9D9' }}>
            Try Video Studio
          </span>
          <span className="mt-0.5 block text-sm" style={{ color: '#00D9D9' }}>
            Generate 4K videos
          </span>
        </button>
      </aside>

      {/* ---- Main content: v1.0.7 (BUG-CF-042) padding is px-4 below xl, px-8 at 1280+ (exactly as before at 1920). ---- */}
      <main className={isStudioView ? 'min-w-0 flex-1 overflow-hidden' : view === 'home' ? 'min-w-0 flex-1 overflow-y-auto bg-white px-4 py-6 text-[#111111] xl:px-8' : 'min-w-0 flex-1 overflow-y-auto px-4 py-6 xl:px-8'}>
        {recoveredNotice && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-[#00D9D9]/50 bg-[#00D9D9]/10 px-4 py-3 text-sm" role="status">
            <span>{recoveredNotice}</span>
            <button type="button" onClick={dismissRecovery} className="rounded-md border border-[#2E2E2E] px-2 py-1 text-xs">
              Dismiss
            </button>
          </div>
        )}

        {view === 'home' && (
          <>
            <div className="mt-10 flex flex-wrap items-center gap-2">
              <h2 className="mr-2 text-xl font-bold">My projects</h2>
              {(['All', 'Video', 'Image', 'Effects'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setProjectFilter(f)}
                  className={`rounded-full px-3.5 py-1.5 text-sm ${
                    projectFilter === f
                      ? 'border border-[#00D9D9] text-[#111111]'
                      : 'bg-[#F2F2F2] text-[#666666] hover:text-[#111111]'
                  }`}
                >
                  {f}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setGridView((v) => !v)}
                className="ml-auto rounded-lg bg-[#F2F2F2] px-3 py-1.5 text-sm text-[#666666] hover:text-[#111111]"
                aria-label={gridView ? 'Switch to list view' : 'Switch to grid view'}
              >
                {gridView ? '▦ Grid' : '☰ List'}
              </button>
            </div>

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

            {gridView ? (
              <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
                <button
                  type="button"
                  onClick={() => createProject()}
                  className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#BDBDBD] text-[#111111] hover:border-[#00D9D9]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-xl text-white">+</span>
                  <span className="text-sm font-medium">Create new project</span>
                </button>
                {shownProjects.map((p) => (
                  <article key={p.id} className="relative">
                    <button
                      type="button"
                      onClick={() => openProject(p)}
                      aria-label={`Open ${p.name}`}
                      className="relative block aspect-video w-full overflow-hidden rounded-xl text-left"
                      style={{ background: gradientFor(p.id) }}
                    >
                      <span className="absolute inset-0 flex items-center justify-center text-4xl font-bold text-white/80">
                        {p.name.charAt(0).toUpperCase()}
                      </span>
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
            ) : (
              <ul className="mt-4 space-y-2">
                <li>
                  <button
                    type="button"
                    onClick={() => createProject()}
                    className="flex w-full items-center gap-3 rounded-xl border-2 border-dashed border-[#BDBDBD] p-3 text-left text-[#111111] hover:border-[#00D9D9]"
                  >
                    <span className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg bg-[#111111] text-xl text-white">+</span>
                    <span className="text-sm font-medium">Create new project</span>
                  </button>
                </li>
                {shownProjects.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-xl border border-[#E5E5E5] bg-white p-3">
                    <button type="button" onClick={() => openProject(p)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <span
                        className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg text-lg font-bold text-white/80"
                        style={{ background: gradientFor(p.id) }}
                      >
                        {p.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="block text-xs text-[#6E6E6E]">
                          {p.aspectRatio} · {p.fps} fps · {projectClips(p)} clips · updated {formatDate('en', new Date(p.updatedAt))}
                        </span>
                      </span>
                    </button>
                    <span className="flex shrink-0 gap-1">
                      <button type="button" onClick={() => { setRenamingId(p.id); setRenameValue(p.name); }} className="rounded-md border border-[#D4D4D4] px-2 py-1 text-xs hover:bg-[#F2F2F2]">
                        Rename
                      </button>
                      <button type="button" onClick={() => duplicateProject(p.id)} className="rounded-md border border-[#D4D4D4] px-2 py-1 text-xs hover:bg-[#F2F2F2]">
                        Duplicate
                      </button>
                      <button type="button" onClick={() => setPendingDelete(p)} className="rounded-md border border-[#D4D4D4] px-2 py-1 text-xs text-red-500 hover:bg-[#F2F2F2]">
                        Delete
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <h2 className="mt-10 text-xl font-bold">Vidora Showroom</h2>
            <p className="mt-1 text-sm text-[#6E6E6E]">Original Vidora templates — open one to start editing.</p>
            <div className="mt-4 flex gap-4 overflow-x-auto pb-2">
              {showroomTemplates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => useTemplate(t.id)}
                  className="w-40 shrink-0 text-left"
                  aria-label={`Open template ${t.name}`}
                >
                  <span className="relative block aspect-[9/16] w-full overflow-hidden rounded-xl">
                    <TemplateThumb def={t} className="absolute inset-0" />
                  </span>
                  <span className="mt-2 block truncate text-sm font-medium">{t.name}</span>
                  <span className="block text-xs text-[#6E6E6E]">Vidora</span>
                </button>
              ))}
            </div>
          </>
        )}

        {view === 'templates' && <TemplatesPage />}
        {view === 'library' && <LibraryPage onStartCreating={() => setView('video-studio')} />}
        {view === 'spaces' && (
          <SpacesPage
            onProNote={() =>
              setNote({
                body: 'Pro features are included in this build. Nothing is charged.',
                title: 'Vidora Pro',
              })
            }
          />
        )}
        {studio && (
          <div className="h-screen">
            <AIStudios key={view} initialView={studio} />
          </div>
        )}
      </main>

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
    </div>
  );
}
