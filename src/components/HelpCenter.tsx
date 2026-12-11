import { useState } from 'react';
import UpdatesPanel from './UpdatesPanel';

/**
 * Help Center (CapCut-fix 2026-11-25, B5). Replaces the 10-step user
 * guide dialog (Y2). Topics + "What's new" (v1.0.2 changes, S7).
 * Rendered by App when the Help menu entry is used.
 */
const TOPICS: { body: string; title: string }[] = [
  {
    body: 'Import media from the Media tab, then click a clip (or press +) to add it to the timeline. Split with Ctrl+B, delete with Backspace, undo with Ctrl+Z.',
    title: 'Start a project',
  },
  {
    body: 'The 11 tabs on the left hold everything: Media, Audio, Text, Stickers, Effects, Transitions, Captions, Filters, Adjustment, Templates and AI avatar. Each tab has its own sections on the left.',
    title: 'The editor tabs',
  },
  {
    body: 'Select a clip to open the Details panel on the right: Basic (colour, transform, mask), Background, Smart tools, Audio, Animation and Speed.',
    title: 'Edit a clip',
  },
  {
    body: 'Export opens a menu: Download (resolution, quality, frame rate, format), Share for review, Share as presentation, or Share on social.',
    title: 'Export your video',
  },
  {
    body: 'Press the keyboard icon at the bottom-left of the editor to see every shortcut. Split is Ctrl+B, Attach is N, Preview axis is S, Zoom to fit is Shift+F.',
    title: 'Keyboard shortcuts',
  },
  {
    body: 'Projects save automatically on this computer (the cloud icon in the top bar). There are no accounts — your projects stay on this computer.',
    title: 'Saving and privacy',
  },
];

const WHATS_NEW: string[] = [
  'Settings now looks like CapCut: General (language, theme, automatic updates, input preferences), Performance (preview quality, proxy, hardware encoding/decoding, auto-render), Project (default frame rate and resolution, autosave interval, cache size with Clear cache), and Shortcuts (view and customise). Every setting actually does something — it is saved and takes effect straight away.',
  'The Captions rail is complete: Local captions (import SRT/VTT, export SRT/VTT), Generate AI font (describe a style and it is made on your device), Add captions (write cues by hand, split at the playhead, add a second-language line), plus Bilingual captions and Identify filler words in Auto captions.',
  'AI stylez is now its own inspector tab for image and video clips (Style / AI effects), and the timeline has a Markers window, clip markers, in/out range (I / O, Shift+X, Alt+X), and a warning when a linked audio clip drifts out of sync — with a one-click fix. Voiceover has Enhance voice, and ducking (music quieter under voice) has its own control.',
  'The Windows installer is now Vexora-Setup-1.0.33.exe — update to it from inside the app with Update Now, or install it fresh from Drive.',
];

export default function HelpCenter({ onClose }: { onClose: () => void }) {
  const [topic, setTopic] = useState<string | null>(null);
  return (
    <div role="dialog" aria-modal="true" aria-label="Help Center" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-lg border border-[#3D3D3D] bg-[#1E1E1E] p-4 text-sm shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Help Center</h2>
          <button type="button" onClick={onClose} aria-label="Close Help Center" className="rounded-md border border-[#3D3D3D] px-2 py-0.5 text-[#A8A8A8] hover:text-[#F2F2F2]">×</button>
        </div>
        <h3 className="mt-4 text-xs font-semibold text-[#00D9D9]">Updates</h3>
        <UpdatesPanel />
        <h3 className="mt-4 text-xs font-semibold text-[#00D9D9]">What’s new in v1.0.33</h3>
        <ul className="mt-1 list-disc space-y-1 pl-4 text-[13px] leading-relaxed text-[#A8A8A8]">
          {WHATS_NEW.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <h3 className="mt-4 text-xs font-semibold text-[#00D9D9]">About</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-[#A8A8A8]">
          Vexora — Create. Cut. Shine. Owner: Muhammad Aamir.
        </p>
        <h3 className="mt-4 text-xs font-semibold text-[#00D9D9]">Topics</h3>
        <div className="mt-1 space-y-1">
          {TOPICS.map((t) => (
            <div key={t.title} className="rounded-md border border-[#2E2E2E]">
              <button type="button" onClick={() => setTopic(topic === t.title ? null : t.title)} aria-expanded={topic === t.title} className="block w-full px-3 py-2 text-left font-semibold">
                {t.title}
              </button>
              {topic === t.title && <p className="px-3 pb-2 text-[13px] leading-relaxed text-[#A8A8A8]">{t.body}</p>}
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={onClose} className="rounded-md bg-[#00D9D9] px-4 py-1.5 font-semibold text-[#062A2A]">Close</button>
        </div>
      </div>
    </div>
  );
}
