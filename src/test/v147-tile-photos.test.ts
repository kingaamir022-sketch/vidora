import { describe, expect, it } from 'vitest';
import { TILE_PHOTOS, TILE_PORTRAITS, TILE_SCENES } from '../lib/tilePhotos';
import { tilePhotoForSeed } from '../lib/brightTile';
import { tilePreviewSeed } from '../lib/tileLibrary';

describe('v1.0.47 photo tile thumbnails', () => {
  it('embeds 22 original photo cells, no car/tower', () => {
    expect(TILE_PHOTOS).toHaveLength(22);
    expect(TILE_PORTRAITS.length).toBeGreaterThanOrEqual(10);
    expect(TILE_SCENES.length).toBeGreaterThanOrEqual(10);
    for (const p of TILE_PHOTOS) {
      expect(p.src.startsWith('data:image/jpeg;base64,')).toBe(true);
      expect(p.id).not.toMatch(/car|tower/);
    }
  });
  it('effects/ai seeds pick portraits, neighbours differ', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 12; i += 1) {
      const id = tilePhotoForSeed(tilePreviewSeed('effect', `fx-${i}`, i));
      expect(TILE_PORTRAITS.some((p) => p.id === id)).toBe(true);
      ids.add(id);
    }
    expect(ids.size).toBeGreaterThan(4);
  });
});
