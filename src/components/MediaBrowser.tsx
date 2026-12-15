import { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore, type LeftTab } from '../store/projectStore';
import { formatBytes, formatDuration } from '../lib/media';
import { dialogueSceneFor, generateClip, generateImage } from '../lib/aiGenerate';
import {
  AI_CLIPS,
  AI_IMAGES,
  AI_MUSIC_TRACKS,
  AI_SFX,
  aiClipToMediaItem,
  aiImageToMediaItem,
  aiLibraryInstalled,
  aiMatches,
  aiMusicToMediaItem,
  aiSfxToMediaItem,
} from '../lib/aiLibrary';
import { BACKGROUND_CATALOG, BACKGROUND_CATEGORIES, backgroundThumbnail } from '../lib/backgrounds';
import { newId, type MediaItem } from '../schema/project';
import PanelShell, { PanelSearch, SectionHeading, SubNavItem, panelFilterMatches, type PanelFilter } from './PanelShell';
import { IconChevronDown, IconChevronRight, IconPlus, IconStar } from './icons';
import CapCutTile, { DeferredTileImg, useTileDownloaded } from './CapCutTile';
import { tileIsPro, tilePreviewSeed } from '../lib/tileLibrary';
import { tileSceneDataUrl } from '../lib/tileScene';
import { encodePanelDrag, PANEL_DRAG_MIME } from '../lib/panelDrag';

type MediaSection =
  | 'import'
  | 'media'
  | 'timeline'
  | 'subprojects'
  | 'yours-favorites'
  | 'yours-presets'
  | 'yours-brand'
  | 'generate-image'
  | 'generate-video'
  | 'generate-dialogue'
  | 'spaces'
  | 'library';

const FAVORITES_KEY = 'vidora.favorites.v1';

function loadFavorites(): string[] {
  try {
    return JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

/** Registers a downloaded stock asset into project media (under
 * its drag payload id) so timeline drops resolve via the store. */
function RegisterWhenDownloaded({ downloadKey, register }: { downloadKey: string; register?: () => void }) {
  const { downloaded } = useTileDownloaded(downloadKey);
  const registerRef = useRef(register);
  registerRef.current = register;
  useEffect(() => {
    if (downloaded) registerRef.current?.();
  }, [downloaded]);
  return null;
}

/**
 * Media tab (CapCut-fix 2026-11-25, E1–E6). Sub-nav: Import, Media,
 * Timeline, Subprojects, Yours ⌄ (Favorites / My presets / Brand
 * assets), Generate ⌄ (AI image / AI video / AI dialogue scene),
 * Spaces ⌄, Library ⌄, Create ⌄ (Dreamina-equivalent, Vexora's own
 * name). Import is a dashed drop zone + three tool cards. Media grid
 * shows an "Added" badge once a clip is on the timeline. Generate
 * runs Vexora's local models (Vexora Image 1.0 / Vexora Motion 1.0 —
 * CapCut's "Seedream" name is never used).
 *
 * Spaces / Library / Create open the home pages (the sidebar there
 * holds the pages); the Media sub-nav entries land on the dashboard.
 *
 * The Media section also lists the AI library catalog (CapCut-fix
 * 2026-11-25, O3 redistribution): 100 AI clips and 110 AI images,
 * searchable with the same box as imported media, click to add to the
 * timeline. When the library files are not in this install the
 * sections say so honestly instead of showing dead cards.
 */
export default function MediaBrowser({ onSelectTab }: { onSelectTab: (tab: LeftTab) => void }) {
  const project = useProjectStore((s) => s.project);
  const openDashboard = useProjectStore((s) => s.openDashboard);
  const addMediaFiles = useProjectStore((s) => s.addMediaFiles);
  const addMediaToTimeline = useProjectStore((s) => s.addMediaToTimeline);
  const setPreviewingMediaId = useProjectStore((s) => s.setPreviewingMediaId);
  const previewingMediaId = useProjectStore((s) => s.previewingMediaId);
  const addMediaItem = useProjectStore((s) => s.addMediaItem);
  const addAiMediaClip = useProjectStore((s) => s.addAiMediaClip);
  const addRenderedMedia = useProjectStore((s) => s.addRenderedMedia);
  const addTtsNarration = useProjectStore((s) => s.addTtsNarration);
  const addFolder = useProjectStore((s) => s.addFolder);
  const addBackgroundClip = useProjectStore((s) => s.addBackgroundClip);
  const projects = useProjectStore((s) => s.projects);
  const openCompound = useProjectStore((s) => s.openCompound);
  const addAudioClip = useProjectStore((s) => s.addAudioClip);
  const [section, setSection] = useState<MediaSection>('import');
  const [yoursOpen, setYoursOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [folderId, setFolderId] = useState('folder-all');
  const [folderName, setFolderName] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [prompt, setPrompt] = useState('');
  const [count, setCount] = useState(4);
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<{ id: string; src: string; kind: 'image' | 'video'; blob?: Blob }[]>([]);
  const [genNote, setGenNote] = useState('');
  const [importNote, setImportNote] = useState<string | null>(null);
  const [mediaFilter, setMediaFilter] = useState<PanelFilter>('all');
  // v1.0.37 (v20 frame 013): sort icon next to Import/Record/filter.
  const [mediaSort, setMediaSort] = useState<'added' | 'name'>('added');
  // v1.0.45 tiles: stock/background click = preview/select (the "+"
  // adds at the playhead), like CapCut library panels.
  const [previewStockId, setPreviewStockId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  }, [favorites]);

  const media = project?.media ?? [];
  const folders = project?.folders ?? [{ id: 'folder-all', name: 'All media' }];
  const usedMediaIds = useMemo(() => {
    const ids = new Set<string>();
    for (const track of project?.tracks ?? []) for (const clip of track.clips) if (clip.mediaId) ids.add(clip.mediaId);
    return ids;
  }, [project]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = media.filter((m) => (folderId === 'folder-all' || m.folderId === folderId) && (!q || m.name.toLowerCase().includes(q)) && panelFilterMatches(mediaFilter, { favorite: favorites.includes(m.id), pro: false }));
    return mediaSort === 'name' ? [...list].sort((a, b) => a.name.localeCompare(b.name)) : list;
  }, [media, folderId, search, mediaFilter, favorites, mediaSort]);
  const usedMedia = media.filter((m) => usedMediaIds.has(m.id));
  const favoriteMedia = media.filter((m) => favorites.includes(m.id));

  // AI library catalog (O3 redistribution): searchable with the same
  // box as imported media above. Availability is probed once — a
  // text-only checkout has the catalog but not the files.
  const [aiInstalled, setAiInstalled] = useState<{ clips: boolean; images: boolean } | null>(null);
  useEffect(() => {
    let live = true;
    void aiLibraryInstalled().then((r) => {
      if (live) setAiInstalled({ clips: r.clips, images: r.images });
    });
    return () => {
      live = false;
    };
  }, []);
  const filteredAiClips = useMemo(
    () => AI_CLIPS.filter((c) => aiMatches([c.name, c.scene, c.motion, ...c.tags], search)),
    [search],
  );
  const filteredAiImages = useMemo(
    () => AI_IMAGES.filter((i) => aiMatches([i.name, i.design, i.kind, ...i.tags], search)),
    [search],
  );
  const addAiClip = (entryId: string) => {
    const entry = AI_CLIPS.find((c) => c.id === entryId);
    if (!entry) return;
    // Deterministic id = drag payload id, so a timeline drop
    // resolves through addMediaToTimeline(payload.id) directly.
    const item = aiClipToMediaItem(entry, `ai-clip:${entry.id}`);
    addMediaItem(item);
    addMediaToTimeline(item.id);
  };
  const addAiImage = (entryId: string) => {
    const entry = AI_IMAGES.find((i) => i.id === entryId);
    if (!entry) return;
    const item = aiImageToMediaItem(entry, `ai-image:${entry.id}`);
    addMediaItem(item);
    addAiMediaClip(item.id);
  };

  const handleFiles = async (files: FileList | File[]) => {
    setImporting(true);
    const beforeIds = new Set((useProjectStore.getState().project?.media ?? []).map((m) => m.id));
    try {
      await addMediaFiles(files, folderId);
      // v1.0.37 (v20 frames 009-013): after import CapCut lands on the
      // media list previewing the imported clip ("Previewing —
      // video"); the "+" on the thumbnail adds it to the timeline.
      const fresh = (useProjectStore.getState().project?.media ?? []).filter((m) => !beforeIds.has(m.id));
      if (fresh.length > 0) {
        setImportNote(null);
        setSection('media');
        setPreviewingMediaId(fresh[0].id);
      } else {
        setImportNote('Nothing was imported — those files could not be read as video, image or audio.');
      }
    } finally {
      setImporting(false);
    }
  };

  // v1.0.35 (G10): Spaces / Library as in-editor sections. Spaces =
  // media across all saved projects (+ space folders); Library = the
  // generated-asset catalog. Clicking an item adds it to THIS
  // timeline without leaving the editor; the home pages stay as a
  // secondary deep-link.
  const spaceMedia = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all: { item: MediaItem; projectName: string }[] = [];
    for (const proj of projects) {
      for (const m of proj.media) {
        if (q && !m.name.toLowerCase().includes(q)) continue;
        all.push({ item: m, projectName: proj.name });
      }
    }
    return all;
  }, [projects, search]);
  const spaceFolders = useMemo<string[]>(() => {
    try {
      const raw = localStorage.getItem('vidora.spaceFolders.v1');
      const parsed = raw ? (JSON.parse(raw) as string[]) : [];
      return parsed.length > 0 ? parsed : ['Auto upload'];
    } catch {
      return ['Auto upload'];
    }
  }, []);
  const addSpaceMedia = (m: MediaItem) => {
    if (media.some((x) => x.id === m.id)) {
      addMediaToTimeline(m.id);
      return;
    }
    const copy: MediaItem = { ...m, folderId: 'folder-all', id: newId('media') };
    addMediaItem(copy);
    addMediaToTimeline(copy.id);
  };
  const compoundClips = useMemo(
    () => (project?.tracks ?? []).flatMap((t) => t.clips).filter((c) => c.isCompound),
    [project],
  );

  const toggleFavorite = (id: string) =>
    setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  const modelName = section === 'generate-video' ? 'AI Video' : section === 'generate-dialogue' ? 'AI Dialogue' : 'AI Image';

  const runGenerate = async () => {
    if (!prompt.trim()) return;
    setGenerating(true);
    setGenNote('');
    try {
      const out: { id: string; src: string; kind: 'image' | 'video'; blob?: Blob }[] = [];
      if (section === 'generate-video') {
        for (let i = 0; i < count; i += 1) {
          const clip = await generateClip(prompt, i);
          if (clip) out.push({ blob: clip.blob, id: newId('gen'), kind: 'video', src: URL.createObjectURL(clip.blob) });
        }
      } else if (section === 'generate-dialogue') {
        const scene = dialogueSceneFor(prompt);
        if (scene.image) out.push({ id: newId('gen'), kind: 'image', src: scene.image });
        else setGenNote('Could not paint a dialogue scene from this prompt — try different words.');
      } else {
        for (let i = 0; i < count; i += 1) {
          const src = generateImage(prompt, i);
          if (src) out.push({ id: newId('gen'), kind: 'image', src });
        }
      }
      setGenerated(out);
      if (out.length === 0 && !genNote) setGenNote('Nothing was generated — try a different prompt.');
    } finally {
      setGenerating(false);
    }
  };

  const addGenerated = async (g: { id: string; src: string; kind: 'image' | 'video'; blob?: Blob }) => {
    if (g.kind === 'video' && g.blob) {
      await addRenderedMedia(g.blob, `Vexora video — ${prompt.slice(0, 40) || 'untitled'}`);
      return;
    }
    if (section === 'generate-dialogue') {
      const scene = dialogueSceneFor(prompt);
      const item: MediaItem = {
        createdAt: new Date().toISOString(),
        duration: 5,
        folderId: 'folder-all',
        height: 720,
        id: newId('media'),
        kind: 'image',
        mime: 'image/png',
        name: `Dialogue scene — ${prompt.slice(0, 40) || 'untitled'}`,
        size: 0,
        src: g.src,
        thumbnail: g.src,
        width: 1280,
      };
      addMediaItem(item);
      addAiMediaClip(item.id);
      addTtsNarration(scene.lines.join(' '), scene.voice.id, 1, 1);
      return;
    }
    const item: MediaItem = {
      createdAt: new Date().toISOString(),
      duration: 5,
      folderId: 'folder-all',
      height: 720,
      id: newId('media'),
      kind: 'image',
      mime: 'image/png',
      name: `Vexora image — ${prompt.slice(0, 40) || 'untitled'}`,
      size: 0,
      src: g.src,
      thumbnail: g.src,
      width: 1280,
    };
    addMediaItem(item);
    addAiMediaClip(item.id);
  };

  // v1.0.45: ONE shared CapCut tile for stock/backgrounds — square
  // photo-style preview (distinct seeded original scene per tile,
  // with the item's own artwork over it when it has one), name
  // below, Pro diamond, download-to-library circle, heart
  // favourite, click = preview/select, hover "+" adds at playhead.
  // Stock is original Vexora content in CapCut's stock slots —
  // licensed stock is never copied (labelled in the sections).
  const stockTile = (opts: {
    id: string;
    name: string;
    index: number;
    artwork?: string;
    badge?: string;
    downloadKey: string;
    dragId: string;
    dragKind: 'background' | 'media';
    onAdd: () => void;
    /** Register the downloaded asset in project media under the
     * drag payload id, so TimelineShell's addMediaToTimeline(id)
     * drop resolves (placement research: stock downloads into the
     * project on add). Backgrounds need none — their id resolves
     * through addBackgroundClip(id, at). */
    register?: () => void;
  }) => (
    <CapCutTile
      key={opts.id}
      name={opts.name}
      pro={tileIsPro(opts.downloadKey)}
      selected={previewStockId === opts.id}
      favorite={favorites.includes(opts.id)}
      onFavorite={() => toggleFavorite(opts.id)}
      downloadKey={opts.downloadKey}
      onClick={() => setPreviewStockId(opts.id)}
      onApply={opts.onAdd}
      applyLabel={`Add ${opts.name} to timeline`}
      dragPayload={{ id: opts.dragId, kind: opts.dragKind }}
      testId={`media-stock-${opts.id}`}
    >
      <span className="relative block h-full w-full">
        <DeferredTileImg
          cacheKey={`media-stock:${opts.id}`}
          make={() => tileSceneDataUrl(tilePreviewSeed('media', opts.id, opts.index), 256, 256)}
        />
        {opts.artwork && (
          <img
            src={opts.artwork}
            alt=""
            aria-hidden
            loading="lazy"
            draggable={false}
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="absolute inset-0 h-full w-full object-cover opacity-90"
          />
        )}
        {opts.badge && (
          <span className="absolute right-1 top-1 rounded bg-black/70 px-1 py-0.5 text-[10px] text-white">{opts.badge}</span>
        )}
      </span>
      <RegisterWhenDownloaded downloadKey={opts.downloadKey} register={opts.register} />
    </CapCutTile>
  );

  // v1.0.37 (v20 frames 013-049): wide filmstrip thumbnail, plain
  // duration top-right, dark "Added" badge top-left once on the
  // timeline, teal "+" bottom-right adds it; clicking the thumbnail
  // previews it ("Previewing — video"); filename below the thumbnail.
  const mediaCard = (m: (typeof media)[number]) => (
    <div
      key={m.id}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(PANEL_DRAG_MIME, encodePanelDrag({ id: m.id, kind: 'media' }));
        e.dataTransfer.setData('text/plain', encodePanelDrag({ id: m.id, kind: 'media' }));
        e.dataTransfer.effectAllowed = 'copy';
      }}
      className={`relative overflow-hidden rounded-lg border bg-[#242424] ${previewingMediaId === m.id ? 'border-[#00D9D9]' : 'border-[#2E2E2E]'}`}
    >
      <button type="button" onClick={() => setPreviewingMediaId(m.id)} title={`${m.name} — click to preview`} className="relative block w-full text-left">
        {m.thumbnail ? (
          <img src={m.thumbnail} alt={m.name} className="h-20 w-full object-cover" />
        ) : (
          <span className="flex h-20 w-full items-center justify-center bg-[#2E2E2E] text-xs uppercase text-[#A8A8A8]">{m.kind}</span>
        )}
        {m.duration !== undefined && (
          <span className="absolute right-1.5 top-1 text-[11px] font-medium text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.8)]">{formatDuration(m.duration)}</span>
        )}
        {usedMediaIds.has(m.id) && (
          <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">Added</span>
        )}
      </button>
      <button
        type="button"
        onClick={() => { addMediaToTimeline(m.id); setPreviewingMediaId(null); }}
        aria-label={`Add ${m.name} to timeline`}
        title="Add to timeline"
        className="absolute bottom-8 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#00D9D9] text-[#062A2A] hover:bg-[#00C5C5]"
      >
        <IconPlus size={14} />
      </button>
      <span className="flex items-center gap-1 px-2 py-1.5">
        <span className="min-w-0 flex-1 truncate text-[11px] text-[#A8A8A8]" title={`${m.name} · ${m.kind} · ${formatBytes(m.size)}${m.width ? ` · ${m.width}×${m.height}` : ''}`}>{m.name}</span>
        <button
          type="button"
          onClick={() => toggleFavorite(m.id)}
          aria-pressed={favorites.includes(m.id)}
          aria-label={favorites.includes(m.id) ? `Remove ${m.name} from favorites` : `Add ${m.name} to favorites`}
          className={`shrink-0 rounded p-0.5 ${favorites.includes(m.id) ? 'text-[#FFD34D]' : 'text-[#6E6E6E] hover:text-[#F2F2F2]'}`}
        >
          <IconStar size={13} />
        </button>
      </span>
    </div>
  );

  return (
    <PanelShell
      subNav={
        <>
          <SubNavItem active={section === 'import'} onClick={() => setSection('import')}>Import</SubNavItem>
          <SubNavItem active={section === 'media'} onClick={() => setSection('media')}>Media</SubNavItem>
          <SubNavItem active={section === 'timeline'} onClick={() => setSection('timeline')}>Timeline</SubNavItem>
          <SubNavItem active={section === 'subprojects'} onClick={() => setSection('subprojects')}>Subprojects</SubNavItem>
          <button type="button" onClick={() => setYoursOpen((v) => !v)} className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]">
            Yours {yoursOpen ? <IconChevronDown size={13} /> : <IconChevronRight size={13} />}
          </button>
          {yoursOpen && (
            <div className="pl-3">
              <SubNavItem active={section === 'yours-favorites'} onClick={() => setSection('yours-favorites')}>Favorites</SubNavItem>
              <SubNavItem active={section === 'yours-presets'} onClick={() => setSection('yours-presets')}>My presets</SubNavItem>
              <SubNavItem active={section === 'yours-brand'} onClick={() => setSection('yours-brand')}>Brand assets</SubNavItem>
            </div>
          )}
          <button type="button" onClick={() => setGenerateOpen((v) => !v)} className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]">
            <span>Generate <span className="ml-1 rounded bg-[#7C3AED] px-1 py-0.5 text-[9px] font-semibold text-white">AI</span></span>
            {generateOpen ? <IconChevronDown size={13} /> : <IconChevronRight size={13} />}
          </button>
          {generateOpen && (
            <div className="pl-3">
              <SubNavItem active={section === 'generate-image'} onClick={() => setSection('generate-image')}>AI image</SubNavItem>
              <SubNavItem active={section === 'generate-video'} onClick={() => setSection('generate-video')}>AI video</SubNavItem>
              <SubNavItem active={section === 'generate-dialogue'} onClick={() => setSection('generate-dialogue')}>AI dialogue scene</SubNavItem>
            </div>
          )}
          <SubNavItem active={section === 'spaces'} onClick={() => setSection(section === 'spaces' ? 'media' : 'spaces')}>Spaces ⌄</SubNavItem>
          <SubNavItem active={section === 'library'} onClick={() => setSection(section === 'library' ? 'media' : 'library')}>Library ⌄</SubNavItem>
        </>
      }
    >
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="video/*,image/*,audio/*,.gif"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {section === 'import' && (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={importing}
          aria-label="Import media"
          className={`w-full rounded-lg border p-8 text-center ${dragOver ? 'border-[#00D9D9] bg-[#00D9D9]/10' : 'border-[#2E2E2E] bg-[#2E2E2E]'}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files.length > 0) void handleFiles(e.dataTransfer.files); }}
        >
          <span className="flex items-center justify-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#00D9D9] text-[#062A2A]">
              <IconPlus size={14} />
            </span>
            <span className="text-sm font-semibold">{importing ? 'Importing…' : 'Import'}</span>
          </span>
          <span className="mt-1.5 block text-[11px] leading-relaxed text-[#A8A8A8]">Drag and drop videos, photos, and audio files here</span>
        </button>
      )}

      {section === 'import' && (
        <>
          <div className="mt-4 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-[#2E2E2E]" />
            <p className="text-center text-[11px] text-[#6E6E6E]">No media? Create with these tools</p>
            <span className="h-px flex-1 bg-[#2E2E2E]" />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { desc: 'Make an image, video or dialogue scene from a prompt', label: 'Generate', run: () => { setGenerateOpen(true); setSection('generate-image'); } },
              { desc: 'Pick an avatar and give it a voice', label: 'AI avatars', run: () => onSelectTab('AI avatar') },
              { desc: 'Record a voiceover for this project', label: 'Record', run: () => {
                // v1.0.35: AudioPanel scrolls the recorder into view
                // and highlights it (flag survives the tab switch).
                try { sessionStorage.setItem('vidora.focusRecorder', '1'); } catch { /* private mode */ }
                window.dispatchEvent(new CustomEvent('vidora:focus-recorder'));
                onSelectTab('Audio');
              } },
            ].map((tool) => (
              // v1.0.37 (v20 frame 001): three equal cards, icon above
              // label, no description text (desc stays as tooltip).
              <button key={tool.label} type="button" onClick={tool.run} title={tool.desc} className="flex flex-col items-center gap-2 rounded-lg border border-[#2E2E2E] bg-[#242424] px-2 py-4 hover:border-[#3D3D3D]">
                <span aria-hidden="true" className="text-lg text-[#F2F2F2]">{tool.label === 'Generate' ? '✦' : tool.label === 'AI avatars' ? '◉' : '▣'}</span>
                <span className="block text-xs font-medium">{tool.label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {section === 'media' && (
        <>
          {/* v1.0.37 (v20 frame 013): Import + Record buttons, sort and
              filter icons, then "All" above the media list. */}
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={importing} className="flex items-center gap-1.5 rounded-md bg-[#2E2E2E] px-3 py-1.5 text-xs font-medium text-[#F2F2F2] hover:bg-[#3D3D3D]">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#00D9D9] text-[#062A2A]"><IconPlus size={10} /></span>
              Import
            </button>
            <button type="button" onClick={() => { try { sessionStorage.setItem('vidora.focusRecorder', '1'); } catch { /* private mode */ } window.dispatchEvent(new CustomEvent('vidora:focus-recorder')); onSelectTab('Audio'); }} className="flex items-center gap-1.5 rounded-md bg-[#2E2E2E] px-3 py-1.5 text-xs font-medium text-[#F2F2F2] hover:bg-[#3D3D3D]">
              <span aria-hidden="true">▣</span>
              Record
            </button>
            <span className="flex-1" />
            <button type="button" aria-label="Sort media" title={mediaSort === 'added' ? 'Sort: recently added — click for name order' : 'Sort: name — click for recently added'} onClick={() => setMediaSort(mediaSort === 'added' ? 'name' : 'added')} className="rounded-md p-1.5 text-[#A8A8A8] hover:bg-[#242424] hover:text-[#F2F2F2]">⇅⌄</button>
            <button type="button" aria-label="Filter media" title={`Filter: ${mediaFilter}`} onClick={() => setMediaFilter(mediaFilter === 'all' ? 'favorites' : mediaFilter === 'favorites' ? 'free' : mediaFilter === 'free' ? 'pro' : 'all')} className={`rounded-md p-1.5 hover:bg-[#242424] hover:text-[#F2F2F2] ${mediaFilter !== 'all' ? 'text-[#00D9D9]' : 'text-[#A8A8A8]'}`}>⏚⌄</button>
          </div>
          <p className="mt-3 text-xs text-[#F2F2F2]">All</p>
          <div className="mt-2">
            <PanelSearch value={search} onChange={setSearch} placeholder="People are searching videos" filter={mediaFilter} onFilterChange={setMediaFilter} showFilter={false} />
          </div>
          {importNote && (
            <p role="status" className="mt-2 rounded-md border border-[#00D9D9]/40 bg-[#00D9D9]/10 px-2.5 py-2 text-[11px] text-[#F2F2F2]">{importNote}</p>
          )}
          <div className="mt-2 flex gap-1">
            <select value={folderId} onChange={(e) => setFolderId(e.target.value)} aria-label="Media folder" className="min-w-0 flex-1 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1.5 text-xs">
              {folders.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
            <input
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && folderName.trim()) { addFolder(folderName); setFolderName(''); } }}
              placeholder="+ Folder"
              aria-label="New folder name"
              className="w-20 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1.5 text-xs"
            />
          </div>
          {filtered.length === 0 ? (
            <p className="mt-3 text-xs leading-relaxed text-[#6E6E6E]">
              {media.length === 0 ? 'No media yet. Import files or drag them here — thumbnails and metadata appear for each file.' : 'No media matches this search / folder.'}
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-2">{filtered.map(mediaCard)}</div>
          )}
          <SectionHeading>Backgrounds</SectionHeading>
          <p className="mt-1 text-[11px] text-[#6E6E6E]">Original full-frame backgrounds.</p>
          {BACKGROUND_CATEGORIES.map((cat) => (
            <div key={cat} className="mt-2">
              <p className="text-[11px] font-semibold text-[#A8A8A8]">{cat}</p>
              <div className="mt-1 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
                {BACKGROUND_CATALOG.filter((b) => b.category === cat).map((b, i) =>
                  stockTile({
                    artwork: backgroundThumbnail(b),
                    downloadKey: `background:${b.id}`,
                    dragId: b.id,
                    dragKind: 'background',
                    id: `bg:${b.id}`,
                    index: i,
                    name: b.name,
                    onAdd: () => addBackgroundClip(b.id),
                  }),
                )}
              </div>
            </div>
          ))}
          <section className="mt-3">
            <SectionHeading>AI clips</SectionHeading>
            {aiInstalled?.clips === false ? (
              <p className="mt-1 text-[11px] text-[#6E6E6E]">AI clips need the library files — they are not in this install.</p>
            ) : (
              <>
                <p className="mt-1 text-[11px] text-[#6E6E6E]">Original AI clips.</p>
                {filteredAiClips.length === 0 ? (
                  <p className="mt-2 text-xs text-[#6E6E6E]">No AI clips match this search.</p>
                ) : (
                  <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
                    {filteredAiClips.map((c, i) =>
                      stockTile({
                        artwork: c.poster,
                        badge: formatDuration(c.duration),
                        downloadKey: `media:ai-clip:${c.id}`,
                        dragId: `ai-clip:${c.id}`,
                        dragKind: 'media',
                        id: `ai-clip:${c.id}`,
                        index: i,
                        name: c.name,
                        onAdd: () => addAiClip(c.id),
                        register: () => addMediaItem(aiClipToMediaItem(c, `ai-clip:${c.id}`)),
                      }),
                    )}
                  </div>
                )}
              </>
            )}
          </section>
          <section className="mt-3">
            <SectionHeading>AI images</SectionHeading>
            {aiInstalled?.images === false ? (
              <p className="mt-1 text-[11px] text-[#6E6E6E]">AI images need the library files — they are not in this install.</p>
            ) : (
              <>
                <p className="mt-1 text-[11px] text-[#6E6E6E]">Original AI images.</p>
                {filteredAiImages.length === 0 ? (
                  <p className="mt-2 text-xs text-[#6E6E6E]">No AI images match this search.</p>
                ) : (
                  <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
                    {filteredAiImages.map((img, i) =>
                      stockTile({
                        artwork: img.file,
                        downloadKey: `media:ai-image:${img.id}`,
                        dragId: `ai-image:${img.id}`,
                        dragKind: 'media',
                        id: `ai-image:${img.id}`,
                        index: i,
                        name: img.name,
                        onAdd: () => addAiImage(img.id),
                        register: () => addMediaItem(aiImageToMediaItem(img, `ai-image:${img.id}`)),
                      }),
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}

      {section === 'timeline' && (
        <>
          <SectionHeading>Timeline</SectionHeading>
          <p className="mt-1 text-[11px] text-[#6E6E6E]">Media used on the timeline.</p>
          {usedMedia.length === 0 ? (
            <p className="mt-3 text-xs text-[#6E6E6E]">Nothing on the timeline yet. Add media from the Media section.</p>
          ) : (
            <div className="mt-3 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">{usedMedia.map(mediaCard)}</div>
          )}
        </>
      )}

      {section === 'subprojects' && (
        <>
          <SectionHeading>Subprojects</SectionHeading>
          <p className="mt-1 text-[11px] leading-relaxed text-[#6E6E6E]">
            Compound clips in this project act as subprojects — click one to open it in its own tab and edit inside it. Edits reflect on the main timeline.
          </p>
          {compoundClips.length === 0 ? (
            <p className="mt-3 text-xs leading-relaxed text-[#A8A8A8]">
              No compound clips yet. Select 2 or more clips on the timeline, right-click and choose “Create compound clip” — it will appear here as a subproject.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {compoundClips.map((c) => {
                const inner = Array.isArray(c.compoundTracks)
                  ? (c.compoundTracks as { clips?: unknown[] }[]).reduce((n, t) => n + (t.clips?.length ?? 0), 0)
                  : 0;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openCompound(c.id)}
                    title={`Open “${c.name}” in a compound tab`}
                    className="block w-full rounded-lg border border-[#2E2E2E] bg-[#242424] p-3 text-left hover:border-[#00D9D9]"
                  >
                    <span className="block text-xs font-semibold">{c.name}</span>
                    <span className="mt-0.5 block text-[11px] text-[#A8A8A8]">
                      {formatDuration(c.duration)} · {inner} inner clip{inner === 1 ? '' : 's'} · starts {formatDuration(c.start)} — click to open
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {section === 'spaces' && (
        <>
          <SectionHeading>Spaces</SectionHeading>
          <p className="mt-1 text-[11px] leading-relaxed text-[#6E6E6E]">
            Media from all your saved projects. Hover a tile and use + to add it to this timeline.
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {spaceFolders.map((f) => (
              <span key={f} className="rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-[11px] text-[#A8A8A8]">▸ {f}</span>
            ))}
          </div>
          <PanelSearch value={search} onChange={setSearch} placeholder="Search your space" showFilter={false} />
          {spaceMedia.length === 0 ? (
            <p className="mt-3 text-xs text-[#6E6E6E]">No media in your space yet — import files in any project and they appear here.</p>
          ) : (
            <div className="mt-3 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
              {spaceMedia.slice(0, 60).map(({ item: m, projectName }, i) => (
                <CapCutTile
                  key={`${projectName}-${m.id}`}
                  name={m.name}
                  selected={previewStockId === `space:${m.id}`}
                  favorite={favorites.includes(m.id)}
                  onFavorite={() => toggleFavorite(m.id)}
                  onClick={() => {
                    setPreviewStockId(`space:${m.id}`);
                    if (!media.some((x) => x.id === m.id)) addMediaItem({ ...m, folderId: 'folder-all' });
                  }}
                  onApply={() => addSpaceMedia(m)}
                  applyLabel={`Add ${m.name} to timeline`}
                  dragPayload={{ id: m.id, kind: 'media' }}
                  title={`${m.name} (${projectName})`}
                >
                  <span className="relative block h-full w-full">
                    <DeferredTileImg
                      cacheKey={`media-space:${m.id}`}
                      make={() => tileSceneDataUrl(tilePreviewSeed('media', m.id, i), 256, 256)}
                    />
                    {m.thumbnail && (
                      <img src={m.thumbnail} alt="" aria-hidden loading="lazy" draggable={false} onError={(e) => { e.currentTarget.style.display = 'none'; }} className="absolute inset-0 h-full w-full object-cover" />
                    )}
                    <span className="absolute bottom-1 left-1 max-w-[80%] truncate rounded bg-black/60 px-1 py-0.5 text-[10px] text-white">{projectName}</span>
                  </span>
                </CapCutTile>
              ))}
            </div>
          )}
          {spaceMedia.length > 60 && <p className="mt-2 text-[11px] text-[#6E6E6E]">Showing 60 of {spaceMedia.length} — search to narrow down.</p>}
          <button type="button" onClick={openDashboard} className="mt-3 text-xs font-semibold text-[#00D9D9]">Open the Spaces page ↗</button>
        </>
      )}

      {section === 'library' && (
        <>
          <SectionHeading>Library</SectionHeading>
          <p className="mt-1 text-[11px] leading-relaxed text-[#6E6E6E]">
            Generated original assets. Hover a tile and use + to add it to this timeline.
          </p>
          <PanelSearch value={search} onChange={setSearch} placeholder="Search the library" showFilter={false} />
          <SectionHeading>AI clips</SectionHeading>
          <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
            {filteredAiClips.slice(0, 24).map((c, i) =>
              stockTile({
                artwork: c.poster,
                badge: formatDuration(c.duration),
                downloadKey: `media:ai-clip:${c.id}`,
                dragId: `ai-clip:${c.id}`,
                dragKind: 'media',
                id: `ai-clip:${c.id}`,
                index: i,
                name: c.name,
                onAdd: () => addAiClip(c.id),
                        register: () => addMediaItem(aiClipToMediaItem(c, `ai-clip:${c.id}`)),
              }),
            )}
          </div>
          {filteredAiClips.length === 0 && <p className="mt-2 text-xs text-[#6E6E6E]">No AI clips match this search.</p>}
          <SectionHeading>AI images</SectionHeading>
          <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
            {filteredAiImages.slice(0, 24).map((img, i) =>
              stockTile({
                artwork: img.file,
                downloadKey: `media:ai-image:${img.id}`,
                dragId: `ai-image:${img.id}`,
                dragKind: 'media',
                id: `ai-image:${img.id}`,
                index: i,
                name: img.name,
                onAdd: () => addAiImage(img.id),
                        register: () => addMediaItem(aiImageToMediaItem(img, `ai-image:${img.id}`)),
              }),
            )}
          </div>
          {filteredAiImages.length === 0 && <p className="mt-2 text-xs text-[#6E6E6E]">No AI images match this search.</p>}
          <SectionHeading>Music &amp; sound effects</SectionHeading>
          <div className="mt-2 space-y-1">
            {AI_MUSIC_TRACKS.filter((t) => aiMatches([t.name, t.style, t.mood, ...t.tags], search)).slice(0, 12).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => { const item = aiMusicToMediaItem(t, newId('media')); addMediaItem(item); addAudioClip(item.id); }}
                title={`${t.name} — click to add to timeline`}
                className="block w-full truncate rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1.5 text-left text-[11px] hover:border-[#00D9D9]"
              >
                ♪ {t.name} · {t.style} · {formatDuration(t.duration)}
              </button>
            ))}
            {AI_SFX.filter((x) => aiMatches([x.name, x.family, ...x.tags], search)).slice(0, 12).map((x) => (
              <button
                key={x.id}
                type="button"
                onClick={() => { const item = aiSfxToMediaItem(x, newId('media')); addMediaItem(item); addAudioClip(item.id); }}
                title={`${x.name} — click to add to timeline`}
                className="block w-full truncate rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1.5 text-left text-[11px] hover:border-[#00D9D9]"
              >
                ♪ {x.name} · {x.family} · {formatDuration(x.duration)}
              </button>
            ))}
          </div>
          <button type="button" onClick={openDashboard} className="mt-3 text-xs font-semibold text-[#00D9D9]">Open the Library page ↗</button>
        </>
      )}

      {section === 'yours-favorites' && (
        <>
          <SectionHeading>Favorites</SectionHeading>
          {favoriteMedia.length === 0 ? (
            <div className="mt-6 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-[#3D3D3D] text-[#A8A8A8]"><IconStar size={22} /></span>
              <p className="mt-3 text-xs leading-relaxed text-[#A8A8A8]">Your favorite items will appear here.</p>
              <button type="button" onClick={openDashboard} className="mt-2 text-xs font-semibold text-[#00D9D9]">Go to Library</button>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">{favoriteMedia.map(mediaCard)}</div>
          )}
        </>
      )}

      {section === 'yours-presets' && (
        <>
          <SectionHeading>My presets</SectionHeading>
          <p className="mt-3 text-xs leading-relaxed text-[#6E6E6E]">No presets yet. Save a text or adjustment preset from the editor and it will appear here.</p>
        </>
      )}

      {section === 'yours-brand' && (
        <>
          <SectionHeading>Brand assets</SectionHeading>
          <p className="mt-3 text-xs leading-relaxed text-[#6E6E6E]">Brand assets live in the Spaces page, under the Brand kit tab.</p>
          <button type="button" onClick={openDashboard} className="mt-2 rounded-md bg-[#00D9D9] px-3 py-1.5 text-xs font-semibold text-[#062A2A]">Open Spaces</button>
        </>
      )}

      {(section === 'generate-image' || section === 'generate-video' || section === 'generate-dialogue') && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Prompt <span className="text-[#6E6E6E]" title="Describe what to generate, and how many results (1–10). Generation runs on this computer — nothing is uploaded.">ⓘ</span>
            </h3>
            <button type="button" onClick={() => setSection('generate-image')} className="text-xs text-[#00D9D9]">Showcase &gt;</button>
          </div>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            placeholder="Describe your image and how many results to generate (1–10)"
            aria-label="Generation prompt"
            className="mt-2 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1.5 text-xs outline-none placeholder:text-[#6E6E6E] focus:border-[#00D9D9]"
          />
          <div className="mt-2 flex items-center gap-2">
            <select value={modelName} onChange={() => { /* one model per type in this build */ }} aria-label="Model" className="min-w-0 flex-1 rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1.5 text-xs">
              <option>{modelName}</option>
            </select>
            <label className="flex items-center gap-1 text-[11px] text-[#A8A8A8]">
              Results
              <input type="number" min={1} max={10} value={count} onChange={(e) => setCount(Math.min(10, Math.max(1, Number(e.target.value) || 1)))} aria-label="Number of results" className="w-12 rounded-md border border-[#2E2E2E] bg-[#242424] px-1.5 py-1 text-xs" />
            </label>
            <button type="button" onClick={() => void runGenerate()} disabled={!prompt.trim() || generating} className="shrink-0 rounded-md bg-[#00D9D9] px-3 py-1.5 text-xs font-semibold text-[#062A2A] disabled:opacity-40">
              {generating ? 'Generating…' : 'Generate'}
            </button>
          </div>
          {genNote && <p className="mt-2 text-[11px] text-[#A8A8A8]">{genNote}</p>}
          {generated.length > 0 && (
            <>
              <SectionHeading>Results</SectionHeading>
              <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
                {generated.map((g) => (
                  <button key={g.id} type="button" onClick={() => void addGenerated(g)} title="Click to add to the timeline" className="overflow-hidden rounded-lg border border-[#2E2E2E] bg-[#242424] text-left hover:border-[#00D9D9]">
                    {g.kind === 'video' ? (
                      <video src={g.src} className="h-20 w-full object-cover" muted loop playsInline />
                    ) : (
                      <img src={g.src} alt="Generated result" className="h-20 w-full object-cover" />
                    )}
                    <span className="block px-2 py-1 text-[11px]">Add to timeline</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </PanelShell>
  );
}
