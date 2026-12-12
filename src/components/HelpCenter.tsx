import { useEffect, useState } from 'react';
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
  'Overnight A-to-Z check of every screen (764 controls inventoried): dead buttons fixed everywhere — Home window controls now minimise/maximise/close in the desktop app, the panel Filter menu works, Showroom cards and AI tiles open real tools, and menus close with Escape or an outside click.',
  'Preview playback fixed: the frame no longer goes black while playing. Freeze now inserts a real 3-second freeze-frame clip at the playhead, caption cues appear as their own lane on the timeline (click a cue to seek and edit it), and the clip context menu no longer runs off the bottom of the screen.',
  'Colour: Contrast, Highlights, Shadows, Whites, Blacks and Brilliance sliders are in Adjust, and every adjustment slider can be keyframed — keyframed colour now renders the same in export as in preview.',
  'Text tab rebuilt to the desktop rail (Add text, Yours, Text effects, Text template, Trending, Black Friday, Christmas, Classic, Auto captions) with AI text FX style variants generated on-device from your own words. Home labels translate with Settings → Language, the light theme really applies, and fake loading screens are gone — pages open at once.',
  'Export gains a selected-range export (whole timeline, in/out range, one clip or one track), custom size, and audio bitrate choice; WAV range export works too. Owner grant keys now reject empty or invalid emails, and every template category chip returns real templates.',
  'The Windows installer is now Vexora-Setup-1.0.35.exe — update to it from inside the app with Update Now, or install it fresh from Drive.',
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
              Tell us what worked and what did not. There is no feedback server in this build, so copy your message
              and send it to the owner — nothing is uploaded from here.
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
              {feedbackCopied ? 'Copied — send it to the owner' : 'Copy feedback'}
            </button>
          </>
        )}
        <h3 className="mt-4 text-xs font-semibold text-[#00D9D9]">Updates</h3>
        <UpdatesPanel />
        <h3 className="mt-4 text-xs font-semibold text-[#00D9D9]">What’s new in v1.0.35</h3>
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
