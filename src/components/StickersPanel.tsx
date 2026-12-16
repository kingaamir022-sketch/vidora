import { useMemo, useState } from 'react';
import { useProjectStore } from '../store/projectStore';
import { GIPHY_GIFS, STICKER_PRO_ROWS, searchGifs, searchStickers, type StickerDef } from '../lib/stickers';
import { tileIsPro } from '../lib/tileLibrary';
import CapCutTile, { useTileDownloaded } from './CapCutTile';
import PanelShell, { PanelSearch, PRO_NOTE, SectionHeading, SubNavGroup, SubNavItem } from './PanelShell';

/**
 * Stickers panel (Phase 3, SPEC H — H-STICKER, H-SHAPE).
 * CapCut-fix (2026-11-25, H1/H2; v1.0.14, BUG-CF-105–107): sub-nav
 * Yours (Favorites) + Stickers + GIPHY ^ (GIFs, Stickers). All sticker
 * artwork is ORIGINAL procedural SVG (src/lib/stickers.ts).
 *
 * v1.0.45 tiles round (audit + behavior research 2026-12-14):
 * - Rail order matches the desktop reference: Trending first, then
 *   Featured (Featured used to sit above Trending).
 * - Shared CapCutTile: square artwork, NO name under the tile, purple
 *   Pro diamond top-left on ~82% of tiles (tileIsPro), heart
 *   favourite top-right, download circle bottom-right until the
 *   sticker is in the local library, "+" hover-only after download.
 * - Click = preview/select only (the old tile added a clip on click);
 *   "+" adds at the playhead on the sticker track; drag drops at the
 *   timeline position (payload kind 'sticker' / 'gif'); double-click
 *   also adds at the playhead (placement research §3, single-source
 *   route built as an extra, after download like "+"). Stickers stack
 *   as own clips on the sticker track; centre-canvas move/resize/
 *   rotate lives in the preview/inspector, not this panel.
 * - Download means "into the library" — the old SVG/GIF file download
 *   to the PC is gone.
 * - Artwork: every rail row holds 10+ distinct themed original
 *   artworks (tools/gen-stickers-v145.py); the grid interleaves base
 *   designs with a palette rotation so neighbouring tiles differ in
 *   artwork AND colour (the old grid opened with the same flat purple
 *   shape recolored).
 *
 * GIPHY: Vexora's own animated GIFs (public/gifs/) and cut-out
 * stickers from the procedural catalog — no GIPHY account/content.
 */
export const STICKER_NAV = ['Trending', 'Featured', 'Black Friday', 'Christmas', 'Vision Board', 'Classic', 'NEW', 'Animal Meme', 'Plog', 'Cyber', 'Stylish', 'Food', 'Pumpkin Spice', 'Shapes', 'Basic', 'Love', 'Emoji', 'Reaction', 'Arrow', 'Comic Style', 'Speech Bubble', 'Countdown', 'Overlay', 'Shape', 'Cute', 'Bling', 'Social', 'Decoration', 'Music', 'Sport', '3D', 'Cartoon', 'Animals', 'Birthday', 'Weather', 'Travel', 'Retro', 'Neon', 'Frames', 'Interface', 'Gaming'] as const;

const GIPHY_NAV = ['giphy-gifs', 'giphy-stickers'] as const;

/**
 * Interleave base designs round-robin, rotating the palette by base
 * position each round: tile neighbours are always a different
 * artwork in a different palette (never a wall of violet).
 */
function interleaveStickers(list: StickerDef[]): StickerDef[] {
  const groups = new Map<string, StickerDef[]>();
  for (const s of list) {
    const g = groups.get(s.baseId);
    if (g) g.push(s);
    else groups.set(s.baseId, [s]);
  }
  // v1.0.47: order base queues by rotating artwork category so the
  // first screen mixes line/text/3D/photo-style art like CapCut's
  // Trending (was a wall of emoji faces, the catalog's first bases).
  const byCategory = new Map<string, StickerDef[][]>();
  for (const g of groups.values()) {
    const q = [...g].sort((a, b) => a.paletteIndex - b.paletteIndex);
    const list = byCategory.get(q[0].category) ?? [];
    list.push(q);
    byCategory.set(q[0].category, list);
  }
  const catLists = [...byCategory.values()];
  const queues: StickerDef[][] = [];
  for (let i = 0; queues.length < groups.size; i += 1) {
    for (const list of catLists) if (list[i]) queues.push(list[i]);
  }
  const out: StickerDef[] = [];
  const maxRound = Math.max(0, ...queues.map((q) => q.length));
  for (let round = 0; round < maxRound; round += 1) {
    queues.forEach((q, i) => {
      const pick = q[(i + round) % q.length];
      if (pick && round < q.length) out.push(pick);
    });
  }
  return out;
}

function StickerTile({
  favorite,
  onAdd,
  onFavorite,
  onSelect,
  selected,
  sticker,
}: {
  favorite: boolean;
  onAdd: () => void;
  onFavorite: () => void;
  onSelect: () => void;
  selected: boolean;
  sticker: StickerDef;
}) {
  const { downloaded } = useTileDownloaded(`sticker:${sticker.id}`);
  return (
    // Double-click adds at the playhead (placement research §3);
    // like "+", only once the sticker is in the library.
    <div onDoubleClick={() => { if (downloaded) onAdd(); }}>
      <CapCutTile
        testId={`sticker-tile-${sticker.id}`}
        title={sticker.name}
        pro={tileIsPro(`sticker:${sticker.id}`, sticker.pro ? true : undefined)}
        selected={selected}
        favorite={favorite}
        onFavorite={onFavorite}
        downloadKey={`sticker:${sticker.id}`}
        onClick={onSelect}
        onApply={onAdd}
        applyLabel={`Add sticker ${sticker.name}`}
        dragPayload={{ id: sticker.id, kind: 'sticker' }}
        surface="filled"
      >
        <span className="block h-full w-full p-[4%]">
          <img
            src={`data:image/svg+xml;utf8,${encodeURIComponent(sticker.svg)}`}
            alt=""
            aria-hidden
            draggable={false}
            className="h-full w-full rounded-md object-contain"
          />
        </span>
      </CapCutTile>
    </div>
  );
}

function GifTile({
  gif,
  onAdd,
  onSelect,
  selected,
}: {
  gif: (typeof GIPHY_GIFS)[number];
  onAdd: () => void;
  onSelect: () => void;
  selected: boolean;
}) {
  const { downloaded } = useTileDownloaded(`gif:${gif.id}`);
  return (
    <div onDoubleClick={() => { if (downloaded) onAdd(); }}>
      <CapCutTile
        testId={`gif-tile-${gif.id}`}
        title={gif.name}
        pro={tileIsPro(`gif:${gif.id}`)}
        selected={selected}
        downloadKey={`gif:${gif.id}`}
        onClick={onSelect}
        onApply={onAdd}
        applyLabel={`Add animated sticker ${gif.name}`}
        dragPayload={{ id: gif.id, kind: 'gif' }}
        surface="filled"
      >
        <span className="block h-full w-full p-[4%]"><img src={gif.src} alt="" aria-hidden draggable={false} className="h-full w-full rounded-md object-contain" /></span>
      </CapCutTile>
    </div>
  );
}

export default function StickersPanel() {
  const addStickerClip = useProjectStore((s) => s.addStickerClip);
  const addGifClip = useProjectStore((s) => s.addGifClip);

  const [query, setQuery] = useState('');
  const [giphyQuery, setGiphyQuery] = useState('');
  const [category, setCategory] = useState<string>('Trending');
  const [proNote, setProNote] = useState<string | null>(null);
  const [giphyNote, setGiphyNote] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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
    // Pro-badged nav items: badge is display-only, clicking shows the
    // honest note. Which rows are Pro comes from the data.
    setProNote(STICKER_PRO_ROWS.includes(nav) ? PRO_NOTE : null);
    setGiphyNote(null);
  };

  const results = useMemo(() => {
    const found = searchStickers(query);
    const list = query
      ? found
      : category === 'Favorites'
        ? found.filter((s) => favorites.includes(s.id))
        : found.filter((s) => s.rows.includes(category));
    return interleaveStickers(list);
  }, [query, category, favorites]);

  const giphyGifs = useMemo(() => searchGifs(giphyQuery, GIPHY_GIFS), [giphyQuery]);

  const giphyStickers = useMemo(() => {
    const q = giphyQuery.trim().toLowerCase();
    return interleaveStickers(
      searchStickers('')
        .filter((s) => s.category === 'Faces' || s.category === 'Shapes')
        .filter((s) => !q || s.name.toLowerCase().includes(q)),
    );
  }, [giphyQuery]);

  const giphyResults = category === 'giphy-gifs' ? giphyGifs : giphyStickers;

  const stickerTile = (sticker: StickerDef) => (
    <StickerTile
      key={sticker.id}
      sticker={sticker}
      selected={selectedId === sticker.id}
      favorite={favorites.includes(sticker.id)}
      onFavorite={() => toggleFavorite(sticker.id)}
      onSelect={() => setSelectedId(sticker.id)}
      onAdd={() => addStickerClip(sticker.id)}
    />
  );

  const heading = query && !isGiphy ? `Results for "${query}"` : category === 'giphy-gifs' ? 'GIFs' : category === 'giphy-stickers' ? 'Stickers' : category;
  const selected = results.find((s) => s.id === selectedId) ?? giphyStickers.find((s) => s.id === selectedId);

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
                  <GifTile
                    key={gif.id}
                    gif={gif}
                    selected={selectedId === gif.id}
                    onSelect={() => setSelectedId(gif.id)}
                    onAdd={() => {
                      addGifClip(gif.id);
                      setGiphyNote(`“${gif.name}” added as an animated sticker — it plays on the timeline.`);
                    }}
                  />
                ))
              : giphyStickers.map(stickerTile)}
          </div>
          {giphyResults.length === 0 && <p className="mt-2 text-[11px] text-zinc-500">No GIPHY results match. Try another word.</p>}
        </section>
      ) : (
        <section className="mt-3">
          <SectionHeading>{heading}</SectionHeading>
          {selected && (
            <p className="mt-1 text-[11px] text-zinc-500" role="status">
              {selected.name} — hover and tap + to add it at the playhead, or drag it onto the timeline.
            </p>
          )}
          <div className="mt-2 grid grid-cols-[repeat(2,minmax(0,clamp(72px,6.8vw,130px)))] gap-2">
            {results.map(stickerTile)}
          </div>
          {results.length === 0 && (
            <p className="mt-2 text-[11px] text-zinc-500">
              {category === 'Favorites' && !query
                ? 'No favorites yet — tap the heart on a sticker to pin it here.'
                : 'No stickers match. Try another word.'}
            </p>
          )}
        </section>
      )}
    </PanelShell>
  );
}
