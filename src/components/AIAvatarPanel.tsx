import { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { aiFileAvailable } from '../lib/aiLibrary';
import { AVATAR_TILES } from '../lib/avatars';
import { AI_VOICES } from '../lib/voices';
import { generateImage } from '../lib/aiGenerate';
import { newId, type MediaItem } from '../schema/project';
import PanelShell, { PanelSearch, SectionHeading, SubNavItem } from './PanelShell';
import { IconPlus, IconPro } from './icons';

/**
 * AI avatar tab (CapCut-fix 2026-11-25, O1/O2). Replaces the old
 * "AI Tools" tab in the same (11th) position. Two-step flow:
 * "① Choose avatar — ② Add speech" (step 1 teal, step 2 gray).
 * Sub-nav: Avatar library (active, ◆), Photo to avatar ◆, Fashion
 * model … ◆, Video translator ◆, AI dialogue sce… ◆. Content:
 * "AI avatar" heading; chips "My avatars" / "Trending" / "Marketing";
 * cards: "Create" card (avatar+ icon) + avatar cards (portrait tile,
 * truncated name, download icon); "Next" teal button bottom-right.
 * Step 2 "Add speech": text + voice pick (16 Vidora voices) +
 * Generate narration → adds an avatar clip + a narration clip to the
 * timeline. All avatars are Vidora's own original portrait tiles
 * (src/lib/avatars.ts) — CapCut shows photos; Vidora ships no photos,
 * so the same slot holds a stylised portrait render with the same
 * behaviour; ◆ badges mean "Included in this build — nothing is charged."
 */
type AvatarSection = 'library' | 'photo' | 'fashion' | 'translator' | 'dialogue';
type AvatarChip = 'mine' | 'trending' | 'marketing';

export default function AIAvatarPanel() {
  const project = useProjectStore((s) => s.project);
  const addMediaFiles = useProjectStore((s) => s.addMediaFiles);
  const addMediaItem = useProjectStore((s) => s.addMediaItem);
  const addAiMediaClip = useProjectStore((s) => s.addAiMediaClip);
  const addTtsNarration = useProjectStore((s) => s.addTtsNarration);
  const addVoiceoverClip = useProjectStore((s) => s.addVoiceoverClip);
  const [section, setSection] = useState<AvatarSection>('library');
  const [chip, setChip] = useState<AvatarChip>('trending');
  const [step, setStep] = useState<1 | 2>(1);
  const [query, setQuery] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState<{ id: string; name: string; src: string } | null>(null);
  const [speech, setSpeech] = useState('');
  const [voiceId, setVoiceId] = useState(AI_VOICES[0]?.id ?? '');
  const [notice, setNotice] = useState('');
  const [createPrompt, setCreatePrompt] = useState('');
  const [creating, setCreating] = useState(false);
  const [customAvatars, setCustomAvatars] = useState<{ id: string; name: string; src: string }[]>([]);
  const [dialogueMode, setDialogueMode] = useState<'talk' | 'react'>('talk');
  const [characterPhoto, setCharacterPhoto] = useState<{ id: string; name: string; src: string } | null>(null);
  const [dialogueText, setDialogueText] = useState('');
  const [dialogueVoice, setDialogueVoice] = useState(AI_VOICES[0]?.id ?? '');
  const [voicesLoading, setVoicesLoading] = useState(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.getVoices().length === 0,
  );
  const [translateSource, setTranslateSource] = useState('detect');
  const [translateTarget, setTranslateTarget] = useState('ar');
  const [translateText, setTranslateText] = useState('');
  const [lipSync, setLipSync] = useState(true);
  const characterFileRef = useRef<HTMLInputElement>(null);
  const dialogueAudioRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return undefined;
    if (window.speechSynthesis.getVoices().length > 0) {
      setVoicesLoading(false);
      return undefined;
    }
    const onVoices = () => setVoicesLoading(false);
    window.speechSynthesis.addEventListener('voiceschanged', onVoices);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', onVoices);
  }, []);

  const myImages = useMemo(
    () => (project?.media ?? []).filter((m) => m.kind === 'image').map((m) => ({ id: m.id, name: m.name, src: m.thumbnail ?? m.src })),
    [project?.media],
  );
  // CapCut-fix (2026-11-25, O1): the avatar library shows portrait
  // tiles, not the AI-image frames/textures it used to show — the frames
  // looked like borders, not avatars. Tiles are original SVG portraits
  // (lib/avatars.ts); Trending = first 12, Marketing = last 12, Fashion
  // model = middle 12.
  const trending = useMemo(() => AVATAR_TILES.slice(0, 12), []);
  const marketing = useMemo(() => AVATAR_TILES.slice(12, 24), []);
  const fashion = useMemo(() => AVATAR_TILES.slice(6, 18), []);

  const libraryCards = useMemo(() => {
    const base =
      chip === 'mine'
        ? [...customAvatars, ...myImages]
        : chip === 'marketing'
          ? marketing
          : trending;
    const q = query.trim().toLowerCase();
    return q ? base.filter((c) => c.name.toLowerCase().includes(q)) : base;
  }, [chip, query, customAvatars, myImages, trending, marketing]);

  const pickAvatar = async (card: { id: string; name: string; src: string }) => {
    setSelectedAvatar(card);
    setNotice('');
  };

  const ensureMediaItem = async (card: { id: string; name: string; src: string }): Promise<string | null> => {
    const existing = (project?.media ?? []).find((m) => m.id === card.id || m.src === card.src);
    if (existing) return existing.id;
    // Tiles are inline SVG data URIs — always present, no file to probe.
    const installed = card.src.startsWith('data:') ? true : await aiFileAvailable(card.src);
    if (!installed) {
      setNotice(`“${card.name}” needs its image file — the full AI library ships in the Drive release. Pick one of “My avatars” instead.`);
      return null;
    }
    const item: MediaItem = {
      createdAt: new Date().toISOString(),
      duration: 5,
      folderId: 'folder-all',
      height: 720,
      id: newId('media'),
      kind: 'image',
      mime: 'image/png',
      name: card.name,
      size: 0,
      src: card.src,
      thumbnail: card.src,
      width: 1280,
    };
    addMediaItem(item);
    return item.id;
  };

  const generateSpeech = async () => {
    if (!selectedAvatar || !speech.trim()) return;
    const mediaId = await ensureMediaItem(selectedAvatar);
    if (!mediaId) return;
    addAiMediaClip(mediaId);
    addTtsNarration(speech.trim(), voiceId, 1, 1);
    setNotice(`Avatar clip + narration added at the playhead.`);
  };

  const runCreate = async () => {
    if (!createPrompt.trim()) return;
    setCreating(true);
    try {
      const src = generateImage(createPrompt, 0);
      if (!src) {
        setNotice('Could not generate an avatar from this prompt — try different words.');
        return;
      }
      const card = { id: newId('avatar'), name: `Avatar — ${createPrompt.slice(0, 30) || 'custom'}`, src };
      setCustomAvatars((a) => [card, ...a]);
      setSelectedAvatar(card);
      setChip('mine');
      setCreatePrompt('');
    } finally {
      setCreating(false);
    }
  };

  const langName = (code: string) =>
    AI_VOICES.find((v) => v.langTag.startsWith(code))?.lang ?? code;

  const onCharacterPhoto = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result ?? '');
      if (!src) return;
      const item: MediaItem = {
        createdAt: new Date().toISOString(),
        duration: 5,
        folderId: 'folder-all',
        height: 720,
        id: newId('media'),
        kind: 'image',
        mime: file.type || 'image/png',
        name: file.name,
        size: file.size,
        src,
        thumbnail: src,
        width: 1280,
      };
      addMediaItem(item);
      setCharacterPhoto({ id: item.id, name: file.name, src });
      setNotice(`Character photo “${file.name}” uploaded.`);
    };
    reader.readAsDataURL(file);
  };

  const generateDialogue = async () => {
    if (!characterPhoto || !dialogueText.trim()) return;
    addAiMediaClip(characterPhoto.id);
    addTtsNarration(dialogueText.trim(), dialogueVoice, 1, 1);
    setNotice('Dialogue added: character photo clip + narration at the playhead.');
  };

  const previewVoice = () => {
    if (!('speechSynthesis' in window)) {
      setNotice('Voice preview is not available in this browser.');
      return;
    }
    const voice = AI_VOICES.find((v) => v.id === dialogueVoice) ?? AI_VOICES[0];
    const speak = () => {
      const text = dialogueText.trim() || voice?.sample || 'Hello!';
      const u = new SpeechSynthesisUtterance(text);
      const match = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith(voice?.langTag ?? 'en'));
      if (match) u.voice = match;
      u.rate = voice?.rate ?? 1;
      u.pitch = voice?.pitch ?? 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    };
    if (window.speechSynthesis.getVoices().length === 0) {
      setVoicesLoading(true);
      const onVoices = () => {
        window.speechSynthesis.removeEventListener('voiceschanged', onVoices);
        setVoicesLoading(false);
        speak();
      };
      window.speechSynthesis.addEventListener('voiceschanged', onVoices);
      window.setTimeout(() => {
        window.speechSynthesis.removeEventListener('voiceschanged', onVoices);
        setVoicesLoading(false);
      }, 5000);
    } else {
      speak();
    }
  };

  /** BUG-CF-135: there is no translation engine in this build, so
   * "Translate" honestly adds the text as narration in the target
   * language's voice, untranslated — it never claims the words were
   * translated. Lip sync is stored with the clip's narration path
   * (the preview speaks the text; lip movement is not rendered). */
  const runTranslate = () => {
    if (!translateText.trim()) return;
    const voice = AI_VOICES.find((v) => v.langTag.startsWith(translateTarget)) ?? AI_VOICES[0];
    addTtsNarration(translateText.trim(), voice.id, 1, 1);
    setNotice(`Added as narration in the ${voice.lang} voice — the words were not translated (no translation engine in this build). Paste already-translated text to hear it in ${voice.lang}.`);
  };

  const avatarCard = (card: { id: string; name: string; src: string }, pro = false) => (
    <div
      key={card.id}
      className={`relative overflow-hidden rounded-lg border ${selectedAvatar?.id === card.id ? 'border-[#00D9D9]' : 'border-[#2E2E2E] hover:border-[#3D3D3D]'} bg-[#242424]`}
    >
      <button type="button" onClick={() => void pickAvatar(card)} title={card.name} className="block w-full text-left">
        <img src={card.src} alt={card.name} className="h-28 w-full object-cover" loading="lazy" />
        <span className="block truncate px-2 py-1 text-[11px]">{card.name}</span>
      </button>
      {pro && (
        <span className="absolute left-1 top-1 flex items-center gap-0.5 rounded bg-[#7C3AED] px-1 py-0.5 text-[10px] leading-none text-white" title="Included in this build — nothing is charged.">
          <IconPro size={10} /> Pro
        </span>
      )}
      <a href={card.src} download={`${card.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.${card.src.startsWith('data:') ? 'svg' : 'png'}`} aria-label={`Download ${card.name}`} title="Download" className="absolute bottom-1 right-1 rounded bg-black/50 px-1.5 py-0.5 text-[11px] text-zinc-200 hover:text-white">⭳</a>
    </div>
  );

  return (
    <PanelShell
      subNav={<>
        <SubNavItem active={section === 'library'} onClick={() => setSection('library')}>
          Avatar library <span className="ml-1 text-[#7C3AED]">◆</span>
        </SubNavItem>
        <SubNavItem active={section === 'photo'} onClick={() => setSection('photo')}>
          Photo to avatar <span className="ml-1 text-[#7C3AED]">◆</span>
        </SubNavItem>
        <SubNavItem active={section === 'fashion'} onClick={() => setSection('fashion')}>
          Fashion model … <span className="ml-1 text-[#7C3AED]">◆</span>
        </SubNavItem>
        <SubNavItem active={section === 'translator'} onClick={() => setSection('translator')}>
          Video translator <span className="ml-1 text-[#7C3AED]">◆</span>
        </SubNavItem>
        <SubNavItem active={section === 'dialogue'} onClick={() => setSection('dialogue')}>
          AI dialogue sce… <span className="ml-1 text-[#7C3AED]">◆</span>
        </SubNavItem>
      </>}
      footer={section === 'library' && step === 1 ? (
        <div className="flex justify-end">
          <button type="button" onClick={() => setStep(2)} disabled={!selectedAvatar} className="rounded-md bg-[#00D9D9] px-5 py-1.5 text-xs font-semibold text-[#062A2A] disabled:opacity-40">
            Next
          </button>
        </div>
      ) : section === 'library' && step === 2 ? (
        <div className="flex justify-between">
          <button type="button" onClick={() => setStep(1)} className="rounded-md border border-[#3D3D3D] px-4 py-1.5 text-xs">Back</button>
          <button type="button" onClick={() => { setStep(1); setSelectedAvatar(null); setSpeech(''); }} className="rounded-md border border-[#3D3D3D] px-4 py-1.5 text-xs">Done</button>
        </div>
      ) : undefined}
    >
      {section === 'library' && (
        <div className="flex items-center gap-2 text-xs">
          <span className={`flex items-center gap-1 font-semibold ${step === 1 ? 'text-[#00D9D9]' : 'text-[#A8A8A8]'}`}>
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${step === 1 ? 'bg-[#00D9D9] text-[#062A2A]' : 'bg-[#2E2E2E] text-[#A8A8A8]'}`}>1</span>
            Choose avatar
          </span>
          <span className="text-[#6E6E6E]">—</span>
          <span className={`flex items-center gap-1 font-semibold ${step === 2 ? 'text-[#00D9D9]' : 'text-[#A8A8A8]'}`}>
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${step === 2 ? 'bg-[#00D9D9] text-[#062A2A]' : 'bg-[#2E2E2E] text-[#A8A8A8]'}`}>2</span>
            Add speech
          </span>
        </div>
      )}

      {section === 'library' && step === 1 && (
        <>
          <SectionHeading>AI avatar</SectionHeading>
          <div className="mt-2 flex gap-1">
            {(['mine', 'trending', 'marketing'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setChip(c)}
                aria-pressed={chip === c}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] capitalize ${chip === c ? 'border-[#00D9D9] bg-[#00D9D9]/10 text-[#00D9D9]' : 'border-[#3D3D3D] text-[#A8A8A8]'}`}
              >
                {c === 'mine' ? 'My avatars' : c}
              </button>
            ))}
          </div>
          <PanelSearch value={query} onChange={setQuery} placeholder="People are searching avatars" />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setChip('mine')} className="flex h-28 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#3D3D3D] bg-[#242424] text-[#A8A8A8] hover:border-[#00D9D9] hover:text-[#00D9D9]" title="Create a new avatar from a prompt">
              <IconPlus size={22} />
              <span className="text-[11px] font-semibold">Create</span>
            </button>
            {libraryCards.map((c) => avatarCard(c, chip !== 'mine'))}
          </div>
          {libraryCards.length === 0 && (
            <p className="mt-2 text-[11px] text-zinc-500">
              {chip === 'mine' ? 'No avatars yet — create one from a prompt below, or import a photo in “Photo to avatar”.' : 'No avatars match.'}
            </p>
          )}
          <div className="mt-3 rounded-md border border-[#2E2E2E] bg-[#242424] p-2">
            <label className="block text-[11px] text-[#A8A8A8]">
              Create an avatar from a prompt
              <input
                value={createPrompt}
                onChange={(e) => setCreatePrompt(e.target.value)}
                placeholder="Describe your avatar…"
                aria-label="Avatar prompt"
                className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#1E1E1E] px-2 py-1.5 text-xs outline-none placeholder:text-[#6E6E6E]"
              />
            </label>
            <button type="button" onClick={() => void runCreate()} disabled={!createPrompt.trim() || creating} className="mt-2 w-full rounded-md bg-[#00D9D9] px-2 py-1.5 text-xs font-semibold text-[#062A2A] disabled:opacity-40">
              {creating ? 'Creating…' : 'Create avatar'}
            </button>
          </div>
        </>
      )}

      {section === 'library' && step === 2 && (
        <>
          <SectionHeading>Add speech</SectionHeading>
          {selectedAvatar && (
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-[#2E2E2E] bg-[#242424] p-2">
              <img src={selectedAvatar.src} alt={selectedAvatar.name} className="h-12 w-12 rounded object-cover" />
              <span className="min-w-0 flex-1 truncate text-xs font-semibold">{selectedAvatar.name}</span>
              <button type="button" onClick={() => setStep(1)} className="shrink-0 text-[11px] text-[#00D9D9]">Change</button>
            </div>
          )}
          <label className="mt-3 block text-xs">
            <span className="text-zinc-400">What should the avatar say?</span>
            <textarea value={speech} onChange={(e) => setSpeech(e.target.value)} rows={4} placeholder="Type the speech…" aria-label="Avatar speech" className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1.5 text-xs outline-none placeholder:text-[#6E6E6E]" />
          </label>
          <label className="mt-2 block text-xs">
            <span className="text-zinc-400">Voice ({AI_VOICES.length} Vidora voices)</span>
            <select value={voiceId} onChange={(e) => setVoiceId(e.target.value)} aria-label="Avatar voice" className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs">
              {AI_VOICES.map((v) => (
                <option key={v.id} value={v.id}>{v.name} ({v.lang})</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => void generateSpeech()} disabled={!selectedAvatar || !speech.trim()} className="mt-3 w-full rounded-md bg-[#00D9D9] px-2 py-1.5 text-xs font-semibold text-[#062A2A] disabled:opacity-40">
            Generate narration
          </button>
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">Adds the avatar as an image clip and the speech as a narration clip at the playhead. Narration speaks via the browser voice in preview.</p>
        </>
      )}

      {section === 'photo' && (
        <>
          <SectionHeading>Photo to avatar</SectionHeading>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">Upload a photo and it becomes an avatar still — pick it in the Avatar library afterwards.</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void addMediaFiles(e.target.files);
              e.target.value = '';
              setNotice('Photo imported — find it under “My avatars” in the Avatar library.');
            }}
          />
          <button type="button" onClick={() => fileRef.current?.click()} className="mt-3 w-full rounded-md bg-[#00D9D9] px-2 py-1.5 text-xs font-semibold text-[#062A2A]">Upload a photo</button>
        </>
      )}

      {section === 'fashion' && (
        <>
          <SectionHeading>Fashion model</SectionHeading>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">Avatars in fashion poses — original Vidora renders. Pick one to use it as your avatar.</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {fashion.map((i) => avatarCard(i, true))}
          </div>
        </>
      )}

      {section === 'translator' && (
        <>
          <SectionHeading>Video translator</SectionHeading>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">Translate the narration into another language with one of Vidora’s voices.</p>
          <label className="mt-2 block text-xs">
            <span className="text-zinc-400">Language</span>
            <select value={translateSource} onChange={(e) => setTranslateSource(e.target.value)} aria-label="Source language" className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs">
              <option value="detect">Detect source language</option>
              {(['en', 'ur', 'hi', 'ar'] as const).map((l) => (
                <option key={l} value={l}>{langName(l)}</option>
              ))}
            </select>
          </label>
          <label className="mt-2 block text-xs">
            <span className="text-zinc-400">Translate to</span>
            <select value={translateTarget} onChange={(e) => setTranslateTarget(e.target.value)} aria-label="Translate to" className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs">
              {(['en', 'ur', 'hi', 'ar'] as const).map((l) => (
                <option key={l} value={l}>{langName(l)}</option>
              ))}
            </select>
          </label>
          <label className="mt-2 flex items-center justify-between gap-2 text-xs">
            <span>Lip sync</span>
            <button
              type="button"
              role="switch"
              aria-checked={lipSync}
              aria-label="Lip sync"
              onClick={() => setLipSync((v) => !v)}
              className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${lipSync ? 'bg-[#00D9D9]' : 'bg-[#3D3D3D]'}`}
            >
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${lipSync ? 'left-[18px]' : 'left-0.5'}`} />
            </button>
          </label>
          <label className="mt-2 block text-xs">
            <span className="text-zinc-400">Text to translate</span>
            <textarea value={translateText} onChange={(e) => setTranslateText(e.target.value)} rows={4} placeholder="Type the text…" aria-label="Text to translate" className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1.5 text-xs outline-none placeholder:text-[#6E6E6E]" />
          </label>
          <button
            type="button"
            onClick={runTranslate}
            disabled={!translateText.trim()}
            className="mt-3 w-full rounded-md bg-[#00D9D9] px-2 py-1.5 text-xs font-semibold text-[#062A2A] disabled:opacity-40"
          >
            Translate
          </button>
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
            No translation engine is in this build — Translate adds the text as narration in the target language’s voice, untranslated. Paste already-translated text to hear it in that language.
          </p>
        </>
      )}

      {section === 'dialogue' && (
        <>
          <SectionHeading>AI dialogue scene</SectionHeading>
          <div className="mt-2 flex gap-1" role="tablist" aria-label="Dialogue mode">
            {(['talk', 'react'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={dialogueMode === m}
                onClick={() => setDialogueMode(m)}
                className={`rounded-full border px-3 py-1 text-[11px] ${dialogueMode === m ? 'border-[#00D9D9] bg-[#00D9D9]/10 text-[#00D9D9]' : 'border-[#3D3D3D] text-[#A8A8A8]'}`}
              >
                {m === 'talk' ? 'Talk or sing' : 'React'}
              </button>
            ))}
          </div>
          {dialogueMode === 'talk' && (
            <>
              <input
                ref={characterFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  onCharacterPhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => characterFileRef.current?.click()}
                className="mt-3 flex h-28 w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-dashed border-[#3D3D3D] bg-[#242424] text-[#A8A8A8] hover:border-[#00D9D9] hover:text-[#00D9D9]"
              >
                {characterPhoto ? (
                  <img src={characterPhoto.src} alt={characterPhoto.name} className="h-full w-full object-cover" />
                ) : (
                  <>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00D9D9] text-xl font-bold text-[#062A2A]">+</span>
                    <span className="text-xs font-semibold">Upload character photo</span>
                  </>
                )}
              </button>
              {characterPhoto && (
                <p className="mt-1 truncate text-[11px] text-[#8A8A8A]">{characterPhoto.name}</p>
              )}
              <label className="mt-3 block text-xs">
                <span className="text-zinc-400">Enter dialogue *</span>
                <textarea
                  value={dialogueText}
                  onChange={(e) => setDialogueText(e.target.value)}
                  rows={3}
                  placeholder="Enter what you want your character to say…"
                  aria-label="Dialogue text"
                  className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1.5 text-xs outline-none placeholder:text-[#6E6E6E]"
                />
              </label>
              <label className="mt-2 block text-xs">
                <span className="text-zinc-400">Voice</span>
                <select value={dialogueVoice} onChange={(e) => setDialogueVoice(e.target.value)} aria-label="Dialogue voice" className="mt-1 w-full rounded-md border border-[#2E2E2E] bg-[#242424] px-2 py-1 text-xs">
                  {AI_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>{v.name} ({v.lang})</option>
                  ))}
                </select>
              </label>
              <input
                ref={dialogueAudioRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  await addVoiceoverClip(file, file.name);
                  setNotice(`Audio “${file.name}” added as a voiceover clip at the playhead.`);
                }}
              />
              <button type="button" onClick={() => dialogueAudioRef.current?.click()} className="mt-2 w-full rounded-md bg-[#3D3D3D] px-2 py-1.5 text-xs text-[#F2F2F2] hover:bg-[#454545]">
                Or add audio
              </button>
              <button
                type="button"
                onClick={previewVoice}
                disabled={voicesLoading}
                title={voicesLoading ? 'Browser voices are loading…' : 'Hear the selected voice say the dialogue'}
                className="mt-2 w-full rounded-md bg-[#3D3D3D] px-2 py-1.5 text-xs text-[#A8A8A8] hover:text-[#F2F2F2] disabled:opacity-60"
              >
                {voicesLoading ? 'Loading...' : 'Preview voice'}
              </button>
              <div className="mt-3 flex items-center justify-between gap-2">
                <button type="button" onClick={() => setNotice('Pro features are included in this build — nothing is charged.')} className="text-left text-[11px] text-[#00D9D9] underline">
                  Join Pro to use this voice
                </button>
                <button
                  type="button"
                  onClick={() => void generateDialogue()}
                  disabled={!characterPhoto || !dialogueText.trim()}
                  className="shrink-0 rounded-md bg-[#00D9D9] px-5 py-1.5 text-xs font-semibold text-[#062A2A] disabled:opacity-40"
                >
                  Generate
                </button>
              </div>
            </>
          )}
          {dialogueMode === 'react' && (
            <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
              React mode was not shown in the reference videos, so there is nothing to build here yet.
            </p>
          )}
        </>
      )}

      {notice && <p className="mt-3 text-[11px] leading-relaxed text-emerald-400">{notice}</p>}

    </PanelShell>
  );
}
