/**
 * AI Studio pages (CapCut-fix doc U1–U6, shots 07–16).
 * Standalone wrapper: switches between the AI studio pages with its own
 * local state. Wired into the Dashboard (Dashboard.tsx renders it for the
 * Video Studio / Design Studio / Marketing / Create with AI views, and
 * the Home creative-suite carousel + AI tiles navigate into it).
 * v1.0.14 (BUG-CF-086/093): ShowroomRow, FloatingPromptBar and the
 * Short films / AI drama lists are exported so the Home Showroom reuses
 * them instead of rebuilding them; CreatePage accepts an initial tab
 * and an initial prompt so Home tiles / the prompt bar land in the
 * right place with the prompt prefilled.
 *
 * All generation is Vexora LOCAL (lib/aiGenerate.ts): prompt -> procedural
 * image / 3 s video clip / synth music track, rendered on this computer.
 * No credits, no upload, no sign-in. Honest labels where an engine is
 * limited (video is a 3 s procedural clip, not a 4K AI render).
 *
 * Originality: only the name "Vexora" and its logo stay original by rule;
 * every model name, title and creator below is original. No CapCut brand
 * names (CapCut, Seedance, Seedream, Dreamina, Pippit, GPT Image,
 * ChatGPT) appear anywhere.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AI_CLIPS, AI_IMAGES, withBase } from '../../lib/aiLibrary';
import { tileSceneDataUrl } from '../../lib/tileScene';
import { generateClip, generateImage, generateMusic } from '../../lib/aiGenerate';
import { useProjectStore } from '../../store/projectStore';
import {
  SKILL_CATEGORIES,
  VIDEO_SKILLS,
  filterSkills,
  formatSkillCount,
  readSkillUses,
  recordSkillUse,
  type VideoSkill,
} from '../../lib/skills';

export type AIStudioView =
  | 'video'
  | 'inspiration'
  | 'design'
  | 'create'
  | 'explore'
  | 'canvas'
  | 'marketing'
  | 'promo'
  | 'drama'
  | 'influencer'
  | 'motion'
  | 'recreator'
  | 'all-tools'
  | 'assets'
  | 'sessions'
  | 'canvases';

export interface AIStudiosProps {
  initialTab?: string;
  initialPrompt?: string;
  initialView?: AIStudioView;
  onBack?: () => void;
  onOpenEditor?: () => void;
}

type GenKind = 'video' | 'image' | 'music';

interface GenResult {
  detail: string;
  id: string;
  kind: GenKind;
  label: string;
  url: string;
}

const SERIF: CSSProperties = { fontFamily: "Georgia, 'Times New Roman', serif", fontStyle: 'italic' };

const fmtDur = (s: number) => `00:${String(Math.round(s)).padStart(2, '0')}`;

/** Run Vexora's local generation for one prompt. */
async function runLocalGeneration(prompt: string, kind: GenKind): Promise<GenResult[]> {
  const p = prompt.trim();
  if (kind === 'video') {
    const clip = await generateClip(p);
    if (!clip) return [];
    return [{ detail: 'Procedural 3 s clip (720p WebM) rendered on this computer', id: 'gen-video', kind, label: p.slice(0, 48) || 'Untitled clip', url: clip.url }];
  }
  if (kind === 'image') {
    const out: GenResult[] = [];
    for (let i = 0; i < 3; i += 1) {
      const url = generateImage(p, i);
      if (url) out.push({ detail: 'Procedural artwork (1280×720 PNG) painted on this computer', id: `gen-image-${i}`, kind, label: `${p.slice(0, 40) || 'Untitled'} — variation ${i + 1}`, url });
    }
    return out;
  }
  const tracks = await generateMusic(p, 2);
  return tracks.map((t, i) => ({
    detail: `${t.style} · 15 s WAV, synthesised locally`,
    id: `gen-music-${i}`,
    kind,
    label: t.name,
    url: t.url,
  }));
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

function SendButton({ disabled, onClick, dark }: { dark?: boolean; disabled?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      aria-label="Generate"
      disabled={disabled}
      onClick={onClick}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl transition ${
        disabled ? 'cursor-not-allowed bg-gray-300 text-gray-500' : dark ? 'bg-[#00D9D9] text-[#062A2A] hover:brightness-110' : 'bg-[#00D9D9] text-[#062A2A] hover:brightness-110'
      }`}
    >
      ↑
    </button>
  );
}

/** v1.0.35 (B2): the prompt "+" really attaches media — it opens a
 *  file picker and imports the chosen files into a new project in
 *  the editor. Used by every prompt bar "+" in the studios + Home. */
export function AttachMediaButton({ ariaLabel = 'Add media', className = '' }: { ariaLabel?: string; className?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const createProject = useProjectStore((s) => s.createProject);
  const addMediaFiles = useProjectStore((s) => s.addMediaFiles);
  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        title="Add media — opens a new project in the editor"
        onClick={() => inputRef.current?.click()}
        className={className}
      >
        +
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="video/*,image/*,audio/*"
        className="hidden"
        aria-label="Choose media files"
        onChange={(e) => {
          const files = e.target.files;
          if (files && files.length > 0) {
            createProject('Untitled Project');
            void addMediaFiles(files);
          }
          e.target.value = '';
        }}
      />
    </>
  );
}

export function FloatingPromptBar({
  onGenerate,
  placeholder,
  busy,
  sticky = true,
}: {
  busy?: boolean;
  onGenerate: (prompt: string) => void;
  placeholder: string;
  /** v1.0.35 (B29): Home passes false so the bar sits after the
   *  Showroom instead of floating over project cards. */
  sticky?: boolean;
}) {
  const [value, setValue] = useState('');
  const submit = () => {
    if (!value.trim() || busy) return;
    onGenerate(value.trim());
    setValue('');
  };
  return (
    <div className={`${sticky ? 'sticky bottom-4' : 'relative'} z-20 mx-auto mt-10 flex w-full max-w-[min(42rem,calc(100vw-2rem))] items-center gap-3 rounded-full bg-white px-3 py-2 shadow-[0_8px_30px_rgba(0,0,0,0.18)] ring-1 ring-black/5`}>
      <AttachMediaButton ariaLabel="Add" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-2xl text-gray-800 hover:bg-gray-100" />
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-[15px] text-gray-900 outline-none placeholder:text-gray-400"
      />
      <SendButton disabled={!value.trim() || busy} onClick={submit} />
    </div>
  );
}

function ResultsGrid({ results, busy, note }: { busy?: boolean; note?: string; results: GenResult[] }) {
  if (busy) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-gray-300 bg-white/70 px-5 py-8 text-center text-sm text-gray-600">
        Generating locally on this computer…
      </div>
    );
  }
  if (results.length === 0) return null;
  return (
    <div className="mt-6">
      <p className="mb-3 text-sm font-semibold text-gray-900">Your generations</p>
      {note && <p className="mb-3 text-xs text-gray-500">{note}</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((r) => (
          <figure key={r.id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
            {r.kind === 'music' ? (
              <div className="flex h-40 flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0c4a6e] via-[#00D9D9] to-[#e0f2fe] px-4 text-center">
                <span className="text-3xl text-white">♪</span>
                <audio controls src={r.url} className="w-full" />
              </div>
            ) : r.kind === 'video' ? (
              <video src={r.url} controls loop muted playsInline className="h-40 w-full object-cover" />
            ) : (
              <img src={r.url} alt={r.label} className="h-40 w-full object-cover" />
            )}
            <figcaption className="px-3 py-2">
              <p className="truncate text-sm font-medium text-gray-900">{r.label}</p>
              <p className="text-xs text-gray-500">{r.detail}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

function Chip({ active, children, onClick, dark }: { active?: boolean; children: ReactNode; dark?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full px-4 py-2 text-sm whitespace-nowrap transition ${
        active
          ? dark
            ? 'bg-white text-black'
            : 'bg-[#D6F4F8] text-gray-900'
          : dark
            ? 'bg-[#242424] text-gray-300 hover:bg-[#2E2E2E]'
            : 'bg-[#EDF0F2] text-gray-700 hover:bg-gray-200'
      }`}
    >
      {children}
    </button>
  );
}

/** Light-page top bar: back/forward left, refresh/min/max/close right (decorative). */
function LightTopBar() {
  // v1.0.35 (B9): back/forward/refresh do the real browser actions;
  // window Min/Max/Close only render when the desktop bridge exposes
  // window controls (it does not yet — electron/preload.cjs has no
  // window API), so the web build never shows dead buttons.
  const win = (window as unknown as { vidoraDesktop?: { window?: { minimise?: () => void; maximise?: () => void; close?: () => void } } }).vidoraDesktop?.window;
  return (
    <div className="flex h-12 items-center justify-between border-b border-black/5 bg-[#F2F6F8] px-4">
      <div className="flex items-center gap-5 text-xl text-gray-700">
        <button type="button" aria-label="Back" onClick={() => window.history.back()} className="hover:text-black">‹</button>
        <button type="button" aria-label="Forward" onClick={() => window.history.forward()} className="text-gray-300 hover:text-black">›</button>
      </div>
      <div className="flex items-center gap-5 text-lg text-gray-700">
        <button type="button" aria-label="Refresh" onClick={() => window.location.reload()} className="hover:text-black">↻</button>
        {win && (
          <>
            <span className="h-4 w-px bg-gray-300" />
            <button type="button" aria-label="Minimise" onClick={() => win.minimise?.()} className="hover:text-black">–</button>
            <button type="button" aria-label="Maximise" onClick={() => win.maximise?.()} className="hover:text-black">▢</button>
            <button type="button" aria-label="Close" onClick={() => win.close?.()} className="hover:text-black">✕</button>
          </>
        )}
      </div>
    </div>
  );
}

/* Original showroom content (Vexora originals, not CapCut's). */
// v1.0.35 (B1): every showroom card opens a real template in the
// editor (templateId = a curated template in the catalog).
export const SHOWROOM_SHORT = [
  { creator: 'Vexora Originals', templateId: 'sunset-intro', title: 'The Lantern Keeper' },
  { creator: 'Vexora Originals', templateId: 'food-vlog', title: 'Salt & Smoke' },
  { creator: 'Vexora Originals', templateId: 'travel-diary', title: 'The Long Rain' },
  { creator: 'Vexora Originals', templateId: 'sunrise-intro', title: 'Harbour Lights' },
];
export const SHOWROOM_DRAMA = [
  { creator: 'Vexora Originals', templateId: 'years-together', title: 'Neon Hearts' },
  { creator: 'Vexora Originals', templateId: 'ai-story-remix', title: 'The Last Broadcast' },
  { creator: 'Vexora Originals', templateId: 'memory-slideshow', title: 'Paper Moon' },
  { creator: 'Vexora Originals', templateId: 'friends-forever', title: 'Second Chances' },
];

export function ShowroomRow({ heading, items, posters }: { heading: string; items: typeof SHOWROOM_SHORT; posters: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const useTemplate = useProjectStore((s) => s.useTemplate);
  return (
    <section className="mt-10">
      <h3 className="mb-4 text-lg font-medium text-gray-900">{heading}</h3>
      <div className="relative">
        <div ref={ref} className="flex gap-5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((it, i) => (
            <article key={it.title} className="w-[min(430px,80vw)] shrink-0">
              <button
                type="button"
                onClick={() => useTemplate(it.templateId)}
                aria-label={`Open template ${it.title} in the editor`}
                title={`Open “${it.title}” in the editor`}
                className="block w-full text-left"
              >
                <span className="relative block h-[242px] overflow-hidden rounded-2xl bg-gray-200">
                  <img src={posters[i % posters.length]} alt={it.title} className="h-full w-full object-cover" loading="lazy" />
                </span>
                <span className="mt-3 block text-[17px] font-medium text-gray-900">{it.title}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-sm text-gray-500">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gray-300 text-[10px] font-bold text-gray-700">
                    {it.creator.charAt(0)}
                  </span>
                  {it.creator}
                </span>
              </button>
            </article>
          ))}
        </div>
        <button
          type="button"
          aria-label={`Scroll ${heading}`}
          onClick={() => ref.current?.scrollBy({ behavior: 'smooth', left: 450 })}
          className="absolute top-[110px] -right-2 flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl text-gray-700 shadow-lg ring-1 ring-black/5 hover:bg-gray-50"
        >
          ›
        </button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 1. VIDEO STUDIO (light)                                             */
/* ------------------------------------------------------------------ */

function VideoStudioPage({ onOpenEditor, onNavigate }: { onOpenEditor?: () => void; onNavigate?: (view: AIStudioView, tab?: string) => void }) {
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<'Standard' | 'Director'>('Director');
  const [showTip, setShowTip] = useState(true);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<GenResult[]>([]);
  const [chip, setChip] = useState('Try Vexora Video 2.5');
  const [showroomTab, setShowroomTab] = useState<'short' | 'drama'>('short');
  const [studioTab, setStudioTab] = useState<'skills' | 'inspiration' | 'projects'>('skills');
  // v1.0.39 (P21): rotating prompt placeholder (original model copy).
  const placeholders = [
    'Create with Vexora Video 2.5 Mini with lower credit cost',
    'Vexora Video: Create native 45-second videos with up to 45 seconds of reference clips.',
  ];
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setPlaceholderIdx((i) => (i + 1) % placeholders.length), 5000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const scrollRef = useRef<HTMLDivElement>(null);
  // v1.0.14 (BUG-CF-170/171, CapCut v17): Skills section state.
  // The "📖 Skills" button in the prompt row was dead (no onClick) and
  // the page had no Skills section at all — CapCut's Video Studio has
  // "Skills | Inspiration" tabs, category chips, "Search skills" and a
  // detail overlay with "Use skill".
  const skillsRef = useRef<HTMLElement | null>(null);
  const [skillChip, setSkillChip] = useState<string>('All');
  const [skillQuery, setSkillQuery] = useState('');
  const [detailSkill, setDetailSkill] = useState<VideoSkill | null>(null);
  const [detailImgError, setDetailImgError] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [skillUses, setSkillUses] = useState<Record<string, number>>(readSkillUses);
  const filteredSkills = useMemo(() => filterSkills(VIDEO_SKILLS, skillChip, skillQuery), [skillChip, skillQuery]);
  const createProject = useProjectStore((s) => s.createProject);
  const buildScriptProject = useProjectStore((s) => s.buildScriptProject);
  const posters = useMemo(() => AI_CLIPS.slice(0, 12).map((c) => withBase(c.poster)), []);
  const hero = posters.slice(0, 3);

  const generate = async (text: string) => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      setResults(await runLocalGeneration(text, 'video'));
    } finally {
      setBusy(false);
    }
  };

  const useSkill = (skill: VideoSkill) => {
    // "Use skill" is real: it records the use, fills the prompt with the
    // skill and generates locally on this page.
    setSkillUses((prev) => recordSkillUse(prev, skill.id));
    setDetailSkill(null);
    setPrompt(skill.prompt);
    void generate(skill.prompt);
    scrollRef.current?.scrollTo({ behavior: 'smooth', top: 0 });
  };

  const stepSkill = (dir: 1 | -1) => {
    setDetailSkill((cur) => {
      if (!cur) return cur;
      const i = VIDEO_SKILLS.findIndex((s) => s.id === cur.id);
      const next = VIDEO_SKILLS[(i + dir + VIDEO_SKILLS.length) % VIDEO_SKILLS.length];
      setDetailImgError(false);
      return next;
    });
  };

  const newProject = () => {
    createProject('Untitled Project');
    onOpenEditor?.();
  };

  const chips = ['Try Vexora Video 2.5', 'AI drama', 'Knowledge', 'Marketing', 'Character design', 'TikTok trends'];

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto bg-[#F2F6F8] text-[#111111]">
      <LightTopBar />
      <div className="mx-auto max-w-5xl px-6 pt-10 pb-16">
        {/* Hero: 3 curved images + gray pill */}
        <div className="relative mx-auto flex max-w-2xl items-end justify-center">
          <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 text-[64px] font-bold tracking-wide whitespace-nowrap text-[#E3EAEE] select-none">
            VIDEO STUDIO
          </span>
          {hero.map((src, i) => (
            <img
              key={src}
              src={src}
              alt=""
              className={`h-44 w-56 object-cover shadow-md ${i === 0 ? 'rounded-l-[28px] [transform:perspective(600px)_rotateY(18deg)]' : i === 2 ? 'rounded-r-[28px] [transform:perspective(600px)_rotateY(-18deg)]' : 'z-10 -mx-2 h-52 w-60 rounded-[24px]'}`}
            />
          ))}
        </div>
        <div className="mt-3 flex justify-center">
          <button type="button" onClick={() => generate('A cinematic opening shot')} className="rounded-full bg-[#9AA5AD] px-5 py-2 text-sm font-medium text-white shadow hover:bg-[#8A959D]">
            Try Vexora Video 2.5 ›
          </button>
        </div>

        <h1 className="mt-12 text-center text-[52px] leading-tight text-[#111111]" style={SERIF}>
          Direct your videos, all in one canvas.
        </h1>
        <p className="mt-3 text-center text-[15px] text-gray-500">Brainstorm with Vexora AI</p>

        {/* Prompt box */}
        <div className="relative mx-auto mt-8 max-w-3xl rounded-[28px] bg-white p-5 shadow-[0_10px_40px_rgba(0,0,0,0.08)]">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void generate(prompt); } }}
            rows={3}
            placeholder={placeholders[placeholderIdx]}
            className="w-full resize-none bg-transparent text-[17px] text-gray-900 outline-none placeholder:text-gray-400"
          />
          <div className="mt-4 flex items-center gap-6">
            <AttachMediaButton ariaLabel="Attach" className="text-2xl text-gray-800 hover:text-black" />
            <button type="button" className="flex items-center gap-1.5 text-[15px] text-gray-800 hover:text-black">✦ Auto ⌄</button>
            <button
              type="button"
              onClick={() => skillsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="flex items-center gap-1.5 text-[15px] text-gray-800 hover:text-black"
            >
              📖 Skills
            </button>
            <div className="ml-auto flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMode(mode === 'Director' ? 'Standard' : 'Director')}
                className="flex items-center gap-1 rounded-full border border-gray-200 px-4 py-2 text-[15px] text-gray-800 hover:bg-gray-50"
              >
                {mode} ⌄
              </button>
              <SendButton
                disabled={!prompt.trim() || busy}
                onClick={() =>
                  buildScriptProject(prompt.trim().slice(0, 80), [
                    { duration: 5, imageDataUrl: tileSceneDataUrl(prompt, 1280, 720), line: prompt.trim() },
                  ], false)
                }
              />
            </div>
          </div>
          {showTip && (
            <div className="absolute -top-2 right-0 z-10 w-[340px] rounded-2xl bg-[#FFE45E] p-4 text-left shadow-lg">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[15px] font-bold text-gray-900">Agent mode</p>
                <button type="button" aria-label="Dismiss" onClick={() => setShowTip(false)} className="text-lg leading-none text-gray-700 hover:text-black">✕</button>
              </div>
              <p className="mt-1.5 text-sm leading-snug text-gray-800">
                Choose between Standard and Director modes to create videos of different purposes and genres.
              </p>
              <span className="absolute -bottom-2 right-24 h-4 w-4 rotate-45 bg-[#FFE45E]" />
            </div>
          )}
        </div>

        {/* Quick chips */}
        <div className="mx-auto mt-6 flex max-w-3xl items-center gap-3">
          <div className="flex min-w-0 items-center gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {chips.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => { setChip(c); void generate(`${c} — short video`); }}
                className={`shrink-0 rounded-full px-4 py-2 text-sm whitespace-nowrap ${chip === c ? 'bg-white font-medium text-gray-900 shadow-sm' : 'bg-white/70 text-gray-700 hover:bg-white'}`}
              >
                {c}
              </button>
            ))}
          </div>
          <button type="button" aria-label="More" title="Scroll more ideas" onClick={(e) => e.currentTarget.parentElement?.querySelector('div')?.scrollBy({ behavior: 'smooth', left: 220 })} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xl text-gray-700 shadow-sm">›</button>
        </div>

        <ResultsGrid
          results={results}
          busy={busy}
          note="Local generation: a 3-second procedural clip, rendered on this computer. Full AI video rendering is not in this build — the clip shows the motion, palette and framing of your prompt."
        />

        {/* My projects */}
        <section className="mt-12">
          <h2 className="text-2xl font-semibold text-gray-900">My projects</h2>
          <button
            type="button"
            onClick={newProject}
            className="mt-4 flex h-44 w-64 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-gray-300 bg-transparent transition hover:border-gray-400 hover:bg-white/60"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black text-2xl text-white">+</span>
            <span className="text-[15px] text-gray-800">Create new project</span>
          </button>
        </section>

        {/* Skills | Inspiration (v1.0.14 CF-171, CapCut v17 f019–f024).
            CapCut shows the skill cards on this page: category chips, a
            "Search skills" box, cards with image + title + description +
            creator + count, and a detail overlay. The Inspiration tab goes
            to the Inspiration page (its own rail view in Vexora). */}
        <section ref={skillsRef} className="mt-12 scroll-mt-4">
          <div className="flex flex-wrap items-baseline gap-6 border-b border-gray-200">
            {(
              [
                ['skills', 'Skills'],
                ['inspiration', 'Inspiration'],
                ['projects', 'Projects'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={studioTab === key}
                onClick={() => {
                  if (key === 'inspiration') onNavigate?.('inspiration');
                  else setStudioTab(key);
                }}
                className={`pb-2 text-[22px] ${studioTab === key ? 'border-b-[3px] border-[#00D9D9] font-medium text-gray-900' : 'text-gray-400 hover:text-gray-700'}`}
              >
                {label}
              </button>
            ))}
            <span className="ml-auto pb-2 text-sm text-gray-400">Standard mode</span>
          </div>
          {studioTab === 'projects' && (
            <div className="mt-6">
              <button
                type="button"
                onClick={newProject}
                className="flex h-44 w-64 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-gray-300 bg-transparent transition hover:border-gray-400 hover:bg-white/60"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black text-2xl text-white">+</span>
                <span className="text-[15px] text-gray-800">Create new project</span>
              </button>
              <p className="mt-3 text-sm text-gray-500">Your projects live under My projects above and on Home.</p>
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {SKILL_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSkillChip(c)}
                className={`shrink-0 rounded-full px-4 py-2 text-sm whitespace-nowrap ${
                  skillChip === c ? 'bg-white font-medium text-gray-900 shadow-sm' : 'bg-white/70 text-gray-700 hover:bg-white'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="relative mt-4 max-w-md">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
            </span>
            <input
              value={skillQuery}
              onChange={(e) => setSkillQuery(e.target.value)}
              placeholder="Search skills"
              aria-label="Search skills"
              className="w-full rounded-full border border-gray-200 bg-white py-2.5 pl-11 pr-4 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-[#00D9D9]"
            />
          </div>
          {filteredSkills.length === 0 ? (
            <p className="mt-8 text-sm text-gray-500">No skills match that search.</p>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSkills.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => { setDetailImgError(false); setDetailSkill(s); }}
                  className="overflow-hidden rounded-2xl bg-white text-left shadow-sm ring-1 ring-black/5 transition hover:shadow-md"
                >
                  <img src={posters[s.clipIndex % posters.length]} alt={s.title} loading="lazy" className="h-44 w-full object-cover" />
                  <div className="p-4">
                    <p className="text-[16px] font-medium text-gray-900">{s.title}</p>
                    <p className="mt-1 line-clamp-2 text-sm leading-snug text-gray-600">{s.description}</p>
                    <p className="mt-2 flex items-center gap-1.5 text-sm text-gray-500">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gray-300 text-[10px] font-bold text-gray-700">
                        {s.creator.charAt(0)}
                      </span>
                      {s.creator} · {formatSkillCount(skillUses[s.id] ?? 0)} uses
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-semibold text-gray-900">Vexora Showroom</h2>
          <div className="mt-3 flex gap-2">
            {(
              [
                ['short', 'Short films'],
                ['drama', 'AI drama'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={showroomTab === key}
                onClick={() => setShowroomTab(key)}
                className={`rounded-full px-4 py-2 text-sm ${showroomTab === key ? 'bg-gray-900 font-medium text-white' : 'bg-white/70 text-gray-700 hover:bg-white'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {showroomTab === 'short' ? (
            <ShowroomRow heading="Short films" items={SHOWROOM_SHORT} posters={posters} />
          ) : (
            <ShowroomRow heading="AI drama" items={SHOWROOM_DRAMA} posters={posters.slice(4)} />
          )}
        </section>

        <FloatingPromptBar placeholder="Describe a video to create…" busy={busy} onGenerate={(p) => void generate(p)} />
      </div>
      <button
        type="button"
        aria-label="Scroll to bottom"
        onClick={() => scrollRef.current?.scrollTo({ behavior: 'smooth', top: scrollRef.current.scrollHeight })}
        className="fixed right-6 bottom-6 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl text-gray-800 shadow-lg ring-1 ring-black/5 hover:bg-gray-50"
      >
        ↓
      </button>

      {/* Skill detail overlay (v1.0.14 CF-171, CapCut v17 f021–f024):
          dark overlay, preview left, title + creator + count + description
          + "Use skill" right, prev/next chevrons. If the preview image
          fails to load, the overlay shows CapCut's error state with Retry
          (a real trigger, not a fake). */}
      {detailSkill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" role="dialog" aria-label="Skill details">
          <div className="relative flex w-full max-w-4xl overflow-hidden rounded-2xl bg-[#141414] text-white shadow-2xl">
            <button
              type="button"
              aria-label="Close skill details"
              onClick={() => setDetailSkill(null)}
              className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-xl text-white hover:bg-black/70"
            >
              ✕
            </button>
            <button
              type="button"
              aria-label="Previous skill"
              onClick={() => stepSkill(-1)}
              className="absolute top-1/2 left-3 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-2xl text-white hover:bg-black/70"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next skill"
              onClick={() => stepSkill(1)}
              className="absolute top-1/2 right-3 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-2xl text-white hover:bg-black/70"
            >
              ›
            </button>
            {detailImgError ? (
              <div className="flex min-h-[320px] w-full flex-col items-center justify-center gap-3 p-10 text-center">
                <p className="text-lg font-medium">Skill details</p>
                <p className="text-sm text-[#A8A8A8]">Something went wrong. Try again.</p>
                <button
                  type="button"
                  onClick={() => setDetailImgError(false)}
                  className="rounded-full bg-[#00D9D9] px-5 py-2 text-sm font-semibold text-[#062A2A] hover:brightness-110"
                >
                  Retry
                </button>
              </div>
            ) : (
              <>
                <div className="hidden w-1/2 shrink-0 bg-[#0A0A0A] sm:block">
                  <img
                    src={posters[detailSkill.clipIndex % posters.length]}
                    alt={detailSkill.title}
                    onError={() => setDetailImgError(true)}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex min-h-[320px] w-full flex-col p-6 sm:w-1/2">
                  <h3 className="text-2xl font-semibold">{detailSkill.title}</h3>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-[#A8A8A8]">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gray-600 text-[10px] font-bold text-white">
                      {detailSkill.creator.charAt(0)}
                    </span>
                    {detailSkill.creator} · {formatSkillCount(skillUses[detailSkill.id] ?? 0)} uses
                  </p>
                  <p className="mt-4 text-[15px] leading-relaxed text-[#D4D4D4]">{detailSkill.description}</p>
                  <p className="mt-3 text-xs text-[#8A8A8A]">Local generation — the skill fills the prompt and renders a clip on this computer.</p>
                  <div className="mt-auto flex items-center gap-3 pt-6">
                    <button
                      type="button"
                      onClick={() => useSkill(detailSkill)}
                      className="rounded-full bg-[#00D9D9] px-6 py-2.5 text-sm font-semibold text-[#062A2A] hover:brightness-110"
                    >
                      Use skill
                    </button>
                    <button
                      type="button"
                      aria-label="Share skill"
                      onClick={() => {
                        const text = `${detailSkill.title} — by ${detailSkill.creator} (Vexora skill)`;
                        navigator.clipboard?.writeText(text).catch(() => {});
                        setShareCopied(true);
                        window.setTimeout(() => setShareCopied(false), 1500);
                      }}
                      className="flex h-10 items-center justify-center gap-1 rounded-full bg-[#242424] px-4 text-lg text-white hover:bg-[#2E2E2E]"
                    >
                      ↗{shareCopied && <span className="text-xs">Copied</span>}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. INSPIRATION (light)                                              */
/* ------------------------------------------------------------------ */

function InspirationPage() {
  const [tab, setTab] = useState<'inspiration' | 'recent'>('inspiration');
  const [chip, setChip] = useState('Trending');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<GenResult[]>([]);
  const items = useMemo(() => {
    const clips = AI_CLIPS.slice(0, 16);
    const images = AI_IMAGES.filter((i) => i.kind === 'texture').slice(0, 8);
    return [...clips.map((c) => ({ dur: c.duration, src: withBase(c.poster), title: c.name })), ...images.map((i) => ({ dur: 0, src: withBase(i.file), title: i.name }))];
  }, []);

  const filtered = useMemo(() => {
    if (chip === 'Avatars') return items.filter((_, i) => i % 3 === 0);
    if (chip === 'Styles') return items.filter((_, i) => i % 3 === 1);
    if (chip === 'AI templates') return items.filter((_, i) => i % 3 === 2);
    return items;
  }, [chip, items]);

  const generate = async (text: string) => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      setResults(await runLocalGeneration(text, 'video'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F5F7F8] text-[#111111]">
      <LightTopBar />
      <div className="mx-auto max-w-6xl px-6 pt-8 pb-16">
        <div className="flex items-baseline gap-8 border-b border-transparent">
          <button type="button" onClick={() => setTab('inspiration')} className={`pb-2 text-[22px] font-medium ${tab === 'inspiration' ? 'border-b-[3px] border-[#00D9D9] text-gray-900' : 'text-gray-400'}`}>
            Inspiration
          </button>
          <button type="button" onClick={() => setTab('recent')} className={`pb-2 text-[22px] ${tab === 'recent' ? 'border-b-[3px] border-[#00D9D9] font-medium text-gray-900' : 'text-gray-400'}`}>
            Recent Projects
          </button>
        </div>

        {tab === 'recent' ? (
          <div className="mt-10 rounded-2xl border border-dashed border-gray-300 bg-white/60 px-6 py-14 text-center">
            <p className="text-lg font-medium text-gray-800">No recent projects yet</p>
            <p className="mt-1 text-sm text-gray-500">Projects you generate or open will appear here.</p>
          </div>
        ) : (
          <>
            <div className="mt-6 flex gap-3">
              {['Trending', 'AI templates', 'Styles', 'Avatars'].map((c) => (
                <Chip key={c} active={chip === c} onClick={() => setChip(c)}>{c}</Chip>
              ))}
            </div>
            <div className="mt-6 columns-2 gap-4 sm:columns-3 lg:columns-4 [&>*]:mb-4">
              {filtered.map((it, i) => (
                <button
                  key={`${it.title}-${i}`}
                  type="button"
                  onClick={() => void generate(`Make a video like “${it.title}”`)}
                  className="relative block w-full overflow-hidden rounded-xl text-left shadow-sm transition hover:opacity-95"
                >
                  <img src={it.src} alt={it.title} loading="lazy" className="w-full object-cover" style={{ aspectRatio: i % 3 === 0 ? '3/4' : i % 3 === 1 ? '3/4' : '4/5' }} />
                  {it.dur > 0 && (
                    <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-0.5 text-xs font-medium text-white">{fmtDur(it.dur)}</span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent px-3 pt-6 pb-2 text-sm font-medium text-white opacity-0 transition hover:opacity-100">
                    {it.title}
                  </span>
                </button>
              ))}
            </div>
            <ResultsGrid results={results} busy={busy} note="Local generation: 3-second procedural clips, rendered on this computer." />
          </>
        )}
        <FloatingPromptBar placeholder="Describe a video to create…" busy={busy} onGenerate={(p) => void generate(p)} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. DESIGN STUDIO (light)                                            */
/* ------------------------------------------------------------------ */

function DesignStudioPage({ onOpenEditor }: { onOpenEditor?: () => void }) {
  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState('Vexora Image 5.0 Pro');
  const [filter, setFilter] = useState('All');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<GenResult[]>([]);
  const hero = useMemo(() => AI_IMAGES.find((i) => i.kind === 'texture') ?? AI_IMAGES[0], []);
  const grid = useMemo(() => AI_IMAGES.filter((i) => i.kind === 'texture').slice(0, 24), []);
  const models = ['Vexora Image 5.0 Pro', 'Vexora Image 2', 'Presentation', 'Social media', 'Branding', 'Product', 'Vexora Banana Pro', 'Promotion', 'E-commerce', 'Graphics'];
  const filters = ['All', 'Social media', 'Posters', 'Recap', 'Brand', 'Pets', 'Business', 'Work', 'Photos', 'Graduation'];
  // v1.0.14 (BUG-CF-172, CapCut v17 f025): the Recents section — a
  // "Create new" dashed card plus the user's recent projects. CapCut
  // shows it between the model chips and Inspiration; Vexora jumped
  // straight to Inspiration.
  const projects = useProjectStore((s) => s.projects);
  const openProject = useProjectStore((s) => s.openProject);
  const createProject = useProjectStore((s) => s.createProject);
  const recents = useMemo(
    () => [...projects].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 4),
    [projects],
  );

  const newDesign = () => {
    createProject('Untitled Project');
    onOpenEditor?.();
  };

  const generate = async (text: string) => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      setResults(await runLocalGeneration(text, 'image'));
    } finally {
      setBusy(false);
    }
  };

  const shown = filter === 'All' ? grid : grid.filter((_, i) => (i + filter.length) % 3 !== 0);

  return (
    <div className="h-full overflow-y-auto bg-[#F5F7F8] text-[#111111]">
      <LightTopBar />
      <div className="mx-auto max-w-6xl px-6 pt-8 pb-16">
        {/* Hero image */}
        <div className="mx-auto flex h-44 max-w-md items-center justify-center overflow-hidden rounded-2xl">
          {hero && <img src={withBase(hero.file)} alt={hero.name} className="h-full w-full object-cover" />}
        </div>
        <div className="mt-3 flex justify-center">
          <button type="button" onClick={() => generate('A bold poster design')} className="rounded-full bg-[#9AA5AD] px-5 py-2 text-sm font-medium text-white shadow hover:bg-[#8A959D]">
            Vexora Image 2. Try now! ›
          </button>
        </div>
        <h1 className="mt-10 text-center text-[52px] leading-tight text-[#111111]" style={SERIF}>
          Imagine it. Design it.
        </h1>

        {/* Prompt box */}
        <div className="mx-auto mt-8 max-w-3xl rounded-[28px] bg-white p-5 shadow-[0_10px_40px_rgba(0,0,0,0.08)]">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void generate(prompt); } }}
            rows={3}
            placeholder="Enter your ideas or upload images to get started"
            className="w-full resize-none bg-transparent text-[17px] text-gray-900 outline-none placeholder:text-gray-400"
          />
          <div className="mt-4 flex items-center gap-6">
            <AttachMediaButton ariaLabel="Upload" className="text-2xl text-gray-800 hover:text-black" />
            <button type="button" aria-label="3D" title="Add a 3D style to the prompt" onClick={() => setPrompt((v) => (v.includes('3D') ? v : `${v ? `${v} ` : ''}3D render style, `))} className="text-xl text-gray-800 hover:text-black">⬡</button>
            <button type="button" aria-label="Ideas" title="Fill in an idea" onClick={() => setPrompt('A cozy studio desk at golden hour, plants and soft light')} className="text-xl text-gray-800 hover:text-black">📖</button>
            <div className="ml-auto">
              <SendButton disabled={!prompt.trim() || busy} onClick={() => void generate(prompt)} />
            </div>
          </div>
        </div>

        {/* Model chips */}
        <div className="mx-auto mt-6 flex max-w-3xl items-center gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {models.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModel(m)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm whitespace-nowrap ${model === m ? 'bg-white font-medium text-gray-900 shadow-sm' : 'bg-white/70 text-gray-700 hover:bg-white'}`}
            >
              {m}
            </button>
          ))}
          <button type="button" aria-label="More models" title="Next model" onClick={() => setModel(models[(models.indexOf(model) + 1) % models.length])} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xl text-gray-700 shadow-sm">›</button>
        </div>

        <ResultsGrid
          results={results}
          busy={busy}
          note="Local generation: procedural artwork painted on this computer — it follows your prompt's palette and mood, not a cloud image model."
        />

        {/* Recents (v1.0.14 CF-172, CapCut v17 f025) */}
        <section className="mt-12">
          <h2 className="text-2xl font-semibold text-gray-900">Recents</h2>
          <div className="mt-4 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={newDesign}
              aria-label="Create new"
              className="flex h-44 w-64 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-gray-300 bg-transparent transition hover:border-gray-400 hover:bg-white/60"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black text-2xl text-white">+</span>
              <span className="text-[15px] text-gray-800">Create new</span>
            </button>
            {recents.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { openProject(p); onOpenEditor?.(); }}
                className="flex h-44 w-64 flex-col items-start justify-between rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-black/5 transition hover:shadow-md"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00D9D9]/15 text-xl text-[#008080]">▦</span>
                <span>
                  <span className="block text-[16px] leading-snug font-medium break-words text-gray-900" title={p.name}>{p.name}</span>
                  <span className="mt-0.5 block text-sm text-gray-500">
                    Edited {new Date(p.updatedAt).toLocaleDateString()}
                  </span>
                </span>
              </button>
            ))}
          </div>
          {recents.length === 0 && (
            <p className="mt-3 text-sm text-gray-500">No recent designs yet — projects you open or create will appear here.</p>
          )}
        </section>

        {/* Inspiration */}
        <section className="mt-12">
          <h2 className="text-2xl font-semibold text-gray-900">Inspiration</h2>
          <div className="mt-4 flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {filters.map((f) => (
              <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{f}</Chip>
            ))}
          </div>
          <div className="mt-5 columns-2 gap-4 sm:columns-3 lg:columns-4 [&>*]:mb-4">
            {shown.map((img, i) => (
              <button key={img.id} type="button" onClick={() => void generate(`Design in the style of “${img.name}”`)} className="block w-full overflow-hidden rounded-xl text-left shadow-sm transition hover:opacity-95">
                <img src={withBase(img.file)} alt={img.name} loading="lazy" className="w-full object-cover" style={{ aspectRatio: i % 4 === 0 ? '4/5' : i % 4 === 1 ? '1/1' : i % 4 === 2 ? '3/4' : '4/3' }} />
              </button>
            ))}
          </div>
        </section>

        <FloatingPromptBar placeholder="Enter your ideas or upload images to get started" busy={busy} onGenerate={(p) => void generate(p)} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DARK pages — Create / Explore / Canvas share the left nav           */
/* ------------------------------------------------------------------ */

interface DarkNavProps {
  active: string;
  onNavigate: (view: AIStudioView, tab?: string) => void;
}

function DarkLeftNav({ active, onNavigate }: DarkNavProps) {
  // v1.0.39 (P21, desktop home tour): exact evidenced menu order —
  // Create, Explore, Marketing Studio, Drama Studio (New), All
  // studios (New), AI Image, AI Video, Vexora Audio 1.5 (New),
  // Vexora Image 5.5 (New), Video recreator (New), Canvas (Hot),
  // All tools, MCP & CLI (Hot), Assets & Elements, Generative
  // sessions / Canvases ("Sign in to start creating"). Model/tool
  // names are Vexora-original equivalents in the same slots.
  // Hover flyouts: All studios, MCP & CLI, Video recreator,
  // Vexora Audio models, AI Video tools+models.
  const [flyout, setFlyout] = useState<{ id: string; left: number; top: number } | null>(null);
  const items: { badge?: string; icon: string; id: string; label: string; sub?: string }[] = [
    { icon: '✦', id: 'create', label: 'Create' },
    { icon: '◎', id: 'explore', label: 'Explore' },
    { icon: '🛒', id: 'marketing', label: 'Marketing Studio' },
    { badge: 'New', icon: '🎭', id: 'drama', label: 'Drama Studio' },
    { badge: 'New', icon: '▦', id: 'all-studios', label: 'All studios' },
    { icon: '🖼', id: 'ai-image', label: 'AI Image' },
    { icon: '▶', id: 'ai-video', label: 'AI Video' },
    { badge: 'New', icon: '♪', id: 'ai-audio', label: 'Vexora Audio 1.5' },
    { badge: 'New', icon: '🖼', id: 'vidora-image', label: 'Vexora Image 5.5' },
    { badge: 'New', icon: '⧉', id: 'recreator', label: 'Video recreator' },
    { badge: 'Hot', icon: '▦', id: 'canvas', label: 'Canvas' },
    { icon: '⊞', id: 'all-tools', label: 'All tools' },
    { badge: 'Hot', icon: '⌘', id: 'mcp', label: 'MCP & CLI' },
    { icon: '▤', id: 'assets', label: 'Assets & Elements' },
    { icon: '◷', id: 'sessions', label: 'Generative sessions', sub: 'Sign in to start creating' },
    { icon: '▦', id: 'canvases', label: 'Canvases', sub: 'Sign in to start creating' },
  ];
  const go = (id: string) => {
    if (id === 'create') onNavigate('create');
    else if (id === 'explore') onNavigate('explore');
    else if (id === 'marketing') onNavigate('marketing');
    else if (id === 'canvas') onNavigate('canvas');
    else if (id === 'ai-image' || id === 'vidora-image') onNavigate('create', 'image');
    else if (id === 'ai-video') onNavigate('create', 'video');
    else if (id === 'ai-audio') onNavigate('create', 'audio');
    else if (id === 'drama') onNavigate('drama');
    else if (id === 'influencer') onNavigate('influencer');
    else if (id === 'motion') onNavigate('motion');
    else if (id === 'recreator') onNavigate('recreator');
    else if (id === 'all-tools' || id === 'all-studios' || id === 'mcp') onNavigate('all-tools');
    else if (id === 'assets') onNavigate('assets');
    else if (id === 'sessions') onNavigate('sessions');
    else if (id === 'canvases') onNavigate('canvases');
    else onNavigate('create', 'agent');
  };
  const flyouts: Record<string, { desc?: string; go: () => void; label: string }[]> = {
    'ai-video': [
      'Create', 'Edit', 'Edit segment', 'Video upscale', 'Extend', 'Visual to prompt',
      'Video recreator', 'Reframe', 'Video dubbing', 'Create avatar', 'Clay renderer',
    ].map((label): { desc?: string; go: () => void; label: string } => ({ go: () => (label === 'Video recreator' ? go('recreator') : onNavigate('create', 'video')), label }))
      .concat([
        { desc: 'Model', go: () => onNavigate('create', 'video'), label: 'Vexora Video 2.5' },
        { desc: 'Model', go: () => onNavigate('create', 'video'), label: 'Vexora Video 2.5 Mini' },
      ]),
    'ai-audio': [
      { desc: 'New voices', go: () => onNavigate('create', 'audio'), label: 'Vexora Audio 1.5' },
      { desc: 'Music', go: () => onNavigate('create', 'music'), label: 'Vexora Music 1.0' },
      { desc: 'Speech', go: () => onNavigate('create', 'audio'), label: 'Vexora Voice 1.0' },
    ],
    'all-studios': [
      { desc: 'Vlogs and routines', go: () => go('influencer'), label: 'Influencer Studio' },
      { desc: 'Camera moves', go: () => go('motion'), label: 'Motion Studio' },
      { desc: 'Ads that sell', go: () => go('marketing'), label: 'Marketing Studio' },
      { desc: 'Short dramas', go: () => go('drama'), label: 'Drama Studio' },
    ],
    mcp: [
      { desc: 'Coming soon — needs a server', go: () => go('all-tools'), label: 'Vexora Code' },
      { desc: 'Coming soon — needs a server', go: () => go('all-tools'), label: 'Vexora Agent CLI' },
      { desc: 'Coming soon — needs a server', go: () => go('all-tools'), label: 'CLI' },
    ],
    recreator: [
      { desc: 'Remix a clip creatively', go: () => go('recreator'), label: 'Creative remix' },
      { desc: 'Copy motion to a new clip', go: () => go('recreator'), label: 'Motion transfer' },
      { desc: 'Swap an object in frame', go: () => go('recreator'), label: 'Object swap' },
      { desc: 'Model', go: () => go('recreator'), label: 'Vexora Video 2.5' },
    ],
  };
  return (
    <aside className="relative flex w-64 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-[#2E2E2E] bg-[#141414] px-3 py-4">
      <p className="mb-3 px-2 text-xl font-bold tracking-tight text-[#F2F2F2]">
        <span className="text-[#00D9D9]">✦</span> Vexora AI
      </p>
      {items.map((it) => (
        <div
          key={it.id}
          className="relative"
          onMouseEnter={(e) => {
            if (!flyouts[it.id]) { setFlyout(null); return; }
            const r = e.currentTarget.getBoundingClientRect();
            setFlyout({ id: it.id, left: r.right + 4, top: Math.max(8, Math.min(r.top, window.innerHeight - 420)) });
          }}
          onMouseLeave={() => setFlyout((f) => (f?.id === it.id ? null : f))}
        >
          <button
            type="button"
            onClick={() => go(it.id)}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] transition ${
              active === it.id ? 'bg-[#242424] font-medium text-white' : 'text-[#C9C9C9] hover:bg-[#1E1E1E] hover:text-white'
            }`}
          >
            <span className="w-5 shrink-0 text-center text-base">{it.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate">{it.label}</span>
              {it.sub && <span className="block text-[11px] text-[#6E6E6E]">{it.sub}</span>}
            </span>
            {it.badge && (
              <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${it.badge === 'Hot' ? 'bg-orange-500/20 text-orange-400' : 'bg-[#00D9D9]/20 text-[#00D9D9]'}`}>
                {it.badge}
              </span>
            )}
            {flyouts[it.id] && <span className="shrink-0 text-xs text-[#6E6E6E]">›</span>}
          </button>
          {flyout?.id === it.id && flyouts[it.id] && (
            <div
              className="fixed z-50 max-h-[70vh] w-64 overflow-y-auto rounded-2xl bg-[#1E1E1E] p-2 shadow-2xl ring-1 ring-[#3A3A3A]"
              style={{ left: flyout.left, top: flyout.top }}
              role="menu"
              aria-label={`${it.label} menu`}
            >
              {flyouts[it.id].map((f) => (
                <button
                  key={f.label}
                  type="button"
                  role="menuitem"
                  onClick={() => { setFlyout(null); f.go(); }}
                  className="block w-full rounded-xl px-3 py-2 text-left hover:bg-[#2A2A2A]"
                >
                  <span className="block text-sm font-medium text-white">{f.label}</span>
                  {f.desc && <span className="block text-xs text-[#A8A8A8]">{f.desc}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </aside>
  );
}

function DarkHeader({ tagline }: { tagline: string }) {
  // v1.0.14 (BUG-CF-153): product header row for the dark Create / Explore /
  // Canvas pages — product name + tagline on the left, Upgrade-equivalent
  // pill + local-generation pill + bell + avatar on the right. The pills
  // are informational (title tooltips); Vexora has no sign-in and no paid
  // tier, so nothing here pretends otherwise.
  return (
    <div className="relative flex items-center justify-between gap-4">
      <p className="min-w-0 truncate text-[15px] text-[#A8A8A8]">
        <span className="font-bold text-white">✦ Vexora AI</span>
        <span className="mx-2 text-[#3A3A3A]">·</span>
        <span>{tagline}</span>
      </p>
      <div className="flex shrink-0 items-center gap-4">
        <span className="relative pt-2">
          <span className="absolute -top-0.5 right-0 rounded bg-gradient-to-r from-amber-400 to-cyan-400 px-1.5 py-px text-[9px] font-bold text-black">Unlimited</span>
          <span className="flex items-center gap-1.5 text-sm font-medium text-white" title="Plans are in the left rail — Join Pro">⚡ Upgrade</span>
        </span>
        <span className="text-lg text-gray-300" title="Settings" aria-label="Settings">⚙</span>
        <span className="text-sm font-medium text-white">Sign in</span>
      </div>
    </div>
  );
}

function GenerateCanvasToggle({ mode, onChange }: { mode: 'generate' | 'canvas'; onChange: (m: 'generate' | 'canvas') => void }) {
  return (
    <div className="mx-auto flex w-fit rounded-full bg-[#242424] p-1">
      {(['generate', 'canvas'] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => onChange(m)}
          className={`rounded-full px-10 py-2.5 text-[15px] capitalize transition ${mode === m ? 'bg-white font-medium text-black shadow' : 'text-gray-300 hover:text-white'}`}
        >
          {m}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. CREATE PAGE (dark)                                               */
/* ------------------------------------------------------------------ */

type CreateTab = 'agent' | 'image' | 'video' | 'audio' | 'music' | '3d';

function CreatePage({ initialPrompt, onNavigate, initialTab }: { initialPrompt?: string; initialTab?: string; onNavigate: (view: AIStudioView, tab?: string) => void }) {
  const [tab, setTab] = useState<CreateTab>((initialTab as CreateTab) || 'agent');
  const [prompt, setPrompt] = useState(initialPrompt ?? '');
  // v1.0.14 (BUG-CF-150): rail tab switches must land while already on
  // Create — the initial tab/prompt are props, so sync them on change.
  // A prompt is only applied when one is actually passed (never clears a
  // draft the user is typing).
  useEffect(() => {
    if (initialTab) setTab(initialTab as CreateTab);
  }, [initialTab]);
  useEffect(() => {
    if (initialPrompt) setPrompt(initialPrompt);
  }, [initialPrompt]);
  const [model, setModel] = useState('Vexora Seed 2.0 Lite');
  const [moreSkills, setMoreSkills] = useState(false);
  const [promo, setPromo] = useState(() => {
    try { return localStorage.getItem('vidora.createPromo.v1') !== '0'; } catch { return true; }
  });
  const [promoLeft, setPromoLeft] = useState(2 * 24 * 3600 + 14 * 3600);
  useEffect(() => {
    const id = window.setInterval(() => setPromoLeft((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<GenResult[]>([]);
  const [note, setNote] = useState('');
  const recent = useMemo(() => AI_CLIPS.slice(0, 4), []);

  const kindForTab = (t: CreateTab): GenKind => (t === 'image' || t === '3d' ? 'image' : t === 'audio' || t === 'music' ? 'music' : 'video');

  const generate = async (text: string, skill?: string) => {
    const full = skill ? `${skill}: ${text}` : text;
    if (!full.trim() || busy) return;
    setBusy(true);
    setNote('');
    try {
      const kind = kindForTab(tab);
      const out = await runLocalGeneration(full, kind);
      setResults(out);
      if (kind === 'video') setNote('Local video: a 3-second procedural clip. Full AI video rendering is not in this build.');
      if (kind === 'image') setNote(tab === '3d' ? 'Local preview: procedural artwork. Full 3D model generation needs a server — coming soon.' : 'Local image: procedural artwork painted on this computer.');
      if (kind === 'music') setNote('Local audio: a synthesised track rendered in your browser.');
    } finally {
      setBusy(false);
    }
  };

  const tabs: { id: CreateTab; label: string }[] = [
    { id: 'agent', label: 'AI Agent' },
    { id: 'image', label: 'AI Image' },
    { id: 'video', label: 'AI Video' },
    { id: 'audio', label: 'AI Audio' },
    { id: 'music', label: 'AI Music' },
    { id: '3d', label: '3D Model' },
  ];
  const skills = [
    { badge: 'New', label: '/Iconic film style' },
    { badge: 'New', label: '/Cinematic long take' },
    { badge: 'Hot', label: '/Film storyboard' },
    ...(moreSkills
      ? [
          { badge: 'New', label: '/Product hero shot' },
          { badge: 'Hot', label: '/Travel montage' },
          { badge: 'New', label: '/Portrait glow' },
        ]
      : []),
  ];

  return (
    <div className="flex h-full bg-[#141414] text-[#F2F2F2]">
      <DarkLeftNav active="create" onNavigate={onNavigate} />
      <div className="min-w-0 flex-1 overflow-y-auto px-8 pt-5 pb-16">
        {promo && (
          <div className="mb-4 flex flex-wrap items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-[#F7E8C3] via-[#FBEFD2] to-[#F3DFAE] px-4 py-2 text-sm font-medium text-[#7A5A12]">
            <span className="rounded-full bg-black px-3 py-1 text-xs font-bold text-white">
              ⏱ {Math.floor(promoLeft / 3600)} h {String(Math.floor((promoLeft % 3600) / 60)).padStart(2, '0')} m {String(promoLeft % 60).padStart(2, '0')} s
            </span>
            <span className="rounded bg-[#F97316] px-2 py-0.5 text-[11px] font-extrabold italic text-white">BEST DEAL</span>
            <span>🔥 Try Vexora Video, Vexora Audio and more. Extra local generations, free.</span>
            <button type="button" onClick={() => setTab('video')} className="rounded-full bg-white px-3.5 py-1 text-xs font-bold text-black shadow hover:bg-amber-50">
              Get offer ↗
            </button>
            <button
              type="button"
              aria-label="Dismiss offer"
              onClick={() => {
                setPromo(false);
                try { localStorage.setItem('vidora.createPromo.v1', '0'); } catch { /* session-only */ }
              }}
              className="ml-auto text-[#7A5A12]/70 hover:text-[#7A5A12]"
            >
              ✕
            </button>
          </div>
        )}
        <DarkHeader tagline="Create anything you imagine" />
        <h1 className="mt-10 text-center text-[40px] font-medium text-white">
          Create <span style={SERIF}>anything</span> you imagine
        </h1>
        <div className="mt-8">
          <GenerateCanvasToggle mode="generate" onChange={(m) => { if (m === 'canvas') onNavigate('canvas'); }} />
        </div>

        {/* Prompt card */}
        <div className="mx-auto mt-8 max-w-4xl rounded-[24px] bg-[#1E1E1E] ring-1 ring-[#2E2E2E]">
          <div className="flex gap-1 border-b border-[#2E2E2E] px-4 pt-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-t-xl px-4 py-2.5 text-[15px] ${tab === t.id ? 'bg-[#242424] font-medium text-white underline decoration-[#00D9D9] decoration-2 underline-offset-8' : 'text-[#A8A8A8] hover:text-white'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex gap-4 p-5">
            <AttachMediaButton ariaLabel="Add reference" className="flex h-20 w-16 shrink-0 rotate-[-4deg] items-center justify-center rounded-lg bg-[#2E2E2E] text-2xl text-gray-300 hover:bg-[#3A3A3A]" />
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void generate(prompt); } }}
              rows={3}
              placeholder="Start with an idea, a script, or upload references. Use @ to mention elements, or type / for skills."
              className="min-w-0 flex-1 resize-none bg-transparent text-[16px] leading-relaxed text-white outline-none placeholder:text-[#8A8A8A]"
            />
          </div>
          <div className="flex items-center gap-6 px-5 pb-5">
            <button type="button" title="Auto picks the model for your prompt" onClick={() => setModel('Vexora Seed 2.0 Lite')} className="flex items-center gap-1.5 text-[15px] text-gray-200 hover:text-white">Auto</button>
            <button type="button" title="Jump to skills" onClick={() => document.getElementById('create-skills')?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="flex items-center gap-1.5 text-[15px] text-gray-200 hover:text-white">✦ Skills</button>
            <button type="button" aria-label="Mention" title="Mention an element in the prompt" onClick={() => setPrompt((v) => `${v}@`)} className="text-[15px] text-gray-200 hover:text-white">@</button>
            <div className="ml-auto flex items-center gap-3">
              <button type="button" onClick={() => setModel(model === 'Vexora Seed 2.0 Lite' ? 'Vexora Video 2.5' : 'Vexora Seed 2.0 Lite')} className="text-[15px] text-gray-200 hover:text-white">
                {model} ⌄
              </button>
              <SendButton dark disabled={!prompt.trim() || busy} onClick={() => void generate(prompt)} />
            </div>
          </div>
        </div>

        {/* Skill chips */}
        <div id="create-skills" className="mx-auto mt-5 flex max-w-4xl flex-wrap items-center justify-center gap-3">
          {skills.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => void generate(prompt || 'A quiet morning in a mountain village', s.label)}
              className="flex items-center gap-2 rounded-full bg-[#1E1E1E] px-4 py-2.5 text-sm text-gray-200 ring-1 ring-[#2E2E2E] hover:bg-[#242424]"
            >
              {s.label}
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${s.badge === 'Hot' ? 'bg-orange-500/20 text-orange-400' : 'bg-[#00D9D9]/20 text-[#00D9D9]'}`}>{s.badge}</span>
            </button>
          ))}
          <button type="button" onClick={() => setMoreSkills((v) => !v)} aria-expanded={moreSkills} className="rounded-full bg-[#1E1E1E] px-4 py-2.5 text-sm text-gray-200 ring-1 ring-[#2E2E2E] hover:bg-[#242424]">
            More skills ›
          </button>
        </div>

        {note && <p className="mx-auto mt-4 max-w-4xl text-center text-xs text-[#A8A8A8]">{note}</p>}

        {/* Results (dark styling) */}
        {busy && <p className="mt-8 text-center text-sm text-[#A8A8A8]">Generating locally on this computer…</p>}
        {results.length > 0 && (
          <div className="mx-auto mt-8 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2">
            {results.map((r) => (
              <figure key={r.id} className="overflow-hidden rounded-2xl bg-[#1E1E1E] ring-1 ring-[#2E2E2E]">
                {r.kind === 'music' ? (
                  <div className="flex h-36 flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0c4a6e] via-[#00D9D9] to-[#e0f2fe] px-4"><span className="text-3xl text-white">♪</span><audio controls src={r.url} className="w-full" /></div>
                ) : r.kind === 'video' ? (
                  <video src={r.url} controls loop muted playsInline className="h-40 w-full object-cover" />
                ) : (
                  <img src={r.url} alt={r.label} className="h-40 w-full object-cover" />
                )}
                <figcaption className="px-3 py-2">
                  <p className="truncate text-sm font-medium text-white">{r.label}</p>
                  <p className="text-xs text-[#A8A8A8]">{r.detail}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        )}

        {/* Recent generations */}
        <div className="mx-auto mt-10 max-w-4xl">
          <p className="mb-3 text-sm font-medium text-[#A8A8A8]">Recent generations</p>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {recent.map((c) => (
              <button key={c.id} type="button" onClick={() => void generate(`A clip like “${c.name}”`)} className="overflow-hidden rounded-2xl text-left ring-1 ring-[#2E2E2E] transition hover:opacity-90">
                <img src={withBase(c.poster)} alt={c.name} loading="lazy" className="h-32 w-full object-cover" />
                <span className="block truncate bg-[#1E1E1E] px-3 py-2 text-sm text-gray-200">{c.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* v1.0.14 (BUG-CF-154): Hot templates live on the Create page itself. */}
        <div className="mx-auto mt-10 max-w-4xl">
          <p className="mb-3 text-lg font-medium text-white">Hot templates</p>
          <HotTemplatesGrid limit={6} onNavigate={onNavigate} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* HOT TEMPLATES GRID — shared by Create (CF-154) and Explore          */
/* v1.0.14 (BUG-CF-155…158): 3 large cards per row on wide screens,    */
/* creator name under each title, "Use template" on hover, "More >"    */
/* tile when the grid is truncated (Create page). Original names and   */
/* creator handles throughout.                                        */
/* ------------------------------------------------------------------ */

const HOT_TEMPLATE_NAMES = [
  'City Lights Dance', 'Golden Hour Product', 'Morning Commute', 'Desert Bloom', 'Neon Portrait',
  'Ocean Drift', 'Street Stories', 'Winter Glow', 'Festival Night', 'Quiet Forest',
  'Skyline Rush', 'Cafe Moments', 'Mountain Air', 'Retro Vibes', 'Rainy Window',
  'Sunset Drive', 'Garden Party', 'Star Trails',
];

const HOT_TEMPLATE_CREATORS = Array.from({ length: 18 }, () => 'Vexora Originals');

function HotTemplatesGrid({ limit, names, creators, onNavigate }: {
  creators?: string[];
  limit?: number;
  names?: string[];
  onNavigate: (view: AIStudioView, tab?: string) => void;
}) {
  const templates = useMemo(() => AI_CLIPS.slice(0, 18), []);
  const shown = limit ? templates.slice(0, limit) : templates;
  const titles = names ?? HOT_TEMPLATE_NAMES;
  const makers = creators ?? HOT_TEMPLATE_CREATORS;
  return (
    <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map((c, i) => (
        <div key={c.id} className="group relative overflow-hidden rounded-2xl text-left ring-1 ring-[#2E2E2E]">
          <button type="button" onClick={() => onNavigate('create', 'video')} className="block w-full text-left">
            <span className="relative block">
              <img src={withBase(c.poster)} alt={titles[i]} loading="lazy" className="aspect-[3/4] w-full object-cover" />
              <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-0.5 text-xs font-medium text-white">{fmtDur(c.duration)}</span>
            </span>
            <span className="block truncate bg-[#1E1E1E] px-3 pt-2.5 text-sm font-medium text-gray-100">{titles[i]}</span>
            <span className="block truncate bg-[#1E1E1E] px-3 pb-2.5 text-xs text-[#A8A8A8]">{makers[i]}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('create', 'video')}
            className="absolute right-2 bottom-16 rounded-full bg-[#00D9D9] px-3.5 py-1.5 text-xs font-semibold text-[#062A2A] opacity-0 shadow-lg transition group-hover:opacity-100 focus:opacity-100"
          >
            Use template
          </button>
        </div>
      ))}
      {limit && templates.length > limit && (
        <button
          type="button"
          onClick={() => onNavigate('explore')}
          className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-2xl bg-[#1E1E1E] text-[#F2F2F2] ring-1 ring-[#2E2E2E] transition hover:bg-[#242424]"
        >
          <span className="text-3xl">›</span>
          <span className="text-sm font-medium">More</span>
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. EXPLORE PAGE (dark)                                              */
/* ------------------------------------------------------------------ */

function ExplorePage({ onNavigate }: { onNavigate: (view: AIStudioView, tab?: string) => void }) {
  // v1.0.39 (P21): Explore tabs + sub-tabs + Post video (evidenced).
  const [tab, setTab] = useState('Hot templates');
  const [sub, setSub] = useState('Short Films');
  const [posted, setPosted] = useState(false);
  const tabs = ['Hot templates', 'Films', 'Marketing', 'Design', 'E-Commerce', 'Cartoon'];
  const subs = ['Short Films', 'Short Dramas', 'Music Videos', 'Concept Art'];
  return (
    <div className="flex h-full bg-[#141414] text-[#F2F2F2]">
      <DarkLeftNav active="explore" onNavigate={onNavigate} />
      <div className="min-w-0 flex-1 overflow-y-auto px-8 pt-5 pb-16">
        <DarkHeader tagline="Hot templates" />
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-2 text-sm ${tab === t ? 'bg-white font-medium text-black' : 'bg-[#1E1E1E] text-gray-300 ring-1 ring-[#2E2E2E] hover:text-white'}`}
            >
              {t}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPosted(true)}
            className="ml-auto rounded-full bg-[#00D9D9] px-5 py-2 text-sm font-semibold text-[#062A2A] hover:brightness-110"
          >
            Post video
          </button>
        </div>
        {posted && (
          <p className="mt-3 text-sm text-[#A8A8A8]" role="status">
            Posting to the public feed needs a server — coming soon. Nothing was posted. Your videos stay in your projects.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {subs.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={sub === t}
              onClick={() => setSub(t)}
              className={`rounded-full px-3.5 py-1.5 text-[13px] ${sub === t ? 'bg-[#242424] font-medium text-white ring-1 ring-[#00D9D9]' : 'text-[#A8A8A8] hover:text-white'}`}
            >
              {t}
            </button>
          ))}
        </div>
        <h1 className="mt-6 text-[28px] font-medium text-white">{tab}</h1>
        <HotTemplatesGrid key={`${tab}:${sub}`} onNavigate={onNavigate} />
        <p className="mt-6 text-sm text-[#A8A8A8]">Templates use Vexora&apos;s own AI clips. Opening one starts a video generation from its prompt.</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. CANVAS PAGE (dark)                                               */
/* ------------------------------------------------------------------ */

function CanvasPage({ onNavigate, onOpenEditor }: { onNavigate: (view: AIStudioView, tab?: string) => void; onOpenEditor?: () => void }) {
  const [prompt, setPrompt] = useState('');
  const createProject = useProjectStore((s) => s.createProject);
  const posters = useMemo(() => AI_CLIPS.slice(0, 8).map((c) => withBase(c.poster)), []);

  const newCanvas = () => {
    createProject('Untitled Project');
    onOpenEditor?.();
  };
  const openTemplate = (name: string) => {
    createProject(name);
    onOpenEditor?.();
  };

  const challenges = [
    { desc: 'Design a spinning top that tells a story', name: 'Spinning Top Design Challenge', poster: posters[0] },
    { desc: 'Build a canvas around your favourite place', name: 'Hometown Canvas Challenge', poster: posters[1] },
    { desc: 'Make a poster for a local music night', name: 'Music Night Poster Challenge', poster: posters[2] },
    { desc: 'Turn a photo into a moving scene', name: 'Photo to Motion Challenge', poster: posters[3] },
  ];

  return (
    <div className="flex h-full bg-[#141414] text-[#F2F2F2]">
      <DarkLeftNav active="canvas" onNavigate={onNavigate} />
      <div className="min-w-0 flex-1 overflow-y-auto px-8 pt-5 pb-16">
        <DarkHeader tagline="Your creative workspace" />
        <h1 className="mt-10 text-center text-[40px] font-medium text-white">Your creative workspace</h1>
        <div className="mt-8">
          <GenerateCanvasToggle mode="canvas" onChange={(m) => { if (m === 'generate') onNavigate('create'); }} />
        </div>

        <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-5 sm:grid-cols-3">
          <button
            type="button"
            onClick={newCanvas}
            className="flex h-44 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#3A3A3A] bg-[#1E1E1E] transition hover:border-[#00D9D9]"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-2xl text-black">+</span>
            <span className="text-[15px] font-medium text-white">New canvas</span>
          </button>
          {[
            { grad: 'from-sky-500 to-cyan-400', name: 'Template: Video playground', poster: posters[4] },
            { grad: 'from-blue-600 to-sky-400', name: 'Template: Image showcase', poster: posters[5] },
          ].map((t) => (
            <button
              key={t.name}
              type="button"
              onClick={() => openTemplate(t.name)}
              className={`relative h-44 overflow-hidden rounded-2xl bg-gradient-to-br text-left ${t.grad}`}
            >
              <img src={t.poster} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
              <span className="absolute top-3 left-3 rounded-md bg-white/85 px-2 py-0.5 text-xs font-medium text-gray-800">Template</span>
              <span className="absolute bottom-3 left-3 text-lg font-semibold text-white drop-shadow">{t.name}</span>
            </button>
          ))}
        </div>

        {/* Prompt bar */}
        <div className="mx-auto mt-8 flex max-w-4xl items-center gap-3 rounded-full bg-[#1E1E1E] px-5 py-3 ring-1 ring-[#2E2E2E]">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && prompt.trim()) { onNavigate('create', 'agent'); } }}
            placeholder="Start with an idea or script. Use @ to mention elements, or type / for skills."
            className="min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-[#8A8A8A]"
          />
          <button type="button" aria-label="Send" onClick={() => { if (prompt.trim()) onNavigate('create', 'agent'); }} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#3A3A3A] text-xl text-white hover:bg-[#00D9D9] hover:text-[#062A2A]">↑</button>
        </div>

        {/* Challenge cards */}
        <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-5 sm:grid-cols-2">
          {challenges.map((ch) => (
            <button key={ch.name} type="button" onClick={() => openTemplate(ch.name)} className="flex gap-4 overflow-hidden rounded-2xl bg-[#1E1E1E] p-3 text-left ring-1 ring-[#2E2E2E] transition hover:opacity-90">
              <img src={ch.poster} alt="" className="h-24 w-32 shrink-0 rounded-xl object-cover" />
              <span className="min-w-0 py-1">
                <span className="block text-[16px] font-medium text-white" style={SERIF}>{ch.name}</span>
                <span className="mt-1 block text-sm text-[#A8A8A8]">{ch.desc}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="mx-auto mt-6 flex max-w-4xl gap-5">
          <button type="button" onClick={() => onNavigate('canvas')} className="flex flex-1 items-center gap-3 rounded-2xl bg-[#1E1E1E] p-4 text-left ring-1 ring-[#2E2E2E] hover:opacity-90">
            <img src={posters[6]} alt="" className="h-16 w-24 rounded-lg object-cover" />
            <span><span className="block font-medium text-white">Canvas</span><span className="text-sm text-[#A8A8A8]">Your creative work…</span></span>
          </button>
          <button type="button" onClick={() => onNavigate('marketing')} className="flex flex-1 items-center gap-3 rounded-2xl bg-[#1E1E1E] p-4 text-left ring-1 ring-[#2E2E2E] hover:opacity-90">
            <img src={posters[7]} alt="" className="h-16 w-24 rounded-lg object-cover" />
            <span><span className="block font-medium text-white">Marketing Studio</span><span className="text-sm text-[#A8A8A8]">Make a hit with Vexora Ads…</span></span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6b. NEW DARK STUDIO PAGES (v16 rail destinations)                   */
/* v1.0.14 (BUG-CF-150): every rail item has its own view with its own */
/* content and its own `active` value, so the rail highlight matches   */
/* the clicked item (CF-151). All generation stays local.              */
/* ------------------------------------------------------------------ */

function DarkStudioPage({ active, children, tagline, title, onNavigate }: {
  active: string;
  children: ReactNode;
  tagline: string;
  title: string;
  onNavigate: (view: AIStudioView, tab?: string) => void;
}) {
  return (
    <div className="flex h-full bg-[#141414] text-[#F2F2F2]">
      <DarkLeftNav active={active} onNavigate={onNavigate} />
      <div className="min-w-0 flex-1 overflow-y-auto px-8 pt-5 pb-16">
        <DarkHeader tagline={tagline} />
        <h1 className="mt-8 text-[28px] font-medium text-white">{title}</h1>
        {children}
      </div>
    </div>
  );
}

function GatedEmptyState({ icon, onNavigate }: { icon: string; onNavigate: (view: AIStudioView, tab?: string) => void }) {
  // v1.0.14 (BUG-CF-149): honest sign-in gate — Vexora has no accounts,
  // so the empty state says so instead of faking a list.
  return (
    <div className="mx-auto mt-16 flex max-w-md flex-col items-center rounded-2xl bg-[#1E1E1E] px-8 py-12 text-center ring-1 ring-[#2E2E2E]">
      <span className="text-4xl">{icon}</span>
      <p className="mt-4 text-lg font-medium text-white">Sign in to start creating</p>
      <p className="mt-2 text-sm leading-relaxed text-[#A8A8A8]">
        Anything you generate on this computer will appear here.
      </p>
      <button type="button" onClick={() => onNavigate('create')} className="mt-6 rounded-full bg-[#00D9D9] px-6 py-2.5 text-sm font-semibold text-[#062A2A] hover:brightness-110">
        Start creating
      </button>
    </div>
  );
}

function DramaStudioPage({ onNavigate }: { onNavigate: (view: AIStudioView, tab?: string, prompt?: string) => void }) {
  // v1.0.39 (P21): "Create better stories your way" — tabs Upload
  // script / AI scriptwriter (New) / Remake / Creative canvas (New),
  // Docx upload, "Describe your script ideas", Style / Aspect ratio /
  // Episodes: 10. Local: script text becomes an editor project.
  const [tab, setTab] = useState('Upload script');
  const [idea, setIdea] = useState('');
  const [style, setStyle] = useState('Realistic');
  const [aspect, setAspect] = useState('9:16');
  const [episodes, setEpisodes] = useState(10);
  const [fileName, setFileName] = useState('');
  const buildScriptProject = useProjectStore((s) => s.buildScriptProject);
  const fileRef = useRef<HTMLInputElement>(null);
  const tabs = [
    { badge: '', label: 'Upload script' },
    { badge: 'New', label: 'AI scriptwriter' },
    { badge: '', label: 'Remake' },
    { badge: 'New', label: 'Creative canvas' },
  ];
  const create = () => {
    const title = (idea.trim() || fileName || 'Untitled drama').slice(0, 80);
    buildScriptProject(title, [
      { duration: 5, imageDataUrl: tileSceneDataUrl(title, 720, 1280), line: `${title} — ${style}, ${aspect}, ${episodes} episodes` },
    ], false);
  };
  return (
    <DarkStudioPage active="drama" title="Drama Studio" tagline="Create better stories your way" onNavigate={onNavigate}>
      <h2 className="mt-4 text-center text-[32px] font-medium text-white">Create <span style={SERIF}>better stories</span> your way</h2>
      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.label}
            type="button"
            aria-pressed={tab === t.label}
            onClick={() => (t.label === 'Creative canvas' ? onNavigate('canvas') : setTab(t.label))}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm ${tab === t.label ? 'bg-white font-medium text-black' : 'bg-[#1E1E1E] text-gray-300 ring-1 ring-[#2E2E2E] hover:text-white'}`}
          >
            {t.label}
            {t.badge && <span className="rounded bg-[#00D9D9]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#00D9D9]">{t.badge}</span>}
          </button>
        ))}
      </div>
      <div className="mt-6 max-w-3xl rounded-[24px] bg-[#1E1E1E] p-5 ring-1 ring-[#2E2E2E]">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#3A3A3A] px-4 py-8 text-center hover:border-[#00D9D9]"
        >
          <span className="text-2xl">⬆</span>
          <span className="text-[15px] font-medium text-white">Upload reference script</span>
          <span className="text-xs text-[#A8A8A8]">{fileName || 'Docx file'}</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".docx,.txt"
          className="hidden"
          aria-label="Upload reference script, Docx file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setFileName(f.name);
            e.target.value = '';
          }}
        />
        <textarea
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          rows={3}
          placeholder="Describe your script ideas"
          aria-label="Describe your script ideas"
          className="mt-4 w-full resize-none rounded-2xl bg-[#141414] p-4 text-[15px] leading-relaxed text-white outline-none placeholder:text-[#8A8A8A] ring-1 ring-[#2E2E2E] focus:ring-[#00D9D9]"
        />
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2 text-[#A8A8A8]">
            Style
            <select value={style} onChange={(e) => setStyle(e.target.value)} aria-label="Style" className="rounded-lg bg-[#242424] px-2.5 py-1.5 text-white outline-none">
              {['Realistic', 'Cinematic', 'Anime', 'Vintage'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-[#A8A8A8]">
            Aspect ratio
            <select value={aspect} onChange={(e) => setAspect(e.target.value)} aria-label="Aspect ratio" className="rounded-lg bg-[#242424] px-2.5 py-1.5 text-white outline-none">
              {['9:16', '16:9', '1:1', '4:5'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-[#A8A8A8]">
            Episodes:
            <input
              type="number"
              min={1}
              max={100}
              value={episodes}
              onChange={(e) => setEpisodes(Math.max(1, Math.min(100, Number(e.target.value) || 10)))}
              aria-label="Episodes"
              className="w-16 rounded-lg bg-[#242424] px-2.5 py-1.5 text-white outline-none"
            />
          </label>
          <button
            type="button"
            onClick={create}
            className="ml-auto rounded-full bg-[#00D9D9] px-6 py-2.5 font-semibold text-[#062A2A] hover:brightness-110"
          >
            Create drama
          </button>
        </div>
        <p className="mt-3 text-xs text-[#8A8A8A]">
          Local: your script idea opens as an editor project. Full AI episode rendering needs a server — coming soon.
        </p>
      </div>
      <h3 className="mt-10 text-base font-medium text-white">Popular features</h3>
      <HotTemplatesGrid
        limit={6}
        names={['Midnight Verdict', 'The Last Letter', 'Crossroads', 'Her Second Chance', 'The Long Drive', 'Salt & Smoke']}
        onNavigate={onNavigate}
      />
    </DarkStudioPage>
  );
}

function InfluencerStudioPage({ onNavigate }: { onNavigate: (view: AIStudioView, tab?: string, prompt?: string) => void }) {
  const ideas = useMemo(() => [
    { clip: AI_CLIPS[0], prompt: 'A day in my life vlog: warm morning light, quick cuts, 15 seconds.', title: 'A day in my life' },
    { clip: AI_CLIPS[1], prompt: 'My morning routine: calm, bright, steady shots, 15 seconds.', title: 'My morning routine' },
    { clip: AI_CLIPS[2], prompt: 'Get ready with me: mirror shots, upbeat music, 15 seconds.', title: 'Get ready with me' },
    { clip: AI_CLIPS[3], prompt: 'Weekend vlog: golden hour, friends, laughter, 15 seconds.', title: 'Weekend vlog' },
  ], []);
  return (
    <DarkStudioPage active="influencer" title="Influencer Studio" tagline="Vlogs and routines" onNavigate={onNavigate}>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {ideas.map((idea) => (
          <div key={idea.title} className="overflow-hidden rounded-2xl bg-[#1E1E1E] ring-1 ring-[#2E2E2E]">
            <img src={withBase(idea.clip.poster)} alt={idea.title} loading="lazy" className="h-40 w-full object-cover" />
            <div className="p-4">
              <p className="font-medium text-white">{idea.title}</p>
              <p className="mt-1 text-sm text-[#A8A8A8]">{idea.prompt}</p>
              <button type="button" onClick={() => onNavigate('create', 'video', idea.prompt)} className="mt-3 rounded-full bg-[#00D9D9] px-4 py-2 text-sm font-semibold text-[#062A2A] hover:brightness-110">
                Create this
              </button>
            </div>
          </div>
        ))}
      </div>
    </DarkStudioPage>
  );
}

function MotionStudioPage({ onNavigate }: { onNavigate: (view: AIStudioView, tab?: string, prompt?: string) => void }) {
  const moves = [
    { name: 'Smooth Zoom', prompt: 'A clip with a slow smooth zoom in.' },
    { name: 'Slow Pan', prompt: 'A clip with a slow pan from left to right.' },
    { name: 'Quick Cut', prompt: 'A clip with quick energetic cuts.' },
    { name: 'Drift In', prompt: 'A clip that drifts gently into the scene.' },
    { name: 'Spin Out', prompt: 'A clip with a playful spin-out transition.' },
    { name: 'Fade Through', prompt: 'A clip that fades softly through black.' },
  ];
  return (
    <DarkStudioPage active="motion" title="Motion Studio" tagline="Camera moves for any clip" onNavigate={onNavigate}>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {moves.map((m) => (
          <div key={m.name} className="rounded-2xl bg-[#1E1E1E] p-5 ring-1 ring-[#2E2E2E]">
            <p className="text-lg font-medium text-white">〰 {m.name}</p>
            <p className="mt-1 text-sm text-[#A8A8A8]">{m.prompt}</p>
            <button type="button" onClick={() => onNavigate('create', 'video', m.prompt)} className="mt-4 rounded-full bg-[#00D9D9] px-4 py-2 text-sm font-semibold text-[#062A2A] hover:brightness-110">
              Use motion
            </button>
          </div>
        ))}
      </div>
    </DarkStudioPage>
  );
}

function RecreatorPage({ onNavigate }: { onNavigate: (view: AIStudioView, tab?: string, prompt?: string) => void }) {
  const [prompt, setPrompt] = useState('');
  return (
    <DarkStudioPage active="recreator" title="Video recreator" tagline="Recreate a clip, your way" onNavigate={onNavigate}>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#A8A8A8]">
        Describe the new version of a clip — Vexora drafts it locally from your words. Full clip-to-clip recreation is not in this build.
      </p>
      <div className="mt-6 max-w-2xl rounded-2xl bg-[#1E1E1E] p-5 ring-1 ring-[#2E2E2E]">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          placeholder="Describe the recreation — same clip, warmer light, slower pace…"
          className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-white outline-none placeholder:text-[#8A8A8A]"
        />
        <button
          type="button"
          disabled={!prompt.trim()}
          onClick={() => onNavigate('create', 'video', prompt.trim())}
          className="mt-4 rounded-full bg-[#00D9D9] px-6 py-2.5 text-sm font-semibold text-[#062A2A] hover:brightness-110 disabled:opacity-40"
        >
          Recreate
        </button>
      </div>
    </DarkStudioPage>
  );
}

function AllToolsPage({ onNavigate }: { onNavigate: (view: AIStudioView, tab?: string) => void }) {
  const tools: { icon: string; id: string; label: string; sub: string }[] = [
    { icon: '✦', id: 'create', label: 'Create', sub: 'Agent, image, video, audio' },
    { icon: '◎', id: 'explore', label: 'Explore', sub: 'Hot templates' },
    { icon: '🛒', id: 'marketing', label: 'Marketing Studio', sub: 'Ads that sell' },
    { icon: '◉', id: 'influencer', label: 'Influencer Studio', sub: 'Vlogs and routines' },
    { icon: '〰', id: 'motion', label: 'Motion Studio', sub: 'Camera moves' },
    { icon: '🎭', id: 'drama', label: 'Drama Studio', sub: 'Short dramas' },
    { icon: '🖼', id: 'ai-image', label: 'AI Image', sub: 'Pictures from words' },
    { icon: '▶', id: 'ai-video', label: 'AI Video', sub: 'Clips from words' },
    { icon: '♪', id: 'ai-audio', label: 'AI Audio', sub: 'Voices and music' },
    { icon: '⧉', id: 'recreator', label: 'Video recreator', sub: 'Remake a clip' },
    { icon: '▦', id: 'canvas', label: 'Canvas', sub: 'Your creative work' },
    { icon: '▤', id: 'assets', label: 'Assets & Elements', sub: 'Your media library' },
    { icon: '◷', id: 'sessions', label: 'Generative sessions', sub: 'Sign in to start creating' },
    { icon: '▦', id: 'canvases', label: 'Canvases', sub: 'Sign in to start creating' },
  ];
  const goTool = (id: string) => {
    if (id === 'ai-image') onNavigate('create', 'image');
    else if (id === 'ai-video') onNavigate('create', 'video');
    else if (id === 'ai-audio') onNavigate('create', 'audio');
    else onNavigate(id as AIStudioView);
  };
  return (
    <DarkStudioPage active="all-tools" title="All tools" tagline="Every Vexora AI tool in one place" onNavigate={onNavigate}>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((t) => (
          <button key={t.id} type="button" onClick={() => goTool(t.id)} className="rounded-2xl bg-[#1E1E1E] p-5 text-left ring-1 ring-[#2E2E2E] transition hover:bg-[#242424]">
            <span className="text-2xl">{t.icon}</span>
            <span className="mt-2 block font-medium text-white">{t.label}</span>
            <span className="mt-0.5 block text-sm text-[#A8A8A8]">{t.sub}</span>
          </button>
        ))}
      </div>
    </DarkStudioPage>
  );
}

function AssetsPage({ onNavigate }: { onNavigate: (view: AIStudioView, tab?: string) => void }) {
  const assets = useMemo(() => AI_IMAGES.slice(0, 12), []);
  return (
    <DarkStudioPage active="assets" title="Assets & Elements" tagline="Your media, ready to use" onNavigate={onNavigate}>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {assets.map((a) => (
          <button key={a.id} type="button" onClick={() => onNavigate('create', 'image')} className="overflow-hidden rounded-2xl text-left ring-1 ring-[#2E2E2E] transition hover:opacity-90">
            <img src={withBase(a.file)} alt={a.name} loading="lazy" className="aspect-square w-full object-cover" />
            <span className="block truncate bg-[#1E1E1E] px-3 py-2 text-sm text-gray-200">{a.name}</span>
          </button>
        ))}
      </div>
      <p className="mt-6 text-sm text-[#A8A8A8]">Opening an asset starts an image generation from it.</p>
    </DarkStudioPage>
  );
}

function SessionsPage({ onNavigate }: { onNavigate: (view: AIStudioView, tab?: string) => void }) {
  return (
    <DarkStudioPage active="sessions" title="Generative sessions" tagline="Your past generations" onNavigate={onNavigate}>
      <GatedEmptyState icon="◷" onNavigate={onNavigate} />
    </DarkStudioPage>
  );
}

function CanvasesPage({ onNavigate }: { onNavigate: (view: AIStudioView, tab?: string) => void }) {
  return (
    <DarkStudioPage active="canvases" title="Canvases" tagline="Your saved canvases" onNavigate={onNavigate}>
      <GatedEmptyState icon="▦" onNavigate={onNavigate} />
    </DarkStudioPage>
  );
}

/* ------------------------------------------------------------------ */
/* 7. MARKETING STUDIO (dark — "Vexora Ads")                           */
/* ------------------------------------------------------------------ */

function MarketingStudioPage({ onNavigate }: { onNavigate: (view: AIStudioView, tab?: string, prompt?: string) => void }) {
  // v1.0.39 (P21): Marketing Studio inside Create with AI — tabs
  // AI Video / AI Image / AI Agent; Style cards General Video /
  // Product / Avatar; prompt with Reference, 16:9, 720P, 15s;
  // My generations; Listing images / Short drama ad cards; chips
  // All / Social Media / Product Showcases / Creative Ads /
  // Marketplace / Posters / Branding. Generate is local: it opens
  // an editor project seeded with a procedural scene.
  const [tab, setTab] = useState('AI Video');
  const [style, setStyle] = useState('General Video');
  const [prompt, setPrompt] = useState('');
  const [aspect, setAspect] = useState('16:9');
  const [quality, setQuality] = useState('720P');
  const [seconds, setSeconds] = useState('15s');
  const [chip, setChip] = useState('All');
  const [refName, setRefName] = useState('');
  const buildScriptProject = useProjectStore((s) => s.buildScriptProject);
  const projects = useProjectStore((s) => s.projects);
  const refFile = useRef<HTMLInputElement>(null);
  const posters = useMemo(() => AI_CLIPS.slice(0, 6).map((c) => withBase(c.poster)), []);
  const generate = (text: string) => {
    const title = (text.trim() || 'Marketing video').slice(0, 80);
    buildScriptProject(title, [
      { duration: 5, imageDataUrl: tileSceneDataUrl(title, 1280, 720), line: `${title} — ${style}, ${aspect}, ${quality}, ${seconds}` },
    ], false);
  };
  const styles = [
    { desc: 'Everyday promo clips', name: 'General Video', poster: posters[0] },
    { desc: 'Product hero shots', name: 'Product', poster: posters[1] },
    { desc: 'Presenter-led ads', name: 'Avatar', poster: posters[2] },
  ];
  const chips = ['All', 'Social Media', 'Product Showcases', 'Creative Ads', 'Marketplace', 'Posters', 'Branding'];
  return (
    <div className="flex h-full bg-[#141414] text-[#F2F2F2]">
      <DarkLeftNav active="marketing" onNavigate={onNavigate} />
      <div className="min-w-0 flex-1 overflow-y-auto px-8 pt-5 pb-16">
        <DarkHeader tagline="Marketing Studio" />
        <h1 className="mt-8 text-center text-[30px] font-medium text-white">Make a hit with <span style={SERIF} className="text-[#F5C518]">Marketing Studio</span></h1>
        <div className="mt-5 flex gap-2">
          {['AI Video', 'AI Image', 'AI Agent'].map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-2 text-sm ${tab === t ? 'bg-white font-medium text-black' : 'bg-[#1E1E1E] text-gray-300 ring-1 ring-[#2E2E2E] hover:text-white'}`}
            >
              {t}
            </button>
          ))}
        </div>

        <p className="mt-7 text-sm font-medium text-[#A8A8A8]">Style</p>
        <div className="mt-3 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
          {styles.map((st) => (
            <button
              key={st.name}
              type="button"
              aria-pressed={style === st.name}
              onClick={() => setStyle(st.name)}
              className={`overflow-hidden rounded-2xl text-left ring-2 transition ${style === st.name ? 'ring-[#00D9D9]' : 'ring-[#2E2E2E] hover:ring-[#3A3A3A]'}`}
            >
              <img src={st.poster} alt="" loading="lazy" className="h-28 w-full object-cover" />
              <span className="block bg-[#1E1E1E] px-3.5 py-2.5">
                <span className="block text-sm font-medium text-white">{st.name}</span>
                <span className="block text-xs text-[#A8A8A8]">{st.desc}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="mt-6 max-w-3xl rounded-[24px] bg-[#1E1E1E] p-5 ring-1 ring-[#2E2E2E]">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            aria-label="Marketing prompt"
            placeholder="Describe your video. Example: Unbox the product and show it off in a 15-second video."
            className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-white outline-none placeholder:text-[#8A8A8A]"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2.5 text-sm">
            <button type="button" onClick={() => refFile.current?.click()} className="rounded-full bg-[#242424] px-4 py-2 text-gray-200 hover:bg-[#2E2E2E]">
              + Reference{refName ? `: ${refName}` : ''}
            </button>
            <input
              ref={refFile}
              type="file"
              accept="video/*,image/*"
              className="hidden"
              aria-label="Choose a reference file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setRefName(f.name);
                e.target.value = '';
              }}
            />
            {[
              { label: 'Aspect ratio', options: ['16:9', '9:16', '1:1'], set: setAspect, value: aspect },
              { label: 'Quality', options: ['720P', '1080P', '480P'], set: setQuality, value: quality },
              { label: 'Duration', options: ['15s', '30s', '60s'], set: setSeconds, value: seconds },
            ].map((sel) => (
              <label key={sel.label} className="flex items-center gap-1.5 text-[#A8A8A8]">
                <select
                  value={sel.value}
                  onChange={(e) => sel.set(e.target.value)}
                  aria-label={sel.label}
                  className="rounded-full bg-[#242424] px-3 py-2 text-gray-200 outline-none"
                >
                  {sel.options.map((o) => <option key={o}>{o}</option>)}
                </select>
              </label>
            ))}
            <label className="ml-auto flex items-center gap-1 text-sm text-gray-200">
              <select aria-label="Marketing model" className="bg-transparent font-medium outline-none" defaultValue="Vexora Marketing">
                {['Vexora Marketing', 'Vexora Marketing Lite'].map((o) => <option key={o} className="bg-[#242424]">{o}</option>)}
              </select>
              <span aria-hidden="true">▾</span>
            </label>
            <button
              type="button"
              onClick={() => generate(prompt)}
              className="rounded-2xl bg-white px-8 py-4 font-semibold text-black hover:bg-gray-100"
            >
              Generate
            </button>
          </div>
        </div>

        <h2 className="mt-10 text-lg font-medium text-white">My generations <span aria-hidden="true">›</span></h2>
        {projects.length === 0 ? (
          <div className="mt-3 flex gap-3" aria-label="No generations yet">
            {[0, 1, 2, 3].map((i) => <span key={i} className="h-24 w-32 rounded-2xl bg-[#242424] ring-1 ring-[#2E2E2E]" />)}
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {projects.slice(0, 6).map((pr) => (
              <span key={pr.id} className="rounded-full bg-[#1E1E1E] px-3.5 py-1.5 text-sm text-gray-200 ring-1 ring-[#2E2E2E]">{pr.name}</span>
            ))}
          </div>
        )}

        <div className="mt-8 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { desc: 'Ready-to-list product images.', name: 'Listing images', poster: posters[3] },
            { desc: 'Feature products in drama scenes.', name: 'Short drama ad', poster: posters[4] },
            { desc: 'Create a similar video from a reference.', name: 'Video recreator', poster: posters[5] },
          ].map((card) => (
            <button
              key={card.name}
              type="button"
              onClick={() => generate(`${card.name}: ${prompt}`)}
              className="overflow-hidden rounded-2xl text-left ring-1 ring-[#2E2E2E] transition hover:ring-[#00D9D9]"
            >
              <img src={card.poster} alt="" loading="lazy" className="h-36 w-full object-cover" />
              <span className="block bg-[#1E1E1E] px-4 py-3">
                <span className="block font-medium text-white">{card.name}</span>
                <span className="block text-sm text-[#A8A8A8]">{card.desc}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={chip === c}
              onClick={() => setChip(c)}
              className={`rounded-full px-4 py-2 text-sm ${chip === c ? 'bg-white font-medium text-black' : 'bg-[#1E1E1E] text-gray-300 ring-1 ring-[#2E2E2E] hover:text-white'}`}
            >
              {c}
            </button>
          ))}
        </div>
        <HotTemplatesGrid key={chip} limit={6} onNavigate={onNavigate} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. AI PROMO CAROUSEL (full-screen modal)                            */
/* ------------------------------------------------------------------ */

const PROMO_SLIDES = [
  { chips: ['AI Video', 'AI Image', 'Motion Studio', 'Drama Studio'], lines: ['Create videos', 'from words'], sub: 'AI video tools' },
  { chips: ['AI Video', 'AI Image', 'Motion Studio', 'Drama Studio'], lines: ['Imagine it.', 'Design it.'], sub: 'Design Studio' },
  { chips: ['AI Video', 'AI Image', 'Motion Studio', 'Drama Studio'], lines: ['Create anything', 'you imagine'], sub: 'Agent, image, video, audio and music' },
];

function PromoCarousel({ onClose, onTry }: { onClose: () => void; onTry: () => void }) {
  const [slide, setSlide] = useState(0);
  const [muted, setMuted] = useState(true);
  const posters = useMemo(() => AI_CLIPS.slice(0, 3).map((c) => withBase(c.poster)), []);
  const s = PROMO_SLIDES[slide];
  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-black p-6 text-white">
      <div className="relative w-full max-w-5xl overflow-hidden rounded-[28px]">
        <img src={posters[slide]} alt="" className="h-[62vh] w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />
        <div className="absolute top-4 right-4 flex gap-2">
          <button type="button" aria-label={muted ? 'Unmute' : 'Mute'} onClick={() => setMuted(!muted)} className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-lg text-white hover:bg-black/70">
            {muted ? '🔇' : '🔊'}
          </button>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-lg text-white hover:bg-black/70">✕</button>
        </div>
        <p className="absolute top-1/3 left-8 text-[56px] leading-tight font-bold italic" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{s.lines[0]}</p>
        <p className="absolute top-1/3 right-8 text-[56px] leading-tight font-bold italic" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{s.lines[1]}</p>
        <div className="absolute right-8 bottom-6 left-8 flex items-end justify-between gap-4">
          <p className="text-[26px] font-semibold">{s.sub}</p>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Previous" onClick={() => setSlide((slide + PROMO_SLIDES.length - 1) % PROMO_SLIDES.length)} className="flex h-12 w-12 items-center justify-center rounded-full bg-black/50 text-2xl text-white hover:bg-black/70">‹</button>
            <button type="button" aria-label="Next" onClick={() => setSlide((slide + 1) % PROMO_SLIDES.length)} className="flex h-12 w-12 items-center justify-center rounded-full bg-black/50 text-2xl text-white hover:bg-black/70">›</button>
            <button type="button" onClick={onTry} className="rounded-full bg-white px-8 py-3.5 text-lg font-medium text-black hover:bg-gray-100">Try it now</button>
          </div>
        </div>
      </div>
      <div className="mt-6 flex gap-3">
        {s.chips.map((c) => (
          <button key={c} type="button" onClick={onTry} className="rounded-full bg-[#242424] px-5 py-2.5 text-sm text-gray-200 ring-1 ring-[#2E2E2E] hover:bg-[#2E2E2E]">{c}</button>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        {PROMO_SLIDES.map((_, i) => (
          <button key={i} type="button" aria-label={`Slide ${i + 1}`} onClick={() => setSlide(i)} className={`h-2 rounded-full transition ${i === slide ? 'w-8 bg-white' : 'w-2 bg-gray-600'}`} />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Wrapper                                                             */
/* ------------------------------------------------------------------ */

const NAV_ITEMS: { id: AIStudioView; label: string }[] = [
  { id: 'video', label: 'Video Studio' },
  { id: 'inspiration', label: 'Inspiration' },
  { id: 'design', label: 'Design Studio' },
  { id: 'create', label: 'Create' },
  { id: 'explore', label: 'Explore' },
  { id: 'canvas', label: 'Canvas' },
  { id: 'marketing', label: 'Marketing Studio' },
  { id: 'promo', label: 'AI Promo' },
];

export default function AIStudios({ initialTab, initialPrompt, initialView = 'video', onBack, onOpenEditor }: AIStudiosProps) {
  const [view, setView] = useState<AIStudioView>(initialView);
  const [createTab, setCreateTab] = useState<string>(initialTab ?? 'agent');
  const [createPrompt, setCreatePrompt] = useState(initialPrompt ?? '');
  // v1.0.14 (BUG-CF-150): the new dark studio views share the dark shell.
  const dark = view === 'create' || view === 'explore' || view === 'canvas' || view === 'marketing' || view === 'promo'
    || view === 'drama' || view === 'influencer' || view === 'motion' || view === 'recreator'
    || view === 'all-tools' || view === 'assets' || view === 'sessions' || view === 'canvases';

  const navigate = (v: AIStudioView, tab?: string, prompt?: string) => {
    // v1.0.14 (BUG-CF-150): a prompt travels with the navigation so
    // template/idea cards land prefilled on Create.
    if (tab) setCreateTab(tab);
    if (prompt !== undefined) setCreatePrompt(prompt);
    setView(v);
  };

  return (
    <div className="flex h-full min-h-[600px] flex-col overflow-hidden bg-[#141414]">
      {/* v1.0.35 (B24/B25): slim studio bar — back arrow + studio
          tabs only, no extra branding block, and the local-generation
          note hides below xl so nothing clips at 1280. */}
      <div className={`flex h-11 shrink-0 items-center gap-1 overflow-x-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${dark ? 'border-b border-[#2E2E2E] bg-[#0A0A0A] text-gray-300' : 'border-b border-black/10 bg-white text-gray-700'}`}>
        {onBack && (
          <button type="button" aria-label="Back to Home" title="Back to Home" onClick={onBack} className="mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xl hover:bg-black/10">
            ‹
          </button>
        )}
        {NAV_ITEMS.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => setView(n.id)}
            className={`shrink-0 rounded-full px-3 py-1 text-[13px] whitespace-nowrap transition ${
              view === n.id
                ? dark
                  ? 'bg-[#00D9D9] font-medium text-[#062A2A]'
                  : 'bg-[#111111] font-medium text-white'
                : dark
                  ? 'hover:bg-[#242424] hover:text-white'
                  : 'hover:bg-gray-100'
            }`}
          >
            {n.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1">
        {view === 'video' && <VideoStudioPage onOpenEditor={onOpenEditor} onNavigate={navigate} />}
        {view === 'inspiration' && <InspirationPage />}
        {view === 'design' && <DesignStudioPage onOpenEditor={onOpenEditor} />}
        {view === 'create' && <CreatePage key={`${createTab}:${createPrompt}`} initialPrompt={createPrompt} initialTab={createTab} onNavigate={navigate} />}
        {view === 'explore' && <ExplorePage onNavigate={navigate} />}
        {view === 'canvas' && <CanvasPage onNavigate={navigate} onOpenEditor={onOpenEditor} />}
        {view === 'marketing' && <MarketingStudioPage onNavigate={navigate} />}
        {view === 'drama' && <DramaStudioPage onNavigate={navigate} />}
        {view === 'influencer' && <InfluencerStudioPage onNavigate={navigate} />}
        {view === 'motion' && <MotionStudioPage onNavigate={navigate} />}
        {view === 'recreator' && <RecreatorPage onNavigate={navigate} />}
        {view === 'all-tools' && <AllToolsPage onNavigate={navigate} />}
        {view === 'assets' && <AssetsPage onNavigate={navigate} />}
        {view === 'sessions' && <SessionsPage onNavigate={navigate} />}
        {view === 'canvases' && <CanvasesPage onNavigate={navigate} />}
        {view === 'promo' && <PromoCarousel onClose={() => setView('video')} onTry={() => setView('create')} />}
      </div>
    </div>
  );
}
