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
    body: 'Press the keyboard icon at the bottom-left of the editor to see every shortcut. Split is Ctrl+B, Attach is N, Preview axis is S, Zoom to fit is Shift+Z, J/K/L shuttle playback, A is select mode, B is split mode, V activates or deactivates a clip, and Alt+K shows or hides the keyframe panel.',
    title: 'Keyboard shortcuts',
  },
  {
    body: 'Projects save automatically on this computer (the cloud icon in the top bar). Vexora accounts are local to this PC: email or phone sign-in works here, and the owner (Muhammad Aamir) has lifetime Ultra and the owner tools. Google/TikTok/Facebook/Apple sign-in and cross-device QR need a server and are not available yet. If the Drive grants registry is used, it only shares a hashed email, plan and expiry — never passwords.',
    title: 'Saving and privacy',
  },
];

const WHATS_NEW: string[] = [
  'A to Z CapCut completeness pass: compound clips now open in their own timeline tab (double-click a compound, edit inside, close — changes reflect back) and Break apart restores the inner clips. Alt+G makes a compound, Alt+Shift+G breaks it apart.',
  'Separate audio stems: Vocals, Instruments, Drums and Bass (or all four at once) next to Keep vocal / Remove vocal. The separation runs on your device and is an approximation, not ML — some bleed between stems is normal.',
  'All 73 text animations are in, each with its own motion, and templates grew to 4,407. Speed-curve presets and Remove flicker now really render in preview and export. Color match and Color correction work on-device, Stabilize applies the analysed motion, and Align right/top/middle/bottom all work.',
  'CapCut shortcuts added: J/K/L shuttle, A select mode, B split mode (click to cut), [ and ] select previous/next clip, V activate/deactivate, Alt+K keyframe panel, Ctrl+R speed, Shift+B curve speed, Ctrl+E export. Settings → Performance gains an Audio buffer size that really sets preview audio latency.',
  'The Windows installer is now Vexora-Setup-1.0.34.exe — update to it from inside the app with Update Now, or install it fresh from Drive.',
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
        <h3 className="mt-4 text-xs font-semibold text-[#00D9D9]">What’s new in v1.0.34</h3>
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
