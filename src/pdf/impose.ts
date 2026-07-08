/**
 * The pdf-lib executor: turns source page bytes into an imposed, print-ready
 * PDF. Deliberately dumb — all the interesting decisions (page order,
 * geometry) live in `core/` and are only *applied* here.
 */
import { degrees, PDFDocument } from 'pdf-lib';
import type { PDFEmbeddedPage, PDFPage } from 'pdf-lib';
import {
  assertUniformPortrait,
  fitPlacement,
  HALF_HEIGHT_PT,
  HALF_WIDTH_PT,
  SHEET_HEIGHT_PT,
  SHEET_WIDTH_PT,
} from '../core/layout.ts';
import { imposeBooklet as computeSheetOrder } from '../core/pageOrder.ts';
import type { PageRef, Sheet } from '../core/types.ts';
import { getPageSizes, loadPdf } from './loadPdf.ts';

/**
 * DUPLEX FLIP — single source of truth (locked decision #1).
 *
 * A saddle-stitched booklet is printed duplex on a long-edge-feed sheet,
 * then folded down the middle. Whether the printer's duplex unit flips the
 * paper over its short edge or its long edge changes which physical half of
 * the *back* side ends up behind which half of the *front* side once you
 * fold. Derivation (bottom-left PDF origin, y grows up):
 *
 *   - FRONT side is unambiguous either way: `front.left` -> LEFT half,
 *     `front.right` -> RIGHT half, no rotation. This is just "read the page
 *     order left to right."
 *
 *   - SHORT-EDGE flip: the back sheet is mirrored across the *short*
 *     (vertical, in landscape-feed terms) edge relative to the front, which
 *     means the back's left/right halves land directly behind the front's
 *     left/right halves with no left-right swap and no rotation needed:
 *     `back.left` -> LEFT half, `back.right` -> RIGHT half, upright. This
 *     direct 1:1 mapping is *why* short-edge was picked as the v1 default —
 *     it's the simpler, less bug-prone case.
 *
 *   - LONG-EDGE flip: the back sheet is mirrored across the *long*
 *     (horizontal) edge, which both swaps left/right *and* flips each half
 *     upside down relative to short-edge. So the halves must be swapped
 *     (`back.right` -> LEFT half, `back.left` -> RIGHT half) *and* each
 *     placed page rotated 180 degrees about its own center.
 *
 * pdf-lib's `drawPage` rotates about the anchor point (x, y) itself — i.e.
 * about the pre-rotation bottom-left corner of the drawn page, since the
 * page is scaled and rotated *before* being translated to (x, y). A 180
 * degree rotation about that corner (rather than the page's visual center)
 * means naively reusing the unrotated (x, y) would swing the page into the
 * wrong quadrant. To keep the page's bounding box in the same target cell,
 * the anchor must be shifted by the full drawn width/height (not half):
 * anchor = (targetX + width, targetY + height) with rotate = 180deg. See
 * `drawIntoHalf` below.
 *
 * STATUS: short-edge is the v1 default per decision #1, but is PENDING one
 * physical folded test print to confirm against a real printer's duplex
 * unit (see AGENTS.md decision #1 and #5). The print-instruction note
 * (added in a later slice) MUST read this exact constant so the two can
 * never drift out of sync.
 */
export const DUPLEX_FLIP: 'short-edge' | 'long-edge' = 'short-edge';

type Half = 'left' | 'right';

/** x-origin (pt) of a given half within the landscape-A4 output sheet. */
function halfOriginX(half: Half): number {
  return half === 'left' ? 0 : SHEET_WIDTH_PT / 2;
}

/**
 * Fit-and-place a single embedded source page into one half of an output
 * page, honoring the short-edge/long-edge rotation rule above.
 */
function drawIntoHalf(
  outPage: PDFPage,
  embedded: PDFEmbeddedPage | null,
  half: Half,
  rotate180: boolean,
): void {
  if (embedded === null) return; // blank half: nothing to draw

  const placement = fitPlacement(
    embedded.width,
    embedded.height,
    HALF_WIDTH_PT,
    HALF_HEIGHT_PT,
  );
  const width = embedded.width * placement.scale;
  const height = embedded.height * placement.scale;
  const targetX = halfOriginX(half) + placement.offsetX;
  const targetY = placement.offsetY; // halves span the full sheet height

  if (rotate180) {
    outPage.drawPage(embedded, {
      x: targetX + width,
      y: targetY + height,
      width,
      height,
      rotate: degrees(180),
    });
  } else {
    outPage.drawPage(embedded, { x: targetX, y: targetY, width, height });
  }
}

export interface ImposeResult {
  bytes: Uint8Array;
  sheets: Sheet[];
  sourcePageCount: number;
}

/**
 * Impose a source PDF's pages into a saddle-stitch, duplex-print-ready PDF:
 * landscape A4 sheets, two source pages per side, front then back per
 * physical sheet (decision #4, #9, #10, #13).
 *
 * `sheetsPerSignature` (slice 5): `'all'` (default, back-compat) nests the
 * whole document into a single signature; a positive integer `n` splits the
 * document into consecutive `n`-sheet signatures before nesting each one.
 * This is purely a pass-through to `core/pageOrder.ts`'s `imposeBooklet` —
 * all the chunking logic lives there.
 */
export async function imposeBooklet(
  srcBytes: ArrayBuffer | Uint8Array,
  sheetsPerSignature: number | 'all' = 'all',
): Promise<ImposeResult> {
  const srcDoc = await loadPdf(srcBytes);
  const sizes = getPageSizes(srcDoc);
  // Hard stop, no partial output (decision #13): validate before any output
  // document is created.
  assertUniformPortrait(sizes);

  const sheets = computeSheetOrder(srcDoc.getPageCount(), sheetsPerSignature);
  const srcPages = srcDoc.getPages();

  const outDoc = await PDFDocument.create();
  const embedCache = new Map<number, PDFEmbeddedPage>();

  async function embed(ref: PageRef): Promise<PDFEmbeddedPage | null> {
    if (ref === null) return null;
    const index = ref - 1;
    const cached = embedCache.get(index);
    if (cached) return cached;
    const embedded = await outDoc.embedPage(srcPages[index]);
    embedCache.set(index, embedded);
    return embedded;
  }

  for (const sheet of sheets) {
    // FRONT: front.left -> LEFT half, front.right -> RIGHT half, no rotation.
    const frontPage = outDoc.addPage([SHEET_WIDTH_PT, SHEET_HEIGHT_PT]);
    const frontLeft = await embed(sheet.front.left);
    const frontRight = await embed(sheet.front.right);
    drawIntoHalf(frontPage, frontLeft, 'left', false);
    drawIntoHalf(frontPage, frontRight, 'right', false);

    // BACK: mapping depends on DUPLEX_FLIP (see comment block above).
    const backPage = outDoc.addPage([SHEET_WIDTH_PT, SHEET_HEIGHT_PT]);
    const backLeft = await embed(sheet.back.left);
    const backRight = await embed(sheet.back.right);

    if (DUPLEX_FLIP === 'short-edge') {
      drawIntoHalf(backPage, backLeft, 'left', false);
      drawIntoHalf(backPage, backRight, 'right', false);
    } else {
      drawIntoHalf(backPage, backRight, 'left', true);
      drawIntoHalf(backPage, backLeft, 'right', true);
    }
  }

  return { bytes: await outDoc.save(), sheets, sourcePageCount: srcDoc.getPageCount() };
}
