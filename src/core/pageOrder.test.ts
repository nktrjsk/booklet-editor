import { describe, expect, it } from 'vitest';
import { buildPages, imposeBooklet, orderSignature } from './pageOrder.ts';
import type { PageRef, Sheet } from './types.ts';

describe('buildPages', () => {
  it('returns [] for count 0', () => {
    expect(buildPages(0)).toEqual([]);
  });

  it('pads a single page to a full signature of 4', () => {
    expect(buildPages(1)).toEqual([1, null, null, null]);
  });

  it('returns an already-aligned sequence unchanged', () => {
    expect(buildPages(4)).toEqual([1, 2, 3, 4]);
  });

  it('pads 6 pages to 8', () => {
    expect(buildPages(6)).toEqual([1, 2, 3, 4, 5, 6, null, null]);
  });

  it('pads 5 pages to 8', () => {
    expect(buildPages(5)).toEqual([1, 2, 3, 4, 5, null, null, null]);
  });
});

describe('orderSignature', () => {
  it('returns [] for an empty sequence', () => {
    expect(orderSignature([])).toEqual([]);
  });

  it('nests a single sheet (4 pages) correctly', () => {
    const sheets = orderSignature([1, 2, 3, 4]);
    expect(sheets).toEqual([
      { front: { left: 4, right: 1 }, back: { left: 2, right: 3 } },
    ] satisfies Sheet[]);
  });

  it('nests two sheets (8 pages) correctly', () => {
    const sheets = orderSignature([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(sheets).toEqual([
      { front: { left: 8, right: 1 }, back: { left: 2, right: 7 } },
      { front: { left: 6, right: 3 }, back: { left: 4, right: 5 } },
    ] satisfies Sheet[]);
  });

  it('throws when length is not a multiple of 4', () => {
    expect(() => orderSignature([1, 2, 3, 4, 5, 6])).toThrow();
  });
});

describe('imposeBooklet', () => {
  it('imposes a 6-page document with trailing blanks', () => {
    const sheets = imposeBooklet(6);
    expect(sheets).toEqual([
      { front: { left: null, right: 1 }, back: { left: 2, right: null } },
      { front: { left: 6, right: 3 }, back: { left: 4, right: 5 } },
    ] satisfies Sheet[]);
  });

  it('imposes a 16-page document into two 2-sheet signatures (hand-derived ground truth)', () => {
    const sheets = imposeBooklet(16, 2);
    expect(sheets).toEqual([
      // signature 1 (pages 1-8)
      { front: { left: 8, right: 1 }, back: { left: 2, right: 7 } },
      { front: { left: 6, right: 3 }, back: { left: 4, right: 5 } },
      // signature 2 (pages 9-16)
      { front: { left: 16, right: 9 }, back: { left: 10, right: 15 } },
      { front: { left: 14, right: 11 }, back: { left: 12, right: 13 } },
    ] satisfies Sheet[]);
  });

  describe("sheetsPerSignature: 'all' matches the old single-signature behavior", () => {
    for (const n of [4, 8]) {
      it(`imposeBooklet(${n}, 'all') equals orderSignature(buildPages(${n}))`, () => {
        expect(imposeBooklet(n, 'all')).toEqual(orderSignature(buildPages(n)));
        expect(imposeBooklet(n)).toEqual(orderSignature(buildPages(n)));
      });
    }
  });

  describe('sheetsPerSignature invalid input', () => {
    it('throws for 0', () => {
      expect(() => imposeBooklet(8, 0)).toThrow();
    });

    it('throws for a non-integer', () => {
      expect(() => imposeBooklet(8, 1.5)).toThrow();
    });

    it('throws for a negative integer', () => {
      expect(() => imposeBooklet(8, -1)).toThrow();
    });
  });

  describe('invariants', () => {
    const cases = [4, 6, 8, 12, 20, 40];

    for (const n of cases) {
      it(`hold for imposeBooklet(${n})`, () => {
        const padded = buildPages(n);
        const sheets = imposeBooklet(n);

        // Total slots (4 per sheet) match the padded length.
        expect(sheets.length * 4).toBe(padded.length);
        expect(padded.length % 4).toBe(0);
        expect(padded.length).toBeGreaterThanOrEqual(n);
        expect(padded.length - n).toBeLessThan(4);

        const slots: PageRef[] = [];
        for (const sheet of sheets) {
          slots.push(
            sheet.front.left,
            sheet.front.right,
            sheet.back.left,
            sheet.back.right,
          );
        }

        // Every content page 1..n appears exactly once.
        for (let page = 1; page <= n; page++) {
          expect(slots.filter((slot) => slot === page)).toHaveLength(1);
        }

        // Null count matches the padding amount.
        const nullCount = slots.filter((slot) => slot === null).length;
        expect(nullCount).toBe(padded.length - n);

        // No page number outside 1..n appears.
        for (const slot of slots) {
          if (slot !== null) {
            expect(slot).toBeGreaterThanOrEqual(1);
            expect(slot).toBeLessThanOrEqual(n);
          }
        }
      });
    }
  });

  describe('invariants: multi-signature chunking', () => {
    const cases: Array<[pageCount: number, n: number]> = [
      [6, 1],
      [12, 2],
      [20, 3],
      [40, 4],
    ];

    for (const [pageCount, n] of cases) {
      it(`hold for imposeBooklet(${pageCount}, ${n})`, () => {
        const padded = buildPages(pageCount);
        const sheets = imposeBooklet(pageCount, n);

        // Total sheets == paddedLen / 4.
        expect(sheets.length).toBe(padded.length / 4);

        const slots: PageRef[] = [];
        for (const sheet of sheets) {
          slots.push(
            sheet.front.left,
            sheet.front.right,
            sheet.back.left,
            sheet.back.right,
          );
        }

        // Every content page 1..pageCount appears exactly once across all sheets.
        for (let page = 1; page <= pageCount; page++) {
          expect(slots.filter((slot) => slot === page)).toHaveLength(1);
        }

        // Null count == paddedLen - pageCount.
        const nullCount = slots.filter((slot) => slot === null).length;
        expect(nullCount).toBe(padded.length - pageCount);

        // No out-of-range page numbers.
        for (const slot of slots) {
          if (slot !== null) {
            expect(slot).toBeGreaterThanOrEqual(1);
            expect(slot).toBeLessThanOrEqual(pageCount);
          }
        }
      });
    }
  });
});
