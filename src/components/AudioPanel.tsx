import { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import {
  ORIGINAL_LOOPS,
  ORIGINAL_SFX,
  enhanceVoiceAudio,
  listMicrophones,
  playPreview,
  renderOriginal,
  startVoiceoverRecording,
  type OriginalRecipe,
  type VoiceoverMicrophone,
  type VoiceoverRecorder,
} from '../lib/audio';
import { formatDuration } from '../lib/media';
import { newId } from '../schema/project';
import type { MediaItem } from '../schema/project';
import PanelShell, { PanelSearch, SectionHeading, SubNavItem, panelFilterMatches, type PanelFilter } from './PanelShell';
import { tileSceneDataUrl } from '../lib/tileScene';

/**
 * Audio panel (v1.0.36, evidence: audit/capcut-fix/v136/
 * EVIDENCE-WEB.md §4 — official CapCut desktop: Audio > Music and
 * Sound effects tabs). Removed invented sections: AI music, AI
 * sound effects, Your imported audio, Tools (beat markers / mixer)
 * and the suggestion chips. Tracks are original content in the
 * Music / Sound effects slots (legal rule). Voiceover recorder
 * stays (button evidenced; panel contents NEEDS USER SCREENSHOT).
 */

// v1.0.26: track covers are original procedural scenes (tileScene)
// seeded per track, like CapCut's music cover art — not flat colour
// squares with a note on them.

export default function AudioPanel() {
  const addMediaItem = useProjectStore((s) => s.addMediaItem);
  const addAudioClip = useProjectStore((s) => s.addAudioClip);
  const addVoiceoverClip = useProjectStore((s) => s.addVoiceoverClip);
  const playing = useProjectStore((s) => s.playing);
  const setPlaying = useProjectStore((s) => s.setPlaying);
  const setVoiceoverMuteProject = useProjectStore((s) => s.setVoiceoverMuteProject);

  const [subTab, setSubTab] = useState<'music' | 'sfx'>('music');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [showCategories, setShowCategories] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  const [audioFilter, setAudioFilter] = useState<PanelFilter>('all');
  const recorderRef = useRef<HTMLElement>(null);
  const [recorderHighlight, setRecorderHighlight] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vidora.audio-favorites.v1') ?? '[]') as string[];
    } catch {
      return [];
    }
  });

  const toggleFavorite = (id: string) => {
    setFavorites((f) => {
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      localStorage.setItem('vidora.audio-favorites.v1', JSON.stringify(next));
      return next;
    });
  };

  // Switching Music / Sound effects resets the search, like the tab switch did.
  useEffect(() => {
    setQuery('');
    setCategory('All');
  }, [subTab]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [renderingId, setRenderingId] = useState<string | null>(null);
  const [voState, setVoState] = useState<'idle' | 'requesting' | 'countdown' | 'recording' | 'error'>('idle');
  const [voError, setVoError] = useState<string | null>(null);
  const [voSeconds, setVoSeconds] = useState(0);
  // Phase 9 (J-VOICEOVER): CapCut's voiceover panel has a 3-second
  // countdown, an input-device dropdown, and records while the video
  // plays. `voCount` is the countdown number; `voWasPlaying` restores
  // the timeline's playing state when the take ends.
  const [voCount, setVoCount] = useState(3);
  const [mics, setMics] = useState<VoiceoverMicrophone[]>([]);
  const [micId, setMicId] = useState<string>(() => {
    try {
      return localStorage.getItem('vidora.voiceover.mic.v1') ?? '';
    } catch {
      return '';
    }
  });
  // v1.0.25 (J-VOICEOVER): CapCut Volume 0–200 + Mute project toggle.
  const [voVolume, setVoVolume] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem('vidora.voiceover.volume.v1'));
      return Number.isFinite(v) && v >= 0 && v <= 200 ? v : 100;
    } catch {
      return 100;
    }
  });
  const [voMuteProject, setVoMuteProject] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vidora.voiceover.mute-project.v1') === '1';
    } catch {
      return false;
    }
  });
  // v1.0.33 (Enhance voice): CapCut's voice enhancement, as an
  // on-device chain (high-pass + presence + compression + normalise)
  // — labelled honestly, no hosted ML model. Persisted like the
  // volume and mute-project settings above.
  const [voEnhance, setVoEnhance] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vidora.voiceover.enhance.v1') === '1';
    } catch {
      return false;
    }
  });
  const voCountdownTimer = useRef<number | null>(null);
  const voWasPlaying = useRef(false);

  const refreshMics = async () => {
    const list = await listMicrophones();
    setMics(list);
    // Drop a saved choice the browser no longer offers.
    if (list.length > 0) {
      setMicId((cur) => (cur && !list.some((m) => m.deviceId === cur) ? '' : cur));
    }
  };

  // Microphone labels only appear after permission is granted, so the
  // list is refreshed on mount (often just "Default microphone") and
  // again after every successful recording grant (see beginRecording).
  useEffect(() => {
    void refreshMics();
    return () => {
      if (voCountdownTimer.current !== null) window.clearInterval(voCountdownTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // v1.0.35: Media → Record (and the focus event) scrolls the
  // recorder into view and highlights it — it used to be buried at
  // the bottom of the panel with no signpost.
  useEffect(() => {
    const focusRecorder = () => {
      requestAnimationFrame(() => {
        recorderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setRecorderHighlight(true);
        window.setTimeout(() => setRecorderHighlight(false), 2600);
      });
    };
    try {
      if (sessionStorage.getItem('vidora.focusRecorder') === '1') {
        sessionStorage.removeItem('vidora.focusRecorder');
        focusRecorder();
      }
    } catch { /* private mode */ }
    window.addEventListener('vidora:focus-recorder', focusRecorder);
    return () => window.removeEventListener('vidora:focus-recorder', focusRecorder);
  }, []);
  const [voRecorder, setVoRecorder] = useState<VoiceoverRecorder | null>(null);
  const [voTimer, setVoTimer] = useState<number | null>(null);

  const originals: OriginalRecipe[] = subTab === 'music' ? ORIGINAL_LOOPS : ORIGINAL_SFX;
  const categories = useMemo(() => ['All', ...Array.from(new Set(originals.map((o) => o.category)))], [originals]);

  const matches = (name: string, tags: string[], cat: string) => {
    const q = query.trim().toLowerCase();
    if (category !== 'All' && cat !== category) return false;
    if (!q) return true;
    return name.toLowerCase().includes(q) || tags.some((t) => t.toLowerCase().includes(q));
  };
  const filteredOriginals = originals.filter((o) => matches(o.name, o.tags, o.category) && (!showFavorites || favorites.includes(o.id)) && panelFilterMatches(audioFilter, { favorite: favorites.includes(o.id), pro: false }));

  const previewOriginal = async (recipe: OriginalRecipe) => {
    setRenderingId(recipe.id);
    try {
      const rendered = await renderOriginal(recipe);
      const started = playPreview(rendered.url);
      setPlayingId(started ? recipe.id : null);
    } catch {
      // Rendering unavailable in this environment — nothing to preview.
    } finally {
      setRenderingId(null);
    }
  };

  const addOriginal = async (recipe: OriginalRecipe) => {
    setRenderingId(recipe.id);
    try {
      const rendered = await renderOriginal(recipe);
      const item: MediaItem = {
        createdAt: new Date().toISOString(),
        duration: rendered.duration,
        folderId: 'folder-all',
        id: newId('media'),
        kind: 'audio',
        mime: 'audio/wav',
        name: recipe.name,
        peakLevel: rendered.peakLevel,
        peaks: rendered.peaks,
        size: rendered.blob.size,
        src: rendered.url,
      };
      addMediaItem(item);
      addAudioClip(item.id);
    } catch {
      // OfflineAudioContext unavailable (e.g. headless test env) — the row stays usable.
    } finally {
      setRenderingId(null);
    }
  };

  const beginRecording = async () => {
    setVoError(null);
    setVoState('requesting');
    try {
      const recorder = await startVoiceoverRecording(micId || undefined, voVolume);
      void refreshMics();
      setVoRecorder(recorder);
      setVoSeconds(0);
      // CapCut records while the video plays so the take can follow the
      // picture; restore the previous playing state when the take ends.
      voWasPlaying.current = playing;
      if (voMuteProject) setVoiceoverMuteProject(true);
      setPlaying(true);
      setVoState('recording');
      const startedAt = Date.now();
      const timer = window.setInterval(() => setVoSeconds(Math.floor((Date.now() - startedAt) / 1000)), 500);
      setVoTimer(timer);
    } catch (e) {
      setVoiceoverMuteProject(false);
      setPlaying(voWasPlaying.current);
      setVoError((e as Error).message);
      setVoState('error');
    }
  };

  const startRecording = () => {
    // CapCut's 3-second countdown before the take starts. The remaining
    // count lives in a closure (not in a state updater) so the interval
    // can start the recording exactly once when it reaches zero.
    setVoError(null);
    setVoState('countdown');
    setVoCount(3);
    let remaining = 3;
    if (voCountdownTimer.current !== null) window.clearInterval(voCountdownTimer.current);
    voCountdownTimer.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (voCountdownTimer.current !== null) {
          window.clearInterval(voCountdownTimer.current);
          voCountdownTimer.current = null;
        }
        setVoCount(0);
        void beginRecording();
      } else {
        setVoCount(remaining);
      }
    }, 1000);
  };

  const cancelCountdown = () => {
    if (voCountdownTimer.current !== null) {
      window.clearInterval(voCountdownTimer.current);
      voCountdownTimer.current = null;
    }
    setVoState('idle');
  };

  const stopRecording = async () => {
    if (!voRecorder) return;
    const seconds = voSeconds;
    const recorder = voRecorder;
    if (voTimer !== null) {
      window.clearInterval(voTimer);
      setVoTimer(null);
    }
    setVoRecorder(null);
    setVoState('idle');
    setVoiceoverMuteProject(false);
    setPlaying(voWasPlaying.current);
    const blob = await recorder.stop();
    if (seconds < 1 && blob.size < 1000) {
      setVoError('Recording too short — nothing saved.');
      return; // too short — nothing saved
    }
    const stamp = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
    // v1.0.33 (Enhance voice): clean the take up on-device before it
    // lands on the timeline; on failure keep the raw take and say so.
    let take = blob;
    if (voEnhance) {
      try {
        take = await enhanceVoiceAudio(blob);
      } catch {
        setVoError('Enhance voice failed for this take — added the raw recording instead.');
      }
    }
    await addVoiceoverClip(take, `Voiceover ${stamp}`, Math.max(1, seconds));
  };

  const row = (
    id: string,
    name: string,
    duration: number | undefined,
    author: string,
    onPlay: () => void,
    onAdd: () => void,
    adding?: boolean,
  ) => (
    <li key={id} className="flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5">
      <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded" aria-hidden="true">
        <img src={tileSceneDataUrl(id, 96, 96)} alt="" className="h-full w-full object-cover" />
        <span className="absolute right-0.5 bottom-0 text-[10px] font-bold text-white drop-shadow">♪</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium">{name}</span>
        <span className="block text-[10px] text-zinc-500">
          {duration !== undefined ? formatDuration(duration) : '—'} · {author}
        </span>
      </span>
      <button type="button" onClick={onPlay} aria-label={playingId === id ? `Stop preview ${name}` : `Preview ${name}`} className="rounded border border-zinc-700 px-1.5 py-0.5 text-[11px]" title={playingId === id ? 'Stop preview' : 'Preview'}>
        {playingId === id ? '■' : '▶'}
      </button>
      <button type="button" onClick={() => toggleFavorite(id)} aria-pressed={favorites.includes(id)} aria-label={`Favorite ${name}`} className={`rounded px-1 text-[13px] ${favorites.includes(id) ? 'text-[#FFD34D]' : 'text-zinc-500 hover:text-zinc-200'}`}>★</button>
      <button type="button" onClick={onAdd} disabled={adding} aria-label={`Add ${name} to timeline`} className="rounded border border-zinc-700 px-1.5 py-0.5 text-[11px] disabled:opacity-50" title="Add to timeline">
        {adding ? '…' : '+'}
      </button>
    </li>
  );

  return (
    <PanelShell
      subNav={<>
        <SubNavItem active={showFavorites} onClick={() => setShowFavorites(true)}>Favorites</SubNavItem>
        <SubNavItem active={!showFavorites && subTab === 'music'} onClick={() => { setSubTab('music'); setShowFavorites(false); }}>Music</SubNavItem>
        <SubNavItem active={!showFavorites && subTab === 'sfx'} onClick={() => { setSubTab('sfx'); setShowFavorites(false); }}>Sound effects</SubNavItem>
      </>}
    >
      <PanelSearch value={query} onChange={setQuery} placeholder={subTab === 'music' ? 'Search music' : 'Search sound effects'} filter={audioFilter} onFilterChange={setAudioFilter} />

      <section className="mt-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-zinc-300">{showFavorites ? 'Favorites' : 'Categories'}</h3>
          <button type="button" onClick={() => setShowCategories((v) => !v)} className="text-[11px] text-violet-400">
            {showCategories ? 'Hide' : 'View all'}
          </button>
        </div>
        {showCategories ? (
          <div className="mt-1 grid grid-cols-3 gap-1">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-md border px-2 py-1 text-[11px] ${category === c ? 'border-violet-500 bg-[#00D9D9]/10' : 'border-zinc-700'}`}
              >
                {c}
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-1 text-[11px] text-zinc-500">{category === 'All' ? 'All categories' : category}</p>
        )}
      </section>

      <section className="mt-3">
        <SectionHeading>Recommended</SectionHeading>
        {filteredOriginals.length === 0 ? (
          <p className="mt-2 text-xs text-zinc-500">
            No tracks match “{query}”. <button type="button" className="text-violet-400" onClick={() => { setQuery(''); setCategory('All'); }}>Clear</button>
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {filteredOriginals.map((o) =>
              row(o.id, o.name, o.duration, o.category, () => previewOriginal(o), () => addOriginal(o), renderingId === o.id),
            )}
          </ul>
        )}
      </section>

      <section ref={recorderRef} aria-label="Voiceover recorder" className={`mt-4 scroll-mt-4 rounded-lg border-t border-zinc-800 pt-3 transition-shadow ${recorderHighlight ? 'shadow-[0_0_0_2px_#00D9D9] bg-[#00D9D9]/5 px-2 pb-2' : ''}`}>
        <h3 className="text-xs font-semibold text-zinc-300">Voiceover</h3>
        {voState === 'recording' ? (
          <div className="mt-2 space-y-2">
            <p className="text-xs text-red-400">● Recording {String(Math.floor(voSeconds / 60)).padStart(2, '0')}:{String(voSeconds % 60).padStart(2, '0')}</p>
            <button type="button" onClick={stopRecording} className="w-full rounded-md border border-red-500 bg-red-600/20 px-2 py-1.5 text-xs">
              Stop and add to timeline
            </button>
          </div>
        ) : voState === 'countdown' ? (
          <div className="mt-2 space-y-2 text-center">
            <p className="text-3xl font-bold text-[#00D9D9]" aria-live="polite">{voCount}</p>
            <p className="text-[11px] text-zinc-500">Get ready — recording starts when the countdown ends.</p>
            <button type="button" onClick={cancelCountdown} className="w-full rounded-md border border-zinc-700 px-2 py-1.5 text-xs">
              Cancel
            </button>
          </div>
        ) : (
          <>
            <label className="mt-2 block text-[11px] text-zinc-500">
              Microphone
              <select
                value={micId}
                onChange={(e) => {
                  setMicId(e.target.value);
                  try {
                    localStorage.setItem('vidora.voiceover.mic.v1', e.target.value);
                  } catch {
                    // Private mode: the choice just does not persist.
                  }
                }}
                aria-label="Microphone"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
              >
                <option value="">Default microphone</option>
                {mics.map((m) => (
                  <option key={m.deviceId} value={m.deviceId}>{m.label}</option>
                ))}
              </select>
            </label>
            <label className="mt-2 block text-[11px] text-zinc-500">
              <span className="flex items-center justify-between">
                <span>Volume</span>
                <span className="font-mono text-zinc-300">{voVolume}</span>
              </span>
              <input
                type="range"
                min={0}
                max={200}
                step={1}
                value={voVolume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVoVolume(v);
                  try {
                    localStorage.setItem('vidora.voiceover.volume.v1', String(v));
                  } catch {
                    // Private mode: the choice just does not persist.
                  }
                }}
                aria-label="Voiceover volume"
                className="mt-1 w-full"
              />
            </label>
            {voVolume === 0 && <p className="mt-1 text-[11px] text-amber-300">Volume is 0 — the take will be silent.</p>}
            <label className="mt-2 flex items-center gap-2 text-[11px] text-zinc-400">
              <input
                type="checkbox"
                checked={voMuteProject}
                onChange={(e) => {
                  setVoMuteProject(e.target.checked);
                  try {
                    localStorage.setItem('vidora.voiceover.mute-project.v1', e.target.checked ? '1' : '0');
                  } catch {
                    // Private mode: the choice just does not persist.
                  }
                }}
                aria-label="Mute project while recording"
              />
              Mute project while recording
            </label>
            <label className="mt-2 flex items-center gap-2 text-[11px] text-zinc-400">
              <input
                type="checkbox"
                checked={voEnhance}
                onChange={(e) => {
                  setVoEnhance(e.target.checked);
                  try {
                    localStorage.setItem('vidora.voiceover.enhance.v1', e.target.checked ? '1' : '0');
                  } catch {
                    // Private mode: the choice just does not persist.
                  }
                }}
                aria-label="Enhance voice on voiceover recordings"
              />
              Enhance voice
            </label>
            <button type="button" onClick={startRecording} disabled={voState === 'requesting'} className="mt-2 w-full rounded-md border border-zinc-700 px-2 py-1.5 text-xs disabled:opacity-50">
              {voState === 'requesting' ? 'Asking for microphone…' : '● Record voiceover'}
            </button>
            {voState === 'error' && voError && <p className="mt-1 text-[11px] text-red-400">{voError}</p>}
          </>
        )}
      </section>

    </PanelShell>
  );
}
