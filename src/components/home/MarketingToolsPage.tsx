import { useEffect, useRef, useState } from 'react';
import { tileSceneDataUrl } from '../../lib/tileScene';
import { useProjectStore } from '../../store/projectStore';

/**
 * Marketing tools page (v1.0.39, P21 — desktop home tour video).
 * Dark marketing-AI landing in the evidenced shape: top banner, nav
 * (Home / Solutions▾ / Products▾ / Templates / Pricing / model),
 * "Start for free", big serif product name, prompt card with
 * ＋ / Model / Video/image and a purple Generate, then the three
 * sections Anything to Video / Reference Video / Video Translation
 * with "Try It Now ↗". All names/copy original ("Vexora Marketing
 * AI", model "Vexora Video 2.5"). Generate is real and local: it
 * opens an editor project titled with the prompt, seeded with a
 * procedural scene clip. Cloud generation/pricing are labelled
 * coming-soon honestly — nothing is charged or uploaded.
 */

const SERIF = { fontFamily: "Georgia, 'Times New Roman', serif" } as const;

export const MARKETING_SECTIONS = [
  {
    desc: 'Turn a product photo, a link or a few words into a ready-to-post marketing video.',
    seed: 'mkt-anything',
    title: 'Anything to Video',
  },
  {
    desc: 'Pick a reference video you like and Vexora rebuilds the same structure for your product.',
    seed: 'mkt-reference',
    title: 'Reference Video',
  },
  {
    desc: 'Translate your video voice and captions into another language, keeping the same timing.',
    seed: 'mkt-translation',
    title: 'Video Translation',
  },
] as const;

export default function MarketingToolsPage({
  onOpenTemplates,
  onPricing,
}: {
  onOpenTemplates: () => void;
  onPricing: () => void;
}) {
  const [prompt, setPrompt] = useState('Generate a professional marketing video for my product.');
  const [model, setModel] = useState('Vexora Video 2.5');
  const [kind, setKind] = useState<'Video' | 'image'>('Video');
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [banner, setBanner] = useState(true);
  const [note, setNote] = useState('');
  const buildScriptProject = useProjectStore((s) => s.buildScriptProject);
  const attachRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem('vidora.mktBanner.v1') === '0') setBanner(false);
    } catch { /* session-only */ }
  }, []);

  const generate = (text: string) => {
    const title = text.trim() || 'Marketing video';
    buildScriptProject(title.slice(0, 80), [
      { duration: 5, imageDataUrl: tileSceneDataUrl(title, 1280, 720), line: title },
    ], false);
  };

  const menus: Record<string, { label: string; run: () => void }[]> = {
    Solutions: [
      { label: 'For small shops', run: () => setPrompt('Generate a professional marketing video for my small shop product.') },
      { label: 'For creators', run: () => setPrompt('Generate a scroll-stopping promo video for my channel.') },
      { label: 'For agencies', run: () => setPrompt('Generate a client-ready ad video with three variants.') },
    ],
    Products: [
      { label: 'Vexora Video 2.5', run: () => { setModel('Vexora Video 2.5'); setKind('Video'); } },
      { label: 'Vexora Image 2', run: () => { setModel('Vexora Image 2'); setKind('image'); } },
      { label: 'Vexora Audio 1.5', run: () => setNote('Vexora Audio 1.5 voice generation needs a server — coming soon. Video and image prompts work locally now.') },
    ],
  };

  return (
    <div className="min-h-full bg-black text-[#F2F2F2]">
      {banner && (
        <div className="flex items-center justify-center gap-3 bg-gradient-to-r from-violet-700 via-fuchsia-600 to-cyan-500 px-4 py-2 text-center text-sm font-medium text-white">
          <span>Vexora Marketing AI is here — make your first ad video free, right on this computer.</span>
          <button
            type="button"
            onClick={() => promptRef.current?.focus()}
            className="shrink-0 rounded-full bg-white px-3 py-0.5 text-xs font-bold text-violet-700 hover:bg-violet-50"
          >
            Try it
          </button>
          <button
            type="button"
            aria-label="Dismiss banner"
            onClick={() => {
              setBanner(false);
              try { localStorage.setItem('vidora.mktBanner.v1', '0'); } catch { /* session-only */ }
            }}
            className="shrink-0 text-white/80 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 pt-5 xl:px-10">
        <p className="text-2xl font-bold text-white"><span className="text-[#00D9D9]">✦</span> Vexora</p>
        <nav className="mx-auto flex flex-wrap items-center gap-1" aria-label="Marketing">
          {['Home', 'Solutions', 'Products', 'Templates', 'Pricing', 'Vexora Video 2.5'].map((n) => (
            <button
              key={n}
              type="button"
              aria-expanded={openMenu === n}
              onClick={() => {
                if (n === 'Home') window.scrollTo({ top: 0 });
                else if (n === 'Templates') onOpenTemplates();
                else if (n === 'Pricing') onPricing();
                else if (n === 'Vexora Video 2.5') { setModel('Vexora Video 2.5'); promptRef.current?.focus(); }
                else setOpenMenu((m) => (m === n ? null : n));
              }}
              className="rounded-full px-4 py-1.5 text-sm text-gray-300 hover:bg-[#1E1E1E] hover:text-white"
            >
              {n}{n === 'Solutions' || n === 'Products' ? ' ▾' : ''}
            </button>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => promptRef.current?.focus()}
          className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black hover:bg-gray-100"
        >
          Start for free
        </button>
      </div>
      {openMenu && menus[openMenu] && (
        <div className="mx-auto mt-2 flex w-fit gap-2 rounded-full bg-[#1E1E1E] p-1.5 ring-1 ring-[#2E2E2E]">
          {menus[openMenu].map((m) => (
            <button
              key={m.label}
              type="button"
              onClick={() => { m.run(); setOpenMenu(null); }}
              className="rounded-full px-4 py-1.5 text-sm text-gray-200 hover:bg-[#2E2E2E] hover:text-white"
            >
              {m.label}
            </button>
          ))}
          <button type="button" aria-label="Close menu" onClick={() => setOpenMenu(null)} className="rounded-full px-3 py-1.5 text-sm text-[#A8A8A8] hover:text-white">✕</button>
        </div>
      )}

      <div className="mx-auto max-w-4xl px-6 pt-16 pb-16 text-center">
        <h1 className="text-[64px] leading-none text-white sm:text-[84px]" style={SERIF}>Vexora Marketing AI</h1>
        <p className="mx-auto mt-4 max-w-xl text-[15px] text-[#A8A8A8]">
          Describe your product and Vexora drafts a short marketing video in the editor — locally, on this computer.
        </p>

        <div className="mx-auto mt-10 max-w-3xl rounded-[24px] bg-[#161616] p-5 text-left ring-1 ring-[#2E2E2E]">
          <textarea
            ref={promptRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); generate(prompt); } }}
            rows={3}
            aria-label="Marketing video prompt"
            className="w-full resize-none bg-transparent text-[16px] leading-relaxed text-white outline-none placeholder:text-[#8A8A8A]"
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-label="Add product media"
              title="Add product media"
              onClick={() => attachRef.current?.click()}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#242424] text-xl text-gray-200 hover:bg-[#2E2E2E]"
            >
              ＋
            </button>
            <input
              ref={attachRef}
              type="file"
              accept="video/*,image/*"
              className="hidden"
              aria-label="Choose product media"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setPrompt((p) => `${p} (product media: ${f.name})`);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => setModel(model === 'Vexora Video 2.5' ? 'Vexora Image 2' : 'Vexora Video 2.5')}
              className="rounded-full bg-[#242424] px-4 py-2 text-sm text-gray-200 hover:bg-[#2E2E2E]"
            >
              Model · {model} ▾
            </button>
            <span className="flex overflow-hidden rounded-full bg-[#242424] text-sm" role="group" aria-label="Output kind">
              {(['Video', 'image'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  onClick={() => setKind(k)}
                  className={`px-4 py-2 ${kind === k ? 'bg-white font-medium text-black' : 'text-gray-300 hover:text-white'}`}
                >
                  {k}
                </button>
              ))}
            </span>
            <button
              type="button"
              onClick={() => generate(prompt)}
              className="ml-auto rounded-full bg-[#7C3AED] px-7 py-2.5 text-[15px] font-semibold text-white hover:brightness-110"
            >
              Generate
            </button>
          </div>
          {note && <p className="mt-3 text-xs text-[#A8A8A8]">{note}</p>}
        </div>

        <div className="mt-16 grid grid-cols-1 gap-5 text-left sm:grid-cols-3">
          {MARKETING_SECTIONS.map((s) => (
            <article key={s.title} className="overflow-hidden rounded-2xl bg-[#161616] ring-1 ring-[#2E2E2E]">
              <img src={tileSceneDataUrl(s.seed, 640, 400)} alt="" aria-hidden className="aspect-[16/10] w-full object-cover" />
              <div className="p-5">
                <h2 className="text-lg font-semibold text-white">{s.title}</h2>
                <p className="mt-1.5 min-h-16 text-sm leading-relaxed text-[#A8A8A8]">{s.desc}</p>
                <button
                  type="button"
                  onClick={() => generate(`${s.title}: ${prompt}`)}
                  className="mt-3 rounded-full bg-[#242424] px-4 py-2 text-sm font-medium text-white ring-1 ring-[#3A3A3A] hover:bg-[#2E2E2E]"
                >
                  Try It Now ↗
                </button>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-10 text-xs text-[#6E6E6E]">
          Local generation: Generate opens an editor project with a procedural scene clip. Cloud AI rendering is coming soon — nothing is uploaded.
        </p>
      </div>
    </div>
  );
}
