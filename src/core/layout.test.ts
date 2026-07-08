import { describe, expect, it } from 'vitest';
import {
  assertUniformPortrait,
  fitPlacement,
  HALF_HEIGHT_PT,
  HALF_WIDTH_PT,
  mmToPt,
  SHEET_HEIGHT_PT,
  SHEET_WIDTH_PT,
} from './layout.ts';

describe('mmToPt', () => {
  it('converts mm to pt using 72/25.4', () => {
    expect(mmToPt(25.4)).toBeCloseTo(72, 6);
    expect(mmToPt(0)).toBe(0);
  });
});

describe('sheet/half constants', () => {
  it('sheet is landscape A4: 841.89 x 595.28 pt', () => {
    expect(SHEET_WIDTH_PT).toBeCloseTo(841.89, 1);
    expect(SHEET_HEIGHT_PT).toBeCloseTo(595.28, 1);
  });

  it('half is exactly half the sheet width, full sheet height', () => {
    expect(HALF_WIDTH_PT).toBeCloseTo(SHEET_WIDTH_PT / 2, 6);
    expect(HALF_HEIGHT_PT).toBeCloseTo(SHEET_HEIGHT_PT, 6);
    expect(HALF_WIDTH_PT).toBeCloseTo(420.94, 1);
    expect(HALF_HEIGHT_PT).toBeCloseTo(595.28, 1);
  });
});

describe('fitPlacement', () => {
  it('fits an A5-ish source (~420.94x595.28pt) into the half at scale ~1.0, centered', () => {
    const placement = fitPlacement(
      420.94488188976374,
      595.2755905511811,
      HALF_WIDTH_PT,
      HALF_HEIGHT_PT,
    );
    expect(placement.scale).toBeCloseTo(1.0, 3);
    expect(placement.offsetX).toBeCloseTo(0, 3);
    expect(placement.offsetY).toBeCloseTo(0, 3);
  });

  it('scales down an A4-portrait source (595.28x841.89pt) and centers it', () => {
    const srcW = 595.28;
    const srcH = 841.89;
    const placement = fitPlacement(srcW, srcH, HALF_WIDTH_PT, HALF_HEIGHT_PT);

    expect(placement.scale).toBeLessThan(1);
    expect(placement.scale).toBeCloseTo(HALF_HEIGHT_PT / srcH, 6);

    const scaledW = srcW * placement.scale;
    const scaledH = srcH * placement.scale;

    // Centered: equal gap on both sides in each axis.
    expect(placement.offsetX).toBeCloseTo((HALF_WIDTH_PT - scaledW) / 2, 6);
    expect(placement.offsetY).toBeCloseTo((HALF_HEIGHT_PT - scaledH) / 2, 6);
    expect(placement.offsetX).toBeGreaterThan(0);
    expect(placement.offsetY).toBeCloseTo(0, 6); // height-constrained fit -> no vertical gap
  });

  it('is a pure function of its inputs', () => {
    const a = fitPlacement(100, 200, 300, 400);
    const b = fitPlacement(100, 200, 300, 400);
    expect(a).toEqual(b);
  });
});

describe('assertUniformPortrait', () => {
  it('throws on an empty array', () => {
    expect(() => assertUniformPortrait([])).toThrow();
  });

  it('throws on a landscape page', () => {
    expect(() =>
      assertUniformPortrait([{ w: 800, h: 600 }]),
    ).toThrow();
  });

  it('throws on mixed sizes beyond tolerance', () => {
    expect(() =>
      assertUniformPortrait([
        { w: 420.94, h: 595.28 },
        { w: 595.28, h: 841.89 },
      ]),
    ).toThrow();
  });

  it('passes on a uniform portrait document', () => {
    const sizes = Array.from({ length: 5 }, () => ({ w: 420.94, h: 595.28 }));
    expect(() => assertUniformPortrait(sizes)).not.toThrow();
  });

  it('allows a square page (width == height)', () => {
    expect(() =>
      assertUniformPortrait([{ w: 500, h: 500 }]),
    ).not.toThrow();
  });

  it('tolerates sub-point rounding noise between "same size" pages', () => {
    expect(() =>
      assertUniformPortrait([
        { w: 420.94, h: 595.28 },
        { w: 420.945, h: 595.275 },
      ]),
    ).not.toThrow();
  });
});
