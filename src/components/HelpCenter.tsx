import { useEffect, useState } from 'react';
import UpdatesPanel from './UpdatesPanel';
import { currentUser } from '../lib/auth';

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
    body: 'Export opens the Export dialog: title, cover, resolution, frame rate, bit rate, codec, format and Export audio.',
    title: 'Export your video',
  },
  {
    body: 'Open Shortcuts from the editor menu to see every shortcut. Split is Ctrl+B, Attach is N, Preview axis is S, Zoom to fit is Shift+Z, J/K/L shuttle playback, A is select mode, B is split mode, V activates or deactivates a clip, and Alt+K shows or hides the keyframe panel.',
    title: 'Keyboard shortcuts',
  },
  {
    body: 'Projects save automatically on this computer. Vexora accounts are local to this PC: email sign-in works here. Google, TikTok and Facebook sign-in and cross-device QR need a server and are not available yet.',
    title: 'Saving and privacy',
  },
];


export default function HelpCenter({ onClose, feedback = false }: { feedback?: boolean; onClose: () => void }) {
  const [topic, setTopic] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackCopied, setFeedbackCopied] = useState(false);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Help Center" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-lg border border-[#3D3D3D] bg-[#1E1E1E] p-4 text-sm shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Help Center</h2>
          <button type="button" onClick={onClose} aria-label="Close Help Center" className="rounded-md border border-[#3D3D3D] px-2 py-0.5 text-[#A8A8A8] hover:text-[#F2F2F2]">×</button>
        </div>
        {feedback && (
          <>
            <h3 className="mt-4 text-xs font-semibold text-[#00D9D9]">Send feedback</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-[#A8A8A8]">
              Tell us what worked and what did not. Copy your message — nothing is uploaded from here.
            </p>
            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              rows={4}
              autoFocus
              placeholder="Your feedback…"
              aria-label="Your feedback"
              className="mt-2 w-full resize-none rounded-lg border border-[#2E2E2E] bg-[#141414] px-3 py-2 text-sm text-[#F2F2F2] placeholder:text-[#6E6E6E] focus:border-[#00D9D9] focus:outline-none"
            />
            <button
              type="button"
              disabled={!feedbackText.trim()}
              onClick={() => {
                const done = () => setFeedbackCopied(true);
                if (navigator.clipboard?.writeText) navigator.clipboard.writeText(feedbackText).then(done, done);
                else done();
              }}
              className="mt-2 rounded-md bg-[#00D9D9] px-4 py-1.5 font-semibold text-[#062A2A] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {feedbackCopied ? 'Copied' : 'Copy feedback'}
            </button>
          </>
        )}
        <h3 className="mt-4 text-xs font-semibold text-[#00D9D9]">What’s new in v1.0.38</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[#A8A8A8]">
          <li>Sign-in now follows the live-checked order — Google, email, TikTok, Facebook, then Continue with Vexora Mobile — under “Welcome to Vexora”, with the Terms of Service and Privacy Policy footer.</li>
          <li>Export opens a drawer with Share for review, Share as presentation and the Share on social entries (honestly labelled Coming soon), and Download opens Export settings: Video cover, Name, Resolution, Quality, Frame rate and Format, with the desktop Bit rate and Codec kept.</li>
          <li>The font dropdown is a flat list under “Vexora preset” with a Commercial use toggle, Audio has Music / Sound effects with the live-checked sections, and timeline tooltips match the live check (Split Ctrl B, Attach N, zoom, full screen, Download clip when a clip is selected).</li>
        </ul>
        <h3 className="mt-4 text-xs font-semibold text-[#00D9D9]">Updates</h3>
        <UpdatesPanel />
        <h3 className="mt-4 text-xs font-semibold text-[#00D9D9]">About</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-[#A8A8A8]">
          Vexora — Create. Cut. Shine.{currentUser()?.isOwner ? ' Owner: Muhammad Aamir.' : ''}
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
