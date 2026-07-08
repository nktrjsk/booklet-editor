/**
 * Pure labeling logic for the imposed-sheet preview overlay (decision #12:
 * "per-slot `page · F/B / sheet#` overlays"). No pdf.js, no DOM — this only
 * turns a `Sheet[]` (from `pageOrder.ts`) into plain strings that describe
 * where each source page ended up. `preview/renderPreview.ts` is the only
 * place that actually draws these onto a canvas.
 */
import type { Sheet } from './types.ts';

/** A single half-sheet's label: which source page it holds, and its caption. */
export interface HalfLabel {
  page: number | null;
  text: string;
}

/**
 * Label for one *output* page of the imposed PDF (i.e. one physical side of
 * one sheet). Mirrors the emission order in `pdf/impose.ts`: for sheet index
 * `i`, output page `2i` is the front and `2i + 1` is the back, and within
 * each output page `left`/`right` map directly to the left/right visual
 * halves (no swap — that only applies to sourcing the back side's content,
 * not to labeling the output halves themselves).
 */
export interface OutputPageLabel {
  sheetIndex: number;
  side: 'front' | 'back';
  left: HalfLabel;
  right: HalfLabel;
}

/** Separator used between the fields of an overlay caption. */
const SEP = ' · '; // ' · '

/** Build the human-readable caption for one half-sheet slot. */
function labelText(
  page: number | null,
  sheetIndex: number,
  side: 'front' | 'back',
  half: 'left' | 'right',
): string {
  const pagePart = page === null ? 'blank' : `p${page}`;
  const sheetPart = `S${sheetIndex + 1}`;
  const sidePart = side === 'front' ? 'F' : 'B';
  const halfPart = half === 'left' ? 'L' : 'R';
  return [pagePart, sheetPart, sidePart, halfPart].join(SEP);
}

function describeHalf(
  page: number | null,
  sheetIndex: number,
  side: 'front' | 'back',
  half: 'left' | 'right',
): HalfLabel {
  return { page, text: labelText(page, sheetIndex, side, half) };
}

/**
 * Derive the ordered list of overlay labels for every output page produced
 * by imposing `sheets`. Output order matches `pdf/impose.ts` exactly: for
 * each sheet (in order), emit the front label then the back label.
 */
export function describeSheets(sheets: Sheet[]): OutputPageLabel[] {
  const labels: OutputPageLabel[] = [];

  sheets.forEach((sheet, sheetIndex) => {
    labels.push({
      sheetIndex,
      side: 'front',
      left: describeHalf(sheet.front.left, sheetIndex, 'front', 'left'),
      right: describeHalf(sheet.front.right, sheetIndex, 'front', 'right'),
    });
    labels.push({
      sheetIndex,
      side: 'back',
      left: describeHalf(sheet.back.left, sheetIndex, 'back', 'left'),
      right: describeHalf(sheet.back.right, sheetIndex, 'back', 'right'),
    });
  });

  return labels;
}
