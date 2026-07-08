import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { HALF_HEIGHT_PT, HALF_WIDTH_PT, SHEET_HEIGHT_PT, SHEET_WIDTH_PT } from '../core/layout.ts';
import { imposeBooklet } from './impose.ts';

/** Build an in-memory N-page, uniform-portrait source PDF for testing. */
async function makeSourcePdf(
  pageCount: number,
  { w = HALF_WIDTH_PT, h = HALF_HEIGHT_PT }: { w?: number; h?: number } = {},
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pageCount; i++) {
    const page = doc.addPage([w, h]);
    page.drawText(String(i), { x: 20, y: h - 40, size: 24, font });
  }
  return doc.save();
}

describe('imposeBooklet', () => {
  it('turns a 6-page source into 4 output pages (2 sheets x front+back)', async () => {
    const src = await makeSourcePdf(6);
    const result = await imposeBooklet(src);
    const outDoc = await PDFDocument.load(result.bytes);
    expect(outDoc.getPageCount()).toBe(4);
    expect(result.sourcePageCount).toBe(6);
    expect(result.sheets.length).toBe(outDoc.getPageCount() / 2);
  });

  it('turns a 4-page source into 2 output pages', async () => {
    const src = await makeSourcePdf(4);
    const result = await imposeBooklet(src);
    const outDoc = await PDFDocument.load(result.bytes);
    expect(outDoc.getPageCount()).toBe(2);
  });

  it('every output page is landscape A4 (841.89 x 595.28pt)', async () => {
    const src = await makeSourcePdf(6);
    const result = await imposeBooklet(src);
    const outDoc = await PDFDocument.load(result.bytes);

    for (const page of outDoc.getPages()) {
      const { width, height } = page.getSize();
      expect(width).toBeCloseTo(SHEET_WIDTH_PT, 1);
      expect(height).toBeCloseTo(SHEET_HEIGHT_PT, 1);
    }
  });

  it('handles a source that already fits neatly (multiple of 4 pages, no padding)', async () => {
    const src = await makeSourcePdf(8);
    const result = await imposeBooklet(src);
    const outDoc = await PDFDocument.load(result.bytes);
    expect(outDoc.getPageCount()).toBe(4);
  });

  it('rejects (throws) a source containing a landscape page, producing no document', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([HALF_WIDTH_PT, HALF_HEIGHT_PT]); // portrait
    doc.addPage([HALF_HEIGHT_PT, HALF_WIDTH_PT]); // landscape (w > h)
    const src = await doc.save();

    await expect(imposeBooklet(src)).rejects.toThrow();
  });

  it('rejects (throws) a source with mixed page sizes, producing no document', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([HALF_WIDTH_PT, HALF_HEIGHT_PT]);
    doc.addPage([HALF_WIDTH_PT * 1.5, HALF_HEIGHT_PT * 1.5]);
    const src = await doc.save();

    await expect(imposeBooklet(src)).rejects.toThrow();
  });

  it('rejects an empty (zero-page) source', async () => {
    const doc = await PDFDocument.create();
    const src = await doc.save();

    await expect(imposeBooklet(src)).rejects.toThrow();
  });

  describe('sheetsPerSignature', () => {
    it('passes the multi-signature chunking through to core/pageOrder', async () => {
      const src = await makeSourcePdf(16);
      const result = await imposeBooklet(src, 2);
      const outDoc = await PDFDocument.load(result.bytes);

      expect(result.sheets.length).toBe(4);
      expect(outDoc.getPageCount()).toBe(8);
      expect(result.sheets).toEqual([
        { front: { left: 8, right: 1 }, back: { left: 2, right: 7 } },
        { front: { left: 6, right: 3 }, back: { left: 4, right: 5 } },
        { front: { left: 16, right: 9 }, back: { left: 10, right: 15 } },
        { front: { left: 14, right: 11 }, back: { left: 12, right: 13 } },
      ]);
    });

    it("defaults to 'all' (single signature), matching the pre-slice-5 behavior", async () => {
      const src = await makeSourcePdf(16);
      const withDefault = await imposeBooklet(src);
      const withExplicitAll = await imposeBooklet(src, 'all');
      expect(withDefault.sheets).toEqual(withExplicitAll.sheets);
      expect(withDefault.sheets.length).toBe(4);
    });

    it('rejects an invalid sheetsPerSignature before producing output', async () => {
      const src = await makeSourcePdf(8);
      await expect(imposeBooklet(src, 0)).rejects.toThrow();
      await expect(imposeBooklet(src, 1.5)).rejects.toThrow();
    });
  });
});
