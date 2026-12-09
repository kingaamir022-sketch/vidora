/**
 * More tools destination (CapCut v14 first-run variant, 7 tiles in v14
 * order). Reached by clicking the sidebar "More tools" group header.
 * Each tile opens a real Vexora tool or the honest NoteDialog stand-in —
 * never a dead click.
 */
export type MoreToolsTarget = 'video-studio' | 'design-studio' | 'marketing' | 'create-video' | 'create-audio' | 'create-agent';

export interface MoreToolsTile {
  icon: string;
  label: string;
  target: MoreToolsTarget | 'note';
  noteBody?: string;
}

export const MORE_TOOLS_TILES: MoreToolsTile[] = [
  {
    icon: '🌐',
    label: 'Video translator',
    target: 'note',
    noteBody: 'Video translation isn’t available in this build yet. Your projects stay on this computer — nothing is uploaded.',
  },
  { icon: '✂', label: 'Long video to shorts', target: 'create-video' },
  { icon: '📣', label: 'AI ad maker', target: 'marketing' },
  {
    icon: '💬',
    label: 'AI dialogue scene',
    target: 'note',
    noteBody: 'AI dialogue scenes aren’t available in this build yet. Try Create with AI to generate a clip from a script instead.',
  },
  { icon: '🔊', label: 'Text to speech', target: 'create-audio' },
  { icon: '👗', label: 'AI fashion model', target: 'design-studio' },
  { icon: '🎬', label: 'AI video', target: 'create-video' },
];

export default function MoreToolsPage({
  onOpen,
  onNote,
}: {
  onNote: (title: string, body: string) => void;
  onOpen: (target: MoreToolsTarget) => void;
}) {
  return (
    <div>
      <h2 className="text-xl font-bold">More tools</h2>
      <p className="mt-1 text-sm text-[#A8A8A8]">Seven AI tools — pick one to start.</p>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {MORE_TOOLS_TILES.map((t) => (
          <button
            key={t.label}
            type="button"
            onClick={() => {
              if (t.target === 'note') onNote(t.label, t.noteBody ?? 'This tool isn’t available in this build yet.');
              else onOpen(t.target);
            }}
            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl bg-[#1E1E1E] px-4 py-6 text-center ring-1 ring-[#2E2E2E] transition hover:bg-[#242424] hover:ring-[#00D9D9]"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2E2E2E] text-2xl">{t.icon}</span>
            <span className="text-sm leading-snug font-medium text-[#F2F2F2]">{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
