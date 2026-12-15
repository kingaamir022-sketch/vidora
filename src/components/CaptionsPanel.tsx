import { useEffect, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { CAPTION_LANGUAGES, allCaptionStyles, countFillerWords, cueAt, generateAiFontStyle, registerCustomCaptionStyle, type CaptionStylePreset } from '../lib/captions';
import { clampTtsRatePitch, pickVoice, voiceInfos, type TtsVoiceInfo } from '../lib/tts';
import { findClip } from '../lib/timeline';
import { probeAi, transcribeAudio, type AiProbe } from '../lib/aiEngines';
import { tileIsPro } from '../lib/tileLibrary';
import CapCutTile from './CapCutTile';
import PanelShell, { PanelSearch, SectionHeading, SubNavGroup, SubNavItem, panelFilterMatches, type PanelFilter } from './PanelShell';

/**
 * Captions panel (Phase 3, SPEC I — I-CAPTION-AUTO/MANUAL/STYLE, I-SRT,
 * I-TRANSLATE, I-TTS, I-TRANSCRIPT).
 * CapCut-fix (2026-11-25, K1–K5): sub-nav Auto captions, Templates ^
 * (Favorites, Trending, Classic, NEW, Hits, Word), Auto lyrics.
 * v1.0.33 (Captions rail, v03): the rail also has "Add captions"
 * (manual cues), "Local captions" (import a caption file) and
 * "Generate AI font" — all three now have their own views. Auto
 * captions also has CapCut's "Bilingual captions" dropdown and
 * "Identify filler words" toggle (v03).
 * Templates view: search "People are searching Basic" + filter, a
 * "Trending" heading, a 2-col grid of caption style tiles and a bottom
 * bar — "Delete current captions" + "Generate captions" (K3).
 * v1.0.45 tiles round (audit + behavior/placement research
 * 2026-12-14): square dark CapCutTile with the big styled caption
 * word (active word highlighted), NO name/meta under the tile, Pro
 * diamond ~82% (tileIsPro), heart favourite, download-to-library
 * circle (the old sample-SRT file download is gone; SRT export lives
 * in Local captions). Click applies the style immediately (inspector
 * semantics, no "+" / no drag); "Apply to all captions" tick carries
 * it to every cue, unticked restyles only the cue at the playhead;
 * Reset returns to the default style. Auto captions:
 * language dropdown + Generate. Auto lyrics: the same flow for lyrics.
 * Manual captions + .srt/.vtt/.ass/.lrc upload (K4 — .lrc import added
 * 2026-11-25). CapCut's "1 use/month" limit does NOT apply — generation
 * is local, and the panel says so. All caption styles are ORIGINAL
 * Vexora designs. Word category (K5): 3 word-by-word highlight styles.
 */
export const CAPTION_TEMPLATE_NAV = ['Favorites', 'Trending', 'Classic', 'NEW', 'Hits', 'Word', 'Glow', 'Frame', 'Aesthetic', 'Monoline', 'Multiline'] as const;

export default function CaptionsPanel() {
  const project = useProjectStore((s) => s.project);
  const playhead = useProjectStore((s) => s.playhead);
  const setPlayhead = useProjectStore((s) => s.setPlayhead);
  const addCaptionCue = useProjectStore((s) => s.addCaptionCue);
  const updateCaptionCue = useProjectStore((s) => s.updateCaptionCue);
  const deleteCaptionCue = useProjectStore((s) => s.deleteCaptionCue);
  const deleteAllCaptions = useProjectStore((s) => s.deleteAllCaptions);
  const splitCaptionCueAtPlayhead = useProjectStore((s) => s.splitCaptionCueAtPlayhead);
  const setCaptionStyle = useProjectStore((s) => s.setCaptionStyle);
  const importCaptionsFile = useProjectStore((s) => s.importCaptionsFile);
  const exportCaptions = useProjectStore((s) => s.exportCaptions);
  const generateCaptionsFromTranscript = useProjectStore((s) => s.generateCaptionsFromTranscript);
  const generateCaptionsFromWords = useProjectStore((s) => s.generateCaptionsFromWords);
  const selectedClipIds = useProjectStore((s) => s.selectedClipIds);
  const translateCaptionCue = useProjectStore((s) => s.translateCaptionCue);
  const addTtsNarration = useProjectStore((s) => s.addTtsNarration);
  const setBilingualLanguage = useProjectStore((s) => s.setBilingualLanguage);
  const removeFillerWordsFromCaptions = useProjectStore((s) => s.removeFillerWordsFromCaptions);

  const [capSection, setCapSection] = useState<'auto' | 'templates' | 'lyrics' | 'local' | 'aifont' | 'manual'>('templates');
  const [templateCategory, setTemplateCategory] = useState<string>('Trending');
  const [applyToAll, setApplyToAll] = useState(true);
  const [styleNote, setStyleNote] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [captionFilter, setCaptionFilter] = useState<PanelFilter>('all');
  const [generateNote, setGenerateNote] = useState<string | null>(null);
  const [language, setLanguage] = useState('en');
  const [transcript, setTranscript] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importInfo, setImportInfo] = useState<string | null>(null);
  const [translateLang, setTranslateLang] = useState('ur');
  const [translateDrafts, setTranslateDrafts] = useState<Record<string, string>>({});
  const [ttsText, setTtsText] = useState('');
  const [ttsVoice, setTtsVoice] = useState('');
  const [ttsRate, setTtsRate] = useState(1);
  const [ttsPitch, setTtsPitch] = useState(1);
  const [voices, setVoices] = useState<TtsVoiceInfo[]>([]);
  const [ttsNote, setTtsNote] = useState<string | null>(null);
  // Phase 7 (v1.0.22): Vosk speech-to-text — desktop app only.
  const [sttProbe, setSttProbe] = useState<AiProbe | null>(null);
  const [sttBusy, setSttBusy] = useState(false);
  const [sttNote, setSttNote] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    probeAi().then((p) => {
      if (live) setSttProbe(p);
    });
    return () => {
      live = false;
    };
  }, []);

  const generateFromAudio = async () => {
    if (!project || sttBusy) return;
    const found = selectedClipIds.length > 0 ? findClip(project, selectedClipIds[0]) : null;
    const clip = found?.clip;
    if (!clip || (clip.type !== 'video' && clip.type !== 'audio')) {
      setSttNote('Select a video or audio clip on the timeline first.');
      return;
    }
    const media = clip.mediaId ? project.media.find((m) => m.id === clip.mediaId) : undefined;
    if (!media?.src) {
      setSttNote('That clip has no audio file in this session — re-import the media first.');
      return;
    }
    setSttBusy(true);
    setSttNote('Listening to the clip…');
    try {
      const blob = await (await fetch(media.src)).blob();
      const words = await transcribeAudio(blob, clip.sourceStart ?? 0, clip.duration);
      if (words.length === 0) {
        setSttNote('No speech was recognised in this clip — check the audio, or paste a transcript below.');
      } else {
        generateCaptionsFromWords(words, clip.start, identifyFillers);
        setSttNote(`Added ${words.length} recognised words as captions. Check the words — the small offline model can mis-hear some.`);
      }
    } catch (err) {
      setSttNote(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setSttBusy(false);
    }
  };
  // v1.0.33 (Captions rail, v03): "Bilingual captions" (second
  // language under the main line) + "Identify filler words" live in
  // the Auto captions section; "Generate AI font" has its own view.
  const [identifyFillers, setIdentifyFillers] = useState(false);
  const [fillerNote, setFillerNote] = useState<string | null>(null);
  const [aiFontPrompt, setAiFontPrompt] = useState('');
  const [aiFontNote, setAiFontNote] = useState<string | null>(null);
  const [aiFonts, setAiFonts] = useState(() => allCaptionStyles().filter((s) => s.id.startsWith('ai-font-')));
  const generateAiFont = () => {
    if (!aiFontPrompt.trim()) return;
    const style = generateAiFontStyle(aiFontPrompt);
    registerCustomCaptionStyle(style);
    setAiFonts((f) => [...f, style]);
    setCaptionStyle(style.id);
    setAiFontNote(`Generated “${style.name}” (${style.fontFamily ?? 'sans-serif'}, ${style.fontSize}px) and applied it to all captions.`);
  };
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vidora.caption-favorites.v1') ?? '[]') as string[];
    } catch {
      return [];
    }
  });

  const toggleFavorite = (id: string) => {
    setFavorites((f) => {
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      localStorage.setItem('vidora.caption-favorites.v1', JSON.stringify(next));
      return next;
    });
  };

  const cues = project?.captions ?? [];
  const cueHere = cueAt(cues, playhead);
  const activeStyleId = (!applyToAll && cueHere?.styleId) || project?.captionStyleId || 'classic-box';

  /**
   * Placement research §7: click a template applies its style to the
   * selected caption; the Apply-to-all tick carries it to every
   * caption, unticked = single caption (here: the cue at the
   * playhead, our selected-caption equivalent). No new clip, timing
   * unchanged.
   */
  const applyCaptionStyle = (style: CaptionStylePreset) => {
    if (applyToAll) {
      setCaptionStyle(style.id);
      for (const cue of cues) {
        if (cue.styleId && cue.styleId !== style.id) updateCaptionCue(cue.id, { styleId: style.id });
      }
      setStyleNote(
        cues.length > 0
          ? `“${style.name}” applied to all ${cues.length} caption${cues.length === 1 ? '' : 's'}.`
          : `“${style.name}” will style your captions — generate captions first (Auto captions).`,
      );
    } else if (cueHere) {
      updateCaptionCue(cueHere.id, { styleId: style.id });
      setStyleNote(`“${style.name}” applied to the caption at the playhead only. Tick “Apply to all captions” to carry it to every caption.`);
    } else {
      setStyleNote('No caption at the playhead — move the playhead onto a caption, or tick “Apply to all captions”.');
    }
  };

  const resetCaptionStyle = () => {
    setCaptionStyle('classic-box');
    for (const cue of cues) {
      if (cue.styleId && cue.styleId !== 'classic-box') updateCaptionCue(cue.id, { styleId: 'classic-box' });
    }
    setStyleNote('Caption style reset to the default (Classic Box).');
  };

  const templateStyles = allCaptionStyles().filter((s) => {
    if (query && !`${s.name} ${s.description}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (!panelFilterMatches(captionFilter, { favorite: favorites.includes(s.id), pro: tileIsPro(`caption:${s.id}`) })) return false;
    if (templateCategory === 'Favorites') return favorites.includes(s.id);
    return s.category === templateCategory;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const load = () => setVoices(voiceInfos(window.speechSynthesis.getVoices().map((v) => ({ lang: v.lang, localService: v.localService, name: v.name }))));
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    const err = await importCaptionsFile(file);
    if (err) {
      setImportError(err);
      setImportInfo(null);
    } else {
      setImportError(null);
      setImportInfo(`Imported ${file.name}.`);
    }
  };

  const download = (format: 'srt' | 'vtt') => {
    const text = exportCaptions(format);
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project?.name ?? 'captions'}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const previewTts = () => {
    if (!ttsText.trim()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTtsNote('Speech synthesis is not available in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(ttsText.trim());
    const voice = window.speechSynthesis.getVoices().find((v) => v.name === pickVoice(voices, ttsVoice));
    if (voice) utter.voice = voice;
    utter.rate = clampTtsRatePitch(ttsRate);
    utter.pitch = clampTtsRatePitch(ttsPitch);
    window.speechSynthesis.speak(utter);
    setTtsNote(null);
  };

  const generateFrom = (text: string) => {
    if (!text.trim()) return;
    const before = useProjectStore.getState().project?.captions.length ?? 0;
    generateCaptionsFromTranscript(text, language, identifyFillers);
    const after = useProjectStore.getState().project?.captions.length ?? 0;
    const added = after - before;
    // v1.0.35: clear confirmation + where the cues live (this build
    // keeps cues in the caption list, not as timeline clips).
    setGenerateNote(
      added > 0
        ? `✓ Generated ${added} caption cue${added === 1 ? '' : 's'}. They show on the preview at their times and live in the Transcript below and in Add captions, where you can edit each cue.`
        : 'No cues were generated — check the text and try again.',
    );
    setTranscript('');
    setLyrics('');
  };

  return (
    <PanelShell
      subNav={<>
        <SubNavItem active={capSection === 'auto'} onClick={() => setCapSection('auto')}>Auto captions</SubNavItem>
        <SubNavGroup title="Templates">
          {CAPTION_TEMPLATE_NAV.map((n) => (
            <SubNavItem key={n} active={capSection === 'templates' && templateCategory === n} onClick={() => { setCapSection('templates'); setTemplateCategory(n); }}>{n}</SubNavItem>
          ))}
        </SubNavGroup>
        <SubNavItem active={capSection === 'lyrics'} onClick={() => setCapSection('lyrics')}>Auto lyrics</SubNavItem>
        {/* v1.0.33 (Captions rail, v03): the rail items that were
            missing — "Add captions" (manual cues), "Local captions"
            (import a caption file) and "Generate AI font". */}
        <SubNavItem active={capSection === 'manual'} onClick={() => setCapSection('manual')}>Add captions</SubNavItem>
        <SubNavItem active={capSection === 'local'} onClick={() => setCapSection('local')}>Local captions</SubNavItem>
        <SubNavItem active={capSection === 'aifont'} onClick={() => setCapSection('aifont')}>Generate AI font</SubNavItem>
      </>}
    >
      {capSection === 'templates' && (
        <>
          <PanelSearch value={query} onChange={setQuery} placeholder="People are searching Basic" filter={captionFilter} onFilterChange={setCaptionFilter} />
          <SectionHeading>{query ? `Results for "${query}"` : templateCategory}</SectionHeading>
          <div className="mt-1 flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={applyToAll}
                onChange={(e) => setApplyToAll(e.target.checked)}
                aria-label="Apply to all captions"
              />
              Apply to all captions
            </label>
            <button
              type="button"
              onClick={resetCaptionStyle}
              className="rounded-md border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 hover:border-zinc-500"
              title="Reset caption style to the default"
            >
              Reset style
            </button>
          </div>
          {styleNote && <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500" role="status">{styleNote}</p>}
          <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
            {templateStyles.map((style) => {
              const glow = style.category === 'Glow';
              const frame = style.category === 'Frame';
              const multiline = style.category === 'Multiline';
              const wordStyle = {
                color: style.color,
                fontFamily: style.fontFamily ?? 'sans-serif',
                fontSize: `${Math.min(18, style.fontSize * 0.55).toFixed(1)}cqw`,
                fontWeight: 800,
                lineHeight: 1.15,
                textShadow: glow
                  ? `0 0 10px ${style.color}, 0 0 22px ${style.color}`
                  : '0 1px 5px rgba(0,0,0,0.7)',
              } as const;
              return (
                <CapCutTile
                  key={style.id}
                  testId={`caption-tile-${style.id}`}
                  title={`${style.name} — ${style.description}`}
                  pro={tileIsPro(`caption:${style.id}`)}
                  selected={activeStyleId === style.id}
                  favorite={favorites.includes(style.id)}
                  onFavorite={() => toggleFavorite(style.id)}
                  downloadKey={`caption:${style.id}`}
                  onClick={() => applyCaptionStyle(style)}
                >
                  <span className="flex h-full w-full items-center justify-center bg-[#161616] px-[7cqw] pb-[20cqw] pt-[7cqw]">
                    <span
                      className="max-w-full text-center"
                      style={{
                        background: style.background,
                        border: frame ? `2px solid ${style.color}` : undefined,
                        borderRadius: 8,
                        padding: style.background === 'transparent' && !frame ? '1.5cqw 3cqw' : '4.5cqw 6cqw',
                      }}
                    >
                      <span style={wordStyle}>
                        Your{' '}
                        <span
                          style={{
                            background: style.highlightBackground ?? '#7C3AED',
                            borderRadius: 5,
                            color: style.highlight ?? '#FFFFFF',
                            padding: '0 3.5cqw',
                          }}
                        >
                          caption
                        </span>
                        {multiline && (
                          <>
                            <br />
                            <span style={{ ...wordStyle, fontSize: `${Math.min(14, style.fontSize * 0.44).toFixed(1)}cqw` }}>
                              second line
                            </span>
                          </>
                        )}
                      </span>
                    </span>
                  </span>
                </CapCutTile>
              );
            })}
            {templateStyles.length === 0 && (
              <p className="col-span-2 text-[11px] text-zinc-500">
                {templateCategory === 'Favorites' && !query
                  ? 'No favorites yet — tap the heart on a caption style to pin it here.'
                  : 'No caption styles match.'}
              </p>
            )}
          </div>
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-800 pt-3">
            <button type="button" onClick={deleteAllCaptions} disabled={cues.length === 0} className="rounded-md border border-zinc-700 px-2 py-1.5 text-xs text-red-300 disabled:opacity-40">
              Delete current captions
            </button>
            <button
              type="button"
              onClick={() => setCapSection('auto')}
              className="rounded-md bg-[#00D9D9] px-4 py-1.5 text-xs font-semibold text-[#062A2A]"
            >
              Generate captions
            </button>
          </div>
        </>
      )}

      {capSection === 'auto' && (
        <>
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-300">Auto captions</h3>
            <label className="flex items-center justify-between gap-2 text-xs">
              Language
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1" aria-label="Caption language">
                {CAPTION_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-2 text-xs">
              Bilingual captions
              <select
                value={project?.bilingualLanguage ?? ''}
                onChange={(e) => setBilingualLanguage(e.target.value === '' ? null : e.target.value)}
                className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1"
                aria-label="Bilingual captions second language"
              >
                <option value="">None</option>
                {CAPTION_LANGUAGES.filter((l) => l.code !== language).map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </label>
            <p className="text-[11px] leading-relaxed text-zinc-500">
              With a second language, any cue that has a translation in it shows that line under the main caption (write translations per cue in Add captions).
            </p>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={identifyFillers} onChange={(e) => setIdentifyFillers(e.target.checked)} />
              Identify filler words
            </label>
            <p className="text-[11px] leading-relaxed text-zinc-500">
              Flags “um”, “uh”, “like” and other fillers on the generated cues — they show underlined in the transcript below, and you can remove them all at once.
            </p>
            {countFillerWords(cues) > 0 && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-amber-900 bg-amber-950/40 px-2 py-1.5">
                <span className="text-[11px] text-amber-200">{countFillerWords(cues)} filler {countFillerWords(cues) === 1 ? 'word' : 'words'} flagged.</span>
                <button
                  type="button"
                  onClick={() => { const removed = removeFillerWordsFromCaptions(); setFillerNote(removed > 0 ? `Removed ${removed} filler ${removed === 1 ? 'word' : 'words'} from the captions.` : 'No filler words to remove.'); }}
                  className="rounded-md border border-amber-700 px-2 py-1 text-[11px] text-amber-200"
                >
                  Remove filler words
                </button>
              </div>
            )}
            {fillerNote && <p className="text-[11px] text-emerald-400">{fillerNote}</p>}
            {/* Phase 7 (v1.0.22): Vosk speech-to-text, desktop app only.
                The probe runs once on panel mount; the button is honest
                about why it is unavailable (web build / model missing). */}
            <button
              type="button"
              onClick={generateFromAudio}
              disabled={sttBusy || !sttProbe || !sttProbe.vosk.available}
              className="w-full rounded-md bg-[#00D9D9] px-2 py-1.5 text-xs font-semibold text-[#062A2A] disabled:opacity-40"
            >
              {sttBusy ? 'Listening…' : 'Generate from selected clip audio'}
            </button>
            <p className="text-[11px] leading-relaxed text-zinc-500">
              {sttProbe === null
                ? 'Speech-to-text runs on your computer with Vosk (English, small model) — no internet, no monthly limit. It needs the desktop app.'
                : sttProbe.vosk.available
                  ? 'Speech-to-text runs on your computer with Vosk (English, small model) — no internet, no monthly limit. Words keep their real timings.'
                  : `Speech-to-text is not available here: ${sttProbe.vosk.reason ?? 'Vosk is missing.'} Paste a transcript below instead.`}
            </p>
            {sttNote && <p className="text-[11px] leading-relaxed text-cyan-300">{sttNote}</p>}
            <label className="block text-xs">
              <span className="text-zinc-400">Transcript (paste or type what is said)</span>
              <textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={3}
                placeholder="Type or paste the spoken words here…"
                aria-label="Transcript for auto captions"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs"
              />
            </label>
            <button
              type="button"
              onClick={() => generateFrom(transcript)}
              disabled={!transcript.trim()}
              className="w-full rounded-md bg-[#00D9D9] px-2 py-1.5 text-xs font-semibold text-[#062A2A] disabled:opacity-40"
            >
              Generate captions
            </button>
            {!transcript.trim() && (
              <p className="text-[11px] text-amber-300">Paste or type a transcript first — Generate stays disabled while the box is empty.</p>
            )}
            {generateNote && <p role="status" className="text-[11px] leading-relaxed text-emerald-400">{generateNote}</p>}
            <p className="text-[11px] leading-relaxed text-zinc-500">
              This build times a transcript you paste: it spreads the words evenly across the selected clip (or the whole project) with word-level timing. No monthly limit — generation is local.
            </p>
          </section>

          <section className="mt-4 space-y-2 border-t border-zinc-800 pt-3">
            <h3 className="text-xs font-semibold text-zinc-300">Transcript</h3>
            {cues.length === 0 && <p className="text-[11px] text-zinc-500">No cues yet — the transcript appears here once captions exist. Click any word to seek to it.</p>}
            <div className="space-y-1">
              {cues.map((cue) => (
                <p key={cue.id} className="text-xs leading-relaxed text-zinc-300">
                  {cue.words.map((word, i) => (
                    <button
                      key={`${cue.id}-${i}`}
                      type="button"
                      onClick={() => setPlayhead(word.start)}
                      className={`mr-1 rounded px-0.5 hover:bg-[#00D9D9]/20 ${playhead >= word.start && playhead < word.end ? 'bg-[#00D9D9]/30 text-white' : ''} ${word.filler ? 'underline decoration-amber-400 decoration-2 underline-offset-2' : ''}`}
                      title={`${word.start.toFixed(2)}s${word.filler ? ' — filler word' : ''}`}
                    >
                      {word.text}
                    </button>
                  ))}
                </p>
              ))}
            </div>
          </section>

          <section className="mt-4 space-y-2 border-t border-zinc-800 pt-3">
            <h3 className="text-xs font-semibold text-zinc-300">Text-to-speech</h3>
            <label className="block text-xs">
              <span className="text-zinc-400">Narration text</span>
              <textarea value={ttsText} onChange={(e) => setTtsText(e.target.value)} rows={2} placeholder="Type the narration…" aria-label="Narration text" className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs" />
            </label>
            <label className="block text-xs">
              <span className="text-zinc-400">Voice {voices.length === 0 ? '(none available in this browser)' : `(${voices.length} available)`}</span>
              <select value={ttsVoice} onChange={(e) => setTtsVoice(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs" aria-label="TTS voice">
                <option value="">Default voice</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs">
              Rate
              <input type="range" min={0.5} max={2} step={0.1} value={ttsRate} onChange={(e) => setTtsRate(Number(e.target.value))} className="flex-1" aria-label="TTS rate" />
              <span className="w-8 text-right font-mono">{ttsRate.toFixed(1)}×</span>
            </label>
            <label className="flex items-center gap-2 text-xs">
              Pitch
              <input type="range" min={0.5} max={2} step={0.1} value={ttsPitch} onChange={(e) => setTtsPitch(Number(e.target.value))} className="flex-1" aria-label="TTS pitch" />
              <span className="w-8 text-right font-mono">{ttsPitch.toFixed(1)}</span>
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={previewTts} disabled={!ttsText.trim()} className="flex-1 rounded-md border border-zinc-700 px-2 py-1.5 text-xs disabled:opacity-40">Preview voice</button>
              <button
                type="button"
                onClick={() => { if (ttsText.trim()) { addTtsNarration(ttsText.trim(), pickVoice(voices, ttsVoice), ttsRate, ttsPitch); setTtsText(''); } }}
                disabled={!ttsText.trim()}
                className="flex-1 rounded-md border border-zinc-700 px-2 py-1.5 text-xs disabled:opacity-40"
              >
                Add narration clip
              </button>
            </div>
            {ttsNote && <p className="text-[11px] text-amber-400">{ttsNote}</p>}
            <p className="text-[11px] leading-relaxed text-zinc-500">
              Narration clips speak once via the browser voice when the playhead enters them during preview. Rendered TTS audio in export needs an offline TTS engine.
            </p>
          </section>
        </>
      )}

            {capSection === 'lyrics' && (
        <>
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-300">Auto lyrics</h3>
            <label className="block text-xs">
              <span className="text-zinc-400">Lyrics (paste or type the song words)</span>
              <textarea
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
                rows={4}
                placeholder="Type or paste the lyrics here…"
                aria-label="Lyrics for auto lyrics"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs"
              />
            </label>
            <button
              type="button"
              onClick={() => generateFrom(lyrics)}
              disabled={!lyrics.trim()}
              className="w-full rounded-md bg-[#00D9D9] px-2 py-1.5 text-xs font-semibold text-[#062A2A] disabled:opacity-40"
            >
              Generate lyrics captions
            </button>
            {!lyrics.trim() && (
              <p className="text-[11px] text-amber-300">Paste or type the lyrics first — Generate stays disabled while the box is empty.</p>
            )}
            {generateNote && <p role="status" className="text-[11px] leading-relaxed text-emerald-400">{generateNote}</p>}
            <p className="text-[11px] leading-relaxed text-zinc-500">
              Same flow as Auto captions: the words are spread across the selected clip (or the whole project) with word-level timing.
            </p>
          </section>
        </>
      )}

      {capSection === 'manual' && (
        <>
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-300">Add captions</h3>
            <button
              type="button"
              onClick={addCaptionCue}
              className="w-full rounded-md bg-[#00D9D9] px-2 py-1.5 text-xs font-semibold text-[#062A2A]"
            >
              Add caption at playhead
            </button>
            <p className="text-[11px] leading-relaxed text-zinc-500">
              Each cue is a timed line. Edit the text or times in place, split a cue at the playhead, or add a second-language line for Bilingual captions below.
            </p>
            {cues.length === 0 && <p className="text-[11px] text-zinc-500">No captions yet — add one at the playhead.</p>}
            <div className="space-y-2">
              {cues.map((cue) => (
                <div key={cue.id} className="rounded-md border border-zinc-800 bg-zinc-900 p-2">
                  <textarea
                    value={cue.text}
                    onChange={(e) => updateCaptionCue(cue.id, { text: e.target.value })}
                    rows={2}
                    aria-label={`Caption text ${cue.id}`}
                    className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
                  />
                  <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                    <label className="flex items-center gap-1 text-zinc-400">
                      Start
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={cue.start}
                        onChange={(e) => updateCaptionCue(cue.id, { start: Math.max(0, Number(e.target.value)) })}
                        aria-label={`Caption start ${cue.id}`}
                        className="w-16 rounded border border-zinc-700 bg-zinc-950 px-1 py-0.5 font-mono"
                      />
                    </label>
                    <label className="flex items-center gap-1 text-zinc-400">
                      End
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={cue.end}
                        onChange={(e) => updateCaptionCue(cue.id, { end: Math.max(0, Number(e.target.value)) })}
                        aria-label={`Caption end ${cue.id}`}
                        className="w-16 rounded border border-zinc-700 bg-zinc-950 px-1 py-0.5 font-mono"
                      />
                    </label>
                    <button type="button" onClick={() => { setPlayhead(cue.start); }} className="rounded border border-zinc-700 px-1.5 py-0.5" title="Seek to this cue">Seek</button>
                    <button type="button" onClick={() => deleteCaptionCue(cue.id)} className="rounded border border-zinc-700 px-1.5 py-0.5 text-red-300" aria-label={`Delete caption ${cue.id}`}>Delete</button>
                  </div>
                  {project?.bilingualLanguage && (
                    <label className="mt-1.5 block text-[11px] text-zinc-400">
                      {project.bilingualLanguage.toUpperCase()} line (bilingual captions)
                      <input
                        type="text"
                        value={translateDrafts[cue.id] ?? cue.translations[project.bilingualLanguage] ?? ''}
                        onChange={(e) => setTranslateDrafts((d) => ({ ...d, [cue.id]: e.target.value }))}
                        onBlur={() => translateCaptionCue(cue.id, project.bilingualLanguage ?? '', translateDrafts[cue.id] ?? '')}
                        placeholder={`Translation in ${project.bilingualLanguage}`}
                        aria-label={`Bilingual line for caption ${cue.id}`}
                        className="mt-0.5 w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={splitCaptionCueAtPlayhead}
              disabled={cues.length === 0}
              className="w-full rounded-md border border-zinc-700 px-2 py-1.5 text-xs disabled:opacity-40"
              title="Split the cue under the playhead into two at the playhead"
            >
              Split cue at playhead
            </button>
          </section>
        </>
      )}

      {capSection === 'local' && (
        <>
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-300">Local captions</h3>
            <p className="text-[11px] leading-relaxed text-zinc-500">
              Import a caption file from your computer (SRT or VTT) — the cues land on the timeline. Nothing is uploaded anywhere.
            </p>
            <label className="block rounded-md border border-dashed border-zinc-600 px-3 py-3 text-center text-xs text-zinc-300 hover:border-[#00D9D9]">
              Import SRT / VTT file
              <input
                type="file"
                accept=".srt,.vtt,text/plain"
                className="hidden"
                onChange={(e) => void onImport(e.target.files?.[0])}
                aria-label="Import caption file"
              />
            </label>
            {importError && <p className="text-[11px] text-red-400">{importError}</p>}
            {importInfo && <p className="text-[11px] text-emerald-400">{importInfo}</p>}
            <div className="flex gap-2">
              <button type="button" onClick={() => download('srt')} disabled={cues.length === 0} className="flex-1 rounded-md border border-zinc-700 px-2 py-1.5 text-xs disabled:opacity-40">
                Export SRT
              </button>
              <button type="button" onClick={() => download('vtt')} disabled={cues.length === 0} className="flex-1 rounded-md border border-zinc-700 px-2 py-1.5 text-xs disabled:opacity-40">
                Export VTT
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-zinc-500">
              Export writes the current captions ({cues.length} {cues.length === 1 ? 'cue' : 'cues'}) to a file you can open in any editor.
            </p>
            <label className="flex items-center justify-between gap-2 text-xs">
              Translation language
              <select
                value={translateLang}
                onChange={(e) => setTranslateLang(e.target.value)}
                className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1"
                aria-label="Translation language"
              >
                {CAPTION_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </label>
            <p className="text-[11px] leading-relaxed text-zinc-500">
              Set the language above, then type each cue's translation in Add captions — it shows as the second line when Bilingual captions is on.
            </p>
          </section>
        </>
      )}

      {capSection === 'aifont' && (
        <>
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-300">Generate AI font</h3>
            <p className="text-[11px] leading-relaxed text-zinc-500">
              Describe the look you want — “bold neon title”, “soft handwritten”, “retro poster” — and a matching caption style is generated on your device and applied to all captions. It is a keyword-matched style, not a hosted AI model.
            </p>
            <label className="block text-xs">
              <span className="text-zinc-400">Describe the font style</span>
              <input
                type="text"
                value={aiFontPrompt}
                onChange={(e) => setAiFontPrompt(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') generateAiFont(); }}
                placeholder="e.g. bold neon title for a travel video"
                aria-label="AI font prompt"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-xs"
              />
            </label>
            <button
              type="button"
              onClick={generateAiFont}
              disabled={!aiFontPrompt.trim()}
              className="w-full rounded-md bg-[#00D9D9] px-2 py-1.5 text-xs font-semibold text-[#062A2A] disabled:opacity-40"
            >
              Generate font style
            </button>
            {!aiFontPrompt.trim() && (
              <p className="text-[11px] text-amber-300">Describe the font style first — Generate stays disabled while the box is empty.</p>
            )}
            {aiFontNote && <p className="text-[11px] text-emerald-400">{aiFontNote}</p>}
            {aiFonts.length > 0 && (
              <>
                <h4 className="pt-2 text-xs font-semibold text-zinc-300">My fonts ({aiFonts.length})</h4>
                <div className="space-y-1">
                  {aiFonts.map((style) => (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setCaptionStyle(style.id)}
                      className={`block w-full rounded-md border px-2 py-1.5 text-left text-xs ${activeStyleId === style.id ? 'border-[#00D9D9] bg-[#00D9D9]/10' : 'border-zinc-800 bg-zinc-900'}`}
                    >
                      <span className="block font-semibold" style={{ fontFamily: style.fontFamily ?? 'sans-serif' }}>{style.name}</span>
                      <span className="block text-[11px] text-zinc-500">{style.fontFamily ?? 'sans-serif'} · {style.fontSize}px · {style.position}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        </>
      )}
    </PanelShell>
  );
}
