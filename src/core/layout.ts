/**
 * Pure geometry for imposition. No pdf-lib, no DOM — plain numbers in, plain
 * numbers out, so this is trivially Vitest-covered without a PDF engine.
 */

/** 1 mm expressed in PDF points (1 in = 72 pt = 25.4 mm). */
export const MM_TO_PT = 72 / 25.4;

export function mmToPt(mm: number): number {
  return mm * MM_TO_PT;
}

/**
 * Output sheet size: landscape A4. 297x210mm (width x height), printed
 * duplex, one sheet folded down the middle into two A5-ish halves.
 */
export const SHEET_WIDTH_MM = 297;
export const SHEET_HEIGHT_MM = 210;
export const SHEET_WIDTH_PT = mmToPt(SHEET_WIDTH_MM);
export const SHEET_HEIGHT_PT = mmToPt(SHEET_HEIGHT_MM);

/**
 * Fit target per source page: the exact half-sheet, i.e. half the sheet
 * width by the full sheet height. This is deliberately derived from the
 * sheet size (not a hardcoded "A5" of 148x210mm) so it always stays in sync
 * with `SHEET_WIDTH_MM`/`SHEET_HEIGHT_MM` (decision #9 — "A5" is a nominal
 * label only).
 */
export const HALF_WIDTH_MM = SHEET_WIDTH_MM / 2;
export const HALF_HEIGHT_MM = SHEET_HEIGHT_MM;
export const HALF_WIDTH_PT = mmToPt(HALF_WIDTH_MM);
export const HALF_HEIGHT_PT = mmToPt(HALF_HEIGHT_MM);

export interface FitPlacement {
  /** Uniform scale factor applied to the source page. */
  scale: number;
  /** Horizontal centering gap (pt) between the half's left edge and the scaled content. */
  offsetX: number;
  /** Vertical centering gap (pt) between the half's bottom edge and the scaled content. */
  offsetY: number;
}

/**
 * Proportional, centered fit of a `srcWpt`x`srcHpt` source page into a
 * `halfWpt`x`halfHpt` target box, edge-to-edge (no margin/gutter — decision
 * #10). Returns the scale factor and the centering offsets *within the
 * half*, in points. Callers add the half's own origin to get final
 * placement coordinates.
 */
export function fitPlacement(
  srcWpt: number,
  srcHpt: number,
  halfWpt: number,
  halfHpt: number,
): FitPlacement {
  const scale = Math.min(halfWpt / srcWpt, halfHpt / srcHpt);
  const scaledW = srcWpt * scale;
  const scaledH = srcHpt * scale;
  return {
    scale,
    offsetX: (halfWpt - scaledW) / 2,
    offsetY: (halfHpt - scaledH) / 2,
  };
}

/** Tolerance (pt) for treating two page sizes as "the same size". */
const SIZE_TOLERANCE_PT = 1;

/** Tolerance (pt) for treating width == height as "not landscape". */
const LANDSCAPE_EPSILON_PT = 0.01;

/**
 * Pure form of decision #3: accept only a non-empty set of uniform,
 * portrait (or square) page sizes. Throws a clear `Error` otherwise so the
 * caller can hard-stop with no partial output (decision #13).
 */
export function assertUniformPortrait(sizes: { w: number; h: number }[]): void {
  if (sizes.length === 0) {
    throw new Error(
      'assertUniformPortrait: no pages to check (empty document)',
    );
  }

  for (const { w, h } of sizes) {
    if (w - h > LANDSCAPE_EPSILON_PT) {
      throw new Error(
        `assertUniformPortrait: landscape page detected (${w.toFixed(2)}x${h.toFixed(2)}pt); only portrait (or square) source pages are supported`,
      );
    }
  }

  const [first, ...rest] = sizes;
  for (const size of rest) {
    if (
      Math.abs(size.w - first.w) > SIZE_TOLERANCE_PT ||
      Math.abs(size.h - first.h) > SIZE_TOLERANCE_PT
    ) {
      throw new Error(
        `assertUniformPortrait: mixed page sizes detected (first page ${first.w.toFixed(2)}x${first.h.toFixed(2)}pt vs ${size.w.toFixed(2)}x${size.h.toFixed(2)}pt); all source pages must share one size`,
      );
    }
  }
}
