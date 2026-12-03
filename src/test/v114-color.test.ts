import { describe, expect, it } from 'vitest';
import { applyAdjustmentToPixels, cssFilterForAdjustment, isAdjustmentIdentity } from '../lib/color';
import { defaultAdjustment, type Adjustment } from '../schema/project';

describe('v1.0.14 CF-126/130 — new Adjust fields reach the preview', () => {
  it('lightness changes the CSS filter and brightens pixels', () => {
    expect(cssFilterForAdjustment({ ...defaultAdjustment(), lightness: 0.5 })).toContain('brightness(1.500)');
    const px = new Uint8ClampedArray([128, 128, 128, 255]);
    applyAdjustmentToPixels(px, { ...defaultAdjustment(), lightness: 0.5 });
    expect(px[0]).toBeGreaterThan(128);
    const dark = new Uint8ClampedArray([128, 128, 128, 255]);
    applyAdjustmentToPixels(dark, { ...defaultAdjustment(), lightness: -0.5 });
    expect(dark[0]).toBeLessThan(128);
  });

  it('clarity changes the CSS filter and pushes pixels away from the midtones', () => {
    expect(cssFilterForAdjustment({ ...defaultAdjustment(), clarity: 0.5 })).toContain('contrast(1.250)');
    const bright = new Uint8ClampedArray([200, 200, 200, 255]);
    applyAdjustmentToPixels(bright, { ...defaultAdjustment(), clarity: 1 });
    expect(bright[0]).toBeGreaterThan(200);
    const dark = new Uint8ClampedArray([50, 50, 50, 255]);
    applyAdjustmentToPixels(dark, { ...defaultAdjustment(), clarity: 1 });
    expect(dark[0]).toBeLessThan(50);
  });

  it('fade changes the CSS filter and lifts a black pixel', () => {
    const css = cssFilterForAdjustment({ ...defaultAdjustment(), fade: 1 });
    expect(css).toContain('contrast(0.700)');
    expect(css).toContain('brightness(1.100)');
    const px = new Uint8ClampedArray([0, 0, 0, 255]);
    applyAdjustmentToPixels(px, { ...defaultAdjustment(), fade: 1 });
    expect(px[0]).toBeGreaterThan(0);
    expect(px[0]).toBeLessThan(255);
    // …and lowers a white pixel slightly.
    const white = new Uint8ClampedArray([255, 255, 255, 255]);
    applyAdjustmentToPixels(white, { ...defaultAdjustment(), fade: 1 });
    expect(white[0]).toBeLessThan(255);
  });

  it('particles has no CSS filter form but changes pixels deterministically', () => {
    expect(cssFilterForAdjustment({ ...defaultAdjustment(), particles: 1 })).toBe('none');
    const make = () => {
      const px = new Uint8ClampedArray(4 * 25);
      for (let i = 0; i < px.length; i += 4) {
        px[i] = 128;
        px[i + 1] = 128;
        px[i + 2] = 128;
        px[i + 3] = 255;
      }
      return px;
    };
    const before = make();
    const run1 = make();
    applyAdjustmentToPixels(run1, { ...defaultAdjustment(), particles: 1 }, 5);
    const run2 = make();
    applyAdjustmentToPixels(run2, { ...defaultAdjustment(), particles: 1 }, 5);
    expect(run1).not.toEqual(before);
    expect(run1).toEqual(run2);
  });

  it('vignette has no CSS filter form but darkens corners more than the centre', () => {
    expect(cssFilterForAdjustment({ ...defaultAdjustment(), vignette: 1 })).toBe('none');
    const px = new Uint8ClampedArray(4 * 25).fill(200);
    for (let i = 3; i < px.length; i += 4) px[i] = 255;
    applyAdjustmentToPixels(px, { ...defaultAdjustment(), vignette: 1 }, 5);
    const corner = px[0]; // (0, 0)
    const centre = px[(2 * 5 + 2) * 4]; // (2, 2)
    expect(corner).toBeLessThan(200);
    expect(centre).toBe(200);
    expect(corner).toBeLessThan(centre);
  });

  it('hslPerColor shifts only near-hue pixels', () => {
    // Red pixel (hue ~0°) vs blue pixel (hue ~240°); red entry hue +60.
    const px = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]);
    applyAdjustmentToPixels(px, {
      ...defaultAdjustment(),
      hslPerColor: { red: { brightness: 0, hue: 60, saturation: 0 } },
    });
    expect(px[1]).toBeGreaterThan(100); // red pixel gained green (toward yellow)
    expect(px[4]).toBe(0); // blue pixel untouched
    expect(px[5]).toBe(0);
    expect(px[6]).toBe(255);
    // Grey pixels are untouched: no saturation to weight the shift by.
    const grey = new Uint8ClampedArray([128, 128, 128, 255]);
    applyAdjustmentToPixels(grey, {
      ...defaultAdjustment(),
      hslPerColor: { red: { brightness: 0, hue: 60, saturation: 0.5 } },
    });
    expect(grey[0]).toBe(128);
    expect(grey[1]).toBe(128);
    expect(grey[2]).toBe(128);
  });

  it('isAdjustmentIdentity is false when any new field is set', () => {
    const patches: Partial<Adjustment>[] = [
      { lightness: 0.1 },
      { clarity: 0.1 },
      { particles: 0.1 },
      { fade: 0.1 },
      { vignette: 0.1 },
      { hslPerColor: { red: { brightness: 0, hue: 10, saturation: 0 } } },
      { hslPerColor: { blue: { brightness: 0.1, hue: 0, saturation: 0 } } },
    ];
    for (const patch of patches) {
      expect(isAdjustmentIdentity({ ...defaultAdjustment(), ...patch })).toBe(false);
    }
    // An all-zero per-colour entry is still the identity.
    expect(
      isAdjustmentIdentity({
        ...defaultAdjustment(),
        hslPerColor: { red: { brightness: 0, hue: 0, saturation: 0 } },
      }),
    ).toBe(true);
    expect(isAdjustmentIdentity(defaultAdjustment())).toBe(true);
  });

  it('the 5 removed-from-UI fields are still applied for old projects/presets', () => {
    // Contrast (CSS path) and exposure (CSS path) …
    expect(cssFilterForAdjustment({ ...defaultAdjustment(), contrast: 0.5 })).toContain('contrast(1.500)');
    expect(cssFilterForAdjustment({ ...defaultAdjustment(), exposure: 1 })).toContain('brightness(2.000)');
    // …highlights / shadows / tint (pixel path).
    const hi = new Uint8ClampedArray([220, 220, 220, 255]);
    applyAdjustmentToPixels(hi, { ...defaultAdjustment(), highlights: 1 });
    expect(hi[0]).toBeGreaterThan(220);
    const sh = new Uint8ClampedArray([40, 40, 40, 255]);
    applyAdjustmentToPixels(sh, { ...defaultAdjustment(), shadows: 1 });
    expect(sh[0]).toBeGreaterThan(40);
    const tint = new Uint8ClampedArray([128, 128, 128, 255]);
    applyAdjustmentToPixels(tint, { ...defaultAdjustment(), tint: 1 });
    expect(tint[1]).toBeGreaterThan(128);
  });

  it('default adjustment is still a no-op in both paths', () => {
    expect(cssFilterForAdjustment(defaultAdjustment())).toBe('none');
    expect(isAdjustmentIdentity(defaultAdjustment())).toBe(true);
    const px = new Uint8ClampedArray([10, 100, 200, 255]);
    const before = new Uint8ClampedArray(px);
    applyAdjustmentToPixels(px, defaultAdjustment(), 1);
    expect(px).toEqual(before);
  });
});
