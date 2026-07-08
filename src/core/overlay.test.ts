import { describe, expect, it } from 'vitest';
import { describeSheets } from './overlay.ts';
import { imposeBooklet } from './pageOrder.ts';

describe('describeSheets', () => {
  // Known-correct output per pageOrder.test.ts's own `imposeBooklet` test:
  //   sheet0 = { front: { left: null, right: 1 }, back: { left: 2, right: null } }
  //   sheet1 = { front: { left: 6, right: 3 }, back: { left: 4, right: 5 } }
  const sheets = imposeBooklet(6);
  const labels = describeSheets(sheets);

  it('produces exactly one label per output page (front + back per sheet)', () => {
    expect(labels).toHaveLength(4);
  });

  it('labels sheet 0 front: blank left, page 1 right', () => {
    expect(labels[0]).toEqual({
      sheetIndex: 0,
      side: 'front',
      left: { page: null, text: 'blank · S1 · F · L' },
      right: { page: 1, text: 'p1 · S1 · F · R' },
    });
  });

  it('labels sheet 0 back: page 2 left, blank right', () => {
    expect(labels[1]).toEqual({
      sheetIndex: 0,
      side: 'back',
      left: { page: 2, text: 'p2 · S1 · B · L' },
      right: { page: null, text: 'blank · S1 · B · R' },
    });
  });

  it('labels sheet 1 front: page 6 left, page 3 right', () => {
    expect(labels[2]).toEqual({
      sheetIndex: 1,
      side: 'front',
      left: { page: 6, text: 'p6 · S2 · F · L' },
      right: { page: 3, text: 'p3 · S2 · F · R' },
    });
  });

  it('labels sheet 1 back: page 4 left, page 5 right', () => {
    expect(labels[3]).toEqual({
      sheetIndex: 1,
      side: 'back',
      left: { page: 4, text: 'p4 · S2 · B · L' },
      right: { page: 5, text: 'p5 · S2 · B · R' },
    });
  });

  it('uses the literal word "blank" for null slots', () => {
    expect(labels[0].left.text).toContain('blank');
    expect(labels[1].right.text).toContain('blank');
  });
});
