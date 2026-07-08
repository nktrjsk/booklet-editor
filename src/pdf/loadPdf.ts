/**
 * The pdf-lib loading boundary. Intentionally thin: parsing a File from a
 * browser file picker is a slice-4 UI concern, so this only deals in raw
 * bytes, which keeps it runnable under Vitest's `node` environment.
 */
import { PDFDocument } from 'pdf-lib';

export async function loadPdf(
  input: ArrayBuffer | Uint8Array,
): Promise<PDFDocument> {
  return PDFDocument.load(input);
}

/** Each page's size (pt), in page order. */
export function getPageSizes(doc: PDFDocument): { w: number; h: number }[] {
  return doc.getPages().map((page) => {
    const { width, height } = page.getSize();
    return { w: width, h: height };
  });
}
