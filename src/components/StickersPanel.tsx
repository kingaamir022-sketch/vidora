import { useMemo, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { GIPHY_GIFS, STICKER_PRO_ROWS, searchGifs, searchStickers } from '../lib/stickers';
import { encodePanelDrag, PANEL_DRAG_MIME } from '../lib/panelDrag';
import PanelShell, { PanelSearch, PRO_NOTE, ProDiamond, SectionHeading, SubNavGroup, SubNavItem } from './PanelShell';

/**
 * Stickers panel (Phase 3, SPEC H — H-STICKER, H-SHAPE).
 * CapCut-fix (2026-11-25, H1/H2; v1.0.14, BUG-CF-105–107): sub-nav
 * Yours (Favorites) + Stickers (Trending, Black Friday, Christmas,
 * Vision Board ◆ Pro, Classic, NEW, Plog, Cyber, Stylish, Food,
 * Pumpkin Spice ◆ Pro, Shapes) + GIPHY ^ (GIFs, Stickers).
 * All sticker artwork is ORIGINAL procedural SVG (src/lib/stickers.ts).
 * 2-col dark cards (D3) with a purple ◆ Pro diamond top-left on
 * Pro-category tiles and a download icon that saves the sticker SVG.
 * Tiles are full-bleed artwork filling the tile (CF-107) — no small
 * centred icon. There is no result cap: the grid scrolls (the old
 * 64-result cap and "Showing 64 of N" note are gone).
 *
 * GIPHY (CF-105): when GIFs / Stickers under GIPHY is active, a
 * second search box ("Search GIPHY") sits at the top of the content
 * area. Phase 5 (v1.0.20, GIF engine): the GIF tiles are Vexora's
 * OWN real animated GIFs (public/gifs/, generated locally — no
 * GIPHY account, no GIPHY integration, no downloaded GIFs; CapCut
 * Web's own GIPHY banner forbids commercial use of GIPHY content,
 * which is why Vexora ships its own). Clicking a GIF adds it as an
 * ANIMATED sticker clip; the tile download saves the real .gif file.
 * GIPHY Sticker tiles are cut-outs from the procedural catalog.
 *
 * Phase 5 (v1.0.20): the "Animal Meme" row is back (CF-106 removed
 * it with no frame counterpart in v15; desktop shot 22 + Web check
 * 2026-12-05 both show it).
 *
 * Phase 3 (v1.0.18): the rows come from the DATA — each base design
 * carries `rows` in src/data/stickers.json (the old
 * `stickerNavFilter` category switch is gone; the expanded catalog
 * entries carry their base's rows). The ◆ Pro diamond is per-item
 * (`sticker.pro` — the Vision Board / Pumpkin Spice bases) and the
 * Pro nav diamond comes from the data's `proRows` (the old hard-coded
 * `STICKER_PRO_NAV` set is gone).
 *
 * The old Shapes picker, Draw section and Motion section below the
 * grid are removed (CF-107) — Shapes stays as a nav item only, and
 * shape/motion editing lives where the selected clip is inspected.
 * "Sale" is renamed "Black Friday" (CF-106).
 */
export const STICKER_NAV = ['Featured', 'Trending', 'Black Friday', 'Christmas', 'Vision Board', 'Classic', 'NEW', 'Animal Meme', 'Plog', 'Cyber', 'Stylish', 'Food', 'Pumpkin Spice', 'Shapes', 'Basic', 'Love', 'Emoji', 'Reaction', 'Arrow', 'Comic Style', 'Speech Bubble', 'Countdown', 'Overlay', 'Shape', 'Cute', 'Bling', 'Social', 'Decoration', 'Music', 'Sport', '3D', 'Cartoon', 'Animals', 'Birthday', 'Weather', 'Travel', 'Retro', 'Neon', 'Frames', 'Interface', 'Gaming'] as const;

function downloadSvg(svg: string, name: string) {
  const blob = new Blob([svg], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

const GIPHY_NAV = ['giphy-gifs', 'giphy-stickers'] as const;

export default function StickersPanel() {
  const addStickerClip = useProjectStore((s) => s.addStickerClip);
  const addGifClip = useProjectStore((s) => s.addGifClip);

  const [query, setQuery] = useState('');
  const [giphyQuery, setGiphyQuery] = useState('');
  const [category, setCategory] = useState<string>('Trending');
  const [proNote, setProNote] = useState<string | null>(null);
  const [giphyNote, setGiphyNote] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vidora.sticker-favorites.v1') ?? '[]') as string[];
    } catch {
      return [];
    }
  });

  const toggleFavorite = (id: string) => {
    setFavorites((f) => {
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      localStorage.setItem('vidora.sticker-favorites.v1', JSON.stringify(next));
      return next;
    });
  };

  const isGiphy = (GIPHY_NAV as readonly string[]).includes(category);

  const selectCategory = (nav: string) => {
    setCategory(nav);
    // v1.0.14 (BUG-CF-096): Pro-badged nav items — badge is
    // display-only, clicking shows the honest note (Vexora has no
    // paid tier). Phase 3: which rows are Pro comes from the data.
    setProNote(STICKER_PRO_ROWS.includes(nav) ? PRO_NOTE : null);
    setGiphyNote(null);
  };

  const results = useMemo(() => {
    const found = searchStickers(query);
    const list = query
      ? found
      : category === 'Favorites'
        ? found.filter((s) => favorites.includes(s.id))
        : // Phase 3: rows come from the data (`rows` on each sticker,
          // copied from its base design).
          found.filter((s) => s.rows.includes(category));
    // v1.0.26: interleave base designs — the catalog is base × palette,
    // so a row used to open with the same sticker in 8 colours (the
    // user: "sab ki tiles set karo"). Round-robin by base design so
    // the grid shows varied art first, like CapCut's sticker grid.
    const groups = new Map<string, typeof list>();
    for (const s of list) {
      const base = s.name.split(' · ')[0];
      const g = groups.get(base);
      if (g) g.push(s);
      else groups.set(base, [s]);
    }
    const queues = [...groups.values()];
    const out: typeof list = [];
    for (let i = 0; out.length < list.length; i += 1) {
      for (const q of queues) if (q[i]) out.push(q[i]);
    }
    return out;
  }, [query, category, favorites]);

  // Phase 5 (v1.0.20): GIPHY search matches GIF name AND tags.
  const giphyGifs = useMemo(() => searchGifs(giphyQuery, GIPHY_GIFS), [giphyQuery]);

  // GIPHY Stickers: cut-out style stickers from the procedural catalog.
  const giphyStickers = useMemo(() => {
    const q = giphyQuery.trim().toLowerCase();
    return searchStickers('')
      .filter((s) => s.category === 'Faces' || s.category === 'Shapes')
      .filter((s) => !q || s.name.toLowerCase().includes(q));
  }, [giphyQuery]);

  const giphyResults = category === 'giphy-gifs' ? giphyGifs : giphyStickers;

  /** A GIF tile adds an ANIMATED sticker clip (Phase 5, v1.0.20) —
   * the clip plays its decoded frames on the timeline. The old
   * addGifToMedia flow (fetch the tile, re-import it as a JPG still)
   * is gone: it flattened every GIF to a still image. */
  const addGifAsSticker = (gifId: string, name: string) => {
    addGifClip(gifId);
    setGiphyNote(`“${name}” added as an animated sticker — it plays on the timeline.`);
  };

  /** Download the real .gif file (not a JPG). */
  const downloadGif = async (src: string, name: string) => {
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.gif`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setGiphyNote(`Couldn't download “${name}” — try again.`);
    }
  };

  const heading = query && !isGiphy ? `Results for "${query}"` : category === 'giphy-gifs' ? 'GIFs' : category === 'giphy-stickers' ? 'Stickers' : category;

  return (
    <PanelShell
      subNav={<>
        <SubNavGroup title="Yours">
          <SubNavItem active={category === 'Favorites'} onClick={() => selectCategory('Favorites')}>Favorites</SubNavItem>
        </SubNavGroup>
        <SubNavGroup title="Stickers" active={!isGiphy}>
          {STICKER_NAV.map((n) => (
            <SubNavItem key={n} active={category === n} pro={STICKER_PRO_ROWS.includes(n)} onClick={() => selectCategory(n)}>{n}</SubNavItem>
          ))}
        </SubNavGroup>
        <SubNavGroup title="GIPHY" active={isGiphy}>
          <SubNavItem active={category === 'giphy-gifs'} onClick={() => selectCategory('giphy-gifs')}>GIFs</SubNavItem>
          <SubNavItem active={category === 'giphy-stickers'} onClick={() => selectCategory('giphy-stickers')}>Stickers</SubNavItem>
        </SubNavGroup>
      </>}
    >
      <PanelSearch value={query} onChange={setQuery} placeholder="People are searching follow" />
      {proNote && (
        <p className="mt-2 rounded-md border border-[#2E2E2E] bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed text-[#A8A8A8]" role="status">
          {proNote}
        </p>
      )}

      {isGiphy ? (
        <section className="mt-3">
          {/* Second search box while GIPHY is active (v15). */}
          <PanelSearch value={giphyQuery} onChange={setGiphyQuery} placeholder="Search GIPHY" showFilter={false} />
          {giphyNote && (
            <p className="mt-2 rounded-md border border-[#2E2E2E] bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed text-[#A8A8A8]" role="status">
              {giphyNote}
            </p>
          )}
          <SectionHeading>{heading}</SectionHeading>
          <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
            {category === 'giphy-gifs'
              ? giphyGifs.map((gif) => (
                  <div
                    key={gif.id}
                    draggable
                    onDragStart={(e) => {
                      const payload = encodePanelDrag({ id: gif.id, kind: 'gif' });
                      e.dataTransfer.setData(PANEL_DRAG_MIME, payload);
                      e.dataTransfer.setData('text/plain', payload);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    className="group relative overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 hover:border-[#00D9D9]"
                  >
                    <button type="button" onClick={() => addGifAsSticker(gif.id, gif.name)} title={`${gif.name} — add as animated sticker`} aria-label={`Add animated sticker ${gif.name}`} className="block w-full text-left">
                      <img src={gif.src} alt={gif.name} className="aspect-square w-full object-cover" draggable={false} />
                    </button>
                    <button type="button" onClick={() => addGifAsSticker(gif.id, gif.name)} aria-label={`Add animated sticker ${gif.name}`} title={`Add ${gif.name} as animated sticker`} className="absolute bottom-1 left-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#00D9D9] text-sm font-bold leading-none text-[#062A2A] hover:bg-[#00E5E5]">+</button>
                    <button type="button" onClick={() => void downloadGif(gif.src, gif.name)} aria-label={`Download ${gif.name} as GIF`} title="Download GIF" className="absolute bottom-1 right-1 rounded p-0.5 text-zinc-400 hover:text-zinc-100">⭳</button>
                  </div>
                ))
              : giphyStickers.map((sticker) => (
                  <div
                    key={sticker.id}
                    draggable
                    onDragStart={(e) => {
                      const payload = encodePanelDrag({ id: sticker.id, kind: 'sticker' });
                      e.dataTransfer.setData(PANEL_DRAG_MIME, payload);
                      e.dataTransfer.setData('text/plain', payload);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    className="group relative overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 hover:border-[#00D9D9]"
                  >
                    <button
                      type="button"
                      onClick={() => addStickerClip(sticker.id)}
                      title={sticker.name}
                      aria-label={`Add sticker ${sticker.name}`}
                      className="block w-full"
                    >
                      <img src={`data:image/svg+xml;utf8,${encodeURIComponent(sticker.svg)}`} alt={sticker.name} className="aspect-square w-full object-cover" draggable={false} />
                    </button>
                    <button type="button" onClick={() => addStickerClip(sticker.id)} aria-label={`Add sticker ${sticker.name}`} title={`Add ${sticker.name}`} className="absolute bottom-1 left-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#00D9D9] text-sm font-bold leading-none text-[#062A2A] hover:bg-[#00E5E5]">+</button>
                    <button type="button" onClick={() => downloadSvg(sticker.svg, sticker.name)} aria-label={`Download ${sticker.name} as SVG`} title="Download SVG" className="absolute bottom-1 right-1 rounded p-0.5 text-zinc-400 hover:text-zinc-100">⭳</button>
                  </div>
                ))}
          </div>
          {giphyResults.length === 0 && <p className="mt-2 text-[11px] text-zinc-500">No GIPHY results match. Try another word.</p>}
        </section>
      ) : (
        <section className="mt-3">
          <SectionHeading>{heading}</SectionHeading>
          <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
            {results.map((sticker) => (
              <div
                key={sticker.id}
                draggable
                onDragStart={(e) => {
                  const payload = encodePanelDrag({ id: sticker.id, kind: 'sticker' });
                  e.dataTransfer.setData(PANEL_DRAG_MIME, payload);
                  e.dataTransfer.setData('text/plain', payload);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                className="group relative overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 hover:border-[#00D9D9]"
              >
                <button
                  type="button"
                  onClick={() => addStickerClip(sticker.id)}
                  title={sticker.name}
                  aria-label={`Add sticker ${sticker.name}`}
                  className="block w-full"
                >
                  <img src={`data:image/svg+xml;utf8,${encodeURIComponent(sticker.svg)}`} alt={sticker.name} className="aspect-square w-full object-cover" draggable={false} />
                </button>
                {sticker.pro && (
                  <span className="absolute left-1 top-1">
                    <ProDiamond />
                  </span>
                )}
                <button type="button" onClick={() => addStickerClip(sticker.id)} aria-label={`Add sticker ${sticker.name}`} title={`Add ${sticker.name}`} className="absolute bottom-1 left-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#00D9D9] text-sm font-bold leading-none text-[#062A2A] hover:bg-[#00E5E5]">+</button>
                <button type="button" onClick={() => toggleFavorite(sticker.id)} aria-pressed={favorites.includes(sticker.id)} aria-label={`Favorite ${sticker.name}`} className={`absolute right-1 top-1 rounded p-0.5 ${favorites.includes(sticker.id) ? 'text-[#FFD34D]' : 'text-zinc-500 opacity-0 hover:text-zinc-200 group-hover:opacity-100 focus-visible:opacity-100'}`}>★</button>
                <button type="button" onClick={() => downloadSvg(sticker.svg, sticker.name)} aria-label={`Download ${sticker.name} as SVG`} title="Download SVG" className="absolute bottom-1 right-1 rounded p-0.5 text-zinc-400 hover:text-zinc-100">⭳</button>
              </div>
            ))}
          </div>
          {results.length === 0 && <p className="mt-2 text-[11px] text-zinc-500">No stickers match. Try another word.</p>}
        </section>
      )}
    </PanelShell>
  );
}
